import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWalletStore } from '../store/useWalletStore.ts';
import { useMarketStore } from '../store/useMarketStore.ts';
import {
  Wallet,
  ArrowDownRight,
  ArrowUpRight,
  RefreshCw,
  TrendingUp,
  History,
  ShieldCheck,
  Coins,
  ArrowLeftRight,
} from 'lucide-react';

export function WalletPage() {
  const navigate = useNavigate();
  const {
    wallet,
    fetchWallet,
    transactions,
    fetchTransactions,
    setDepositModalOpen,
    setWithdrawModalOpen,
    loading,
  } = useWalletStore();
  const { setSelectedSymbol } = useMarketStore();

  const [txFilter, setTxFilter] = useState<string>('ALL');

  useEffect(() => {
    fetchWallet();
    fetchTransactions(txFilter === 'ALL' ? undefined : txFilter);
  }, [fetchWallet, fetchTransactions, txFilter]);

  const handleTradeClick = (symbol: string) => {
    if (symbol !== 'USDT') {
      setSelectedSymbol(symbol);
      navigate(`/trade/${symbol}`);
    }
  };

  return (
    <div className="w-full max-w-full min-w-0 space-y-6">
      {/* Wallet Overview Hero Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-8 relative overflow-hidden shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-6 relative z-10">
          <div>
            <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400 text-xs font-semibold uppercase tracking-wider mb-2">
              <Wallet className="w-4 h-4 text-emerald-500" />
              Total Estimated Portfolio Balance
            </div>
            <div className="flex items-baseline gap-3">
              <h1 className="text-3xl sm:text-4xl font-black font-mono text-slate-900 dark:text-slate-100">
                ${wallet?.totalEstimatedUSDT || '0.00'}
              </h1>
              <span className="text-sm font-bold text-slate-400 dark:text-slate-500">USDT</span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              Verified account balances • Secure digital custody
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full sm:w-auto">
            <button
              onClick={() => setDepositModalOpen(true, 'USDT')}
              className="flex-1 sm:flex-none px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition shadow-lg shadow-emerald-500/10 min-h-[44px]"
            >
              <ArrowDownRight className="w-4 h-4" /> Deposit USDT
            </button>
            <button
              onClick={() => setWithdrawModalOpen(true, 'BTC')}
              className="flex-1 sm:flex-none px-4 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700/60 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition min-h-[44px]"
            >
              <ArrowUpRight className="w-4 h-4" /> Withdraw
            </button>
            <button
              onClick={() => {
                fetchWallet();
                fetchTransactions(txFilter === 'ALL' ? undefined : txFilter);
              }}
              className="p-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 rounded-xl transition min-h-[44px] min-w-[44px] flex items-center justify-center"
              title="Refresh Balances"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {/* Asset Balances Grid */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 sm:p-6 shadow-sm overflow-hidden">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800 mb-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Coins className="w-4 h-4 text-emerald-500" /> Asset Balances & Custody Vault
            </h2>
            <p className="text-[10px] text-slate-400 mt-0.5">Real-time user balance breakdown</p>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
            {wallet?.balances?.length || 0} Assets
          </span>
        </div>

        {/* Mobile Asset Cards (block md:hidden) */}
        <div className="block md:hidden space-y-3">
          {wallet?.balances?.map((b) => (
            <div
              key={b.id}
              className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-3"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-slate-200 dark:bg-slate-800 border border-slate-200 dark:border-slate-700/60 flex items-center justify-center font-bold text-slate-700 dark:text-slate-200 font-sans text-xs">
                    {b.symbol.slice(0, 3)}
                  </div>
                  <div>
                    <div className="font-bold text-slate-900 dark:text-slate-100 font-sans">{b.name}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 font-sans">{b.symbol}</div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-bold font-mono text-emerald-600 dark:text-emerald-400">
                    ${b.valueInUSDT}
                  </div>
                  <div className="text-[11px] font-mono text-slate-400">
                    @ ${b.price}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs font-mono pt-2 border-t border-slate-200/60 dark:border-slate-800/60">
                <div>
                  <span className="text-[10px] text-slate-400 block font-sans">Available</span>
                  <span className="font-bold text-slate-900 dark:text-slate-100">{b.available}</span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-slate-400 block font-sans">In Orders (Locked)</span>
                  <span className="text-slate-500 dark:text-slate-400">{b.locked}</span>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-slate-200/60 dark:border-slate-800/60">
                <button
                  onClick={() => setDepositModalOpen(true, b.symbol)}
                  className="flex-1 py-2 bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-semibold transition min-h-[38px]"
                >
                  Deposit
                </button>
                <button
                  onClick={() => setWithdrawModalOpen(true, b.symbol)}
                  className="flex-1 py-2 bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-semibold transition min-h-[38px]"
                >
                  Withdraw
                </button>
                {b.symbol !== 'USDT' && (
                  <button
                    onClick={() => handleTradeClick(b.symbol)}
                    className="flex-1 py-2 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1 min-h-[38px]"
                  >
                    <TrendingUp className="w-3.5 h-3.5" /> Trade
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Desktop Table (hidden md:block) */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="text-slate-400 border-b border-slate-100 dark:border-slate-800/80">
                <th className="pb-3 font-semibold">Asset</th>
                <th className="pb-3 font-semibold text-right">Available Balance</th>
                <th className="pb-3 font-semibold text-right">Locked Balance</th>
                <th className="pb-3 font-semibold text-right">Unit Price</th>
                <th className="pb-3 font-semibold text-right">Total Value (USDT)</th>
                <th className="pb-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/40 font-mono">
              {wallet?.balances?.map((b) => (
                <tr key={b.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition group">
                  <td className="py-3.5">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700/60 flex items-center justify-center font-bold text-slate-700 dark:text-slate-200 font-sans text-xs shadow-inner">
                        {b.symbol.slice(0, 3)}
                      </div>
                      <div>
                        <div className="font-bold text-slate-900 dark:text-slate-100 font-sans">{b.name}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 font-sans">{b.symbol}</div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3.5 text-right text-slate-900 dark:text-slate-100 font-bold">{b.available}</td>
                  <td className="py-3.5 text-right text-slate-500 dark:text-slate-400">{b.locked}</td>
                  <td className="py-3.5 text-right text-slate-600 dark:text-slate-300">${b.price}</td>
                  <td className="py-3.5 text-right text-emerald-600 dark:text-emerald-400 font-bold text-sm">${b.valueInUSDT}</td>
                  <td className="py-3.5 text-right">
                    <div className="flex items-center justify-end gap-1.5 font-sans">
                      <button
                        onClick={() => setDepositModalOpen(true, b.symbol)}
                        className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg text-[11px] font-semibold transition"
                      >
                        Deposit
                      </button>
                      <button
                        onClick={() => setWithdrawModalOpen(true, b.symbol)}
                        className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg text-[11px] font-semibold transition"
                      >
                        Withdraw
                      </button>
                      {b.symbol !== 'USDT' && (
                        <button
                          onClick={() => handleTradeClick(b.symbol)}
                          className="px-2.5 py-1 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 rounded-lg text-[11px] font-bold transition flex items-center gap-1"
                        >
                          <TrendingUp className="w-3 h-3" /> Trade
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Quick Transactions Feed */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 sm:p-6 shadow-sm overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800 mb-4 gap-3">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-emerald-500" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Recent Wallet Activity</h2>
          </div>

          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-950 p-1 rounded-xl border border-slate-200 dark:border-slate-800 text-xs overflow-x-auto no-scrollbar max-w-full">
            {['ALL', 'DEPOSIT', 'WITHDRAWAL', 'BUY', 'SELL'].map((f) => (
              <button
                key={f}
                onClick={() => setTxFilter(f)}
                className={`px-2.5 py-1 rounded-lg font-medium whitespace-nowrap transition ${
                  txFilter === f
                    ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {transactions.length === 0 ? (
          <div className="text-center py-10 text-slate-400 dark:text-slate-500 text-xs">
            No transactions found for the selected filter.
          </div>
        ) : (
          <>
            {/* Mobile Quick Transactions (block md:hidden) */}
            <div className="block md:hidden space-y-2.5">
              {transactions.slice(0, 10).map((tx) => {
                const isCredit = tx.type === 'DEPOSIT' || tx.type === 'BUY';
                return (
                  <div
                    key={tx.id}
                    className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            isCredit
                              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                              : 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {tx.type}
                        </span>
                        <span className="font-bold text-slate-900 dark:text-slate-100 font-sans">
                          {tx.asset?.symbol || 'USDT'}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400 font-sans mt-1">
                        {new Date(tx.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric' })}{' '}
                        {new Date(tx.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>

                    <div className="text-right font-mono">
                      <div className={`font-bold ${isCredit ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-900 dark:text-slate-100'}`}>
                        {isCredit ? '+' : '-'}{tx.amount}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        Fee: ${tx.fee}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table (hidden md:block) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-slate-400 border-b border-slate-100 dark:border-slate-800/80">
                    <th className="pb-3 font-semibold">Date & Time</th>
                    <th className="pb-3 font-semibold">Type</th>
                    <th className="pb-3 font-semibold">Asset</th>
                    <th className="pb-3 font-semibold text-right">Amount</th>
                    <th className="pb-3 font-semibold text-right">Fee</th>
                    <th className="pb-3 font-semibold text-center">Status</th>
                    <th className="pb-3 font-semibold">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/40 font-mono">
                  {transactions.slice(0, 10).map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition">
                      <td className="py-3 text-slate-500 dark:text-slate-400 text-[11px]">
                        {new Date(tx.createdAt).toLocaleString()}
                      </td>
                      <td className="py-3">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            tx.type === 'DEPOSIT' || tx.type === 'BUY'
                              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                              : 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {tx.type}
                        </span>
                      </td>
                      <td className="py-3 font-bold text-slate-900 dark:text-slate-200 font-sans">
                        {tx.asset?.symbol || 'USDT'}
                      </td>
                      <td className="py-3 text-right text-slate-900 dark:text-slate-100 font-semibold">{tx.amount}</td>
                      <td className="py-3 text-right text-slate-500 dark:text-slate-400">${tx.fee}</td>
                      <td className="py-3 text-center">
                        <span className="text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-2 py-0.5 rounded">
                          {tx.status}
                        </span>
                      </td>
                      <td className="py-3 text-slate-500 dark:text-slate-400 text-[11px] font-sans truncate max-w-[200px]">
                        {tx.notes || '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
