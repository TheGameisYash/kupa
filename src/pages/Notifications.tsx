import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { formatCurrency, formatDate, cn } from '../lib/utils';
import { Bell, AlertTriangle, Package, AlertCircle, Check } from 'lucide-react';
import type { Notification } from '../types';

export default function Notifications() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);

  const loadNotifications = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const { data } = await supabase.from('notifications').select('*').eq('user_id', user.id).order('created_at', { ascending: false });
    setNotifications((data || []) as Notification[]);
    setLoading(false);
  }, [user]);

  useEffect(() => { loadNotifications(); }, [loadNotifications]);

  const generateNotifications = async () => {
    if (!user) return;
    const { data: customers } = await supabase.from('customers').select('*').eq('user_id', user.id);
    if (customers) {
      for (const c of customers) {
        const [salesRes, paymentsRes] = await Promise.all([
          supabase.from('sales').select('total_amount, date').eq('customer_id', c.id).lt('date', new Date(Date.now() - 30 * 86400000).toISOString().split('T')[0]),
          supabase.from('payments').select('amount').eq('customer_id', c.id),
        ]);
        const totalPurchases = (salesRes.data || []).reduce((s, x) => s + Number(x.total_amount), 0);
        const totalPaid = (paymentsRes.data || []).reduce((s, x) => s + Number(x.amount), 0);
        const outstanding = totalPurchases - totalPaid;
        if (outstanding > 5000) {
          const existing = await supabase.from('notifications').select('id').eq('reference_id', c.id).eq('type', 'large_outstanding').eq('user_id', user.id).maybeSingle();
          if (!existing.data) await supabase.from('notifications').insert({ type: 'large_outstanding', title: `Large Outstanding: ${c.name}`, message: `${c.name} has an outstanding balance of ${formatCurrency(outstanding)}`, reference_id: c.id, user_id: user.id });
        }
        if (outstanding > 0) {
          const lastPayment = await supabase.from('payments').select('date').eq('customer_id', c.id).order('date', { ascending: false }).limit(1);
          const lastPaymentDate = lastPayment.data?.[0]?.date;
          const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000).toISOString().split('T')[0];
          if (!lastPaymentDate || lastPaymentDate < thirtyDaysAgo) {
            const existing = await supabase.from('notifications').select('id').eq('reference_id', c.id).eq('type', 'overdue').eq('user_id', user.id).maybeSingle();
            if (!existing.data) await supabase.from('notifications').insert({ type: 'overdue', title: `Overdue Payment: ${c.name}`, message: `${c.name} has overdue payment. Outstanding: ${formatCurrency(outstanding)}`, reference_id: c.id, user_id: user.id });
          }
        }
      }
    }
    const { data: inventory } = await supabase.from('inventory').select('*').eq('user_id', user.id);
    if (inventory) {
      for (const item of inventory) {
        if (Number(item.remaining_stock) <= 10) {
          const existing = await supabase.from('notifications').select('id').eq('reference_id', item.id).eq('type', 'low_stock').eq('user_id', user.id).maybeSingle();
          if (!existing.data) await supabase.from('notifications').insert({ type: 'low_stock', title: `Low Stock: ${item.fruit_name}`, message: `${item.fruit_name} has only ${item.remaining_stock} units remaining`, reference_id: item.id, user_id: user.id });
        }
      }
    }
    loadNotifications();
  };

  const markAsRead = async (id: string) => { await supabase.from('notifications').update({ is_read: true }).eq('id', id); loadNotifications(); };
  const markAllRead = async () => { if (!user) return; await supabase.from('notifications').update({ is_read: true }).eq('user_id', user.id).eq('is_read', false); loadNotifications(); };

  const typeConfig = {
    overdue: { icon: AlertCircle, color: 'text-red-500', bg: 'bg-red-50 dark:bg-red-900/20', border: 'border-red-200 dark:border-red-800' },
    low_stock: { icon: Package, color: 'text-yellow-500', bg: 'bg-yellow-50 dark:bg-yellow-900/20', border: 'border-yellow-200 dark:border-yellow-800' },
    large_outstanding: { icon: AlertTriangle, color: 'text-orange-500', bg: 'bg-orange-50 dark:bg-orange-900/20', border: 'border-orange-200 dark:border-orange-800' },
  };

  const unreadCount = notifications.filter(n => !n.is_read).length;

  if (loading) return <div className="flex items-center justify-center min-h-[50vh]"><div className="animate-spin w-8 h-8 border-4 border-green-500 border-t-transparent rounded-full" /></div>;

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2"><h2 className="text-xl font-bold text-gray-900 dark:text-white">{t.notifications.title}</h2>{unreadCount > 0 && <span className="px-2 py-0.5 rounded-full bg-red-500 text-white text-xs font-bold">{unreadCount}</span>}</div>
        <div className="flex gap-2">
          <button onClick={generateNotifications} className="px-4 py-2 rounded-lg bg-green-600 hover:bg-green-700 text-white text-sm font-medium transition-colors">Check Alerts</button>
          {unreadCount > 0 && <button onClick={markAllRead} className="px-4 py-2 rounded-lg bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 text-sm font-medium transition-colors hover:bg-gray-300 dark:hover:bg-gray-600">{t.notifications.markAllRead}</button>}
        </div>
      </div>

      {notifications.length === 0 ? (
        <div className="text-center py-12 text-gray-400 dark:text-gray-500"><Bell size={40} className="mx-auto mb-3 opacity-50" /><p>{t.notifications.noNotifications}</p></div>
      ) : (
        <div className="space-y-2">{notifications.map(n => {
          const config = typeConfig[n.type];
          const Icon = config.icon;
          return (
            <div key={n.id} className={cn('rounded-xl border p-4 transition-all', config.bg, config.border, !n.is_read && 'ring-2 ring-green-500/20')}>
              <div className="flex items-start gap-3">
                <Icon size={20} className={cn(config.color, 'mt-0.5 flex-shrink-0')} />
                <div className="flex-1 min-w-0">
                  <h3 className={cn('text-sm font-semibold', n.is_read ? 'text-gray-600 dark:text-gray-400' : 'text-gray-900 dark:text-white')}>{n.title}</h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{n.message}</p>
                  <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">{formatDate(n.created_at)}</p>
                </div>
                {!n.is_read && <button onClick={() => markAsRead(n.id)} className="flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium text-green-600 dark:text-green-400 hover:bg-green-100 dark:hover:bg-green-900/30 transition-colors flex-shrink-0"><Check size={12} />{t.notifications.markRead}</button>}
              </div>
            </div>
          );
        })}</div>
      )}
    </div>
  );
}
