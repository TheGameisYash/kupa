import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { formatCurrency, formatDate } from '../lib/utils';
import { Plus, Edit2, Trash2, ShoppingCart } from 'lucide-react';
import type { Customer, Sale } from '../types';

export default function Sales() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [sales, setSales] = useState<(Sale & { customer?: Customer })[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingSale, setEditingSale] = useState<Sale | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [form, setForm] = useState({ date: new Date().toISOString().split('T')[0], customer_id: '', fruit_name: '', quantity: '', unit: 'Kg' as Sale['unit'], rate: '' });

  const totalAmount = Number(form.quantity) * Number(form.rate) || 0;

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const [salesRes, customersRes] = await Promise.all([
      supabase.from('sales').select('*, customer:customers(id, name, mobile)').eq('user_id', user.id).order('date', { ascending: false }),
      supabase.from('customers').select('*').eq('user_id', user.id).order('name'),
    ]);
    setSales((salesRes.data || []) as (Sale & { customer?: Customer })[]);
    setCustomers(customersRes.data || []);
    setLoading(false);
  }, [user]);

  useEffect(() => { loadData(); }, [loadData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const payload = { date: form.date, customer_id: form.customer_id, fruit_name: form.fruit_name, quantity: Number(form.quantity), unit: form.unit, rate: Number(form.rate), total_amount: totalAmount, user_id: user.id };
    if (editingSale) {
      await supabase.from('sales').update(payload).eq('id', editingSale.id);
    } else {
      await supabase.from('sales').insert(payload);
      const { data: invData } = await supabase.from('inventory').select('*').eq('fruit_name', form.fruit_name).eq('user_id', user.id).maybeSingle();
      if (invData) {
        const newSold = Number(invData.sold_stock) + Number(form.quantity);
        const newRemaining = Number(invData.available_stock) + Number(invData.incoming_stock) - newSold;
        await supabase.from('inventory').update({ sold_stock: newSold, remaining_stock: Math.max(0, newRemaining), updated_at: new Date().toISOString() }).eq('id', invData.id);
      }
    }
    setShowForm(false); setEditingSale(null); setForm({ date: new Date().toISOString().split('T')[0], customer_id: '', fruit_name: '', quantity: '', unit: 'Kg', rate: '' }); loadData();
  };

  const handleEdit = (sale: Sale) => { setEditingSale(sale); setForm({ date: sale.date, customer_id: sale.customer_id, fruit_name: sale.fruit_name, quantity: sale.quantity.toString(), unit: sale.unit, rate: sale.rate.toString() }); setShowForm(true); };
  const handleDelete = async (id: string) => { await supabase.from('sales').delete().eq('id', id); setDeleteConfirm(null); loadData(); };
  const openAdd = () => { setEditingSale(null); setForm({ date: new Date().toISOString().split('T')[0], customer_id: '', fruit_name: '', quantity: '', unit: 'Kg', rate: '' }); setShowForm(true); };

  if (loading) return <div className="flex items-center justify-center min-h-[50vh]"><div className="animate-spin w-8 h-8 border-4 border-green-500 border-t-transparent rounded-full" /></div>;

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-gray-900 dark:text-white">{t.sales.title}</h2>
        <button onClick={openAdd} className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-green-600 hover:bg-green-700 text-white text-sm font-medium transition-all shadow-sm"><Plus size={16} />{t.sales.add}</button>
      </div>

      {sales.length === 0 ? (
        <div className="text-center py-12 text-gray-400 dark:text-gray-500"><ShoppingCart size={40} className="mx-auto mb-3 opacity-50" /><p>{t.sales.noSales}</p></div>
      ) : (
        <div className="space-y-2">{sales.map(sale => (
          <div key={sale.id} className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4 flex items-center justify-between hover:shadow-sm transition-all">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1"><span className="font-semibold text-sm text-gray-900 dark:text-white">{sale.fruit_name}</span><span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400">{sale.quantity} {sale.unit}</span></div>
              <p className="text-xs text-gray-500 dark:text-gray-400">{sale.customer?.name} - {formatDate(sale.date)}</p>
              <p className="text-xs text-gray-400 dark:text-gray-500">Rate: {formatCurrency(sale.rate)}/{sale.unit}</p>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-bold text-green-600 dark:text-green-400 text-sm">{formatCurrency(sale.total_amount)}</span>
              <div className="flex items-center gap-1">
                <button onClick={() => handleEdit(sale)} className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"><Edit2 size={14} /></button>
                <button onClick={() => setDeleteConfirm(sale.id)} className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"><Trash2 size={14} /></button>
              </div>
            </div>
          </div>
        ))}</div>
      )}

      {showForm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setShowForm(false)}>
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl max-w-md w-full p-6 max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">{editingSale ? t.sales.edit : t.sales.add}</h3>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t.sales.date} *</label><input type="date" required value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-green-500 outline-none" /></div>
              <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t.sales.customer} *</label><select required value={form.customer_id} onChange={e => setForm({ ...form, customer_id: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-green-500 outline-none"><option value="">{t.sales.selectCustomer}</option>{customers.map(c => <option key={c.id} value={c.id}>{c.name} - {c.mobile}</option>)}</select></div>
              <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t.sales.fruitName} *</label><input required value={form.fruit_name} onChange={e => setForm({ ...form, fruit_name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-green-500 outline-none" /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t.sales.quantity} *</label><input type="number" step="0.01" required value={form.quantity} onChange={e => setForm({ ...form, quantity: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-green-500 outline-none" /></div>
                <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t.sales.unit}</label><select value={form.unit} onChange={e => setForm({ ...form, unit: e.target.value as Sale['unit'] })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-green-500 outline-none"><option value="Kg">Kg</option><option value="Box">Box</option><option value="Crate">Crate</option><option value="Dozen">Dozen</option></select></div>
              </div>
              <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t.sales.rate} *</label><input type="number" step="0.01" required value={form.rate} onChange={e => setForm({ ...form, rate: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-green-500 outline-none" /></div>
              <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-3"><p className="text-sm font-semibold text-green-700 dark:text-green-400">{t.sales.totalAmount}: {formatCurrency(totalAmount)}</p></div>
              <div className="flex gap-2 pt-2">
                <button type="submit" className="flex-1 py-2.5 rounded-lg bg-green-600 hover:bg-green-700 text-white text-sm font-medium transition-colors">{t.common.save}</button>
                <button type="button" onClick={() => setShowForm(false)} className="flex-1 py-2.5 rounded-lg bg-gray-200 dark:bg-gray-600 text-gray-700 dark:text-gray-300 text-sm font-medium transition-colors">{t.common.cancel}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteConfirm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setDeleteConfirm(null)}>
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl max-w-sm w-full p-6" onClick={e => e.stopPropagation()}>
            <p className="text-sm text-gray-700 dark:text-gray-300 mb-4">{t.sales.deleteConfirm}</p>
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
