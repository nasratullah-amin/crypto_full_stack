import { prisma } from '../db/prisma.ts';
import { FinancialMath } from '../utils/math.ts';
import { WalletService } from './wallet.service.ts';

export class PortfolioService {
  static async getPortfolioMetrics(userId: string) {
    const walletOverview = await WalletService.getWalletOverview(userId);
    const trades = await prisma.trade.findMany({
      where: { userId },
      include: { baseAsset: true },
      orderBy: { createdAt: 'asc' },
    });

    // Track running position and realized P&L per asset
    const assetPositions: Record<
      string,
      {
        posQty: string;
        avgEntryPrice: string;
        totalRealizedPL: string;
      }
    > = {};

    for (const trade of trades) {
      const sym = trade.baseAsset?.symbol || 'BTC';
      if (!assetPositions[sym]) {
        assetPositions[sym] = {
          posQty: '0.00000000',
          avgEntryPrice: '0.00000000',
          totalRealizedPL: '0.00000000',
        };
      }

      const pos = assetPositions[sym];
      const tradeQty = trade.quantity;
      const tradePrice = trade.price;
      const tradeFee = trade.fee || '0.00';

      if (trade.side === 'BUY') {
        const cost = FinancialMath.multiply(tradeQty, tradePrice);
        const newQty = FinancialMath.add(pos.posQty, tradeQty);
        if (parseFloat(pos.posQty) <= 0) {
          pos.avgEntryPrice = tradePrice;
        } else if (parseFloat(newQty) > 0) {
          const prevTotalCost = FinancialMath.multiply(pos.posQty, pos.avgEntryPrice);
          pos.avgEntryPrice = FinancialMath.divide(FinancialMath.add(prevTotalCost, cost), newQty);
        }
        pos.posQty = newQty;
      } else {
        // SELL
        const currentAvg = pos.avgEntryPrice;
        const priceDelta = FinancialMath.subtract(tradePrice, currentAvg);
        const grossSalePL = FinancialMath.multiply(tradeQty, priceDelta);
        const netSalePL = FinancialMath.subtract(grossSalePL, tradeFee);

        pos.totalRealizedPL = FinancialMath.add(pos.totalRealizedPL, netSalePL);
        const remainingQty = FinancialMath.subtract(pos.posQty, tradeQty);
        pos.posQty = parseFloat(remainingQty) > 0 ? remainingQty : '0.00000000';
        if (parseFloat(pos.posQty) <= 0) {
          pos.avgEntryPrice = '0.00000000';
        }
      }
    }

    const currentHoldingsValue = walletOverview.totalEstimatedUSDT;
    let totalUnrealizedPL = '0.00000000';
    let totalRealizedPL = '0.00000000';

    // Build positions array for all assets held or traded
    const positions = walletOverview.balances
      .filter((b) => parseFloat(b.total) > 0 || (assetPositions[b.symbol] && parseFloat(assetPositions[b.symbol].totalRealizedPL) !== 0))
      .map((b) => {
        const sym = b.symbol;
        const isUSDT = sym === 'USDT';
        const tracker = assetPositions[sym] || {
          posQty: '0.00000000',
          avgEntryPrice: '0.00000000',
          totalRealizedPL: '0.00000000',
        };

        const totalQty = b.total;
        const currentPrice = isUSDT ? '1.00' : b.price || '0.00';
        const marketValue = isUSDT ? totalQty : FinancialMath.multiply(totalQty, currentPrice);
        const avgEntry = isUSDT ? '1.00' : tracker.avgEntryPrice;
        const costBasis = isUSDT ? totalQty : FinancialMath.multiply(totalQty, avgEntry);

        let unrealizedPL = '0.00000000';
        let unrealizedPLPercent = '0.00';

        if (!isUSDT && parseFloat(totalQty) > 0 && parseFloat(avgEntry) > 0) {
          unrealizedPL = FinancialMath.subtract(marketValue, costBasis);
          const pct = FinancialMath.multiply(
            FinancialMath.divide(FinancialMath.subtract(currentPrice, avgEntry), avgEntry),
            '100'
          );
          unrealizedPLPercent = FinancialMath.formatCurrency(pct, 2);
        }

        const realizedPL = tracker.totalRealizedPL;
        totalUnrealizedPL = FinancialMath.add(totalUnrealizedPL, unrealizedPL);
        totalRealizedPL = FinancialMath.add(totalRealizedPL, realizedPL);

        return {
          symbol: sym,
          name: b.name,
          total: b.total,
          available: b.available,
          locked: b.locked,
          currentPrice: FinancialMath.formatCurrency(currentPrice, parseFloat(currentPrice) >= 100 ? 2 : 4),
          avgEntryPrice: FinancialMath.formatCurrency(avgEntry, parseFloat(avgEntry) >= 100 ? 2 : 4),
          marketValue: FinancialMath.formatCurrency(marketValue, 2),
          costBasis: FinancialMath.formatCurrency(costBasis, 2),
          unrealizedPL: FinancialMath.formatCurrency(unrealizedPL, 2),
          unrealizedPLPercent,
          realizedPL: FinancialMath.formatCurrency(realizedPL, 2),
        };
      });

    const netProfitLoss = FinancialMath.add(totalUnrealizedPL, totalRealizedPL);

    // Fetch live leveraged / margin positions
    const leveragedPositions = await prisma.position.findMany({
      where: { userId },
    });

    let leveragedUnrealized = 0;
    let leveragedRealized = 0;
    const formattedLeveragedPositions = leveragedPositions.map((pos) => {
      const liveMarket = prisma.asset ? (pos.symbol === 'BTC' ? 76500 : 2680) : 0; // fallback
      const currentPriceNum = parseFloat(pos.currentPrice) || liveMarket;
      const entryPriceNum = parseFloat(pos.entryPrice);
      const qtyNum = parseFloat(pos.quantity);
      const marginNum = parseFloat(pos.margin);

      let uPnl = 0;
      let uPnlPct = 0;
      if (pos.status === 'OPEN' || pos.status === 'PARTIALLY_CLOSED') {
        uPnl = pos.side === 'LONG' ? (currentPriceNum - entryPriceNum) * qtyNum : (entryPriceNum - currentPriceNum) * qtyNum;
        if (marginNum > 0) uPnlPct = (uPnl / marginNum) * 100;
        leveragedUnrealized += uPnl;
      }
      leveragedRealized += parseFloat(pos.realizedPnl || '0');

      return {
        id: pos.id,
        symbol: pos.symbol,
        side: pos.side,
        quantity: pos.quantity,
        entryPrice: pos.entryPrice,
        currentPrice: currentPriceNum.toFixed(pos.symbol === 'ADA' ? 4 : 2),
        margin: pos.margin,
        leverage: pos.leverage,
        liquidationPrice: pos.liquidationPrice,
        unrealizedPnl: uPnl.toFixed(2),
        unrealizedPnlPercent: uPnlPct.toFixed(2),
        realizedPnl: pos.realizedPnl,
        tpPrice: pos.tpPrice,
        slPrice: pos.slPrice,
        status: pos.status,
        createdAt: pos.createdAt,
      };
    });

    const combinedUnrealized = (parseFloat(totalUnrealizedPL) + leveragedUnrealized).toFixed(2);
    const combinedRealized = (parseFloat(totalRealizedPL) + leveragedRealized).toFixed(2);
    const combinedNet = (parseFloat(combinedUnrealized) + parseFloat(combinedRealized)).toFixed(2);

    const allocation = walletOverview.balances
      .filter((b) => parseFloat(b.valueInUSDT) > 0)
      .map((b) => ({
        symbol: b.symbol,
        name: b.name,
        amount: b.total,
        valueInUSDT: b.valueInUSDT,
        percentage:
          parseFloat(currentHoldingsValue) > 0
            ? ((parseFloat(b.valueInUSDT) / parseFloat(currentHoldingsValue)) * 100).toFixed(2)
            : '0.00',
      }));

    return {
      totalEstimatedUSDT: currentHoldingsValue,
      unrealizedProfitLoss: combinedUnrealized,
      realizedProfitLoss: combinedRealized,
      netProfitLoss: combinedNet,
      tradesCount: trades.length,
      positions,
      leveragedPositions: formattedLeveragedPositions,
      allocation,
      balances: walletOverview.balances,
    };
  }
}
