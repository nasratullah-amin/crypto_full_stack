-- Seed initial assets and market data for Secure Crypto Exchange Simulator

INSERT INTO assets (id, symbol, name, current_price, previous_price, change_24h, simulated_volume, is_tradable, created_at, updated_at)
VALUES
  ('a1111111-1111-1111-1111-111111111111', 'BTC', 'Bitcoin', '64250.00', '63100.00', '1.82', '1425000.00', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('a2222222-2222-2222-2222-222222222222', 'ETH', 'Ethereum', '3480.00', '3410.00', '2.05', '890000.00', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('a3333333-3333-3333-3333-333333333333', 'SOL', 'Solana', '145.50', '141.20', '3.04', '450000.00', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('a4444444-4444-4444-4444-444444444444', 'USDT', 'Tether USD', '1.00', '1.00', '0.00', '5000000.00', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT (symbol) DO NOTHING;
