import { prisma } from '../db/prisma.ts';
import { FinancialMath } from '../utils/math.ts';
import { AppError } from '../utils/response.ts';
import { LedgerService } from './ledger.service.ts';
import { NotificationService } from './notification.service.ts';
import { WalletService } from './wallet.service.ts';
import { MarketDataService } from './market-data.service.ts';
import { SimulatedMarketProvider } from './market/simulated.provider.ts';
import { config } from '../config.ts';

export interface ExecuteTradeParams {
  userId: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  quantity: string;
  orderType?: 'MARKET' | 'LIMIT';
  limitPrice?: string;
}

export class TradeService {
  static async executeTrade(params: ExecuteTradeParams) {
    const { userId, symbol, side, quantity, orderType = 'MARKET', limitPrice } = params;

    if (!FinancialMath.isPositive(quantity)) {
      throw new AppError('INVALID_QUANTITY', 'Trade quantity must be greater than zero', 400);
    }

    if (symbol.toUpperCase() === config.QUOTE_ASSET_SYMBOL) {
      throw new AppError('INVALID_PAIR', 'Cannot trade quote asset directly against itself', 400);
    }

    // 1. Fetch base asset & quote asset
    const baseAsset = await prisma.asset.findUnique({ where: { symbol: symbol.toUpperCase() } });
    if (!baseAsset || !baseAsset.isTradable) {
      throw new AppError('ASSET_NOT_TRADABLE', `Asset ${symbol.toUpperCase()} is currently not tradable`, 400);
    }

    const quoteAsset = await prisma.asset.findUnique({ where: { symbol: config.QUOTE_ASSET_SYMBOL } });
    if (!quoteAsset) {
      throw new AppError('QUOTE_ASSET_MISSING', 'Quote asset USDT is not configured in database', 500);
    }

    // 2. Check current market order book & price
    const liveMarket = MarketDataService.getCurrentPrice(baseAsset.symbol);
    const marketPriceNum = parseFloat(liveMarket.price) || parseFloat(baseAsset.currentPrice);
    if (!marketPriceNum || marketPriceNum <= 0) {
      throw new AppError('INVALID_PRICE', 'Live market price unavailable for execution', 400);
    }

    const orderBook = await MarketDataService.getOrderBook(baseAsset.symbol);
    const bestBid = orderBook.bestBid || marketPriceNum * 0.9995;
    const bestAsk = orderBook.bestAsk || marketPriceNum * 1.0005;

    // Check if limit order is marketable or resting
    let isRestingLimit = false;
    if (orderType === 'LIMIT' && limitPrice && FinancialMath.isPositive(limitPrice)) {
      const limitNum = parseFloat(limitPrice);
      if (side === 'BUY' && limitNum < bestAsk) {
        // Buy limit below best ask -> resting in order book
        isRestingLimit = true;
      } else if (side === 'SELL' && limitNum > bestBid) {
        // Sell limit above best bid -> resting in order book
        isRestingLimit = true;
      }
    }

    // Case A: Resting Limit Order -> Lock funds and place in order book
    if (isRestingLimit && limitPrice) {
      return await this.placeRestingLimitOrder({
        userId,
        baseAsset,
        quoteAsset,
        side,
        quantity,
        limitPrice,
      });
    }

    // Case B: Immediate Fill (Market Order or Marketable Limit Order)
    return await prisma.$transaction(async (tx) => {
      let executionPrice: string;
      let totalValue: string;
      let slippagePct = 0;

      const activeProvider = MarketDataService.getActiveProvider();
      const isSimulated = activeProvider instanceof SimulatedMarketProvider;

      if (isSimulated) {
        // Match against real order book levels
        const matchResult = (activeProvider as SimulatedMarketProvider).matchUserMarketOrder(
          baseAsset.symbol,
          side,
          parseFloat(quantity)
        );

        executionPrice = matchResult.executedPrice.toFixed(baseAsset.symbol === 'ADA' ? 4 : 2);
        totalValue = matchResult.totalValue.toFixed(2);
        slippagePct = matchResult.slippagePercent;
      } else {
        // Fallback calculation
        executionPrice = marketPriceNum.toFixed(baseAsset.symbol === 'ADA' ? 4 : 2);
        if (orderType === 'LIMIT' && limitPrice) {
          if (side === 'BUY') {
            executionPrice = FinancialMath.lessThan(limitPrice, executionPrice) ? limitPrice : executionPrice;
          } else {
            executionPrice = FinancialMath.greaterThan(limitPrice, executionPrice) ? limitPrice : executionPrice;
          }
        }
        totalValue = FinancialMath.multiply(quantity, executionPrice);
      }

      // Calculate fee
      const fee = FinancialMath.multiply(totalValue, config.TRADING_FEE_RATE);

      const wallet = await WalletService.getOrCreateWallet(userId, tx);

      // Get or initialize balances
      let quoteBalance = await tx.balance.findUnique({
        where: { walletId_assetId: { walletId: wallet!.id, assetId: quoteAsset.id } },
      });
      if (!quoteBalance) {
        quoteBalance = await tx.balance.create({
          data: { walletId: wallet!.id, assetId: quoteAsset.id, available: '0.00000000', locked: '0.00000000' },
        });
      }

      let baseBalance = await tx.balance.findUnique({
        where: { walletId_assetId: { walletId: wallet!.id, assetId: baseAsset.id } },
      });
      if (!baseBalance) {
        baseBalance = await tx.balance.create({
          data: { walletId: wallet!.id, assetId: baseAsset.id, available: '0.00000000', locked: '0.00000000' },
        });
      }

      let newQuoteAvailable: string;
      let newBaseAvailable: string;

      if (side === 'BUY') {
        const requiredUSDT = FinancialMath.add(totalValue, fee);
        if (FinancialMath.lessThan(quoteBalance.available, requiredUSDT)) {
          throw new AppError(
            'INSUFFICIENT_FUNDS',
            `Insufficient USDT balance. Required: ${requiredUSDT} USDT (including fee), Available: ${quoteBalance.available} USDT`,
            400
          );
        }

        newQuoteAvailable = FinancialMath.subtract(quoteBalance.available, requiredUSDT);
        newBaseAvailable = FinancialMath.add(baseBalance.available, quantity);
      } else {
        if (FinancialMath.lessThan(baseBalance.available, quantity)) {
          throw new AppError(
            'INSUFFICIENT_FUNDS',
            `Insufficient ${baseAsset.symbol} balance. Required: ${quantity}, Available: ${baseBalance.available}`,
            400
          );
        }

        newBaseAvailable = FinancialMath.subtract(baseBalance.available, quantity);
        const netProceeds = FinancialMath.subtract(totalValue, fee);
        newQuoteAvailable = FinancialMath.add(quoteBalance.available, netProceeds);
      }

      // Update balances atomically
      const updatedQuoteBalance = await tx.balance.update({
        where: { id: quoteBalance.id },
        data: { available: newQuoteAvailable },
      });

      const updatedBaseBalance = await tx.balance.update({
        where: { id: baseBalance.id },
        data: { available: newBaseAvailable },
      });

      // Record Trade in DB
      const trade = await tx.trade.create({
        data: {
          userId,
          baseAssetId: baseAsset.id,
          quoteAssetId: quoteAsset.id,
          side,
          quantity,
          price: executionPrice,
          totalValue,
          fee,
        },
      });

      // Record Order in DB
      const order = await tx.order.create({
        data: {
          userId,
          baseAssetId: baseAsset.id,
          quoteAssetId: quoteAsset.id,
          side,
          orderType,
          limitPrice: limitPrice || executionPrice,
          quantity,
          filledQuantity: quantity,
          remainingQuantity: '0.00000000',
          status: 'FILLED',
          totalValue,
          fee,
          averageExecutionPrice: executionPrice,
        },
      });

      // Double-Entry Ledger Entries
      if (side === 'BUY') {
        await LedgerService.recordEntry(
          {
            userId,
            balanceId: updatedQuoteBalance.id,
            assetSymbol: 'USDT',
            amountChange: `-${totalValue}`,
            balanceAfter: FinancialMath.add(newQuoteAvailable, fee),
            referenceType: 'TRADE_BUY_USDT',
            referenceId: trade.id,
          },
          tx
        );

        await LedgerService.recordEntry(
          {
            userId,
            balanceId: updatedQuoteBalance.id,
            assetSymbol: 'USDT',
            amountChange: `-${fee}`,
            balanceAfter: newQuoteAvailable,
            referenceType: 'FEE',
            referenceId: trade.id,
          },
          tx
        );

        await LedgerService.recordEntry(
          {
            userId,
            balanceId: updatedBaseBalance.id,
            assetSymbol: baseAsset.symbol,
            amountChange: quantity,
            balanceAfter: newBaseAvailable,
            referenceType: 'TRADE_BUY_CREDIT',
            referenceId: trade.id,
          },
          tx
        );
      } else {
        await LedgerService.recordEntry(
          {
            userId,
            balanceId: updatedBaseBalance.id,
            assetSymbol: baseAsset.symbol,
            amountChange: `-${quantity}`,
            balanceAfter: newBaseAvailable,
            referenceType: 'TRADE_SELL_DEBIT',
            referenceId: trade.id,
          },
          tx
        );

        await LedgerService.recordEntry(
          {
            userId,
            balanceId: updatedQuoteBalance.id,
            assetSymbol: 'USDT',
            amountChange: totalValue,
            balanceAfter: FinancialMath.add(quoteBalance.available, totalValue),
            referenceType: 'TRADE_SELL_PROCEEDS',
            referenceId: trade.id,
          },
          tx
        );

        await LedgerService.recordEntry(
          {
            userId,
            balanceId: updatedQuoteBalance.id,
            assetSymbol: 'USDT',
            amountChange: `-${fee}`,
            balanceAfter: newQuoteAvailable,
            referenceType: 'FEE',
            referenceId: trade.id,
          },
          tx
        );
      }

      await tx.transaction.create({
        data: {
          userId,
          assetId: baseAsset.id,
          type: side,
          status: 'COMPLETED',
          amount: quantity,
          fee,
          referenceId: trade.id,
          notes: `Executed ${side} order @ $${executionPrice}`,
        },
      });

      await NotificationService.create(
        userId,
        `Trade Executed: ${side} ${quantity} ${baseAsset.symbol}`,
        `Filled ${side} ${quantity} ${baseAsset.symbol} @ $${executionPrice} (Fee: ${fee} USDT)`,
        'TRADE',
        tx
      );

      return {
        trade,
        order,
        executionPrice,
        totalValue,
        fee,
        slippagePercent: slippagePct,
        balances: {
          [baseAsset.symbol]: newBaseAvailable,
          USDT: newQuoteAvailable,
        },
      };
    });
  }

  /**
   * Places a resting limit order in the order book, locking funds
   */
  private static async placeRestingLimitOrder(params: {
    userId: string;
    baseAsset: any;
    quoteAsset: any;
    side: 'BUY' | 'SELL';
    quantity: string;
    limitPrice: string;
  }) {
    const { userId, baseAsset, quoteAsset, side, quantity, limitPrice } = params;

    return await prisma.$transaction(async (tx) => {
      const wallet = await WalletService.getOrCreateWallet(userId, tx);
      const totalValue = FinancialMath.multiply(quantity, limitPrice);
      const fee = FinancialMath.multiply(totalValue, config.TRADING_FEE_RATE);

      let quoteBalance = await tx.balance.findUnique({
        where: { walletId_assetId: { walletId: wallet!.id, assetId: quoteAsset.id } },
      });
      if (!quoteBalance) {
        quoteBalance = await tx.balance.create({
          data: { walletId: wallet!.id, assetId: quoteAsset.id, available: '0.00000000', locked: '0.00000000' },
        });
      }

      let baseBalance = await tx.balance.findUnique({
        where: { walletId_assetId: { walletId: wallet!.id, assetId: baseAsset.id } },
      });
      if (!baseBalance) {
        baseBalance = await tx.balance.create({
          data: { walletId: wallet!.id, assetId: baseAsset.id, available: '0.00000000', locked: '0.00000000' },
        });
      }

      if (side === 'BUY') {
        const requiredUSDT = FinancialMath.add(totalValue, fee);
        if (FinancialMath.lessThan(quoteBalance.available, requiredUSDT)) {
          throw new AppError(
            'INSUFFICIENT_FUNDS',
            `Insufficient USDT balance to place limit buy. Required: ${requiredUSDT} USDT, Available: ${quoteBalance.available}`,
            400
          );
        }

        // Lock USDT
        await tx.balance.update({
          where: { id: quoteBalance.id },
          data: {
            available: FinancialMath.subtract(quoteBalance.available, requiredUSDT),
            locked: FinancialMath.add(quoteBalance.locked, requiredUSDT),
          },
        });
      } else {
        if (FinancialMath.lessThan(baseBalance.available, quantity)) {
          throw new AppError(
            'INSUFFICIENT_FUNDS',
            `Insufficient ${baseAsset.symbol} balance to place limit sell. Required: ${quantity}, Available: ${baseBalance.available}`,
            400
          );
        }

        // Lock Base Crypto
        await tx.balance.update({
          where: { id: baseBalance.id },
          data: {
            available: FinancialMath.subtract(baseBalance.available, quantity),
            locked: FinancialMath.add(baseBalance.locked, quantity),
          },
        });
      }

      const order = await tx.order.create({
        data: {
          userId,
          baseAssetId: baseAsset.id,
          quoteAssetId: quoteAsset.id,
          side,
          orderType: 'LIMIT',
          limitPrice,
          quantity,
          filledQuantity: '0.00000000',
          remainingQuantity: quantity,
          status: 'OPEN',
          totalValue,
          fee,
        },
      });

      // Register in Simulated Engine so it rests in the Order Book and fills when crossed
      const activeProvider = MarketDataService.getActiveProvider();
      if (activeProvider instanceof SimulatedMarketProvider) {
        (activeProvider as SimulatedMarketProvider).registerRestingLimitOrder({
          id: order.id,
          userId,
          symbol: baseAsset.symbol,
          side,
          limitPrice: parseFloat(limitPrice),
          quantity: parseFloat(quantity),
          filled: 0,
          remaining: parseFloat(quantity),
          createdAt: Date.now(),
          onFill: async (filledQty, execPrice) => {
            await TradeService.fillRestingOrder(order.id, filledQty, execPrice);
          },
        });
      }

      await NotificationService.create(
        userId,
        `Limit Order Placed: ${side} ${quantity} ${baseAsset.symbol}`,
        `Resting in book @ $${limitPrice}. Funds locked.`,
        'TRADE',
        tx
      );

      return {
        order,
        status: 'OPEN',
        message: 'Limit order placed in order book',
        executionPrice: limitPrice,
        totalValue,
        fee,
      };
    });
  }

  /**
   * Completes the execution of a resting limit order when crossed by market
   */
  public static async fillRestingOrder(orderId: string, filledQty: number, execPrice: number) {
    try {
      await prisma.$transaction(async (tx) => {
        const order = await tx.order.findUnique({ where: { id: orderId } });
        if (!order || order.status !== 'OPEN') return;

        const baseAsset = await tx.asset.findUnique({ where: { id: order.baseAssetId } });
        const quoteAsset = await tx.asset.findUnique({ where: { id: order.quoteAssetId } });
        if (!baseAsset || !quoteAsset) return;

        const wallet = await WalletService.getOrCreateWallet(order.userId, tx);
        const quoteBalance = await tx.balance.findUnique({
          where: { walletId_assetId: { walletId: wallet!.id, assetId: quoteAsset.id } },
        });
        const baseBalance = await tx.balance.findUnique({
          where: { walletId_assetId: { walletId: wallet!.id, assetId: baseAsset.id } },
        });

        if (!quoteBalance || !baseBalance) return;

        const execPriceStr = execPrice.toFixed(baseAsset.symbol === 'ADA' ? 4 : 2);
        const qtyStr = filledQty.toFixed(4);
        const totalValStr = FinancialMath.multiply(qtyStr, execPriceStr);
        const feeStr = FinancialMath.multiply(totalValStr, config.TRADING_FEE_RATE);

        if (order.side === 'BUY') {
          // Unlock quote funds and credit base asset
          const lockedAllocated = FinancialMath.add(
            FinancialMath.multiply(qtyStr, order.limitPrice!),
            FinancialMath.multiply(FinancialMath.multiply(qtyStr, order.limitPrice!), config.TRADING_FEE_RATE)
          );
          const actualNeeded = FinancialMath.add(totalValStr, feeStr);
          const refundPriceImprovement = FinancialMath.subtract(lockedAllocated, actualNeeded);

          await tx.balance.update({
            where: { id: quoteBalance.id },
            data: {
              locked: FinancialMath.subtract(quoteBalance.locked, lockedAllocated),
              available: FinancialMath.add(quoteBalance.available, refundPriceImprovement),
            },
          });

          await tx.balance.update({
            where: { id: baseBalance.id },
            data: {
              available: FinancialMath.add(baseBalance.available, qtyStr),
            },
          });
        } else {
          // Unlock base crypto and credit quote proceeds
          await tx.balance.update({
            where: { id: baseBalance.id },
            data: {
              locked: FinancialMath.subtract(baseBalance.locked, qtyStr),
            },
          });

          const netProceeds = FinancialMath.subtract(totalValStr, feeStr);
          await tx.balance.update({
            where: { id: quoteBalance.id },
            data: {
              available: FinancialMath.add(quoteBalance.available, netProceeds),
            },
          });
        }

        // Record Trade
        const trade = await tx.trade.create({
          data: {
            userId: order.userId,
            baseAssetId: baseAsset.id,
            quoteAssetId: quoteAsset.id,
            side: order.side,
            quantity: qtyStr,
            price: execPriceStr,
            totalValue: totalValStr,
            fee: feeStr,
          },
        });

        // Update Order
        await tx.order.update({
          where: { id: order.id },
          data: {
            status: 'FILLED',
            filledQuantity: qtyStr,
            remainingQuantity: '0.00000000',
            averageExecutionPrice: execPriceStr,
            totalValue: totalValStr,
            fee: feeStr,
          },
        });

        // Transaction record
        await tx.transaction.create({
          data: {
            userId: order.userId,
            assetId: baseAsset.id,
            type: order.side,
            status: 'COMPLETED',
            amount: qtyStr,
            fee: feeStr,
            referenceId: trade.id,
            notes: `Limit order filled @ $${execPriceStr}`,
          },
        });

        await NotificationService.create(
          order.userId,
          `Limit Order Filled: ${order.side} ${qtyStr} ${baseAsset.symbol}`,
          `Matched @ $${execPriceStr} for total ${totalValStr} USDT`,
          'TRADE',
          tx
        );
      });
    } catch {}
  }

  /**
   * Cancel an open resting limit order and refund locked funds
   */
  public static async cancelOrder(userId: string, orderId: string) {
    return await prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({ where: { id: orderId } });
      if (!order) {
        throw new AppError('ORDER_NOT_FOUND', 'Order not found', 404);
      }
      if (order.userId !== userId) {
        throw new AppError('UNAUTHORIZED', 'Not authorized to cancel this order', 403);
      }
      if (order.status !== 'OPEN' && order.status !== 'PARTIALLY_FILLED') {
        throw new AppError('INVALID_ORDER_STATE', `Cannot cancel order with status ${order.status}`, 400);
      }

      const baseAsset = await tx.asset.findUnique({ where: { id: order.baseAssetId } });
      const quoteAsset = await tx.asset.findUnique({ where: { id: order.quoteAssetId } });
      const wallet = await WalletService.getOrCreateWallet(userId, tx);

      const quoteBalance = await tx.balance.findUnique({
        where: { walletId_assetId: { walletId: wallet!.id, assetId: quoteAsset!.id } },
      });
      const baseBalance = await tx.balance.findUnique({
        where: { walletId_assetId: { walletId: wallet!.id, assetId: baseAsset!.id } },
      });

      if (order.side === 'BUY') {
        const remainingVal = FinancialMath.multiply(order.remainingQuantity, order.limitPrice!);
        const remainingFee = FinancialMath.multiply(remainingVal, config.TRADING_FEE_RATE);
        const lockedTotal = FinancialMath.add(remainingVal, remainingFee);

        await tx.balance.update({
          where: { id: quoteBalance!.id },
          data: {
            locked: FinancialMath.subtract(quoteBalance!.locked, lockedTotal),
            available: FinancialMath.add(quoteBalance!.available, lockedTotal),
          },
        });
      } else {
        await tx.balance.update({
          where: { id: baseBalance!.id },
          data: {
            locked: FinancialMath.subtract(baseBalance!.locked, order.remainingQuantity),
            available: FinancialMath.add(baseBalance!.available, order.remainingQuantity),
          },
        });
      }

      const updatedOrder = await tx.order.update({
        where: { id: order.id },
        data: { status: 'CANCELLED' },
      });

      // Remove from simulated provider resting order set
      const activeProvider = MarketDataService.getActiveProvider();
      if (activeProvider instanceof SimulatedMarketProvider) {
        (activeProvider as SimulatedMarketProvider).cancelRestingLimitOrder(baseAsset!.symbol, order.id);
      }

      await NotificationService.create(
        userId,
        `Order Cancelled: ${order.side} ${order.remainingQuantity} ${baseAsset!.symbol}`,
        `Funds unlocked back to available balance`,
        'SYSTEM',
        tx
      );

      return {
        success: true,
        order: updatedOrder,
      };
    });
  }

  public static async getOpenOrders(userId: string, symbol?: string) {
    const whereClause: any = {
      userId,
      status: { in: ['OPEN', 'PARTIALLY_FILLED'] },
    };

    if (symbol) {
      const asset = await prisma.asset.findUnique({ where: { symbol: symbol.toUpperCase() } });
      if (asset) {
        whereClause.baseAssetId = asset.id;
      }
    }

    return await prisma.order.findMany({
      where: whereClause,
      include: { baseAsset: true, quoteAsset: true },
    });
  }

  public static async getTradeHistory(userId: string, page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const [trades, total] = await Promise.all([
      prisma.trade.findMany({
        where: { userId },
        skip,
        take: limit,
        include: { baseAsset: true, quoteAsset: true },
      }),
      prisma.trade.count({ where: { userId } }),
    ]);

    return {
      trades,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }
}
