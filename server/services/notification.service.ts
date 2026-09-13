import { prisma } from '../db/prisma.ts';

export class NotificationService {
  static async create(userId: string, title: string, message: string, type: string = 'SYSTEM', txPrisma = prisma) {
    return await txPrisma.notification.create({
      data: {
        userId,
        title,
        message,
        type,
        isRead: false,
      },
    });
  }

  static async listUserNotifications(userId: string) {
    const notifications = await prisma.notification.findMany({
      where: { userId },
      take: 50,
    });
    const unreadCount = await prisma.notification.count({
      where: { userId, isRead: false },
    });
    return { notifications, unreadCount };
  }

  static async markAsRead(id: string, userId: string) {
    const notif = await prisma.notification.findMany({ where: { userId } });
    const match = notif.find((n) => n.id === id);
    if (!match) return null;
    return await prisma.notification.update({
      where: { id },
      data: { isRead: true },
    });
  }

  static async markAllAsRead(userId: string) {
    return await prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
  }
}
