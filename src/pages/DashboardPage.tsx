import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '../store/useAuthStore.ts';
import { useWalletStore } from '../store/useWalletStore.ts';
import { useMarketStore } from '../store/useMarketStore.ts';
import { useNotificationStore } from '../store/useNotificationStore.ts';
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  PieChart,
  ArrowUpRight,
  ShieldCheck,
  PlusCircle,
  BarChart3,
  History,
  ArrowLeftRight,
  Bell,
  Coins,
  Sparkles,
} from 'lucide-react';

export function DashboardPage() {
  const { user } = useAuthStore();
  const { wallet, portfolio, trades, transactions, fetchWallet, fetchPortfolio, fetchTrades, fetchTransactions, setDepositModalOpen } =
    useWalletStore();
  const { assets, fetchMarkets } = useMarketStore();
  const { notifications, fetchNotifications } = useNotificationStore();

  useEffect(() => {
    fetchMarkets();
    if (user) {
      fetchWallet();
      fetchPortfolio();
      fetchTrades();
      fetchTransactions();
      fetchNotifications();
    }
  }, [user, fetchMarkets, fetchWallet, fetchPortfolio, fetchTrades, fetchTransactions, fetchNotifications]);

  const activeHoldingsCount = wallet?.balances.filter((b) => parseFloat(b.total) > 0).length || 0;
  const netPL = portfolio?.netProfitLoss || '0.00';
  const isPositivePL = parseFloat(netPL) >= 0;

  return (
    <div className="space-y-6">
      {/* Top Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Estimated Portfolio Valuation */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 relative overflow-hidden group hover:border-slate-300 dark:hover:border-slate-700 transition shadow-sm">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-xs font-semibold">Total Portfolio Value</span>
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-slate-100 font-mono tracking-tight">
            ${wallet?.totalEstimatedUSDT || '10,000.00'}{' '}
            <span className="text-xs font-normal text-slate-500 dark:text-slate-400">USDT</span>
          </div>
          <div className="mt-3 flex items-center justify-between text-[11px]">
            <span className="text-slate-500 dark:text-slate-400">Available Liquid Funds</span>
            <button
              onClick={() => setDepositModalOpen(true, 'USDT')}
              className="text-emerald-600 dark:text-emerald-400 hover:underline font-semibold flex items-center gap-1 cursor-pointer"
            >
              <PlusCircle className="w-3 h-3" /> Deposit USDT
            </button>
          </div>
        </div>

        {/* Total Net P/L */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 relative overflow-hidden group hover:border-slate-300 dark:hover:border-slate-700 transition shadow-sm">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-xs font-semibold">Net Profit / Loss</span>
            <div
              className={`p-2 rounded-xl ${
                isPositivePL
                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                  : 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
              }`}
            >
              {isPositivePL ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
            </div>
          </div>
          <div
            className={`text-2xl font-black font-mono tracking-tight ${
              isPositivePL ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {isPositivePL ? `+$${netPL}` : `-$${Math.abs(parseFloat(netPL)).toFixed(2)}`}
          </div>
          <div className="mt-3 text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between">
            <span>Trade Performance</span>
            <Link to="/portfolio" className="text-slate-700 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 transition font-medium">
              View Breakdown →
            </Link>
          </div>
        </div>

        {/* Active Holding Assets */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 relative overflow-hidden group hover:border-slate-300 dark:hover:border-slate-700 transition shadow-sm">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-xs font-semibold">Active Assets Held</span>
            <div className="p-2 rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400">
              <Coins className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-slate-100 font-mono tracking-tight">
            {activeHoldingsCount}{' '}
            <span className="text-xs font-normal text-slate-500 dark:text-slate-400">/ {assets.length} Markets</span>
          </div>
          <div className="mt-3 text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between">
            <span>Portfolio Allocation</span>
            <Link to="/wallet" className="text-slate-700 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 transition font-medium">
              Manage Balances →
            </Link>
          </div>
        </div>

        {/* Account Security / Status */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 relative overflow-hidden group hover:border-slate-300 dark:hover:border-slate-700 transition shadow-sm">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-xs font-semibold">Security & Verification</span>
            <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
              <ShieldCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
            <span className="inline-block w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
            {user ? `${user.role} • ${user.status}` : 'TRADER'}
          </div>
          <div className="mt-3 text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between">
            <span>Protected Active Session</span>
            <Link to="/security" className="text-slate-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition font-medium">
              Security Center →
            </Link>
          </div>
        </div>
      </div>

      {/* Main Grid: Markets Overview & Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Live Markets Snapshot */}
        <div className="lg:col-span-2 min-w-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 sm:p-6 shadow-sm">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800 mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-emerald-500" /> Live Markets
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Real-time market prices updated continuously</p>
            </div>
            <Link
              to="/markets"
              className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:text-emerald-500 flex items-center gap-1"
            >
              All Markets <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="overflow-x-auto min-w-0">
            <table className="w-full text-left text-xs min-w-0">
              <thead>
                <tr className="text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800/80">
                  <th className="pb-3 font-semibold">Asset</th>
                  <th className="pb-3 font-semibold text-right">Market Price</th>
                  <th className="pb-3 font-semibold text-right">24h Change</th>
                  <th className="hidden sm:table-cell pb-3 font-semibold text-right">24h Volume</th>
                  <th className="pb-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/40">
                {assets.map((asset) => {
                  const changeNum = parseFloat(asset.change24h || '0');
                  const isPositive = changeNum >= 0;

                  return (
                    <tr key={asset.symbol} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition group">
                      <td className="py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 flex items-center justify-center font-black text-xs">
                            {asset.symbol.substring(0, 3)}
                          </div>
                          <div>
                            <div className="font-bold text-slate-800 dark:text-slate-200">{asset.symbol}/USDT</div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400">{asset.name}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 text-right font-mono font-bold text-slate-900 dark:text-slate-100">
                        ${asset.currentPrice}
                      </td>
                      <td className="py-3 text-right">
                        <span
                          className={`inline-flex items-center gap-0.5 font-mono font-semibold px-2 py-0.5 rounded-md text-[11px] ${
                            isPositive
                              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                              : 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {isPositive ? '+' : ''}
                          {asset.change24h}%
                        </span>
                      </td>
                      <td className="hidden sm:table-cell py-3 text-right font-mono text-slate-500 dark:text-slate-400">
                        ${parseFloat(asset.simulatedVolume || '0').toLocaleString()}
                      </td>
                      <td className="py-3 text-right">
                        <Link
                          to={`/trade/${asset.symbol}`}
                          className="px-3 py-1 bg-slate-100 dark:bg-slate-800 hover:bg-emerald-500 hover:text-slate-950 dark:hover:bg-emerald-500 dark:hover:text-slate-950 text-slate-700 dark:text-slate-200 font-bold rounded-lg text-[11px] transition shadow-sm"
                        >
                          Trade
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right 1 Col: Quick Actions & Recent Activity Feed */}
        <div className="space-y-6 min-w-0">
          {/* Quick Action Navigation Card */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 sm:p-6 shadow-sm">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-4 flex items-center gap-2">
              Exchange Quick Launch
            </h3>

            <div className="grid grid-cols-2 gap-3">
              <Link
                to="/trade/BTC"
                className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-emerald-500/40 transition group text-left shadow-sm"
              >
                <BarChart3 className="w-4 h-4 text-emerald-500 mb-2 group-hover:scale-110 transition" />
                <div className="text-xs font-bold text-slate-800 dark:text-slate-200">Terminal</div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400">Buy / Sell assets</div>
              </Link>

              <button
                onClick={() => setDepositModalOpen(true, 'USDT')}
                className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-emerald-500/40 transition group text-left cursor-pointer shadow-sm"
              >
                <PlusCircle className="w-4 h-4 text-emerald-500 mb-2 group-hover:scale-110 transition" />
                <div className="text-xs font-bold text-slate-800 dark:text-slate-200">Deposit</div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400">+1000 USDT</div>
              </button>

              <Link
                to="/portfolio"
                className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-emerald-500/40 transition group text-left shadow-sm"
              >
                <PieChart className="w-4 h-4 text-emerald-500 mb-2 group-hover:scale-110 transition" />
                <div className="text-xs font-bold text-slate-800 dark:text-slate-200">Portfolio</div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400">Asset allocation</div>
              </Link>

              <Link
                to="/security"
                className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-emerald-500/40 transition group text-left shadow-sm"
              >
                <ShieldCheck className="w-4 h-4 text-indigo-500 mb-2 group-hover:scale-110 transition" />
                <div className="text-xs font-bold text-slate-800 dark:text-slate-200">Security</div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400">Password & Auth</div>
              </Link>
            </div>
          </div>

          {/* Recent System & Trade Notifications */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-3">
              <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Bell className="w-3.5 h-3.5 text-emerald-500" /> Recent Notifications
              </h4>
              <Link to="/notifications" className="text-[10px] text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400">
                View All
              </Link>
            </div>

            <div className="space-y-2 max-h-56 overflow-y-auto">
              {notifications.length === 0 ? (
                <p className="text-xs text-slate-400 dark:text-slate-500 text-center py-4">No recent activity notifications</p>
              ) : (
                notifications.slice(0, 4).map((n) => (
                  <div
                    key={n.id}
                    className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800/80 text-xs shadow-sm"
                  >
                    <div className="font-semibold text-slate-900 dark:text-slate-200 text-[11px] mb-0.5">{n.title}</div>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-1">{n.message}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Section: Recent Trades & Transactions Tabs/Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Trades */}
        <div className="min-w-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 sm:p-6 shadow-sm">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-4">
            <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
              <History className="w-4 h-4 text-emerald-500" /> Recent Trade Executions
            </h3>
            <Link to="/trades" className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline">
              Trade History →
            </Link>
          </div>

          {trades.length === 0 ? (
            <div className="text-center py-8 text-slate-400 dark:text-slate-500 text-xs">
              No trades recorded yet. Start by trading BTC, ETH, or SOL.
            </div>
          ) : (
            <div className="space-y-2">
              {trades.slice(0, 5).map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`px-2 py-0.5 rounded font-black text-[10px] ${
                        t.side === 'BUY' ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400' : 'bg-rose-500/20 text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {t.side}
                    </span>
                    <div>
                      <div className="font-bold text-slate-800 dark:text-slate-200">
                        {t.quantity} {t.baseAsset?.symbol || 'BTC'}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">@ ${t.price} USDT</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono font-bold text-slate-800 dark:text-slate-200">${t.totalValue} USDT</div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">Fee: {t.fee} USDT</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Transactions */}
        <div className="min-w-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 sm:p-6 shadow-sm">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-4">
            <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
              <ArrowLeftRight className="w-4 h-4 text-emerald-500" /> Recent Balance Transactions
            </h3>
            <Link to="/transactions" className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline">
              All Transactions →
            </Link>
          </div>

          {transactions.length === 0 ? (
            <div className="text-center py-8 text-slate-400 dark:text-slate-500 text-xs">
              No wallet transactions found.
            </div>
          ) : (
            <div className="space-y-2">
              {transactions.slice(0, 5).map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="px-2 py-0.5 rounded font-mono text-[10px] bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold">
                      {tx.type}
                    </span>
                    <div>
                      <div className="font-bold text-slate-800 dark:text-slate-200">
                        {tx.amount} {tx.asset?.symbol || 'USDT'}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate max-w-[150px]">
                        {tx.notes || 'Exchange transaction'}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="inline-block px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-mono text-[10px]">
                      {tx.status}
                    </span>
                    <div className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">
                      {new Date(tx.createdAt).toLocaleTimeString()}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
