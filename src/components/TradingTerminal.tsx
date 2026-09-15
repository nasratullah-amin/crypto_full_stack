import { useState, useEffect, FormEvent } from 'react';
import { useMarketStore } from '../store/useMarketStore.ts';
import { useWalletStore } from '../store/useWalletStore.ts';
import { useAuthStore } from '../store/useAuthStore.ts';
import { PriceChart } from './PriceChart.tsx';
import { OrderBook } from './OrderBook.tsx';
import { TradeTape } from './TradeTape.tsx';
import {
  CheckCircle2,
  AlertCircle,
  Clock,
  ListOrdered,
  Activity,
  XCircle,
  PlusCircle,
  ShieldCheck,
} from 'lucide-react';

export function TradingTerminal() {
  const { user, setLoginModalOpen } = useAuthStore();
  const {
    selectedSymbol,
    selectedAsset,
    priceHistory,
    orderBook,
    recentTrades,
  } = useMarketStore();
  const {
    wallet,
    executeTrade,
    trades,
    fetchTrades,
    openOrders,
    fetchOpenOrders,
    cancelOrder,
    setDepositModalOpen,
  } = useWalletStore();

  const [orderType, setOrderType] = useState<'MARKET' | 'LIMIT'>('MARKET');
  const [side, setSide] = useState<'BUY' | 'SELL'>('BUY');
  const [quantity, setQuantity] = useState('0.1');
  const [limitPrice, setLimitPrice] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [cancellingOrderId, setCancellingOrderId] = useState<string | null>(null);
  const [tradeSuccess, setTradeSuccess] = useState<string | null>(null);
  const [tradeError, setTradeError] = useState<string | null>(null);
  const [activeBottomTab, setActiveBottomTab] = useState<'openOrders' | 'history' | 'tape'>('openOrders');

  useEffect(() => {
    if (user) {
      fetchTrades();
      fetchOpenOrders(selectedSymbol);
    }
  }, [user, selectedSymbol, fetchTrades, fetchOpenOrders]);

  const currentPrice = selectedAsset?.currentPrice || (orderBook?.currentPrice ? String(orderBook.currentPrice) : '0.00');
  const quoteBalance = wallet?.balances?.find((b) => b.symbol === 'USDT')?.available || '0.00';
  const baseBalance = wallet?.balances?.find((b) => b.symbol === selectedSymbol)?.available || '0.00';

  // Initialize or update limit price when symbol changes if limitPrice is empty
  useEffect(() => {
    if (currentPrice && parseFloat(currentPrice) > 0 && !limitPrice) {
      setLimitPrice(currentPrice);
    }
  }, [currentPrice, selectedSymbol]);

  const effectivePrice =
    orderType === 'LIMIT' && parseFloat(limitPrice || '0') > 0
      ? parseFloat(limitPrice)
      : parseFloat(currentPrice || '0');

  const numQty = parseFloat(quantity || '0');
  const grossValue = (numQty * effectivePrice).toFixed(2);
  const feeEstimate = (parseFloat(grossValue) * 0.001).toFixed(4); // 0.1% fee
  const totalCost = (
    parseFloat(grossValue) + (side === 'BUY' ? parseFloat(feeEstimate) : -parseFloat(feeEstimate))
  ).toFixed(2);

  const handlePercentage = (pct: number) => {
    if (side === 'BUY') {
      const maxSpend = parseFloat(quoteBalance) / (1 + 0.001); // accounting for fee
      const spend = maxSpend * pct;
      if (effectivePrice > 0) {
        setQuantity((spend / effectivePrice).toFixed(4));
      }
    } else {
      const maxBase = parseFloat(baseBalance) * pct;
      setQuantity(maxBase.toFixed(4));
    }
  };

  const handlePriceClick = (clickedPrice: number) => {
    setOrderType('LIMIT');
    setLimitPrice(clickedPrice.toString());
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
      setTradeError('Please specify a limit price');
      return;
    }

    setSubmitting(true);
    setTradeError(null);
    setTradeSuccess(null);

    try {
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
        setTradeSuccess(`Executed ${side} ${quantity} ${selectedSymbol} @ $${result.executionPrice}`);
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

  return (
    <div className="space-y-6">
      {/* Top Grid: Chart & Order Book & Order Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Main Chart Area */}
        <div className="lg:col-span-6 h-[480px]">
          <PriceChart
            data={priceHistory}
            symbol={selectedSymbol}
            currentPrice={currentPrice}
            change24h={selectedAsset?.change24h || '0.00'}
          />
        </div>

        {/* Order Book Depth & Microstructure */}
        <div className="lg:col-span-3 h-[480px]">
          <OrderBook
            orderBook={orderBook}
            recentTrades={recentTrades}
            onPriceClick={handlePriceClick}
          />
        </div>

        {/* Order Execution Panel */}
        <div className="lg:col-span-3">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 flex flex-col justify-between h-[480px] shadow-sm transition-colors overflow-y-auto">
            <div>
              {/* Order Type Toggle: Market vs Limit */}
              <div className="flex items-center justify-between gap-1.5 p-1 bg-slate-100 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800 mb-3">
                <button
                  type="button"
                  onClick={() => setOrderType('MARKET')}
                  className={`flex-1 py-1 text-xs font-semibold rounded-lg transition ${
                    orderType === 'MARKET'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  Market
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOrderType('LIMIT');
                    if (!limitPrice && currentPrice) setLimitPrice(currentPrice);
                  }}
                  className={`flex-1 py-1 text-xs font-semibold rounded-lg transition ${
                    orderType === 'LIMIT'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  Limit
                </button>
              </div>

              {/* Side Selector: Buy vs Sell */}
              <div className="grid grid-cols-2 gap-2 mb-3">
                <button
                  type="button"
                  onClick={() => setSide('BUY')}
                  className={`py-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                    side === 'BUY'
                      ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                      : 'bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
                  }`}
                >
                  Buy {selectedSymbol}
                </button>
                <button
                  type="button"
                  onClick={() => setSide('SELL')}
                  className={`py-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                    side === 'SELL'
                      ? 'bg-rose-500 text-white shadow-md shadow-rose-500/20'
                      : 'bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
                  }`}
                >
                  Sell {selectedSymbol}
                </button>
              </div>

              {/* Balances Display */}
              <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400 px-1 mb-3">
                <span>Avail:</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {side === 'BUY' ? `${quoteBalance} USDT` : `${baseBalance} ${selectedSymbol}`}
                </span>
                {parseFloat(side === 'BUY' ? quoteBalance : baseBalance) <= 0 && user && (
                  <button
                    type="button"
                    onClick={() => setDepositModalOpen(true, side === 'BUY' ? 'USDT' : selectedSymbol)}
                    className="text-emerald-500 hover:underline flex items-center gap-0.5"
                  >
                    <PlusCircle className="w-3 h-3" /> Deposit
                  </button>
                )}
              </div>

              <form onSubmit={handleExecute} className="space-y-3">
                {/* Limit Price Input */}
                {orderType === 'LIMIT' && (
                  <div>
                    <div className="flex justify-between items-center text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      <span>Limit Price</span>
                      <div className="flex gap-1 text-[10px] text-slate-400">
                        {orderBook?.bestBid && (
                          <button
                            type="button"
                            onClick={() => setLimitPrice(String(orderBook.bestBid))}
                            className="hover:text-emerald-500"
                          >
                            Bid
                          </button>
                        )}
                        {orderBook?.bestAsk && (
                          <button
                            type="button"
                            onClick={() => setLimitPrice(String(orderBook.bestAsk))}
                            className="hover:text-rose-500"
                          >
                            Ask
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
                        className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                      />
                      <span className="absolute right-3 top-2 text-[11px] font-mono text-slate-400">USDT</span>
                    </div>
                  </div>
                )}

                {/* Quantity Input */}
                <div>
                  <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    <span>Order Quantity</span>
                    <span className="text-[10px] text-slate-400 font-mono">Min: 0.0001</span>
                  </div>
                  <div className="relative">
                    <input
                      type="number"
                      step="any"
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                      placeholder="0.00"
                      className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    />
                    <span className="absolute right-3 top-2 text-[11px] font-mono text-slate-400">{selectedSymbol}</span>
                  </div>
                </div>

                {/* Percentage Pills */}
                <div className="grid grid-cols-4 gap-1.5 pt-0.5">
                  {[0.25, 0.5, 0.75, 1.0].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => handlePercentage(pct)}
                      className="py-1 text-[10px] font-semibold bg-slate-100 dark:bg-slate-950 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 rounded-lg transition"
                    >
                      {pct * 100}%
                    </button>
                  ))}
                </div>

                {/* Calculations Summary */}
                <div className="space-y-1 pt-2 text-[11px] border-t border-slate-200 dark:border-slate-800/60">
                  <div className="flex justify-between text-slate-500 dark:text-slate-400">
                    <span>Gross Value:</span>
                    <span className="font-mono text-slate-800 dark:text-slate-200">${grossValue} USDT</span>
                  </div>
                  <div className="flex justify-between text-slate-500 dark:text-slate-400">
                    <span>Fee (0.1%):</span>
                    <span className="font-mono text-slate-400">${feeEstimate} USDT</span>
                  </div>
                  <div className="flex justify-between text-slate-800 dark:text-slate-200 font-semibold pt-0.5">
                    <span>Est. {side === 'BUY' ? 'Cost' : 'Proceeds'}:</span>
                    <span className="font-mono text-emerald-600 dark:text-emerald-400">${totalCost} USDT</span>
                  </div>
                </div>

                {tradeError && (
                  <div className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-300 text-[11px] flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 text-rose-500" />
                    <span>{tradeError}</span>
                  </div>
                )}

                {tradeSuccess && (
                  <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-300 text-[11px] flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-500" />
                    <span>{tradeSuccess}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className={`w-full py-2.5 px-4 rounded-xl font-bold text-xs transition shadow-md disabled:opacity-50 mt-1 cursor-pointer ${
                    side === 'BUY'
                      ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-emerald-500/10'
                      : 'bg-rose-500 hover:bg-rose-400 text-white shadow-rose-500/10'
                  }`}
                >
                  {submitting
                    ? 'Processing Trade...'
                    : user
                    ? `${side} ${quantity || '0'} ${selectedSymbol}`
                    : 'Sign In to Trade'}
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Section: Multi-Tab (Open Orders / Trade History / Market Tape) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-sm transition-colors">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800 mb-4">
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-950 rounded-xl border border-slate-200/80 dark:border-slate-800/80">
              <button
                type="button"
                onClick={() => setActiveBottomTab('openOrders')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition flex items-center gap-1.5 ${
                  activeBottomTab === 'openOrders'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-300'
                }`}
              >
                <ListOrdered className="w-3.5 h-3.5" />
                Open Orders ({openOrders.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveBottomTab('history')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition flex items-center gap-1.5 ${
                  activeBottomTab === 'history'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-300'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                Trade Fills ({trades.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveBottomTab('tape')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition flex items-center gap-1.5 ${
                  activeBottomTab === 'tape'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-300'
                }`}
              >
                <Activity className="w-3.5 h-3.5 text-emerald-500" />
                Public Market Tape
              </button>
            </div>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400 font-mono">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
            <span>Double-Entry Verified</span>
          </div>
        </div>

        {/* Tab 1: Open Orders */}
        {activeBottomTab === 'openOrders' && (
          <div>
            {!user ? (
              <div className="text-center py-8 text-slate-500 text-xs">
                Please sign in to view and manage your resting limit orders.
              </div>
            ) : openOrders.length === 0 ? (
              <div className="text-center py-8 text-slate-500 text-xs">
                No active resting orders. Place a Limit order above to rest in the order book.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="text-slate-400 border-b border-slate-200 dark:border-slate-800/80">
                      <th className="pb-2 font-semibold">Time</th>
                      <th className="pb-2 font-semibold">Pair</th>
                      <th className="pb-2 font-semibold">Type</th>
                      <th className="pb-2 font-semibold">Side</th>
                      <th className="pb-2 font-semibold">Limit Price</th>
                      <th className="pb-2 font-semibold">Order Qty</th>
                      <th className="pb-2 font-semibold">Filled / Remaining</th>
                      <th className="pb-2 font-semibold">Status</th>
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
                        <td className="py-2.5">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/10 text-amber-600 dark:text-amber-400">
                            {o.status}
                          </span>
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
            )}
          </div>
        )}

        {/* Tab 2: User Trade Fills */}
        {activeBottomTab === 'history' && (
          <div>
            {!user ? (
              <div className="text-center py-8 text-slate-500 text-xs">
                Please sign in to view your execution fill history.
              </div>
            ) : trades.length === 0 ? (
              <div className="text-center py-8 text-slate-500 text-xs">
                No executed trades recorded yet. Place an order above to trade live on the market.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="text-slate-400 border-b border-slate-200 dark:border-slate-800/80">
                      <th className="pb-2 font-semibold">Time</th>
                      <th className="pb-2 font-semibold">Pair</th>
                      <th className="pb-2 font-semibold">Side</th>
                      <th className="pb-2 font-semibold">Filled Quantity</th>
                      <th className="pb-2 font-semibold">Execution Price</th>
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
            )}
          </div>
        )}

        {/* Tab 3: Public Market Trade Tape */}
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
    </div>
  );
}
