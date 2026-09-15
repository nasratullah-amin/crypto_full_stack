import { v4 as uuidv4 } from 'uuid';
import { dbStore, DBUser, DBAsset, DBWallet, DBBalance, DBTransaction, DBTrade, DBOrder, DBLedgerEntry, DBNotification, DBPriceHistory } from './memoryStore.ts';
import { logger } from '../logger.ts';

export class MockPrismaClient {
  user = {
    findUnique: async ({ where }: { where: { id?: string; email?: string } }) => {
      if (where.id) return dbStore.users.get(where.id) || null;
      if (where.email) {
        const emailLower = where.email.toLowerCase();
        for (const user of dbStore.users.values()) {
          if (user.email.toLowerCase() === emailLower) return user;
        }
      }
      return null;
    },
    findFirst: async ({ where }: { where?: any } = {}) => {
      for (const user of dbStore.users.values()) {
        if (!where) return user;
        let match = true;
        if (where.id && user.id !== where.id) match = false;
        if (where.email && user.email.toLowerCase() !== where.email.toLowerCase()) match = false;
        if (where.role && user.role !== where.role) match = false;
        if (match) return user;
      }
      return null;
    },
    findMany: async (args: any = {}) => {
      let list = Array.from(dbStore.users.values());
      if (args.where) {
        if (args.where.status) list = list.filter((u) => u.status === args.where.status);
        if (args.where.role) list = list.filter((u) => u.role === args.where.role);
        if (args.where.OR) {
          list = list.filter((u) =>
            args.where.OR.some((clause: any) => {
              if (clause.name?.contains) {
                return u.name.toLowerCase().includes(clause.name.contains.toLowerCase());
              }
              if (clause.email?.contains) {
                return u.email.toLowerCase().includes(clause.email.contains.toLowerCase());
              }
              return false;
            })
          );
        }
      }
      list.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      const skip = args.skip || 0;
      const take = args.take || list.length;
      return list.slice(skip, skip + take);
    },
    create: async ({ data }: { data: any }) => {
      const id = data.id || uuidv4();
      const now = new Date();
      const user: DBUser = {
        id,
        email: data.email.toLowerCase(),
        passwordHash: data.passwordHash,
        name: data.name,
        role: data.role || 'USER',
        status: data.status || 'ACTIVE',
        createdAt: data.createdAt || now,
        updatedAt: now,
      };
      dbStore.users.set(id, user);
      return user;
    },
    update: async ({ where, data }: { where: { id: string }; data: any }) => {
      const user = dbStore.users.get(where.id);
      if (!user) throw new Error(`User not found: ${where.id}`);
      const updated: DBUser = {
        ...user,
        ...data,
        updatedAt: new Date(),
      };
      dbStore.users.set(where.id, updated);
      return updated;
    },
    count: async (args: any = {}) => {
      let list = Array.from(dbStore.users.values());
      if (args.where?.status) list = list.filter((u) => u.status === args.where.status);
      return list.length;
    },
  };

  asset = {
    findUnique: async ({ where }: { where: { id?: string; symbol?: string } }) => {
      if (where.id) return dbStore.assets.get(where.id) || null;
      if (where.symbol) {
        const sym = where.symbol.toUpperCase();
        for (const asset of dbStore.assets.values()) {
          if (asset.symbol.toUpperCase() === sym) return asset;
        }
      }
      return null;
    },
    findFirst: async ({ where }: { where?: any } = {}) => {
      for (const asset of dbStore.assets.values()) {
        if (!where) return asset;
        let match = true;
        if (where.symbol && asset.symbol.toUpperCase() !== where.symbol.toUpperCase()) match = false;
        if (where.id && asset.id !== where.id) match = false;
        if (where.isTradable !== undefined && asset.isTradable !== where.isTradable) match = false;
        if (match) return asset;
      }
      return null;
    },
    findMany: async (args: any = {}) => {
      let list = Array.from(dbStore.assets.values());
      if (args.where?.isTradable !== undefined) {
        list = list.filter((a) => a.isTradable === args.where.isTradable);
      }
      return list;
    },
    create: async ({ data }: { data: any }) => {
      const id = data.id || uuidv4();
      const now = new Date();
      const asset: DBAsset = {
        id,
        symbol: data.symbol.toUpperCase(),
        name: data.name,
        currentPrice: data.currentPrice || '0.00',
        previousPrice: data.previousPrice || data.currentPrice || '0.00',
        change24h: data.change24h || '0.00',
        simulatedVolume: data.simulatedVolume || '0.00',
        isTradable: data.isTradable !== undefined ? data.isTradable : true,
        createdAt: now,
        updatedAt: now,
      };
      dbStore.assets.set(id, asset);
      return asset;
    },
    update: async ({ where, data }: { where: { id: string }; data: any }) => {
      const asset = dbStore.assets.get(where.id);
      if (!asset) throw new Error(`Asset not found: ${where.id}`);
      const updated: DBAsset = {
        ...asset,
        ...data,
        updatedAt: new Date(),
      };
      dbStore.assets.set(where.id, updated);
      return updated;
    },
    count: async () => dbStore.assets.size,
  };

  wallet = {
    findUnique: async ({ where, include }: { where: { userId?: string; id?: string }; include?: any }) => {
      let found: DBWallet | null = null;
      if (where.id) found = dbStore.wallets.get(where.id) || null;
      else if (where.userId) {
        for (const w of dbStore.wallets.values()) {
          if (w.userId === where.userId) {
            found = w;
            break;
          }
        }
      }
      if (!found) return null;
      if (include?.balances) {
        const balances = Array.from(dbStore.balances.values())
          .filter((b) => b.walletId === found!.id)
          .map((b) => {
            const asset = dbStore.assets.get(b.assetId);
            return {
              ...b,
              asset: asset || { symbol: 'UNKNOWN', name: 'Unknown', currentPrice: '0.00' },
            };
          });
        return { ...found, balances };
      }
      return found;
    },
    create: async ({ data }: { data: any }) => {
      const id = data.id || uuidv4();
      const now = new Date();
      const wallet: DBWallet = {
        id,
        userId: data.userId,
        createdAt: now,
        updatedAt: now,
      };
      dbStore.wallets.set(id, wallet);
      return wallet;
    },
  };

  balance = {
    findUnique: async ({ where }: { where: { walletId_assetId?: { walletId: string; assetId: string }; id?: string } }) => {
      if (where.id) return dbStore.balances.get(where.id) || null;
      if (where.walletId_assetId) {
        const { walletId, assetId } = where.walletId_assetId;
        for (const b of dbStore.balances.values()) {
          if (b.walletId === walletId && b.assetId === assetId) return b;
        }
      }
      return null;
    },
    findFirst: async ({ where }: { where?: { walletId?: string; assetId?: string } } = {}) => {
      for (const b of dbStore.balances.values()) {
        if (!where) return b;
        let match = true;
        if (where.walletId && b.walletId !== where.walletId) match = false;
        if (where.assetId && b.assetId !== where.assetId) match = false;
        if (match) return b;
      }
      return null;
    },
    findMany: async ({ where, include }: { where?: any; include?: any } = {}) => {
      let list = Array.from(dbStore.balances.values());
      if (where?.walletId) {
        list = list.filter((b) => b.walletId === where.walletId);
      }
      if (include?.asset) {
        return list.map((b) => ({
          ...b,
          asset: dbStore.assets.get(b.assetId) || { symbol: 'UNKNOWN', name: 'Unknown', currentPrice: '0.00' },
        }));
      }
      return list;
    },
    create: async ({ data }: { data: any }) => {
      const id = data.id || uuidv4();
      const now = new Date();
      const balance: DBBalance = {
        id,
        walletId: data.walletId,
        assetId: data.assetId,
        available: data.available || '0.00000000',
        locked: data.locked || '0.00000000',
        createdAt: now,
        updatedAt: now,
      };
      dbStore.balances.set(id, balance);
      return balance;
    },
    update: async ({ where, data }: { where: { id?: string; walletId_assetId?: { walletId: string; assetId: string } }; data: any }) => {
      let bal: DBBalance | null = null;
      if (where.id) bal = dbStore.balances.get(where.id) || null;
      else if (where.walletId_assetId) {
        for (const b of dbStore.balances.values()) {
          if (b.walletId === where.walletId_assetId.walletId && b.assetId === where.walletId_assetId.assetId) {
            bal = b;
            break;
          }
        }
      }
      if (!bal) throw new Error('Balance record not found');
      const updated: DBBalance = {
        ...bal,
        ...data,
        updatedAt: new Date(),
      };
      dbStore.balances.set(bal.id, updated);
      return updated;
    },
    upsert: async ({ where, create, update }: { where: any; create: any; update: any }) => {
      const existing = await (this as any).balance.findUnique({ where });
      if (existing) {
        return (this as any).balance.update({ where: { id: existing.id }, data: update });
      }
      return (this as any).balance.create({ data: create });
    },
  };

  transaction = {
    findMany: async (args: any = {}) => {
      let list = Array.from(dbStore.transactions.values());
      if (args.where) {
        if (args.where.userId) list = list.filter((t) => t.userId === args.where.userId);
        if (args.where.type) list = list.filter((t) => t.type === args.where.type);
        if (args.where.status) list = list.filter((t) => t.status === args.where.status);
      }
      list.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      if (args.include?.asset) {
        list = list.map((t) => ({
          ...t,
          asset: dbStore.assets.get(t.assetId) || { symbol: 'UNKNOWN', name: 'Unknown' },
        }));
      }
      if (args.include?.user) {
        list = list.map((t: any) => ({
          ...t,
          user: dbStore.users.get(t.userId) || { name: 'Unknown', email: 'unknown' },
        }));
      }
      const skip = args.skip || 0;
      const take = args.take || list.length;
      return list.slice(skip, skip + take);
    },
    create: async ({ data }: { data: any }) => {
      const id = data.id || uuidv4();
      const now = new Date();
      const tx: DBTransaction = {
        id,
        userId: data.userId,
        assetId: data.assetId,
        type: data.type,
        status: data.status || 'COMPLETED',
        amount: data.amount,
        fee: data.fee || '0.00000000',
        referenceId: data.referenceId || null,
        notes: data.notes || null,
        createdAt: now,
        updatedAt: now,
      };
      dbStore.transactions.set(id, tx);
      return tx;
    },
    count: async (args: any = {}) => {
      let list = Array.from(dbStore.transactions.values());
      if (args.where?.userId) list = list.filter((t) => t.userId === args.where.userId);
      if (args.where?.type) list = list.filter((t) => t.type === args.where.type);
      if (args.where?.status) list = list.filter((t) => t.status === args.where.status);
      return list.length;
    },
  };

  trade = {
    findMany: async (args: any = {}) => {
      let list = Array.from(dbStore.trades.values());
      if (args.where?.userId) list = list.filter((t) => t.userId === args.where.userId);
      if (args.where?.baseAssetId) list = list.filter((t) => t.baseAssetId === args.where.baseAssetId);
      list.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      if (args.include?.baseAsset || args.include?.quoteAsset) {
        list = list.map((t) => ({
          ...t,
          baseAsset: dbStore.assets.get(t.baseAssetId) || { symbol: 'BTC', name: 'Bitcoin' },
          quoteAsset: dbStore.assets.get(t.quoteAssetId) || { symbol: 'USDT', name: 'Tether' },
        }));
      }
      const skip = args.skip || 0;
      const take = args.take || list.length;
      return list.slice(skip, skip + take);
    },
    create: async ({ data }: { data: any }) => {
      const id = data.id || uuidv4();
      const now = new Date();
      const trade: DBTrade = {
        id,
        userId: data.userId,
        baseAssetId: data.baseAssetId,
        quoteAssetId: data.quoteAssetId,
        side: data.side,
        quantity: data.quantity,
        price: data.price,
        totalValue: data.totalValue,
        fee: data.fee || '0.00000000',
        createdAt: now,
      };
      dbStore.trades.set(id, trade);
      return trade;
    },
    count: async (args: any = {}) => {
      let list = Array.from(dbStore.trades.values());
      if (args.where?.userId) list = list.filter((t) => t.userId === args.where.userId);
      return list.length;
    },
  };

  order = {
    findUnique: async ({ where }: { where: { id: string } }) => {
      const ord = dbStore.orders.get(where.id);
      if (!ord) return null;
      return {
        ...ord,
        baseAsset: dbStore.assets.get(ord.baseAssetId) || { symbol: 'BTC', name: 'Bitcoin' },
        quoteAsset: dbStore.assets.get(ord.quoteAssetId) || { symbol: 'USDT', name: 'Tether' },
      };
    },
    findFirst: async ({ where }: { where?: any } = {}) => {
      for (const ord of dbStore.orders.values()) {
        if (!where) return ord;
        let match = true;
        if (where.id && ord.id !== where.id) match = false;
        if (where.userId && ord.userId !== where.userId) match = false;
        if (where.status && ord.status !== where.status) match = false;
        if (match) {
          return {
            ...ord,
            baseAsset: dbStore.assets.get(ord.baseAssetId) || { symbol: 'BTC', name: 'Bitcoin' },
            quoteAsset: dbStore.assets.get(ord.quoteAssetId) || { symbol: 'USDT', name: 'Tether' },
          };
        }
      }
      return null;
    },
    findMany: async (args: any = {}) => {
      let list = Array.from(dbStore.orders.values());
      if (args.where?.userId) list = list.filter((o) => o.userId === args.where.userId);
      if (args.where?.baseAssetId) list = list.filter((o) => o.baseAssetId === args.where.baseAssetId);
      if (args.where?.status) {
        if (typeof args.where.status === 'string') {
          list = list.filter((o) => o.status === args.where.status);
        } else if (args.where.status.in && Array.isArray(args.where.status.in)) {
          list = list.filter((o) => args.where.status.in.includes(o.status));
        }
      }
      list.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      if (args.include?.baseAsset || args.include?.quoteAsset) {
        list = list.map((o) => ({
          ...o,
          baseAsset: dbStore.assets.get(o.baseAssetId) || { symbol: 'BTC', name: 'Bitcoin' },
          quoteAsset: dbStore.assets.get(o.quoteAssetId) || { symbol: 'USDT', name: 'Tether' },
        }));
      }
      const skip = args.skip || 0;
      const take = args.take || list.length;
      return list.slice(skip, skip + take);
    },
    create: async ({ data }: { data: any }) => {
      const id = data.id || uuidv4();
      const now = new Date();
      const order: DBOrder = {
        id,
        userId: data.userId,
        baseAssetId: data.baseAssetId,
        quoteAssetId: data.quoteAssetId,
        side: data.side,
        orderType: data.orderType || 'LIMIT',
        limitPrice: data.limitPrice || null,
        quantity: data.quantity,
        filledQuantity: data.filledQuantity || '0.00000000',
        remainingQuantity: data.remainingQuantity || data.quantity,
        status: data.status || 'OPEN',
        totalValue: data.totalValue,
        fee: data.fee,
        averageExecutionPrice: data.averageExecutionPrice,
        createdAt: now,
        updatedAt: now,
      };
      dbStore.orders.set(id, order);
      return {
        ...order,
        baseAsset: dbStore.assets.get(order.baseAssetId) || { symbol: 'BTC', name: 'Bitcoin' },
        quoteAsset: dbStore.assets.get(order.quoteAssetId) || { symbol: 'USDT', name: 'Tether' },
      };
    },
    update: async ({ where, data }: { where: { id: string }; data: any }) => {
      const existing = dbStore.orders.get(where.id);
      if (!existing) throw new Error(`Order not found: ${where.id}`);
      const updated: DBOrder = {
        ...existing,
        ...data,
        updatedAt: new Date(),
      };
      dbStore.orders.set(where.id, updated);
      return {
        ...updated,
        baseAsset: dbStore.assets.get(updated.baseAssetId) || { symbol: 'BTC', name: 'Bitcoin' },
        quoteAsset: dbStore.assets.get(updated.quoteAssetId) || { symbol: 'USDT', name: 'Tether' },
      };
    },
    count: async (args: any = {}) => {
      let list = Array.from(dbStore.orders.values());
      if (args.where?.userId) list = list.filter((o) => o.userId === args.where.userId);
      if (args.where?.status) {
        if (typeof args.where.status === 'string') {
          list = list.filter((o) => o.status === args.where.status);
        } else if (args.where.status.in && Array.isArray(args.where.status.in)) {
          list = list.filter((o) => args.where.status.in.includes(o.status));
        }
      }
      return list.length;
    },
  };

  ledgerEntry = {
    findMany: async (args: any = {}) => {
      let list = Array.from(dbStore.ledgerEntries.values());
      if (args.where) {
        if (args.where.userId) list = list.filter((l) => l.userId === args.where.userId);
        if (args.where.assetSymbol) list = list.filter((l) => l.assetSymbol === args.where.assetSymbol);
        if (args.where.referenceType) list = list.filter((l) => l.referenceType === args.where.referenceType);
      }
      list.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      const skip = args.skip || 0;
      const take = args.take || list.length;
      return list.slice(skip, skip + take);
    },
    create: async ({ data }: { data: any }) => {
      const id = data.id || uuidv4();
      const now = new Date();
      const entry: DBLedgerEntry = {
        id,
        userId: data.userId,
        balanceId: data.balanceId,
        assetSymbol: data.assetSymbol,
        amountChange: data.amountChange,
        balanceAfter: data.balanceAfter,
        referenceType: data.referenceType,
        referenceId: data.referenceId,
        createdAt: now,
      };
      dbStore.ledgerEntries.set(id, entry);
      return entry;
    },
    count: async (args: any = {}) => {
      let list = Array.from(dbStore.ledgerEntries.values());
      if (args.where?.userId) list = list.filter((l) => l.userId === args.where.userId);
      if (args.where?.assetSymbol) list = list.filter((l) => l.assetSymbol === args.where.assetSymbol);
      if (args.where?.referenceType) list = list.filter((l) => l.referenceType === args.where.referenceType);
      return list.length;
    },
  };

  notification = {
    findMany: async (args: any = {}) => {
      let list = Array.from(dbStore.notifications.values());
      if (args.where?.userId) list = list.filter((n) => n.userId === args.where.userId);
      if (args.where?.isRead !== undefined) list = list.filter((n) => n.isRead === args.where.isRead);
      list.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      const skip = args.skip || 0;
      const take = args.take || list.length;
      return list.slice(skip, skip + take);
    },
    create: async ({ data }: { data: any }) => {
      const id = data.id || uuidv4();
      const now = new Date();
      const notif: DBNotification = {
        id,
        userId: data.userId,
        title: data.title,
        message: data.message,
        type: data.type || 'SYSTEM',
        isRead: data.isRead || false,
        createdAt: now,
      };
      dbStore.notifications.set(id, notif);
      return notif;
    },
    update: async ({ where, data }: { where: { id: string }; data: any }) => {
      const notif = dbStore.notifications.get(where.id);
      if (!notif) throw new Error(`Notification not found: ${where.id}`);
      const updated = { ...notif, ...data };
      dbStore.notifications.set(where.id, updated);
      return updated;
    },
    updateMany: async ({ where, data }: { where: { userId: string; isRead?: boolean }; data: any }) => {
      let count = 0;
      for (const notif of dbStore.notifications.values()) {
        if (notif.userId === where.userId) {
          if (where.isRead === undefined || notif.isRead === where.isRead) {
            dbStore.notifications.set(notif.id, { ...notif, ...data });
            count++;
          }
        }
      }
      return { count };
    },
    count: async (args: any = {}) => {
      let list = Array.from(dbStore.notifications.values());
      if (args.where?.userId) list = list.filter((n) => n.userId === args.where.userId);
      if (args.where?.isRead !== undefined) list = list.filter((n) => n.isRead === args.where.isRead);
      return list.length;
    },
  };

  priceHistory = {
    findMany: async (args: any = {}) => {
      let list = Array.from(dbStore.priceHistories.values());
      if (args.where?.assetId) list = list.filter((p) => p.assetId === args.where.assetId);
      list.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
      const skip = args.skip || 0;
      const take = args.take || list.length;
      return list.slice(skip, skip + take);
    },
    count: async (args: any = {}) => {
      let list = Array.from(dbStore.priceHistories.values());
      if (args.where?.assetId) list = list.filter((p) => p.assetId === args.where.assetId);
      return list.length;
    },
    create: async ({ data }: { data: any }) => {
      const id = data.id || uuidv4();
      const item: DBPriceHistory = {
        id,
        assetId: data.assetId,
        price: data.price,
        timestamp: data.timestamp || new Date(),
      };
      dbStore.priceHistories.set(id, item);
      return item;
    },
  };

  position = {
    findUnique: async ({ where }: { where: { id: string } }) => {
      return dbStore.positions.get(where.id) || null;
    },
    findFirst: async (args: any = {}) => {
      let list = Array.from(dbStore.positions.values());
      if (args.where) {
        if (args.where.id) list = list.filter((p) => p.id === args.where.id);
        if (args.where.userId) list = list.filter((p) => p.userId === args.where.userId);
        if (args.where.symbol) list = list.filter((p) => p.symbol === args.where.symbol);
        if (args.where.status) {
          if (typeof args.where.status === 'string') {
            list = list.filter((p) => p.status === args.where.status);
          } else if (args.where.status.in && Array.isArray(args.where.status.in)) {
            list = list.filter((p) => args.where.status.in.includes(p.status));
          }
        }
      }
      return list[0] || null;
    },
    findMany: async (args: any = {}) => {
      let list = Array.from(dbStore.positions.values());
      if (args.where) {
        if (args.where.id) list = list.filter((p) => p.id === args.where.id);
        if (args.where.userId) list = list.filter((p) => p.userId === args.where.userId);
        if (args.where.symbol) list = list.filter((p) => p.symbol === args.where.symbol);
        if (args.where.status) {
          if (typeof args.where.status === 'string') {
            list = list.filter((p) => p.status === args.where.status);
          } else if (args.where.status.in && Array.isArray(args.where.status.in)) {
            list = list.filter((p) => args.where.status.in.includes(p.status));
          }
        }
      }
      list.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      const skip = args.skip || 0;
      const take = args.take || list.length;
      return list.slice(skip, skip + take);
    },
    create: async ({ data }: { data: any }) => {
      const id = data.id || uuidv4();
      const now = new Date();
      const pos: any = {
        id,
        userId: data.userId,
        symbol: data.symbol,
        side: data.side,
        quantity: data.quantity,
        entryPrice: data.entryPrice,
        currentPrice: data.currentPrice || data.entryPrice,
        margin: data.margin,
        leverage: data.leverage || 1,
        liquidationPrice: data.liquidationPrice || null,
        unrealizedPnl: data.unrealizedPnl || '0.00',
        unrealizedPnlPercent: data.unrealizedPnlPercent || '0.00',
        realizedPnl: data.realizedPnl || '0.00',
        tpPrice: data.tpPrice || null,
        slPrice: data.slPrice || null,
        status: data.status || 'OPEN',
        closePrice: data.closePrice || null,
        closedAt: data.closedAt || null,
        createdAt: now,
        updatedAt: now,
      };
      dbStore.positions.set(id, pos);
      return pos;
    },
    update: async ({ where, data }: { where: { id: string }; data: any }) => {
      const existing = dbStore.positions.get(where.id);
      if (!existing) throw new Error(`Position not found: ${where.id}`);
      const updated = {
        ...existing,
        ...data,
        updatedAt: new Date(),
      };
      dbStore.positions.set(where.id, updated);
      return updated;
    },
    count: async (args: any = {}) => {
      let list = Array.from(dbStore.positions.values());
      if (args.where?.userId) list = list.filter((p) => p.userId === args.where.userId);
      if (args.where?.status) {
        if (typeof args.where.status === 'string') {
          list = list.filter((p) => p.status === args.where.status);
        } else if (args.where.status.in && Array.isArray(args.where.status.in)) {
          list = list.filter((p) => args.where.status.in.includes(p.status));
        }
      }
      return list.length;
    },
  };

  async $transaction<T>(callback: (tx: MockPrismaClient) => Promise<T>): Promise<T> {
    // In-memory atomic execution
    return await callback(this);
  }

  async $connect() {
    return true;
  }

  async $disconnect() {
    return true;
  }
}

export const prisma = new MockPrismaClient();

export async function connectDB() {
  logger.info('Connected to In-Memory High-Performance Simulated Database Engine');
}

export async function disconnectDB() {
  logger.info('Disconnected simulated database');
}
