import { useState } from 'react';
import { NormalizedDepth, MarketTradeTapeItem } from '../types/index.ts';
import { TradeTape } from './TradeTape.tsx';
import { Layers, ArrowUpDown, TrendingUp, TrendingDown } from 'lucide-react';

interface OrderBookProps {
  orderBook: NormalizedDepth | null;
  recentTrades?: MarketTradeTapeItem[];
  onPriceClick?: (price: number) => void;
}

function formatOrderPrice(price: number | string | undefined | null): string {
  const num = typeof price === 'number' ? price : parseFloat(String(price || '0'));
  if (isNaN(num)) return '0.00';
  if (num >= 100) return num.toFixed(2);
  if (num >= 1) return num.toFixed(3);
  return num.toFixed(4);
}

export function OrderBook({ orderBook, recentTrades = [], onPriceClick }: OrderBookProps) {
  const [activeTab, setActiveTab] = useState<'book' | 'trades'>('book');
  const [depthMode, setDepthMode] = useState<'both' | 'bids' | 'asks'>('both');

  if (!orderBook) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 flex flex-col items-center justify-center text-xs text-slate-400 dark:text-slate-500 h-full shadow-sm">
        <Layers className="w-6 h-6 mb-2 animate-pulse text-slate-400" />
        Synchronizing order book depth...
      </div>
    );
  }

  const maxTotal = Math.max(
    ...orderBook.asks.map((a) => a[2]),
    ...orderBook.bids.map((b) => b[2]),
    1
  );

  const asksToShow = depthMode === 'bids' ? [] : depthMode === 'asks' ? orderBook.asks.slice(-12) : orderBook.asks.slice(-6);
  const bidsToShow = depthMode === 'asks' ? [] : depthMode === 'bids' ? orderBook.bids.slice(0, 12) : orderBook.bids.slice(0, 6);

  // Calculate order imbalance percentage: 50% is neutral
  const imbalancePct = Math.min(100, Math.max(0, Math.round((orderBook.orderImbalance + 1) * 50)));

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 flex flex-col h-full shadow-sm transition-colors">
      {/* Tab Header: Book vs Market Trades */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-2">
        <div className="flex items-center gap-1.5 p-0.5 bg-slate-100 dark:bg-slate-950 rounded-xl border border-slate-200/80 dark:border-slate-800/80">
          <button
            type="button"
            onClick={() => setActiveTab('book')}
            className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition ${
              activeTab === 'book'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-300'
            }`}
          >
            Order Book
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('trades')}
            className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition flex items-center gap-1 ${
              activeTab === 'trades'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-300'
            }`}
          >
            Trades
            {recentTrades.length > 0 && (
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            )}
          </button>
        </div>

        {activeTab === 'book' && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setDepthMode('both')}
              title="Default book"
              className={`p-1 rounded text-[10px] font-mono border transition ${
                depthMode === 'both'
                  ? 'bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white border-slate-300 dark:border-slate-600'
                  : 'text-slate-400 border-transparent hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setDepthMode('asks')}
              title="Asks only"
              className={`p-1 rounded text-[10px] font-mono border transition ${
                depthMode === 'asks'
                  ? 'bg-rose-500/20 text-rose-500 border-rose-500/30'
                  : 'text-slate-400 border-transparent hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <TrendingDown className="w-3.5 h-3.5 text-rose-500" />
            </button>
            <button
              type="button"
              onClick={() => setDepthMode('bids')}
              title="Bids only"
              className={`p-1 rounded text-[10px] font-mono border transition ${
                depthMode === 'bids'
                  ? 'bg-emerald-500/20 text-emerald-500 border-emerald-500/30'
                  : 'text-slate-400 border-transparent hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />
            </button>
          </div>
        )}
      </div>

      {activeTab === 'trades' ? (
        <TradeTape
          trades={recentTrades}
          symbol={orderBook.symbol}
          onPriceClick={onPriceClick}
        />
      ) : (
        <div className="flex flex-col flex-1 h-full overflow-hidden">
          {/* Order Imbalance Pressure Gauge */}
          <div className="mb-2 px-1">
            <div className="flex justify-between items-center text-[10px] font-mono text-slate-500 dark:text-slate-400 mb-1">
              <span className="text-emerald-500 font-semibold">{imbalancePct}% Buyers</span>
              <span className="text-xs font-sans font-medium text-slate-600 dark:text-slate-300">
                Spread: ${orderBook.spread} ({orderBook.spreadPercent}%)
              </span>
              <span className="text-rose-500 font-semibold">{100 - imbalancePct}% Sellers</span>
            </div>
            <div className="w-full h-1 bg-rose-500/20 rounded-full overflow-hidden flex">
              <div
                className="h-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${imbalancePct}%` }}
              />
              <div
                className="h-full bg-rose-500 transition-all duration-300"
                style={{ width: `${100 - imbalancePct}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 text-[10px] font-semibold text-slate-500 dark:text-slate-400 pb-1 mb-1 px-1">
            <span>Price (USDT)</span>
            <span className="text-right">Size ({orderBook.symbol})</span>
            <span className="text-right">Total</span>
          </div>

          {/* Asks (Sell Orders) */}
          {depthMode !== 'bids' && (
            <div className="space-y-0.5 flex-1 flex flex-col justify-end overflow-hidden">
              {asksToShow.map(([price, size, total], idx) => {
                const pNum = typeof price === 'number' ? price : parseFloat(String(price || '0'));
                const sNum = typeof size === 'number' ? size : parseFloat(String(size || '0')) || 0;
                const tNum = typeof total === 'number' ? total : parseFloat(String(total || '0')) || 0;
                const depthPercent = Math.min(100, Math.round((tNum / maxTotal) * 100));
                return (
                  <div
                    key={`ask-${idx}`}
                    onClick={() => {
                      if (!isNaN(pNum) && pNum > 0) onPriceClick?.(pNum);
                    }}
                    className="relative grid grid-cols-3 text-xs py-0.5 px-1 font-mono cursor-pointer hover:bg-rose-500/10 dark:hover:bg-rose-500/15 rounded transition group"
                  >
                    <div
                      className="absolute inset-y-0 right-0 bg-rose-500/10 dark:bg-rose-500/15 rounded pointer-events-none transition-all duration-200"
                      style={{ width: `${depthPercent}%` }}
                    />
                    <span className="text-rose-600 dark:text-rose-400 font-semibold relative z-10">
                      {formatOrderPrice(price)}
                    </span>
                    <span className="text-right text-slate-700 dark:text-slate-300 relative z-10">
                      {sNum.toFixed(4)}
                    </span>
                    <span className="text-right text-slate-500 dark:text-slate-400 text-[11px] relative z-10">
                      {tNum.toFixed(4)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {/* Current Spread Price Indicator */}
          <div
            onClick={() => {
              const cp = typeof orderBook.currentPrice === 'number' ? orderBook.currentPrice : parseFloat(String(orderBook.currentPrice || '0'));
              if (!isNaN(cp) && cp > 0) onPriceClick?.(cp);
            }}
            className="py-1.5 my-1 px-2.5 bg-slate-50 dark:bg-slate-950/80 rounded-2xl border border-slate-200 dark:border-slate-800/80 flex items-center justify-between text-xs font-mono cursor-pointer hover:border-emerald-500/40 transition"
          >
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500 dark:text-slate-400 text-[11px]">Mid:</span>
              <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                ${formatOrderPrice(orderBook.currentPrice)}
              </span>
            </div>
            {orderBook.regime && (
              <span className="text-[10px] uppercase font-sans font-semibold px-2 py-0.5 bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-full">
                {orderBook.regime.replace('_', ' ')}
              </span>
            )}
          </div>

          {/* Bids (Buy Orders) */}
          {depthMode !== 'asks' && (
            <div className="space-y-0.5 flex-1 overflow-hidden">
              {bidsToShow.map(([price, size, total], idx) => {
                const pNum = typeof price === 'number' ? price : parseFloat(String(price || '0'));
                const sNum = typeof size === 'number' ? size : parseFloat(String(size || '0')) || 0;
                const tNum = typeof total === 'number' ? total : parseFloat(String(total || '0')) || 0;
                const depthPercent = Math.min(100, Math.round((tNum / maxTotal) * 100));
                return (
                  <div
                    key={`bid-${idx}`}
                    onClick={() => {
                      if (!isNaN(pNum) && pNum > 0) onPriceClick?.(pNum);
                    }}
                    className="relative grid grid-cols-3 text-xs py-0.5 px-1 font-mono cursor-pointer hover:bg-emerald-500/10 dark:hover:bg-emerald-500/15 rounded transition group"
                  >
                    <div
                      className="absolute inset-y-0 right-0 bg-emerald-500/10 dark:bg-emerald-500/15 rounded pointer-events-none transition-all duration-200"
                      style={{ width: `${depthPercent}%` }}
                    />
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold relative z-10">
                      {formatOrderPrice(price)}
                    </span>
                    <span className="text-right text-slate-700 dark:text-slate-300 relative z-10">
                      {sNum.toFixed(4)}
                    </span>
                    <span className="text-right text-slate-500 dark:text-slate-400 text-[11px] relative z-10">
                      {tNum.toFixed(4)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
