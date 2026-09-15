import { MarketTradeTapeItem } from '../types/index.ts';

interface TradeTapeProps {
  trades: MarketTradeTapeItem[];
  symbol: string;
  onPriceClick?: (price: number) => void;
}

function formatPrice(price: number): string {
  if (price >= 100) return price.toFixed(2);
  if (price >= 1) return price.toFixed(3);
  return price.toFixed(4);
}

export function TradeTape({ trades, symbol, onPriceClick }: TradeTapeProps) {
  return (
    <div className="flex flex-col h-full">
      <div className="grid grid-cols-3 text-[10px] font-semibold text-slate-500 dark:text-slate-400 pb-2 mb-1 px-1 border-b border-slate-100 dark:border-slate-800">
        <span>Price (USDT)</span>
        <span className="text-right">Size ({symbol})</span>
        <span className="text-right">Time</span>
      </div>

      {trades.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-xs text-slate-400 dark:text-slate-500">
          Awaiting live market matches...
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto space-y-0.5 pr-0.5">
          {trades.map((t) => {
            const isBuy = t.side === 'BUY';
            const timeStr = new Date(t.timestamp).toLocaleTimeString([], {
              hour12: false,
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            });

            return (
              <div
                key={t.id}
                onClick={() => onPriceClick?.(t.price)}
                className="grid grid-cols-3 text-xs py-1 px-1 font-mono cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800/60 rounded transition group"
              >
                <span className={`font-semibold ${isBuy ? 'text-emerald-500 dark:text-emerald-400' : 'text-rose-500 dark:text-rose-400'}`}>
                  {formatPrice(t.price)}
                </span>
                <span className="text-right text-slate-700 dark:text-slate-300">
                  {t.amount.toFixed(4)}
                </span>
                <span className="text-right text-slate-400 dark:text-slate-500 text-[11px]">
                  {timeStr}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
