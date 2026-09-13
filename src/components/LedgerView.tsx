import { useState, useEffect } from 'react';
import { useWalletStore } from '../store/useWalletStore.ts';
import { BookOpen, ShieldCheck, Filter, ArrowDownRight, ArrowUpRight } from 'lucide-react';

export function LedgerView() {
  const { ledger, fetchLedger } = useWalletStore();

  useEffect(() => {
    fetchLedger();
  }, [fetchLedger]);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-emerald-400" />
              <h1 className="text-lg font-bold text-slate-100">Transaction Ledger & Records</h1>
            </div>
            <p className="text-xs text-slate-400 mt-1 max-w-2xl">
              Every balance alteration produces an immutable journal record
              with pre/post balances and reference IDs for institutional reconciliation.
            </p>
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-semibold">
            <ShieldCheck className="w-4 h-4" /> Verified Records
          </div>
        </div>
      </div>

      {/* Ledger Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
        <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-4">
          <h2 className="text-sm font-bold text-slate-100">Journal Entries ({ledger.length})</h2>
          <span className="text-xs text-slate-400">Strict Append-Only Storage</span>
        </div>

        {ledger.length === 0 ? (
          <div className="text-center py-12 text-slate-500 text-xs">
            No ledger entries generated yet. Make a deposit or trade to see double-entry logs.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-slate-400 border-b border-slate-800/80">
                  <th className="pb-3 font-semibold">Timestamp</th>
                  <th className="pb-3 font-semibold">Asset</th>
                  <th className="pb-3 font-semibold">Signed Delta</th>
                  <th className="pb-3 font-semibold">Balance After</th>
                  <th className="pb-3 font-semibold">Reference Type</th>
                  <th className="pb-3 font-semibold">Reference ID</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/40 font-mono">
                {ledger.map((entry) => {
                  const isPositive = !entry.amountChange.startsWith('-');
                  return (
                    <tr key={entry.id} className="hover:bg-slate-800/30 transition">
                      <td className="py-3 text-slate-400 text-[11px]">
                        {new Date(entry.createdAt).toLocaleString()}
                      </td>
                      <td className="py-3 font-bold text-slate-200 font-sans">
                        {entry.assetSymbol}
                      </td>
                      <td className="py-3 font-semibold">
                        <span
                          className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded text-[11px] ${
                            isPositive
                              ? 'bg-emerald-500/10 text-emerald-400'
                              : 'bg-rose-500/10 text-rose-400'
                          }`}
                        >
                          {isPositive ? (
                            <ArrowDownRight className="w-3 h-3" />
                          ) : (
                            <ArrowUpRight className="w-3 h-3" />
                          )}
                          {entry.amountChange}
                        </span>
                      </td>
                      <td className="py-3 text-slate-200">{entry.balanceAfter}</td>
                      <td className="py-3">
                        <span className="px-2 py-0.5 rounded text-[10px] bg-slate-800 text-slate-300 font-sans font-medium">
                          {entry.referenceType}
                        </span>
                      </td>
                      <td className="py-3 text-slate-500 text-[10px] truncate max-w-[140px]">
                        {entry.referenceId}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
