import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { formatCurrency, formatDate } from '../lib/utils';
import { AlertCircle } from 'lucide-react';
import type { Customer, CustomerBalance } from '../types';

export default function Outstanding() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [balances, setBalances] = useState<CustomerBalance[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { if (user) loadOutstanding(); }, [user]);

  const loadOutstanding = async () => {
    setLoading(true);
    const { data: customers } = await supabase.from('customers').select('*').eq('user_id', user!.id);
    if (!customers) { setLoading(false); return; }
    const results: CustomerBalance[] = [];
    for (const c of customers) {
      const [salesRes, paymentsRes] = await Promise.all([
        supabase.from('sales').select('total_amount').eq('customer_id', c.id),
        supabase.from('payments').select('amount, date').eq('customer_id', c.id).order('date', { ascending: false }),
      ]);
      const totalPurchases = (salesRes.data || []).reduce((s, x) => s + Number(x.total_amount), 0);
      const totalPaid = (paymentsRes.data || []).reduce((s, x) => s + Number(x.amount), 0);
      const outstanding = totalPurchases - totalPaid;
      if (outstanding > 0) results.push({ customer: c as Customer, total_purchases: totalPurchases, total_paid: totalPaid, outstanding, last_payment_date: paymentsRes.data?.[0]?.date || null });
    }
    results.sort((a, b) => b.outstanding - a.outstanding);
    setBalances(results);
    setLoading(false);
  };

  if (loading) return <div className="flex items-center justify-center min-h-[50vh]"><div className="animate-spin w-8 h-8 border-4 border-green-500 border-t-transparent rounded-full" /></div>;

  const totalOutstanding = balances.reduce((s, b) => s + b.outstanding, 0);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-gray-900 dark:text-white">{t.outstanding.title}</h2>
        <div className="bg-orange-50 dark:bg-orange-900/20 px-3 py-1.5 rounded-lg border border-orange-200 dark:border-orange-800">
          <span className="text-xs text-gray-500 dark:text-gray-400">Total: </span>
          <span className="text-sm font-bold text-orange-700 dark:text-orange-400">{formatCurrency(totalOutstanding)}</span>
        </div>
      </div>

      {balances.length === 0 ? (
        <div className="text-center py-12 text-gray-400 dark:text-gray-500"><AlertCircle size={40} className="mx-auto mb-3 opacity-50" /><p>{t.outstanding.noOutstanding}</p></div>
      ) : (
        <div className="space-y-2">{balances.map(b => (
          <div key={b.customer.id} className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4 hover:shadow-sm transition-all">
            <div className="flex items-center justify-between">
              <div><h3 className="font-semibold text-gray-900 dark:text-white text-sm">{b.customer.name}</h3><p className="text-xs text-gray-500 dark:text-gray-400">{b.customer.mobile}</p>
                {b.last_payment_date && <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">{t.outstanding.lastPayment}: {formatDate(b.last_payment_date)}</p>}
              </div>
              <div className="text-right"><p className="text-lg font-bold text-orange-600 dark:text-orange-400">{formatCurrency(b.outstanding)}</p><p className="text-xs text-gray-400 dark:text-gray-500">{t.ledger.totalPaid}: {formatCurrency(b.total_paid)}</p></div>
            </div>
            <div className="mt-2"><div className="w-full bg-gray-200 dark:bg-gray-600 rounded-full h-2"><div className="bg-orange-500 rounded-full h-2 transition-all" style={{ width: `${Math.min(100, (b.outstanding / b.total_purchases) * 100)}%` }} /></div></div>
          </div>
        ))}</div>
      )}
    </div>
  );
}
