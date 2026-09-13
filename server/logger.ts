import pino from 'pino';
import { config } from './config.ts';

export const logger = pino({
  level: config.NODE_ENV === 'test' ? 'silent' : (process.env.LOG_LEVEL || 'info'),
  transport: config.NODE_ENV !== 'production' && config.NODE_ENV !== 'test'
    ? {
        target: 'pino-pretty',
        options: {
          colorize: true,
          ignore: 'pid,hostname',
          translateTime: 'SYS:standard',
        },
      }
    : undefined,
  base: {
    service: 'secure-crypto-exchange-simulator',
  },
  redact: ['req.headers.cookie', 'req.headers.authorization', 'password', 'passwordHash', 'token'],
});
