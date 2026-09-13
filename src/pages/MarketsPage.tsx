import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useMarketStore } from '../store/useMarketStore.ts';
import {
  Globe2,
  Search,
  ArrowUpDown,
  TrendingUp,
  TrendingDown,
  BarChart3,
  CheckCircle2,
  XCircle,
  ArrowUpRight,
  Filter,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
} from 'recharts';

export function MarketsPage() {
  const { assets } = useMarketStore();
  const [searchTerm, setSearchTerm] = useState('');
  const [filterTab, setFilterTab] = useState<'ALL' | 'GAINERS' | 'LOSERS' | 'TRADABLE'>('ALL');
  const [sortBy, setSortBy] = useState<'symbol' | 'price' | 'change' | 'volume'>('volume');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const filteredAssets = useMemo(() => {
    let list = [...assets];

    // Search filter
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      list = list.filter((a) => a.symbol.toLowerCase().includes(q) || a.name.toLowerCase().includes(q));
    }

    // Tab filter
    if (filterTab === 'GAINERS') {
      list = list.filter((a) => parseFloat(a.change24h || '0') > 0);
    } else if (filterTab === 'LOSERS') {
      list = list.filter((a) => parseFloat(a.change24h || '0') < 0);
    } else if (filterTab === 'TRADABLE') {
      list = list.filter((a) => a.isTradable);
    }

    // Sorting
    list.sort((a, b) => {
      let valA = 0;
      let valB = 0;

      if (sortBy === 'symbol') {
        return sortOrder === 'asc'
          ? a.symbol.localeCompare(b.symbol)
          : b.symbol.localeCompare(a.symbol);
      } else if (sortBy === 'price') {
        valA = parseFloat(a.currentPrice || '0');
        valB = parseFloat(b.currentPrice || '0');
      } else if (sortBy === 'change') {
        valA = parseFloat(a.change24h || '0');
        valB = parseFloat(b.change24h || '0');
      } else if (sortBy === 'volume') {
        valA = parseFloat(a.simulatedVolume || '0');
        valB = parseFloat(b.simulatedVolume || '0');
      }

      return sortOrder === 'asc' ? valA - valB : valB - valA;
    });

    return list;
  }, [assets, searchTerm, filterTab, sortBy, sortOrder]);

  const chartData = useMemo(() => {
    return assets
      .filter((a) => a.symbol !== 'USDT')
      .map((a) => ({
        symbol: a.symbol,
        change: parseFloat(a.change24h || '0'),
        volume: parseFloat(a.simulatedVolume || '0'),
        price: parseFloat(a.currentPrice || '0'),
      }));
  }, [assets]);

  const toggleSort = (field: 'symbol' | 'price' | 'change' | 'volume') => {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortOrder('desc');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-extrabold text-slate-100 flex items-center gap-2">
            <Globe2 className="w-5 h-5 text-emerald-400" /> Cryptocurrency Markets
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Live market rates • 24-hour depth and volume
          </p>
        </div>
      </div>

      {/* Market Performance Visualizer Chart */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-sm">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-4">
          <div>
            <h3 className="text-xs font-bold text-slate-200 flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-emerald-400" /> 24-Hour Market Performance Breakdown (%)
            </h3>
            <p className="text-[10px] text-slate-400">Relative asset momentum vs quote currency USDT</p>
          </div>
        </div>

        <div className="h-44 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <XAxis dataKey="symbol" tick={{ fill: '#94a3b8', fontSize: 11 }} />
              <YAxis tick={{ fill: '#94a3b8', fontSize: 10 }} tickFormatter={(val) => `${val}%`} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0f172a',
                  borderColor: '#1e293b',
                  borderRadius: '0.75rem',
                  fontSize: '11px',
                  color: '#f8fafc',
                }}
                formatter={(value: any) => [`${value}%`, '24h Change']}
              />
              <Bar dataKey="change" radius={[6, 6, 0, 0]}>
                {chartData.map((entry, index) => (
                  <Cell
                    key={`cell-${index}`}
                    fill={entry.change >= 0 ? '#10b981' : '#f43f5e'}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Controls: Search, Filters & Tabs */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-4 flex flex-wrap items-center justify-between gap-4">
        {/* Filter Tabs */}
        <div className="flex items-center gap-1.5 bg-slate-950 p-1 rounded-2xl border border-slate-800/80">
          {(['ALL', 'TRADABLE', 'GAINERS', 'LOSERS'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setFilterTab(tab)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                filterTab === tab
                  ? 'bg-slate-800 text-emerald-400 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab === 'ALL'
                ? 'All Markets'
                : tab === 'TRADABLE'
                ? 'Tradable Only'
                : tab === 'GAINERS'
                ? 'Top Gainers'
                : 'Top Losers'}
            </button>
          ))}
        </div>

        {/* Search Bar */}
        <div className="relative flex-1 sm:w-64 sm:flex-initial">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search coin or symbol (BTC, SOL...)"
            className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-4 py-2 text-xs text-slate-200 focus:outline-none focus:border-emerald-500 transition"
          />
        </div>
      </div>

      {/* Markets Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="text-slate-400 border-b border-slate-800 pb-3">
                <th
                  onClick={() => toggleSort('symbol')}
                  className="pb-3 font-semibold cursor-pointer select-none hover:text-slate-200"
                >
                  <span className="flex items-center gap-1">
                    Asset / Pair <ArrowUpDown className="w-3 h-3" />
                  </span>
                </th>
                <th
                  onClick={() => toggleSort('price')}
                  className="pb-3 font-semibold text-right cursor-pointer select-none hover:text-slate-200"
                >
                  <span className="flex items-center justify-end gap-1">
                    Price (USDT) <ArrowUpDown className="w-3 h-3" />
                  </span>
                </th>
                <th
                  onClick={() => toggleSort('change')}
                  className="pb-3 font-semibold text-right cursor-pointer select-none hover:text-slate-200"
                >
                  <span className="flex items-center justify-end gap-1">
                    24h Change <ArrowUpDown className="w-3 h-3" />
                  </span>
                </th>
                <th
                  onClick={() => toggleSort('volume')}
                  className="pb-3 font-semibold text-right cursor-pointer select-none hover:text-slate-200"
                >
                  <span className="flex items-center justify-end gap-1">
                    24h Simulated Volume <ArrowUpDown className="w-3 h-3" />
                  </span>
                </th>
                <th className="pb-3 font-semibold text-center">Tradability Status</th>
                <th className="pb-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/40">
              {filteredAssets.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500 text-xs">
                    No matching crypto assets found for &quot;{searchTerm}&quot;
                  </td>
                </tr>
              ) : (
                filteredAssets.map((asset) => {
                  const changeNum = parseFloat(asset.change24h || '0');
                  const isPositive = changeNum >= 0;

                  return (
                    <tr key={asset.symbol} className="hover:bg-slate-800/40 transition group">
                      {/* Symbol & Name */}
                      <td className="py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-xl bg-slate-800 text-slate-200 flex items-center justify-center font-black text-xs group-hover:scale-105 transition shadow-inner">
                            {asset.symbol.substring(0, 3)}
                          </div>
                          <div>
                            <div className="font-bold text-slate-100 flex items-center gap-1.5">
                              {asset.symbol}
                              <span className="text-[10px] text-slate-400 font-normal">/ USDT</span>
                            </div>
                            <div className="text-[10px] text-slate-400">{asset.name}</div>
                          </div>
                        </div>
                      </td>

                      {/* Current Price */}
                      <td className="py-3.5 text-right font-mono font-bold text-slate-100 text-sm">
                        ${asset.currentPrice}
                      </td>

                      {/* 24h Change */}
                      <td className="py-3.5 text-right">
                        <span
                          className={`inline-flex items-center gap-1 font-mono font-bold px-2.5 py-1 rounded-lg text-xs ${
                            isPositive
                              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                              : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                          }`}
                        >
                          {isPositive ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                          {isPositive ? '+' : ''}
                          {asset.change24h}%
                        </span>
                      </td>

                      {/* Volume */}
                      <td className="py-3.5 text-right font-mono text-slate-300">
                        ${parseFloat(asset.simulatedVolume || '0').toLocaleString()}
                      </td>

                      {/* Status */}
                      <td className="py-3.5 text-center">
                        {asset.isTradable ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-400">
                            <CheckCircle2 className="w-3 h-3" /> Tradable
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-rose-500/10 text-rose-400">
                            <XCircle className="w-3 h-3" /> Halted
                          </span>
                        )}
                      </td>

                      {/* Trade Button */}
                      <td className="py-3.5 text-right">
                        <Link
                          to={`/trade/${asset.symbol}`}
                          className={`px-3.5 py-1.5 font-bold rounded-xl text-xs transition inline-flex items-center gap-1 ${
                            asset.isTradable
                              ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-lg shadow-emerald-500/10'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed pointer-events-none'
                          }`}
                        >
                          Trade <ArrowUpRight className="w-3.5 h-3.5" />
                        </Link>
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
