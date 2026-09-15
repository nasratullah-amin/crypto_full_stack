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
  bestBid?: number;
  bestAsk?: number;
  spread?: number;
  spreadPercent?: number;
  midPrice?: number;
  orderImbalance?: number; // -1.0 to 1.0
  regime?: string;
  asks: [number, number, number][]; // [price, amount, cumulative]
  bids: [number, number, number][]; // [price, amount, cumulative]
}

export interface MarketTradeTapeItem {
  id: string;
  symbol: string;
  price: string;
  quantity: string;
  side: 'BUY' | 'SELL';
  totalValue: string;
  timestamp: number;
}

export interface MarketDataProvider {
  readonly name: string;
  readonly isLiveExternal: boolean;
  initialize(): Promise<void>;
  stop(): void;
  fetch24hrTickers(): Promise<NormalizedTicker[]>;
  fetchKlines(symbol: string, timeframe: string, limit?: number, beforeTime?: number): Promise<NormalizedKline[]>;
  fetchOrderBook(symbol: string, currentPrice: number): Promise<NormalizedDepth>;
  fetchRecentTrades?(symbol: string, limit?: number): Promise<MarketTradeTapeItem[]>;
  onTicker(cb: (ticker: NormalizedTicker) => void): void;
  onStatus(cb: (status: 'LIVE' | 'CONNECTING' | 'STALE' | 'OFFLINE') => void): void;
  onOrderBook?(cb: (depth: NormalizedDepth) => void): void;
  onTrade?(cb: (trade: MarketTradeTapeItem) => void): void;
  getStatus(): 'LIVE' | 'CONNECTING' | 'STALE' | 'OFFLINE';
}
