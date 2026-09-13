import { z } from 'zod';

export const DepositSchema = z.object({
  symbol: z.string().min(1, 'Asset symbol is required').toUpperCase().trim(),
  amount: z
    .string()
    .refine((val) => !isNaN(parseFloat(val)) && parseFloat(val) > 0, {
      message: 'Deposit amount must be greater than 0',
    }),
  notes: z.string().max(200).optional(),
});

export const WithdrawSchema = z.object({
  symbol: z.string().min(1, 'Asset symbol is required').toUpperCase().trim(),
  amount: z
    .string()
    .refine((val) => !isNaN(parseFloat(val)) && parseFloat(val) > 0, {
      message: 'Withdrawal amount must be greater than 0',
    }),
  destinationAddress: z.string().min(6, 'Destination address is required').max(120),
});

export const LedgerQuerySchema = z.object({
  page: z.string().optional().transform((v) => (v ? parseInt(v, 10) : 1)),
  limit: z.string().optional().transform((v) => (v ? Math.min(parseInt(v, 10), 100) : 20)),
  assetSymbol: z.string().optional(),
  referenceType: z.string().optional(),
});
