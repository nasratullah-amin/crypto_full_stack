import { useNavigate } from 'react-router-dom';
import { useMarketStore } from '../store/useMarketStore.ts';
import { TrendingUp, TrendingDown } from 'lucide-react';

export function MarketTickerBar() {
  const navigate = useNavigate();
  const { assets, selectedSymbol, setSelectedSymbol } = useMarketStore();

  const tradableAssets = assets.filter((a) => a.symbol !== 'USDT');

  const handleSelect = (symbol: string) => {
    const clean = symbol.toUpperCase().replace('/USDT', '').replace('USDT', '').trim();
    setSelectedSymbol(clean);
    navigate(`/trade/${clean}`);
  };

  return (
    <div className="w-full max-w-full min-w-0 bg-slate-950 border-b border-slate-800/80 px-3 sm:px-4 py-2 overflow-x-auto no-scrollbar">
      <div className="max-w-7xl mx-auto flex items-center gap-3 min-w-max">
        <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400 mr-1 flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping"></span>
          LIVE MARKETS:
        </span>
        {tradableAssets.map((asset) => {
          const isPositive = parseFloat(asset.change24h || '0') >= 0;
          const isSelected = selectedSymbol === asset.symbol;

          return (
            <button
              key={asset.symbol}
              onClick={() => handleSelect(asset.symbol)}
              className={`flex items-center gap-2 px-3 py-1 rounded-lg text-xs transition border cursor-pointer ${
                isSelected
                  ? 'bg-slate-800/90 border-emerald-500/40 text-slate-100 shadow-sm'
                  : 'bg-slate-900/50 border-slate-800 hover:border-slate-700 text-slate-300'
              }`}
            >
              <span className="font-bold">{asset.symbol}/USDT</span>
              <span className="font-mono text-slate-200">${asset.currentPrice}</span>
              <span
                className={`flex items-center gap-0.5 text-[10px] font-semibold px-1 py-0.2 rounded ${
                  isPositive
                    ? 'text-emerald-400 bg-emerald-500/10'
                    : 'text-rose-400 bg-rose-500/10'
                }`}
              >
                {isPositive ? (
                  <TrendingUp className="w-2.5 h-2.5" />
                ) : (
                  <TrendingDown className="w-2.5 h-2.5" />
                )}
                {isPositive ? `+${asset.change24h}%` : `${asset.change24h}%`}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
