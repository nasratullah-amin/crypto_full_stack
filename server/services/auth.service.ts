import { prisma } from '../db/prisma.ts';
import { HashUtil } from '../utils/hash.ts';
import { JwtUtil } from '../utils/jwt.ts';
import { AppError } from '../utils/response.ts';
import { WalletService } from './wallet.service.ts';
import { NotificationService } from './notification.service.ts';

export class AuthService {
  static async register(email: string, password: string, name: string) {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new AppError('EMAIL_TAKEN', 'An account with this email address already exists', 409);
    }

    const passwordHash = await HashUtil.hashPassword(password);
    const userCount = await prisma.user.count();
    // First user becomes ADMIN automatically
    const role = userCount === 0 ? 'ADMIN' : 'USER';

    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        name,
        role,
        status: 'ACTIVE',
      },
    });

    // Initialize user wallet with simulated starter funds
    await WalletService.getOrCreateWallet(user.id);

    await NotificationService.create(
      user.id,
      'Welcome to Secure Crypto Simulator',
      `Your educational account has been created with 10,000 simulated USDT demo balance. Role: ${role}.`,
      'SYSTEM'
    );

    const token = JwtUtil.generateToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        status: user.status,
      },
      token,
    };
  }

  static async login(email: string, password: string) {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      throw new AppError('INVALID_CREDENTIALS', 'Invalid email or password provided', 401);
    }

    if (user.status === 'SUSPENDED') {
      throw new AppError('ACCOUNT_SUSPENDED', 'Your account has been suspended by administration', 403);
    }

    const isValid = await HashUtil.verifyPassword(password, user.passwordHash);
    if (!isValid) {
      throw new AppError('INVALID_CREDENTIALS', 'Invalid email or password provided', 401);
    }

    // Ensure wallet exists
    await WalletService.getOrCreateWallet(user.id);

    const token = JwtUtil.generateToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        status: user.status,
      },
      token,
    };
  }
}
