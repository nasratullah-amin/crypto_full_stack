import { useState, useEffect } from 'react';
import { api } from '../api/client.ts';
import { Shield, Users, Activity, ToggleLeft, ToggleRight, CheckCircle2, AlertTriangle } from 'lucide-react';

export function AdminPortal() {
  const [stats, setStats] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [assets, setAssets] = useState<any[]>([]);
  const [adminTab, setAdminTab] = useState<'users' | 'assets' | 'transactions'>('users');
  const [transactions, setTransactions] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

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
    } catch (err) {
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
      setMessage(`User status updated to ${nextStatus}`);
      setTimeout(() => setMessage(null), 3000);
      fetchAdminData();
    } catch (err: any) {
      setMessage(`Error: ${err.message}`);
    }
  };

  const handleToggleAsset = async (assetId: string, currentTradable: boolean) => {
    try {
      await api.patch(`/admin/assets/${assetId}/status`, { isTradable: !currentTradable });
      setMessage(`Asset tradability toggled`);
      setTimeout(() => setMessage(null), 3000);
      fetchAdminData();
    } catch (err: any) {
      setMessage(`Error: ${err.message}`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Admin Header */}
      <div className="bg-indigo-950/40 border border-indigo-500/30 rounded-2xl p-6">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-indigo-500/20 text-indigo-300 rounded-xl">
            <Shield className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-black text-slate-100">Exchange Compliance & Admin Console</h1>
            <p className="text-xs text-indigo-200/70 mt-0.5">
              Role-based management, asset listing controls, and system-wide trade oversight.
            </p>
          </div>
        </div>
      </div>

      {message && (
        <div className="p-3 rounded-xl bg-slate-900 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{message}</span>
        </div>
      )}

      {/* Platform Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
          <div className="text-slate-400 text-xs font-semibold uppercase">Total Users</div>
          <div className="text-2xl font-black font-mono text-slate-100 mt-2">
            {stats?.totalUsers || 0}
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
          <div className="text-slate-400 text-xs font-semibold uppercase">Total Executed Trades</div>
          <div className="text-2xl font-black font-mono text-emerald-400 mt-2">
            {stats?.totalTrades || 0}
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
          <div className="text-slate-400 text-xs font-semibold uppercase">Simulated 24h Volume</div>
          <div className="text-2xl font-black font-mono text-slate-100 mt-2">
            ${stats?.totalSimulatedVolume || '0.00'}
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
          <div className="text-slate-400 text-xs font-semibold uppercase">Active Tradable Assets</div>
          <div className="text-2xl font-black font-mono text-sky-400 mt-2">
            {stats?.activeAssetsCount || 0}
          </div>
        </div>
      </div>

      {/* Sub Tabs */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
        <div className="flex items-center gap-2 border-b border-slate-800 pb-4 mb-6">
          <button
            onClick={() => setAdminTab('users')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
              adminTab === 'users'
                ? 'bg-slate-800 text-emerald-400'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            User Accounts ({users.length})
          </button>
          <button
            onClick={() => setAdminTab('assets')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
              adminTab === 'assets'
                ? 'bg-slate-800 text-emerald-400'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Crypto Assets & Tradability ({assets.length})
          </button>
          <button
            onClick={() => setAdminTab('transactions')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
              adminTab === 'transactions'
                ? 'bg-slate-800 text-emerald-400'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            System Transactions ({transactions.length})
          </button>
        </div>

        {adminTab === 'users' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-slate-400 border-b border-slate-800/80">
                  <th className="pb-3">Name</th>
                  <th className="pb-3">Email</th>
                  <th className="pb-3">Role</th>
                  <th className="pb-3">Status</th>
                  <th className="pb-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/40 font-mono">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-800/30 transition">
                    <td className="py-3 font-sans font-bold text-slate-100">{u.name}</td>
                    <td className="py-3 text-slate-400">{u.email}</td>
                    <td className="py-3">
                      <span className="px-2 py-0.5 rounded text-[10px] bg-slate-800 text-slate-300 font-sans">
                        {u.role}
                      </span>
                    </td>
                    <td className="py-3">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-sans font-bold ${
                          u.status === 'ACTIVE'
                            ? 'bg-emerald-500/10 text-emerald-400'
                            : 'bg-rose-500/10 text-rose-400'
                        }`}
                      >
                        {u.status}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      {u.role !== 'ADMIN' && (
                        <button
                          onClick={() => handleToggleUserStatus(u.id, u.status)}
                          className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-sans font-semibold transition"
                        >
                          {u.status === 'ACTIVE' ? 'Suspend' : 'Reactivate'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {adminTab === 'assets' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-slate-400 border-b border-slate-800/80">
                  <th className="pb-3">Asset</th>
                  <th className="pb-3">Current Price</th>
                  <th className="pb-3">24h Change</th>
                  <th className="pb-3">Tradability</th>
                  <th className="pb-3 text-right">Toggle</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/40 font-mono">
                {assets.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-800/30 transition">
                    <td className="py-3">
                      <span className="font-sans font-bold text-slate-100">{a.name}</span>{' '}
                      <span className="text-slate-400">({a.symbol})</span>
                    </td>
                    <td className="py-3 text-slate-200">${a.currentPrice}</td>
                    <td className="py-3 text-slate-300">{a.change24h}%</td>
                    <td className="py-3">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-sans font-bold ${
                          a.isTradable
                            ? 'bg-emerald-500/10 text-emerald-400'
                            : 'bg-rose-500/10 text-rose-400'
                        }`}
                      >
                        {a.isTradable ? 'TRADABLE' : 'HALTED'}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      {a.symbol !== 'USDT' && (
                        <button
                          onClick={() => handleToggleAsset(a.id, a.isTradable)}
                          className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-sans font-semibold transition"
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

        {adminTab === 'transactions' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-slate-400 border-b border-slate-800/80">
                  <th className="pb-3">Timestamp</th>
                  <th className="pb-3">User</th>
                  <th className="pb-3">Type</th>
                  <th className="pb-3">Amount</th>
                  <th className="pb-3">Fee</th>
                  <th className="pb-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/40 font-mono">
                {transactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-800/30 transition">
                    <td className="py-3 text-slate-400 text-[11px]">
                      {new Date(tx.createdAt).toLocaleString()}
                    </td>
                    <td className="py-3 font-sans text-slate-200">
                      {tx.user?.name || tx.userId.substring(0, 8)}
                    </td>
                    <td className="py-3 font-bold text-slate-100">{tx.type}</td>
                    <td className="py-3 text-slate-200">{tx.amount}</td>
                    <td className="py-3 text-slate-400">${tx.fee}</td>
                    <td className="py-3 text-emerald-400">{tx.status}</td>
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
