import { prisma } from '../db/prisma.ts';
import { FinancialMath } from '../utils/math.ts';
import { AppError } from '../utils/response.ts';
import { LedgerService } from './ledger.service.ts';
import { NotificationService } from './notification.service.ts';
import { config } from '../config.ts';

export class WalletService {
  static async getOrCreateWallet(userId: string, txPrisma = prisma) {
    let wallet = await txPrisma.wallet.findUnique({
      where: { userId },
      include: { balances: true },
    });

    if (!wallet) {
      wallet = await txPrisma.wallet.create({
        data: { userId },
      });

      // Initialize default zero balances for all assets
      const assets = await txPrisma.asset.findMany();
      for (const asset of assets) {
        // Initial simulated starter balance of 10,000 USDT for new users to test trading immediately
        const initialAmount = asset.symbol === 'USDT' ? '10000.00000000' : '0.00000000';
        const bal = await txPrisma.balance.create({
          data: {
            walletId: wallet.id,
            assetId: asset.id,
            available: initialAmount,
            locked: '0.00000000',
          },
        });

        if (asset.symbol === 'USDT') {
          await LedgerService.recordEntry(
            {
              userId,
              balanceId: bal.id,
              assetSymbol: 'USDT',
              amountChange: initialAmount,
              balanceAfter: initialAmount,
              referenceType: 'WELCOME_BONUS',
              referenceId: wallet.id,
            },
            txPrisma
          );
        }
      }

      wallet = await txPrisma.wallet.findUnique({
        where: { userId },
        include: { balances: true },
      });
    }

    return wallet;
  }

  static async getWalletOverview(userId: string) {
    const wallet = await this.getOrCreateWallet(userId);
    const balances = await prisma.balance.findMany({
      where: { walletId: wallet!.id },
      include: { asset: true },
    });

    let totalEstimatedUSDT = '0.00';

    const formattedBalances = balances.map((b: any) => {
      const asset = b.asset;
      const price = asset.currentPrice || '0.00';
      const available = b.available;
      const locked = b.locked;
      const totalAmount = FinancialMath.add(available, locked);
      const valueInUSDT =
        asset.symbol === 'USDT'
          ? totalAmount
          : FinancialMath.multiply(totalAmount, price);

      totalEstimatedUSDT = FinancialMath.add(totalEstimatedUSDT, valueInUSDT);

      return {
        id: b.id,
        assetId: asset.id,
        symbol: asset.symbol,
        name: asset.name,
        available,
        locked,
        total: totalAmount,
        price,
        valueInUSDT: FinancialMath.formatCurrency(valueInUSDT, 2),
      };
    });

    return {
      walletId: wallet!.id,
      totalEstimatedUSDT: FinancialMath.formatCurrency(totalEstimatedUSDT, 2),
      balances: formattedBalances,
    };
  }

  static async deposit(userId: string, symbol: string, amount: string, notes?: string) {
    if (!FinancialMath.isPositive(amount)) {
      throw new AppError('INVALID_AMOUNT', 'Deposit amount must be positive', 400);
    }
    if (FinancialMath.greaterThan(amount, config.MAX_DEPOSIT_LIMIT)) {
      throw new AppError('LIMIT_EXCEEDED', `Deposit exceeds maximum limit of ${config.MAX_DEPOSIT_LIMIT}`, 400);
    }

    return await prisma.$transaction(async (tx) => {
      const asset = await tx.asset.findUnique({ where: { symbol: symbol.toUpperCase() } });
      if (!asset) throw new AppError('ASSET_NOT_FOUND', 'Specified asset does not exist', 404);

      const wallet = await this.getOrCreateWallet(userId, tx);
      let balance = await tx.balance.findUnique({
        where: { walletId_assetId: { walletId: wallet!.id, assetId: asset.id } },
      });

      if (!balance) {
        balance = await tx.balance.create({
          data: {
            walletId: wallet!.id,
            assetId: asset.id,
            available: '0.00000000',
            locked: '0.00000000',
          },
        });
      }

      const newAvailable = FinancialMath.add(balance.available, amount);

      const updatedBalance = await tx.balance.update({
        where: { id: balance.id },
        data: { available: newAvailable },
      });

      const transaction = await tx.transaction.create({
        data: {
          userId,
          assetId: asset.id,
          type: 'DEPOSIT',
          status: 'COMPLETED',
          amount,
          fee: '0.00000000',
          notes: notes || 'Simulated fast deposit',
        },
      });

      await LedgerService.recordEntry(
        {
          userId,
          balanceId: updatedBalance.id,
          assetSymbol: asset.symbol,
          amountChange: amount,
          balanceAfter: newAvailable,
          referenceType: 'DEPOSIT',
          referenceId: transaction.id,
        },
        tx
      );

      await NotificationService.create(
        userId,
        'Deposit Confirmed',
        `Successfully credited +${amount} ${asset.symbol} to your simulated wallet.`,
        'DEPOSIT',
        tx
      );

      return {
        transaction,
        balance: updatedBalance,
      };
    });
  }

  static async withdraw(userId: string, symbol: string, amount: string, destinationAddress: string) {
    if (!FinancialMath.isPositive(amount)) {
      throw new AppError('INVALID_AMOUNT', 'Withdrawal amount must be positive', 400);
    }

    return await prisma.$transaction(async (tx) => {
      const asset = await tx.asset.findUnique({ where: { symbol: symbol.toUpperCase() } });
      if (!asset) throw new AppError('ASSET_NOT_FOUND', 'Specified asset does not exist', 404);

      const wallet = await this.getOrCreateWallet(userId, tx);
      const balance = await tx.balance.findUnique({
        where: { walletId_assetId: { walletId: wallet!.id, assetId: asset.id } },
      });

      if (!balance || FinancialMath.lessThan(balance.available, amount)) {
        throw new AppError('INSUFFICIENT_FUNDS', `Insufficient available ${symbol} balance`, 400);
      }

      const newAvailable = FinancialMath.subtract(balance.available, amount);

      const updatedBalance = await tx.balance.update({
        where: { id: balance.id },
        data: { available: newAvailable },
      });

      const transaction = await tx.transaction.create({
        data: {
          userId,
          assetId: asset.id,
          type: 'WITHDRAWAL',
          status: 'COMPLETED',
          amount,
          fee: '0.00000000',
          notes: `Simulated withdrawal to ${destinationAddress.substring(0, 10)}...`,
        },
      });

      await LedgerService.recordEntry(
        {
          userId,
          balanceId: updatedBalance.id,
          assetSymbol: asset.symbol,
          amountChange: `-${amount}`,
          balanceAfter: newAvailable,
          referenceType: 'WITHDRAWAL',
          referenceId: transaction.id,
        },
        tx
      );

      await NotificationService.create(
        userId,
        'Withdrawal Processed',
        `Transferred -${amount} ${asset.symbol} to ${destinationAddress}.`,
        'WITHDRAWAL',
        tx
      );

      return {
        transaction,
        balance: updatedBalance,
      };
    });
  }
}
