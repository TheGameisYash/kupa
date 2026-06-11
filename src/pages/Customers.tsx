import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { formatCurrency, cn } from '../lib/utils';
import { Plus, Search, Edit2, Trash2, Eye, Phone, MapPin, Store, FileText, Users } from 'lucide-react';
import type { Customer } from '../types';

interface CustomerWithBalance extends Customer {
  total_purchases: number;
  total_paid: number;
  outstanding: number;
}

export default function Customers() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [customers, setCustomers] = useState<CustomerWithBalance[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [viewCustomer, setViewCustomer] = useState<CustomerWithBalance | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [form, setForm] = useState({ name: '', mobile: '', shop_name: '', address: '', gst_number: '', notes: '' });

  const loadCustomers = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const { data } = await supabase.from('customers').select('*').eq('user_id', user.id).order('created_at', { ascending: false });
    if (data) {
      const enriched = await Promise.all(data.map(async (c) => {
        const [salesRes, paymentsRes] = await Promise.all([
          supabase.from('sales').select('total_amount').eq('customer_id', c.id),
          supabase.from('payments').select('amount').eq('customer_id', c.id),
        ]);
        const totalPurchases = (salesRes.data || []).reduce((s, x) => s + Number(x.total_amount), 0);
        const totalPaid = (paymentsRes.data || []).reduce((s, x) => s + Number(x.amount), 0);
        return { ...c, total_purchases: totalPurchases, total_paid: totalPaid, outstanding: totalPurchases - totalPaid };
      }));
      setCustomers(enriched);
    }
    setLoading(false);
  }, [user]);

  useEffect(() => { loadCustomers(); }, [loadCustomers]);

  const filtered = customers.filter(c => c.name.toLowerCase().includes(search.toLowerCase()) || c.mobile.includes(search) || c.shop_name.toLowerCase().includes(search.toLowerCase()));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (editingCustomer) {
      await supabase.from('customers').update(form).eq('id', editingCustomer.id);
    } else {
      await supabase.from('customers').insert({ ...form, user_id: user.id });
    }
    setShowForm(false);
    setEditingCustomer(null);
    setForm({ name: '', mobile: '', shop_name: '', address: '', gst_number: '', notes: '' });
    loadCustomers();
  };

  const handleEdit = (customer: Customer) => {
    setEditingCustomer(customer);
    setForm({ name: customer.name, mobile: customer.mobile, shop_name: customer.shop_name || '', address: customer.address || '', gst_number: customer.gst_number || '', notes: customer.notes || '' });
    setShowForm(true);
  };

  const handleDelete = async (id: string) => {
    await supabase.from('customers').delete().eq('id', id);
    setDeleteConfirm(null);
    loadCustomers();
  };

  const openAdd = () => { setEditingCustomer(null); setForm({ name: '', mobile: '', shop_name: '', address: '', gst_number: '', notes: '' }); setShowForm(true); };

  if (loading) return <div className="flex items-center justify-center min-h-[50vh]"><div className="animate-spin w-8 h-8 border-4 border-green-500 border-t-transparent rounded-full" /></div>;

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-gray-900 dark:text-white">{t.customers.title}</h2>
        <button onClick={openAdd} className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-green-600 hover:bg-green-700 text-white text-sm font-medium transition-all shadow-sm"><Plus size={16} />{t.customers.add}</button>
      </div>

      <div className="relative">
        <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input type="text" value={search} onChange={e => setSearch(e.target.value)} placeholder={t.customers.search} className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-green-500 outline-none" />
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-12 text-gray-400 dark:text-gray-500"><Users size={40} className="mx-auto mb-3 opacity-50" /><p>{t.customers.noCustomers}</p></div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filtered.map(customer => (
            <div key={customer.id} className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4 hover:shadow-md transition-all">
              <div className="flex items-start justify-between mb-2">
                <div><h3 className="font-semibold text-gray-900 dark:text-white text-sm">{customer.name}</h3><p className="text-xs text-gray-500 dark:text-gray-400">{customer.shop_name}</p></div>
                <span className={cn('px-2 py-0.5 rounded-full text-xs font-medium', customer.outstanding > 0 ? 'bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-400' : 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400')}>
                  {customer.outstanding > 0 ? formatCurrency(customer.outstanding) : 'Clear'}
                </span>
              </div>
              <div className="space-y-1 text-xs text-gray-500 dark:text-gray-400 mb-3">
                <div className="flex items-center gap-1.5"><Phone size={12} />{customer.mobile}</div>
                {customer.address && <div className="flex items-center gap-1.5"><MapPin size={12} />{customer.address}</div>}
              </div>
              <div className="flex items-center gap-1.5 border-t border-gray-100 dark:border-gray-700 pt-2">
                <button onClick={() => setViewCustomer(customer)} className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg text-xs font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-colors"><Eye size={14} />{t.customers.viewProfile}</button>
                <button onClick={() => handleEdit(customer)} className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg text-xs font-medium text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"><Edit2 size={14} />{t.common.edit}</button>
                <button onClick={() => setDeleteConfirm(customer.id)} className="flex items-center justify-center p-1.5 rounded-lg text-xs text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"><Trash2 size={14} /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setShowForm(false)}>
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl max-w-md w-full p-6 max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">{editingCustomer ? t.customers.edit : t.customers.add}</h3>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t.customers.name} *</label><input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-green-500 outline-none" /></div>
              <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t.customers.mobile} *</label><input required value={form.mobile} onChange={e => setForm({ ...form, mobile: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-green-500 outline-none" /></div>
              <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t.customers.shopName}</label><input value={form.shop_name} onChange={e => setForm({ ...form, shop_name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-green-500 outline-none" /></div>
              <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t.customers.address}</label><input value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-green-500 outline-none" /></div>
              <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t.customers.gstNumber}</label><input value={form.gst_number} onChange={e => setForm({ ...form, gst_number: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-green-500 outline-none" /></div>
              <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t.customers.notes}</label><textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} rows={2} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-green-500 outline-none resize-none" /></div>
              <div className="flex gap-2 pt-2">
                <button type="submit" className="flex-1 py-2.5 rounded-lg bg-green-600 hover:bg-green-700 text-white text-sm font-medium transition-colors">{t.common.save}</button>
                <button type="button" onClick={() => setShowForm(false)} className="flex-1 py-2.5 rounded-lg bg-gray-200 dark:bg-gray-600 text-gray-700 dark:text-gray-300 text-sm font-medium transition-colors">{t.common.cancel}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {viewCustomer && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setViewCustomer(null)}>
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl max-w-md w-full p-6" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4"><h3 className="text-lg font-semibold text-gray-900 dark:text-white">{viewCustomer.name}</h3><button onClick={() => setViewCustomer(null)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">&times;</button></div>
            <div className="grid grid-cols-2 gap-3 mb-4">
              <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-3"><p className="text-xs text-gray-500 dark:text-gray-400">{t.ledger.totalPurchases}</p><p className="text-lg font-bold text-green-700 dark:text-green-400">{formatCurrency(viewCustomer.total_purchases)}</p></div>
              <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-3"><p className="text-xs text-gray-500 dark:text-gray-400">{t.ledger.totalPaid}</p><p className="text-lg font-bold text-blue-700 dark:text-blue-400">{formatCurrency(viewCustomer.total_paid)}</p></div>
              <div className="col-span-2 bg-orange-50 dark:bg-orange-900/20 rounded-lg p-3"><p className="text-xs text-gray-500 dark:text-gray-400">{t.ledger.outstandingBalance}</p><p className="text-lg font-bold text-orange-700 dark:text-orange-400">{formatCurrency(viewCustomer.outstanding)}</p></div>
            </div>
            <div className="space-y-2 text-sm">
              <div className="flex items-center gap-2 text-gray-600 dark:text-gray-400"><Phone size={14} />{viewCustomer.mobile}</div>
              <div className="flex items-center gap-2 text-gray-600 dark:text-gray-400"><Store size={14} />{viewCustomer.shop_name || '-'}</div>
              <div className="flex items-center gap-2 text-gray-600 dark:text-gray-400"><MapPin size={14} />{viewCustomer.address || '-'}</div>
              {viewCustomer.gst_number && <div className="flex items-center gap-2 text-gray-600 dark:text-gray-400"><FileText size={14} />GST: {viewCustomer.gst_number}</div>}
            </div>
          </div>
        </div>
      )}

      {deleteConfirm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setDeleteConfirm(null)}>
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl max-w-sm w-full p-6" onClick={e => e.stopPropagation()}>
            <p className="text-sm text-gray-700 dark:text-gray-300 mb-4">{t.customers.deleteConfirm}</p>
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
