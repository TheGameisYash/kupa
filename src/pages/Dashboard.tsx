import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { formatCurrency, formatDate, cn } from '../lib/utils';
import { TrendingUp, Users, AlertCircle, CreditCard, ShoppingCart, Plus } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import type { Customer, Sale, Payment } from '../types';

interface DashboardStats {
  todaySales: number;
  totalCustomers: number;
  outstandingAmount: number;
  todayPayments: number;
}

export default function Dashboard({ onNavigate }: { onNavigate: (page: string) => void }) {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [stats, setStats] = useState<DashboardStats>({ todaySales: 0, totalCustomers: 0, outstandingAmount: 0, todayPayments: 0 });
  const [monthlyData, setMonthlyData] = useState<{ month: string; sales: number }[]>([]);
  const [recentSales, setRecentSales] = useState<(Sale & { customer?: Customer })[]>([]);
  const [recentPayments, setRecentPayments] = useState<(Payment & { customer?: Customer })[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    loadDashboard();
  }, [user]);

  const loadDashboard = async () => {
    setLoading(true);
    const today = new Date().toISOString().split('T')[0];

    const [salesRes, paymentsRes, customersRes] = await Promise.all([
      supabase.from('sales').select('*, customer:customers(id, name, mobile)').eq('user_id', user!.id).gte('date', today).order('created_at', { ascending: false }),
      supabase.from('payments').select('*, customer:customers(id, name, mobile)').eq('user_id', user!.id).gte('date', today).order('created_at', { ascending: false }),
      supabase.from('customers').select('id').eq('user_id', user!.id),
    ]);

    const todaySalesTotal = (salesRes.data || []).reduce((sum, s) => sum + Number(s.total_amount), 0);
    const todayPaymentsTotal = (paymentsRes.data || []).reduce((sum, p) => sum + Number(p.amount), 0);

    const allSales = await supabase.from('sales').select('total_amount').eq('user_id', user!.id);
    const allPayments = await supabase.from('payments').select('amount').eq('user_id', user!.id);
    const totalSalesAmount = (allSales.data || []).reduce((sum, s) => sum + Number(s.total_amount), 0);
    const totalPaymentsAmount = (allPayments.data || []).reduce((sum, p) => sum + Number(p.amount), 0);

    setStats({ todaySales: todaySalesTotal, totalCustomers: (customersRes.data || []).length, outstandingAmount: totalSalesAmount - totalPaymentsAmount, todayPayments: todayPaymentsTotal });
    setRecentSales((salesRes.data || []).slice(0, 5) as (Sale & { customer?: Customer })[]);
    setRecentPayments((paymentsRes.data || []).slice(0, 5) as (Payment & { customer?: Customer })[]);

    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    const monthlySales = await supabase.from('sales').select('date, total_amount').eq('user_id', user!.id).gte('date', sixMonthsAgo.toISOString().split('T')[0]);
    const monthMap = new Map<string, number>();
    (monthlySales.data || []).forEach(s => {
      const monthKey = new Date(s.date).toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
      monthMap.set(monthKey, (monthMap.get(monthKey) || 0) + Number(s.total_amount));
    });
    const monthNames = [];
    for (let i = 5; i >= 0; i--) { const d = new Date(); d.setMonth(d.getMonth() - i); monthNames.push(d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' })); }
    setMonthlyData(monthNames.map(m => ({ month: m, sales: monthMap.get(m) || 0 })));
    setLoading(false);
  };

  const statCards = [
    { label: t.dashboard.todaySales, value: formatCurrency(stats.todaySales), icon: TrendingUp, color: 'from-green-500 to-green-600', bg: 'bg-green-50 dark:bg-green-900/20' },
    { label: t.dashboard.totalCustomers, value: stats.totalCustomers.toString(), icon: Users, color: 'from-blue-500 to-blue-600', bg: 'bg-blue-50 dark:bg-blue-900/20' },
    { label: t.dashboard.outstandingAmount, value: formatCurrency(stats.outstandingAmount), icon: AlertCircle, color: 'from-orange-500 to-orange-600', bg: 'bg-orange-50 dark:bg-orange-900/20' },
    { label: t.dashboard.todayPayments, value: formatCurrency(stats.todayPayments), icon: CreditCard, color: 'from-emerald-500 to-emerald-600', bg: 'bg-emerald-50 dark:bg-emerald-900/20' },
  ];

  const quickActions = [
    { label: t.sales.add, icon: ShoppingCart, page: '/sales', color: 'bg-green-600 hover:bg-green-700' },
    { label: t.payments.add, icon: CreditCard, page: '/payments', color: 'bg-blue-600 hover:bg-blue-700' },
    { label: t.customers.add, icon: Plus, page: '/customers', color: 'bg-orange-600 hover:bg-orange-700' },
  ];

  if (loading) return <div className="flex items-center justify-center min-h-[50vh]"><div className="animate-spin w-8 h-8 border-4 border-green-500 border-t-transparent rounded-full" /></div>;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4">
        {statCards.map(card => (
          <div key={card.label} className={cn(card.bg, 'rounded-xl p-4 border border-gray-200/50 dark:border-gray-700/50 transition-all hover:shadow-md')}>
            <div className={cn('w-9 h-9 rounded-lg bg-gradient-to-br flex items-center justify-center mb-2', card.color)}>
              <card.icon size={18} className="text-white" />
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400 font-medium">{card.label}</p>
            <p className="text-lg lg:text-xl font-bold text-gray-900 dark:text-white mt-0.5">{card.value}</p>
          </div>
        ))}
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4">
        <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">{t.dashboard.quickActions}</h3>
        <div className="flex flex-wrap gap-2">
          {quickActions.map(action => (
            <button key={action.page} onClick={() => onNavigate(action.page)} className={cn(action.color, 'flex items-center gap-2 px-4 py-2 rounded-lg text-white text-sm font-medium transition-all shadow-sm hover:shadow-md')}>
              <action.icon size={16} />{action.label}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4">
        <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-4">{t.dashboard.monthlySummary}</h3>
        {monthlyData.length > 0 ? (
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={monthlyData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis dataKey="month" tick={{ fontSize: 12 }} stroke="#9ca3af" />
              <YAxis tick={{ fontSize: 12 }} stroke="#9ca3af" />
              <Tooltip formatter={(value) => formatCurrency(Number(value))} />
              <Bar dataKey="sales" fill="#22c55e" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        ) : <p className="text-sm text-gray-400 dark:text-gray-500 text-center py-8">{t.dashboard.noData}</p>}
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4">
          <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">{t.dashboard.recentTransactions} (Sales)</h3>
          {recentSales.length === 0 ? <p className="text-sm text-gray-400 dark:text-gray-500 text-center py-6">{t.dashboard.noData}</p> : (
            <div className="space-y-2">{recentSales.map(sale => (
              <div key={sale.id} className="flex items-center justify-between p-2.5 rounded-lg bg-gray-50 dark:bg-gray-700/50">
                <div><p className="text-sm font-medium text-gray-900 dark:text-white">{sale.fruit_name}</p><p className="text-xs text-gray-500 dark:text-gray-400">{sale.customer?.name} - {formatDate(sale.date)}</p></div>
                <span className="text-sm font-semibold text-green-600 dark:text-green-400">{formatCurrency(sale.total_amount)}</span>
              </div>
            ))}</div>
          )}
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4">
          <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">{t.dashboard.recentTransactions} (Payments)</h3>
          {recentPayments.length === 0 ? <p className="text-sm text-gray-400 dark:text-gray-500 text-center py-6">{t.dashboard.noData}</p> : (
            <div className="space-y-2">{recentPayments.map(payment => (
              <div key={payment.id} className="flex items-center justify-between p-2.5 rounded-lg bg-gray-50 dark:bg-gray-700/50">
                <div><p className="text-sm font-medium text-gray-900 dark:text-white">{payment.payment_method}</p><p className="text-xs text-gray-500 dark:text-gray-400">{payment.customer?.name} - {formatDate(payment.date)}</p></div>
                <span className="text-sm font-semibold text-blue-600 dark:text-blue-400">{formatCurrency(payment.amount)}</span>
              </div>
            ))}</div>
          )}
        </div>
      </div>
    </div>
  );
}
