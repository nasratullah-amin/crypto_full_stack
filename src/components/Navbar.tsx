import { useState } from 'react';
import { useAuthStore } from '../store/useAuthStore.ts';
import { useWalletStore } from '../store/useWalletStore.ts';
import { useNotificationStore } from '../store/useNotificationStore.ts';
import {
  TrendingUp,
  Wallet,
  Bell,
  User,
  Shield,
  LogOut,
  PlusCircle,
  BarChart3,
  BookOpen,
  Layers,
  Sparkles,
} from 'lucide-react';

interface NavbarProps {
  activeTab: 'trade' | 'wallet' | 'portfolio' | 'ledger' | 'admin';
  setActiveTab: (tab: 'trade' | 'wallet' | 'portfolio' | 'ledger' | 'admin') => void;
}

export function Navbar({ activeTab, setActiveTab }: NavbarProps) {
  const { user, logout, setLoginModalOpen, setRegisterModalOpen } = useAuthStore();
  const { wallet, setDepositModalOpen } = useWalletStore();
  const { notifications, unreadCount, open: notifOpen, setOpen: setNotifOpen, markAsRead, markAllAsRead } =
    useNotificationStore();

  const [userDropdown, setUserDropdown] = useState(false);

  return (
    <header className="bg-slate-900/90 backdrop-blur-md border-b border-slate-800 sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
        {/* Brand */}
        <div className="flex items-center gap-6">
          <div
            onClick={() => setActiveTab('trade')}
            className="flex items-center gap-2.5 cursor-pointer select-none group"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-400 flex items-center justify-center shadow-lg shadow-emerald-500/20 group-hover:scale-105 transition">
              <TrendingUp className="w-5 h-5 text-slate-950 stroke-[2.5]" />
            </div>
            <div>
              <span className="font-extrabold text-base tracking-tight text-slate-100 flex items-center gap-1.5">
                KHAN <span className="text-emerald-400">EXCHANGE</span>
              </span>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="hidden md:flex items-center gap-1">
            <button
              onClick={() => setActiveTab('trade')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                activeTab === 'trade'
                  ? 'bg-slate-800 text-emerald-400 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              Trading
            </button>

            {user && (
              <>
                <button
                  onClick={() => setActiveTab('wallet')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                    activeTab === 'wallet'
                      ? 'bg-slate-800 text-emerald-400 shadow-sm'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                  }`}
                >
                  <Wallet className="w-3.5 h-3.5" />
                  Wallet & Assets
                </button>

                <button
                  onClick={() => setActiveTab('portfolio')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                    activeTab === 'portfolio'
                      ? 'bg-slate-800 text-emerald-400 shadow-sm'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  Portfolio P/L
                </button>

                <button
                  onClick={() => setActiveTab('ledger')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                    activeTab === 'ledger'
                      ? 'bg-slate-800 text-emerald-400 shadow-sm'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  Audit Ledger
                </button>

                {user.role === 'ADMIN' && (
                  <button
                    onClick={() => setActiveTab('admin')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                      activeTab === 'admin'
                        ? 'bg-indigo-950/60 text-indigo-400 border border-indigo-500/30'
                        : 'text-indigo-400/70 hover:text-indigo-300 hover:bg-indigo-950/30'
                    }`}
                  >
                    <Shield className="w-3.5 h-3.5" />
                    Admin Governance
                  </button>
                )}
              </>
            )}
          </nav>
        </div>

        {/* Right Section: Wallet balance, notifications & user controls */}
        <div className="flex items-center gap-3">
          {user ? (
            <>
              {/* Quick Wallet Balance Badge */}
              <div className="hidden sm:flex items-center gap-2 bg-slate-950 px-3 py-1.5 rounded-xl border border-slate-800">
                <span className="text-[11px] text-slate-400">Total Value:</span>
                <span className="font-mono text-xs font-bold text-emerald-400">
                  ${wallet?.totalEstimatedUSDT || '10,000.00'} USDT
                </span>
                <button
                  onClick={() => setDepositModalOpen(true, 'USDT')}
                  className="p-1 hover:bg-slate-800 text-slate-300 hover:text-emerald-400 rounded transition"
                  title="Quick Deposit"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Notification Center */}
              <div className="relative">
                <button
                  onClick={() => setNotifOpen(!notifOpen)}
                  className="p-2 text-slate-400 hover:text-slate-200 hover:bg-slate-800 rounded-xl transition relative"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute top-1 right-1 w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-4 z-50 animate-in fade-in zoom-in-95">
                    <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-2">
                      <h4 className="text-xs font-bold text-slate-100 flex items-center gap-1.5">
                        <Bell className="w-3.5 h-3.5 text-emerald-400" /> Notifications ({unreadCount})
                      </h4>
                      {unreadCount > 0 && (
                        <button
                          onClick={markAllAsRead}
                          className="text-[10px] text-slate-400 hover:text-emerald-400 transition"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="max-h-64 overflow-y-auto space-y-2">
                      {notifications.length === 0 ? (
                        <p className="text-center text-xs text-slate-500 py-6">No notifications yet</p>
                      ) : (
                        notifications.map((n) => (
                          <div
                            key={n.id}
                            onClick={() => markAsRead(n.id)}
                            className={`p-2.5 rounded-xl border text-xs cursor-pointer transition ${
                              n.isRead
                                ? 'bg-slate-950/40 border-slate-800/40 text-slate-400'
                                : 'bg-slate-800/60 border-emerald-500/20 text-slate-200 shadow-sm'
                            }`}
                          >
                            <div className="font-semibold text-slate-200 text-[11px] mb-0.5">{n.title}</div>
                            <p className="text-[11px] text-slate-400 line-clamp-2">{n.message}</p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* User Dropdown */}
              <div className="relative">
                <button
                  onClick={() => setUserDropdown(!userDropdown)}
                  className="flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700/80 border border-slate-700/60 transition text-xs font-medium text-slate-200"
                >
                  <div className="w-6 h-6 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-[11px]">
                    {user.name.charAt(0).toUpperCase()}
                  </div>
                  <span className="hidden sm:inline max-w-[100px] truncate">{user.name}</span>
                  {user.role === 'ADMIN' && (
                    <span className="text-[9px] bg-indigo-500/20 text-indigo-300 px-1 py-0.5 rounded font-mono font-semibold">
                      ADM
                    </span>
                  )}
                </button>

                {userDropdown && (
                  <div className="absolute right-0 mt-2 w-56 bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95">
                    <div className="px-3 py-2 border-b border-slate-800 mb-1">
                      <p className="text-xs font-bold text-slate-100">{user.name}</p>
                      <p className="text-[10px] text-slate-400 font-mono truncate">{user.email}</p>
                      <span className="inline-block mt-1 text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 font-mono">
                        Role: {user.role}
                      </span>
                    </div>

                    <button
                      onClick={() => {
                        setActiveTab('wallet');
                        setUserDropdown(false);
                      }}
                      className="w-full text-left px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800 rounded-lg flex items-center gap-2 transition"
                    >
                      <Wallet className="w-3.5 h-3.5 text-slate-400" /> My Wallet
                    </button>
                    <button
                      onClick={() => {
                        setActiveTab('ledger');
                        setUserDropdown(false);
                      }}
                      className="w-full text-left px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800 rounded-lg flex items-center gap-2 transition"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-slate-400" /> Audit Ledger
                    </button>
                    {user.role === 'ADMIN' && (
                      <button
                        onClick={() => {
                          setActiveTab('admin');
                          setUserDropdown(false);
                        }}
                        className="w-full text-left px-3 py-1.5 text-xs text-indigo-300 hover:bg-indigo-950/40 rounded-lg flex items-center gap-2 transition"
                      >
                        <Shield className="w-3.5 h-3.5 text-indigo-400" /> Admin Console
                      </button>
                    )}

                    <div className="border-t border-slate-800 my-1"></div>
                    <button
                      onClick={() => {
                        logout();
                        setUserDropdown(false);
                      }}
                      className="w-full text-left px-3 py-1.5 text-xs text-rose-400 hover:bg-rose-500/10 rounded-lg flex items-center gap-2 transition"
                    >
                      <LogOut className="w-3.5 h-3.5" /> Sign Out
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <button
                onClick={() => setLoginModalOpen(true)}
                className="px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-slate-100 hover:bg-slate-800 rounded-xl transition"
              >
                Sign In
              </button>
              <button
                onClick={() => setRegisterModalOpen(true)}
                className="px-3.5 py-1.5 text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl transition shadow-lg shadow-emerald-500/10"
              >
                Create Account
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
