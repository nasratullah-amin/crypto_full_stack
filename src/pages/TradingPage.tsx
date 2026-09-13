import React, { useEffect, useState, FormEvent } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useMarketStore } from '../store/useMarketStore.ts';
import { useWalletStore } from '../store/useWalletStore.ts';
import { useAuthStore } from '../store/useAuthStore.ts';
import { PriceChart } from '../components/PriceChart.tsx';
import { OrderBook } from '../components/OrderBook.tsx';
import {
  TrendingUp,
  TrendingDown,
  CheckCircle2,
  AlertCircle,
  Clock,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

export function TradingPage() {
  const { symbol } = useParams<{ symbol?: string }>();
  const navigate = useNavigate();

  const { user, setLoginModalOpen } = useAuthStore();
  const {
    assets,
    selectedSymbol,
    selectedAsset,
    priceHistory,
    orderBook,
    setSelectedSymbol,
    fetchMarkets,
    fetchAssetHistory,
    fetchOrderBook,
  } = useMarketStore();

  const { wallet, executeTrade, trades, fetchTrades } = useWalletStore();

  const [side, setSide] = useState<'BUY' | 'SELL'>('BUY');
  const [quantity, setQuantity] = useState('0.1');
  const [submitting, setSubmitting] = useState(false);
  const [tradeSuccess, setTradeSuccess] = useState<string | null>(null);
  const [tradeError, setTradeError] = useState<string | null>(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  // Sync URL symbol with store
  useEffect(() => {
    if (symbol) {
      const cleanSymbol = symbol.toUpperCase().replace('/USDT', '').replace('USDT', '').trim();
      if (cleanSymbol && cleanSymbol !== selectedSymbol) {
        setSelectedSymbol(cleanSymbol);
      }
    } else {
      navigate(`/trade/${selectedSymbol || 'BTC'}`, { replace: true });
    }
  }, [symbol, selectedSymbol, setSelectedSymbol, navigate]);

  useEffect(() => {
    if (user) {
      fetchTrades();
    }
  }, [user, fetchTrades]);

  const currentPrice = selectedAsset?.currentPrice || '0.00';
  const quoteBalance = wallet?.balances?.find((b) => b.symbol === 'USDT')?.available || '0.00';
  const baseBalance = wallet?.balances?.find((b) => b.symbol === selectedSymbol)?.available || '0.00';

  const numQty = parseFloat(quantity || '0');
  const numPrice = parseFloat(currentPrice || '0');
  const grossValue = (numQty * numPrice).toFixed(2);
  const feeEstimate = (parseFloat(grossValue) * 0.001).toFixed(4); // 0.1% fee
  const totalCost = (parseFloat(grossValue) + parseFloat(feeEstimate)).toFixed(2);

  const handlePercentage = (pct: number) => {
    if (side === 'BUY') {
      const maxSpend = parseFloat(quoteBalance) / (1 + 0.001); // fee factored
      const spend = maxSpend * pct;
      if (numPrice > 0) {
        setQuantity((spend / numPrice).toFixed(4));
      }
    } else {
      const maxBase = parseFloat(baseBalance) * pct;
      setQuantity(maxBase.toFixed(4));
    }
  };

  const onSelectPair = (newSymbol: string) => {
    const clean = newSymbol.toUpperCase().replace('/USDT', '').replace('USDT', '').trim();
    setSelectedSymbol(clean);
    navigate(`/trade/${clean}`);
  };

  const handleOpenConfirm = (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      setLoginModalOpen(true);
      return;
    }

    if (numQty <= 0) {
      setTradeError('Quantity must be greater than zero.');
      return;
    }

    setTradeError(null);
    setShowConfirmModal(true);
  };

  const handleConfirmedExecute = async () => {
    setShowConfirmModal(false);
    setSubmitting(true);
    setTradeError(null);
    setTradeSuccess(null);

    try {
      const result = await executeTrade(selectedSymbol, side, quantity);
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
      {/* Active Market Bar & Pair Selector */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 flex flex-wrap items-center justify-between gap-4 shadow-sm transition-colors">
        {/* Left: Active Pair selector dropdown */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold">Select Pair:</span>
            <select
              value={selectedSymbol}
              onChange={(e) => onSelectPair(e.target.value)}
              className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500 transition cursor-pointer"
            >
              {assets
                .filter((a) => a.symbol !== 'USDT')
                .map((a) => (
                  <option key={a.symbol} value={a.symbol}>
                    {a.symbol}/USDT • {a.name}
                  </option>
                ))}
            </select>
          </div>

          <div className="h-6 w-[1px] bg-slate-200 dark:bg-slate-800 hidden sm:block"></div>

          {/* Live Price Header */}
          <div className="flex items-center gap-4">
            <div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400">Market Price</div>
              <div className="text-base font-black font-mono text-slate-900 dark:text-slate-100">${currentPrice}</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400">24h Change</div>
              <div
                className={`text-xs font-mono font-bold flex items-center gap-0.5 ${
                  parseFloat(selectedAsset?.change24h || '0') >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {parseFloat(selectedAsset?.change24h || '0') >= 0 ? '+' : ''}
                {selectedAsset?.change24h}%
              </div>
            </div>
          </div>
        </div>

        {/* Right Info: 24h Volume & Trading Fee */}
        <div className="flex items-center gap-4 text-xs font-mono">
          <div className="text-right hidden sm:block">
            <div className="text-[10px] text-slate-500 dark:text-slate-400">24h Volume</div>
            <div className="text-slate-800 dark:text-slate-200">
              ${parseFloat(selectedAsset?.simulatedVolume || '0').toLocaleString()}
            </div>
          </div>
          <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 px-3 py-1.5 rounded-xl flex items-center gap-1.5 text-[11px] font-semibold">
            Standard Fee: 0.1%
          </div>
        </div>
      </div>

      {/* Grid: Chart (6 cols), OrderBook (3 cols), Trade Form (3 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Chart Area */}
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
            onPriceClick={(p) => {
              // Quick helper
            }}
          />
        </div>

        {/* Order Execution Panel */}
        <div className="lg:col-span-3">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 flex flex-col justify-between h-[460px] shadow-sm transition-colors">
            <div>
              {/* Buy / Sell Tabs */}
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-950 rounded-2xl border border-slate-200 dark:border-slate-800 mb-3">
                <button
                  type="button"
                  onClick={() => setSide('BUY')}
                  className={`py-2 text-xs font-bold rounded-xl transition cursor-pointer ${
                    side === 'BUY'
                      ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  BUY {selectedSymbol}
                </button>
                <button
                  type="button"
                  onClick={() => setSide('SELL')}
                  className={`py-2 text-xs font-bold rounded-xl transition cursor-pointer ${
                    side === 'SELL'
                      ? 'bg-rose-500 text-white shadow-md shadow-rose-500/20'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  SELL {selectedSymbol}
                </button>
              </div>

              {/* Available Balances */}
              <div className="p-3 bg-slate-50 dark:bg-slate-950/60 rounded-2xl border border-slate-200 dark:border-slate-800/80 text-xs mb-3">
                <div className="flex justify-between text-slate-500 dark:text-slate-400 mb-1">
                  <span>Available USDT:</span>
                  <span className="font-mono text-emerald-600 dark:text-emerald-400 font-semibold">{quoteBalance} USDT</span>
                </div>
                <div className="flex justify-between text-slate-500 dark:text-slate-400">
                  <span>Available {selectedSymbol}:</span>
                  <span className="font-mono text-slate-800 dark:text-slate-200 font-semibold">
                    {baseBalance} {selectedSymbol}
                  </span>
                </div>
              </div>

              {/* Trade Form */}
              <form onSubmit={handleOpenConfirm} className="space-y-3">
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Order Quantity</label>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">{selectedSymbol}</span>
                  </div>
                  <input
                    type="number"
                    step="any"
                    min="0.0001"
                    required
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-slate-100 font-mono focus:outline-none focus:border-emerald-500 transition"
                  />
                </div>

                {/* Percentage Shortcuts */}
                <div className="grid grid-cols-4 gap-1.5">
                  {[0.25, 0.5, 0.75, 1.0].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => handlePercentage(pct)}
                      className="py-1 text-[10px] font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-950 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 rounded-lg transition cursor-pointer"
                    >
                      {pct * 100}%
                    </button>
                  ))}
                </div>

                {/* Calculations Summary */}
                <div className="space-y-1 pt-2 text-[11px] border-t border-slate-100 dark:border-slate-800/60">
                  <div className="flex justify-between text-slate-500 dark:text-slate-400">
                    <span>Est. Gross:</span>
                    <span className="font-mono text-slate-800 dark:text-slate-200">${grossValue} USDT</span>
                  </div>
                  <div className="flex justify-between text-slate-500 dark:text-slate-400">
                    <span>Fee (0.1%):</span>
                    <span className="font-mono text-slate-500 dark:text-slate-400">${feeEstimate} USDT</span>
                  </div>
                  <div className="flex justify-between text-slate-700 dark:text-slate-300 font-semibold pt-1">
                    <span>Total {side === 'BUY' ? 'Cost' : 'Proceeds'}:</span>
                    <span className="font-mono text-emerald-600 dark:text-emerald-400">${totalCost} USDT</span>
                  </div>
                </div>

                {tradeError && (
                  <div className="p-2 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 text-rose-600 dark:text-rose-300 text-[11px] flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 text-rose-500" />
                    <span>{tradeError}</span>
                  </div>
                )}

                {tradeSuccess && (
                  <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-[11px] flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-500" />
                    <span>{tradeSuccess}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className={`w-full py-2.5 px-4 rounded-xl font-bold text-xs transition shadow-lg disabled:opacity-50 mt-1 cursor-pointer ${
                    side === 'BUY'
                      ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-emerald-500/10'
                      : 'bg-rose-500 hover:bg-rose-400 text-white shadow-rose-500/10'
                  }`}
                >
                  {submitting
                    ? 'Submitting...'
                    : user
                    ? `${side} ${quantity || '0'} ${selectedSymbol}`
                    : 'Sign In to Trade'}
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>

      {/* Confirmation Modal */}
      {showConfirmModal && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 max-w-sm w-full shadow-2xl space-y-4">
            <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-500" /> Confirm Order Execution
            </h4>
            <div className="p-3 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
              <div className="flex justify-between text-slate-500 dark:text-slate-400">
                <span>Action:</span>
                <span
                  className={`font-bold ${side === 'BUY' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}
                >
                  {side} {selectedSymbol}
                </span>
              </div>
              <div className="flex justify-between text-slate-500 dark:text-slate-400">
                <span>Quantity:</span>
                <span className="font-mono text-slate-800 dark:text-slate-200">
                  {quantity} {selectedSymbol}
                </span>
              </div>
              <div className="flex justify-between text-slate-500 dark:text-slate-400">
                <span>Current Price:</span>
                <span className="font-mono text-slate-800 dark:text-slate-200">${currentPrice} USDT</span>
              </div>
              <div className="flex justify-between text-slate-500 dark:text-slate-400">
                <span>Total Value:</span>
                <span className="font-mono font-bold text-slate-900 dark:text-slate-100">${grossValue} USDT</span>
              </div>
              <div className="flex justify-between text-slate-500 dark:text-slate-400">
                <span>Estimated Fee:</span>
                <span className="font-mono text-slate-500 dark:text-slate-400">${feeEstimate} USDT</span>
              </div>
            </div>

            <div className="text-[10px] text-slate-500 dark:text-slate-400 text-center">
              Direct spot market order execution with real-time balance settlement.
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                className="flex-1 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold rounded-xl text-xs transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmedExecute}
                className={`flex-1 py-2 font-bold rounded-xl text-xs transition cursor-pointer ${
                  side === 'BUY' ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950' : 'bg-rose-500 hover:bg-rose-400 text-white'
                }`}
              >
                Confirm {side}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* User Executed Trades Table for this Pair */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm transition-colors">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800 mb-4">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-emerald-500" />
            <h3 className="font-bold text-slate-900 dark:text-slate-100 text-xs">Your Trade Execution History</h3>
          </div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">Real-Time Settlement</span>
        </div>

        {trades.length === 0 ? (
          <div className="text-center py-10 text-slate-400 dark:text-slate-500 text-xs">
            No executed trades recorded yet. Place an order above to start trading.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800/80">
                  <th className="pb-2 font-semibold">Timestamp</th>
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
                    <td className="py-2.5 font-bold text-slate-800 dark:text-slate-200">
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
                    <td className="py-2.5 text-slate-800 dark:text-slate-200">{t.quantity}</td>
                    <td className="py-2.5 text-slate-700 dark:text-slate-300">${t.price}</td>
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
