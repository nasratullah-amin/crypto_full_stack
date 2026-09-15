import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { CandleBar, PricePoint } from '../types/index.ts';
import { useMarketStore } from '../store/useMarketStore.ts';
import { useThemeStore } from '../store/useThemeStore.ts';
import {
  CandlestickChart,
  LineChart as LineIcon,
  Loader2,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Radio,
  ArrowRight,
} from 'lucide-react';

interface PriceChartProps {
  data: PricePoint[];
  symbol: string;
  currentPrice: string;
  change24h: string;
  timeframe?: string;
  onTimeframeChange?: (tf: string) => void;
}

const TIMEFRAMES = [
  { label: '1m', value: '1m', desc: '1 Minute' },
  { label: '3m', value: '3m', desc: '3 Minutes' },
  { label: '5m', value: '5m', desc: '5 Minutes' },
  { label: '15m', value: '15m', desc: '15 Minutes' },
  { label: '30m', value: '30m', desc: '30 Minutes' },
  { label: '1H', value: '1h', desc: '1 Hour' },
  { label: '2H', value: '2h', desc: '2 Hours' },
  { label: '4H', value: '4h', desc: '4 Hours' },
  { label: '1D', value: '1d', desc: '1 Day' },
  { label: '1W', value: '1w', desc: '1 Week' },
];

function fmtPriceRaw(p: number | string | undefined | null): string {
  const num = typeof p === 'number' ? p : parseFloat(String(p || '0'));
  if (isNaN(num)) return '0.00';
  if (num >= 100) return num.toFixed(2);
  if (num >= 1) return num.toFixed(3);
  return num.toFixed(4);
}

export function PriceChart({
  data,
  symbol,
  currentPrice,
  change24h,
  timeframe: propTimeframe,
  onTimeframeChange,
}: PriceChartProps) {
  const {
    selectedTimeframe,
    setTimeframe,
    candles,
    marketStatus,
    isSimulated,
    providerName,
    chartLoading,
    loadOlderCandles,
    loadingOlderCandles,
    hasMoreCandles,
  } = useMarketStore();
  const { isDark } = useThemeStore();
  const [chartType, setChartType] = useState<'candles' | 'line'>('candles');
  const [hoveredCandle, setHoveredCandle] = useState<CandleBar | null>(null);

  // Dynamic default visible count based on screen width
  const getResponsiveDefaultCandles = useCallback(() => {
    if (typeof window === 'undefined') return 55;
    const w = window.innerWidth;
    if (w < 480) return 32;
    if (w < 768) return 46;
    return 60;
  }, []);

  // Viewport navigation state
  const [visibleCount, setVisibleCount] = useState<number>(getResponsiveDefaultCandles);
  const [offsetFromRight, setOffsetFromRight] = useState<number>(0);

  // Sync visibleCount when screen size changes drastically if user hasn't zoomed
  useEffect(() => {
    const handleResize = () => {
      const target = getResponsiveDefaultCandles();
      setVisibleCount((prev) => {
        // If within standard bounds, keep close to target
        if (prev < 20) return 20;
        if (prev > 140) return 140;
        return prev;
      });
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [getResponsiveDefaultCandles]);

  const activeTimeframe = (propTimeframe || selectedTimeframe || '15m').toLowerCase();

  const handleSelectTimeframe = (tf: string) => {
    setOffsetFromRight(0);
    if (onTimeframeChange) {
      onTimeframeChange(tf);
    } else {
      setTimeframe(tf);
    }
  };

  const isPositive = parseFloat(change24h || '0') >= 0;

  // 1. Process and sanitize all candles strictly
  const validatedCandles: CandleBar[] = useMemo(() => {
    let sourceCandles = candles;

    // Fallback if candle array is empty but raw data points exist
    if ((!sourceCandles || sourceCandles.length === 0) && data && data.length > 0) {
      const bucketSize = Math.max(1, Math.floor(data.length / 30));
      const generated: CandleBar[] = [];
      for (let i = 0; i < data.length; i += bucketSize) {
        const slice = data.slice(i, i + bucketSize);
        if (slice.length === 0) continue;
        const prices = slice.map((p) => p.price);
        const open = prices[0];
        const close = prices[prices.length - 1];
        const high = Math.max(...prices);
        const low = Math.min(...prices);
        const t = new Date(slice[0].timestamp).getTime();
        generated.push({
          time: t,
          timestamp: slice[0].timestamp,
          open,
          high,
          low,
          close,
          volume: parseFloat((prices[0] * 0.5).toFixed(2)),
        });
      }
      sourceCandles = generated;
    }

    if (!sourceCandles || sourceCandles.length === 0) return [];

    // Deduplicate by timestamp and sort strictly ascending
    const candleMap = new Map<number, CandleBar>();
    for (const c of sourceCandles) {
      if (c.time > 0 && c.open > 0 && c.close > 0) {
        const open = c.open;
        const close = c.close;
        const high = Math.max(open, close, c.high || open);
        const low = Math.min(open, close, c.low > 0 ? c.low : Math.min(open, close));
        candleMap.set(c.time, {
          time: c.time,
          timestamp: c.timestamp || new Date(c.time).toISOString(),
          open,
          high,
          low,
          close,
          volume: c.volume || 0,
        });
      }
    }

    return Array.from(candleMap.values()).sort((a, b) => a.time - b.time);
  }, [candles, data]);

  // Windowed visible slice of candles
  const totalCandles = validatedCandles.length;
  const windowedCandles: CandleBar[] = useMemo(() => {
    if (totalCandles === 0) return [];
    const endIndex = Math.max(0, totalCandles - offsetFromRight);
    const startIndex = Math.max(0, endIndex - visibleCount);
    return validatedCandles.slice(startIndex, endIndex);
  }, [validatedCandles, totalCandles, offsetFromRight, visibleCount]);

  // Trigger historical loading when scrolling close to the earliest loaded candle
  useEffect(() => {
    if (offsetFromRight + visibleCount >= totalCandles - 10 && hasMoreCandles && !loadingOlderCandles) {
      loadOlderCandles();
    }
  }, [offsetFromRight, visibleCount, totalCandles, hasMoreCandles, loadingOlderCandles, loadOlderCandles]);

  // Zoom handlers
  const handleZoomIn = () => {
    setVisibleCount((prev) => Math.max(20, Math.round(prev * 0.8)));
  };

  const handleZoomOut = () => {
    setVisibleCount((prev) => Math.min(140, Math.round(prev * 1.25)));
  };

  const handleResetView = () => {
    setOffsetFromRight(0);
    setVisibleCount(55);
  };

  // Display candle for OHLC bar: either hovered candle or latest visible candle
  const displayCandle =
    hoveredCandle || (windowedCandles.length > 0 ? windowedCandles[windowedCandles.length - 1] : null);

  const candleChange = displayCandle
    ? (((displayCandle.close - displayCandle.open) / (displayCandle.open || 1)) * 100).toFixed(2)
    : '0.00';
  const isCandleUp = displayCandle ? displayCandle.close >= displayCandle.open : true;

  return (
    <div
      id="tradingview-terminal-chart"
      className="w-full max-w-full min-w-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-3 sm:p-4 md:p-5 flex flex-col h-full shadow-sm transition-colors relative"
    >
      {/* Header controls & stats */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-black text-slate-900 dark:text-slate-100 tracking-tight">{symbol}/USDT</h2>
            <span className="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-mono font-semibold">
              Spot Market
            </span>
            {isSimulated ? (
              <span className="text-[10px] px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-mono font-medium border border-indigo-500/20">
                Quantitative Market Engine
              </span>
            ) : (
              <span className="text-[10px] px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-mono font-medium border border-emerald-500/20">
                Live External Stream
              </span>
            )}
            <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[10px] font-mono font-semibold">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  marketStatus === 'LIVE'
                    ? 'bg-emerald-500 animate-pulse'
                    : marketStatus === 'STALE'
                    ? 'bg-amber-500 animate-pulse'
                    : marketStatus === 'CONNECTING'
                    ? 'bg-blue-500 animate-pulse'
                    : 'bg-rose-500'
                }`}
              />
              <span
                className={
                  marketStatus === 'LIVE'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : marketStatus === 'STALE'
                    ? 'text-amber-600 dark:text-amber-400'
                    : marketStatus === 'CONNECTING'
                    ? 'text-blue-600 dark:text-blue-400'
                    : 'text-rose-600 dark:text-rose-400'
                }
              >
                {marketStatus}
              </span>
            </div>
          </div>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl font-black font-mono text-slate-900 dark:text-slate-100">${currentPrice}</span>
            <span
              className={`text-xs font-bold px-2 py-0.5 rounded-lg font-mono ${
                isPositive
                  ? 'text-emerald-700 dark:text-emerald-400 bg-emerald-500/10'
                  : 'text-rose-700 dark:text-rose-400 bg-rose-500/10'
              }`}
            >
              {isPositive ? `+${change24h}%` : `${change24h}%`} (24h)
            </span>
          </div>
        </div>

        {/* Chart View Toggle, Zoom Controls & Timeframe Selector */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Zoom controls */}
          <div className="flex items-center bg-slate-100 dark:bg-slate-950 p-1 rounded-xl border border-slate-200 dark:border-slate-800 text-xs">
            <button
              id="chart-zoom-in-btn"
              type="button"
              onClick={handleZoomIn}
              className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-white dark:hover:bg-slate-800 transition cursor-pointer"
              title="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              id="chart-zoom-out-btn"
              type="button"
              onClick={handleZoomOut}
              className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-white dark:hover:bg-slate-800 transition cursor-pointer"
              title="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              id="chart-reset-view-btn"
              type="button"
              onClick={handleResetView}
              className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-white dark:hover:bg-slate-800 transition cursor-pointer"
              title="Reset View"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Line vs Candlestick toggle */}
          <div className="flex items-center bg-slate-100 dark:bg-slate-950 p-1 rounded-xl border border-slate-200 dark:border-slate-800 text-xs">
            <button
              id="chart-mode-candles-btn"
              type="button"
              onClick={() => setChartType('candles')}
              className={`p-1.5 rounded-lg flex items-center gap-1 font-semibold transition cursor-pointer ${
                chartType === 'candles'
                  ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
              title="Candlestick Chart"
            >
              <CandlestickChart className="w-3.5 h-3.5" />
              <span className="text-[11px] hidden sm:inline">Candles</span>
            </button>
            <button
              id="chart-mode-line-btn"
              type="button"
              onClick={() => setChartType('line')}
              className={`p-1.5 rounded-lg flex items-center gap-1 font-semibold transition cursor-pointer ${
                chartType === 'line'
                  ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
              title="Line Chart"
            >
              <LineIcon className="w-3.5 h-3.5" />
              <span className="text-[11px] hidden sm:inline">Line</span>
            </button>
          </div>

          {/* Multi-timeframe selector */}
          <div className="flex items-center gap-0.5 bg-slate-100 dark:bg-slate-950 p-1 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-mono overflow-x-auto max-w-full">
            {TIMEFRAMES.map((tf) => {
              const isActive = activeTimeframe === tf.value;
              return (
                <button
                  key={tf.value}
                  id={`chart-tf-${tf.value}-btn`}
                  type="button"
                  onClick={() => handleSelectTimeframe(tf.value)}
                  aria-pressed={isActive}
                  className={`px-2 py-1 rounded-lg font-bold text-[11px] transition-all duration-150 cursor-pointer shrink-0 ${
                    isActive
                      ? 'bg-emerald-500 text-slate-950 shadow-sm'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                  title={`${tf.label} (${tf.desc})`}
                >
                  {tf.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Real-time OHLCV Bar */}
      {displayCandle && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono mb-2 px-3 py-1.5 bg-slate-50 dark:bg-slate-950/80 rounded-xl border border-slate-200/80 dark:border-slate-800/80 select-none">
          <span className="text-slate-500 dark:text-slate-400 font-medium">
            {new Date(displayCandle.timestamp).toLocaleDateString([], { month: 'short', day: 'numeric' })}{' '}
            {new Date(displayCandle.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
          <div className="flex items-center gap-1">
            <span className="text-slate-400 dark:text-slate-500">O:</span>
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              ${fmtPriceRaw(displayCandle.open)}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <span className="text-slate-400 dark:text-slate-500">H:</span>
            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
              ${fmtPriceRaw(displayCandle.high)}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <span className="text-slate-400 dark:text-slate-500">L:</span>
            <span className="font-semibold text-rose-600 dark:text-rose-400">
              ${fmtPriceRaw(displayCandle.low)}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <span className="text-slate-400 dark:text-slate-500">C:</span>
            <span
              className={`font-semibold ${
                isCandleUp ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              ${fmtPriceRaw(displayCandle.close)}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <span className="text-slate-400 dark:text-slate-500">Chg:</span>
            <span
              className={`font-semibold ${
                isCandleUp ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {parseFloat(candleChange) >= 0 ? `+${candleChange}%` : `${candleChange}%`}
            </span>
          </div>
          {displayCandle.volume > 0 && (
            <div className="hidden sm:flex items-center gap-1 ml-auto">
              <span className="text-slate-400 dark:text-slate-500">Vol:</span>
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                {displayCandle.volume.toLocaleString(undefined, { maximumFractionDigits: 2 })}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Chart Canvas Area with Drag Panning & Floating Actions */}
      <div className="flex-1 w-full max-w-full min-w-0 min-h-[260px] sm:min-h-[340px] md:min-h-[400px] lg:min-h-[460px] h-[280px] sm:h-[360px] md:h-[420px] lg:h-[480px] relative overflow-hidden">
        {/* Loading overlay for initial or timeframe fetch */}
        {chartLoading && (
          <div className="absolute inset-0 bg-white/70 dark:bg-slate-900/70 backdrop-blur-[1px] z-20 flex items-center justify-center">
            <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-md text-xs font-semibold text-slate-700 dark:text-slate-200">
              <Loader2 className="w-4 h-4 animate-spin text-emerald-500" />
              <span>
                Loading {isSimulated ? 'Market Engine' : 'Live Stream'} {activeTimeframe.toUpperCase()} data...
              </span>
            </div>
          </div>
        )}

        {/* Loading indicator when fetching older candles during scroll */}
        {loadingOlderCandles && (
          <div className="absolute top-3 left-3 z-10 flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900/80 text-white text-[11px] font-mono shadow-md backdrop-blur-sm">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-400" />
            <span>Loading historical bars...</span>
          </div>
        )}

        {/* Floating "GO TO LIVE" button if scrolled back in time */}
        {offsetFromRight > 0 && (
          <button
            id="go-to-live-btn"
            type="button"
            onClick={handleResetView}
            className="absolute bottom-4 right-16 sm:right-20 z-10 flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] sm:text-xs font-bold font-mono shadow-lg transition-all transform hover:scale-105 cursor-pointer border border-emerald-300/40"
          >
            <Radio className="w-3.5 h-3.5 animate-pulse text-slate-950" />
            <span>LIVE ({offsetFromRight})</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}

        {windowedCandles.length > 0 ? (
          <ExchangeChartCanvas
            candles={windowedCandles}
            chartType={chartType}
            timeframe={activeTimeframe}
            isDark={isDark}
            livePrice={parseFloat(currentPrice) || windowedCandles[windowedCandles.length - 1].close}
            onHoverCandle={setHoveredCandle}
            onPan={(deltaBars) => {
              setOffsetFromRight((prev) => {
                const maxOffset = Math.max(0, totalCandles - visibleCount);
                return Math.max(0, Math.min(maxOffset, prev + deltaBars));
              });
            }}
            onZoom={(factor) => {
              setVisibleCount((prev) => Math.max(20, Math.min(140, Math.round(prev * factor))));
            }}
          />
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-xs text-slate-400 dark:text-slate-500 gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-emerald-500" />
            <span>Synchronizing market candles...</span>
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Precision SVG Exchange Chart Canvas with Drag Panning, Zoom & High/Low Markers
// ---------------------------------------------------------------------------

interface ExchangeChartCanvasProps {
  candles: CandleBar[];
  chartType: 'candles' | 'line';
  timeframe: string;
  isDark: boolean;
  livePrice: number;
  onHoverCandle: (candle: CandleBar | null) => void;
  onPan: (deltaBars: number) => void;
  onZoom: (factor: number) => void;
}

function ExchangeChartCanvas({
  candles,
  chartType,
  timeframe,
  isDark,
  livePrice,
  onHoverCandle,
  onPan,
  onZoom,
}: ExchangeChartCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState(() => ({
    width: typeof window !== 'undefined' ? Math.min(window.innerWidth - 32, 600) : 320,
    height: 300,
  }));
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number } | null>(null);

  // Drag panning state
  const isDraggingRef = useRef(false);
  const dragStartXRef = useRef(0);
  const dragAccumulatorRef = useRef(0);

  // ResizeObserver for exact pixel container dimensions
  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 0 && entry.contentRect.height > 0) {
          setDimensions({
            width: Math.floor(entry.contentRect.width),
            height: Math.floor(entry.contentRect.height),
          });
        }
      }
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  const { width, height } = dimensions;

  // Responsive Chart Layout Margins
  const rightAxisWidth = width < 480 ? 62 : width < 768 ? 72 : 80;
  const bottomAxisHeight = width < 480 ? 20 : 24;
  const plotWidth = Math.max(50, width - rightAxisWidth);
  const plotHeight = Math.max(50, height - bottomAxisHeight);

  // Price Scale Calculation for visible window (with 7% top/bottom headroom)
  const { yMin, yMax, yRange, highestCandle, lowestCandle } = useMemo(() => {
    if (candles.length === 0) {
      return { yMin: 0, yMax: 100, yRange: 100, highestCandle: null, lowestCandle: null };
    }
    let min = candles[0].low;
    let max = candles[0].high;
    let highC = candles[0];
    let lowC = candles[0];

    for (const c of candles) {
      if (c.high > max) {
        max = c.high;
        highC = c;
      }
      if (c.low < min) {
        min = c.low;
        lowC = c;
      }
    }

    const diff = max - min;
    const pad = diff > 0 ? diff * 0.08 : min * 0.02 || 1;
    const calculatedMin = Math.max(0, min - pad);
    const calculatedMax = max + pad;

    return {
      yMin: calculatedMin,
      yMax: calculatedMax,
      yRange: calculatedMax - calculatedMin || 1,
      highestCandle: highC,
      lowestCandle: lowC,
    };
  }, [candles]);

  const scaleY = useCallback(
    (val: number) => {
      const norm = (val - yMin) / yRange;
      return plotHeight - norm * plotHeight;
    },
    [yMin, yRange, plotHeight]
  );

  const invertScaleY = useCallback(
    (y: number) => {
      const norm = (plotHeight - y) / plotHeight;
      return yMin + norm * yRange;
    },
    [yMin, yRange, plotHeight]
  );

  // Max Volume for bottom volume histogram
  const maxVolume = useMemo(() => {
    const vols = candles.map((c) => c.volume || 0);
    return Math.max(...vols, 1);
  }, [candles]);

  // Candle slot width and body geometry
  const candleCount = candles.length;
  const slotWidth = plotWidth / Math.max(1, candleCount);
  const candleGap = Math.max(1, Math.min(3, slotWidth * 0.25));
  const candleBodyWidth = Math.max(1.5, Math.min(22, slotWidth - candleGap));

  // Mouse wheel listener for zooming and horizontal scrolling
  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      // Zoom in or out
      const factor = e.deltaY > 0 ? 1.12 : 0.88;
      onZoom(factor);
    } else {
      // Horizontal pan
      const deltaBars = Math.round(e.deltaX / Math.max(5, slotWidth));
      if (deltaBars !== 0) {
        onPan(-deltaBars);
      }
    }
  };

  // Mouse drag handlers for smooth horizontal panning
  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return; // Only primary button
    isDraggingRef.current = true;
    dragStartXRef.current = e.clientX;
    dragAccumulatorRef.current = 0;
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    if (isDraggingRef.current) {
      const deltaX = e.clientX - dragStartXRef.current;
      dragStartXRef.current = e.clientX;
      dragAccumulatorRef.current += deltaX;

      const barsToMove = Math.trunc(dragAccumulatorRef.current / slotWidth);
      if (barsToMove !== 0) {
        onPan(barsToMove);
        dragAccumulatorRef.current -= barsToMove * slotWidth;
      }
    }

    if (mouseX >= 0 && mouseX <= plotWidth && mouseY >= 0 && mouseY <= plotHeight) {
      setCursorPos({ x: mouseX, y: mouseY });
      const candleIndex = Math.max(0, Math.min(candleCount - 1, Math.floor(mouseX / slotWidth)));
      onHoverCandle(candles[candleIndex]);
    } else {
      setCursorPos(null);
      onHoverCandle(null);
    }
  };

  const handleMouseUp = () => {
    isDraggingRef.current = false;
  };

  const handleMouseLeave = () => {
    isDraggingRef.current = false;
    setCursorPos(null);
    onHoverCandle(null);
  };

  // Touch handlers for mobile pan & crosshair exploration
  const touchStartRef = useRef<number>(0);
  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 1) {
      const touch = e.touches[0];
      touchStartRef.current = touch.clientX;
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        const tx = touch.clientX - rect.left;
        const ty = touch.clientY - rect.top;
        if (tx >= 0 && tx <= plotWidth && ty >= 0 && ty <= plotHeight) {
          setCursorPos({ x: tx, y: ty });
          const candleIndex = Math.max(0, Math.min(candleCount - 1, Math.floor(tx / slotWidth)));
          onHoverCandle(candles[candleIndex]);
        }
      }
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 1) {
      const touch = e.touches[0];
      const currentX = touch.clientX;
      const deltaX = currentX - touchStartRef.current;
      if (Math.abs(deltaX) > slotWidth) {
        const bars = Math.trunc(deltaX / slotWidth);
        onPan(bars);
        touchStartRef.current = currentX;
      }
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        const tx = touch.clientX - rect.left;
        const ty = touch.clientY - rect.top;
        if (tx >= 0 && tx <= plotWidth && ty >= 0 && ty <= plotHeight) {
          setCursorPos({ x: tx, y: ty });
          const candleIndex = Math.max(0, Math.min(candleCount - 1, Math.floor(tx / slotWidth)));
          onHoverCandle(candles[candleIndex]);
        }
      }
    }
  };

  const handleTouchEnd = () => {
    setCursorPos(null);
    onHoverCandle(null);
  };

  // 5 Horizontal Grid Lines & Price Labels
  const gridLines = useMemo(() => {
    const levels = [0.15, 0.35, 0.55, 0.75, 0.95];
    return levels.map((ratio) => {
      const price = yMin + ratio * yRange;
      const y = scaleY(price);
      return { price, y };
    });
  }, [yMin, yRange, scaleY]);

  // Format price helper - adaptively formatted for right axis width
  const formatPrice = (p: number | string | undefined | null) => {
    const num = typeof p === 'number' ? p : parseFloat(String(p || '0'));
    if (isNaN(num)) return '$0.00';
    if (width < 480) {
      if (num >= 1000) return `$${Math.round(num).toLocaleString()}`;
      if (num >= 100) return `$${num.toFixed(1)}`;
      if (num >= 1) return `$${num.toFixed(2)}`;
      return `$${num.toFixed(4)}`;
    }
    if (num >= 1000) {
      return `$${num.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    }
    if (num >= 1) {
      return `$${num.toFixed(2)}`;
    }
    return `$${num.toFixed(4)}`;
  };

  // Format Time Ticks along X-Axis with dynamic density based on plotWidth
  const timeTicks = useMemo(() => {
    if (candleCount === 0) return [];
    const minSpacing = width < 480 ? 70 : 95;
    const maxTicks = width < 480 ? 3 : width < 768 ? 5 : 7;
    const desiredTickCount = Math.max(2, Math.min(maxTicks, Math.floor(plotWidth / minSpacing)));
    const step = Math.max(1, Math.floor(candleCount / desiredTickCount));

    const ticks: { x: number; label: string }[] = [];
    for (let i = 0; i < candleCount; i += step) {
      const c = candles[i];
      const cx = i * slotWidth + slotWidth / 2;
      const d = new Date(c.timestamp);

      let label = '';
      if (['1m', '3m', '5m', '15m', '30m', '1h'].includes(timeframe)) {
        label = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      } else if (['2h', '4h', '6h', '12h', '1d'].includes(timeframe)) {
        label = width < 480
          ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          : `${d.toLocaleDateString([], { month: 'short', day: 'numeric' })} ${d.toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            })}`;
      } else {
        label = d.toLocaleDateString([], { month: 'short', day: 'numeric' });
      }

      ticks.push({ x: cx, label });
    }
    return ticks;
  }, [candles, candleCount, slotWidth, timeframe, plotWidth, width]);

  // SVG Polyline / Area path generator for Line Mode
  const { linePath, areaPath } = useMemo(() => {
    if (chartType !== 'line' || candleCount === 0) return { linePath: '', areaPath: '' };

    const points = candles.map((c, idx) => {
      const x = idx * slotWidth + slotWidth / 2;
      const y = scaleY(c.close);
      return `${x},${y}`;
    });

    const lPath = `M ${points.join(' L ')}`;
    const firstX = slotWidth / 2;
    const lastX = (candleCount - 1) * slotWidth + slotWidth / 2;
    const aPath = `${lPath} L ${lastX},${plotHeight} L ${firstX},${plotHeight} Z`;

    return { linePath: lPath, areaPath: aPath };
  }, [chartType, candles, candleCount, slotWidth, plotHeight, scaleY]);

  const livePriceY = scaleY(livePrice);
  const hoveredCandleIndex = cursorPos
    ? Math.max(0, Math.min(candleCount - 1, Math.floor(cursorPos.x / slotWidth)))
    : null;
  const hoveredCandleX = hoveredCandleIndex !== null ? hoveredCandleIndex * slotWidth + slotWidth / 2 : null;
  const cursorPrice = cursorPos ? invertScaleY(cursorPos.y) : null;

  // High/Low marker positions
  const highIndex = highestCandle ? candles.indexOf(highestCandle) : -1;
  const lowIndex = lowestCandle ? candles.indexOf(lowestCandle) : -1;

  return (
    <div
      ref={containerRef}
      id="exchange-chart-svg-container"
      className="w-full h-full max-w-full min-w-0 overflow-hidden relative cursor-crosshair select-none touch-none"
      onWheel={handleWheel}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseLeave}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
    >
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="overflow-hidden block w-full h-full max-w-full">
        <defs>
          {/* Gradient for Line Mode */}
          <linearGradient id="chart-area-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10b981" stopOpacity={isDark ? 0.35 : 0.25} />
            <stop offset="100%" stopColor="#10b981" stopOpacity={0.0} />
          </linearGradient>
        </defs>

        {/* Horizontal Grid Lines */}
        {gridLines.map((gl, i) => (
          <g key={i}>
            <line
              x1={0}
              y1={gl.y}
              x2={plotWidth}
              y2={gl.y}
              stroke={isDark ? '#334155' : '#e2e8f0'}
              strokeDasharray="3 3"
              strokeOpacity={isDark ? 0.45 : 0.75}
            />
            {/* Price labels on right Y-Axis */}
            <text
              x={plotWidth + 8}
              y={gl.y + 3.5}
              fontSize={10}
              fontFamily="monospace"
              fill={isDark ? '#64748b' : '#94a3b8'}
              fontWeight="500"
            >
              {formatPrice(gl.price)}
            </text>
          </g>
        ))}

        {/* Volume Histogram (Subtle bottom bars) */}
        {candles.map((candle, idx) => {
          const cx = idx * slotWidth + slotWidth / 2;
          const isUp = candle.close >= candle.open;
          const vol = candle.volume || 0;
          const volBarHeight = Math.min(plotHeight * 0.2, (vol / maxVolume) * (plotHeight * 0.2));
          const volTop = plotHeight - volBarHeight;

          return (
            <rect
              key={`vol-${idx}`}
              x={cx - candleBodyWidth / 2}
              y={volTop}
              width={candleBodyWidth}
              height={Math.max(1, volBarHeight)}
              fill={isUp ? '#10b981' : '#f43f5e'}
              fillOpacity={isDark ? 0.22 : 0.18}
            />
          );
        })}

        {/* Candlestick Bars or Line Chart */}
        {chartType === 'candles' ? (
          candles.map((candle, idx) => {
            const isUp = candle.close >= candle.open;
            const color = isUp ? '#10b981' : '#f43f5e';
            const cx = Math.round(idx * slotWidth + slotWidth / 2);

            const yOpen = scaleY(candle.open);
            const yClose = scaleY(candle.close);
            const yHigh = scaleY(candle.high);
            const yLow = scaleY(candle.low);

            const bodyTop = Math.min(yOpen, yClose);
            const bodyHeight = Math.max(1.5, Math.abs(yClose - yOpen));
            const bodyLeft = Math.round(cx - candleBodyWidth / 2);
            const isHovered = hoveredCandleIndex === idx;

            return (
              <g key={`candle-${idx}`} opacity={hoveredCandleIndex !== null && !isHovered ? 0.75 : 1}>
                {/* Upper & Lower Wick Line */}
                <line
                  x1={cx}
                  y1={yHigh}
                  x2={cx}
                  y2={yLow}
                  stroke={color}
                  strokeWidth={slotWidth > 8 ? 1.5 : 1}
                />
                {/* Candle Body */}
                <rect
                  x={bodyLeft}
                  y={bodyTop}
                  width={candleBodyWidth}
                  height={bodyHeight}
                  fill={color}
                  stroke={color}
                  strokeWidth={isHovered ? 1.5 : 0.5}
                  rx={0.5}
                />
              </g>
            );
          })
        ) : (
          <g>
            {/* Area gradient under line */}
            <path d={areaPath} fill="url(#chart-area-grad)" />
            {/* Primary line stroke */}
            <path
              d={linePath}
              fill="none"
              stroke="#10b981"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Active Point if hovered */}
            {hoveredCandleIndex !== null && (
              <circle
                cx={hoveredCandleIndex * slotWidth + slotWidth / 2}
                cy={scaleY(candles[hoveredCandleIndex].close)}
                r={4}
                fill="#10b981"
                stroke={isDark ? '#0f172a' : '#ffffff'}
                strokeWidth={2}
              />
            )}
          </g>
        )}

        {/* Highest and Lowest Price Indicators on Visible Window (clamped within plot bounds) */}
        {highIndex !== -1 && highestCandle && (() => {
          const rawCx = highIndex * slotWidth + slotWidth / 2;
          const isLeft = highIndex < candleCount / 2;
          const labelX = isLeft
            ? Math.min(plotWidth - 48, rawCx + 18)
            : Math.max(48, rawCx - 18);
          const endX = isLeft ? labelX - 2 : labelX + 2;
          return (
            <g key="high-marker">
              <line
                x1={rawCx}
                y1={scaleY(highestCandle.high)}
                x2={endX}
                y2={Math.max(12, scaleY(highestCandle.high) - 8)}
                stroke={isDark ? '#94a3b8' : '#64748b'}
                strokeWidth={1}
              />
              <text
                x={labelX}
                y={Math.max(12, scaleY(highestCandle.high) - 8)}
                textAnchor={isLeft ? 'start' : 'end'}
                fontSize={9}
                fontFamily="monospace"
                fontWeight="bold"
                fill={isDark ? '#cbd5e1' : '#475569'}
              >
                H: {fmtPriceRaw(highestCandle.high)}
              </text>
            </g>
          );
        })()}

        {lowIndex !== -1 && lowestCandle && (() => {
          const rawCx = lowIndex * slotWidth + slotWidth / 2;
          const isLeft = lowIndex < candleCount / 2;
          const labelX = isLeft
            ? Math.min(plotWidth - 48, rawCx + 18)
            : Math.max(48, rawCx - 18);
          const endX = isLeft ? labelX - 2 : labelX + 2;
          return (
            <g key="low-marker">
              <line
                x1={rawCx}
                y1={scaleY(lowestCandle.low)}
                x2={endX}
                y2={Math.min(plotHeight - 6, scaleY(lowestCandle.low) + 10)}
                stroke={isDark ? '#94a3b8' : '#64748b'}
                strokeWidth={1}
              />
              <text
                x={labelX}
                y={Math.min(plotHeight - 6, scaleY(lowestCandle.low) + 14)}
                textAnchor={isLeft ? 'start' : 'end'}
                fontSize={9}
                fontFamily="monospace"
                fontWeight="bold"
                fill={isDark ? '#cbd5e1' : '#475569'}
              >
                L: {fmtPriceRaw(lowestCandle.low)}
              </text>
            </g>
          );
        })()}

        {/* Live Current Price Horizontal Reference Line */}
        {livePriceY >= 0 && livePriceY <= plotHeight && (
          <g>
            <line
              x1={0}
              y1={livePriceY}
              x2={plotWidth}
              y2={livePriceY}
              stroke="#10b981"
              strokeDasharray="2 2"
              strokeWidth={1.2}
              strokeOpacity={0.8}
            />
            {/* Price Marker Pill on Right Axis */}
            <rect
              x={plotWidth + 4}
              y={livePriceY - 9}
              width={rightAxisWidth - 6}
              height={18}
              rx={4}
              fill="#10b981"
            />
            <text
              x={plotWidth + 8}
              y={livePriceY + 3.5}
              fontSize={10}
              fontFamily="monospace"
              fontWeight="bold"
              fill="#022c22"
            >
              {formatPrice(livePrice)}
            </text>
          </g>
        )}

        {/* Interactive Crosshair & Cursor Marker */}
        {cursorPos && hoveredCandleX !== null && cursorPrice !== null && (
          <g>
            {/* Vertical crosshair line */}
            <line
              x1={hoveredCandleX}
              y1={0}
              x2={hoveredCandleX}
              y2={plotHeight}
              stroke={isDark ? '#94a3b8' : '#64748b'}
              strokeDasharray="3 3"
              strokeWidth={1}
              strokeOpacity={0.8}
            />
            {/* Horizontal crosshair line */}
            <line
              x1={0}
              y1={cursorPos.y}
              x2={plotWidth}
              y2={cursorPos.y}
              stroke={isDark ? '#94a3b8' : '#64748b'}
              strokeDasharray="3 3"
              strokeWidth={1}
              strokeOpacity={0.8}
            />
            {/* Cursor Price Badge on Right Y-Axis */}
            <rect
              x={plotWidth + 4}
              y={cursorPos.y - 9}
              width={rightAxisWidth - 6}
              height={18}
              rx={4}
              fill={isDark ? '#334155' : '#1e293b'}
            />
            <text
              x={plotWidth + 8}
              y={cursorPos.y + 3.5}
              fontSize={10}
              fontFamily="monospace"
              fontWeight="bold"
              fill="#f8fafc"
            >
              {formatPrice(cursorPrice)}
            </text>
          </g>
        )}

        {/* X-Axis Ticks & Bottom Time Labels */}
        {timeTicks.map((tick, i) => (
          <g key={`time-${i}`}>
            <line
              x1={tick.x}
              y1={plotHeight}
              x2={tick.x}
              y2={plotHeight + 4}
              stroke={isDark ? '#475569' : '#cbd5e1'}
              strokeWidth={1}
            />
            <text
              x={tick.x}
              y={plotHeight + 16}
              textAnchor="middle"
              fontSize={9.5}
              fontFamily="monospace"
              fill={isDark ? '#64748b' : '#94a3b8'}
              fontWeight="500"
            >
              {tick.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}
