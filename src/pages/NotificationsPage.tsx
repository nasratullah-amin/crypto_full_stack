import React, { useState, useEffect, useMemo } from 'react';
import { useNotificationStore } from '../store/useNotificationStore.ts';
import {
  Bell,
  CheckCheck,
  Filter,
  Shield,
  ArrowDownRight,
  ArrowUpRight,
  TrendingUp,
  Info,
  CheckCircle2,
  Trash2,
} from 'lucide-react';

export function NotificationsPage() {
  const { notifications, unreadCount, fetchNotifications, markAsRead, markAllAsRead } =
    useNotificationStore();

  const [categoryFilter, setCategoryFilter] = useState<'ALL' | 'UNREAD' | 'TRADE' | 'DEPOSIT' | 'SECURITY'>('ALL');

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const filtered = useMemo(() => {
    let list = [...notifications];

    if (categoryFilter === 'UNREAD') {
      list = list.filter((n) => !n.isRead);
    } else if (categoryFilter === 'TRADE') {
      list = list.filter((n) => n.type === 'TRADE');
    } else if (categoryFilter === 'DEPOSIT') {
      list = list.filter((n) => n.type === 'DEPOSIT' || n.type === 'WITHDRAWAL');
    } else if (categoryFilter === 'SECURITY') {
      list = list.filter((n) => n.type === 'SECURITY' || n.type === 'SYSTEM');
    }

    return list;
  }, [notifications, categoryFilter]);

  const getIcon = (type: string) => {
    switch (type) {
      case 'TRADE':
        return <TrendingUp className="w-4 h-4 text-emerald-400" />;
      case 'DEPOSIT':
        return <ArrowDownRight className="w-4 h-4 text-emerald-400" />;
      case 'WITHDRAWAL':
        return <ArrowUpRight className="w-4 h-4 text-rose-400" />;
      case 'SECURITY':
        return <Shield className="w-4 h-4 text-indigo-400" />;
      default:
        return <Info className="w-4 h-4 text-sky-400" />;
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-extrabold text-slate-100 flex items-center gap-2">
            <Bell className="w-5 h-5 text-emerald-400" /> Notifications & Activity Center
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Real-time trade executions, system audits, and security alerts
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            onClick={markAllAsRead}
            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-emerald-400 border border-slate-700/60 rounded-xl text-xs font-semibold flex items-center gap-2 transition"
          >
            <CheckCheck className="w-4 h-4" /> Mark All as Read ({unreadCount})
          </button>
        )}
      </div>

      {/* Filter Tabs */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-4 flex flex-wrap items-center gap-2">
        {(['ALL', 'UNREAD', 'TRADE', 'DEPOSIT', 'SECURITY'] as const).map((cat) => (
          <button
            key={cat}
            onClick={() => setCategoryFilter(cat)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
              categoryFilter === cat
                ? 'bg-slate-800 text-emerald-400 shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {cat === 'ALL'
              ? 'All Notifications'
              : cat === 'UNREAD'
              ? `Unread (${unreadCount})`
              : cat === 'TRADE'
              ? 'Trade Alerts'
              : cat === 'DEPOSIT'
              ? 'Wallet & Funds'
              : 'Security & System'}
          </button>
        ))}
      </div>

      {/* Notifications List */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-sm">
        {filtered.length === 0 ? (
          <div className="text-center py-12 text-slate-500 text-xs">
            No notifications found in this category.
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((n) => (
              <div
                key={n.id}
                onClick={() => !n.isRead && markAsRead(n.id)}
                className={`p-4 rounded-2xl border transition cursor-pointer flex items-start gap-3.5 ${
                  n.isRead
                    ? 'bg-slate-950/40 border-slate-800/50 opacity-75'
                    : 'bg-slate-800/60 border-emerald-500/30 shadow-md shadow-emerald-500/5'
                }`}
              >
                <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex-shrink-0 mt-0.5">
                  {getIcon(n.type)}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs font-bold text-slate-200">{n.title}</h4>
                    <span className="text-[10px] text-slate-400 font-mono">
                      {new Date(n.createdAt).toLocaleTimeString()}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">{n.message}</p>
                  <div className="mt-2 flex items-center gap-2">
                    <span className="text-[9px] uppercase font-mono px-2 py-0.5 rounded bg-slate-950 text-slate-400 border border-slate-800">
                      {n.type}
                    </span>
                    {!n.isRead && (
                      <span className="text-[9px] text-emerald-400 font-semibold flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> Unread
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
