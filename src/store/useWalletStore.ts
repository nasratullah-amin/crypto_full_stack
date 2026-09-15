import { create } from 'zustand';
import {
  WalletOverview,
  TradeRecord,
  TransactionRecord,
  LedgerRecord,
  PortfolioMetrics,
  OrderRecord,
  PositionRecord,
} from '../types/index.ts';
import { api } from '../api/client.ts';

interface WalletState {
  wallet: WalletOverview | null;
  trades: TradeRecord[];
  openOrders: OrderRecord[];
  positions: PositionRecord[];
  transactions: TransactionRecord[];
  ledger: LedgerRecord[];
  portfolio: PortfolioMetrics | null;
  loading: boolean;
  depositModalOpen: boolean;
  withdrawModalOpen: boolean;
  selectedAssetForAction: string;
  setDepositModalOpen: (open: boolean, symbol?: string) => void;
  setWithdrawModalOpen: (open: boolean, symbol?: string) => void;
  fetchWallet: () => Promise<void>;
  fetchTrades: () => Promise<void>;
  fetchOpenOrders: (symbol?: string) => Promise<void>;
  fetchPositions: (symbol?: string, status?: string) => Promise<void>;
  cancelOrder: (orderId: string) => Promise<void>;
  openPosition: (params: {
    symbol: string;
    side: 'LONG' | 'SHORT';
    quantity: string;
    leverage?: number;
    tpPrice?: string;
    slPrice?: string;
    orderType?: 'MARKET' | 'LIMIT';
    limitPrice?: string;
  }) => Promise<any>;
  closePosition: (positionId: string, closeQuantity?: string) => Promise<any>;
  updateTPSL: (positionId: string, tpPrice?: string | null, slPrice?: string | null) => Promise<any>;
  fetchTransactions: (type?: string) => Promise<void>;
  fetchLedger: () => Promise<void>;
  fetchPortfolio: () => Promise<void>;
  deposit: (symbol: string, amount: string, notes?: string) => Promise<void>;
  withdraw: (symbol: string, amount: string, address: string) => Promise<void>;
  executeTrade: (
    symbol: string,
    side: 'BUY' | 'SELL',
    quantity: string,
    orderType?: 'MARKET' | 'LIMIT',
    limitPrice?: string
  ) => Promise<any>;
}

export const useWalletStore = create<WalletState>((set, get) => ({
  wallet: null,
  trades: [],
  openOrders: [],
  positions: [],
  transactions: [],
  ledger: [],
  portfolio: null,
  loading: false,
  depositModalOpen: false,
  withdrawModalOpen: false,
  selectedAssetForAction: 'USDT',

  setDepositModalOpen: (open, symbol = 'USDT') =>
    set({ depositModalOpen: open, selectedAssetForAction: symbol }),

  setWithdrawModalOpen: (open, symbol = 'BTC') =>
    set({ withdrawModalOpen: open, selectedAssetForAction: symbol }),

  fetchWallet: async () => {
    try {
      set({ loading: true });
      const res = await api.get('/wallet');
      set({ wallet: res.data.data, loading: false });
    } catch {
      set({ loading: false });
    }
  },

  fetchTrades: async () => {
    try {
      const res = await api.get('/trade/history?limit=30');
      set({ trades: res.data?.data?.trades || [] });
    } catch (err) {
      console.error(err);
    }
  },

  fetchOpenOrders: async (symbol?: string) => {
    try {
      const url = symbol ? `/trade/orders/open?symbol=${symbol}` : '/trade/orders/open';
      const res = await api.get(url);
      set({ openOrders: res.data?.data?.orders || [] });
    } catch (err) {
      console.error('Failed to fetch open orders', err);
    }
  },

  fetchPositions: async (symbol?: string, status: string = 'ALL') => {
    try {
      let url = `/positions?status=${status}`;
      if (symbol) url += `&symbol=${symbol}`;
      const res = await api.get(url);
      set({ positions: res.data?.data?.positions || [] });
    } catch (err) {
      console.error('Failed to fetch positions', err);
    }
  },

  openPosition: async (params) => {
    const res = await api.post('/positions', params);
    await get().fetchPositions();
    await get().fetchWallet();
    await get().fetchPortfolio();
    await get().fetchTrades();
    return res.data?.data?.position;
  },

  closePosition: async (positionId: string, closeQuantity?: string) => {
    const res = await api.post(`/positions/${positionId}/close`, { closeQuantity });
    await get().fetchPositions();
    await get().fetchWallet();
    await get().fetchPortfolio();
    await get().fetchTrades();
    return res.data?.data;
  },

  updateTPSL: async (positionId: string, tpPrice?: string | null, slPrice?: string | null) => {
    const res = await api.post(`/positions/${positionId}/tpsl`, { tpPrice, slPrice });
    await get().fetchPositions();
    return res.data?.data?.position;
  },

  cancelOrder: async (orderId: string) => {
    await api.post(`/trade/orders/${orderId}/cancel`);
    await get().fetchOpenOrders();
    await get().fetchWallet();
    await get().fetchLedger();
  },

  fetchTransactions: async (type?: string) => {
    try {
      const url = type ? `/transactions?type=${type}&limit=30` : '/transactions?limit=30';
      const res = await api.get(url);
      set({ transactions: res.data?.data?.transactions || [] });
    } catch (err) {
      console.error(err);
    }
  },

  fetchLedger: async () => {
    try {
      const res = await api.get('/wallet/ledger?limit=30');
      set({ ledger: res.data?.data?.entries || [] });
    } catch (err) {
      console.error(err);
    }
  },

  fetchPortfolio: async () => {
    try {
      const res = await api.get('/portfolio');
      set({ portfolio: res.data?.data || null });
    } catch (err) {
      console.error(err);
    }
  },

  deposit: async (symbol: string, amount: string, notes?: string) => {
    await api.post('/wallet/deposit', { symbol, amount, notes });
    await get().fetchWallet();
    await get().fetchTransactions();
    await get().fetchLedger();
  },

  withdraw: async (symbol: string, amount: string, destinationAddress: string) => {
    await api.post('/wallet/withdraw', { symbol, amount, destinationAddress });
    await get().fetchWallet();
    await get().fetchTransactions();
    await get().fetchLedger();
  },

  executeTrade: async (
    symbol: string,
    side: 'BUY' | 'SELL',
    quantity: string,
    orderType: 'MARKET' | 'LIMIT' = 'MARKET',
    limitPrice?: string
  ) => {
    const res = await api.post('/trade/execute', { symbol, side, quantity, orderType, limitPrice });
    await get().fetchWallet();
    await get().fetchTrades();
    await get().fetchOpenOrders();
    await get().fetchTransactions();
    await get().fetchLedger();
    await get().fetchPortfolio();
    return res.data.data;
  },
}));
