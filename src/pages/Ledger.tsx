import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { formatCurrency, formatDate, getWhatsAppUrl } from '../lib/utils';
import { BookOpen, MessageCircle, Printer, Filter } from 'lucide-react';
import type { Customer, Sale, Payment, LedgerEntry } from '../types';
import { QRCodeSVG } from 'qrcode.react';

export default function Ledger() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [totalPurchases, setTotalPurchases] = useState(0);
  const [totalPaid, setTotalPaid] = useState(0);
  const [totalCrates, setTotalCrates] = useState(0);
  const [totalBoxes, setTotalBoxes] = useState(0);
  const [totalKg, setTotalKg] = useState(0);
  const [totalDozen, setTotalDozen] = useState(0);
  const [loading, setLoading] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => { if (user) supabase.from('customers').select('*').eq('user_id', user.id).order('name').then(({ data }) => setCustomers(data || [])); }, [user]);

  const loadLedger = async () => {
    if (!user || !selectedCustomer) return;
    setLoading(true);
    let salesQuery = supabase.from('sales').select('*').eq('customer_id', selectedCustomer).eq('user_id', user.id).order('date', { ascending: true });
    let paymentsQuery = supabase.from('payments').select('*').eq('customer_id', selectedCustomer).eq('user_id', user.id).order('date', { ascending: true });
    if (fromDate) { salesQuery = salesQuery.gte('date', fromDate); paymentsQuery = paymentsQuery.gte('date', fromDate); }
    if (toDate) { salesQuery = salesQuery.lte('date', toDate); paymentsQuery = paymentsQuery.lte('date', toDate); }
    const [salesRes, paymentsRes] = await Promise.all([salesQuery, paymentsQuery]);
    const sales = (salesRes.data || []) as Sale[];
    const payments = (paymentsRes.data || []) as Payment[];
    const allEntries: { date: string; type: 'sale' | 'payment'; description: string; amount: number }[] = [
      ...sales.map(s => ({ date: s.date, type: 'sale' as const, description: `${s.fruit_name} - ${s.quantity} ${s.unit} @ ${s.rate}`, amount: Number(s.total_amount) })),
      ...payments.map(p => ({ date: p.date, type: 'payment' as const, description: `Payment via ${p.payment_method}`, amount: Number(p.amount) })),
    ].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    let runningBalance = 0;
    const ledgerEntries: LedgerEntry[] = allEntries.map(e => {
      if (e.type === 'sale') runningBalance += e.amount; else runningBalance -= e.amount;
      return { date: e.date, type: e.type, description: e.description, sale_amount: e.type === 'sale' ? e.amount : 0, payment_amount: e.type === 'payment' ? e.amount : 0, running_balance: runningBalance };
    });
    setEntries(ledgerEntries);
    setTotalPurchases(sales.reduce((s, x) => s + Number(x.total_amount), 0));
    setTotalPaid(payments.reduce((s, x) => s + Number(x.amount), 0));
    setTotalCrates(sales.filter(s => s.unit === 'Crate').reduce((sum, s) => sum + Number(s.quantity), 0));
    setTotalBoxes(sales.filter(s => s.unit === 'Box').reduce((sum, s) => sum + Number(s.quantity), 0));
    setTotalKg(sales.filter(s => s.unit === 'Kg').reduce((sum, s) => sum + Number(s.quantity), 0));
    setTotalDozen(sales.filter(s => s.unit === 'Dozen').reduce((sum, s) => sum + Number(s.quantity), 0));
    setLoading(false);
  };

  useEffect(() => { if (selectedCustomer) loadLedger(); }, [selectedCustomer, fromDate, toDate]);

  const customer = customers.find(c => c.id === selectedCustomer);
  const sendWhatsApp = () => {
    if (!customer) return;
    const message = `Kupa Fruit Mandi\nCustomer: ${customer.name}\nTotal Purchase: ${formatCurrency(totalPurchases)}\nTotal Paid: ${formatCurrency(totalPaid)}\nOutstanding Balance: ${formatCurrency(totalPurchases - totalPaid)}\nThank you for your business.`;
    window.open(getWhatsAppUrl(customer.mobile, message), '_blank');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-gray-900 dark:text-white">{t.ledger.title}</h2>
        <button onClick={() => setShowFilters(!showFilters)} className="flex items-center gap-2 px-4 py-2 rounded-lg bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 text-sm font-medium"><Filter size={16} />{t.ledger.dateRange}</button>
      </div>

      <select value={selectedCustomer} onChange={e => setSelectedCustomer(e.target.value)} className="w-full px-3 py-2.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-primary-500 outline-none">
        <option value="">{t.ledger.customer}</option>
        {customers.map(c => <option key={c.id} value={c.id}>{c.name} - {c.mobile}</option>)}
      </select>

      {showFilters && (
        <div className="grid grid-cols-2 gap-3 bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4">
          <div><label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">{t.ledger.fromDate}</label><input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-primary-500 outline-none" /></div>
          <div><label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">{t.ledger.toDate}</label><input type="date" value={toDate} onChange={e => setToDate(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-primary-500 outline-none" /></div>
        </div>
      )}

      {loading && <div className="flex items-center justify-center py-8"><div className="animate-spin w-6 h-6 border-3 border-primary-500 border-t-transparent rounded-full" /></div>}

      {selectedCustomer && !loading && (
        <>
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-primary-50 dark:bg-primary-900/20 rounded-xl p-3 border border-primary-200 dark:border-primary-800"><p className="text-xs text-gray-500 dark:text-gray-400">{t.ledger.totalPurchases}</p><p className="text-sm font-bold text-primary-700 dark:text-primary-300">{formatCurrency(totalPurchases)}</p></div>
            <div className="bg-blue-50 dark:bg-blue-900/20 rounded-xl p-3 border border-blue-200 dark:border-blue-800"><p className="text-xs text-gray-500 dark:text-gray-400">{t.ledger.totalPaid}</p><p className="text-sm font-bold text-blue-700 dark:text-blue-400">{formatCurrency(totalPaid)}</p></div>
            <div className="bg-accent-50 dark:bg-accent-900/20 rounded-xl p-3 border border-accent-200 dark:border-accent-800"><p className="text-xs text-gray-500 dark:text-gray-400">{t.ledger.outstandingBalance}</p><p className="text-sm font-bold text-accent-700 dark:text-accent-400">{formatCurrency(totalPurchases - totalPaid)}</p></div>
          </div>

          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4">
            <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-2">Purchase Summary (Units)</p>
            <div className="grid grid-cols-4 gap-2">
              <div className="bg-gray-50 dark:bg-gray-700/50 rounded-lg p-2 text-center"><p className="text-xs text-gray-500 dark:text-gray-400">Crates</p><p className="text-base font-bold text-gray-900 dark:text-white">{totalCrates}</p></div>
              <div className="bg-gray-50 dark:bg-gray-700/50 rounded-lg p-2 text-center"><p className="text-xs text-gray-500 dark:text-gray-400">Boxes</p><p className="text-base font-bold text-gray-900 dark:text-white">{totalBoxes}</p></div>
              <div className="bg-gray-50 dark:bg-gray-700/50 rounded-lg p-2 text-center"><p className="text-xs text-gray-500 dark:text-gray-400">Kg</p><p className="text-base font-bold text-gray-900 dark:text-white">{totalKg}</p></div>
              <div className="bg-gray-50 dark:bg-gray-700/50 rounded-lg p-2 text-center"><p className="text-xs text-gray-500 dark:text-gray-400">Dozen</p><p className="text-base font-bold text-gray-900 dark:text-white">{totalDozen}</p></div>
            </div>
          </div>

          <div className="flex gap-2">
            <button onClick={sendWhatsApp} className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-sm font-medium transition-colors"><MessageCircle size={16} />{t.ledger.sendWhatsApp}</button>
            <button onClick={() => window.print()} className="flex items-center gap-2 px-4 py-2 rounded-lg bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 text-sm font-medium transition-colors hover:bg-gray-300 dark:hover:bg-gray-600"><Printer size={16} />{t.ledger.print}</button>
          </div>

          {customer && (totalPurchases - totalPaid) > 0 && (
            <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4">
              <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-2">UPI Payment QR</p>
              <div className="inline-block p-2 bg-white rounded-lg"><QRCodeSVG value={`upi://pay?pa=&pn=${encodeURIComponent(customer.name)}&am=${(totalPurchases - totalPaid).toFixed(2)}&cu=INR`} size={120} /></div>
            </div>
          )}

          {entries.length === 0 ? (
            <div className="text-center py-8 text-gray-400 dark:text-gray-500"><BookOpen size={32} className="mx-auto mb-2 opacity-50" /><p className="text-sm">{t.ledger.noEntries}</p></div>
          ) : (
            <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr className="bg-gray-50 dark:bg-gray-700/50">
                    <th className="text-left px-4 py-3 font-medium text-gray-600 dark:text-gray-400">{t.ledger.date}</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600 dark:text-gray-400">Description</th>
                    <th className="text-right px-4 py-3 font-medium text-gray-600 dark:text-gray-400">{t.ledger.saleAmount}</th>
                    <th className="text-right px-4 py-3 font-medium text-gray-600 dark:text-gray-400">{t.ledger.paymentAmount}</th>
                    <th className="text-right px-4 py-3 font-medium text-gray-600 dark:text-gray-400">{t.ledger.balance}</th>
                  </tr></thead>
                  <tbody>{entries.map((entry, i) => (
                    <tr key={i} className="border-t border-gray-100 dark:border-gray-700">
                      <td className="px-4 py-2.5 text-gray-900 dark:text-white">{formatDate(entry.date)}</td>
                      <td className="px-4 py-2.5 text-gray-600 dark:text-gray-400">{entry.description}</td>
                      <td className="px-4 py-2.5 text-right text-primary-600 dark:text-primary-300 font-medium">{entry.sale_amount > 0 ? formatCurrency(entry.sale_amount) : '-'}</td>
                      <td className="px-4 py-2.5 text-right text-blue-600 dark:text-blue-400 font-medium">{entry.payment_amount > 0 ? formatCurrency(entry.payment_amount) : '-'}</td>
                      <td className="px-4 py-2.5 text-right font-bold text-gray-900 dark:text-white">{formatCurrency(entry.running_balance)}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
