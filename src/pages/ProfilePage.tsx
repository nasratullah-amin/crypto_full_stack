import React, { useState, useEffect } from 'react';
import { useAuthStore } from '../store/useAuthStore.ts';
import { useWalletStore } from '../store/useWalletStore.ts';
import { api } from '../api/client.ts';
import {
  User,
  Mail,
  Shield,
  Calendar,
  Key,
  CheckCircle2,
  AlertCircle,
  Activity,
  Wallet,
  ArrowRight,
  BadgeCheck,
} from 'lucide-react';

export function ProfilePage() {
  const { user, fetchMe } = useAuthStore();
  const { trades, transactions, wallet, fetchTrades, fetchTransactions, fetchWallet } = useWalletStore();

  const [name, setName] = useState(user?.name || '');
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setName(user.name);
      fetchTrades();
      fetchTransactions();
      fetchWallet();
    }
  }, [user, fetchTrades, fetchTransactions, fetchWallet]);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSuccessMsg(null);
    setErrorMsg(null);

    try {
      await api.patch('/user/profile', { name });
      await fetchMe();
      setSuccessMsg('Profile information updated successfully.');
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div>
        <h1 className="text-xl font-extrabold text-slate-100 flex items-center gap-2">
          <User className="w-5 h-5 text-emerald-400" /> Trader Profile & Identity
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          Account credentials, role authorizations, and trading activity metrics
        </p>
      </div>

      {/* User Card */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-6 pb-6 border-b border-slate-800">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-emerald-500/20 to-teal-500/20 border border-emerald-500/30 text-emerald-400 flex items-center justify-center font-black text-2xl shadow-inner">
              {user?.name.charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-slate-100">{user?.name}</h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
                  <BadgeCheck className="w-3 h-3" /> {user?.status}
                </span>
              </div>
              <p className="text-xs text-slate-400 font-mono mt-0.5">{user?.email}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`px-3 py-1 rounded-xl text-xs font-mono font-bold ${
                user?.role === 'ADMIN'
                  ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                  : 'bg-slate-800 text-slate-300 border border-slate-700'
              }`}
            >
              Role: {user?.role}
            </span>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-6">
          <div className="p-4 bg-slate-950/60 rounded-2xl border border-slate-800/80">
            <div className="text-[11px] text-slate-400 flex items-center gap-1.5 mb-1">
              <Activity className="w-3.5 h-3.5 text-emerald-400" /> Executed Trades
            </div>
            <div className="text-xl font-bold font-mono text-slate-100">{trades.length}</div>
          </div>

          <div className="p-4 bg-slate-950/60 rounded-2xl border border-slate-800/80">
            <div className="text-[11px] text-slate-400 flex items-center gap-1.5 mb-1">
              <Wallet className="w-3.5 h-3.5 text-emerald-400" /> Total Balance
            </div>
            <div className="text-xl font-bold font-mono text-slate-100">
              ${wallet?.totalEstimatedUSDT || '0.00'}{' '}
              <span className="text-xs text-slate-400 font-sans">USDT</span>
            </div>
          </div>

          <div className="p-4 bg-slate-950/60 rounded-2xl border border-slate-800/80">
            <div className="text-[11px] text-slate-400 flex items-center gap-1.5 mb-1">
              <Shield className="w-3.5 h-3.5 text-indigo-400" /> Session Security
            </div>
            <div className="text-xs font-bold text-emerald-400 mt-1">Protected Session Active</div>
          </div>
        </div>
      </div>

      {/* Edit Profile Form */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm">
        <h3 className="text-sm font-bold text-slate-100 mb-4 flex items-center gap-2">
          <User className="w-4 h-4 text-emerald-400" /> Update Account Information
        </h3>

        {successMsg && (
          <div className="mb-4 p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-xs text-emerald-400 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" /> {successMsg}
          </div>
        )}

        {errorMsg && (
          <div className="mb-4 p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl text-xs text-rose-400 flex items-center gap-2">
            <AlertCircle className="w-4 h-4" /> {errorMsg}
          </div>
        )}

        <form onSubmit={handleUpdateProfile} className="space-y-4 max-w-md">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Full Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-emerald-500 transition"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Email Address</label>
            <input
              type="email"
              disabled
              value={user?.email || ''}
              className="w-full bg-slate-950/50 border border-slate-800/60 rounded-xl px-4 py-2.5 text-xs text-slate-500 cursor-not-allowed font-mono"
            />
            <span className="text-[10px] text-slate-400 mt-1 block">
              Email is permanently bound to your account for identity verification.
            </span>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">User ID (UUID)</label>
            <input
              type="text"
              disabled
              value={user?.id || ''}
              className="w-full bg-slate-950/50 border border-slate-800/60 rounded-xl px-4 py-2.5 text-xs text-slate-500 cursor-not-allowed font-mono"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold rounded-xl text-xs transition shadow-lg shadow-emerald-500/10 flex items-center gap-2"
          >
            {saving ? 'Saving...' : 'Save Profile Changes'}
          </button>
        </form>
      </div>
    </div>
  );
}
