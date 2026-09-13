import { prisma } from '../db/prisma.ts';
import { FinancialMath } from '../utils/math.ts';
import { AppError } from '../utils/response.ts';
import { LedgerService } from './ledger.service.ts';
import { NotificationService } from './notification.service.ts';
import { WalletService } from './wallet.service.ts';
import { MarketDataService } from './market-data.service.ts';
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

    return await prisma.$transaction(async (tx) => {
      // 1. Fetch tradable base asset and quote asset (USDT)
      const baseAsset = await tx.asset.findUnique({ where: { symbol: symbol.toUpperCase() } });
      if (!baseAsset || !baseAsset.isTradable) {
        throw new AppError('ASSET_NOT_TRADABLE', `Asset ${symbol.toUpperCase()} is currently not tradable`, 400);
      }

      const quoteAsset = await tx.asset.findUnique({ where: { symbol: config.QUOTE_ASSET_SYMBOL } });
      if (!quoteAsset) {
        throw new AppError('QUOTE_ASSET_MISSING', 'Quote asset USDT is not configured in database', 500);
      }

      // Authoritative Price Determination: Get latest validated price from MarketDataService or database asset
      const liveMarket = MarketDataService.getCurrentPrice(baseAsset.symbol);
      const marketPrice = FinancialMath.isPositive(liveMarket.price) ? liveMarket.price : baseAsset.currentPrice;

      if (!FinancialMath.isPositive(marketPrice)) {
        throw new AppError('INVALID_PRICE', 'Live market price unavailable for execution', 400);
      }

      // Determine final execution price based on order type
      let executionPrice = marketPrice;
      if (orderType === 'LIMIT' && limitPrice && FinancialMath.isPositive(limitPrice)) {
        // Enforce limit order price rules:
        // For BUY limit, execute at min(marketPrice, limitPrice) giving price improvement
        // For SELL limit, execute at max(marketPrice, limitPrice)
        if (side === 'BUY') {
          executionPrice = FinancialMath.lessThan(limitPrice, marketPrice) ? limitPrice : marketPrice;
        } else {
          executionPrice = FinancialMath.greaterThan(limitPrice, marketPrice) ? limitPrice : marketPrice;
        }
      }

      // Calculate gross trade value: quantity * price
      const totalValue = FinancialMath.multiply(quantity, executionPrice);
      // Calculate 0.1% trading fee: totalValue * TRADING_FEE_RATE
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
        // Required quote total = totalValue + fee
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
        // SELL: Requires base asset units
        if (FinancialMath.lessThan(baseBalance.available, quantity)) {
          throw new AppError(
            'INSUFFICIENT_FUNDS',
            `Insufficient ${baseAsset.symbol} balance. Required: ${quantity}, Available: ${baseBalance.available}`,
            400
          );
        }

        newBaseAvailable = FinancialMath.subtract(baseBalance.available, quantity);
        // Proceeds net of fee = totalValue - fee
        const netProceeds = FinancialMath.subtract(totalValue, fee);
        newQuoteAvailable = FinancialMath.add(quoteBalance.available, netProceeds);
      }

      // Update both balance records atomically
      const updatedQuoteBalance = await tx.balance.update({
        where: { id: quoteBalance.id },
        data: { available: newQuoteAvailable },
      });

      const updatedBaseBalance = await tx.balance.update({
        where: { id: baseBalance.id },
        data: { available: newBaseAvailable },
      });

      // Record Trade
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

      // Record Ledger Entries (Double-Entry Audit Journal)
      if (side === 'BUY') {
        // Deduct USDT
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

        // Deduct Fee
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

        // Credit Base Crypto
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
        // Deduct Base Crypto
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

        // Credit USDT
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

        // Deduct Fee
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

      // Record transaction history record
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
        executionPrice,
        totalValue,
        fee,
        balances: {
          [baseAsset.symbol]: newBaseAvailable,
          USDT: newQuoteAvailable,
        },
      };
    });
  }

  static async getTradeHistory(userId: string, page = 1, limit = 20) {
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
