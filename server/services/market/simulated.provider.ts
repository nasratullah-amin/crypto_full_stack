import { v4 as uuidv4 } from 'uuid';
import {
  MarketDataProvider,
  NormalizedTicker,
  NormalizedKline,
  NormalizedDepth,
  MarketTradeTapeItem,
} from './provider.interface.ts';
import { CandleEngine } from './candle.engine.ts';

export type MarketRegime =
  | 'ACCUMULATION'
  | 'TRENDING_UP'
  | 'TRENDING_DOWN'
  | 'RANGING'
  | 'HIGH_VOLATILITY'
  | 'LOW_VOLATILITY'
  | 'BREAKOUT'
  | 'REVERSAL';

export interface OrderBookLevel {
  price: number;
  amount: number;
}

export interface RestingLimitOrder {
  id: string;
  userId: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  limitPrice: number;
  quantity: number;
  filled: number;
  remaining: number;
  createdAt: number;
  onFill?: (filledQty: number, executionPrice: number) => Promise<void>;
}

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
  annualVolatility: number;
  momentum: number;
  tickSize: number;
  decimals: number;
  lastTickTime: number;

  // Microstructure & Regime
  regime: MarketRegime;
  regimeRemainingTicks: number;

  // Living Order Book Levels
  bids: OrderBookLevel[]; // Sorted descending by price (bids[0] = bestBid)
  asks: OrderBookLevel[]; // Sorted ascending by price (asks[0] = bestAsk)

  // Tape & Resting Limit Orders
  recentTrades: MarketTradeTapeItem[];
  restingOrders: Map<string, RestingLimitOrder>;
}

export class SimulatedMarketProvider implements MarketDataProvider {
  public readonly name = 'Khan Real-Time Quantitative Market Simulator';
  public readonly isLiveExternal = false;

  private assets: Map<string, AssetState> = new Map();
  private tickInterval: NodeJS.Timeout | null = null;
  private tickerCallbacks: ((ticker: NormalizedTicker) => void)[] = [];
  private orderBookCallbacks: ((depth: NormalizedDepth) => void)[] = [];
  private tradeCallbacks: ((trade: MarketTradeTapeItem) => void)[] = [];
  private statusCallbacks: ((status: 'LIVE' | 'CONNECTING' | 'STALE' | 'OFFLINE') => void)[] = [];
  private status: 'LIVE' | 'CONNECTING' | 'STALE' | 'OFFLINE' = 'CONNECTING';

  constructor() {
    this.setupAssetDefinitions();
  }

  private setupAssetDefinitions() {
    const definitions = [
      { symbol: 'BTC', name: 'Bitcoin', binanceSymbol: 'BTCUSDT', targetPrice: 76500.0, vol: 0.42, tick: 0.5, dec: 2 },
      { symbol: 'ETH', name: 'Ethereum', binanceSymbol: 'ETHUSDT', targetPrice: 2680.0, vol: 0.52, tick: 0.05, dec: 2 },
      { symbol: 'BNB', name: 'BNB', binanceSymbol: 'BNBUSDT', targetPrice: 618.0, vol: 0.48, tick: 0.05, dec: 2 },
      { symbol: 'SOL', name: 'Solana', binanceSymbol: 'SOLUSDT', targetPrice: 182.5, vol: 0.68, tick: 0.01, dec: 2 },
      { symbol: 'ADA', name: 'Cardano', binanceSymbol: 'ADAUSDT', targetPrice: 0.625, vol: 0.6, tick: 0.0001, dec: 4 },
      { symbol: 'DOT', name: 'Polkadot', binanceSymbol: 'DOTUSDT', targetPrice: 7.4, vol: 0.62, tick: 0.001, dec: 3 },
      { symbol: 'AVAX', name: 'Avalanche', binanceSymbol: 'AVAXUSDT', targetPrice: 27.9, vol: 0.65, tick: 0.01, dec: 2 },
    ];

    const now = Date.now();
    for (const def of definitions) {
      const offsetPct = Math.sin(def.targetPrice % 7) * 0.035;
      const open24h = def.targetPrice * (1 - offsetPct);
      const initialPrice = def.targetPrice;

      const state: AssetState = {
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
        tickSize: def.tick,
        decimals: def.dec,
        lastTickTime: now,
        regime: 'ACCUMULATION',
        regimeRemainingTicks: 45,
        bids: [],
        asks: [],
        recentTrades: [],
        restingOrders: new Map(),
      };

      // Populate initial order book depth and seed trades
      this.populateOrderBook(state, initialPrice);
      this.seedInitialTrades(state);
      this.assets.set(def.symbol, state);
    }
  }

  private seedInitialTrades(state: AssetState) {
    const now = Date.now();
    const count = 15;
    const baseAmount = state.targetPrice > 1000 ? 0.25 : state.targetPrice > 10 ? 12 : 350;

    for (let i = count - 1; i >= 0; i--) {
      const time = now - i * 4000 - Math.floor(Math.random() * 2000);
      const side: 'BUY' | 'SELL' = Math.random() > 0.48 ? 'BUY' : 'SELL';
      const spreadOffset = (Math.random() * 0.0006 - 0.0003) * state.currentPrice;
      const price = parseFloat((state.currentPrice + spreadOffset).toFixed(state.decimals));
      const quantity = parseFloat(((0.2 + Math.random() * 1.6) * baseAmount).toFixed(4));
      const totalValue = (price * quantity).toFixed(2);

      state.recentTrades.push({
        id: uuidv4(),
        symbol: state.symbol,
        price: price.toFixed(state.decimals),
        quantity: quantity.toFixed(4),
        side,
        totalValue,
        timestamp: time,
      });
    }
  }

  /**
   * Builds or re-centers order book levels around currentPrice
   */
  private populateOrderBook(state: AssetState, mid: number) {
    const tick = state.tickSize;
    const dec = state.decimals;
    const price = Math.max(tick * 10, mid);

    // Spread factor based on regime
    let spreadRatio = 0.0003;
    if (state.regime === 'LOW_VOLATILITY') spreadRatio = 0.00018;
    else if (state.regime === 'HIGH_VOLATILITY') spreadRatio = 0.0007;
    else if (state.regime === 'BREAKOUT') spreadRatio = 0.00055;

    const halfSpread = Math.max(tick, price * spreadRatio * 0.5);
    let bestBidPrice = Math.floor((price - halfSpread) / tick) * tick;
    let bestAskPrice = Math.ceil((price + halfSpread) / tick) * tick;

    if (bestBidPrice >= bestAskPrice) {
      bestAskPrice = bestBidPrice + tick;
    }

    const baseAmount = price > 1000 ? 0.35 : price > 10 ? 15.0 : 450.0;
    const levelsCount = 12;

    // Asks: sorted ascending (best ask at index 0)
    const newAsks: OrderBookLevel[] = [];
    let curAsk = bestAskPrice;
    for (let i = 0; i < levelsCount; i++) {
      const askP = parseFloat(curAsk.toFixed(dec));
      // Stochastic quantity scaling with depth
      const depthMultiplier = 1.0 + i * 0.15;
      const regimeMultiplier = state.regime === 'TRENDING_DOWN' ? 1.4 : 1.0;
      const amt = parseFloat(
        ((Math.random() * 1.5 + 0.3) * baseAmount * depthMultiplier * regimeMultiplier).toFixed(4)
      );
      newAsks.push({ price: askP, amount: amt });

      // Spacing widens further away from mid
      const step = (1 + Math.floor(i / 3)) * tick;
      curAsk += step;
    }

    // Bids: sorted descending (best bid at index 0)
    const newBids: OrderBookLevel[] = [];
    let curBid = bestBidPrice;
    for (let i = 0; i < levelsCount; i++) {
      const bidP = parseFloat(curBid.toFixed(dec));
      const depthMultiplier = 1.0 + i * 0.15;
      const regimeMultiplier = state.regime === 'TRENDING_UP' || state.regime === 'ACCUMULATION' ? 1.4 : 1.0;
      const amt = parseFloat(
        ((Math.random() * 1.5 + 0.3) * baseAmount * depthMultiplier * regimeMultiplier).toFixed(4)
      );
      newBids.push({ price: bidP, amount: amt });

      const step = (1 + Math.floor(i / 3)) * tick;
      curBid = Math.max(tick, curBid - step);
    }

    state.asks = newAsks;
    state.bids = newBids;
  }

  public async initialize(): Promise<void> {
    // Generate initial historical 1-minute candles for all assets (4320 minutes = 72 hours / 3 full days)
    for (const [symbol, asset] of this.assets.entries()) {
      const history = this.generateHistorical1mCandles(asset, 4320);
      CandleEngine.seed1mCandles(symbol, history);
    }

    this.status = 'LIVE';
    this.notifyStatus('LIVE');

    // Start 1-second simulation clock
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

  public onOrderBook(cb: (depth: NormalizedDepth) => void): void {
    this.orderBookCallbacks.push(cb);
  }

  public onTrade(cb: (trade: MarketTradeTapeItem) => void): void {
    this.tradeCallbacks.push(cb);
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

  private sampleGaussian(): number {
    let u1 = 0;
    let u2 = 0;
    while (u1 === 0) u1 = Math.random();
    while (u2 === 0) u2 = Math.random();
    return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
  }

  private rotateRegime(state: AssetState) {
    const regimes: MarketRegime[] = [
      'ACCUMULATION',
      'TRENDING_UP',
      'TRENDING_DOWN',
      'RANGING',
      'HIGH_VOLATILITY',
      'LOW_VOLATILITY',
      'BREAKOUT',
      'REVERSAL',
    ];

    let nextRegime: MarketRegime = 'RANGING';
    const rand = Math.random();

    switch (state.regime) {
      case 'ACCUMULATION':
        nextRegime = rand > 0.4 ? 'BREAKOUT' : 'TRENDING_UP';
        break;
      case 'BREAKOUT':
        nextRegime = rand > 0.5 ? 'TRENDING_UP' : 'HIGH_VOLATILITY';
        break;
      case 'TRENDING_UP':
        nextRegime = rand > 0.5 ? 'RANGING' : 'HIGH_VOLATILITY';
        break;
      case 'HIGH_VOLATILITY':
        nextRegime = rand > 0.5 ? 'REVERSAL' : 'RANGING';
        break;
      case 'REVERSAL':
        nextRegime = rand > 0.5 ? 'TRENDING_DOWN' : 'TRENDING_UP';
        break;
      case 'TRENDING_DOWN':
        nextRegime = rand > 0.4 ? 'ACCUMULATION' : 'RANGING';
        break;
      case 'RANGING':
        nextRegime = rand > 0.6 ? 'ACCUMULATION' : rand > 0.3 ? 'LOW_VOLATILITY' : 'BREAKOUT';
        break;
      case 'LOW_VOLATILITY':
        nextRegime = rand > 0.5 ? 'ACCUMULATION' : 'BREAKOUT';
        break;
      default:
        nextRegime = regimes[Math.floor(Math.random() * regimes.length)];
    }

    state.regime = nextRegime;
    // Persist regime for 35 to 85 seconds
    state.regimeRemainingTicks = Math.floor(35 + Math.random() * 50);
  }

  /**
   * Main simulation tick loop running every 1 second
   */
  private stepSimulation() {
    const now = Date.now();

    for (const [symbol, state] of this.assets.entries()) {
      // 1. Regime Rotation countdown
      state.regimeRemainingTicks--;
      if (state.regimeRemainingTicks <= 0) {
        this.rotateRegime(state);
      }

      // 2. Continuous Liquidity Movement & Order Book Dynamics
      this.maintainOrderBookLiquidity(state);

      // 3. Compute current Order Imbalance
      const { orderImbalance } = this.calculateMicrostructure(state);

      // 4. Multi-Factor Drift & Momentum
      const dt = 1.0 / (365.25 * 24 * 3600);
      const theta = 0.05;
      const meanReversionDrift = theta * (state.targetPrice - state.currentPrice) * dt;

      let regimeBias = 0;
      let volMultiplier = 1.0;

      switch (state.regime) {
        case 'TRENDING_UP':
          regimeBias = 0.00035;
          volMultiplier = 1.1;
          break;
        case 'TRENDING_DOWN':
          regimeBias = -0.00035;
          volMultiplier = 1.1;
          break;
        case 'ACCUMULATION':
          regimeBias = 0.0001;
          volMultiplier = 0.75;
          break;
        case 'BREAKOUT':
          regimeBias = state.momentum >= 0 ? 0.0006 : -0.0006;
          volMultiplier = 1.8;
          break;
        case 'HIGH_VOLATILITY':
          volMultiplier = 2.2;
          break;
        case 'LOW_VOLATILITY':
          volMultiplier = 0.5;
          break;
        case 'REVERSAL':
          regimeBias = state.momentum > 0 ? -0.0004 : 0.0004;
          volMultiplier = 1.3;
          break;
        case 'RANGING':
          volMultiplier = 0.85;
          break;
      }

      // Momentum with regime and order imbalance feedback
      const momentumDecay = 0.94;
      const imbalanceInfluence = orderImbalance * 0.00015;
      state.momentum =
        state.momentum * momentumDecay +
        regimeBias * 0.08 +
        imbalanceInfluence +
        0.04 * this.sampleGaussian() * 0.0002;

      // Stochastic shock
      const shock = state.annualVolatility * volMultiplier * Math.sqrt(dt) * this.sampleGaussian();
      const relativeReturn = meanReversionDrift + state.momentum + shock;
      const cappedReturn = Math.max(-0.008, Math.min(0.008, relativeReturn));

      // 5. Generate Simulated Aggressor Trades matching against the Order Book
      const executedTrades = this.executeSimulatedAggressorTrades(state, cappedReturn, now);

      // 6. Check & Fill User Resting Limit Orders
      this.checkAndFillRestingOrders(state, now);

      // 7. Update Last Trade / Authoritative Price
      let finalPrice = state.currentPrice;
      let tickVolume = 0;

      if (executedTrades.length > 0) {
        const lastExecuted = executedTrades[executedTrades.length - 1];
        finalPrice = parseFloat(lastExecuted.price);
        for (const t of executedTrades) {
          tickVolume += parseFloat(t.quantity);
        }
      } else {
        // Fallback micro-drift if no aggressor trade matched this second
        finalPrice = Math.max(state.targetPrice * 0.01, state.currentPrice * (1 + cappedReturn));
        tickVolume = (state.targetPrice > 1000 ? 0.25 : 35.0) * (0.8 + Math.random() * 0.4);
      }

      state.previousPrice = state.currentPrice;
      state.currentPrice = finalPrice;
      state.lastTickTime = now;
      state.volume24h += tickVolume;

      if (finalPrice > state.high24h) state.high24h = finalPrice;
      if (finalPrice < state.low24h) state.low24h = finalPrice;

      // 8. Feed trade into CandleEngine
      CandleEngine.ingestTick(symbol, finalPrice, tickVolume, now);

      // 9. Emit Ticker
      const priceStr = finalPrice.toFixed(state.decimals);
      const priceChangeVal = finalPrice - state.open24h;
      const priceChangePct = ((priceChangeVal / state.open24h) * 100).toFixed(2);

      const ticker: NormalizedTicker = {
        symbol,
        pair: `${symbol}/USDT`,
        binanceSymbol: state.binanceSymbol,
        price: priceStr,
        priceChange: priceChangeVal.toFixed(state.decimals),
        priceChangePercent: priceChangePct,
        highPrice: state.high24h.toFixed(state.decimals),
        lowPrice: state.low24h.toFixed(state.decimals),
        volume: state.volume24h.toFixed(2),
        timestamp: now,
      };

      for (const cb of this.tickerCallbacks) {
        try {
          cb(ticker);
        } catch {}
      }

      // 10. Emit OrderBook update
      const depth = this.formatOrderBook(state);
      for (const cb of this.orderBookCallbacks) {
        try {
          cb(depth);
        } catch {}
      }
    }
  }

  /**
   * Re-balances levels, modifies quantities, adds new levels, cancels stale levels
   */
  private maintainOrderBookLiquidity(state: AssetState) {
    const tick = state.tickSize;
    const dec = state.decimals;
    const price = state.currentPrice;

    // Ensure order book has levels
    if (state.asks.length < 6 || state.bids.length < 6) {
      this.populateOrderBook(state, price);
      return;
    }

    // Sort order books
    state.asks.sort((a, b) => a.price - b.price);
    state.bids.sort((a, b) => b.price - a.price);

    // Enforce bestBid < bestAsk with minimum spread
    if (state.bids[0].price >= state.asks[0].price) {
      state.asks[0].price = state.bids[0].price + tick;
    }

    // Stochastic liquidity adjustment (add/modify/cancel order sizes at random levels)
    const baseAmount = price > 1000 ? 0.35 : price > 10 ? 15.0 : 450.0;

    // Modify a few ask levels
    for (let i = 0; i < state.asks.length; i++) {
      if (Math.random() < 0.3) {
        const delta = (Math.random() - 0.48) * baseAmount * 0.4;
        state.asks[i].amount = Math.max(
          parseFloat((baseAmount * 0.1).toFixed(4)),
          parseFloat((state.asks[i].amount + delta).toFixed(4))
        );
      }
    }

    // Modify a few bid levels
    for (let i = 0; i < state.bids.length; i++) {
      if (Math.random() < 0.3) {
        const delta = (Math.random() - 0.48) * baseAmount * 0.4;
        state.bids[i].amount = Math.max(
          parseFloat((baseAmount * 0.1).toFixed(4)),
          parseFloat((state.bids[i].amount + delta).toFixed(4))
        );
      }
    }

    // If best ask is too far from mid, replenish inside ask
    const currentBestAsk = state.asks[0].price;
    const currentBestBid = state.bids[0].price;
    const mid = (currentBestAsk + currentBestBid) / 2;

    if (currentBestAsk - mid > price * 0.003) {
      const newAskPrice = parseFloat((mid + Math.max(tick, price * 0.0003)).toFixed(dec));
      if (newAskPrice > currentBestBid) {
        state.asks.unshift({
          price: newAskPrice,
          amount: parseFloat(((Math.random() * 1.2 + 0.3) * baseAmount).toFixed(4)),
        });
      }
    }

    // If best bid is too far from mid, replenish inside bid
    if (mid - currentBestBid > price * 0.003) {
      const newBidPrice = parseFloat((mid - Math.max(tick, price * 0.0003)).toFixed(dec));
      if (newBidPrice < currentBestAsk) {
        state.bids.unshift({
          price: newBidPrice,
          amount: parseFloat(((Math.random() * 1.2 + 0.3) * baseAmount).toFixed(4)),
        });
      }
    }

    // Replenish asks if fewer than 10 levels
    while (state.asks.length < 12) {
      const lastAsk = state.asks[state.asks.length - 1];
      const nextP = parseFloat((lastAsk.price + (1 + Math.floor(Math.random() * 3)) * tick).toFixed(dec));
      state.asks.push({
        price: nextP,
        amount: parseFloat(((Math.random() * 1.5 + 0.3) * baseAmount).toFixed(4)),
      });
    }

    // Replenish bids if fewer than 10 levels
    while (state.bids.length < 12) {
      const lastBid = state.bids[state.bids.length - 1];
      const nextP = parseFloat(
        Math.max(tick, lastBid.price - (1 + Math.floor(Math.random() * 3)) * tick).toFixed(dec)
      );
      state.bids.push({
        price: nextP,
        amount: parseFloat(((Math.random() * 1.5 + 0.3) * baseAmount).toFixed(4)),
      });
    }

    // Cap levels to 16 maximum to prevent unbounded growth
    if (state.asks.length > 16) state.asks = state.asks.slice(0, 16);
    if (state.bids.length > 16) state.bids = state.bids.slice(0, 16);
  }

  /**
   * Generates realistic simulated aggressor trades that consume order book liquidity
   */
  private executeSimulatedAggressorTrades(
    state: AssetState,
    cappedReturn: number,
    now: number
  ): MarketTradeTapeItem[] {
    const executed: MarketTradeTapeItem[] = [];
    const baseAmount = state.targetPrice > 1000 ? 0.35 : state.targetPrice > 10 ? 15.0 : 450.0;
    const { orderImbalance } = this.calculateMicrostructure(state);

    // Probability of aggressor BUY trade
    let pBuy = 0.5 + orderImbalance * 0.25 + (state.regime === 'TRENDING_UP' ? 0.18 : state.regime === 'TRENDING_DOWN' ? -0.18 : 0);
    if (cappedReturn > 0.001) pBuy += 0.15;
    if (cappedReturn < -0.001) pBuy -= 0.15;
    pBuy = Math.max(0.12, Math.min(0.88, pBuy));

    // Number of trades this second (1 to 3 depending on volatility)
    const tradeCount = state.regime === 'HIGH_VOLATILITY' || state.regime === 'BREAKOUT' ? 2 : Math.random() < 0.75 ? 1 : 2;

    for (let i = 0; i < tradeCount; i++) {
      const isBuy = Math.random() < pBuy;
      const tradeQty = parseFloat(((Math.random() * 1.2 + 0.2) * baseAmount * (state.regime === 'HIGH_VOLATILITY' ? 1.6 : 0.8)).toFixed(4));

      if (isBuy) {
        // Aggressor BUY eats asks
        if (state.asks.length === 0) continue;
        let remainingToFill = tradeQty;
        let weightedPriceSum = 0;
        let totalFilled = 0;

        while (remainingToFill > 0 && state.asks.length > 0) {
          const bestAsk = state.asks[0];
          const fill = Math.min(remainingToFill, bestAsk.amount);
          weightedPriceSum += fill * bestAsk.price;
          totalFilled += fill;
          remainingToFill -= fill;
          bestAsk.amount -= fill;

          if (bestAsk.amount <= 0.0001) {
            state.asks.shift(); // Level completely consumed!
          }
        }

        if (totalFilled > 0) {
          const execPrice = weightedPriceSum / totalFilled;
          const trade: MarketTradeTapeItem = {
            id: uuidv4(),
            symbol: state.symbol,
            price: execPrice.toFixed(state.decimals),
            quantity: totalFilled.toFixed(4),
            side: 'BUY',
            totalValue: (execPrice * totalFilled).toFixed(2),
            timestamp: now - (tradeCount - 1 - i) * 200,
          };
          executed.push(trade);
          state.recentTrades.unshift(trade);
          if (state.recentTrades.length > 50) state.recentTrades.pop();

          for (const cb of this.tradeCallbacks) {
            try {
              cb(trade);
            } catch {}
          }
        }
      } else {
        // Aggressor SELL eats bids
        if (state.bids.length === 0) continue;
        let remainingToFill = tradeQty;
        let weightedPriceSum = 0;
        let totalFilled = 0;

        while (remainingToFill > 0 && state.bids.length > 0) {
          const bestBid = state.bids[0];
          const fill = Math.min(remainingToFill, bestBid.amount);
          weightedPriceSum += fill * bestBid.price;
          totalFilled += fill;
          remainingToFill -= fill;
          bestBid.amount -= fill;

          if (bestBid.amount <= 0.0001) {
            state.bids.shift(); // Level completely consumed!
          }
        }

        if (totalFilled > 0) {
          const execPrice = weightedPriceSum / totalFilled;
          const trade: MarketTradeTapeItem = {
            id: uuidv4(),
            symbol: state.symbol,
            price: execPrice.toFixed(state.decimals),
            quantity: totalFilled.toFixed(4),
            side: 'SELL',
            totalValue: (execPrice * totalFilled).toFixed(2),
            timestamp: now - (tradeCount - 1 - i) * 200,
          };
          executed.push(trade);
          state.recentTrades.unshift(trade);
          if (state.recentTrades.length > 50) state.recentTrades.pop();

          for (const cb of this.tradeCallbacks) {
            try {
              cb(trade);
            } catch {}
          }
        }
      }
    }

    return executed;
  }

  /**
   * Checks resting limit orders and fills them if market price crossed their limits
   */
  private checkAndFillRestingOrders(state: AssetState, now: number) {
    if (state.restingOrders.size === 0) return;
    const bestBid = state.bids[0]?.price || state.currentPrice;
    const bestAsk = state.asks[0]?.price || state.currentPrice;

    for (const [orderId, order] of state.restingOrders.entries()) {
      if (order.remaining <= 0) {
        state.restingOrders.delete(orderId);
        continue;
      }

      if (order.side === 'BUY' && order.limitPrice >= bestAsk) {
        // Crosses asks! Fill order
        const fillQty = order.remaining;
        const execPrice = Math.min(order.limitPrice, bestAsk);
        order.filled += fillQty;
        order.remaining = 0;
        state.restingOrders.delete(orderId);

        if (order.onFill) {
          order.onFill(fillQty, execPrice).catch(() => {});
        }
      } else if (order.side === 'SELL' && order.limitPrice <= bestBid) {
        // Crosses bids! Fill order
        const fillQty = order.remaining;
        const execPrice = Math.max(order.limitPrice, bestBid);
        order.filled += fillQty;
        order.remaining = 0;
        state.restingOrders.delete(orderId);

        if (order.onFill) {
          order.onFill(fillQty, execPrice).catch(() => {});
        }
      }
    }
  }

  /**
   * User Market Order execution walking the real Order Book
   */
  public matchUserMarketOrder(
    symbol: string,
    side: 'BUY' | 'SELL',
    quantity: number
  ): {
    executedPrice: number;
    totalValue: number;
    filledQuantity: number;
    slippagePercent: number;
  } {
    const sym = symbol.toUpperCase();
    const state = this.assets.get(sym);
    if (!state) {
      throw new Error(`Asset ${symbol} not found in simulated market engine`);
    }

    const now = Date.now();
    let remainingToFill = quantity;
    let weightedPriceSum = 0;
    let totalFilled = 0;

    const initialMid = state.currentPrice;

    if (side === 'BUY') {
      // Walk Asks (lowest ask first)
      if (state.asks.length === 0) {
        this.populateOrderBook(state, state.currentPrice);
      }

      for (let i = 0; i < state.asks.length && remainingToFill > 0; i++) {
        const level = state.asks[i];
        const fill = Math.min(remainingToFill, level.amount);
        weightedPriceSum += fill * level.price;
        totalFilled += fill;
        remainingToFill -= fill;
        level.amount -= fill;
      }

      // If order book didn't have enough depth, fill remaining at last ask + small slippage
      if (remainingToFill > 0) {
        const topPrice = state.asks[state.asks.length - 1]?.price || state.currentPrice * 1.002;
        weightedPriceSum += remainingToFill * topPrice;
        totalFilled += remainingToFill;
        remainingToFill = 0;
      }

      // Remove drained levels
      state.asks = state.asks.filter((a) => a.amount > 0.0001);
    } else {
      // Walk Bids (highest bid first)
      if (state.bids.length === 0) {
        this.populateOrderBook(state, state.currentPrice);
      }

      for (let i = 0; i < state.bids.length && remainingToFill > 0; i++) {
        const level = state.bids[i];
        const fill = Math.min(remainingToFill, level.amount);
        weightedPriceSum += fill * level.price;
        totalFilled += fill;
        remainingToFill -= fill;
        level.amount -= fill;
      }

      if (remainingToFill > 0) {
        const bottomPrice = state.bids[state.bids.length - 1]?.price || state.currentPrice * 0.998;
        weightedPriceSum += remainingToFill * bottomPrice;
        totalFilled += remainingToFill;
        remainingToFill = 0;
      }

      state.bids = state.bids.filter((b) => b.amount > 0.0001);
    }

    const avgPrice = totalFilled > 0 ? weightedPriceSum / totalFilled : state.currentPrice;
    const totalVal = weightedPriceSum;
    const slippagePct = ((Math.abs(avgPrice - initialMid) / initialMid) * 100);

    // Update state
    state.currentPrice = avgPrice;
    state.volume24h += totalFilled;
    CandleEngine.ingestTick(sym, avgPrice, totalFilled, now);

    // Add to tape
    const tradeItem: MarketTradeTapeItem = {
      id: uuidv4(),
      symbol: state.symbol,
      price: avgPrice.toFixed(state.decimals),
      quantity: totalFilled.toFixed(4),
      side,
      totalValue: totalVal.toFixed(2),
      timestamp: now,
    };
    state.recentTrades.unshift(tradeItem);
    if (state.recentTrades.length > 50) state.recentTrades.pop();

    for (const cb of this.tradeCallbacks) {
      try {
        cb(tradeItem);
      } catch {}
    }

    return {
      executedPrice: avgPrice,
      totalValue: totalVal,
      filledQuantity: totalFilled,
      slippagePercent: slippagePct,
    };
  }

  public registerRestingLimitOrder(order: RestingLimitOrder) {
    const sym = order.symbol.toUpperCase();
    const state = this.assets.get(sym);
    if (!state) return;
    state.restingOrders.set(order.id, order);

    // Inject into order book level so it reflects visually in depth
    if (order.side === 'BUY') {
      state.bids.push({ price: order.limitPrice, amount: order.remaining });
      state.bids.sort((a, b) => b.price - a.price);
    } else {
      state.asks.push({ price: order.limitPrice, amount: order.remaining });
      state.asks.sort((a, b) => a.price - b.price);
    }
  }

  public cancelRestingLimitOrder(symbol: string, orderId: string): boolean {
    const sym = symbol.toUpperCase();
    const state = this.assets.get(sym);
    if (!state) return false;
    return state.restingOrders.delete(orderId);
  }

  private calculateMicrostructure(state: AssetState) {
    const bestBid = state.bids[0]?.price || state.currentPrice * 0.999;
    const bestAsk = state.asks[0]?.price || state.currentPrice * 1.001;
    const midPrice = (bestBid + bestAsk) / 2;
    const spread = Math.max(state.tickSize, bestAsk - bestBid);
    const spreadPercent = (spread / midPrice) * 100;

    let bidVolume = 0;
    for (const b of state.bids) bidVolume += b.amount;

    let askVolume = 0;
    for (const a of state.asks) askVolume += a.amount;

    const totalVol = bidVolume + askVolume;
    const orderImbalance = totalVol > 0 ? (bidVolume - askVolume) / totalVol : 0;

    return {
      bestBid,
      bestAsk,
      midPrice,
      spread,
      spreadPercent,
      orderImbalance,
    };
  }

  private formatOrderBook(state: AssetState, currentPriceOverride?: number, depthLevels: number = 8): NormalizedDepth {
    const referencePrice = currentPriceOverride && currentPriceOverride > 0 ? currentPriceOverride : state.currentPrice;
    const tick = state.tickSize;
    const dec = state.decimals;

    // Filter asks to strictly > referencePrice
    const validAsks = state.asks
      .filter((a) => a.price > referencePrice)
      .sort((a, b) => a.price - b.price);

    // Filter bids to strictly < referencePrice
    const validBids = state.bids
      .filter((b) => b.price < referencePrice)
      .sort((a, b) => b.price - a.price);

    const baseAmount = referencePrice > 1000 ? 0.35 : referencePrice > 10 ? 15.0 : 450.0;

    // Ensure we have at least depthLevels asks
    while (validAsks.length < depthLevels) {
      const lastP = validAsks.length > 0 ? validAsks[validAsks.length - 1].price : referencePrice + tick;
      const nextP = parseFloat((lastP + tick * (1 + Math.floor(Math.random() * 2))).toFixed(dec));
      validAsks.push({
        price: nextP,
        amount: parseFloat(((Math.random() * 1.5 + 0.3) * baseAmount).toFixed(4)),
      });
    }

    // Ensure we have at least depthLevels bids
    while (validBids.length < depthLevels) {
      const lastP = validBids.length > 0 ? validBids[validBids.length - 1].price : referencePrice - tick;
      const nextP = parseFloat(Math.max(tick, lastP - tick * (1 + Math.floor(Math.random() * 2))).toFixed(dec));
      validBids.push({
        price: nextP,
        amount: parseFloat(((Math.random() * 1.5 + 0.3) * baseAmount).toFixed(4)),
      });
    }

    const selectedAsks = validAsks.slice(0, depthLevels);
    const selectedBids = validBids.slice(0, depthLevels);

    const bestAsk = selectedAsks[0]?.price || referencePrice + tick;
    const bestBid = selectedBids[0]?.price || referencePrice - tick;
    const midPrice = (bestBid + bestAsk) / 2;
    const spread = Math.max(tick, bestAsk - bestBid);
    const spreadPercent = (spread / midPrice) * 100;

    let bidVolume = 0;
    for (const b of selectedBids) bidVolume += b.amount;
    let askVolume = 0;
    for (const a of selectedAsks) askVolume += a.amount;
    const totalVol = bidVolume + askVolume;
    const orderImbalance = totalVol > 0 ? (bidVolume - askVolume) / totalVol : 0;

    const formattedAsks: [number, number, number][] = [];
    let cumAsk = 0;
    for (const a of selectedAsks) {
      cumAsk += a.amount;
      formattedAsks.push([a.price, a.amount, parseFloat(cumAsk.toFixed(4))]);
    }

    const formattedBids: [number, number, number][] = [];
    let cumBid = 0;
    for (const b of selectedBids) {
      cumBid += b.amount;
      formattedBids.push([b.price, b.amount, parseFloat(cumBid.toFixed(4))]);
    }

    return {
      symbol: state.symbol,
      currentPrice: referencePrice,
      bestBid,
      bestAsk,
      spread: parseFloat(spread.toFixed(dec)),
      spreadPercent: parseFloat(spreadPercent.toFixed(3)),
      midPrice: parseFloat(midPrice.toFixed(dec)),
      orderImbalance: parseFloat(orderImbalance.toFixed(3)),
      regime: state.regime,
      asks: formattedAsks.reverse(), // Highest ask at top, lowest ask closest to mid at bottom
      bids: formattedBids, // Highest bid at top (closest to mid), lower bids below
    };
  }

  public async fetch24hrTickers(): Promise<NormalizedTicker[]> {
    const tickers: NormalizedTicker[] = [];
    for (const [symbol, state] of this.assets.entries()) {
      const priceChangeVal = state.currentPrice - state.open24h;
      const priceChangePct = ((priceChangeVal / state.open24h) * 100).toFixed(2);

      tickers.push({
        symbol,
        pair: `${symbol}/USDT`,
        binanceSymbol: state.binanceSymbol,
        price: state.currentPrice.toFixed(state.decimals),
        priceChange: priceChangeVal.toFixed(state.decimals),
        priceChangePercent: priceChangePct,
        highPrice: state.high24h.toFixed(state.decimals),
        lowPrice: state.low24h.toFixed(state.decimals),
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
    let state = this.assets.get(sym);
    if (!state) {
      // Fallback
      state = this.assets.get('BTC')!;
    }
    return this.formatOrderBook(state, currentPrice, 8);
  }

  public async fetchRecentTrades(symbol: string, limit: number = 30): Promise<MarketTradeTapeItem[]> {
    const sym = symbol.toUpperCase();
    const state = this.assets.get(sym);
    if (!state) return [];
    return state.recentTrades.slice(0, limit);
  }

  private generateHistorical1mCandles(asset: AssetState, count: number): NormalizedKline[] {
    const candles: NormalizedKline[] = [];
    const now = Date.now();
    const currentMinute = Math.floor(now / 60000) * 60000;
    const startMinute = currentMinute - count * 60000;

    let rollingPrice = asset.open24h;
    const dt = 60.0 / (365.25 * 24 * 3600);

    for (let i = 0; i < count; i++) {
      const time = startMinute + i * 60000;
      const open = rollingPrice;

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

    if (candles.length > 0) {
      const last = candles[candles.length - 1];
      asset.currentPrice = last.close;
    }

    return candles;
  }
}
