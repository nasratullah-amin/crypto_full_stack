import { z } from 'zod';

export const MarketTradeSchema = z.object({
  symbol: z.string().min(1, 'Asset symbol is required').toUpperCase().trim(),
  side: z.enum(['BUY', 'SELL']),
  quantity: z
    .string()
    .refine((val) => !isNaN(parseFloat(val)) && parseFloat(val) > 0, {
      message: 'Quantity must be a positive number',
    }),
  orderType: z.enum(['MARKET', 'LIMIT']).optional().default('MARKET'),
  limitPrice: z
    .string()
    .optional()
    .refine((val) => !val || (!isNaN(parseFloat(val)) && parseFloat(val) > 0), {
      message: 'Limit price must be a positive number',
    }),
});

export const TradeHistoryQuerySchema = z.object({
  page: z.string().optional().transform((v) => (v ? parseInt(v, 10) : 1)),
  limit: z.string().optional().transform((v) => (v ? Math.min(parseInt(v, 10), 100) : 20)),
  symbol: z.string().optional(),
});
