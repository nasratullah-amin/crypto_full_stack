interface OrderBookProps {
  orderBook: {
    symbol: string;
    currentPrice: number;
    asks: [number, number, number][];
    bids: [number, number, number][];
  } | null;
  onPriceClick?: (price: number) => void;
}

function formatOrderPrice(price: number): string {
  if (price >= 100) return price.toFixed(2);
  if (price >= 1) return price.toFixed(3);
  return price.toFixed(4);
}

export function OrderBook({ orderBook, onPriceClick }: OrderBookProps) {
  if (!orderBook) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 flex items-center justify-center text-xs text-slate-400 dark:text-slate-500 min-h-[300px] shadow-sm">
        Loading order book depth...
      </div>
    );
  }

  const maxTotal = Math.max(
    ...orderBook.asks.map((a) => a[2]),
    ...orderBook.bids.map((b) => b[2]),
    1
  );

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 flex flex-col h-full shadow-sm transition-colors">
      <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-2">
        <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider">Order Book</h3>
        <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">Depth (0.1)</span>
      </div>

      <div className="grid grid-cols-3 text-[10px] font-semibold text-slate-500 dark:text-slate-400 pb-1 mb-1 px-1">
        <span>Price (USDT)</span>
        <span className="text-right">Size ({orderBook.symbol})</span>
        <span className="text-right">Total</span>
      </div>

      {/* Asks (Sell Orders) */}
      <div className="space-y-0.5 flex-1 flex flex-col justify-end overflow-hidden">
        {orderBook.asks.slice(-6).map(([price, size, total], idx) => {
          const depthPercent = Math.min(100, Math.round((total / maxTotal) * 100));
          return (
            <div
              key={`ask-${idx}`}
              onClick={() => onPriceClick?.(price)}
              className="relative grid grid-cols-3 text-xs py-0.5 px-1 font-mono cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded transition group"
            >
              <div
                className="absolute inset-y-0 right-0 bg-rose-500/10 dark:bg-rose-500/15 rounded pointer-events-none"
                style={{ width: `${depthPercent}%` }}
              />
              <span className="text-rose-600 dark:text-rose-400 font-semibold relative z-10">{formatOrderPrice(price)}</span>
              <span className="text-right text-slate-700 dark:text-slate-300 relative z-10">{size.toFixed(4)}</span>
              <span className="text-right text-slate-500 dark:text-slate-400 text-[11px] relative z-10">{total.toFixed(4)}</span>
            </div>
          );
        })}
      </div>

      {/* Current Spread Price Indicator */}
      <div className="py-2 my-1 px-2 bg-slate-50 dark:bg-slate-950/80 rounded-2xl border border-slate-200 dark:border-slate-800/80 flex items-center justify-between text-xs font-mono">
        <span className="text-slate-500 dark:text-slate-400 text-[11px]">Mid Market:</span>
        <span className="text-sm font-bold text-slate-900 dark:text-slate-100">${formatOrderPrice(orderBook.currentPrice)}</span>
      </div>

      {/* Bids (Buy Orders) */}
      <div className="space-y-0.5 flex-1 overflow-hidden">
        {orderBook.bids.slice(0, 6).map(([price, size, total], idx) => {
          const depthPercent = Math.min(100, Math.round((total / maxTotal) * 100));
          return (
            <div
              key={`bid-${idx}`}
              onClick={() => onPriceClick?.(price)}
              className="relative grid grid-cols-3 text-xs py-0.5 px-1 font-mono cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded transition group"
            >
              <div
                className="absolute inset-y-0 right-0 bg-emerald-500/10 dark:bg-emerald-500/15 rounded pointer-events-none"
                style={{ width: `${depthPercent}%` }}
              />
              <span className="text-emerald-600 dark:text-emerald-400 font-semibold relative z-10">{formatOrderPrice(price)}</span>
              <span className="text-right text-slate-700 dark:text-slate-300 relative z-10">{size.toFixed(4)}</span>
              <span className="text-right text-slate-500 dark:text-slate-400 text-[11px] relative z-10">{total.toFixed(4)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
