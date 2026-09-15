import React, { useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useMarketStore } from '../store/useMarketStore.ts';
import { TradingTerminal } from '../components/TradingTerminal.tsx';
import {
  TrendingUp,
  TrendingDown,
  Activity,
  Layers,
  Cpu,
} from 'lucide-react';

export function TradingPage() {
  const { symbol } = useParams<{ symbol?: string }>();
  const navigate = useNavigate();

  const {
    assets,
    selectedSymbol,
    selectedAsset,
    setSelectedSymbol,
    marketStatus,
    providerName,
  } = useMarketStore();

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

  const onSelectPair = (newSymbol: string) => {
    const clean = newSymbol.toUpperCase().replace('/USDT', '').replace('USDT', '').trim();
    setSelectedSymbol(clean);
    navigate(`/trade/${clean}`);
  };

  const currentPrice = selectedAsset?.currentPrice || '0.00';
  const change24h = parseFloat(selectedAsset?.change24h || '0');
  const isPositive = change24h >= 0;

  return (
    <div className="space-y-4">
      {/* Top Professional Market Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 flex flex-wrap items-center justify-between gap-4 shadow-sm transition-colors">
        {/* Left: Active Pair selector dropdown + Live Price */}
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold">Trading Pair:</span>
            <select
              value={selectedSymbol}
              onChange={(e) => onSelectPair(e.target.value)}
              aria-label="Select Trading Pair"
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
              <div className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">Market Price</div>
              <div className="text-base font-black font-mono text-slate-900 dark:text-slate-100 flex items-center gap-1">
                <span>${currentPrice}</span>
              </div>
            </div>

            <div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">24h Change</div>
              <div
                className={`text-xs font-mono font-bold flex items-center gap-0.5 ${
                  isPositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {isPositive ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                <span>{isPositive ? '+' : ''}{selectedAsset?.change24h}%</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Info: Market Engine Status & Stats */}
        <div className="flex items-center gap-4 text-xs font-mono">
          <div className="text-right hidden sm:block">
            <div className="text-[10px] text-slate-500 dark:text-slate-400">24h Volume</div>
            <div className="text-slate-800 dark:text-slate-200 font-bold">
              ${parseFloat(selectedAsset?.simulatedVolume || '0').toLocaleString()}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 px-3 py-1.5 rounded-xl flex items-center gap-1.5 text-[11px] font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              <span>{marketStatus === 'LIVE' ? 'Engine Live' : marketStatus}</span>
            </div>

            <div className="bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 px-3 py-1.5 rounded-xl flex items-center gap-1.5 text-[11px] font-medium hidden md:flex">
              <Cpu className="w-3 h-3 text-emerald-500" />
              <span>{providerName || 'Simulated Engine'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Professional Trading Terminal */}
      <TradingTerminal />
    </div>
  );
}
