import React, { useState, useEffect, useMemo, FormEvent } from 'react';
import { useMarketStore } from '../store/useMarketStore.ts';
import { useWalletStore } from '../store/useWalletStore.ts';
import { useAuthStore } from '../store/useAuthStore.ts';
import { PriceChart } from './PriceChart.tsx';
import { OrderBook } from './OrderBook.tsx';
import { TradeTape } from './TradeTape.tsx';
import { PositionRecord } from '../types/index.ts';
import {
  CheckCircle2,
  AlertCircle,
  Clock,
  ListOrdered,
  Activity,
  XCircle,
  PlusCircle,
  ShieldCheck,
  TrendingUp,
  TrendingDown,
  Edit3,
  Layers,
  X,
  Sliders,
  Check,
} from 'lucide-react';

export function TradingTerminal() {
  const { user, setLoginModalOpen } = useAuthStore();
  const {
    selectedSymbol,
    selectedAsset,
    priceHistory,
    orderBook,
    recentTrades,
    marketStatus,
  } = useMarketStore();

  const {
    wallet,
    executeTrade,
    trades,
    fetchTrades,
    openOrders,
    fetchOpenOrders,
    cancelOrder,
    positions,
    fetchPositions,
    openPosition,
    closePosition,
    updateTPSL,
    setDepositModalOpen,
  } = useWalletStore();

  // Trading mode: Spot vs Futures/Margin
  const [tradingMode, setTradingMode] = useState<'SPOT' | 'FUTURES'>('FUTURES');
  const [orderType, setOrderType] = useState<'MARKET' | 'LIMIT'>('MARKET');
  const [side, setSide] = useState<'BUY' | 'SELL'>('BUY'); // BUY=LONG, SELL=SHORT
  const [quantity, setQuantity] = useState('0.1');
  const [limitPrice, setLimitPrice] = useState('');
  const [leverage, setLeverage] = useState<number>(10);

  // TP / SL controls
  const [enableTPSL, setEnableTPSL] = useState(false);
  const [tpPrice, setTpPrice] = useState('');
  const [slPrice, setSlPrice] = useState('');

  // UI States
  const [submitting, setSubmitting] = useState(false);
  const [cancellingOrderId, setCancellingOrderId] = useState<string | null>(null);
  const [closingPositionId, setClosingPositionId] = useState<string | null>(null);
  const [tradeSuccess, setTradeSuccess] = useState<string | null>(null);
  const [tradeError, setTradeError] = useState<string | null>(null);
  const [activeBottomTab, setActiveBottomTab] = useState<'positions' | 'openOrders' | 'history' | 'closedPositions' | 'tape'>('positions');

  // Edit TP/SL Modal
  const [editingPosition, setEditingPosition] = useState<PositionRecord | null>(null);
  const [editTpPrice, setEditTpPrice] = useState('');
  const [editSlPrice, setEditSlPrice] = useState('');
  const [savingTPSL, setSavingTPSL] = useState(false);

  // Close Position Modal (for Partial Close)
  const [closingPosition, setClosingPosition] = useState<PositionRecord | null>(null);
  const [closePercent, setClosePercent] = useState<number>(100);

  // Mobile terminal view switcher
  const [mobileTerminalTab, setMobileTerminalTab] = useState<'chart' | 'book' | 'order'>('chart');

  // Initial fetch
  useEffect(() => {
    if (user) {
      fetchTrades();
      fetchOpenOrders(selectedSymbol);
      fetchPositions(selectedSymbol);
    }
  }, [user, selectedSymbol, fetchTrades, fetchOpenOrders, fetchPositions]);

  // Periodic poll for positions and orders
  useEffect(() => {
    if (!user) return;
    const timer = setInterval(() => {
      fetchPositions(selectedSymbol);
      fetchOpenOrders(selectedSymbol);
    }, 4000);
    return () => clearInterval(timer);
  }, [user, selectedSymbol, fetchPositions, fetchOpenOrders]);

  const currentPriceStr = selectedAsset?.currentPrice || (orderBook?.currentPrice ? String(orderBook.currentPrice) : '0.00');
  const currentPriceNum = parseFloat(currentPriceStr) || 0;
  const quoteBalance = wallet?.balances?.find((b) => b.symbol === 'USDT')?.available || '0.00';
  const baseBalance = wallet?.balances?.find((b) => b.symbol === selectedSymbol)?.available || '0.00';

  // Synchronize default limit price
  useEffect(() => {
    if (currentPriceNum > 0 && !limitPrice) {
      setLimitPrice(currentPriceStr);
    }
  }, [currentPriceNum, currentPriceStr, selectedSymbol]);

  const effectivePrice =
    orderType === 'LIMIT' && parseFloat(limitPrice || '0') > 0
      ? parseFloat(limitPrice)
      : currentPriceNum;

  const numQty = parseFloat(quantity || '0');
  const notionalValue = numQty * effectivePrice;
  const requiredMargin = tradingMode === 'FUTURES' ? notionalValue / leverage : notionalValue;
  const feeEstimate = notionalValue * 0.001; // 0.1% taker fee

  // Estimated liquidation price for Futures
  const estimatedLiquidationPrice = useMemo(() => {
    if (tradingMode !== 'FUTURES' || effectivePrice <= 0 || leverage <= 1) return null;
    const mmr = 0.005; // 0.5% maintenance margin
    if (side === 'BUY') {
      // Long liquidation
      const liq = effectivePrice * (1 - 1 / leverage + mmr);
      return Math.max(0, liq);
    } else {
      // Short liquidation
      const liq = effectivePrice * (1 + 1 / leverage - mmr);
      return liq;
    }
  }, [tradingMode, effectivePrice, leverage, side]);

  // Projected TP / SL P&L calculations
  const projectedTP = useMemo(() => {
    const tpNum = parseFloat(tpPrice);
    if (!enableTPSL || isNaN(tpNum) || tpNum <= 0 || effectivePrice <= 0 || numQty <= 0) return null;
    const diff = side === 'BUY' ? tpNum - effectivePrice : effectivePrice - tpNum;
    const pnl = diff * numQty;
    const pnlPct = requiredMargin > 0 ? (pnl / requiredMargin) * 100 : 0;
    return { pnl: pnl.toFixed(2), pnlPct: pnlPct.toFixed(1) };
  }, [enableTPSL, tpPrice, effectivePrice, numQty, side, requiredMargin]);

  const projectedSL = useMemo(() => {
    const slNum = parseFloat(slPrice);
    if (!enableTPSL || isNaN(slNum) || slNum <= 0 || effectivePrice <= 0 || numQty <= 0) return null;
    const diff = side === 'BUY' ? slNum - effectivePrice : effectivePrice - slNum;
    const pnl = diff * numQty;
    const pnlPct = requiredMargin > 0 ? (pnl / requiredMargin) * 100 : 0;
    return { pnl: pnl.toFixed(2), pnlPct: pnlPct.toFixed(1) };
  }, [enableTPSL, slPrice, effectivePrice, numQty, side, requiredMargin]);

  // Quick percent allocator
  const handlePercentage = (pct: number) => {
    if (tradingMode === 'SPOT') {
      if (side === 'BUY') {
        const maxSpend = parseFloat(quoteBalance) / 1.001;
        const spend = maxSpend * pct;
        if (effectivePrice > 0) {
          setQuantity((spend / effectivePrice).toFixed(4));
        }
      } else {
        const maxBase = parseFloat(baseBalance) * pct;
        setQuantity(maxBase.toFixed(4));
      }
    } else {
      // Futures: Allocate based on available USDT margin * leverage
      const availMargin = parseFloat(quoteBalance) * pct;
      const maxNotional = availMargin * leverage;
      if (effectivePrice > 0) {
        setQuantity((maxNotional / effectivePrice).toFixed(4));
      }
    }
  };

  const handlePriceClick = (clickedPrice: number) => {
    setOrderType('LIMIT');
    setLimitPrice(clickedPrice.toString());
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setMobileTerminalTab('order');
    }
  };

  const handleExecute = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      setLoginModalOpen(true);
      return;
    }

    if (!quantity || parseFloat(quantity) <= 0) {
      setTradeError('Please enter a valid quantity greater than zero');
      return;
    }

    if (orderType === 'LIMIT' && (!limitPrice || parseFloat(limitPrice) <= 0)) {
      setTradeError('Please specify a valid limit price');
      return;
    }

    if (tradingMode === 'FUTURES' && parseFloat(quoteBalance) < requiredMargin) {
      setTradeError(`Insufficient available USDT margin. Required: $${requiredMargin.toFixed(2)}, Available: $${parseFloat(quoteBalance).toFixed(2)}`);
      return;
    }

    setSubmitting(true);
    setTradeError(null);
    setTradeSuccess(null);

    try {
      if (tradingMode === 'SPOT') {
        const result = await executeTrade(
          selectedSymbol,
          side,
          quantity,
          orderType,
          orderType === 'LIMIT' ? limitPrice : undefined
        );

        if (result.status === 'OPEN') {
          setTradeSuccess(`Resting limit order placed @ $${result.executionPrice}`);
        } else {
          setTradeSuccess(`Executed Spot ${side} ${quantity} ${selectedSymbol} @ $${result.executionPrice}`);
        }
      } else {
        // Futures / Margin Position
        const posSide = side === 'BUY' ? 'LONG' : 'SHORT';
        const position = await openPosition({
          symbol: selectedSymbol,
          side: posSide,
          quantity,
          leverage,
          orderType,
          limitPrice: orderType === 'LIMIT' ? limitPrice : undefined,
          tpPrice: enableTPSL && tpPrice ? tpPrice : undefined,
          slPrice: enableTPSL && slPrice ? slPrice : undefined,
        });

        setTradeSuccess(`Opened ${posSide} ${quantity} ${selectedSymbol} (${leverage}x) @ $${position.entryPrice}`);
        setActiveBottomTab('positions');
      }

      setTimeout(() => setTradeSuccess(null), 4500);
    } catch (err: any) {
      setTradeError(err.message || 'Trade execution failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    try {
      setCancellingOrderId(orderId);
      await cancelOrder(orderId);
      await fetchOpenOrders(selectedSymbol);
    } catch (err: any) {
      setTradeError(err.message || 'Failed to cancel order');
    } finally {
      setCancellingOrderId(null);
    }
  };

  const handleDirectClose = async (positionId: string, customQty?: string) => {
    try {
      setClosingPositionId(positionId);
      setTradeError(null);
      const res = await closePosition(positionId, customQty);
      setTradeSuccess(`Position closed @ $${res.closePrice} (P&L: ${parseFloat(res.realizedPnl) >= 0 ? '+' : ''}$${res.realizedPnl})`);
      setTimeout(() => setTradeSuccess(null), 4500);
      setClosingPosition(null);
    } catch (err: any) {
      setTradeError(err.message || 'Failed to close position');
    } finally {
      setClosingPositionId(null);
    }
  };

  const handleSaveTPSL = async () => {
    if (!editingPosition) return;
    try {
      setSavingTPSL(true);
      await updateTPSL(
        editingPosition.id,
        editTpPrice ? editTpPrice : null,
        editSlPrice ? editSlPrice : null
      );
      setTradeSuccess('Updated TP/SL triggers successfully');
      setTimeout(() => setTradeSuccess(null), 3500);
      setEditingPosition(null);
    } catch (err: any) {
      setTradeError(err.message || 'Failed to update TP/SL');
    } finally {
      setSavingTPSL(false);
    }
  };

  const activePositions = positions.filter((p) => p.status === 'OPEN' || p.status === 'PARTIALLY_CLOSED');
  const closedPositions = positions.filter((p) => p.status === 'CLOSED');

  return (
    <div className="space-y-5">
      {/* Mobile / Tablet Section Switcher (visible on < lg) */}
      <div className="lg:hidden flex items-center justify-between p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl">
        <button
          type="button"
          onClick={() => setMobileTerminalTab('chart')}
          className={`flex-1 py-2 text-xs font-bold rounded-xl transition ${
            mobileTerminalTab === 'chart'
              ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-sm'
              : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          Chart
        </button>
        <button
          type="button"
          onClick={() => setMobileTerminalTab('book')}
          className={`flex-1 py-2 text-xs font-bold rounded-xl transition ${
            mobileTerminalTab === 'book'
              ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-sm'
              : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          Order Book
        </button>
        <button
          type="button"
          onClick={() => setMobileTerminalTab('order')}
          className={`flex-1 py-2 text-xs font-bold rounded-xl transition ${
            mobileTerminalTab === 'order'
              ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-sm'
              : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          Trade ({side})
        </button>
      </div>

      {/* Top Grid: Interactive Chart + Order Book + Pro Order Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Main Price Chart Area (6 cols) */}
        <div className={`lg:col-span-6 min-h-[340px] sm:min-h-[420px] lg:h-[540px] xl:h-[580px] ${mobileTerminalTab !== 'chart' ? 'hidden lg:block' : 'block'}`}>
          <PriceChart
            data={priceHistory}
            symbol={selectedSymbol}
            currentPrice={currentPriceStr}
            change24h={selectedAsset?.change24h || '0.00'}
          />
        </div>

        {/* Order Book Depth & Microstructure (3 cols) */}
        <div className={`lg:col-span-3 h-[420px] sm:h-[460px] lg:h-[540px] xl:h-[580px] ${mobileTerminalTab !== 'book' ? 'hidden lg:block' : 'block'}`}>
          <OrderBook
            orderBook={orderBook}
            recentTrades={recentTrades}
            onPriceClick={handlePriceClick}
          />
        </div>

        {/* Order Execution Panel (3 cols) */}
        <div className={`lg:col-span-3 ${mobileTerminalTab !== 'order' ? 'hidden lg:block' : 'block'}`}>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 flex flex-col justify-between min-h-[440px] lg:h-[540px] xl:h-[580px] shadow-sm transition-colors overflow-y-auto">
            <div>
              {/* Mode Switch: Spot vs Futures/Margin */}
              <div className="flex items-center justify-between p-1 bg-slate-100 dark:bg-slate-950 rounded-2xl border border-slate-200 dark:border-slate-800 mb-2.5">
                <button
                  type="button"
                  onClick={() => setTradingMode('SPOT')}
                  className={`flex-1 py-1.5 text-xs font-bold rounded-xl transition ${
                    tradingMode === 'SPOT'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  Spot
                </button>
                <button
                  type="button"
                  onClick={() => setTradingMode('FUTURES')}
                  className={`flex-1 py-1.5 text-xs font-bold rounded-xl transition flex items-center justify-center gap-1 ${
                    tradingMode === 'FUTURES'
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 shadow-sm'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  <span>Margin/Futures</span>
                  <span className="text-[10px] px-1 py-0.2 rounded bg-emerald-500 text-slate-950 font-black">PRO</span>
                </button>
              </div>

              {/* Order Type Toggle: Market vs Limit */}
              <div className="flex items-center justify-between gap-1 p-0.5 bg-slate-50 dark:bg-slate-950/80 rounded-xl border border-slate-200/80 dark:border-slate-800/80 mb-2.5">
                <button
                  type="button"
                  onClick={() => setOrderType('MARKET')}
                  className={`flex-1 py-1 text-[11px] font-semibold rounded-lg transition ${
                    orderType === 'MARKET'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-300'
                  }`}
                >
                  Market
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOrderType('LIMIT');
                    if (!limitPrice && currentPriceStr) setLimitPrice(currentPriceStr);
                  }}
                  className={`flex-1 py-1 text-[11px] font-semibold rounded-lg transition ${
                    orderType === 'LIMIT'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-300'
                  }`}
                >
                  Limit
                </button>
              </div>

              {/* Leverage Selector (Only in Futures/Margin mode) */}
              {tradingMode === 'FUTURES' && (
                <div className="mb-2.5 p-2 bg-slate-50 dark:bg-slate-950/60 rounded-xl border border-slate-200/70 dark:border-slate-800/70">
                  <div className="flex justify-between items-center text-[10px] text-slate-500 dark:text-slate-400 mb-1 font-semibold">
                    <span className="flex items-center gap-1">
                      <Sliders className="w-3 h-3 text-emerald-500" /> Leverage
                    </span>
                    <span className="font-mono text-emerald-600 dark:text-emerald-400 font-bold">{leverage}x Cross</span>
                  </div>
                  <div className="grid grid-cols-5 gap-1">
                    {[1, 2, 5, 10, 20].map((lev) => (
                      <button
                        key={lev}
                        type="button"
                        onClick={() => setLeverage(lev)}
                        className={`py-1 rounded-lg text-[10px] font-bold font-mono transition ${
                          leverage === lev
                            ? 'bg-emerald-500 text-slate-950 shadow-xs'
                            : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100'
                        }`}
                      >
                        {lev}x
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Side Selector: Buy/Long vs Sell/Short */}
              <div className="grid grid-cols-2 gap-2 mb-2.5">
                <button
                  type="button"
                  onClick={() => setSide('BUY')}
                  className={`py-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1 ${
                    side === 'BUY'
                      ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                      : 'bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
                  }`}
                >
                  <TrendingUp className="w-3.5 h-3.5" />
                  {tradingMode === 'FUTURES' ? 'Open Long' : `Buy ${selectedSymbol}`}
                </button>
                <button
                  type="button"
                  onClick={() => setSide('SELL')}
                  className={`py-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1 ${
                    side === 'SELL'
                      ? 'bg-rose-500 text-white shadow-md shadow-rose-500/20'
                      : 'bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
                  }`}
                >
                  <TrendingDown className="w-3.5 h-3.5" />
                  {tradingMode === 'FUTURES' ? 'Open Short' : `Sell ${selectedSymbol}`}
                </button>
              </div>

              {/* Available Balances */}
              <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400 px-1 mb-2">
                <span>Avail USDT:</span>
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {parseFloat(quoteBalance).toFixed(2)} USDT
                  </span>
                  {parseFloat(quoteBalance) <= 0 && user && (
                    <button
                      type="button"
                      onClick={() => setDepositModalOpen(true, 'USDT')}
                      className="text-emerald-500 hover:underline flex items-center gap-0.5"
                    >
                      <PlusCircle className="w-3 h-3" /> Deposit
                    </button>
                  )}
                </div>
              </div>

              <form onSubmit={handleExecute} className="space-y-2.5">
                {/* Limit Price Input */}
                {orderType === 'LIMIT' && (
                  <div>
                    <div className="flex justify-between items-center text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                      <span>Limit Price</span>
                      <div className="flex gap-1.5 text-[10px] text-slate-400">
                        {orderBook?.bestBid && (
                          <button
                            type="button"
                            onClick={() => setLimitPrice(String(orderBook.bestBid))}
                            className="hover:text-emerald-500 font-mono"
                          >
                            Bid: ${orderBook.bestBid}
                          </button>
                        )}
                        {orderBook?.bestAsk && (
                          <button
                            type="button"
                            onClick={() => setLimitPrice(String(orderBook.bestAsk))}
                            className="hover:text-rose-500 font-mono"
                          >
                            Ask: ${orderBook.bestAsk}
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="relative">
                      <input
                        type="number"
                        step="any"
                        value={limitPrice}
                        onChange={(e) => setLimitPrice(e.target.value)}
                        placeholder="0.00"
                        className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-1.5 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                      />
                      <span className="absolute right-3 top-1.5 text-[10px] font-mono text-slate-400">USDT</span>
                    </div>
                  </div>
                )}

                {/* Quantity Input */}
                <div>
                  <div className="flex justify-between text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                    <span>Quantity</span>
                    <span className="text-[10px] text-slate-400 font-mono">
                      Notional: ~${notionalValue.toFixed(2)}
                    </span>
                  </div>
                  <div className="relative">
                    <input
                      type="number"
                      step="any"
                      min="0.0001"
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                      placeholder="0.00"
                      className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-1.5 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    />
                    <span className="absolute right-3 top-1.5 text-[10px] font-mono text-slate-400">
                      {selectedSymbol}
                    </span>
                  </div>
                </div>

                {/* Percentage Quick Select */}
                <div className="grid grid-cols-4 gap-1">
                  {[0.25, 0.5, 0.75, 1.0].map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => handlePercentage(p)}
                      className="py-1 rounded-lg text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 transition"
                    >
                      {p * 100}%
                    </button>
                  ))}
                </div>

                {/* TP / SL Toggle & Inputs (Futures Mode) */}
                {tradingMode === 'FUTURES' && (
                  <div className="pt-1">
                    <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={enableTPSL}
                        onChange={(e) => setEnableTPSL(e.target.checked)}
                        className="rounded text-emerald-500 focus:ring-0 cursor-pointer"
                      />
                      <span>Take Profit / Stop Loss (TP / SL)</span>
                    </label>

                    {enableTPSL && (
                      <div className="mt-2 space-y-2 p-2.5 bg-slate-50 dark:bg-slate-950/70 rounded-xl border border-slate-200/80 dark:border-slate-800/80">
                        {/* Take Profit */}
                        <div>
                          <div className="flex justify-between text-[10px] font-medium text-slate-600 dark:text-slate-400 mb-0.5">
                            <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Take Profit (USDT)</span>
                            {projectedTP && (
                              <span className="font-mono text-emerald-600 dark:text-emerald-400">
                                +${projectedTP.pnl} (+{projectedTP.pnlPct}%)
                              </span>
                            )}
                          </div>
                          <input
                            type="number"
                            step="any"
                            value={tpPrice}
                            onChange={(e) => setTpPrice(e.target.value)}
                            placeholder={side === 'BUY' ? 'Target > Entry' : 'Target < Entry'}
                            className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2.5 py-1 text-[11px] font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                          />
                        </div>

                        {/* Stop Loss */}
                        <div>
                          <div className="flex justify-between text-[10px] font-medium text-slate-600 dark:text-slate-400 mb-0.5">
                            <span className="text-rose-600 dark:text-rose-400 font-semibold">Stop Loss (USDT)</span>
                            {projectedSL && (
                              <span className="font-mono text-rose-600 dark:text-rose-400">
                                ${projectedSL.pnl} ({projectedSL.pnlPct}%)
                              </span>
                            )}
                          </div>
                          <input
                            type="number"
                            step="any"
                            value={slPrice}
                            onChange={(e) => setSlPrice(e.target.value)}
                            placeholder={side === 'BUY' ? 'Trigger < Entry' : 'Trigger > Entry'}
                            className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2.5 py-1 text-[11px] font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-rose-500"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Financial Summary */}
                <div className="p-2.5 bg-slate-50 dark:bg-slate-950/70 rounded-xl border border-slate-200/70 dark:border-slate-800/70 text-[10px] font-mono space-y-1">
                  {tradingMode === 'FUTURES' ? (
                    <>
                      <div className="flex justify-between text-slate-500 dark:text-slate-400">
                        <span>Margin Required:</span>
                        <span className="text-slate-900 dark:text-slate-200 font-bold">
                          ${requiredMargin.toFixed(2)} USDT
                        </span>
                      </div>
                      <div className="flex justify-between text-slate-500 dark:text-slate-400">
                        <span>Est. Liquidation:</span>
                        <span className="text-amber-500 font-bold">
                          {estimatedLiquidationPrice ? `$${estimatedLiquidationPrice.toFixed(2)}` : '—'}
                        </span>
                      </div>
                    </>
                  ) : (
                    <div className="flex justify-between text-slate-500 dark:text-slate-400">
                      <span>Total Value:</span>
                      <span className="text-slate-900 dark:text-slate-200 font-bold">
                        ${notionalValue.toFixed(2)} USDT
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between text-slate-500 dark:text-slate-400">
                    <span>Fee (0.1%):</span>
                    <span>${feeEstimate.toFixed(3)} USDT</span>
                  </div>
                </div>

                {/* Status Banners */}
                {tradeError && (
                  <div className="p-2 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-[11px] flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{tradeError}</span>
                  </div>
                )}

                {tradeSuccess && (
                  <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-[11px] flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-500" />
                    <span>{tradeSuccess}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className={`w-full py-2.5 px-4 rounded-xl font-bold text-xs transition shadow-md disabled:opacity-50 cursor-pointer ${
                    side === 'BUY'
                      ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-emerald-500/15'
                      : 'bg-rose-500 hover:bg-rose-400 text-white shadow-rose-500/15'
                  }`}
                >
                  {submitting
                    ? 'Transacting...'
                    : user
                    ? tradingMode === 'FUTURES'
                      ? `${side === 'BUY' ? 'Open Long' : 'Open Short'} ${quantity || '0'} ${selectedSymbol} (${leverage}x)`
                      : `${side === 'BUY' ? 'Buy' : 'Sell'} ${quantity || '0'} ${selectedSymbol}`
                    : 'Sign In to Trade'}
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Multi-Tab Dock: Positions, Resting Orders, Trade Fills, Closed Positions, Tape */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 sm:p-5 shadow-sm transition-colors">
        <div className="flex flex-wrap items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800 mb-4 gap-2">
          <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-950 rounded-xl border border-slate-200/80 dark:border-slate-800/80 overflow-x-auto no-scrollbar max-w-full">
            <button
              type="button"
              onClick={() => setActiveBottomTab('positions')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition flex items-center gap-1.5 whitespace-nowrap ${
                activeBottomTab === 'positions'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-300'
              }`}
            >
              <Layers className="w-3.5 h-3.5 text-emerald-500" />
              <span>Positions ({activePositions.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveBottomTab('openOrders')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition flex items-center gap-1.5 whitespace-nowrap ${
                activeBottomTab === 'openOrders'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-300'
              }`}
            >
              <ListOrdered className="w-3.5 h-3.5" />
              <span>Open Orders ({openOrders.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveBottomTab('history')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition flex items-center gap-1.5 whitespace-nowrap ${
                activeBottomTab === 'history'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-300'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Trade Fills ({trades.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveBottomTab('closedPositions')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition flex items-center gap-1.5 whitespace-nowrap ${
                activeBottomTab === 'closedPositions'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-300'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-slate-400" />
              <span>Closed Positions ({closedPositions.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveBottomTab('tape')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition flex items-center gap-1.5 whitespace-nowrap ${
                activeBottomTab === 'tape'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-300'
              }`}
            >
              <Activity className="w-3.5 h-3.5 text-emerald-500" />
              <span>Market Tape</span>
            </button>
          </div>

          <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-slate-400 font-mono">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
            <span>Authoritative Engine Synced</span>
          </div>
        </div>

        {/* Tab 1: Live Positions */}
        {activeBottomTab === 'positions' && (
          <div>
            {!user ? (
              <div className="text-center py-8 text-slate-500 text-xs">
                Please sign in to monitor and manage open leveraged positions.
              </div>
            ) : activePositions.length === 0 ? (
              <div className="text-center py-10 text-slate-500 text-xs">
                No active positions. Switch to <strong>Margin/Futures</strong> mode above and open a Long or Short position!
              </div>
            ) : (
              <div>
                {/* Mobile Position Cards */}
                <div className="block md:hidden space-y-3">
                  {activePositions.map((p) => {
                    const isProfit = parseFloat(p.unrealizedPnl || '0') >= 0;
                    return (
                      <div
                        key={p.id}
                        className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-sm text-slate-900 dark:text-slate-100">
                              {p.symbol}/USDT
                            </span>
                            <span className="px-1.5 py-0.5 text-[10px] rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 font-mono font-bold">
                              {p.leverage}x
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-black ${
                                p.side === 'LONG'
                                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                  : 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              {p.side}
                            </span>
                          </div>
                          <div className={`font-mono font-bold text-xs ${isProfit ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                            {isProfit ? '+' : ''}${p.unrealizedPnl} ({isProfit ? '+' : ''}{p.unrealizedPnlPercent}%)
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                          <div className="p-2 rounded-xl bg-white dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800/60">
                            <span className="text-[10px] text-slate-400 block font-sans">Size / Margin</span>
                            <span className="font-semibold text-slate-900 dark:text-slate-100">{p.quantity} {p.symbol}</span>
                            <span className="text-slate-400 block text-[11px]">${p.margin} margin</span>
                          </div>
                          <div className="p-2 rounded-xl bg-white dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800/60">
                            <span className="text-[10px] text-slate-400 block font-sans">Entry / Mark Price</span>
                            <span className="text-slate-600 dark:text-slate-300">${p.entryPrice}</span>
                            <span className="font-bold text-slate-900 dark:text-slate-100 block text-[11px]">${p.currentPrice || currentPriceStr}</span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-xs font-mono pt-1">
                          <div className="text-[11px]">
                            <span className="text-slate-400 mr-1">TP/SL:</span>
                            <span className="text-slate-600 dark:text-slate-300">
                              {p.tpPrice ? `$${p.tpPrice}` : '—'} / {p.slPrice ? `$${p.slPrice}` : '—'}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingPosition(p);
                                setEditTpPrice(p.tpPrice || '');
                                setEditSlPrice(p.slPrice || '');
                              }}
                              className="ml-2 inline-flex p-1 hover:bg-slate-200 dark:hover:bg-slate-700 rounded text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 align-middle"
                              title="Edit TP/SL"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setClosingPosition(p);
                                setClosePercent(100);
                              }}
                              className="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200"
                            >
                              Partial
                            </button>
                            <button
                              type="button"
                              disabled={closingPositionId === p.id}
                              onClick={() => handleDirectClose(p.id)}
                              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-500 text-white shadow-xs disabled:opacity-50"
                            >
                              {closingPositionId === p.id ? '...' : 'Close'}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Position Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs min-w-[900px]">
                    <thead>
                      <tr className="text-slate-400 border-b border-slate-200 dark:border-slate-800/80 text-[11px]">
                        <th className="pb-2 font-semibold">Position</th>
                        <th className="pb-2 font-semibold">Side</th>
                        <th className="pb-2 font-semibold">Size</th>
                        <th className="pb-2 font-semibold">Entry Price</th>
                        <th className="pb-2 font-semibold">Mark Price</th>
                        <th className="pb-2 font-semibold">Liq. Price</th>
                        <th className="pb-2 font-semibold">Margin</th>
                        <th className="pb-2 font-semibold">Unrealized P&L</th>
                        <th className="pb-2 font-semibold">TP / SL</th>
                        <th className="pb-2 font-semibold text-right">Close Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/40 font-mono">
                      {activePositions.map((p) => {
                        const isProfit = parseFloat(p.unrealizedPnl || '0') >= 0;
                        return (
                          <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition">
                            {/* Symbol + Leverage */}
                            <td className="py-3 font-bold text-slate-900 dark:text-slate-100">
                              <div className="flex items-center gap-1.5">
                                <span>{p.symbol}/USDT</span>
                                <span className="px-1.5 py-0.2 text-[10px] rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-mono font-bold">
                                  {p.leverage}x
                                </span>
                              </div>
                            </td>

                            {/* Side */}
                            <td className="py-3">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-black ${
                                  p.side === 'LONG'
                                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                    : 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                                }`}
                              >
                                {p.side}
                              </span>
                            </td>

                            {/* Size */}
                            <td className="py-3 text-slate-800 dark:text-slate-200 font-semibold">
                              {p.quantity} {p.symbol}
                            </td>

                            {/* Entry Price */}
                            <td className="py-3 text-slate-600 dark:text-slate-400">${p.entryPrice}</td>

                            {/* Mark Price (Live updating) */}
                            <td className="py-3 font-bold text-slate-900 dark:text-slate-100">
                              ${p.currentPrice || currentPriceStr}
                            </td>

                            {/* Liquidation Price */}
                            <td className="py-3 font-bold text-amber-500">
                              {p.liquidationPrice ? `$${p.liquidationPrice}` : '—'}
                            </td>

                            {/* Margin */}
                            <td className="py-3 text-slate-600 dark:text-slate-400">${p.margin}</td>

                            {/* Live Unrealized P&L */}
                            <td className="py-3">
                              <div className={`font-bold ${isProfit ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                                <span>{isProfit ? '+' : ''}${p.unrealizedPnl}</span>
                                <span className="ml-1 text-[10px]">({isProfit ? '+' : ''}{p.unrealizedPnlPercent}%)</span>
                              </div>
                            </td>

                            {/* TP / SL Levels with Edit Button */}
                            <td className="py-3">
                              <div className="flex items-center gap-1.5 text-[11px]">
                                <div className="text-slate-500 dark:text-slate-400">
                                  <div>TP: {p.tpPrice ? `$${p.tpPrice}` : '—'}</div>
                                  <div>SL: {p.slPrice ? `$${p.slPrice}` : '—'}</div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingPosition(p);
                                    setEditTpPrice(p.tpPrice || '');
                                    setEditSlPrice(p.slPrice || '');
                                  }}
                                  className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition"
                                  title="Edit Take Profit / Stop Loss"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>

                            {/* Close Actions */}
                            <td className="py-3 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setClosingPosition(p);
                                    setClosePercent(100);
                                  }}
                                  className="px-2 py-1 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition"
                                >
                                  Partial
                                </button>
                                <button
                                  type="button"
                                  disabled={closingPositionId === p.id}
                                  onClick={() => handleDirectClose(p.id)}
                                  className="px-2.5 py-1 rounded-lg text-xs font-bold bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/20 transition disabled:opacity-50"
                                >
                                  {closingPositionId === p.id ? 'Closing...' : 'Market Close'}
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
          </div>
        )}

        {/* Tab 2: Open Resting Limit Orders */}
        {activeBottomTab === 'openOrders' && (
          <div>
            {!user ? (
              <div className="text-center py-8 text-slate-500 text-xs">
                Please sign in to view and manage resting limit orders.
              </div>
            ) : openOrders.length === 0 ? (
              <div className="text-center py-8 text-slate-500 text-xs">
                No active resting orders in the market depth ladder.
              </div>
            ) : (
              <div>
                {/* Mobile Open Order Cards */}
                <div className="block md:hidden space-y-2.5">
                  {openOrders.map((o) => (
                    <div
                      key={o.id}
                      className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 flex items-center justify-between"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-xs text-slate-900 dark:text-slate-100">
                            {o.baseAsset?.symbol || selectedSymbol}/USDT
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              o.side === 'BUY'
                                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                : 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {o.side}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono">
                            {new Date(o.createdAt).toLocaleTimeString()}
                          </span>
                        </div>
                        <div className="text-xs font-mono text-slate-600 dark:text-slate-300">
                          Price: <strong className="text-slate-900 dark:text-slate-100">${o.limitPrice}</strong> | Qty: {o.quantity}
                        </div>
                        <div className="text-[11px] font-mono text-slate-400">
                          Filled: {o.filledQuantity} / {o.remainingQuantity}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={cancellingOrderId === o.id}
                        onClick={() => handleCancelOrder(o.id)}
                        className="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/20 transition cursor-pointer flex items-center gap-1 disabled:opacity-50"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        {cancellingOrderId === o.id ? '...' : 'Cancel'}
                      </button>
                    </div>
                  ))}
                </div>

                {/* Desktop Open Orders Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs min-w-[700px]">
                    <thead>
                      <tr className="text-slate-400 border-b border-slate-200 dark:border-slate-800/80">
                        <th className="pb-2 font-semibold">Time</th>
                        <th className="pb-2 font-semibold">Pair</th>
                        <th className="pb-2 font-semibold">Type</th>
                        <th className="pb-2 font-semibold">Side</th>
                        <th className="pb-2 font-semibold">Limit Price</th>
                        <th className="pb-2 font-semibold">Quantity</th>
                        <th className="pb-2 font-semibold">Filled / Remaining</th>
                        <th className="pb-2 font-semibold text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/40 font-mono">
                      {openOrders.map((o) => (
                        <tr key={o.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition">
                          <td className="py-2.5 text-slate-500 dark:text-slate-400 text-[11px]">
                            {new Date(o.createdAt).toLocaleTimeString()}
                          </td>
                          <td className="py-2.5 font-bold text-slate-900 dark:text-slate-200">
                            {o.baseAsset?.symbol || selectedSymbol}/USDT
                          </td>
                          <td className="py-2.5 text-slate-600 dark:text-slate-400">{o.orderType}</td>
                          <td className="py-2.5">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                o.side === 'BUY'
                                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                  : 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              {o.side}
                            </span>
                          </td>
                          <td className="py-2.5 text-slate-800 dark:text-slate-200 font-semibold">${o.limitPrice}</td>
                          <td className="py-2.5 text-slate-700 dark:text-slate-300">{o.quantity}</td>
                          <td className="py-2.5 text-slate-500 dark:text-slate-400 text-[11px]">
                            {o.filledQuantity} / {o.remainingQuantity}
                          </td>
                          <td className="py-2.5 text-right">
                            <button
                              type="button"
                              disabled={cancellingOrderId === o.id}
                              onClick={() => handleCancelOrder(o.id)}
                              className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/20 transition cursor-pointer flex items-center gap-1 ml-auto disabled:opacity-50"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              {cancellingOrderId === o.id ? 'Cancelling...' : 'Cancel'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Trade Fills */}
        {activeBottomTab === 'history' && (
          <div>
            {!user ? (
              <div className="text-center py-8 text-slate-500 text-xs">
                Please sign in to view your execution fill history.
              </div>
            ) : trades.length === 0 ? (
              <div className="text-center py-8 text-slate-500 text-xs">
                No executed trades recorded yet.
              </div>
            ) : (
              <div>
                {/* Mobile Trade Cards */}
                <div className="block md:hidden space-y-2.5">
                  {trades.map((t) => (
                    <div
                      key={t.id}
                      className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 flex items-center justify-between"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-xs text-slate-900 dark:text-slate-100">
                            {t.baseAsset?.symbol || selectedSymbol}/USDT
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              t.side === 'BUY'
                                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                : 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {t.side}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono">
                            {new Date(t.createdAt).toLocaleTimeString()}
                          </span>
                        </div>
                        <div className="text-xs font-mono text-slate-700 dark:text-slate-300">
                          {t.quantity} @ ${t.price}
                        </div>
                      </div>
                      <div className="text-right font-mono">
                        <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                          ${t.totalValue}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          Fee: ${t.fee}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop Trade Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs min-w-[700px]">
                    <thead>
                      <tr className="text-slate-400 border-b border-slate-200 dark:border-slate-800/80">
                        <th className="pb-2 font-semibold">Time</th>
                        <th className="pb-2 font-semibold">Pair</th>
                        <th className="pb-2 font-semibold">Side</th>
                        <th className="pb-2 font-semibold">Quantity</th>
                        <th className="pb-2 font-semibold">Price</th>
                        <th className="pb-2 font-semibold">Total Value</th>
                        <th className="pb-2 font-semibold">Fee (USDT)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/40 font-mono">
                      {trades.map((t) => (
                        <tr key={t.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition">
                          <td className="py-2.5 text-slate-500 dark:text-slate-400 text-[11px]">
                            {new Date(t.createdAt).toLocaleTimeString()}
                          </td>
                          <td className="py-2.5 font-bold text-slate-900 dark:text-slate-200">
                            {t.baseAsset?.symbol || selectedSymbol}/USDT
                          </td>
                          <td className="py-2.5">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                t.side === 'BUY'
                                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                  : 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              {t.side}
                            </span>
                          </td>
                          <td className="py-2.5 text-slate-700 dark:text-slate-200">{t.quantity}</td>
                          <td className="py-2.5 text-slate-800 dark:text-slate-300">${t.price}</td>
                          <td className="py-2.5 text-slate-900 dark:text-slate-100 font-semibold">${t.totalValue}</td>
                          <td className="py-2.5 text-slate-500 dark:text-slate-400">${t.fee}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 4: Closed Positions History */}
        {activeBottomTab === 'closedPositions' && (
          <div>
            {!user ? (
              <div className="text-center py-8 text-slate-500 text-xs">
                Please sign in to view realized P&L and closed position performance.
              </div>
            ) : closedPositions.length === 0 ? (
              <div className="text-center py-8 text-slate-500 text-xs">
                No closed positions yet. Positions closed by Take Profit, Stop Loss, or Manual Close will appear here.
              </div>
            ) : (
              <div>
                {/* Mobile Closed Position Cards */}
                <div className="block md:hidden space-y-2.5">
                  {closedPositions.map((cp) => {
                    const pnlNum = parseFloat(cp.realizedPnl || '0');
                    const isProfit = pnlNum >= 0;
                    return (
                      <div
                        key={cp.id}
                        className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-2"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-xs text-slate-900 dark:text-slate-100">
                              {cp.symbol}/USDT
                            </span>
                            <span className="px-1.5 py-0.5 text-[10px] rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 font-mono font-bold">
                              {cp.leverage}x
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                cp.side === 'LONG'
                                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                  : 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              {cp.side}
                            </span>
                          </div>
                          <div className={`font-mono font-bold text-xs ${isProfit ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                            {isProfit ? '+' : ''}${cp.realizedPnl}
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400">
                          <span>Qty: {cp.quantity}</span>
                          <span>Entry: ${cp.entryPrice} → Exit: ${cp.closePrice || '—'}</span>
                        </div>
                        {cp.closedAt && (
                          <div className="text-[10px] font-mono text-slate-400">
                            Closed: {new Date(cp.closedAt).toLocaleTimeString()}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Closed Positions Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs min-w-[800px]">
                    <thead>
                      <tr className="text-slate-400 border-b border-slate-200 dark:border-slate-800/80">
                        <th className="pb-2 font-semibold">Closed Time</th>
                        <th className="pb-2 font-semibold">Pair</th>
                        <th className="pb-2 font-semibold">Side</th>
                        <th className="pb-2 font-semibold">Leverage</th>
                        <th className="pb-2 font-semibold">Quantity</th>
                        <th className="pb-2 font-semibold">Entry Price</th>
                        <th className="pb-2 font-semibold">Exit Price</th>
                        <th className="pb-2 font-semibold">Realized P&L</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/40 font-mono">
                      {closedPositions.map((cp) => {
                        const pnlNum = parseFloat(cp.realizedPnl || '0');
                        const isProfit = pnlNum >= 0;
                        return (
                          <tr key={cp.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition">
                            <td className="py-2.5 text-slate-500 dark:text-slate-400 text-[11px]">
                              {cp.closedAt ? new Date(cp.closedAt).toLocaleTimeString() : '—'}
                            </td>
                            <td className="py-2.5 font-bold text-slate-900 dark:text-slate-200">{cp.symbol}/USDT</td>
                            <td className="py-2.5">
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                  cp.side === 'LONG'
                                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                    : 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                                }`}
                              >
                                {cp.side}
                              </span>
                            </td>
                            <td className="py-2.5 text-slate-600 dark:text-slate-400">{cp.leverage}x</td>
                            <td className="py-2.5 text-slate-700 dark:text-slate-300">{cp.quantity}</td>
                            <td className="py-2.5 text-slate-600 dark:text-slate-400">${cp.entryPrice}</td>
                            <td className="py-2.5 font-semibold text-slate-800 dark:text-slate-200">
                              ${cp.closePrice || '—'}
                            </td>
                            <td className="py-2.5">
                              <span className={`font-bold ${isProfit ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                                {isProfit ? '+' : ''}${cp.realizedPnl}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 5: Real-Time Matched Trade Tape */}
        {activeBottomTab === 'tape' && (
          <div className="h-64">
            <TradeTape
              trades={recentTrades}
              symbol={selectedSymbol}
              onPriceClick={handlePriceClick}
            />
          </div>
        )}
      </div>

      {/* Edit TP / SL Dialog Modal */}
      {editingPosition && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 max-w-sm w-full max-h-[90vh] overflow-y-auto shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-emerald-500" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Update TP / SL: {editingPosition.symbol} {editingPosition.side}
                </h3>
              </div>
              <button
                onClick={() => setEditingPosition(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-xs text-slate-500 dark:text-slate-400">
              Entry: <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">${editingPosition.entryPrice}</span> | Mark: <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">${editingPosition.currentPrice || currentPriceStr}</span>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-emerald-600 dark:text-emerald-400 mb-1">
                  Take Profit Price (USDT)
                </label>
                <input
                  type="number"
                  step="any"
                  value={editTpPrice}
                  onChange={(e) => setEditTpPrice(e.target.value)}
                  placeholder="Leave empty to remove"
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-rose-600 dark:text-rose-400 mb-1">
                  Stop Loss Price (USDT)
                </label>
                <input
                  type="number"
                  step="any"
                  value={editSlPrice}
                  onChange={(e) => setEditSlPrice(e.target.value)}
                  placeholder="Leave empty to remove"
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-rose-500"
                />
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingPosition(null)}
                className="flex-1 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingTPSL}
                onClick={handleSaveTPSL}
                className="flex-1 py-2 rounded-xl text-xs font-bold bg-emerald-500 text-slate-950 hover:bg-emerald-400 shadow-md shadow-emerald-500/20 disabled:opacity-50"
              >
                {savingTPSL ? 'Saving...' : 'Confirm TP/SL'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Partial Close Dialog Modal */}
      {closingPosition && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 max-w-sm w-full max-h-[90vh] overflow-y-auto shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-emerald-500" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Partial Close: {closingPosition.symbol}
                </h3>
              </div>
              <button
                onClick={() => setClosingPosition(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-xs text-slate-500 dark:text-slate-400">
              Total Open Size: <span className="font-mono font-bold text-slate-800 dark:text-slate-200">{closingPosition.quantity} {closingPosition.symbol}</span>
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                <span>Select Percentage:</span>
                <span className="font-mono text-emerald-600 dark:text-emerald-400">{closePercent}%</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5 mb-3">
                {[25, 50, 75, 100].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => setClosePercent(pct)}
                    className={`py-1.5 rounded-xl text-xs font-bold font-mono transition ${
                      closePercent === pct
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
                    }`}
                  >
                    {pct}%
                  </button>
                ))}
              </div>
              <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                Will close:{' '}
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  {((parseFloat(closingPosition.quantity) * closePercent) / 100).toFixed(4)} {closingPosition.symbol}
                </span>
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setClosingPosition(null)}
                className="flex-1 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const qtyToClose = ((parseFloat(closingPosition.quantity) * closePercent) / 100).toFixed(6);
                  handleDirectClose(closingPosition.id, closePercent === 100 ? undefined : qtyToClose);
                }}
                className="flex-1 py-2 rounded-xl text-xs font-bold bg-rose-500 text-white hover:bg-rose-400 shadow-md shadow-rose-500/20"
              >
                Execute Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
