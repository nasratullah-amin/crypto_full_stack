import { useState, useEffect, FormEvent } from 'react';
import { useMarketStore } from '../store/useMarketStore.ts';
import { useWalletStore } from '../store/useWalletStore.ts';
import { useAuthStore } from '../store/useAuthStore.ts';
import { PriceChart } from './PriceChart.tsx';
import { OrderBook } from './OrderBook.tsx';
import {
  CheckCircle2,
  AlertCircle,
  Clock,
} from 'lucide-react';

export function TradingTerminal() {
  const { user, setLoginModalOpen } = useAuthStore();
  const { selectedSymbol, selectedAsset, priceHistory, orderBook } = useMarketStore();
  const { wallet, executeTrade, trades, fetchTrades } = useWalletStore();

  const [orderType, setOrderType] = useState<'MARKET' | 'LIMIT'>('MARKET');
  const [side, setSide] = useState<'BUY' | 'SELL'>('BUY');
  const [quantity, setQuantity] = useState('0.1');
  const [limitPrice, setLimitPrice] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [tradeSuccess, setTradeSuccess] = useState<string | null>(null);
  const [tradeError, setTradeError] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      fetchTrades();
    }
  }, [user, fetchTrades]);

  const currentPrice = selectedAsset?.currentPrice || '0.00';
  const quoteBalance = wallet?.balances?.find((b) => b.symbol === 'USDT')?.available || '0.00';
  const baseBalance = wallet?.balances?.find((b) => b.symbol === selectedSymbol)?.available || '0.00';

  // Initialize or update limit price when symbol changes if limitPrice is empty
  useEffect(() => {
    if (currentPrice && !limitPrice) {
      setLimitPrice(currentPrice);
    }
  }, [currentPrice, selectedSymbol]);

  const effectivePrice = orderType === 'LIMIT' && parseFloat(limitPrice || '0') > 0
    ? parseFloat(limitPrice)
    : parseFloat(currentPrice || '0');

  const numQty = parseFloat(quantity || '0');
  const grossValue = (numQty * effectivePrice).toFixed(2);
  const feeEstimate = (parseFloat(grossValue) * 0.001).toFixed(4); // 0.1% fee
  const totalCost = (parseFloat(grossValue) + (side === 'BUY' ? parseFloat(feeEstimate) : -parseFloat(feeEstimate))).toFixed(2);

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
      setTradeSuccess(`Executed ${side} ${quantity} ${selectedSymbol} @ $${result.executionPrice}`);
      setTimeout(() => setTradeSuccess(null), 4000);
    } catch (err: any) {
      setTradeError(err.message || 'Trade execution failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Grid: Chart & Order Book & Order Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Main Chart Area */}
        <div className="lg:col-span-6 h-[460px]">
          <PriceChart
            data={priceHistory}
            symbol={selectedSymbol}
            currentPrice={currentPrice}
            change24h={selectedAsset?.change24h || '0.00'}
          />
        </div>

        {/* Order Book Depth */}
        <div className="lg:col-span-3 h-[460px]">
          <OrderBook
            orderBook={orderBook}
            onPriceClick={handlePriceClick}
          />
        </div>

        {/* Order Execution Panel */}
        <div className="lg:col-span-3">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 flex flex-col justify-between h-[460px] shadow-sm transition-colors overflow-y-auto">
            <div>
              {/* Order Type Toggle: Market vs Limit */}
              <div className="flex items-center justify-between gap-2 p-1 bg-slate-100 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800 mb-3">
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
                    if (!limitPrice) setLimitPrice(currentPrice);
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

              {/* Buy / Sell Tabs */}
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800 mb-3">
                <button
                  type="button"
                  onClick={() => setSide('BUY')}
                  className={`py-1.5 text-xs font-bold rounded-lg transition ${
                    side === 'BUY'
                      ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  BUY {selectedSymbol}
                </button>
                <button
                  type="button"
                  onClick={() => setSide('SELL')}
                  className={`py-1.5 text-xs font-bold rounded-lg transition ${
                    side === 'SELL'
                      ? 'bg-rose-500 text-slate-950 shadow-md shadow-rose-500/20'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  SELL {selectedSymbol}
                </button>
              </div>

              {/* Available Balances */}
              <div className="p-2.5 bg-slate-50 dark:bg-slate-950/60 rounded-xl border border-slate-200 dark:border-slate-800/80 text-xs mb-3">
                <div
                  onClick={() => handlePercentage(1.0)}
                  className="flex justify-between text-slate-500 dark:text-slate-400 mb-1 cursor-pointer hover:text-slate-800 dark:hover:text-slate-200 transition"
                  title="Click to fill max"
                >
                  <span>Avail USDT:</span>
                  <span className="font-mono text-emerald-600 dark:text-emerald-400 font-semibold">{quoteBalance} USDT</span>
                </div>
                <div
                  onClick={() => handlePercentage(1.0)}
                  className="flex justify-between text-slate-500 dark:text-slate-400 cursor-pointer hover:text-slate-800 dark:hover:text-slate-200 transition"
                  title="Click to fill max"
                >
                  <span>Avail {selectedSymbol}:</span>
                  <span className="font-mono text-slate-800 dark:text-slate-200 font-semibold">
                    {baseBalance} {selectedSymbol}
                  </span>
                </div>
              </div>

              {/* Trade Form */}
              <form onSubmit={handleExecute} className="space-y-2.5">
                {orderType === 'LIMIT' && (
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <label className="text-xs font-medium text-slate-700 dark:text-slate-300">Limit Price</label>
                      <button
                        type="button"
                        onClick={() => setLimitPrice(currentPrice)}
                        className="text-[10px] text-emerald-600 dark:text-emerald-400 font-mono hover:underline"
                      >
                        Market: ${currentPrice}
                      </button>
                    </div>
                    <input
                      type="number"
                      step="any"
                      min="0.00000001"
                      required
                      value={limitPrice}
                      onChange={(e) => setLimitPrice(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-1.5 text-sm text-slate-900 dark:text-slate-100 font-mono focus:outline-none focus:border-emerald-500 transition"
                    />
                  </div>
                )}

                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="text-xs font-medium text-slate-700 dark:text-slate-300">Quantity</label>
                    <span className="text-[10px] text-slate-400 font-mono">{selectedSymbol}</span>
                  </div>
                  <input
                    type="number"
                    step="any"
                    min="0.0001"
                    required
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-1.5 text-sm text-slate-900 dark:text-slate-100 font-mono focus:outline-none focus:border-emerald-500 transition"
                  />
                </div>

                {/* Percentage Quick Slider Buttons */}
                <div className="grid grid-cols-4 gap-1.5">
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
                <div className="space-y-1 pt-1.5 text-[11px] border-t border-slate-200 dark:border-slate-800/60">
                  <div className="flex justify-between text-slate-500 dark:text-slate-400">
                    <span>Est. Gross Value:</span>
                    <span className="font-mono text-slate-800 dark:text-slate-200">${grossValue} USDT</span>
                  </div>
                  <div className="flex justify-between text-slate-500 dark:text-slate-400">
                    <span>Exchange Fee (0.1%):</span>
                    <span className="font-mono text-slate-400">${feeEstimate} USDT</span>
                  </div>
                  <div className="flex justify-between text-slate-800 dark:text-slate-200 font-semibold pt-0.5">
                    <span>Total {side === 'BUY' ? 'Cost' : 'Proceeds'}:</span>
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
                  className={`w-full py-2 px-4 rounded-xl font-bold text-xs transition shadow-md disabled:opacity-50 mt-1 cursor-pointer ${
                    side === 'BUY'
                      ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-emerald-500/10'
                      : 'bg-rose-500 hover:bg-rose-400 text-slate-950 shadow-rose-500/10'
                  }`}
                >
                  {submitting
                    ? 'Transacting...'
                    : user
                    ? `${side} ${quantity || '0'} ${selectedSymbol}`
                    : 'Sign In to Trade'}
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Section: Recent Trades List */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-sm transition-colors">
        <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800 mb-4">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />
            <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">Execution History & Filled Orders</h3>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">Real-Time Verified</span>
        </div>

        {trades.length === 0 ? (
          <div className="text-center py-10 text-slate-500 text-xs">
            No executed trades recorded yet. Place an order above to execute on the market.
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
                      {t.baseAsset?.symbol || 'BTC'}/USDT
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
    </div>
  );
}
