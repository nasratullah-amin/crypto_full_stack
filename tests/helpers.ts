import request from 'supertest';
import { createApp } from '../server/app.ts';
import { seedDatabase } from '../server/seed.ts';
import { prisma } from '../server/db/prisma.ts';

export const app = createApp();

export async function setupTestEnvironment() {
  await seedDatabase();
}

export function extractCookie(res: request.Response, cookieName = 'auth_token'): string {
  const cookies = res.headers['set-cookie'];
  if (!cookies) return '';
  const cookieStr = Array.isArray(cookies) ? cookies.join('; ') : cookies;
  const match = cookieStr.match(new RegExp(`${cookieName}=([^;]+)`));
  return match ? `${cookieName}=${match[1]}` : '';
}
