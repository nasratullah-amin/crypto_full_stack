import { create } from 'zustand';
import { Asset, PricePoint, CandleBar, NormalizedDepth, MarketTradeTapeItem } from '../types/index.ts';
import { api } from '../api/client.ts';
import { useWalletStore } from './useWalletStore.ts';

interface MarketState {
  assets: Asset[];
  selectedSymbol: string;
  selectedAsset: Asset | null;
  selectedTimeframe: string;
  priceHistory: PricePoint[];
  candles: CandleBar[];
  hasMoreCandles: boolean;
  loadingOlderCandles: boolean;
  orderBook: NormalizedDepth | null;
  recentTrades: MarketTradeTapeItem[];
  marketStatus: 'LIVE' | 'CONNECTING' | 'STALE' | 'OFFLINE';
  isSimulated: boolean;
  providerName: string;
  loading: boolean;
  chartLoading: boolean;
  eventSource: EventSource | null;
  setSelectedSymbol: (symbol: string) => void;
  setTimeframe: (timeframe: string) => void;
  fetchMarkets: () => Promise<void>;
  fetchAssetHistory: (symbol: string, timeframe?: string) => Promise<void>;
  loadOlderCandles: () => Promise<void>;
  fetchOrderBook: (symbol: string) => Promise<void>;
  fetchRecentTrades: (symbol: string) => Promise<void>;
  initRealtimeStream: () => void;
  closeRealtimeStream: () => void;
}

let historyFetchSeq = 0;

export const useMarketStore = create<MarketState>((set, get) => ({
  assets: [],
  selectedSymbol: 'BTC',
  selectedAsset: null,
  selectedTimeframe: '15m',
  priceHistory: [],
  candles: [],
  hasMoreCandles: true,
  loadingOlderCandles: false,
  orderBook: null,
  recentTrades: [],
  marketStatus: 'CONNECTING',
  isSimulated: true,
  providerName: 'Quantitative Market Simulator',
  loading: false,
  chartLoading: false,
  eventSource: null,

  setSelectedSymbol: (symbol: string) => {
    const clean = symbol.toUpperCase().replace('/USDT', '').replace('USDT', '').trim();
    if (!clean) return;

    const existingAsset = get().assets.find((a) => a.symbol === clean);
    const fallbackAsset = existingAsset || (get().selectedAsset?.symbol === clean ? get().selectedAsset : {
      id: clean,
      symbol: clean,
      name: clean,
      currentPrice: '0.00',
      change24h: '0.00',
      simulatedVolume: '0',
      isTradable: true,
    } as Asset);

    set({
      selectedSymbol: clean,
      selectedAsset: fallbackAsset,
      chartLoading: true,
    });
    get().fetchAssetHistory(clean, get().selectedTimeframe);
    get().fetchOrderBook(clean);
    get().fetchRecentTrades(clean);
  },

  setTimeframe: (timeframe: string) => {
    set({ selectedTimeframe: timeframe });
    get().fetchAssetHistory(get().selectedSymbol, timeframe);
  },

  fetchMarkets: async () => {
    try {
      const res = await api.get('/markets');
      const markets: Asset[] = res.data?.data?.markets || [];
      const currentSelected = (get().selectedSymbol || 'BTC').toUpperCase().replace('/USDT', '').replace('USDT', '').trim();
      const foundAsset = markets.find((a) => a.symbol === currentSelected) || get().selectedAsset || markets.find((a) => a.symbol !== 'USDT') || null;
      set({
        assets: markets,
        selectedAsset: foundAsset,
      });
    } catch (err) {
      console.error('Failed to fetch markets', err);
    }
  },

  fetchAssetHistory: async (symbol: string, timeframe?: string) => {
    const seq = ++historyFetchSeq;
    set({ chartLoading: true });
    try {
      const tf = timeframe || get().selectedTimeframe || '24h';
      const clean = symbol.toUpperCase().replace('/USDT', '').replace('USDT', '').trim();
      const res = await api.get(`/markets/${clean}/history?timeframe=${tf}`);
      
      // If a newer request was dispatched, discard stale response
      if (seq !== historyFetchSeq) return;

      const rawData = res.data?.data;
      const history: PricePoint[] = rawData?.history || [];
      const candles: CandleBar[] = rawData?.candles || [];
      const serverStatus = rawData?.status;
      const serverPrice = rawData?.currentPrice;
      const serverChange = rawData?.change24h;
      const serverName = rawData?.name;

      // Ensure candles are strictly deduplicated and sorted by time ascending
      const candleMap = new Map<number, CandleBar>();
      for (const c of candles) {
        if (c.time && c.open > 0 && c.close > 0) {
          candleMap.set(c.time, {
            time: c.time,
            timestamp: c.timestamp || new Date(c.time).toISOString(),
            open: c.open,
            high: Math.max(c.open, c.close, c.high || c.open),
            low: Math.min(c.open, c.close, c.low > 0 ? c.low : Math.min(c.open, c.close)),
            close: c.close,
            volume: c.volume || 0,
          });
        }
      }
      const sortedCandles = Array.from(candleMap.values()).sort((a, b) => a.time - b.time);
      const sortedHistory = sortedCandles.map((c) => ({
        price: c.close,
        timestamp: c.timestamp,
      }));

      // Update selectedAsset and assets array with the fresh data from history endpoint
      let updatedSelected = get().selectedAsset;
      if (clean === get().selectedSymbol) {
        if (updatedSelected) {
          updatedSelected = {
            ...updatedSelected,
            ...(serverPrice ? { currentPrice: serverPrice } : {}),
            ...(serverChange ? { change24h: serverChange } : {}),
            ...(serverName ? { name: serverName } : {}),
          };
        } else {
          updatedSelected = {
            id: clean,
            symbol: clean,
            name: serverName || clean,
            currentPrice: serverPrice || '0.00',
            change24h: serverChange || '0.00',
            simulatedVolume: '0',
            isTradable: true,
          } as Asset;
        }
      }

      const updatedAssets = get().assets.map((a) => {
        if (a.symbol === clean) {
          return {
            ...a,
            ...(serverPrice ? { currentPrice: serverPrice } : {}),
            ...(serverChange ? { change24h: serverChange } : {}),
            ...(serverName ? { name: serverName } : {}),
          };
        }
        return a;
      });

      set({
        priceHistory: sortedHistory.length > 0 ? sortedHistory : history,
        candles: sortedCandles,
        chartLoading: false,
        selectedAsset: updatedSelected,
        assets: updatedAssets.length > 0 ? updatedAssets : get().assets,
        hasMoreCandles: sortedCandles.length > 0,
        ...(serverStatus ? { marketStatus: serverStatus } : {}),
      });
    } catch (err) {
      if (seq === historyFetchSeq) {
        set({ chartLoading: false });
      }
      console.error('Failed to fetch asset history', err);
    }
  },

  loadOlderCandles: async () => {
    const currentCandles = get().candles;
    if (get().loadingOlderCandles || !get().hasMoreCandles || currentCandles.length === 0) {
      return;
    }

    const oldest = currentCandles[0];
    if (!oldest || !oldest.time) return;

    set({ loadingOlderCandles: true });
    try {
      const clean = get().selectedSymbol.toUpperCase().replace('/USDT', '').replace('USDT', '').trim();
      const tf = get().selectedTimeframe || '15m';
      const res = await api.get(`/markets/${clean}/history?timeframe=${tf}&before=${oldest.time}&limit=60`);
      const olderCandles: CandleBar[] = res.data?.data?.candles || [];

      if (olderCandles.length === 0) {
        set({ hasMoreCandles: false, loadingOlderCandles: false });
        return;
      }

      // Merge and deduplicate
      const candleMap = new Map<number, CandleBar>();
      for (const c of olderCandles) {
        if (c.time && c.open > 0 && c.close > 0) {
          candleMap.set(c.time, {
            time: c.time,
            timestamp: c.timestamp || new Date(c.time).toISOString(),
            open: c.open,
            high: Math.max(c.open, c.close, c.high || c.open),
            low: Math.min(c.open, c.close, c.low > 0 ? c.low : Math.min(c.open, c.close)),
            close: c.close,
            volume: c.volume || 0,
          });
        }
      }
      for (const c of currentCandles) {
        candleMap.set(c.time, c);
      }

      const merged = Array.from(candleMap.values()).sort((a, b) => a.time - b.time);
      const mergedHistory = merged.map((c) => ({
        price: c.close,
        timestamp: c.timestamp,
      }));

      set({
        candles: merged,
        priceHistory: mergedHistory,
        loadingOlderCandles: false,
        hasMoreCandles: olderCandles.length >= 20,
      });
    } catch (err) {
      console.error('Failed to load older candles', err);
      set({ loadingOlderCandles: false });
    }
  },

  fetchOrderBook: async (symbol: string) => {
    try {
      const clean = symbol.toUpperCase().replace('/USDT', '').replace('USDT', '').trim();
      const res = await api.get(`/markets/${clean}/orderbook`);
      set({ orderBook: res.data?.data || null });
    } catch (err) {
      console.error('Failed to fetch orderbook', err);
    }
  },

  fetchRecentTrades: async (symbol: string) => {
    try {
      const clean = symbol.toUpperCase().replace('/USDT', '').replace('USDT', '').trim();
      const res = await api.get(`/markets/${clean}/trades?limit=30`);
      const rawTrades = res.data?.data?.trades || [];
      const normalizedTrades: MarketTradeTapeItem[] = rawTrades.map((t: any) => ({
        id: t.id || `${Date.now()}-${Math.random()}`,
        symbol: t.symbol || clean,
        price: typeof t.price === 'number' ? t.price : parseFloat(t.price) || 0,
        amount: typeof t.amount === 'number' ? t.amount : parseFloat(t.quantity ?? t.amount ?? '0') || 0,
        quantity: t.quantity,
        side: t.side === 'BUY' ? 'BUY' : 'SELL',
        totalValue: t.totalValue,
        timestamp: typeof t.timestamp === 'number' ? t.timestamp : new Date(t.timestamp).getTime() || Date.now(),
      }));
      set({ recentTrades: normalizedTrades });
    } catch (err) {
      console.error('Failed to fetch recent trades', err);
    }
  },

  initRealtimeStream: () => {
    if (get().eventSource) return;

    try {
      const es = new EventSource('/api/markets/stream');

      es.addEventListener('snapshot', (e: MessageEvent) => {
        try {
          const data = JSON.parse(e.data);
          if (data.status) set({ marketStatus: data.status });
          if (data.isSimulated !== undefined) set({ isSimulated: data.isSimulated });
          if (data.provider) set({ providerName: data.provider });
          if (Array.isArray(data.tickers)) {
            const currentAssets = get().assets;
            const updatedAssets = currentAssets.map((asset) => {
              const live = data.tickers.find((t: any) => t.symbol === asset.symbol);
              if (live) {
                return {
                  ...asset,
                  currentPrice: live.price,
                  change24h: live.priceChangePercent,
                  simulatedVolume: live.volume,
                };
              }
              return asset;
            });

            const currentSelected = get().selectedSymbol;
            let selected = updatedAssets.find((a) => a.symbol === currentSelected) || get().selectedAsset;
            if (selected) {
              const liveSelected = data.tickers.find((t: any) => t.symbol === currentSelected);
              if (liveSelected) {
                selected = {
                  ...selected,
                  currentPrice: liveSelected.price,
                  change24h: liveSelected.priceChangePercent,
                  simulatedVolume: liveSelected.volume,
                };
              }
            }

            set({ assets: updatedAssets, selectedAsset: selected });
          }
        } catch {}
      });

      es.addEventListener('ticker', (e: MessageEvent) => {
        try {
          const ticker = JSON.parse(e.data);
          const currentAssets = get().assets;
          const updatedAssets = currentAssets.map((a) => {
            if (a.symbol === ticker.symbol) {
              return {
                ...a,
                currentPrice: ticker.price,
                change24h: ticker.priceChangePercent,
                simulatedVolume: ticker.volume,
              };
            }
            return a;
          });

          const currentSelected = get().selectedSymbol;
          let updatedSelected = get().selectedAsset;
          if (updatedSelected && updatedSelected.symbol === ticker.symbol) {
            updatedSelected = {
              ...updatedSelected,
              currentPrice: ticker.price,
              change24h: ticker.priceChangePercent,
              simulatedVolume: ticker.volume,
            };
          } else if (!updatedSelected && currentSelected === ticker.symbol) {
            const found = updatedAssets.find((a) => a.symbol === currentSelected);
            if (found) {
              updatedSelected = found;
            }
          }

          // Real-time active candle update
          let updatedCandles = [...get().candles];
          let updatedHistory = [...get().priceHistory];
          if (ticker.symbol === currentSelected && updatedCandles.length > 0) {
            const lastIdx = updatedCandles.length - 1;
            const lastCandle = { ...updatedCandles[lastIdx] };
            const livePrice = parseFloat(ticker.price);
            if (!isNaN(livePrice) && livePrice > 0) {
              lastCandle.close = livePrice;
              lastCandle.high = Math.max(lastCandle.high, livePrice);
              lastCandle.low = Math.min(lastCandle.low, livePrice);
              updatedCandles[lastIdx] = lastCandle;

              if (updatedHistory.length > 0) {
                updatedHistory[updatedHistory.length - 1] = {
                  price: livePrice,
                  timestamp: lastCandle.timestamp,
                };
              }
            }
          }

          set({
            assets: updatedAssets,
            selectedAsset: updatedSelected,
            candles: updatedCandles,
            priceHistory: updatedHistory,
            marketStatus: 'LIVE',
          });

          // Instantly synchronize live position P&L in wallet store
          try {
            const walletStore = useWalletStore.getState();
            const currentPositions = walletStore.positions;
            if (currentPositions && currentPositions.length > 0) {
              const livePriceNum = parseFloat(ticker.price);
              let hasChange = false;
              const updatedPositions = currentPositions.map((pos) => {
                if (pos.symbol === ticker.symbol && (pos.status === 'OPEN' || pos.status === 'PARTIALLY_CLOSED')) {
                  hasChange = true;
                  const entryPrice = parseFloat(pos.entryPrice);
                  const qty = parseFloat(pos.quantity);
                  const margin = parseFloat(pos.margin);
                  const pnl = pos.side === 'LONG' ? (livePriceNum - entryPrice) * qty : (entryPrice - livePriceNum) * qty;
                  const pnlPct = margin > 0 ? (pnl / margin) * 100 : 0;
                  return {
                    ...pos,
                    currentPrice: ticker.price,
                    unrealizedPnl: pnl.toFixed(2),
                    unrealizedPnlPercent: pnlPct.toFixed(2),
                  };
                }
                return pos;
              });
              if (hasChange) {
                useWalletStore.setState({ positions: updatedPositions });
              }
            }
          } catch {}
        } catch {}
      });

      es.addEventListener('candle', (e: MessageEvent) => {
        try {
          const { symbol, candle } = JSON.parse(e.data);
          const currentSelected = get().selectedSymbol;
          if (symbol === currentSelected && candle) {
            const currentCandles = [...get().candles];
            if (currentCandles.length > 0) {
              const lastIdx = currentCandles.length - 1;
              const last = currentCandles[lastIdx];
              if (last.time === candle.time) {
                currentCandles[lastIdx] = candle;
              } else if (candle.time > last.time) {
                currentCandles.push(candle);
              }
              set({ candles: currentCandles });
            }
          }
        } catch {}
      });

      es.addEventListener('status', (e: MessageEvent) => {
        try {
          const data = JSON.parse(e.data);
          if (data.status) set({ marketStatus: data.status });
          if (data.isSimulated !== undefined) set({ isSimulated: data.isSimulated });
          if (data.provider) set({ providerName: data.provider });
        } catch {}
      });

      es.addEventListener('orderbook', (e: MessageEvent) => {
        try {
          const depth = JSON.parse(e.data);
          const currentSelected = get().selectedSymbol.toUpperCase().replace('/USDT', '').replace('USDT', '').trim();
          if (depth.symbol === currentSelected) {
            set({ orderBook: depth });
          }
        } catch {}
      });

      es.addEventListener('trade', (e: MessageEvent) => {
        try {
          const raw = JSON.parse(e.data);
          const currentSelected = get().selectedSymbol.toUpperCase().replace('/USDT', '').replace('USDT', '').trim();
          if (raw.symbol === currentSelected) {
            const trade: MarketTradeTapeItem = {
              id: raw.id || `${Date.now()}-${Math.random()}`,
              symbol: raw.symbol,
              price: typeof raw.price === 'number' ? raw.price : parseFloat(raw.price) || 0,
              amount: typeof raw.amount === 'number' ? raw.amount : parseFloat(raw.quantity ?? raw.amount ?? '0') || 0,
              quantity: raw.quantity,
              side: raw.side === 'BUY' ? 'BUY' : 'SELL',
              totalValue: raw.totalValue,
              timestamp: typeof raw.timestamp === 'number' ? raw.timestamp : new Date(raw.timestamp).getTime() || Date.now(),
            };
            const currentTrades = [trade, ...get().recentTrades.slice(0, 49)];
            set({ recentTrades: currentTrades });
          }
        } catch {}
      });

      es.addEventListener('positions', (e: MessageEvent) => {
        try {
          const data = JSON.parse(e.data);
          if (Array.isArray(data)) {
            useWalletStore.setState({ positions: data });
          }
        } catch {}
      });

      es.onerror = () => {
        set({ marketStatus: 'CONNECTING' });
      };

      set({ eventSource: es });
    } catch {
      set({ marketStatus: 'CONNECTING' });
    }
  },

  closeRealtimeStream: () => {
    const es = get().eventSource;
    if (es) {
      es.close();
      set({ eventSource: null });
    }
  },
}));
