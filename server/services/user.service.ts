import { prisma } from '../db/prisma.ts';
import { HashUtil } from '../utils/hash.ts';
import { AppError } from '../utils/response.ts';

export class UserService {
  static async getProfile(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });
    if (!user) throw new AppError('USER_NOT_FOUND', 'User does not exist', 404);

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      status: user.status,
      createdAt: user.createdAt,
    };
  }

  static async updateProfile(userId: string, name: string) {
    const updated = await prisma.user.update({
      where: { id: userId },
      data: { name },
    });

    return {
      id: updated.id,
      email: updated.email,
      name: updated.name,
      role: updated.role,
      status: updated.status,
    };
  }

  static async changePassword(userId: string, currentPass: string, newPass: string) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new AppError('USER_NOT_FOUND', 'User does not exist', 404);

    const match = await HashUtil.verifyPassword(currentPass, user.passwordHash);
    if (!match) {
      throw new AppError('INVALID_PASSWORD', 'Current password entered is incorrect', 400);
    }

    const newHash = await HashUtil.hashPassword(newPass);
    await prisma.user.update({
      where: { id: userId },
      data: { passwordHash: newHash },
    });

    return { success: true };
  }
}
