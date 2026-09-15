export interface User {
  id: string;
  email: string;
  name: string;
  role: 'USER' | 'ADMIN';
  status: 'ACTIVE' | 'SUSPENDED';
  createdAt?: string;
}

export interface Asset {
  id: string;
  symbol: string;
  name: string;
  currentPrice: string;
  previousPrice?: string;
  change24h: string;
  simulatedVolume: string;
  isTradable: boolean;
}

export interface BalanceItem {
  id: string;
  assetId: string;
  symbol: string;
  name: string;
  available: string;
  locked: string;
  total: string;
  price: string;
  valueInUSDT: string;
}

export interface WalletOverview {
  walletId: string;
  totalEstimatedUSDT: string;
  balances: BalanceItem[];
}

export interface TradeRecord {
  id: string;
  userId: string;
  side: 'BUY' | 'SELL';
  quantity: string;
  price: string;
  totalValue: string;
  fee: string;
  createdAt: string;
  baseAsset?: { symbol: string; name: string };
  quoteAsset?: { symbol: string; name: string };
}

export interface TransactionRecord {
  id: string;
  userId: string;
  type: 'DEPOSIT' | 'WITHDRAWAL' | 'BUY' | 'SELL';
  status: string;
  amount: string;
  fee: string;
  referenceId?: string;
  notes?: string;
  createdAt: string;
  asset?: { symbol: string; name: string };
}

export interface LedgerRecord {
  id: string;
  userId: string;
  balanceId: string;
  assetSymbol: string;
  amountChange: string;
  balanceAfter: string;
  referenceType: string;
  referenceId: string;
  createdAt: string;
}

export interface NotificationRecord {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'DEPOSIT' | 'WITHDRAWAL' | 'TRADE' | 'SECURITY' | 'SYSTEM';
  isRead: boolean;
  createdAt: string;
}

export interface PositionItem {
  symbol: string;
  name: string;
  total: string;
  available: string;
  locked: string;
  currentPrice: string;
  avgEntryPrice: string;
  marketValue: string;
  costBasis: string;
  unrealizedPL: string;
  unrealizedPLPercent: string;
  realizedPL: string;
}

export interface PortfolioMetrics {
  totalEstimatedUSDT: string;
  unrealizedProfitLoss?: string;
  realizedProfitLoss?: string;
  netProfitLoss: string;
  tradesCount: number;
  positions?: PositionItem[];
  allocation: {
    symbol: string;
    name: string;
    amount: string;
    valueInUSDT: string;
    percentage: string;
  }[];
  balances: BalanceItem[];
}

export interface PricePoint {
  price: number;
  timestamp: string;
}

export interface CandleBar {
  time: number;
  timestamp: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}
