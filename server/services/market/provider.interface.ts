export interface NormalizedTicker {
  symbol: string; // e.g. "BTC"
  pair: string; // e.g. "BTC/USDT"
  binanceSymbol: string; // e.g. "BTCUSDT"
  price: string;
  priceChange: string;
  priceChangePercent: string;
  highPrice: string;
  lowPrice: string;
  volume: string;
  timestamp: number;
}

export interface NormalizedKline {
  time: number;
  timestamp: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface NormalizedDepth {
  symbol: string;
  currentPrice: number;
  asks: [number, number, number][]; // [price, amount, cumulative]
  bids: [number, number, number][]; // [price, amount, cumulative]
}

export interface MarketDataProvider {
  readonly name: string;
  readonly isLiveExternal: boolean;
  initialize(): Promise<void>;
  stop(): void;
  fetch24hrTickers(): Promise<NormalizedTicker[]>;
  fetchKlines(symbol: string, timeframe: string, limit?: number, beforeTime?: number): Promise<NormalizedKline[]>;
  fetchOrderBook(symbol: string, currentPrice: number): Promise<NormalizedDepth>;
  onTicker(cb: (ticker: NormalizedTicker) => void): void;
  onStatus(cb: (status: 'LIVE' | 'CONNECTING' | 'STALE' | 'OFFLINE') => void): void;
  getStatus(): 'LIVE' | 'CONNECTING' | 'STALE' | 'OFFLINE';
}
