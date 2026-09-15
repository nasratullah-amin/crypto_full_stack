import {
  MarketDataProvider,
  NormalizedTicker,
  NormalizedKline,
  NormalizedDepth,
} from './provider.interface.ts';
import { CandleEngine } from './candle.engine.ts';

interface AssetState {
  symbol: string;
  name: string;
  binanceSymbol: string;
  targetPrice: number;
  currentPrice: number;
  previousPrice: number;
  open24h: number;
  high24h: number;
  low24h: number;
  volume24h: number;
  annualVolatility: number; // e.g. 0.55 for 55% annualized vol
  momentum: number; // ongoing directional bias
  lastTickTime: number;
}

export class SimulatedMarketProvider implements MarketDataProvider {
  public readonly name = 'Khan Real-Time Quantitative Market Simulator';
  public readonly isLiveExternal = false;

  private assets: Map<string, AssetState> = new Map();
  private tickInterval: NodeJS.Timeout | null = null;
  private tickerCallbacks: ((ticker: NormalizedTicker) => void)[] = [];
  private statusCallbacks: ((status: 'LIVE' | 'CONNECTING' | 'STALE' | 'OFFLINE') => void)[] = [];
  private status: 'LIVE' | 'CONNECTING' | 'STALE' | 'OFFLINE' = 'CONNECTING';

  constructor() {
    this.setupAssetDefinitions();
  }

  private setupAssetDefinitions() {
    const definitions = [
      { symbol: 'BTC', name: 'Bitcoin', binanceSymbol: 'BTCUSDT', targetPrice: 76500.0, vol: 0.42 },
      { symbol: 'ETH', name: 'Ethereum', binanceSymbol: 'ETHUSDT', targetPrice: 2680.0, vol: 0.52 },
      { symbol: 'BNB', name: 'BNB', binanceSymbol: 'BNBUSDT', targetPrice: 618.0, vol: 0.48 },
      { symbol: 'SOL', name: 'Solana', binanceSymbol: 'SOLUSDT', targetPrice: 182.5, vol: 0.68 },
      { symbol: 'ADA', name: 'Cardano', binanceSymbol: 'ADAUSDT', targetPrice: 0.625, vol: 0.60 },
      { symbol: 'DOT', name: 'Polkadot', binanceSymbol: 'DOTUSDT', targetPrice: 7.40, vol: 0.62 },
      { symbol: 'AVAX', name: 'Avalanche', binanceSymbol: 'AVAXUSDT', targetPrice: 27.90, vol: 0.65 },
    ];

    const now = Date.now();
    for (const def of definitions) {
      // 24h open offset by small realistic % to start with organic 24h change
      const offsetPct = (Math.sin(def.targetPrice % 7) * 0.035);
      const open24h = def.targetPrice * (1 - offsetPct);
      const initialPrice = def.targetPrice;

      this.assets.set(def.symbol, {
        symbol: def.symbol,
        name: def.name,
        binanceSymbol: def.binanceSymbol,
        targetPrice: def.targetPrice,
        currentPrice: initialPrice,
        previousPrice: initialPrice,
        open24h,
        high24h: Math.max(initialPrice, open24h) * 1.018,
        low24h: Math.min(initialPrice, open24h) * 0.982,
        volume24h: def.targetPrice > 1000 ? 14200.5 : 854000.0,
        annualVolatility: def.vol,
        momentum: 0,
        lastTickTime: now,
      });
    }
  }

  public async initialize(): Promise<void> {
    // Generate initial historical 1-minute candles for all assets (4320 minutes = 72 hours / 3 full days)
    for (const [symbol, asset] of this.assets.entries()) {
      const history = this.generateHistorical1mCandles(asset, 4320);
      CandleEngine.seed1mCandles(symbol, history);
    }

    this.status = 'LIVE';
    this.notifyStatus('LIVE');

    // Start micro-tick loop (emits every 1000ms)
    this.tickInterval = setInterval(() => {
      this.stepSimulation();
    }, 1000);
  }

  public stop(): void {
    if (this.tickInterval) {
      clearInterval(this.tickInterval);
      this.tickInterval = null;
    }
    this.status = 'OFFLINE';
    this.notifyStatus('OFFLINE');
  }

  public onTicker(cb: (ticker: NormalizedTicker) => void): void {
    this.tickerCallbacks.push(cb);
  }

  public onStatus(cb: (status: 'LIVE' | 'CONNECTING' | 'STALE' | 'OFFLINE') => void): void {
    this.statusCallbacks.push(cb);
  }

  public getStatus(): 'LIVE' | 'CONNECTING' | 'STALE' | 'OFFLINE' {
    return this.status;
  }

  private notifyStatus(st: 'LIVE' | 'CONNECTING' | 'STALE' | 'OFFLINE') {
    for (const cb of this.statusCallbacks) {
      try {
        cb(st);
      } catch {}
    }
  }

  /**
   * Box-Muller Gaussian normal distribution sample ~ N(0, 1)
   */
  private sampleGaussian(): number {
    let u1 = 0;
    let u2 = 0;
    while (u1 === 0) u1 = Math.random();
    while (u2 === 0) u2 = Math.random();
    return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
  }

  /**
   * Quantitative multi-factor price evolution step:
   * 1. Mean-reverting Ornstein-Uhlenbeck drift toward target anchor price
   * 2. Momentum persistence (trending behavior)
   * 3. Stochastic Gaussian volatility shock
   * 4. Realistic tick volume proportional to return magnitude
   */
  private stepSimulation() {
    const now = Date.now();

    for (const [symbol, state] of this.assets.entries()) {
      // 1. Time delta in years (1 second step)
      const dt = 1.0 / (365.25 * 24 * 3600);

      // 2. Mean reversion pull: theta * (target - current)
      const theta = 0.05; // gentle long-term anchor pull
      const meanReversionDrift = theta * (state.targetPrice - state.currentPrice) * dt;

      // 3. Momentum decay and persistence
      const momentumDecay = 0.96;
      state.momentum = state.momentum * momentumDecay + 0.04 * this.sampleGaussian() * 0.0003;

      // 4. Random volatility shock
      const shock = state.annualVolatility * Math.sqrt(dt) * this.sampleGaussian();

      // Combined relative return
      const relativeReturn = meanReversionDrift + state.momentum + shock;

      // Cap single-second micro-tick return to prevent artificial discontinuous jumps (< 0.6%)
      const cappedReturn = Math.max(-0.006, Math.min(0.006, relativeReturn));

      const newPriceNum = Math.max(state.targetPrice * 0.01, state.currentPrice * (1 + cappedReturn));
      state.previousPrice = state.currentPrice;
      state.currentPrice = newPriceNum;
      state.lastTickTime = now;

      // Update 24h high/low and accumulate volume
      if (newPriceNum > state.high24h) state.high24h = newPriceNum;
      if (newPriceNum < state.low24h) state.low24h = newPriceNum;

      // Tick volume based on price tier and return size
      const baseVolPerSec = state.targetPrice > 1000 ? 0.35 : 45.0;
      const tickVol = baseVolPerSec * (1 + Math.abs(cappedReturn) * 80) * (0.8 + Math.random() * 0.4);
      state.volume24h += tickVol;

      // Feed into CandleEngine to update the active live candle
      CandleEngine.ingestTick(symbol, newPriceNum, tickVol, now);

      // Build NormalizedTicker
      const decimals = state.targetPrice >= 100 ? 2 : state.targetPrice >= 1 ? 3 : 4;
      const priceStr = newPriceNum.toFixed(decimals);
      const priceChangeVal = (newPriceNum - state.open24h);
      const priceChangePct = ((priceChangeVal / state.open24h) * 100).toFixed(2);

      const ticker: NormalizedTicker = {
        symbol,
        pair: `${symbol}/USDT`,
        binanceSymbol: state.binanceSymbol,
        price: priceStr,
        priceChange: priceChangeVal.toFixed(decimals),
        priceChangePercent: priceChangePct,
        highPrice: state.high24h.toFixed(decimals),
        lowPrice: state.low24h.toFixed(decimals),
        volume: state.volume24h.toFixed(2),
        timestamp: now,
      };

      // Broadcast ticker to subscribers
      for (const cb of this.tickerCallbacks) {
        try {
          cb(ticker);
        } catch {}
      }
    }
  }

  /**
   * Generates realistic 1-minute historical candles leading up to right now
   */
  private generateHistorical1mCandles(asset: AssetState, count: number): NormalizedKline[] {
    const candles: NormalizedKline[] = [];
    const now = Date.now();
    const currentMinute = Math.floor(now / 60000) * 60000;
    const startMinute = currentMinute - count * 60000;

    let rollingPrice = asset.open24h;
    const dt = 60.0 / (365.25 * 24 * 3600); // 1 minute in years

    for (let i = 0; i < count; i++) {
      const time = startMinute + i * 60000;
      const open = rollingPrice;

      // Simulate 4 internal price steps within the 1-minute bar to establish realistic wicks
      let high = open;
      let low = open;
      let current = open;

      for (let s = 0; s < 4; s++) {
        const drift = 0.05 * (asset.targetPrice - current) * (dt / 4);
        const shock = asset.annualVolatility * Math.sqrt(dt / 4) * this.sampleGaussian();
        current = Math.max(asset.targetPrice * 0.05, current * (1 + drift + shock));
        if (current > high) high = current;
        if (current < low) low = current;
      }

      const close = current;
      rollingPrice = close;

      // Base volume per minute
      const baseVol = asset.targetPrice > 1000 ? 12.5 : 850.0;
      const vol = baseVol * (1 + Math.abs((close - open) / open) * 40) * (0.7 + Math.random() * 0.6);

      candles.push(
        CandleEngine.sanitizeKline({
          time,
          timestamp: new Date(time).toISOString(),
          open,
          high,
          low,
          close,
          volume: parseFloat(vol.toFixed(4)),
        })
      );
    }

    // Set the last close as asset's current price to guarantee absolute continuity
    if (candles.length > 0) {
      const last = candles[candles.length - 1];
      asset.currentPrice = last.close;
    }

    return candles;
  }

  public async fetch24hrTickers(): Promise<NormalizedTicker[]> {
    const tickers: NormalizedTicker[] = [];
    for (const [symbol, state] of this.assets.entries()) {
      const decimals = state.targetPrice >= 100 ? 2 : state.targetPrice >= 1 ? 3 : 4;
      const priceChangeVal = state.currentPrice - state.open24h;
      const priceChangePct = ((priceChangeVal / state.open24h) * 100).toFixed(2);

      tickers.push({
        symbol,
        pair: `${symbol}/USDT`,
        binanceSymbol: state.binanceSymbol,
        price: state.currentPrice.toFixed(decimals),
        priceChange: priceChangeVal.toFixed(decimals),
        priceChangePercent: priceChangePct,
        highPrice: state.high24h.toFixed(decimals),
        lowPrice: state.low24h.toFixed(decimals),
        volume: state.volume24h.toFixed(2),
        timestamp: state.lastTickTime,
      });
    }
    return tickers;
  }

  public async fetchKlines(
    symbol: string,
    timeframe: string,
    limit?: number,
    beforeTime?: number
  ): Promise<NormalizedKline[]> {
    return CandleEngine.aggregateCandles(symbol, timeframe, limit, beforeTime);
  }

  public async fetchOrderBook(symbol: string, currentPrice: number): Promise<NormalizedDepth> {
    const sym = symbol.toUpperCase();
    const price = currentPrice > 0 ? currentPrice : this.assets.get(sym)?.currentPrice || 100;

    const asks: [number, number, number][] = [];
    const bids: [number, number, number][] = [];

    // Scale order size based on price magnitude
    const sizeMultiplier = price > 1000 ? 0.35 : price > 10 ? 15.0 : 450.0;

    let cumAsk = 0;
    // 8 Ask levels (Prices higher than mid-market)
    for (let i = 1; i <= 8; i++) {
      const spreadStep = 0.0003 + i * 0.0004;
      const askPrice = parseFloat((price * (1 + spreadStep)).toFixed(price >= 100 ? 2 : 4));
      const amount = parseFloat(((Math.random() * 1.5 + 0.2) * sizeMultiplier).toFixed(4));
      cumAsk += amount;
      asks.push([askPrice, amount, parseFloat(cumAsk.toFixed(4))]);
    }

    let cumBid = 0;
    // 8 Bid levels (Prices lower than mid-market)
    for (let i = 1; i <= 8; i++) {
      const spreadStep = 0.0003 + i * 0.0004;
      const bidPrice = parseFloat((price * (1 - spreadStep)).toFixed(price >= 100 ? 2 : 4));
      const amount = parseFloat(((Math.random() * 1.5 + 0.2) * sizeMultiplier).toFixed(4));
      cumBid += amount;
      bids.push([bidPrice, amount, parseFloat(cumBid.toFixed(4))]);
    }

    return {
      symbol: sym,
      currentPrice: price,
      asks: asks.reverse(), // Highest ask down to lowest ask (closest to mid)
      bids, // Highest bid (closest to mid) down to lowest bid
    };
  }
}
