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
    <div className="space-y-6">
      {/* Wallet Overview Hero Card */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 relative overflow-hidden shadow-xl">
        <div className="flex flex-wrap items-start justify-between gap-6 relative z-10">
          <div>
            <div className="flex items-center gap-2 text-slate-400 text-xs font-semibold uppercase tracking-wider mb-2">
              <Wallet className="w-4 h-4 text-emerald-400" />
              Total Estimated Portfolio Balance
            </div>
            <div className="flex items-baseline gap-3">
              <h1 className="text-3xl sm:text-4xl font-black font-mono text-slate-100">
                ${wallet?.totalEstimatedUSDT || '0.00'}
              </h1>
              <span className="text-sm font-bold text-slate-400">USDT</span>
            </div>
            <p className="text-xs text-slate-400 mt-2 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              Verified account balances • Secure digital custody
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setDepositModalOpen(true, 'USDT')}
              className="px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl font-bold text-xs flex items-center gap-2 transition shadow-lg shadow-emerald-500/10"
            >
              <ArrowDownRight className="w-4 h-4" /> Deposit USDT
            </button>
            <button
              onClick={() => setWithdrawModalOpen(true, 'BTC')}
              className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700/60 rounded-xl font-bold text-xs flex items-center gap-2 transition"
            >
              <ArrowUpRight className="w-4 h-4" /> Withdraw
            </button>
            <button
              onClick={() => {
                fetchWallet();
                fetchTransactions(txFilter === 'ALL' ? undefined : txFilter);
              }}
              className="p-2.5 bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-slate-200 rounded-xl transition"
              title="Refresh Balances"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {/* Asset Balances Grid */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-sm">
        <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-4">
          <div>
            <h2 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              <Coins className="w-4 h-4 text-emerald-400" /> Asset Balances & Custody Vault
            </h2>
            <p className="text-[10px] text-slate-400 mt-0.5">Real-time user balance breakdown</p>
          </div>
          <span className="text-xs text-slate-400 font-mono">
            {wallet?.balances?.length || 0} Assets
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="text-slate-400 border-b border-slate-800/80">
                <th className="pb-3 font-semibold">Asset</th>
                <th className="pb-3 font-semibold text-right">Available Balance</th>
                <th className="pb-3 font-semibold text-right">Locked Balance</th>
                <th className="pb-3 font-semibold text-right">Unit Price</th>
                <th className="pb-3 font-semibold text-right">Total Value (USDT)</th>
                <th className="pb-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/40 font-mono">
              {wallet?.balances?.map((b) => (
                <tr key={b.id} className="hover:bg-slate-800/30 transition group">
                  <td className="py-3.5">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl bg-slate-800 border border-slate-700/60 flex items-center justify-center font-bold text-slate-200 font-sans text-xs shadow-inner">
                        {b.symbol.slice(0, 3)}
                      </div>
                      <div>
                        <div className="font-bold text-slate-100 font-sans">{b.name}</div>
                        <div className="text-[11px] text-slate-400 font-sans">{b.symbol}</div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3.5 text-right text-slate-100 font-bold">{b.available}</td>
                  <td className="py-3.5 text-right text-slate-400">{b.locked}</td>
                  <td className="py-3.5 text-right text-slate-300">${b.price}</td>
                  <td className="py-3.5 text-right text-emerald-400 font-bold text-sm">${b.valueInUSDT}</td>
                  <td className="py-3.5 text-right">
                    <div className="flex items-center justify-end gap-1.5 font-sans">
                      <button
                        onClick={() => setDepositModalOpen(true, b.symbol)}
                        className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-[11px] font-semibold transition"
                      >
                        Deposit
                      </button>
                      <button
                        onClick={() => setWithdrawModalOpen(true, b.symbol)}
                        className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-[11px] font-semibold transition"
                      >
                        Withdraw
                      </button>
                      {b.symbol !== 'USDT' && (
                        <button
                          onClick={() => handleTradeClick(b.symbol)}
                          className="px-2.5 py-1 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 rounded-lg text-[11px] font-bold transition flex items-center gap-1"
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
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between pb-4 border-b border-slate-800 mb-4 gap-2">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-emerald-400" />
            <h2 className="text-sm font-bold text-slate-100">Recent Wallet Activity</h2>
          </div>

          <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs">
            {['ALL', 'DEPOSIT', 'WITHDRAWAL', 'BUY', 'SELL'].map((f) => (
              <button
                key={f}
                onClick={() => setTxFilter(f)}
                className={`px-2.5 py-1 rounded-lg font-medium transition ${
                  txFilter === f
                    ? 'bg-slate-800 text-emerald-400 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {transactions.length === 0 ? (
          <div className="text-center py-10 text-slate-500 text-xs">
            No transactions found for the selected filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-slate-400 border-b border-slate-800/80">
                  <th className="pb-3 font-semibold">Date & Time</th>
                  <th className="pb-3 font-semibold">Type</th>
                  <th className="pb-3 font-semibold">Asset</th>
                  <th className="pb-3 font-semibold text-right">Amount</th>
                  <th className="pb-3 font-semibold text-right">Fee</th>
                  <th className="pb-3 font-semibold text-center">Status</th>
                  <th className="pb-3 font-semibold">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/40 font-mono">
                {transactions.slice(0, 10).map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-800/30 transition">
                    <td className="py-3 text-slate-400 text-[11px]">
                      {new Date(tx.createdAt).toLocaleString()}
                    </td>
                    <td className="py-3">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          tx.type === 'DEPOSIT' || tx.type === 'BUY'
                            ? 'bg-emerald-500/10 text-emerald-400'
                            : 'bg-rose-500/10 text-rose-400'
                        }`}
                      >
                        {tx.type}
                      </span>
                    </td>
                    <td className="py-3 font-bold text-slate-200 font-sans">
                      {tx.asset?.symbol || 'USDT'}
                    </td>
                    <td className="py-3 text-right text-slate-100 font-semibold">{tx.amount}</td>
                    <td className="py-3 text-right text-slate-400">${tx.fee}</td>
                    <td className="py-3 text-center">
                      <span className="text-[10px] bg-slate-800 text-slate-300 px-2 py-0.5 rounded">
                        {tx.status}
                      </span>
                    </td>
                    <td className="py-3 text-slate-400 text-[11px] font-sans truncate max-w-[200px]">
                      {tx.notes || '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
