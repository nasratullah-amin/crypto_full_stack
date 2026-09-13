import React, { useState, useEffect } from 'react';
import { api } from '../api/client.ts';
import { useWalletStore } from '../store/useWalletStore.ts';
import {
  Shield,
  Users,
  Activity,
  Coins,
  ArrowLeftRight,
  BookOpen,
  CheckCircle2,
  AlertTriangle,
  Search,
  RefreshCw,
  TrendingUp,
  Download,
} from 'lucide-react';

export function AdminPage() {
  const [stats, setStats] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [assets, setAssets] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [adminTab, setAdminTab] = useState<'users' | 'assets' | 'transactions' | 'ledger'>('users');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [userSearch, setUserSearch] = useState('');

  const { ledger, fetchLedger } = useWalletStore();

  const fetchAdminData = async () => {
    setLoading(true);
    try {
      const [statsRes, usersRes, assetsRes, txRes] = await Promise.all([
        api.get('/admin/stats'),
        api.get('/admin/users'),
        api.get('/admin/assets'),
        api.get('/admin/transactions'),
      ]);
      setStats(statsRes.data.data);
      setUsers(usersRes.data.data.users);
      setAssets(assetsRes.data.data);
      setTransactions(txRes.data.data.transactions);
      fetchLedger();
    } catch (err: any) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdminData();
  }, []);

  const handleToggleUserStatus = async (userId: string, currentStatus: string) => {
    try {
      const nextStatus = currentStatus === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
      await api.patch(`/admin/users/${userId}/status`, { status: nextStatus });
      setMessage(`User status successfully changed to ${nextStatus}`);
      setTimeout(() => setMessage(null), 3000);
      fetchAdminData();
    } catch (err: any) {
      setMessage(`Error: ${err.message}`);
    }
  };

  const handleToggleAsset = async (assetId: string, currentTradable: boolean) => {
    try {
      await api.patch(`/admin/assets/${assetId}/status`, { isTradable: !currentTradable });
      setMessage(`Asset tradability status successfully updated`);
      setTimeout(() => setMessage(null), 3000);
      fetchAdminData();
    } catch (err: any) {
      setMessage(`Error: ${err.message}`);
    }
  };

  const filteredUsers = users.filter((u) => {
    if (!userSearch.trim()) return true;
    const q = userSearch.toLowerCase();
    return u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q) || u.id.includes(q);
  });

  return (
    <div className="space-y-6">
      {/* Admin Header Banner */}
      <div className="bg-indigo-950/40 border border-indigo-500/30 rounded-3xl p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-indigo-500/20 text-indigo-300 flex items-center justify-center shadow-inner">
            <Shield className="w-6 h-6 stroke-[2.5]" />
          </div>
          <div>
            <h1 className="text-xl font-black text-slate-100">Exchange Compliance & Admin Console</h1>
            <p className="text-xs text-indigo-200/70 mt-0.5">
              Role-based management, asset listing controls, and system-wide trade oversight.
            </p>
          </div>
        </div>

        <button
          onClick={fetchAdminData}
          className="p-2.5 bg-slate-900 hover:bg-slate-800 text-slate-300 rounded-xl border border-slate-800 transition"
          title="Refresh All Admin Data"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {message && (
        <div className="p-3.5 rounded-2xl bg-slate-900 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{message}</span>
        </div>
      )}

      {/* Platform Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
          <div className="text-slate-400 text-xs font-semibold uppercase flex items-center justify-between">
            <span>Total Registered Users</span>
            <Users className="w-4 h-4 text-indigo-400" />
          </div>
          <div className="text-2xl font-black font-mono text-slate-100 mt-2">
            {stats?.totalUsers || users.length || 0}
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
          <div className="text-slate-400 text-xs font-semibold uppercase flex items-center justify-between">
            <span>Total Executed Trades</span>
            <Activity className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-black font-mono text-emerald-400 mt-2">
            {stats?.totalTrades || 0}
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
          <div className="text-slate-400 text-xs font-semibold uppercase flex items-center justify-between">
            <span>Simulated 24h Volume</span>
            <TrendingUp className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-2xl font-black font-mono text-slate-100 mt-2">
            ${parseFloat(stats?.totalSimulatedVolume || '0').toLocaleString()}
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
          <div className="text-slate-400 text-xs font-semibold uppercase flex items-center justify-between">
            <span>Active Tradable Assets</span>
            <Coins className="w-4 h-4 text-sky-400" />
          </div>
          <div className="text-2xl font-black font-mono text-sky-400 mt-2">
            {stats?.activeAssetsCount || assets.filter((a) => a.isTradable).length || 0}
          </div>
        </div>
      </div>

      {/* Sub Tabs Container */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-sm">
        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 pb-4 mb-6">
          <button
            onClick={() => setAdminTab('users')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
              adminTab === 'users'
                ? 'bg-slate-800 text-emerald-400 shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Users className="w-3.5 h-3.5" /> User Accounts ({users.length})
          </button>
          <button
            onClick={() => setAdminTab('assets')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
              adminTab === 'assets'
                ? 'bg-slate-800 text-emerald-400 shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Coins className="w-3.5 h-3.5" /> Market Halting & Assets ({assets.length})
          </button>
          <button
            onClick={() => setAdminTab('transactions')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
              adminTab === 'transactions'
                ? 'bg-slate-800 text-emerald-400 shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <ArrowLeftRight className="w-3.5 h-3.5" /> Global Transactions ({transactions.length})
          </button>
          <button
            onClick={() => setAdminTab('ledger')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
              adminTab === 'ledger'
                ? 'bg-slate-800 text-emerald-400 shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" /> Ledger Journal ({ledger.length})
          </button>
        </div>

        {/* Tab 1: User Accounts */}
        {adminTab === 'users' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div className="relative w-full max-w-xs">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search user name or email..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-4 py-2 text-xs text-slate-200 focus:outline-none focus:border-emerald-500 transition"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-slate-400 border-b border-slate-800/80">
                    <th className="pb-3">Trader Name</th>
                    <th className="pb-3">Email Address</th>
                    <th className="pb-3">Role</th>
                    <th className="pb-3 text-center">Status</th>
                    <th className="pb-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/40 font-mono">
                  {filteredUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-800/30 transition">
                      <td className="py-3.5 font-sans font-bold text-slate-100">{u.name}</td>
                      <td className="py-3.5 text-slate-400">{u.email}</td>
                      <td className="py-3.5">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-sans font-bold ${
                            u.role === 'ADMIN'
                              ? 'bg-indigo-500/20 text-indigo-300'
                              : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          {u.role}
                        </span>
                      </td>
                      <td className="py-3.5 text-center">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-sans font-bold ${
                            u.status === 'ACTIVE'
                              ? 'bg-emerald-500/10 text-emerald-400'
                              : 'bg-rose-500/10 text-rose-400'
                          }`}
                        >
                          {u.status}
                        </span>
                      </td>
                      <td className="py-3.5 text-right">
                        {u.role !== 'ADMIN' && (
                          <button
                            onClick={() => handleToggleUserStatus(u.id, u.status)}
                            className={`px-3 py-1 rounded-xl text-[11px] font-sans font-semibold transition ${
                              u.status === 'ACTIVE'
                                ? 'bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20'
                                : 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20'
                            }`}
                          >
                            {u.status === 'ACTIVE' ? 'Suspend Account' : 'Reactivate'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 2: Crypto Assets & Market Halting */}
        {adminTab === 'assets' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-slate-400 border-b border-slate-800/80">
                  <th className="pb-3">Asset Symbol</th>
                  <th className="pb-3 text-right">Current Price</th>
                  <th className="pb-3 text-right">24h Simulated Change</th>
                  <th className="pb-3 text-center">Tradability Status</th>
                  <th className="pb-3 text-right">Admin Market Control</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/40 font-mono">
                {assets.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-800/30 transition">
                    <td className="py-3.5">
                      <span className="font-sans font-bold text-slate-100">{a.name}</span>{' '}
                      <span className="text-slate-400">({a.symbol})</span>
                    </td>
                    <td className="py-3.5 text-right text-slate-200">${a.currentPrice}</td>
                    <td className="py-3.5 text-right text-slate-300">{a.change24h}%</td>
                    <td className="py-3.5 text-center">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-sans font-bold ${
                          a.isTradable
                            ? 'bg-emerald-500/10 text-emerald-400'
                            : 'bg-rose-500/10 text-rose-400'
                        }`}
                      >
                        {a.isTradable ? 'TRADABLE' : 'HALTED'}
                      </span>
                    </td>
                    <td className="py-3.5 text-right">
                      {a.symbol !== 'USDT' && (
                        <button
                          onClick={() => handleToggleAsset(a.id, a.isTradable)}
                          className={`px-3 py-1 rounded-xl text-[11px] font-sans font-semibold transition ${
                            a.isTradable
                              ? 'bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20'
                              : 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20'
                          }`}
                        >
                          {a.isTradable ? 'Halt Market' : 'Resume Market'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Tab 3: System Transactions */}
        {adminTab === 'transactions' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-slate-400 border-b border-slate-800/80">
                  <th className="pb-3">Timestamp</th>
                  <th className="pb-3">User</th>
                  <th className="pb-3">Type</th>
                  <th className="pb-3 text-right">Amount</th>
                  <th className="pb-3 text-right">Fee (USDT)</th>
                  <th className="pb-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/40 font-mono">
                {transactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-800/30 transition">
                    <td className="py-3 text-slate-400 text-[11px]">
                      {new Date(tx.createdAt).toLocaleString()}
                    </td>
                    <td className="py-3 font-sans text-slate-200">
                      {tx.user?.name || tx.userId?.substring(0, 8)}
                    </td>
                    <td className="py-3 font-bold text-slate-100">{tx.type}</td>
                    <td className="py-3 text-right text-slate-200">{tx.amount}</td>
                    <td className="py-3 text-right text-slate-400">${tx.fee}</td>
                    <td className="py-3 text-center text-emerald-400">{tx.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Tab 4: Double-Entry Audit Ledger */}
        {adminTab === 'ledger' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-slate-400 border-b border-slate-800/80">
                  <th className="pb-3">Timestamp</th>
                  <th className="pb-3">Asset</th>
                  <th className="pb-3">Signed Delta</th>
                  <th className="pb-3 text-right">Balance After</th>
                  <th className="pb-3">Reference Type</th>
                  <th className="pb-3">Reference ID</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/40 font-mono">
                {ledger.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-800/30 transition">
                    <td className="py-3 text-slate-400 text-[11px]">
                      {new Date(entry.createdAt).toLocaleString()}
                    </td>
                    <td className="py-3 font-bold text-slate-200 font-sans">{entry.assetSymbol}</td>
                    <td
                      className={`py-3 font-semibold ${
                        entry.amountChange.startsWith('-') ? 'text-rose-400' : 'text-emerald-400'
                      }`}
                    >
                      {entry.amountChange}
                    </td>
                    <td className="py-3 text-right text-slate-200">{entry.balanceAfter}</td>
                    <td className="py-3 font-sans text-slate-300">{entry.referenceType}</td>
                    <td className="py-3 text-slate-500 text-[10px] truncate max-w-[140px]">
                      {entry.referenceId}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
