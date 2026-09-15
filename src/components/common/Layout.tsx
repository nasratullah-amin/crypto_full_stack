import React from 'react';
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/useAuthStore.ts';
import { useWalletStore } from '../../store/useWalletStore.ts';
import { useNotificationStore } from '../../store/useNotificationStore.ts';
import { MarketTickerBar } from '../MarketTickerBar.tsx';
import { DepositModal } from '../DepositModal.tsx';
import { WithdrawModal } from '../WithdrawModal.tsx';
import { AuthModal } from '../AuthModal.tsx';
import { ThemeToggle } from './ThemeToggle.tsx';
import {
  TrendingUp,
  LayoutDashboard,
  BarChart3,
  Globe2,
  Wallet,
  PieChart,
  ArrowLeftRight,
  History,
  Bell,
  User,
  Shield,
  LogOut,
  PlusCircle,
  Menu,
  X,
  Phone,
} from 'lucide-react';

export function Layout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const { wallet, setDepositModalOpen } = useWalletStore();
  const { notifications, unreadCount, open: notifOpen, setOpen: setNotifOpen, markAsRead, markAllAsRead } =
    useNotificationStore();

  const [userDropdown, setUserDropdown] = React.useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);

  const isActive = (path: string) => {
    if (path === '/dashboard' && (location.pathname === '/' || location.pathname === '/dashboard')) return true;
    return location.pathname.startsWith(path);
  };

  const navLinks = [
    { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
    { label: 'Markets', path: '/markets', icon: Globe2 },
    { label: 'Trade', path: '/trade/BTC', icon: BarChart3 },
    ...(user
      ? [
          { label: 'Wallet', path: '/wallet', icon: Wallet },
          { label: 'Portfolio', path: '/portfolio', icon: PieChart },
          { label: 'Trades', path: '/trades', icon: History },
          { label: 'Transactions', path: '/transactions', icon: ArrowLeftRight },
        ]
      : []),
    ...(user?.role === 'ADMIN' ? [{ label: 'Admin', path: '/admin', icon: Shield, admin: true }] : []),
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col font-sans selection:bg-emerald-500/20 selection:text-emerald-700 dark:selection:text-emerald-300 transition-colors duration-150">
      {/* Main Top Header Navigation */}
      <header className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 sticky top-0 z-40 transition-colors">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 h-16 flex items-center justify-between gap-2 sm:gap-4">
          {/* Brand Logo */}
          <div className="flex items-center gap-6 min-w-0">
            <Link
              to="/dashboard"
              className="flex items-center gap-2 sm:gap-2.5 cursor-pointer select-none group shrink-0 min-w-0"
            >
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-400 flex items-center justify-center shadow-lg shadow-emerald-500/20 group-hover:scale-105 transition shrink-0">
                <TrendingUp className="w-4 h-4 sm:w-5 sm:h-5 text-slate-950 stroke-[2.5]" />
              </div>
              <div className="min-w-0">
                <span className="font-extrabold text-sm sm:text-base tracking-tight text-slate-900 dark:text-slate-100 flex items-center gap-1 sm:gap-1.5 truncate">
                  KHAN <span className="text-emerald-600 dark:text-emerald-400">EXCHANGE</span>
                </span>
              </div>
            </Link>

            {/* Desktop Navigation Links */}
            <nav className="hidden lg:flex items-center gap-1">
              {navLinks.map((link) => {
                const Icon = link.icon;
                const active = isActive(link.path.split('/')[1] ? `/${link.path.split('/')[1]}` : link.path);
                return (
                  <Link
                    key={link.path}
                    to={link.path}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                      active
                        ? link.admin
                          ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-500/30 shadow-sm'
                          : 'bg-slate-100 dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-sm'
                        : link.admin
                        ? 'text-indigo-600/80 dark:text-indigo-400/80 hover:text-indigo-900 dark:hover:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/30'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {link.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Right Section: Theme Toggle, User Balance, Notifications, Profile Dropdown */}
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            {/* Theme Toggle Button */}
            <ThemeToggle />

            {user ? (
              <>
                {/* Live Estimated Valuation Badge */}
                <Link
                  to="/wallet"
                  className="hidden sm:flex items-center gap-2 bg-slate-100 dark:bg-slate-950 hover:bg-slate-200 dark:hover:bg-slate-900 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 transition"
                  title="View Wallet Holdings"
                >
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">Balance:</span>
                  <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
                    ${wallet?.totalEstimatedUSDT || '10,000.00'} USDT
                  </span>
                  <button
                    onClick={(e) => {
                      e.preventDefault();
                      setDepositModalOpen(true, 'USDT');
                    }}
                    className="p-0.5 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 rounded transition"
                    title="Deposit Funds"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                  </button>
                </Link>

                {/* Notifications Popup */}
                <div className="relative">
                  <button
                    onClick={() => setNotifOpen(!notifOpen)}
                    className="p-2 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition relative cursor-pointer"
                    title="Notifications"
                    aria-label="View notifications"
                  >
                    <Bell className="w-4 h-4" />
                    {unreadCount > 0 && (
                      <span className="absolute top-1 right-1 w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                    )}
                  </button>

                  {notifOpen && (
                    <div className="absolute right-0 mt-2 w-72 sm:w-80 max-w-[calc(100vw-2rem)] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-4 z-50 animate-in fade-in zoom-in-95">
                      <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-2">
                        <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                          <Bell className="w-3.5 h-3.5 text-emerald-500" /> Notifications ({unreadCount})
                        </h4>
                        <div className="flex items-center gap-2">
                          {unreadCount > 0 && (
                            <button
                              onClick={markAllAsRead}
                              className="text-[10px] text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 transition cursor-pointer"
                            >
                              Mark all read
                            </button>
                          )}
                          <Link
                            to="/notifications"
                            onClick={() => setNotifOpen(false)}
                            className="text-[10px] text-emerald-600 dark:text-emerald-400 hover:underline font-semibold"
                          >
                            View All
                          </Link>
                        </div>
                      </div>
                      <div className="max-h-64 overflow-y-auto space-y-2">
                        {notifications.length === 0 ? (
                          <p className="text-center text-xs text-slate-400 dark:text-slate-500 py-6">No notifications yet</p>
                        ) : (
                          notifications.slice(0, 5).map((n) => (
                            <div
                              key={n.id}
                              onClick={() => markAsRead(n.id)}
                              className={`p-2.5 rounded-xl border text-xs cursor-pointer transition ${
                                n.isRead
                                  ? 'bg-slate-50 dark:bg-slate-950/40 border-slate-200 dark:border-slate-800/40 text-slate-500 dark:text-slate-400'
                                  : 'bg-emerald-50/50 dark:bg-slate-800/60 border-emerald-500/20 text-slate-800 dark:text-slate-200 shadow-sm'
                              }`}
                            >
                              <div className="font-semibold text-slate-900 dark:text-slate-200 text-[11px] mb-0.5">{n.title}</div>
                              <p className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-2">{n.message}</p>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* User Profile Dropdown */}
                <div className="relative">
                  <button
                    onClick={() => setUserDropdown(!userDropdown)}
                    className="flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700/80 border border-slate-200 dark:border-slate-700/60 transition text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer min-h-[40px]"
                  >
                    <div className="w-6 h-6 rounded-lg bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold text-[11px]">
                      {user.name.charAt(0).toUpperCase()}
                    </div>
                    <span className="hidden sm:inline max-w-[100px] truncate">{user.name}</span>
                    {user.role === 'ADMIN' && (
                      <span className="text-[9px] bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 px-1 py-0.5 rounded font-mono font-semibold">
                        ADM
                      </span>
                    )}
                  </button>

                  {userDropdown && (
                    <div className="absolute right-0 mt-2 w-60 max-w-[calc(100vw-2rem)] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95">
                      <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800 mb-1">
                        <p className="text-xs font-bold text-slate-900 dark:text-slate-100">{user.name}</p>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 font-mono truncate">{user.email}</p>
                        <span className="inline-block mt-1 text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-mono font-semibold">
                          Role: {user.role}
                        </span>
                      </div>

                      <Link
                        to="/profile"
                        onClick={() => setUserDropdown(false)}
                        className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg flex items-center gap-2 transition"
                      >
                        <User className="w-3.5 h-3.5 text-slate-400" /> My Profile
                      </Link>
                      <Link
                        to="/security"
                        onClick={() => setUserDropdown(false)}
                        className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg flex items-center gap-2 transition"
                      >
                        <Shield className="w-3.5 h-3.5 text-slate-400" /> Account Security
                      </Link>
                      <Link
                        to="/wallet"
                        onClick={() => setUserDropdown(false)}
                        className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg flex items-center gap-2 transition"
                      >
                        <Wallet className="w-3.5 h-3.5 text-slate-400" /> Wallet & Assets
                      </Link>
                      <Link
                        to="/trades"
                        onClick={() => setUserDropdown(false)}
                        className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg flex items-center gap-2 transition"
                      >
                        <History className="w-3.5 h-3.5 text-slate-400" /> Trade History
                      </Link>
                      <Link
                        to="/transactions"
                        onClick={() => setUserDropdown(false)}
                        className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg flex items-center gap-2 transition"
                      >
                        <ArrowLeftRight className="w-3.5 h-3.5 text-slate-400" /> Transactions
                      </Link>

                      {user.role === 'ADMIN' && (
                        <Link
                          to="/admin"
                          onClick={() => setUserDropdown(false)}
                          className="w-full text-left px-3 py-1.5 text-xs text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 rounded-lg flex items-center gap-2 transition"
                        >
                          <Shield className="w-3.5 h-3.5 text-indigo-500" /> Admin Console
                        </Link>
                      )}

                      <div className="border-t border-slate-100 dark:border-slate-800 my-1"></div>
                      <button
                        onClick={async () => {
                          await logout();
                          setUserDropdown(false);
                          navigate('/login');
                        }}
                        className="w-full text-left px-3 py-1.5 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-lg flex items-center gap-2 transition cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" /> Sign Out
                      </button>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="flex items-center gap-1.5 sm:gap-2">
                <Link
                  to="/login"
                  className="px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition shrink-0"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="hidden sm:inline-flex px-3.5 py-1.5 text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl transition shadow-lg shadow-emerald-500/10 shrink-0 whitespace-nowrap"
                >
                  Create Account
                </Link>
              </div>
            )}

            {/* Mobile menu hamburger toggle */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition cursor-pointer"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Navigation */}
        {mobileMenuOpen && (
          <div className="lg:hidden px-4 py-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex flex-col gap-1 animate-in slide-in-from-top-2 shadow-lg">
            {!user && (
              <div className="flex items-center gap-2 pb-2 mb-2 border-b border-slate-100 dark:border-slate-800">
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex-1 py-2 text-center text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition border border-slate-200 dark:border-slate-700"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex-1 py-2 text-center text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl transition shadow-sm"
                >
                  Create Account
                </Link>
              </div>
            )}
            {navLinks.map((link) => {
              const Icon = link.icon;
              const active = isActive(link.path.split('/')[1] ? `/${link.path.split('/')[1]}` : link.path);
              return (
                <Link
                  key={link.path}
                  to={link.path}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition ${
                    active
                      ? 'bg-slate-100 dark:bg-slate-800 text-emerald-600 dark:text-emerald-400'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {link.label}
                </Link>
              );
            })}
          </div>
        )}
      </header>

      {/* Live Market Ticker Strip */}
      <MarketTickerBar />

      {/* Main Page Outlet */}
      <main className="flex-1 max-w-7xl w-full min-w-0 mx-auto px-3 sm:px-4 md:px-6 py-4 sm:py-6 pb-24 lg:pb-8">
        <Outlet />
      </main>

      {/* Clean Global Footer */}
      <footer className="w-full max-w-full min-w-0 border-t border-slate-200 dark:border-slate-800/80 bg-white/95 dark:bg-slate-950/95 py-6 pb-24 lg:pb-6 text-xs text-slate-500 dark:text-slate-400 mt-auto transition-colors">
        <div className="max-w-7xl mx-auto px-4 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              to="/dashboard"
              className="flex items-center gap-2 font-extrabold text-sm tracking-tight text-slate-900 dark:text-slate-100 hover:text-emerald-600 dark:hover:text-emerald-400 transition select-none"
            >
              <div className="w-6 h-6 rounded-lg bg-gradient-to-tr from-emerald-500 to-teal-400 flex items-center justify-center shadow-md">
                <TrendingUp className="w-3.5 h-3.5 text-slate-950 stroke-[2.5]" />
              </div>
              <span>
                KHAN <span className="text-emerald-600 dark:text-emerald-400">EXCHANGE</span>
              </span>
            </Link>
          </div>

          {/* Contact Section */}
          <div className="flex flex-wrap items-center justify-center gap-4 text-xs">
            <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
              <span className="text-slate-400 dark:text-slate-500 font-medium">Developer:</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">NasratKhan</span>
            </div>
            <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">•</span>
            <a
              href="tel:093771726772"
              aria-label="Call 093771726772"
              className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 rounded-lg px-2 py-1 transition cursor-pointer"
            >
              <Phone className="w-3.5 h-3.5 text-emerald-500" />
              <span className="text-slate-400 dark:text-slate-500">Phone:</span>
              <span className="font-mono font-medium text-emerald-600 dark:text-emerald-400 hover:underline">093771726772</span>
            </a>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation Dock (Visible on mobile & tablet < lg) */}
      <nav
        aria-label="Mobile bottom navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 px-1.5 py-1.5 flex items-center justify-around shadow-2xl safe-area-bottom"
      >
        <Link
          to="/dashboard"
          className={`flex-1 flex flex-col items-center justify-center py-1 rounded-xl text-[10px] font-medium transition min-h-[44px] ${
            isActive('/dashboard')
              ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          <LayoutDashboard className="w-4 h-4 mb-0.5" />
          <span>Home</span>
        </Link>

        <Link
          to="/markets"
          className={`flex-1 flex flex-col items-center justify-center py-1 rounded-xl text-[10px] font-medium transition min-h-[44px] ${
            isActive('/markets')
              ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          <Globe2 className="w-4 h-4 mb-0.5" />
          <span>Markets</span>
        </Link>

        <Link
          to="/trade/BTC"
          className={`flex-1 flex flex-col items-center justify-center py-1 rounded-xl text-[10px] font-medium transition min-h-[44px] ${
            isActive('/trade')
              ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 font-bold'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          <div className="relative">
            <BarChart3 className="w-4 h-4 mb-0.5" />
          </div>
          <span>Trade</span>
        </Link>

        <Link
          to={user ? '/portfolio' : '/login'}
          className={`flex-1 flex flex-col items-center justify-center py-1 rounded-xl text-[10px] font-medium transition min-h-[44px] ${
            isActive('/portfolio')
              ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          <PieChart className="w-4 h-4 mb-0.5" />
          <span>Portfolio</span>
        </Link>

        <Link
          to={user ? '/wallet' : '/login'}
          className={`flex-1 flex flex-col items-center justify-center py-1 rounded-xl text-[10px] font-medium transition min-h-[44px] ${
            isActive('/wallet')
              ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          <Wallet className="w-4 h-4 mb-0.5" />
          <span>Wallet</span>
        </Link>
      </nav>

      {/* Global Modals */}
      <AuthModal />
      <DepositModal />
      <WithdrawModal />
    </div>
  );
}
