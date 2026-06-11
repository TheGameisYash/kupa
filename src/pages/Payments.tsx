import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { formatCurrency, formatDate, cn } from '../lib/utils';
import { Plus, Edit2, Trash2, CreditCard } from 'lucide-react';
import type { Customer, Payment } from '../types';

export default function Payments() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [payments, setPayments] = useState<(Payment & { customer?: Customer })[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingPayment, setEditingPayment] = useState<Payment | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [form, setForm] = useState({ date: new Date().toISOString().split('T')[0], customer_id: '', payment_method: 'Cash' as Payment['payment_method'], amount: '' });

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const [paymentsRes, customersRes] = await Promise.all([
      supabase.from('payments').select('*, customer:customers(id, name, mobile)').eq('user_id', user.id).order('date', { ascending: false }),
      supabase.from('customers').select('*').eq('user_id', user.id).order('name'),
    ]);
    setPayments((paymentsRes.data || []) as (Payment & { customer?: Customer })[]);
    setCustomers(customersRes.data || []);
    setLoading(false);
  }, [user]);

  useEffect(() => { loadData(); }, [loadData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const payload = { date: form.date, customer_id: form.customer_id, payment_method: form.payment_method, amount: Number(form.amount), user_id: user.id };
    if (editingPayment) { await supabase.from('payments').update(payload).eq('id', editingPayment.id); } else { await supabase.from('payments').insert(payload); }
    setShowForm(false); setEditingPayment(null); setForm({ date: new Date().toISOString().split('T')[0], customer_id: '', payment_method: 'Cash', amount: '' }); loadData();
  };

  const handleEdit = (payment: Payment) => { setEditingPayment(payment); setForm({ date: payment.date, customer_id: payment.customer_id, payment_method: payment.payment_method, amount: payment.amount.toString() }); setShowForm(true); };
  const handleDelete = async (id: string) => { await supabase.from('payments').delete().eq('id', id); setDeleteConfirm(null); loadData(); };
  const openAdd = () => { setEditingPayment(null); setForm({ date: new Date().toISOString().split('T')[0], customer_id: '', payment_method: 'Cash', amount: '' }); setShowForm(true); };

  const methodColors: Record<string, string> = { Cash: 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400', UPI: 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400', 'Bank Transfer': 'bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-400' };

  if (loading) return <div className="flex items-center justify-center min-h-[50vh]"><div className="animate-spin w-8 h-8 border-4 border-green-500 border-t-transparent rounded-full" /></div>;

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-gray-900 dark:text-white">{t.payments.title}</h2>
        <button onClick={openAdd} className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition-all shadow-sm"><Plus size={16} />{t.payments.add}</button>
      </div>

      {payments.length === 0 ? (
        <div className="text-center py-12 text-gray-400 dark:text-gray-500"><CreditCard size={40} className="mx-auto mb-3 opacity-50" /><p>{t.payments.noPayments}</p></div>
      ) : (
        <div className="space-y-2">{payments.map(payment => (
          <div key={payment.id} className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4 flex items-center justify-between hover:shadow-sm transition-all">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1"><span className="font-semibold text-sm text-gray-900 dark:text-white">{payment.customer?.name}</span><span className={cn('text-xs px-2 py-0.5 rounded-full font-medium', methodColors[payment.payment_method] || methodColors.Cash)}>{t.payments[payment.payment_method === 'Bank Transfer' ? 'bankTransfer' : payment.payment_method.toLowerCase() as 'cash' | 'upi']}</span></div>
              <p className="text-xs text-gray-500 dark:text-gray-400">{formatDate(payment.date)}</p>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-bold text-blue-600 dark:text-blue-400 text-sm">{formatCurrency(payment.amount)}</span>
              <div className="flex items-center gap-1">
                <button onClick={() => handleEdit(payment)} className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"><Edit2 size={14} /></button>
                <button onClick={() => setDeleteConfirm(payment.id)} className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"><Trash2 size={14} /></button>
              </div>
            </div>
          </div>
        ))}</div>
      )}

      {showForm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setShowForm(false)}>
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl max-w-md w-full p-6" onClick={e => e.stopPropagation()}>
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">{editingPayment ? t.payments.edit : t.payments.add}</h3>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t.payments.date} *</label><input type="date" required value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-green-500 outline-none" /></div>
              <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t.payments.customer} *</label><select required value={form.customer_id} onChange={e => setForm({ ...form, customer_id: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-green-500 outline-none"><option value="">{t.payments.selectCustomer}</option>{customers.map(c => <option key={c.id} value={c.id}>{c.name} - {c.mobile}</option>)}</select></div>
              <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t.payments.method}</label><select value={form.payment_method} onChange={e => setForm({ ...form, payment_method: e.target.value as Payment['payment_method'] })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-green-500 outline-none"><option value="Cash">{t.payments.cash}</option><option value="UPI">{t.payments.upi}</option><option value="Bank Transfer">{t.payments.bankTransfer}</option></select></div>
              <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t.payments.amount} *</label><input type="number" step="0.01" required value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-green-500 outline-none" /></div>
              <div className="flex gap-2 pt-2">
                <button type="submit" className="flex-1 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition-colors">{t.common.save}</button>
                <button type="button" onClick={() => setShowForm(false)} className="flex-1 py-2.5 rounded-lg bg-gray-200 dark:bg-gray-600 text-gray-700 dark:text-gray-300 text-sm font-medium transition-colors">{t.common.cancel}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteConfirm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setDeleteConfirm(null)}>
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl max-w-sm w-full p-6" onClick={e => e.stopPropagation()}>
            <p className="text-sm text-gray-700 dark:text-gray-300 mb-4">{t.payments.deleteConfirm}</p>
            <div className="flex gap-2">
              <button onClick={() => handleDelete(deleteConfirm)} className="flex-1 py-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-medium transition-colors">{t.common.delete}</button>
              <button onClick={() => setDeleteConfirm(null)} className="flex-1 py-2.5 rounded-lg bg-gray-200 dark:bg-gray-600 text-gray-700 dark:text-gray-300 text-sm font-medium transition-colors">{t.common.cancel}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
