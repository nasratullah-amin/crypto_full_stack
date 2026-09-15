import { useEffect } from 'react';
import { useWalletStore } from '../store/useWalletStore.ts';
import { TrendingUp, DollarSign, Activity, PieChart } from 'lucide-react';

export function PortfolioView() {
  const { portfolio, fetchPortfolio } = useWalletStore();

  useEffect(() => {
    fetchPortfolio();
  }, [fetchPortfolio]);

  const netPL = portfolio?.netProfitLoss || '0.00';
  const isProfit = parseFloat(netPL) >= 0;

  return (
    <div className="space-y-6">
      {/* Top Metrics Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs mb-2">
            <span className="font-semibold uppercase tracking-wider">Estimated Net Value</span>
            <DollarSign className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-black font-mono text-slate-900 dark:text-slate-100">
            ${portfolio?.totalEstimatedUSDT || '0.00'}{' '}
            <span className="text-xs text-slate-400 dark:text-slate-500 font-sans">USDT</span>
          </div>
          <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-2">Aggregated across all crypto holdings</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs mb-2">
            <span className="font-semibold uppercase tracking-wider">Simulated P/L</span>
            <TrendingUp className={`w-4 h-4 ${isProfit ? 'text-emerald-500' : 'text-rose-500'}`} />
          </div>
          <div
            className={`text-2xl font-black font-mono ${
              isProfit ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {isProfit ? `+$${netPL}` : `-$${Math.abs(parseFloat(netPL)).toFixed(2)}`}{' '}
            <span className="text-xs font-sans text-slate-400 dark:text-slate-500">USDT</span>
          </div>
          <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-2">Realized & unrealized market delta</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs mb-2">
            <span className="font-semibold uppercase tracking-wider">Executed Trades</span>
            <Activity className="w-4 h-4 text-sky-500" />
          </div>
          <div className="text-2xl font-black font-mono text-slate-900 dark:text-slate-100">
            {portfolio?.tradesCount || 0}{' '}
            <span className="text-xs text-slate-400 dark:text-slate-500 font-sans">Orders</span>
          </div>
          <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-2">Total spot orders filled on exchange</p>
        </div>
      </div>

      {/* Allocation Breakdown */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800 mb-6">
          <div className="flex items-center gap-2">
            <PieChart className="w-4 h-4 text-emerald-500" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Portfolio Asset Allocation</h2>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">100% Normalized</span>
        </div>

        {/* Multi-segment Progress Bar */}
        <div className="w-full h-4 bg-slate-100 dark:bg-slate-950 rounded-full overflow-hidden flex border border-slate-200 dark:border-slate-800 mb-6">
          {portfolio?.allocation?.map((item, idx) => {
            const colors = [
              'bg-emerald-500',
              'bg-sky-500',
              'bg-amber-500',
              'bg-indigo-500',
              'bg-rose-500',
              'bg-teal-500',
            ];
            const color = colors[idx % colors.length];
            return (
              <div
                key={item.symbol}
                style={{ width: `${item.percentage}%` }}
                className={`${color} transition-all duration-500 relative group cursor-pointer`}
                title={`${item.symbol}: ${item.percentage}%`}
              />
            );
          })}
        </div>

        {/* Allocation Cards Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {portfolio?.allocation?.map((item, idx) => {
            const dotColors = [
              'bg-emerald-500',
              'bg-sky-500',
              'bg-amber-500',
              'bg-indigo-500',
              'bg-rose-500',
              'bg-teal-500',
            ];
            return (
              <div
                key={item.symbol}
                className="p-4 bg-slate-50 dark:bg-slate-950/60 rounded-xl border border-slate-200/80 dark:border-slate-800/80 space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-full ${dotColors[idx % dotColors.length]}`} />
                    <span className="font-bold text-xs text-slate-800 dark:text-slate-200">{item.symbol}</span>
                  </div>
                  <span className="font-mono text-xs font-bold text-slate-900 dark:text-slate-100">
                    {item.percentage}%
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                  {item.amount} {item.symbol}
                </div>
                <div className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 font-mono">
                  ${item.valueInUSDT} USDT
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
