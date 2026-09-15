import { useState, FormEvent } from 'react';
import { useWalletStore } from '../store/useWalletStore.ts';
import { useMarketStore } from '../store/useMarketStore.ts';
import { X, ArrowUpRight, CheckCircle2, AlertTriangle } from 'lucide-react';

export function WithdrawModal() {
  const { withdrawModalOpen, setWithdrawModalOpen, selectedAssetForAction, withdraw, wallet } = useWalletStore();
  const { assets } = useMarketStore();

  const [symbol, setSymbol] = useState(selectedAssetForAction || 'BTC');
  const [amount, setAmount] = useState('0.1');
  const [address, setAddress] = useState('0x71C...DemoTestDestinationAddress');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!withdrawModalOpen) return null;

  const currentBalance = wallet?.balances?.find((b) => b.symbol === symbol)?.available || '0.00';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await withdraw(symbol, amount, address);
      setSuccess(true);
      setTimeout(() => {
        setSuccess(false);
        setWithdrawModalOpen(false);
      }, 1200);
    } catch (err: any) {
      setError(err.message || 'Withdrawal failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 w-full max-w-md max-h-[90vh] overflow-y-auto rounded-3xl shadow-2xl transition-colors">
        <div className="p-5 sm:p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between sticky top-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm z-10">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-500/10 text-amber-600 dark:text-amber-400 rounded-xl">
              <ArrowUpRight className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 dark:text-slate-100 text-lg">Withdraw Funds</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Transfer funds to destination address</p>
            </div>
          </div>
          <button
            onClick={() => setWithdrawModalOpen(false)}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {success ? (
            <div className="py-8 text-center space-y-3">
              <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto animate-bounce" />
              <h4 className="text-base font-bold text-slate-900 dark:text-slate-100">Withdrawal Processed!</h4>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Debited {amount} {symbol} from your balance.
              </p>
            </div>
          ) : (
            <>
              {error && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 text-rose-600 dark:text-rose-300 text-xs">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Select Currency</label>
                <select
                  value={symbol}
                  onChange={(e) => setSymbol(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500 transition cursor-pointer"
                >
                  {assets.map((a) => (
                    <option key={a.id} value={a.symbol}>
                      {a.symbol} — {a.name}
                    </option>
                  ))}
                </select>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 flex justify-between">
                  <span>Available Balance:</span>
                  <span className="font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
                    {currentBalance} {symbol}
                  </span>
                </div>
              </div>

              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Amount</label>
                  <button
                    type="button"
                    onClick={() => setAmount(currentBalance)}
                    className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                  >
                    Use MAX
                  </button>
                </div>
                <input
                  type="number"
                  step="any"
                  required
                  min="0.00000001"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500 transition font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Destination Address</label>
                <input
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="0x..."
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500 transition font-mono text-xs"
                />
              </div>

              <div className="p-3 bg-slate-50 dark:bg-slate-950/60 rounded-xl border border-slate-200 dark:border-slate-800/80 text-[11px] text-slate-500 dark:text-slate-400 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                <span>
                  Withdrawals are checked server-side with strict balance invariant validation.
                </span>
              </div>

              <button
                type="submit"
                disabled={loading || parseFloat(amount || '0') <= 0}
                className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition shadow-lg shadow-amber-500/10 disabled:opacity-50 cursor-pointer"
              >
                {loading ? 'Processing...' : `Withdraw ${amount} ${symbol}`}
              </button>
            </>
          )}
        </form>
      </div>
    </div>
  );
}
