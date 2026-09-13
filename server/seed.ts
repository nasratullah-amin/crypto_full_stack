import { prisma } from './db/prisma.ts';
import { HashUtil } from './utils/hash.ts';
import { WalletService } from './services/wallet.service.ts';
import { logger } from './logger.ts';

export async function seedDatabase() {
  try {
    // 1. Seed Assets if not exist
    const defaultAssets = [
      {
        id: 'a1111111-1111-1111-1111-111111111111',
        symbol: 'BTC',
        name: 'Bitcoin',
        currentPrice: '78000.00',
        previousPrice: '79500.00',
        change24h: '-1.88',
        simulatedVolume: '1425000.00',
        isTradable: true,
      },
      {
        id: 'a2222222-2222-2222-2222-222222222222',
        symbol: 'ETH',
        name: 'Ethereum',
        currentPrice: '2600.00',
        previousPrice: '2550.00',
        change24h: '1.96',
        simulatedVolume: '890000.00',
        isTradable: true,
      },
      {
        id: 'a3333333-3333-3333-3333-333333333333',
        symbol: 'SOL',
        name: 'Solana',
        currentPrice: '145.50',
        previousPrice: '141.20',
        change24h: '3.04',
        simulatedVolume: '450000.00',
        isTradable: true,
      },
      {
        id: 'a4444444-4444-4444-4444-444444444444',
        symbol: 'USDT',
        name: 'Tether USD',
        currentPrice: '1.00',
        previousPrice: '1.00',
        change24h: '0.00',
        simulatedVolume: '5000000.00',
        isTradable: true,
      },
      {
        id: 'a5555555-5555-5555-5555-555555555555',
        symbol: 'AVAX',
        name: 'Avalanche',
        currentPrice: '28.40',
        previousPrice: '27.90',
        change24h: '1.79',
        simulatedVolume: '210000.00',
        isTradable: true,
      },
      {
        id: 'a6666666-6666-6666-6666-666666666666',
        symbol: 'ADA',
        name: 'Cardano',
        currentPrice: '0.38',
        previousPrice: '0.39',
        change24h: '-2.56',
        simulatedVolume: '180000.00',
        isTradable: true,
      },
      {
        id: 'a7777777-7777-7777-7777-777777777777',
        symbol: 'BNB',
        name: 'BNB',
        currentPrice: '580.00',
        previousPrice: '575.00',
        change24h: '0.87',
        simulatedVolume: '320000.00',
        isTradable: true,
      },
      {
        id: 'a8888888-8888-8888-8888-888888888888',
        symbol: 'DOT',
        name: 'Polkadot',
        currentPrice: '4.80',
        previousPrice: '4.70',
        change24h: '2.13',
        simulatedVolume: '140000.00',
        isTradable: true,
      },
    ];

    for (const item of defaultAssets) {
      const existing = await prisma.asset.findUnique({ where: { symbol: item.symbol } });
      if (!existing) {
        await prisma.asset.create({ data: item });
      }
    }

    // 2. Dedicated KHAN EXCHANGE Admin Account (Requirement #37)
    const khanAdminEmail = 'admin@khanexchange.com';
    const khanAdminPass = 'KhanExchange_Admin_2026!Secure';
    const khanAdminPassHash = await HashUtil.hashPassword(khanAdminPass);

    const existingKhanAdmin = await prisma.user.findUnique({ where: { email: khanAdminEmail } });
    if (!existingKhanAdmin) {
      const adminUser = await prisma.user.create({
        data: {
          email: khanAdminEmail,
          passwordHash: khanAdminPassHash,
          name: 'Khan Exchange Admin',
          role: 'ADMIN',
          status: 'ACTIVE',
        },
      });
      await WalletService.getOrCreateWallet(adminUser.id);
      logger.info('Configured dedicated Khan Exchange administrator account');
    } else {
      // Idempotent rotation / update
      await prisma.user.update({
        where: { id: existingKhanAdmin.id },
        data: {
          role: 'ADMIN',
          status: 'ACTIVE',
          passwordHash: khanAdminPassHash,
        },
      });
      await WalletService.getOrCreateWallet(existingKhanAdmin.id);
      logger.info('Verified and updated dedicated Khan Exchange administrator account');
    }

    // 3. Test demo accounts for test suite backward-compatibility
    const adminEmail = 'admin@exchange.sim';
    const demoEmail = 'trader@exchange.sim';

    const existingAdmin = await prisma.user.findUnique({ where: { email: adminEmail } });
    if (!existingAdmin) {
      const adminPassHash = await HashUtil.hashPassword('Admin123!Secure');
      const adminUser = await prisma.user.create({
        data: {
          email: adminEmail,
          passwordHash: adminPassHash,
          name: 'Institutional Compliance Officer',
          role: 'ADMIN',
          status: 'ACTIVE',
        },
      });
      await WalletService.getOrCreateWallet(adminUser.id);
    }

    const existingTrader = await prisma.user.findUnique({ where: { email: demoEmail } });
    if (!existingTrader) {
      const traderPassHash = await HashUtil.hashPassword('Trader123!Demo');
      const traderUser = await prisma.user.create({
        data: {
          email: demoEmail,
          passwordHash: traderPassHash,
          name: 'Pro Algorithmic Trader',
          role: 'USER',
          status: 'ACTIVE',
        },
      });
      await WalletService.getOrCreateWallet(traderUser.id);
    }

    logger.info('Database seed completed successfully');
  } catch (err) {
    logger.error({ err }, 'Error during database seed');
  }
}
