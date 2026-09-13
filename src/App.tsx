import React, { useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Layout } from './components/common/Layout.tsx';
import { ProtectedRoute, AdminRoute } from './components/common/ProtectedRoute.tsx';

// Pages
import { DashboardPage } from './pages/DashboardPage.tsx';
import { MarketsPage } from './pages/MarketsPage.tsx';
import { TradingPage } from './pages/TradingPage.tsx';
import { LoginPage } from './pages/LoginPage.tsx';
import { RegisterPage } from './pages/RegisterPage.tsx';
import { WalletPage } from './pages/WalletPage.tsx';
import { PortfolioPage } from './pages/PortfolioPage.tsx';
import { TradesPage } from './pages/TradesPage.tsx';
import { TransactionsPage } from './pages/TransactionsPage.tsx';
import { NotificationsPage } from './pages/NotificationsPage.tsx';
import { ProfilePage } from './pages/ProfilePage.tsx';
import { SecurityPage } from './pages/SecurityPage.tsx';
import { AdminPage } from './pages/AdminPage.tsx';

// Stores
import { useAuthStore } from './store/useAuthStore.ts';
import { useMarketStore } from './store/useMarketStore.ts';
import { useWalletStore } from './store/useWalletStore.ts';
import { useNotificationStore } from './store/useNotificationStore.ts';

export function App() {
  const { user, fetchMe } = useAuthStore();
  const { fetchMarkets, initRealtimeStream, closeRealtimeStream } = useMarketStore();
  const { fetchWallet } = useWalletStore();
  const { fetchNotifications } = useNotificationStore();

  useEffect(() => {
    // Initial fetch of user and markets
    fetchMe();
    fetchMarkets();
    initRealtimeStream();

    // Backup polling interval
    const interval = setInterval(() => {
      fetchMarkets();
    }, 10000);

    return () => {
      clearInterval(interval);
      closeRealtimeStream();
    };
  }, [fetchMe, fetchMarkets, initRealtimeStream, closeRealtimeStream]);

  useEffect(() => {
    if (user) {
      fetchWallet();
      fetchNotifications();
    }
  }, [user, fetchWallet, fetchNotifications]);

  return (
    <Routes>
      <Route element={<Layout />}>
        {/* Public Routes */}
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/markets" element={<MarketsPage />} />
        <Route path="/trade" element={<Navigate to="/trade/BTC" replace />} />
        <Route path="/trade/:symbol" element={<TradingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        {/* Authenticated Trader Protected Routes */}
        <Route
          path="/wallet"
          element={
            <ProtectedRoute>
              <WalletPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/portfolio"
          element={
            <ProtectedRoute>
              <PortfolioPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/trades"
          element={
            <ProtectedRoute>
              <TradesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/transactions"
          element={
            <ProtectedRoute>
              <TransactionsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/notifications"
          element={
            <ProtectedRoute>
              <NotificationsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <ProfilePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/security"
          element={
            <ProtectedRoute>
              <SecurityPage />
            </ProtectedRoute>
          }
        />

        {/* Admin Only Route */}
        <Route
          path="/admin"
          element={
            <AdminRoute>
              <AdminPage />
            </AdminRoute>
          }
        />

        {/* Catch-all */}
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Route>
    </Routes>
  );
}

export default App;
