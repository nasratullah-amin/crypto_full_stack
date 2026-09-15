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
    <div className="w-full max-w-full min-w-0 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <ArrowLeftRight className="w-5 h-5 text-emerald-500" /> Transaction Audit History
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Complete record of simulated deposits, withdrawals, and balance movements
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            onClick={exportCSV}
            className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700/60 rounded-xl text-xs font-semibold flex items-center gap-2 transition"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
          <button
            onClick={() => fetchTransactions(typeFilter === 'ALL' ? undefined : typeFilter)}
            className="p-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-xl transition"
            title="Refresh Transactions"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Filter Tabs & Search Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
        {/* Type Tabs */}
        <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-950 p-1 rounded-2xl border border-slate-200 dark:border-slate-800/80 overflow-x-auto no-scrollbar max-w-full">
          {['ALL', 'DEPOSIT', 'WITHDRAWAL', 'BUY', 'SELL'].map((type) => (
            <button
              key={type}
              onClick={() => setTypeFilter(type)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition ${
                typeFilter === type
                  ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {type}
            </button>
          ))}
        </div>

        {/* Search */}
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by ID, notes, asset..."
            className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl pl-10 pr-4 py-2 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-emerald-500 transition"
          />
        </div>
      </div>

      {/* Transactions Container */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 sm:p-6 shadow-sm overflow-hidden">
        {filteredTransactions.length === 0 ? (
          <div className="py-12 text-center text-slate-400 dark:text-slate-500 text-xs font-sans">
            No transaction records matching your filters.
          </div>
        ) : (
          <>
            {/* Mobile Cards (block md:hidden) */}
            <div className="block md:hidden space-y-3">
              {filteredTransactions.map((tx) => {
                const isCredit = tx.type === 'DEPOSIT' || tx.type === 'BUY';
                return (
                  <div
                    key={tx.id}
                    className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                            isCredit
                              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                              : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20'
                          }`}
                        >
                          {tx.type}
                        </span>
                        <span className="font-bold text-xs text-slate-900 dark:text-slate-100">
                          {tx.asset?.symbol || 'USDT'}
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="w-3 h-3" /> {tx.status}
                      </span>
                    </div>

                    <div className="flex items-center justify-between font-mono text-sm pt-1 border-t border-slate-200/60 dark:border-slate-800/60">
                      <span className="text-xs text-slate-500 font-sans">Amount Transacted</span>
                      <span
                        className={`font-bold ${
                          isCredit ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {isCredit ? '+' : '-'}{tx.amount} {tx.asset?.symbol || 'USDT'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                      <span>Fee: <span className="font-mono text-slate-700 dark:text-slate-300">${tx.fee}</span></span>
                      <span>{new Date(tx.createdAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                    </div>

                    {tx.notes && (
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 bg-slate-100/80 dark:bg-slate-900/60 p-2 rounded-xl">
                        {tx.notes}
                      </div>
                    )}

                    <div className="text-[10px] font-mono text-slate-400 truncate">
                      ID: {tx.id}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table (hidden md:block) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-slate-400 border-b border-slate-100 dark:border-slate-800 pb-3 font-semibold">
                    <th className="pb-3">Transaction ID / Date</th>
                    <th className="pb-3">Type</th>
                    <th className="pb-3">Asset</th>
                    <th className="pb-3 text-right">Amount</th>
                    <th className="pb-3 text-right">Fee (USDT)</th>
                    <th className="pb-3 text-center">Status</th>
                    <th className="pb-3">Details / Reference</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/40 font-mono">
                  {filteredTransactions.map((tx) => {
                    const isCredit = tx.type === 'DEPOSIT' || tx.type === 'BUY';

                    return (
                      <tr key={tx.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition">
                        <td className="py-3.5">
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-sans">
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
                                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                                : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20'
                            }`}
                          >
                            {tx.type}
                          </span>
                        </td>

                        <td className="py-3.5 font-bold text-slate-900 dark:text-slate-200 font-sans">
                          {tx.asset?.symbol || 'USDT'}
                        </td>

                        <td className="py-3.5 text-right font-bold text-slate-900 dark:text-slate-100 text-sm">
                          {isCredit ? '+' : '-'}
                          {tx.amount}
                        </td>

                        <td className="py-3.5 text-right text-slate-500 dark:text-slate-400">${tx.fee}</td>

                        <td className="py-3.5 text-center">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 className="w-3 h-3" /> {tx.status}
                          </span>
                        </td>

                        <td className="py-3.5 text-slate-500 dark:text-slate-400 text-[11px] font-sans truncate max-w-[200px]">
                          {tx.notes || 'Transaction reference verified'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
