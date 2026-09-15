import React, { useState, useEffect, useMemo } from 'react';
import { useWalletStore } from '../store/useWalletStore.ts';
import {
  History,
  Search,
  Filter,
  TrendingUp,
  TrendingDown,
  Activity,
  DollarSign,
  Receipt,
  Download,
} from 'lucide-react';

export function TradesPage() {
  const { trades, fetchTrades } = useWalletStore();
  const [sideFilter, setSideFilter] = useState<'ALL' | 'BUY' | 'SELL'>('ALL');
  const [assetFilter, setAssetFilter] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    fetchTrades();
  }, [fetchTrades]);

  // Unique symbols traded
  const assetOptions = useMemo(() => {
    const set = new Set<string>();
    trades.forEach((t) => {
      if (t.baseAsset?.symbol) set.add(t.baseAsset.symbol);
    });
    return Array.from(set);
  }, [trades]);

  const filteredTrades = useMemo(() => {
    let list = [...trades];

    if (sideFilter !== 'ALL') {
      list = list.filter((t) => t.side === sideFilter);
    }

    if (assetFilter !== 'ALL') {
      list = list.filter((t) => t.baseAsset?.symbol === assetFilter);
    }

    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      list = list.filter(
        (t) =>
          t.id.toLowerCase().includes(q) ||
          t.baseAsset?.symbol.toLowerCase().includes(q) ||
          t.baseAsset?.name.toLowerCase().includes(q)
      );
    }

    return list;
  }, [trades, sideFilter, assetFilter, searchTerm]);

  // Summary Metrics
  const totalVolumeUSDT = useMemo(() => {
    return filteredTrades
      .reduce((sum, t) => sum + parseFloat(t.totalValue || '0'), 0)
      .toFixed(2);
  }, [filteredTrades]);

  const totalFeesPaidUSDT = useMemo(() => {
    return filteredTrades
      .reduce((sum, t) => sum + parseFloat(t.fee || '0'), 0)
      .toFixed(4);
  }, [filteredTrades]);

  const exportCSV = () => {
    const headers = ['Trade ID', 'Date', 'Pair', 'Side', 'Quantity', 'Price (USDT)', 'Total (USDT)', 'Fee (USDT)'];
    const rows = filteredTrades.map((t) => [
      t.id,
      new Date(t.createdAt).toISOString(),
      `${t.baseAsset?.symbol || 'BTC'}/USDT`,
      t.side,
      t.quantity,
      t.price,
      t.totalValue,
      t.fee,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((e) => e.map((val) => `"${val}"`).join(','))].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `trade_history_${Date.now()}.csv`);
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
            <History className="w-5 h-5 text-emerald-500" /> Spot Trade History
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Authoritative atomic executions settled with double-entry accounting
          </p>
        </div>

        <button
          onClick={exportCSV}
          className="self-start sm:self-auto px-3.5 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700/60 rounded-xl text-xs font-semibold flex items-center gap-2 transition"
        >
          <Download className="w-3.5 h-3.5" /> Export Trade Log
        </button>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs mb-1.5">
            <span className="font-semibold">Total Executed Trades</span>
            <Activity className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-black font-mono text-slate-900 dark:text-slate-100">{filteredTrades.length}</div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs mb-1.5">
            <span className="font-semibold">Total Simulated Volume</span>
            <DollarSign className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-black font-mono text-slate-900 dark:text-slate-100">
            ${parseFloat(totalVolumeUSDT).toLocaleString()}{' '}
            <span className="text-xs text-slate-400 font-sans">USDT</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs mb-1.5">
            <span className="font-semibold">Total Fees Paid (0.1%)</span>
            <Receipt className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-black font-mono text-slate-900 dark:text-slate-100">
            ${totalFeesPaidUSDT} <span className="text-xs text-slate-400 font-sans">USDT</span>
          </div>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          {/* Side Filter */}
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-950 p-1 rounded-2xl border border-slate-200 dark:border-slate-800/80">
            {(['ALL', 'BUY', 'SELL'] as const).map((side) => (
              <button
                key={side}
                onClick={() => setSideFilter(side)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                  sideFilter === side
                    ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {side === 'ALL' ? 'All Sides' : side}
              </button>
            ))}
          </div>

          {/* Asset Dropdown Filter */}
          {assetOptions.length > 0 && (
            <select
              value={assetFilter}
              onChange={(e) => setAssetFilter(e.target.value)}
              className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-emerald-500 transition cursor-pointer"
            >
              <option value="ALL">All Pairs</option>
              {assetOptions.map((sym) => (
                <option key={sym} value={sym}>
                  {sym}/USDT
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Search */}
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search trade ID or symbol..."
            className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl pl-10 pr-4 py-2 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-emerald-500 transition"
          />
        </div>
      </div>

      {/* Trades Container */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 sm:p-6 shadow-sm overflow-hidden">
        {filteredTrades.length === 0 ? (
          <div className="py-12 text-center text-slate-400 dark:text-slate-500 text-xs font-sans">
            No executed trades match your criteria.
          </div>
        ) : (
          <>
            {/* Mobile Cards (block md:hidden) */}
            <div className="block md:hidden space-y-3">
              {filteredTrades.map((t) => (
                <div
                  key={t.id}
                  className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs text-slate-900 dark:text-slate-100">
                        {t.baseAsset?.symbol || 'BTC'}/USDT
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold ${
                          t.side === 'BUY'
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                            : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20'
                        }`}
                      >
                        {t.side === 'BUY' ? <TrendingUp className="w-2.5 h-2.5" /> : <TrendingDown className="w-2.5 h-2.5" />}
                        {t.side}
                      </span>
                    </div>
                    <div className="font-mono font-bold text-xs text-slate-900 dark:text-slate-100">
                      ${t.totalValue} USDT
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs font-mono pt-1 border-t border-slate-200/60 dark:border-slate-800/60">
                    <div>
                      <span className="text-[10px] text-slate-400 font-sans block">Filled Quantity</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">{t.quantity}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-slate-400 font-sans block">Unit Price</span>
                      <span className="text-slate-700 dark:text-slate-300">${t.price}</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] pt-1 border-t border-slate-200/60 dark:border-slate-800/60 text-slate-400">
                    <div>Fee: <span className="font-mono text-slate-600 dark:text-slate-300">${t.fee}</span></div>
                    <div>{new Date(t.createdAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</div>
                  </div>
                  <div className="text-[10px] font-mono text-slate-400 truncate">
                    ID: {t.id}
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table (hidden md:block) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-slate-400 border-b border-slate-100 dark:border-slate-800 pb-3 font-semibold">
                    <th className="pb-3">Trade ID / Timestamp</th>
                    <th className="pb-3">Pair</th>
                    <th className="pb-3">Side</th>
                    <th className="pb-3 text-right">Filled Quantity</th>
                    <th className="pb-3 text-right">Unit Price (USDT)</th>
                    <th className="pb-3 text-right">Gross Total (USDT)</th>
                    <th className="pb-3 text-right">Trading Fee (USDT)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/40 font-mono">
                  {filteredTrades.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition">
                      <td className="py-3.5 font-sans">
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 font-sans">
                          {new Date(t.createdAt).toLocaleString()}
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono truncate max-w-[130px]">
                          {t.id}
                        </div>
                      </td>

                      <td className="py-3.5 font-bold text-slate-900 dark:text-slate-200 font-sans">
                        {t.baseAsset?.symbol || 'BTC'}/USDT
                      </td>

                      <td className="py-3.5">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold ${
                            t.side === 'BUY'
                              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                              : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20'
                          }`}
                        >
                          {t.side === 'BUY' ? (
                            <TrendingUp className="w-3 h-3" />
                          ) : (
                            <TrendingDown className="w-3 h-3" />
                          )}
                          {t.side}
                        </span>
                      </td>

                      <td className="py-3.5 text-right text-slate-800 dark:text-slate-200 font-bold">{t.quantity}</td>
                      <td className="py-3.5 text-right text-slate-600 dark:text-slate-300">${t.price}</td>
                      <td className="py-3.5 text-right font-bold text-slate-900 dark:text-slate-100 text-sm">
                        ${t.totalValue}
                      </td>
                      <td className="py-3.5 text-right text-slate-500 dark:text-slate-400">${t.fee}</td>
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
