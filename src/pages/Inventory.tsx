import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { cn } from '../lib/utils';
import { Plus, Edit2, Trash2, Package, AlertTriangle } from 'lucide-react';
import type { InventoryItem } from '../types';

export default function Inventory() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [form, setForm] = useState({ fruit_name: '', available_stock: '', incoming_stock: '', sold_stock: '', remaining_stock: '' });

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const { data } = await supabase.from('inventory').select('*').eq('user_id', user.id).order('fruit_name');
    setItems((data || []) as InventoryItem[]);
    setLoading(false);
  }, [user]);

  useEffect(() => { loadData(); }, [loadData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const payload = { fruit_name: form.fruit_name, available_stock: Number(form.available_stock), incoming_stock: Number(form.incoming_stock), sold_stock: Number(form.sold_stock), remaining_stock: Number(form.remaining_stock), user_id: user.id, updated_at: new Date().toISOString() };
    if (editingItem) { await supabase.from('inventory').update(payload).eq('id', editingItem.id); } else { await supabase.from('inventory').insert(payload); }
    setShowForm(false); setEditingItem(null); setForm({ fruit_name: '', available_stock: '', incoming_stock: '', sold_stock: '', remaining_stock: '' }); loadData();
  };

  const handleEdit = (item: InventoryItem) => { setEditingItem(item); setForm({ fruit_name: item.fruit_name, available_stock: item.available_stock.toString(), incoming_stock: item.incoming_stock.toString(), sold_stock: item.sold_stock.toString(), remaining_stock: item.remaining_stock.toString() }); setShowForm(true); };
  const handleDelete = async (id: string) => { await supabase.from('inventory').delete().eq('id', id); setDeleteConfirm(null); loadData(); };
  const openAdd = () => { setEditingItem(null); setForm({ fruit_name: '', available_stock: '', incoming_stock: '', sold_stock: '', remaining_stock: '' }); setShowForm(true); };

  const isLowStock = (item: InventoryItem) => item.remaining_stock <= 10 && item.remaining_stock > 0;
  const isOutOfStock = (item: InventoryItem) => item.remaining_stock <= 0;

  if (loading) return <div className="flex items-center justify-center min-h-[50vh]"><div className="animate-spin w-8 h-8 border-4 border-green-500 border-t-transparent rounded-full" /></div>;

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-gray-900 dark:text-white">{t.inventory.title}</h2>
        <button onClick={openAdd} className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-green-600 hover:bg-green-700 text-white text-sm font-medium transition-all shadow-sm"><Plus size={16} />{t.inventory.add}</button>
      </div>

      {items.length === 0 ? (
        <div className="text-center py-12 text-gray-400 dark:text-gray-500"><Package size={40} className="mx-auto mb-3 opacity-50" /><p>{t.inventory.noItems}</p></div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">{items.map(item => (
          <div key={item.id} className={cn('bg-white dark:bg-gray-800 rounded-xl border p-4 hover:shadow-md transition-all', isOutOfStock(item) ? 'border-red-300 dark:border-red-800' : isLowStock(item) ? 'border-yellow-300 dark:border-yellow-800' : 'border-gray-200 dark:border-gray-700')}>
            <div className="flex items-start justify-between mb-3">
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-white text-sm flex items-center gap-2">{item.fruit_name}{(isLowStock(item) || isOutOfStock(item)) && <AlertTriangle size={14} className={isOutOfStock(item) ? 'text-red-500' : 'text-yellow-500'} />}</h3>
                {isOutOfStock(item) && <span className="text-xs text-red-500 font-medium">Out of Stock</span>}
                {isLowStock(item) && !isOutOfStock(item) && <span className="text-xs text-yellow-500 font-medium">{t.inventory.lowStock}</span>}
              </div>
              <div className="flex items-center gap-1">
                <button onClick={() => handleEdit(item)} className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700"><Edit2 size={14} /></button>
                <button onClick={() => setDeleteConfirm(item.id)} className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20"><Trash2 size={14} /></button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-2"><p className="text-gray-500 dark:text-gray-400">{t.inventory.availableStock}</p><p className="font-bold text-green-700 dark:text-green-400">{item.available_stock}</p></div>
              <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-2"><p className="text-gray-500 dark:text-gray-400">{t.inventory.incomingStock}</p><p className="font-bold text-blue-700 dark:text-blue-400">{item.incoming_stock}</p></div>
              <div className="bg-orange-50 dark:bg-orange-900/20 rounded-lg p-2"><p className="text-gray-500 dark:text-gray-400">{t.inventory.soldStock}</p><p className="font-bold text-orange-700 dark:text-orange-400">{item.sold_stock}</p></div>
              <div className="bg-emerald-50 dark:bg-emerald-900/20 rounded-lg p-2"><p className="text-gray-500 dark:text-gray-400">{t.inventory.remainingStock}</p><p className={cn('font-bold', isOutOfStock(item) ? 'text-red-700 dark:text-red-400' : isLowStock(item) ? 'text-yellow-700 dark:text-yellow-400' : 'text-emerald-700 dark:text-emerald-400')}>{item.remaining_stock}</p></div>
            </div>
          </div>
        ))}</div>
      )}

      {showForm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setShowForm(false)}>
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl max-w-md w-full p-6 max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">{editingItem ? t.inventory.edit : t.inventory.add}</h3>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t.inventory.fruitName} *</label><input required value={form.fruit_name} onChange={e => setForm({ ...form, fruit_name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-green-500 outline-none" /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t.inventory.availableStock}</label><input type="number" step="0.01" value={form.available_stock} onChange={e => setForm({ ...form, available_stock: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-green-500 outline-none" /></div>
                <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t.inventory.incomingStock}</label><input type="number" step="0.01" value={form.incoming_stock} onChange={e => setForm({ ...form, incoming_stock: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-green-500 outline-none" /></div>
                <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t.inventory.soldStock}</label><input type="number" step="0.01" value={form.sold_stock} onChange={e => setForm({ ...form, sold_stock: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-green-500 outline-none" /></div>
                <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t.inventory.remainingStock}</label><input type="number" step="0.01" value={form.remaining_stock} onChange={e => setForm({ ...form, remaining_stock: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-green-500 outline-none" /></div>
              </div>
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
            <p className="text-sm text-gray-700 dark:text-gray-300 mb-4">{t.inventory.deleteConfirm}</p>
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
