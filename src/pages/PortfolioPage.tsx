import React, { useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useWalletStore } from '../store/useWalletStore.ts';
import { useMarketStore } from '../store/useMarketStore.ts';
import {
  PieChart as PieIcon,
  TrendingUp,
  TrendingDown,
  DollarSign,
  Activity,
  ArrowUpRight,
  ShieldCheck,
  RefreshCw,
  Layers,
  ArrowRightLeft,
} from 'lucide-react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
} from 'recharts';

export function PortfolioPage() {
  const {
    portfolio,
    fetchPortfolio,
    wallet,
    fetchWallet,
    positions,
    fetchPositions,
    closePosition,
  } = useWalletStore();
  const { assets } = useMarketStore();

  useEffect(() => {
    fetchPortfolio();
    fetchWallet();
    fetchPositions();
  }, [fetchPortfolio, fetchWallet, fetchPositions]);

  // Combine server position metrics with real-time live ticker prices
  const livePositions = useMemo(() => {
    const rawPositions = portfolio?.positions || [];
    const walletBalances = wallet?.balances || [];

    // Map of live asset prices
    const assetMap = new Map<string, { currentPrice: number; name: string }>();
    for (const a of assets) {
      assetMap.set(a.symbol.toUpperCase(), {
        currentPrice: parseFloat(a.currentPrice) || 0,
        name: a.name,
      });
    }

    // Build position list including any balance from wallet
    const symbols = new Set<string>();
    for (const p of rawPositions) symbols.add(p.symbol.toUpperCase());
    for (const b of walletBalances) {
      if (b.symbol !== 'USDT' && (parseFloat(b.available) > 0 || parseFloat(b.locked) > 0)) {
        symbols.add(b.symbol.toUpperCase());
      }
    }

    const result = Array.from(symbols).map((sym) => {
      const serverPos = rawPositions.find((p) => p.symbol.toUpperCase() === sym);
      const balance = walletBalances.find((b) => b.symbol.toUpperCase() === sym);
      const liveData = assetMap.get(sym);

      const available = parseFloat(balance?.available || serverPos?.available || '0');
      const locked = parseFloat(balance?.locked || serverPos?.locked || '0');
      const totalAmount = parseFloat(serverPos?.total || String(available + locked));

      const avgEntryPrice = parseFloat(serverPos?.avgEntryPrice || '0');
      const currentPrice = parseFloat(String(liveData?.currentPrice || serverPos?.currentPrice || '0')) || 0;
      const marketValue = totalAmount * currentPrice;

      // Unrealized P&L = (currentPrice - avgEntryPrice) * totalAmount
      let unrealizedPL = 0;
      let unrealizedPLPercent = 0;
      if (avgEntryPrice > 0 && totalAmount > 0) {
        unrealizedPL = (currentPrice - avgEntryPrice) * totalAmount;
        unrealizedPLPercent = ((currentPrice - avgEntryPrice) / avgEntryPrice) * 100;
      } else if (serverPos?.unrealizedPL) {
        unrealizedPL = parseFloat(serverPos.unrealizedPL);
        unrealizedPLPercent = parseFloat(serverPos.unrealizedPLPercent || '0');
      }

      const realizedPL = parseFloat(serverPos?.realizedPL || '0');

      return {
        symbol: sym,
        name: liveData?.name || sym,
        totalAmount,
        available,
        locked,
        avgEntryPrice,
        currentPrice,
        marketValue,
        unrealizedPL,
        unrealizedPLPercent,
        realizedPL,
      };
    });

    return result.filter((p) => p.totalAmount > 0 || p.realizedPL !== 0);
  }, [portfolio, wallet, assets]);

  // Leveraged margin positions from positions table
  const activeMarginPositions = useMemo(() => {
    return positions.filter((p) => p.status === 'OPEN' || p.status === 'PARTIALLY_CLOSED');
  }, [positions]);

  const leveragedUnrealized = useMemo(() => {
    return activeMarginPositions.reduce((acc, p) => acc + parseFloat(p.unrealizedPnl || '0'), 0);
  }, [activeMarginPositions]);

  const leveragedRealized = useMemo(() => {
    return positions.reduce((acc, p) => acc + parseFloat(p.realizedPnl || '0'), 0);
  }, [positions]);

  // Aggregate total live portfolio value
  const totalLivePortfolioValue = useMemo(() => {
    const usdtBalance = wallet?.balances?.find((b) => b.symbol.toUpperCase() === 'USDT');
    const usdtAvailable = parseFloat(usdtBalance?.available || '0');
    const usdtLocked = parseFloat(usdtBalance?.locked || '0');
    const usdtTotal = usdtAvailable + usdtLocked;

    const cryptoValue = livePositions.reduce((acc, p) => acc + p.marketValue, 0);
    return usdtTotal + cryptoValue + leveragedUnrealized;
  }, [wallet, livePositions, leveragedUnrealized]);

  // Aggregate live net P&L
  const totalUnrealizedPL = useMemo(() => {
    const spotUnrealized = livePositions.reduce((acc, p) => acc + p.unrealizedPL, 0);
    return spotUnrealized + leveragedUnrealized;
  }, [livePositions, leveragedUnrealized]);

  const totalRealizedPL = useMemo(() => {
    const spotRealized = livePositions.reduce((acc, p) => acc + p.realizedPL, 0);
    return spotRealized + leveragedRealized;
  }, [livePositions, leveragedRealized]);

  const totalNetPL = totalUnrealizedPL + totalRealizedPL;
  const isNetProfit = totalNetPL >= 0;

  const ALLOCATION_COLORS = ['#10b981', '#0ea5e9', '#f59e0b', '#6366f1', '#f43f5e', '#14b8a6', '#8b5cf6', '#ec4899'];

  // Allocation chart data
  const chartData = useMemo(() => {
    const totalVal = Math.max(1, totalLivePortfolioValue);
    const usdtBalance = wallet?.balances?.find((b) => b.symbol.toUpperCase() === 'USDT');
    const usdtVal = parseFloat(usdtBalance?.available || '0') + parseFloat(usdtBalance?.locked || '0');

    const items: { name: string; value: number; percentage: string }[] = [];

    if (usdtVal > 0) {
      items.push({
        name: 'USDT',
        value: parseFloat(usdtVal.toFixed(2)),
        percentage: ((usdtVal / totalVal) * 100).toFixed(1),
      });
    }

    for (const p of livePositions) {
      if (p.marketValue > 0) {
        items.push({
          name: p.symbol,
          value: parseFloat(p.marketValue.toFixed(2)),
          percentage: ((p.marketValue / totalVal) * 100).toFixed(1),
        });
      }
    }

    return items;
  }, [totalLivePortfolioValue, wallet, livePositions]);

  return (
    <div className="w-full max-w-full min-w-0 space-y-6">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <PieIcon className="w-5 h-5 text-emerald-500" /> Portfolio Performance & Live P&L
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Real-time multi-asset valuation, execution accounting, and position tracking
          </p>
        </div>
        <button
          id="refresh-portfolio-btn"
          type="button"
          onClick={() => {
            fetchPortfolio();
            fetchWallet();
          }}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer shadow-sm"
        >
          <RefreshCw className="w-3.5 h-3.5 text-emerald-500" />
          <span>Refresh Ledger</span>
        </button>
      </div>

      {/* Top 4 Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs mb-2">
            <span className="font-semibold uppercase tracking-wider">Total Portfolio Value</span>
            <DollarSign className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-black font-mono text-slate-900 dark:text-slate-100">
            ${totalLivePortfolioValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}{' '}
            <span className="text-xs text-slate-400 dark:text-slate-500 font-sans">USDT</span>
          </div>
          <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-2">Cash + open asset valuations</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs mb-2">
            <span className="font-semibold uppercase tracking-wider">Net Total P/L</span>
            {isNetProfit ? (
              <TrendingUp className="w-4 h-4 text-emerald-500" />
            ) : (
              <TrendingDown className="w-4 h-4 text-rose-500" />
            )}
          </div>
          <div
            className={`text-2xl font-black font-mono ${
              isNetProfit ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {isNetProfit
              ? `+$${totalNetPL.toFixed(2)}`
              : `-$${Math.abs(totalNetPL).toFixed(2)}`}{' '}
            <span className="text-xs font-sans text-slate-400 dark:text-slate-500">USDT</span>
          </div>
          <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-2">Combined realized + unrealized</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs mb-2">
            <span className="font-semibold uppercase tracking-wider">Unrealized P/L</span>
            <Activity className="w-4 h-4 text-sky-500" />
          </div>
          <div
            className={`text-2xl font-black font-mono ${
              totalUnrealizedPL >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {totalUnrealizedPL >= 0 ? `+$${totalUnrealizedPL.toFixed(2)}` : `-$${Math.abs(totalUnrealizedPL).toFixed(2)}`}{' '}
            <span className="text-xs font-sans text-slate-400 dark:text-slate-500">USDT</span>
          </div>
          <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-2">Open position floating delta</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs mb-2">
            <span className="font-semibold uppercase tracking-wider">Realized P/L</span>
            <ShieldCheck className="w-4 h-4 text-indigo-500" />
          </div>
          <div
            className={`text-2xl font-black font-mono ${
              totalRealizedPL >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {totalRealizedPL >= 0 ? `+$${totalRealizedPL.toFixed(2)}` : `-$${Math.abs(totalRealizedPL).toFixed(2)}`}{' '}
            <span className="text-xs font-sans text-slate-400 dark:text-slate-500">USDT</span>
          </div>
          <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-2">Locked profit from closed trades</p>
        </div>
      </div>

      {/* Active Leveraged / Margin Positions Section */}
      {activeMarginPositions.length > 0 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 sm:p-5 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800 mb-4">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-500" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Active Margin / Futures Positions
              </h2>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
              {activeMarginPositions.length} active position{activeMarginPositions.length === 1 ? '' : 's'}
            </span>
          </div>

          {/* Mobile Margin Cards (block md:hidden) */}
          <div className="block md:hidden space-y-3">
            {activeMarginPositions.map((pos) => {
              const isProfit = parseFloat(pos.unrealizedPnl || '0') >= 0;
              return (
                <div
                  key={pos.id}
                  className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                        {pos.symbol}/USDT
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-mono font-bold">
                        {pos.leverage}x
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-black ${
                          pos.side === 'LONG'
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                            : 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {pos.side}
                      </span>
                    </div>

                    <div className="text-right font-mono font-bold text-xs">
                      <span className={isProfit ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
                        {isProfit ? `+$${pos.unrealizedPnl}` : `-$${Math.abs(parseFloat(pos.unrealizedPnl)).toFixed(2)}`}
                        <span className="ml-1 text-[10px]">({isProfit ? '+' : ''}{pos.unrealizedPnlPercent}%)</span>
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs font-mono pt-2 border-t border-slate-200/60 dark:border-slate-800/60">
                    <div>
                      <span className="text-[10px] text-slate-400 block font-sans">Size / Margin</span>
                      <span className="text-slate-800 dark:text-slate-200 font-medium">
                        {pos.quantity} {pos.symbol} (${pos.margin})
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-slate-400 block font-sans">Entry / Mark</span>
                      <span className="text-slate-800 dark:text-slate-200">
                        ${pos.entryPrice} → ${pos.currentPrice}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span>
                      Liq: <span className="font-mono text-amber-500 font-bold">{pos.liquidationPrice ? `$${pos.liquidationPrice}` : '—'}</span>
                    </span>
                    {(pos.tpPrice || pos.slPrice) && (
                      <span className="font-mono text-[10px]">
                        {pos.tpPrice ? `TP: $${pos.tpPrice}` : ''} {pos.slPrice ? `SL: $${pos.slPrice}` : ''}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-1 border-t border-slate-200/60 dark:border-slate-800/60">
                    <Link
                      to={`/trade/${pos.symbol}`}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition"
                    >
                      Trade
                    </Link>
                    <button
                      type="button"
                      onClick={() => closePosition(pos.id)}
                      className="px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/20 transition cursor-pointer"
                    >
                      Close Position
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table (hidden md:block) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                  <th className="pb-3 pl-2">Contract</th>
                  <th className="pb-3">Side</th>
                  <th className="pb-3 text-right">Size</th>
                  <th className="pb-3 text-right">Entry Price</th>
                  <th className="pb-3 text-right">Mark Price</th>
                  <th className="pb-3 text-right">Liq Price</th>
                  <th className="pb-3 text-right">Margin</th>
                  <th className="pb-3 text-right">Unrealized P&L</th>
                  <th className="pb-3 text-right">TP / SL</th>
                  <th className="pb-3 pr-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-mono text-xs">
                {activeMarginPositions.map((pos) => {
                  const isProfit = parseFloat(pos.unrealizedPnl || '0') >= 0;
                  return (
                    <tr key={pos.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-3.5 pl-2 font-bold text-slate-900 dark:text-slate-100 font-sans">
                        <div className="flex items-center gap-1.5">
                          <span>{pos.symbol}/USDT</span>
                          <span className="px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-mono font-bold">
                            {pos.leverage}x
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-black ${
                            pos.side === 'LONG'
                              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                              : 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {pos.side}
                        </span>
                      </td>
                      <td className="py-3.5 text-right font-medium text-slate-800 dark:text-slate-200">
                        {pos.quantity} {pos.symbol}
                      </td>
                      <td className="py-3.5 text-right text-slate-600 dark:text-slate-400">
                        ${pos.entryPrice}
                      </td>
                      <td className="py-3.5 text-right font-bold text-slate-900 dark:text-slate-100">
                        ${pos.currentPrice}
                      </td>
                      <td className="py-3.5 text-right font-bold text-amber-500">
                        {pos.liquidationPrice ? `$${pos.liquidationPrice}` : '—'}
                      </td>
                      <td className="py-3.5 text-right text-slate-600 dark:text-slate-400">
                        ${pos.margin}
                      </td>
                      <td
                        className={`py-3.5 text-right font-bold ${
                          isProfit ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {isProfit ? `+$${pos.unrealizedPnl}` : `-$${Math.abs(parseFloat(pos.unrealizedPnl)).toFixed(2)}`}
                        <span className="ml-1 text-[10px]">({isProfit ? '+' : ''}{pos.unrealizedPnlPercent}%)</span>
                      </td>
                      <td className="py-3.5 text-right text-[11px] text-slate-500 dark:text-slate-400">
                        <div>TP: {pos.tpPrice ? `$${pos.tpPrice}` : '—'}</div>
                        <div>SL: {pos.slPrice ? `$${pos.slPrice}` : '—'}</div>
                      </td>
                      <td className="py-3.5 pr-2 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Link
                            to={`/trade/${pos.symbol}`}
                            className="text-[11px] font-sans font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
                          >
                            Trade
                          </Link>
                          <button
                            type="button"
                            onClick={() => closePosition(pos.id)}
                            className="px-2 py-1 rounded-lg text-xs font-bold bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/20 transition cursor-pointer"
                          >
                            Close
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Holdings & Positions Table (Requirement 16) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 sm:p-5 shadow-sm overflow-hidden">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800 mb-4">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-emerald-500" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Holdings & Positions Breakdown</h2>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
            {livePositions.length} active position{livePositions.length === 1 ? '' : 's'}
          </span>
        </div>

        {livePositions.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400 dark:text-slate-500">
            No open crypto positions found. Start trading on the exchange to build your portfolio!
          </div>
        ) : (
          <>
            {/* Mobile Holdings Cards (block md:hidden) */}
            <div className="block md:hidden space-y-3">
              {livePositions.map((pos) => {
                const isPosUnrealizedProfit = pos.unrealizedPL >= 0;
                const isPosRealizedProfit = pos.realizedPL >= 0;

                return (
                  <div
                    key={pos.symbol}
                    className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-slate-900 dark:text-slate-100 font-sans">
                          {pos.symbol}
                        </span>
                        <span className="text-[11px] text-slate-400 font-sans">
                          {pos.name}
                        </span>
                      </div>
                      <div className="text-right font-mono font-bold text-sm text-slate-900 dark:text-slate-100">
                        ${(typeof pos.marketValue === 'number' ? pos.marketValue : parseFloat(String(pos.marketValue || '0'))).toFixed(2)}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs font-mono pt-1 border-t border-slate-200/60 dark:border-slate-800/60">
                      <div>
                        <span className="text-[10px] text-slate-400 block font-sans">Holdings Amount</span>
                        <span className="text-slate-800 dark:text-slate-200 font-medium">
                          {pos.totalAmount.toFixed(4)} {pos.symbol}
                        </span>
                        <span className="text-[10px] text-slate-400 block">
                          Avail: {pos.available.toFixed(2)} | Lock: {pos.locked.toFixed(2)}
                        </span>
                      </div>

                      <div className="text-right">
                        <span className="text-[10px] text-slate-400 block font-sans">Entry / Current</span>
                        <span className="text-slate-800 dark:text-slate-200">
                          {pos.avgEntryPrice > 0 ? `$${pos.avgEntryPrice.toFixed(2)}` : '—'} → ${(typeof pos.currentPrice === 'number' ? pos.currentPrice : parseFloat(String(pos.currentPrice || '0'))).toFixed(2)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs font-mono pt-1 border-t border-slate-200/60 dark:border-slate-800/60">
                      <div>
                        <span className="text-[10px] text-slate-400 block font-sans">Unrealized P&L</span>
                        <span
                          className={`font-bold ${
                            isPosUnrealizedProfit ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {isPosUnrealizedProfit ? `+$${pos.unrealizedPL.toFixed(2)}` : `-$${Math.abs(pos.unrealizedPL).toFixed(2)}`}
                          <span className="ml-1 text-[10px]">
                            ({pos.avgEntryPrice > 0 ? `${pos.unrealizedPLPercent >= 0 ? '+' : ''}${pos.unrealizedPLPercent.toFixed(2)}%` : '0.00%'})
                          </span>
                        </span>
                      </div>

                      <div className="text-right">
                        <span className="text-[10px] text-slate-400 block font-sans">Realized P&L</span>
                        <span
                          className={`font-medium ${
                            isPosRealizedProfit ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {isPosRealizedProfit ? `+$${pos.realizedPL.toFixed(2)}` : `-$${Math.abs(pos.realizedPL).toFixed(2)}`}
                        </span>
                      </div>
                    </div>

                    <div className="pt-2">
                      <Link
                        to={`/trade/${pos.symbol}`}
                        className="w-full py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1 transition"
                      >
                        Trade {pos.symbol}/USDT <ArrowRightLeft className="w-3 h-3" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table (hidden md:block) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                    <th className="pb-3 pl-2">Asset</th>
                    <th className="pb-3 text-right">Quantity</th>
                    <th className="pb-3 text-right">Available</th>
                    <th className="pb-3 text-right">Locked</th>
                    <th className="pb-3 text-right">Avg Entry</th>
                    <th className="pb-3 text-right">Current Price</th>
                    <th className="pb-3 text-right">Market Value</th>
                    <th className="pb-3 text-right">Unrealized P&L</th>
                    <th className="pb-3 text-right">Realized P&L</th>
                    <th className="pb-3 text-right">P&L %</th>
                    <th className="pb-3 pr-2 text-right">Trade</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-mono text-xs">
                  {livePositions.map((pos) => {
                    const isPosUnrealizedProfit = pos.unrealizedPL >= 0;
                    const isPosRealizedProfit = pos.realizedPL >= 0;

                    return (
                      <tr
                        key={pos.symbol}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-3.5 pl-2">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900 dark:text-slate-100 font-sans">{pos.symbol}</span>
                            <span className="text-[10px] text-slate-400 font-sans hidden sm:inline">{pos.name}</span>
                          </div>
                        </td>
                        <td className="py-3.5 text-right font-medium text-slate-800 dark:text-slate-200">
                          {pos.totalAmount.toFixed(4)}
                        </td>
                        <td className="py-3.5 text-right text-slate-600 dark:text-slate-400">
                          {pos.available.toFixed(4)}
                        </td>
                        <td className="py-3.5 text-right text-slate-500 dark:text-slate-500">
                          {pos.locked.toFixed(4)}
                        </td>
                        <td className="py-3.5 text-right text-slate-700 dark:text-slate-300">
                          {pos.avgEntryPrice > 0 ? `$${pos.avgEntryPrice.toFixed(2)}` : '—'}
                        </td>
                        <td className="py-3.5 text-right font-bold text-slate-900 dark:text-slate-100">
                          ${(typeof pos.currentPrice === 'number' ? pos.currentPrice : parseFloat(String(pos.currentPrice || '0'))).toFixed(2)}
                        </td>
                        <td className="py-3.5 text-right font-bold text-slate-900 dark:text-slate-100">
                          ${(typeof pos.marketValue === 'number' ? pos.marketValue : parseFloat(String(pos.marketValue || '0'))).toFixed(2)}
                        </td>
                        <td
                          className={`py-3.5 text-right font-bold ${
                            isPosUnrealizedProfit ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {isPosUnrealizedProfit ? `+$${pos.unrealizedPL.toFixed(2)}` : `-$${Math.abs(pos.unrealizedPL).toFixed(2)}`}
                        </td>
                        <td
                          className={`py-3.5 text-right font-medium ${
                            isPosRealizedProfit ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {isPosRealizedProfit ? `+$${pos.realizedPL.toFixed(2)}` : `-$${Math.abs(pos.realizedPL).toFixed(2)}`}
                        </td>
                        <td
                          className={`py-3.5 text-right font-bold ${
                            pos.unrealizedPLPercent >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {pos.avgEntryPrice > 0
                            ? `${pos.unrealizedPLPercent >= 0 ? '+' : ''}${pos.unrealizedPLPercent.toFixed(2)}%`
                            : '0.00%'}
                        </td>
                        <td className="py-3.5 pr-2 text-right">
                          <Link
                            to={`/trade/${pos.symbol}`}
                            className="inline-flex items-center gap-1 text-[11px] font-sans font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
                          >
                            <span>Trade</span>
                            <ArrowRightLeft className="w-3 h-3" />
                          </Link>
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

      {/* Allocation Breakdown: Chart & Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Visual Donut Chart */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm flex flex-col justify-between">
          <div className="pb-3 border-b border-slate-100 dark:border-slate-800 mb-2">
            <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
              <PieIcon className="w-4 h-4 text-emerald-500" /> Asset Weightings
            </h3>
            <p className="text-[10px] text-slate-400">Percentage distribution</p>
          </div>

          <div className="h-56 w-full flex items-center justify-center">
            {chartData.length === 0 ? (
              <p className="text-xs text-slate-400 dark:text-slate-500">No holdings to display</p>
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

          <div className="text-[11px] text-slate-500 dark:text-slate-400 text-center">
            Diversification Status:{' '}
            <span className="text-emerald-600 dark:text-emerald-400 font-bold">Optimal</span>
          </div>
        </div>

        {/* Allocation Cards Grid */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-4">
            <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200">Asset Balances & Values</h3>
            <Link to="/wallet" className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline font-semibold">
              Manage Wallet →
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {chartData.map((item, idx) => {
              const color = ALLOCATION_COLORS[idx % ALLOCATION_COLORS.length];
              return (
                <div
                  key={item.name}
                  className="p-4 bg-slate-50 dark:bg-slate-950/60 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 space-y-2 hover:border-slate-300 dark:hover:border-slate-700 transition"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-full" style={{ backgroundColor: color }} />
                      <span className="font-bold text-xs text-slate-900 dark:text-slate-100">{item.name}</span>
                    </div>
                    <span className="font-mono text-xs font-bold text-slate-700 dark:text-slate-200">
                      {item.percentage}%
                    </span>
                  </div>

                  {/* Progress bar */}
                  <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${item.percentage}%`, backgroundColor: color }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs font-mono pt-1">
                    <span className="text-slate-500 dark:text-slate-400">Total Valuation</span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-bold">${item.value.toFixed(2)} USDT</span>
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
