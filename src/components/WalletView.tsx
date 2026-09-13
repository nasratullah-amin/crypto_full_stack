import { useState, useEffect } from 'react';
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
} from 'lucide-react';

interface WalletViewProps {
  onNavigateTrade: (symbol: string) => void;
}

export function WalletView({ onNavigateTrade }: WalletViewProps) {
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
      onNavigateTrade(symbol);
    }
  };

  return (
    <div className="space-y-6">
      {/* Wallet Summary Card */}
      <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950 border border-slate-800 rounded-3xl p-6 sm:p-8 relative overflow-hidden shadow-xl">
        <div className="absolute right-0 top-0 w-96 h-96 bg-emerald-500/5 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-wrap items-start justify-between gap-4 relative z-10">
          <div>
            <div className="flex items-center gap-2 text-slate-400 text-xs font-semibold uppercase tracking-wider mb-2">
              <Wallet className="w-4 h-4 text-emerald-400" />
              Total Estimated Portfolio Value
            </div>
            <div className="flex items-baseline gap-3">
              <h1 className="text-3xl sm:text-4xl font-black font-mono text-slate-100">
                ${wallet?.totalEstimatedUSDT || '0.00'}
              </h1>
              <span className="text-sm font-bold text-slate-400">USDT</span>
            </div>
            <p className="text-xs text-slate-400 mt-2 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              Simulated institutional multi-asset custody
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setDepositModalOpen(true, 'USDT')}
              className="px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl font-bold text-xs flex items-center gap-2 transition shadow-lg shadow-emerald-500/10"
            >
              <ArrowDownRight className="w-4 h-4" /> Deposit Funds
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
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
        <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-4">
          <h2 className="text-sm font-bold text-slate-100">Asset Balances & Vault Holdings</h2>
          <span className="text-xs text-slate-400">
            {wallet?.balances?.length || 0} Cryptocurrencies
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="text-slate-400 border-b border-slate-800/80">
                <th className="pb-3 font-semibold">Asset</th>
                <th className="pb-3 font-semibold">Available</th>
                <th className="pb-3 font-semibold">Locked</th>
                <th className="pb-3 font-semibold">Unit Price</th>
                <th className="pb-3 font-semibold">Total Value (USDT)</th>
                <th className="pb-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/40 font-mono">
              {wallet?.balances?.map((b) => (
                <tr key={b.id} className="hover:bg-slate-800/30 transition group">
                  <td className="py-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-slate-800 border border-slate-700/60 flex items-center justify-center font-bold text-slate-200 font-sans text-xs">
                        {b.symbol.slice(0, 3)}
                      </div>
                      <div>
                        <div className="font-bold text-slate-100 font-sans">{b.name}</div>
                        <div className="text-[11px] text-slate-400">{b.symbol}</div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 text-slate-200">{b.available}</td>
                  <td className="py-3 text-slate-400">{b.locked}</td>
                  <td className="py-3 text-slate-300">${b.price}</td>
                  <td className="py-3 text-emerald-400 font-bold">${b.valueInUSDT}</td>
                  <td className="py-3 text-right">
                    <div className="flex items-center justify-end gap-1.5 font-sans">
                      <button
                        onClick={() => setDepositModalOpen(true, b.symbol)}
                        className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-[11px] font-semibold transition"
                      >
                        Deposit
                      </button>
                      <button
                        onClick={() => setWithdrawModalOpen(true, b.symbol)}
                        className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-[11px] font-semibold transition"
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

      {/* Transaction Records */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between pb-4 border-b border-slate-800 mb-4 gap-2">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-emerald-400" />
            <h2 className="text-sm font-bold text-slate-100">Transaction History</h2>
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
                  <th className="pb-3 font-semibold">Amount</th>
                  <th className="pb-3 font-semibold">Fee</th>
                  <th className="pb-3 font-semibold">Status</th>
                  <th className="pb-3 font-semibold">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/40 font-mono">
                {transactions.map((tx) => (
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
                    <td className="py-3 text-slate-100 font-semibold">{tx.amount}</td>
                    <td className="py-3 text-slate-400">${tx.fee}</td>
                    <td className="py-3">
                      <span className="text-[10px] bg-slate-800 text-slate-300 px-1.5 py-0.5 rounded">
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
