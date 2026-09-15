import { prisma } from '../db/prisma.ts';
import { FinancialMath } from '../utils/math.ts';
import { AppError } from '../utils/response.ts';
import { LedgerService } from './ledger.service.ts';
import { NotificationService } from './notification.service.ts';
import { MarketDataService } from './market-data.service.ts';
import { SimulatedMarketProvider } from './market/simulated.provider.ts';
import { config } from '../config.ts';
import { logger } from '../logger.ts';

export interface OpenPositionParams {
  userId: string;
  symbol: string;
  side: 'LONG' | 'SHORT';
  quantity: string;
  leverage?: number;
  tpPrice?: string | null;
  slPrice?: string | null;
  orderType?: 'MARKET' | 'LIMIT';
  limitPrice?: string | null;
}

export interface ClosePositionParams {
  userId: string;
  positionId: string;
  closeQuantity?: string | null;
  reason?: 'MANUAL' | 'TAKE_PROFIT' | 'STOP_LOSS' | 'LIQUIDATION';
}

export interface UpdateTPSLParams {
  userId: string;
  positionId: string;
  tpPrice?: string | null;
  slPrice?: string | null;
}

export class PositionService {
  /**
   * Opens a new leveraged Long or Short position
   */
  static async openPosition(params: OpenPositionParams) {
    const {
      userId,
      symbol,
      side,
      quantity,
      leverage = 1,
      tpPrice,
      slPrice,
      orderType = 'MARKET',
      limitPrice,
    } = params;

    const cleanSymbol = symbol.toUpperCase().replace('/USDT', '').replace('USDT', '').trim();

    if (!FinancialMath.isPositive(quantity)) {
      throw new AppError('INVALID_QUANTITY', 'Position size must be greater than zero', 400);
    }

    const lev = Math.max(1, Math.min(50, Math.floor(leverage)));

    // 1. Verify Asset tradability
    const baseAsset = await prisma.asset.findUnique({ where: { symbol: cleanSymbol } });
    if (!baseAsset || !baseAsset.isTradable) {
      throw new AppError('ASSET_NOT_TRADABLE', `Asset ${cleanSymbol} is not tradable`, 400);
    }

    const quoteAsset = await prisma.asset.findUnique({ where: { symbol: config.QUOTE_ASSET_SYMBOL } });
    if (!quoteAsset) {
      throw new AppError('QUOTE_ASSET_MISSING', 'Quote asset USDT is not configured', 500);
    }

    // 2. Fetch live market price
    const liveMarket = MarketDataService.getCurrentPrice(cleanSymbol);
    const livePriceNum = parseFloat(liveMarket.price) || parseFloat(baseAsset.currentPrice);
    if (!livePriceNum || livePriceNum <= 0) {
      throw new AppError('INVALID_PRICE', 'Live market price unavailable for execution', 400);
    }

    // Determine execution price
    let executionPrice = livePriceNum;
    const activeProvider = MarketDataService.getActiveProvider();

    if (orderType === 'MARKET') {
      if (activeProvider instanceof SimulatedMarketProvider) {
        // Long orders cross asks, Short orders cross bids
        const simulatedSide = side === 'LONG' ? 'BUY' : 'SELL';
        const matchResult = activeProvider.matchUserMarketOrder(
          cleanSymbol,
          simulatedSide,
          parseFloat(quantity)
        );
        executionPrice = matchResult.executedPrice;
      }
    } else if (orderType === 'LIMIT' && limitPrice && FinancialMath.isPositive(limitPrice)) {
      executionPrice = parseFloat(limitPrice);
    }

    const execPriceStr = executionPrice.toFixed(cleanSymbol === 'ADA' ? 4 : 2);
    const qtyNum = parseFloat(quantity);
    const notionalValue = qtyNum * executionPrice;
    const marginRequired = notionalValue / lev;
    const feeRate = parseFloat(config.TRADING_FEE_RATE);
    const fee = notionalValue * feeRate;
    const totalRequiredUSDT = marginRequired + fee;

    // Validate TP/SL logical consistency
    const tpNum = tpPrice && FinancialMath.isPositive(tpPrice) ? parseFloat(tpPrice) : null;
    const slNum = slPrice && FinancialMath.isPositive(slPrice) ? parseFloat(slPrice) : null;

    if (tpNum !== null) {
      if (side === 'LONG' && tpNum <= executionPrice) {
        throw new AppError('INVALID_TP', `Take Profit for LONG must be above entry price (${execPriceStr})`, 400);
      }
      if (side === 'SHORT' && tpNum >= executionPrice) {
        throw new AppError('INVALID_TP', `Take Profit for SHORT must be below entry price (${execPriceStr})`, 400);
      }
    }

    if (slNum !== null) {
      if (side === 'LONG' && slNum >= executionPrice) {
        throw new AppError('INVALID_SL', `Stop Loss for LONG must be below entry price (${execPriceStr})`, 400);
      }
      if (side === 'SHORT' && slNum <= executionPrice) {
        throw new AppError('INVALID_SL', `Stop Loss for SHORT must be above entry price (${execPriceStr})`, 400);
      }
    }

    // 3. Calculate Liquidation Price (90% maintenance margin exhaustion)
    const liqPrice =
      side === 'LONG'
        ? executionPrice * (1 - (0.9 / lev))
        : executionPrice * (1 + (0.9 / lev));
    const liqPriceStr = Math.max(0, liqPrice).toFixed(cleanSymbol === 'ADA' ? 4 : 2);

    // 4. Atomically debit USDT margin + fee and create Position
    return await prisma.$transaction(async (tx) => {
      const userWallet = await tx.wallet.findUnique({ where: { userId } });
      if (!userWallet) {
        throw new AppError('WALLET_NOT_FOUND', 'User wallet not found', 404);
      }

      let usdtBalance = await tx.balance.findUnique({
        where: { walletId_assetId: { walletId: userWallet.id, assetId: quoteAsset.id } },
      });

      if (!usdtBalance) {
        throw new AppError('INSUFFICIENT_FUNDS', `No USDT balance found for user`, 400);
      }

      const availableUSDT = parseFloat(usdtBalance.available);
      if (availableUSDT < totalRequiredUSDT) {
        throw new AppError(
          'INSUFFICIENT_FUNDS',
          `Insufficient USDT balance. Required: $${totalRequiredUSDT.toFixed(2)} (Margin: $${marginRequired.toFixed(2)} + Fee: $${fee.toFixed(2)}), Available: $${availableUSDT.toFixed(2)}`,
          400
        );
      }

      // Deduct margin + fee from available USDT balance
      const newAvailable = (availableUSDT - totalRequiredUSDT).toFixed(8);
      await tx.balance.update({
        where: { id: usdtBalance.id },
        data: { available: newAvailable },
      });

      // Record Ledger Entries
      await LedgerService.recordEntry(
        {
          userId,
          balanceId: usdtBalance.id,
          assetSymbol: 'USDT',
          amountChange: `-${marginRequired.toFixed(8)}`,
          balanceAfter: (availableUSDT - marginRequired).toFixed(8),
          referenceType: 'POSITION_MARGIN_LOCK',
          referenceId: `pos_margin_${Date.now()}`,
        },
        tx
      );

      await LedgerService.recordEntry(
        {
          userId,
          balanceId: usdtBalance.id,
          assetSymbol: 'USDT',
          amountChange: `-${fee.toFixed(8)}`,
          balanceAfter: newAvailable,
          referenceType: 'POSITION_OPEN_FEE',
          referenceId: `pos_fee_${Date.now()}`,
        },
        tx
      );

      // Create Position
      const position = await tx.position.create({
        data: {
          userId,
          symbol: cleanSymbol,
          side,
          quantity: quantity,
          entryPrice: execPriceStr,
          currentPrice: execPriceStr,
          margin: marginRequired.toFixed(2),
          leverage: lev,
          liquidationPrice: liqPriceStr,
          unrealizedPnl: '0.00',
          unrealizedPnlPercent: '0.00',
          realizedPnl: '0.00',
          tpPrice: tpNum !== null ? tpNum.toFixed(cleanSymbol === 'ADA' ? 4 : 2) : null,
          slPrice: slNum !== null ? slNum.toFixed(cleanSymbol === 'ADA' ? 4 : 2) : null,
          status: 'OPEN',
        },
      });

      // Record Order and Trade history
      const order = await tx.order.create({
        data: {
          userId,
          baseAssetId: baseAsset.id,
          quoteAssetId: quoteAsset.id,
          side: side === 'LONG' ? 'BUY' : 'SELL',
          orderType,
          limitPrice: limitPrice || null,
          quantity,
          filledQuantity: quantity,
          remainingQuantity: '0.00000000',
          status: 'FILLED',
          totalValue: notionalValue.toFixed(2),
          fee: fee.toFixed(4),
          averageExecutionPrice: execPriceStr,
        },
      });

      await tx.trade.create({
        data: {
          userId,
          orderId: order.id,
          baseAssetId: baseAsset.id,
          quoteAssetId: quoteAsset.id,
          side: side === 'LONG' ? 'BUY' : 'SELL',
          price: execPriceStr,
          quantity,
          totalValue: notionalValue.toFixed(2),
          fee: fee.toFixed(4),
        },
      });

      // Notify trader
      await NotificationService.create(
        userId,
        `Position Opened: ${lev}x ${side} ${cleanSymbol}`,
        `Successfully opened ${lev}x ${side} position of ${quantity} ${cleanSymbol} at $${execPriceStr}. Margin: $${marginRequired.toFixed(2)} USDT.`,
        'TRADE',
        tx
      );

      logger.info(
        { positionId: position.id, userId, symbol: cleanSymbol, side, leverage: lev, entryPrice: execPriceStr },
        'Position opened successfully'
      );

      return position;
    });
  }

  /**
   * Closes an existing position (full or partial)
   */
  static async closePosition(params: ClosePositionParams) {
    const { userId, positionId, closeQuantity, reason = 'MANUAL' } = params;

    const position = await prisma.position.findUnique({ where: { id: positionId } });
    if (!position) {
      throw new AppError('POSITION_NOT_FOUND', `Position ${positionId} not found`, 404);
    }

    if (position.userId !== userId) {
      throw new AppError('UNAUTHORIZED', 'Cannot modify positions belonging to other traders', 403);
    }

    if (position.status === 'CLOSED') {
      throw new AppError('POSITION_ALREADY_CLOSED', 'This position is already closed', 400);
    }

    const currentQty = parseFloat(position.quantity);
    const reqCloseQty = closeQuantity ? parseFloat(closeQuantity) : currentQty;
    const closeQty = Math.min(currentQty, Math.max(0.000001, reqCloseQty));
    const isFullClose = closeQty >= currentQty - 0.0000001;

    // 1. Fetch live execution price
    const liveMarket = MarketDataService.getCurrentPrice(position.symbol);
    const livePriceNum = parseFloat(liveMarket.price) || parseFloat(position.currentPrice);
    const execPriceStr = livePriceNum.toFixed(position.symbol === 'ADA' ? 4 : 2);

    const entryPriceNum = parseFloat(position.entryPrice);
    const totalMargin = parseFloat(position.margin);
    const marginToRelease = (closeQty / currentQty) * totalMargin;

    // 2. Compute gross & net realized P&L
    const priceDelta =
      position.side === 'LONG'
        ? livePriceNum - entryPriceNum
        : entryPriceNum - livePriceNum;

    const grossPnl = priceDelta * closeQty;
    const exitNotional = closeQty * livePriceNum;
    const feeRate = parseFloat(config.TRADING_FEE_RATE);
    const exitFee = exitNotional * feeRate;
    const netRealizedPnl = grossPnl - exitFee;

    // Return to USDT balance: margin released + net P&L (clamped to 0 minimum on liquidation)
    const returnToWallet = Math.max(0, marginToRelease + netRealizedPnl);

    return await prisma.$transaction(async (tx) => {
      const quoteAsset = await tx.asset.findUnique({ where: { symbol: config.QUOTE_ASSET_SYMBOL } });
      const baseAsset = await tx.asset.findUnique({ where: { symbol: position.symbol } });

      const userWallet = await tx.wallet.findUnique({ where: { userId } });
      if (!userWallet || !quoteAsset) {
        throw new AppError('WALLET_NOT_FOUND', 'User wallet or quote asset not found', 500);
      }

      let usdtBalance = await tx.balance.findUnique({
        where: { walletId_assetId: { walletId: userWallet.id, assetId: quoteAsset.id } },
      });

      if (!usdtBalance) {
        throw new AppError('BALANCE_NOT_FOUND', 'USDT balance record not found', 500);
      }

      const availableUSDT = parseFloat(usdtBalance.available);
      const newAvailable = (availableUSDT + returnToWallet).toFixed(8);

      await tx.balance.update({
        where: { id: usdtBalance.id },
        data: { available: newAvailable },
      });

      // Record ledger entries for margin return and realized P&L
      await LedgerService.recordEntry(
        {
          userId,
          balanceId: usdtBalance.id,
          assetSymbol: 'USDT',
          amountChange: `+${returnToWallet.toFixed(8)}`,
          balanceAfter: newAvailable,
          referenceType: 'POSITION_CLOSE_RETURN',
          referenceId: `pos_close_${position.id}_${Date.now()}`,
        },
        tx
      );

      // Update position status
      const existingRealized = parseFloat(position.realizedPnl || '0');
      const updatedTotalRealized = (existingRealized + netRealizedPnl).toFixed(2);

      let updatedPosition: any;
      if (isFullClose) {
        updatedPosition = await tx.position.update({
          where: { id: position.id },
          data: {
            status: 'CLOSED',
            quantity: '0.00000000',
            margin: '0.00',
            closePrice: execPriceStr,
            closedAt: new Date(),
            realizedPnl: updatedTotalRealized,
            unrealizedPnl: '0.00',
            unrealizedPnlPercent: '0.00',
          },
        });
      } else {
        const remainingQty = (currentQty - closeQty).toFixed(8);
        const remainingMargin = (totalMargin - marginToRelease).toFixed(2);
        updatedPosition = await tx.position.update({
          where: { id: position.id },
          data: {
            status: 'PARTIALLY_CLOSED',
            quantity: remainingQty,
            margin: remainingMargin,
            realizedPnl: updatedTotalRealized,
          },
        });
      }

      // Record trade and transaction
      if (baseAsset) {
        await tx.trade.create({
          data: {
            userId,
            baseAssetId: baseAsset.id,
            quoteAssetId: quoteAsset.id,
            side: position.side === 'LONG' ? 'SELL' : 'BUY',
            price: execPriceStr,
            quantity: closeQty.toFixed(8),
            totalValue: exitNotional.toFixed(2),
            fee: exitFee.toFixed(4),
          },
        });
      }

      // Create notification
      const pnlPrefix = netRealizedPnl >= 0 ? '+' : '';
      await NotificationService.create(
        userId,
        `Position Closed: ${position.side} ${position.symbol} (${reason})`,
        `Closed ${closeQty.toFixed(4)} ${position.symbol} at $${execPriceStr}. Realized P&L: ${pnlPrefix}$${netRealizedPnl.toFixed(2)} USDT. Returned: $${returnToWallet.toFixed(2)} USDT.`,
        reason === 'LIQUIDATION' ? 'SECURITY' : 'TRADE',
        tx
      );

      logger.info(
        { positionId: position.id, userId, symbol: position.symbol, reason, netRealizedPnl, returnToWallet },
        'Position closed successfully'
      );

      return {
        position: updatedPosition,
        realizedPnl: netRealizedPnl.toFixed(2),
        exitPrice: execPriceStr,
        returnedToWallet: returnToWallet.toFixed(2),
        reason,
      };
    });
  }

  /**
   * Updates Take Profit and Stop Loss for an open position
   */
  static async updateTPSL(params: UpdateTPSLParams) {
    const { userId, positionId, tpPrice, slPrice } = params;

    const position = await prisma.position.findUnique({ where: { id: positionId } });
    if (!position) {
      throw new AppError('POSITION_NOT_FOUND', `Position ${positionId} not found`, 404);
    }

    if (position.userId !== userId) {
      throw new AppError('UNAUTHORIZED', 'Cannot modify positions belonging to other traders', 403);
    }

    if (position.status === 'CLOSED') {
      throw new AppError('POSITION_CLOSED', 'Cannot update TP/SL on a closed position', 400);
    }

    const entryPrice = parseFloat(position.entryPrice);
    const tpNum = tpPrice && FinancialMath.isPositive(tpPrice) ? parseFloat(tpPrice) : null;
    const slNum = slPrice && FinancialMath.isPositive(slPrice) ? parseFloat(slPrice) : null;

    if (tpNum !== null) {
      if (position.side === 'LONG' && tpNum <= entryPrice) {
        throw new AppError('INVALID_TP', `Take Profit for LONG must be above entry price ($${position.entryPrice})`, 400);
      }
      if (position.side === 'SHORT' && tpNum >= entryPrice) {
        throw new AppError('INVALID_TP', `Take Profit for SHORT must be below entry price ($${position.entryPrice})`, 400);
      }
    }

    if (slNum !== null) {
      if (position.side === 'LONG' && slNum >= entryPrice) {
        throw new AppError('INVALID_SL', `Stop Loss for LONG must be below entry price ($${position.entryPrice})`, 400);
      }
      if (position.side === 'SHORT' && slNum <= entryPrice) {
        throw new AppError('INVALID_SL', `Stop Loss for SHORT must be above entry price ($${position.entryPrice})`, 400);
      }
    }

    const updated = await prisma.position.update({
      where: { id: position.id },
      data: {
        tpPrice: tpNum !== null ? tpNum.toFixed(position.symbol === 'ADA' ? 4 : 2) : null,
        slPrice: slNum !== null ? slNum.toFixed(position.symbol === 'ADA' ? 4 : 2) : null,
      },
    });

    return updated;
  }

  /**
   * List positions for a user with live mark prices & real-time unrealized P&L
   */
  static async getUserPositions(userId: string, symbol?: string, status: string = 'ALL') {
    const where: any = { userId };
    if (symbol) {
      where.symbol = symbol.toUpperCase().replace('/USDT', '').replace('USDT', '').trim();
    }
    if (status !== 'ALL') {
      where.status = status;
    }

    const positions = await prisma.position.findMany({ where });

    return positions.map((pos) => {
      const liveMarket = MarketDataService.getCurrentPrice(pos.symbol);
      const livePrice = parseFloat(liveMarket.price) || parseFloat(pos.currentPrice);
      const entryPrice = parseFloat(pos.entryPrice);
      const qty = parseFloat(pos.quantity);
      const margin = parseFloat(pos.margin);

      let unrealizedPnl = 0;
      let unrealizedPnlPercent = 0;

      if (pos.status === 'OPEN' || pos.status === 'PARTIALLY_CLOSED') {
        if (pos.side === 'LONG') {
          unrealizedPnl = (livePrice - entryPrice) * qty;
        } else {
          unrealizedPnl = (entryPrice - livePrice) * qty;
        }

        if (margin > 0) {
          unrealizedPnlPercent = (unrealizedPnl / margin) * 100;
        }
      }

      return {
        ...pos,
        currentPrice: livePrice.toFixed(pos.symbol === 'ADA' ? 4 : 2),
        unrealizedPnl: unrealizedPnl.toFixed(2),
        unrealizedPnlPercent: unrealizedPnlPercent.toFixed(2),
      };
    });
  }

  /**
   * Called on every live market price tick:
   * 1. Updates live P&L for all active positions
   * 2. Checks automated TP (Take Profit) trigger
   * 3. Checks automated SL (Stop Loss) trigger
   * 4. Checks automated Liquidation trigger
   */
  static async onPriceTick(symbol: string, currentPrice: number, timestamp: number) {
    if (!currentPrice || currentPrice <= 0) return;

    const openPositions = await prisma.position.findMany({
      where: {
        symbol: symbol.toUpperCase(),
        status: { in: ['OPEN', 'PARTIALLY_CLOSED'] },
      },
    });

    if (openPositions.length === 0) return;

    for (const pos of openPositions) {
      const entryPrice = parseFloat(pos.entryPrice);
      const qty = parseFloat(pos.quantity);
      const margin = parseFloat(pos.margin);

      // Compute P&L
      const pnl =
        pos.side === 'LONG'
          ? (currentPrice - entryPrice) * qty
          : (entryPrice - currentPrice) * qty;

      const pnlPercent = margin > 0 ? (pnl / margin) * 100 : 0;

      // Check Automated Triggers
      let triggeredReason: 'TAKE_PROFIT' | 'STOP_LOSS' | 'LIQUIDATION' | null = null;

      // 1. Check Take Profit
      if (pos.tpPrice) {
        const tp = parseFloat(pos.tpPrice);
        if (pos.side === 'LONG' && currentPrice >= tp) triggeredReason = 'TAKE_PROFIT';
        if (pos.side === 'SHORT' && currentPrice <= tp) triggeredReason = 'TAKE_PROFIT';
      }

      // 2. Check Stop Loss
      if (!triggeredReason && pos.slPrice) {
        const sl = parseFloat(pos.slPrice);
        if (pos.side === 'LONG' && currentPrice <= sl) triggeredReason = 'STOP_LOSS';
        if (pos.side === 'SHORT' && currentPrice >= sl) triggeredReason = 'STOP_LOSS';
      }

      // 3. Check Liquidation
      if (!triggeredReason && pos.liquidationPrice) {
        const liq = parseFloat(pos.liquidationPrice);
        if (pos.side === 'LONG' && currentPrice <= liq) triggeredReason = 'LIQUIDATION';
        if (pos.side === 'SHORT' && currentPrice >= liq) triggeredReason = 'LIQUIDATION';
      }

      if (triggeredReason) {
        try {
          await this.closePosition({
            userId: pos.userId,
            positionId: pos.id,
            reason: triggeredReason,
          });
        } catch (err) {
          logger.error({ err, positionId: pos.id, triggeredReason }, 'Failed to auto-execute position trigger');
        }
      } else {
        // Update in-memory position state
        await prisma.position.update({
          where: { id: pos.id },
          data: {
            currentPrice: currentPrice.toFixed(pos.symbol === 'ADA' ? 4 : 2),
            unrealizedPnl: pnl.toFixed(2),
            unrealizedPnlPercent: pnlPercent.toFixed(2),
          },
        });
      }
    }
  }
}
