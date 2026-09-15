import { v4 as uuidv4 } from 'uuid';

export interface DBUser {
  id: string;
  email: string;
  passwordHash: string;
  name: string;
  role: 'USER' | 'ADMIN';
  status: 'ACTIVE' | 'SUSPENDED';
  createdAt: Date;
  updatedAt: Date;
}

export interface DBAsset {
  id: string;
  symbol: string;
  name: string;
  currentPrice: string;
  previousPrice: string;
  change24h: string;
  simulatedVolume: string;
  isTradable: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface DBWallet {
  id: string;
  userId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface DBBalance {
  id: string;
  walletId: string;
  assetId: string;
  available: string;
  locked: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface DBTransaction {
  id: string;
  userId: string;
  assetId: string;
  type: string;
  status: string;
  amount: string;
  fee: string;
  referenceId?: string | null;
  notes?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface DBTrade {
  id: string;
  userId: string;
  baseAssetId: string;
  quoteAssetId: string;
  side: 'BUY' | 'SELL';
  quantity: string;
  price: string;
  totalValue: string;
  fee: string;
  createdAt: Date;
  baseAsset?: DBAsset | { symbol: string; name: string };
  quoteAsset?: DBAsset | { symbol: string; name: string };
}

export interface DBOrder {
  id: string;
  userId: string;
  baseAssetId: string;
  quoteAssetId: string;
  side: 'BUY' | 'SELL';
  orderType: 'MARKET' | 'LIMIT';
  limitPrice?: string | null;
  quantity: string;
  filledQuantity: string;
  remainingQuantity: string;
  status: 'NEW' | 'OPEN' | 'PARTIALLY_FILLED' | 'FILLED' | 'CANCELLED' | 'REJECTED';
  totalValue?: string;
  fee?: string;
  averageExecutionPrice?: string;
  createdAt: Date;
  updatedAt: Date;
  baseAsset?: DBAsset | { symbol: string; name: string };
  quoteAsset?: DBAsset | { symbol: string; name: string };
}

export interface DBLedgerEntry {
  id: string;
  userId: string;
  balanceId: string;
  assetSymbol: string;
  amountChange: string;
  balanceAfter: string;
  referenceType: string;
  referenceId: string;
  createdAt: Date;
}

export interface DBNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  createdAt: Date;
}

export interface DBPriceHistory {
  id: string;
  assetId: string;
  price: string;
  timestamp: Date;
}

export interface DBPosition {
  id: string;
  userId: string;
  symbol: string;
  side: 'LONG' | 'SHORT';
  quantity: string;
  entryPrice: string;
  currentPrice: string;
  margin: string;
  leverage: number;
  liquidationPrice?: string | null;
  unrealizedPnl: string;
  unrealizedPnlPercent: string;
  realizedPnl: string;
  tpPrice?: string | null;
  slPrice?: string | null;
  status: 'OPEN' | 'CLOSED' | 'PARTIALLY_CLOSED';
  closePrice?: string | null;
  closedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

class MemoryDatabase {
  public users: Map<string, DBUser> = new Map();
  public assets: Map<string, DBAsset> = new Map();
  public wallets: Map<string, DBWallet> = new Map();
  public balances: Map<string, DBBalance> = new Map();
  public transactions: Map<string, DBTransaction> = new Map();
  public trades: Map<string, DBTrade> = new Map();
  public ledgerEntries: Map<string, DBLedgerEntry> = new Map();
  public notifications: Map<string, DBNotification> = new Map();
  public priceHistories: Map<string, DBPriceHistory> = new Map();
  public orders: Map<string, DBOrder> = new Map();
  public positions: Map<string, DBPosition> = new Map();

  // Helper clear
  clear() {
    this.users.clear();
    this.assets.clear();
    this.wallets.clear();
    this.balances.clear();
    this.transactions.clear();
    this.trades.clear();
    this.orders.clear();
    this.positions.clear();
    this.ledgerEntries.clear();
    this.notifications.clear();
    this.priceHistories.clear();
  }
}

export const dbStore = new MemoryDatabase();
