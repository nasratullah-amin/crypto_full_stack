import React, { useState, useEffect, useMemo } from 'react';
import { useWalletStore } from '../store/useWalletStore.ts';
import {
  ArrowLeftRight,
  Search,
  Filter,
  Download,
  CheckCircle2,
  Clock,
  Coins,
  RefreshCw,
} from 'lucide-react';

export function TransactionsPage() {
  const { transactions, fetchTransactions, loading } = useWalletStore();
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    fetchTransactions(typeFilter === 'ALL' ? undefined : typeFilter);
  }, [fetchTransactions, typeFilter]);

  const filteredTransactions = useMemo(() => {
    if (!searchTerm.trim()) return transactions;
    const q = searchTerm.toLowerCase();
    return transactions.filter(
      (tx) =>
        tx.id.toLowerCase().includes(q) ||
        tx.type.toLowerCase().includes(q) ||
        tx.asset?.symbol.toLowerCase().includes(q) ||
        tx.notes?.toLowerCase().includes(q)
    );
  }, [transactions, searchTerm]);

  const exportCSV = () => {
    const headers = ['ID', 'Date', 'Type', 'Asset', 'Amount', 'Fee', 'Status', 'Notes'];
    const rows = filteredTransactions.map((tx) => [
      tx.id,
      new Date(tx.createdAt).toISOString(),
      tx.type,
      tx.asset?.symbol || 'USDT',
      tx.amount,
      tx.fee,
      tx.status,
      tx.notes || '',
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((e) => e.map((val) => `"${val}"`).join(','))].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `exchange_transactions_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-extrabold text-slate-100 flex items-center gap-2">
            <ArrowLeftRight className="w-5 h-5 text-emerald-400" /> Transaction Audit History
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Complete record of simulated deposits, withdrawals, and balance movements
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={exportCSV}
            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700/60 rounded-xl text-xs font-semibold flex items-center gap-2 transition"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
          <button
            onClick={() => fetchTransactions(typeFilter === 'ALL' ? undefined : typeFilter)}
            className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl transition"
            title="Refresh Transactions"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Filter Tabs & Search Bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-4 flex flex-wrap items-center justify-between gap-4">
        {/* Type Tabs */}
        <div className="flex items-center gap-1.5 bg-slate-950 p-1 rounded-2xl border border-slate-800/80">
          {['ALL', 'DEPOSIT', 'WITHDRAWAL', 'BUY', 'SELL'].map((type) => (
            <button
              key={type}
              onClick={() => setTypeFilter(type)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                typeFilter === type
                  ? 'bg-slate-800 text-emerald-400 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {type}
            </button>
          ))}
        </div>

        {/* Search */}
        <div className="relative flex-1 sm:w-64 sm:flex-initial">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by ID, notes, asset..."
            className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-4 py-2 text-xs text-slate-200 focus:outline-none focus:border-emerald-500 transition"
          />
        </div>
      </div>

      {/* Transactions Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="text-slate-400 border-b border-slate-800 pb-3 font-semibold">
                <th className="pb-3">Transaction ID / Date</th>
                <th className="pb-3">Type</th>
                <th className="pb-3">Asset</th>
                <th className="pb-3 text-right">Amount</th>
                <th className="pb-3 text-right">Fee (USDT)</th>
                <th className="pb-3 text-center">Status</th>
                <th className="pb-3">Details / Reference</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/40 font-mono">
              {filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500 text-xs">
                    No transaction records matching your filters.
                  </td>
                </tr>
              ) : (
                filteredTransactions.map((tx) => {
                  const isCredit = tx.type === 'DEPOSIT' || tx.type === 'BUY';

                  return (
                    <tr key={tx.id} className="hover:bg-slate-800/30 transition">
                      <td className="py-3.5">
                        <div className="text-[11px] text-slate-400 font-sans">
                          {new Date(tx.createdAt).toLocaleString()}
                        </div>
                        <div className="text-[10px] text-slate-400 truncate max-w-[140px]">
                          {tx.id}
                        </div>
                      </td>

                      <td className="py-3.5">
                        <span
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-bold ${
                            isCredit
                              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                              : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                          }`}
                        >
                          {tx.type}
                        </span>
                      </td>

                      <td className="py-3.5 font-bold text-slate-200 font-sans">
                        {tx.asset?.symbol || 'USDT'}
                      </td>

                      <td className="py-3.5 text-right font-bold text-slate-100 text-sm">
                        {isCredit ? '+' : '-'}
                        {tx.amount}
                      </td>

                      <td className="py-3.5 text-right text-slate-400">${tx.fee}</td>

                      <td className="py-3.5 text-center">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-400">
                          <CheckCircle2 className="w-3 h-3" /> {tx.status}
                        </span>
                      </td>

                      <td className="py-3.5 text-slate-400 text-[11px] font-sans truncate max-w-[200px]">
                        {tx.notes || 'Transaction reference verified'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
