import { prisma } from '../db/prisma.ts';
import { FinancialMath } from '../utils/math.ts';
import { WalletService } from './wallet.service.ts';

export class PortfolioService {
  static async getPortfolioMetrics(userId: string) {
    const walletOverview = await WalletService.getWalletOverview(userId);
    const trades = await prisma.trade.findMany({
      where: { userId },
      include: { baseAsset: true },
    });

    let totalInvestedUSDT = '0.00';
    let totalRealizedFromSales = '0.00';

    for (const trade of trades) {
      if (trade.side === 'BUY') {
        totalInvestedUSDT = FinancialMath.add(totalInvestedUSDT, trade.totalValue);
      } else {
        totalRealizedFromSales = FinancialMath.add(totalRealizedFromSales, trade.totalValue);
      }
    }

    const currentHoldingsValue = walletOverview.totalEstimatedUSDT;
    const netProfitLoss = FinancialMath.subtract(
      FinancialMath.add(currentHoldingsValue, totalRealizedFromSales),
      totalInvestedUSDT.startsWith('0') && totalInvestedUSDT === '0.00' ? currentHoldingsValue : totalInvestedUSDT
    );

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
      netProfitLoss: FinancialMath.formatCurrency(netProfitLoss, 2),
      tradesCount: trades.length,
      allocation,
      balances: walletOverview.balances,
    };
  }
}
