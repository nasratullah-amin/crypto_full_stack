import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useWalletStore } from '../store/useWalletStore.ts';
import {
  PieChart as PieIcon,
  TrendingUp,
  TrendingDown,
  DollarSign,
  Activity,
  ArrowUpRight,
  ShieldCheck,
} from 'lucide-react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
} from 'recharts';

export function PortfolioPage() {
  const { portfolio, fetchPortfolio, wallet, fetchWallet } = useWalletStore();

  useEffect(() => {
    fetchPortfolio();
    fetchWallet();
  }, [fetchPortfolio, fetchWallet]);

  const netPL = portfolio?.netProfitLoss || '0.00';
  const isProfit = parseFloat(netPL) >= 0;

  const ALLOCATION_COLORS = ['#10b981', '#0ea5e9', '#f59e0b', '#6366f1', '#f43f5e', '#14b8a6', '#8b5cf6'];

  const chartData = (portfolio?.allocation || []).map((item, idx) => ({
    name: item.symbol,
    value: parseFloat(item.valueInUSDT || '0'),
    percentage: item.percentage,
    amount: item.amount,
  }));

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-extrabold text-slate-100 flex items-center gap-2">
            <PieIcon className="w-5 h-5 text-emerald-400" /> Portfolio Performance
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Real-time portfolio valuation, asset diversification, and net profit/loss
          </p>
        </div>
      </div>

      {/* Top 3 Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-sm">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
            <span className="font-semibold uppercase tracking-wider">Total Value (USDT)</span>
            <DollarSign className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-3xl font-black font-mono text-slate-100">
            ${portfolio?.totalEstimatedUSDT || '0.00'}{' '}
            <span className="text-xs text-slate-400 font-sans">USDT</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-2">Aggregated valuation across all holdings</p>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-sm">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
            <span className="font-semibold uppercase tracking-wider">Net P/L</span>
            {isProfit ? (
              <TrendingUp className="w-4 h-4 text-emerald-400" />
            ) : (
              <TrendingDown className="w-4 h-4 text-rose-400" />
            )}
          </div>
          <div
            className={`text-3xl font-black font-mono ${
              isProfit ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {isProfit ? `+$${netPL}` : `-$${Math.abs(parseFloat(netPL)).toFixed(2)}`}{' '}
            <span className="text-xs font-sans text-slate-400">USDT</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-2">Realized & unrealized market delta</p>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-sm">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
            <span className="font-semibold uppercase tracking-wider">Total Trades Filled</span>
            <Activity className="w-4 h-4 text-sky-400" />
          </div>
          <div className="text-3xl font-black font-mono text-slate-100">
            {portfolio?.tradesCount || 0}{' '}
            <span className="text-xs text-slate-400 font-sans">Executions</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-2">Exchange settled trades</p>
        </div>
      </div>

      {/* Allocation Breakdown: Chart & Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Visual Donut Chart */}
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-sm flex flex-col justify-between">
          <div className="pb-3 border-b border-slate-800 mb-2">
            <h3 className="text-xs font-bold text-slate-200 flex items-center gap-2">
              <PieIcon className="w-4 h-4 text-emerald-400" /> Asset Weightings
            </h3>
            <p className="text-[10px] text-slate-400">Percentage distribution</p>
          </div>

          <div className="h-56 w-full flex items-center justify-center">
            {chartData.length === 0 ? (
              <p className="text-xs text-slate-500">No holdings to display</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={chartData}
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={75}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {chartData.map((entry, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={ALLOCATION_COLORS[index % ALLOCATION_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#1e293b',
                      borderRadius: '0.75rem',
                      fontSize: '11px',
                      color: '#f8fafc',
                    }}
                    formatter={(value: any) => [`$${parseFloat(value).toFixed(2)} USDT`, 'Value']}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>

          <div className="text-[11px] text-slate-400 text-center">
            Diversification Score: <span className="text-emerald-400 font-bold">Optimal</span>
          </div>
        </div>

        {/* Allocation Cards Grid */}
        <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-sm">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-4">
            <h3 className="text-xs font-bold text-slate-200">Holdings Breakdown & Quantities</h3>
            <Link to="/wallet" className="text-xs text-emerald-400 hover:underline">
              Manage Wallet →
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {portfolio?.allocation?.map((item, idx) => {
              const color = ALLOCATION_COLORS[idx % ALLOCATION_COLORS.length];
              return (
                <div
                  key={item.symbol}
                  className="p-4 bg-slate-950/60 rounded-2xl border border-slate-800/80 space-y-2 hover:border-slate-700 transition"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-full" style={{ backgroundColor: color }} />
                      <span className="font-bold text-xs text-slate-100">{item.symbol}</span>
                      <span className="text-[10px] text-slate-400">{item.name}</span>
                    </div>
                    <span className="font-mono text-xs font-bold text-slate-200">
                      {item.percentage}%
                    </span>
                  </div>

                  {/* Progress bar */}
                  <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${item.percentage}%`, backgroundColor: color }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs font-mono pt-1">
                    <span className="text-slate-400">
                      {item.amount} {item.symbol}
                    </span>
                    <span className="text-emerald-400 font-bold">${item.valueInUSDT} USDT</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
