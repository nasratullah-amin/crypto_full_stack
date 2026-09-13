import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/useAuthStore.ts';
import { api } from '../api/client.ts';
import {
  Shield,
  Lock,
  Key,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  LogOut,
  Laptop,
  Globe2,
  FileCode2,
} from 'lucide-react';

export function SecurityPage() {
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (newPassword !== confirmPassword) {
      setErrorMsg('New passwords do not match.');
      return;
    }

    if (newPassword.length < 8) {
      setErrorMsg('New password must be at least 8 characters long.');
      return;
    }

    setSaving(true);
    try {
      await api.post('/user/password', {
        currentPassword,
        newPassword,
      });
      setSuccessMsg('Password successfully changed.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to change password. Please check your current password.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div>
        <h1 className="text-xl font-extrabold text-slate-100 flex items-center gap-2">
          <Shield className="w-5 h-5 text-emerald-400" /> Account Security & Compliance
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          Cryptographic session verification, password controls, and architecture defenses
        </p>
      </div>

      {/* Security Architecture Audit Badges */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="p-5 bg-slate-900 border border-slate-800 rounded-3xl space-y-2">
          <div className="flex items-center gap-2 text-emerald-400 text-xs font-bold">
            <ShieldCheck className="w-4 h-4" /> Secure Token Authentication
          </div>
          <p className="text-xs text-slate-300">
            Authentication tokens are stored strictly inside secure encrypted cookies with SameSite protection.
            Zero sensitive tokens reside in browser localStorage or sessionStorage.
          </p>
        </div>

        <div className="p-5 bg-slate-900 border border-slate-800 rounded-3xl space-y-2">
          <div className="flex items-center gap-2 text-emerald-400 text-xs font-bold">
            <ShieldCheck className="w-4 h-4" /> IDOR & Access Defenses
          </div>
          <p className="text-xs text-slate-300">
            All balance queries, trade executions, and withdrawal endpoints derive identity strictly from the verified
            authentication claims, preventing horizontal privilege escalations.
          </p>
        </div>

        <div className="p-5 bg-slate-900 border border-slate-800 rounded-3xl space-y-2">
          <div className="flex items-center gap-2 text-emerald-400 text-xs font-bold">
            <ShieldCheck className="w-4 h-4" /> Immutable Journal Records
          </div>
          <p className="text-xs text-slate-300">
            Every balance modification generates an immutable journal record with pre-balance, quantity delta,
            post-balance, and execution reference IDs.
          </p>
        </div>

        <div className="p-5 bg-slate-900 border border-slate-800 rounded-3xl space-y-2">
          <div className="flex items-center gap-2 text-emerald-400 text-xs font-bold">
            <ShieldCheck className="w-4 h-4" /> Fixed Decimal Precision
          </div>
          <p className="text-xs text-slate-300">
            Zero IEEE 754 floating-point inaccuracies. All internal ledger calculations use 18-decimal fixed numeric
            precision.
          </p>
        </div>
      </div>

      {/* Change Password Form */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm">
        <h3 className="text-sm font-bold text-slate-100 mb-4 flex items-center gap-2">
          <Lock className="w-4 h-4 text-emerald-400" /> Change Account Password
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

        <form onSubmit={handleChangePassword} className="space-y-4 max-w-md">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Current Password</label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-emerald-500 transition"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">New Password</label>
            <input
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="•••••••• (Min 8 chars)"
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-emerald-500 transition"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Confirm New Password</label>
            <input
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-emerald-500 transition"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold rounded-xl text-xs transition shadow-lg shadow-emerald-500/10 flex items-center gap-2"
          >
            {saving ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>

      {/* Active Session Management */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm">
        <h3 className="text-sm font-bold text-slate-100 mb-4 flex items-center gap-2">
          <Laptop className="w-4 h-4 text-emerald-400" /> Active Browser Session
        </h3>

        <div className="flex flex-wrap items-center justify-between gap-4 p-4 bg-slate-950/60 rounded-2xl border border-slate-800/80">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center text-slate-200">
              <Laptop className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-bold text-slate-200 flex items-center gap-2">
                Current Authenticated Client
                <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              </div>
              <div className="text-[11px] text-slate-400 font-mono">
                {user?.email} • Secure Session Active
              </div>
            </div>
          </div>

          <button
            onClick={async () => {
              await logout();
              navigate('/login');
            }}
            className="px-4 py-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 rounded-xl text-xs font-bold transition flex items-center gap-2"
          >
            <LogOut className="w-3.5 h-3.5" /> Terminate Session
          </button>
        </div>
      </div>
    </div>
  );
}
