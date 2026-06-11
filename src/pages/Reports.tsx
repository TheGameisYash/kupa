import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { formatCurrency, formatDate } from '../lib/utils';
import { BarChart3, FileSpreadsheet, FileText } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { Customer, Sale, Payment } from '../types';

type ReportType = 'daily' | 'weekly' | 'monthly' | 'customer' | 'outstanding';
interface ReportRow { label: string; sales: number; payments: number; balance: number; }

export default function Reports() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [reportType, setReportType] = useState<ReportType>('daily');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [rows, setRows] = useState<ReportRow[]>([]);
  const [loading, setLoading] = useState(false);

  const generateReport = async () => {
    if (!user) return;
    setLoading(true);
    let salesQuery = supabase.from('sales').select('*, customer:customers(id, name, mobile)').eq('user_id', user.id);
    let paymentsQuery = supabase.from('payments').select('*, customer:customers(id, name, mobile)').eq('user_id', user.id);
    if (fromDate) { salesQuery = salesQuery.gte('date', fromDate); paymentsQuery = paymentsQuery.gte('date', fromDate); }
    if (toDate) { salesQuery = salesQuery.lte('date', toDate); paymentsQuery = paymentsQuery.lte('date', toDate); }
    const [salesRes, paymentsRes] = await Promise.all([salesQuery, paymentsQuery]);
    const sales = (salesRes.data || []) as (Sale & { customer?: Customer })[];
    const payments = (paymentsRes.data || []) as (Payment & { customer?: Customer })[];
    let reportRows: ReportRow[] = [];

    if (reportType === 'daily') {
      const map = new Map<string, { sales: number; payments: number }>();
      sales.forEach(s => { const e = map.get(s.date) || { sales: 0, payments: 0 }; e.sales += Number(s.total_amount); map.set(s.date, e); });
      payments.forEach(p => { const e = map.get(p.date) || { sales: 0, payments: 0 }; e.payments += Number(p.amount); map.set(p.date, e); });
      reportRows = Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b)).map(([date, d]) => ({ label: formatDate(date), sales: d.sales, payments: d.payments, balance: d.sales - d.payments }));
    } else if (reportType === 'weekly') {
      const map = new Map<string, { sales: number; payments: number }>();
      sales.forEach(s => { const d = new Date(s.date); const ws = new Date(d); ws.setDate(d.getDate() - d.getDay()); const k = ws.toISOString().split('T')[0]; const e = map.get(k) || { sales: 0, payments: 0 }; e.sales += Number(s.total_amount); map.set(k, e); });
      payments.forEach(p => { const d = new Date(p.date); const ws = new Date(d); ws.setDate(d.getDate() - d.getDay()); const k = ws.toISOString().split('T')[0]; const e = map.get(k) || { sales: 0, payments: 0 }; e.payments += Number(p.amount); map.set(k, e); });
      reportRows = Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b)).map(([week, d]) => ({ label: `Week of ${formatDate(week)}`, sales: d.sales, payments: d.payments, balance: d.sales - d.payments }));
    } else if (reportType === 'monthly') {
      const map = new Map<string, { sales: number; payments: number }>();
      sales.forEach(s => { const k = s.date.substring(0, 7); const e = map.get(k) || { sales: 0, payments: 0 }; e.sales += Number(s.total_amount); map.set(k, e); });
      payments.forEach(p => { const k = p.date.substring(0, 7); const e = map.get(k) || { sales: 0, payments: 0 }; e.payments += Number(p.amount); map.set(k, e); });
      reportRows = Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b)).map(([month, d]) => ({ label: month, sales: d.sales, payments: d.payments, balance: d.sales - d.payments }));
    } else {
      const map = new Map<string, { sales: number; payments: number }>();
      sales.forEach(s => { const k = s.customer?.name || 'Unknown'; const e = map.get(k) || { sales: 0, payments: 0 }; e.sales += Number(s.total_amount); map.set(k, e); });
      payments.forEach(p => { const k = p.customer?.name || 'Unknown'; const e = map.get(k) || { sales: 0, payments: 0 }; e.payments += Number(p.amount); map.set(k, e); });
      reportRows = Array.from(map.entries()).map(([name, d]) => ({ label: name, sales: d.sales, payments: d.payments, balance: d.sales - d.payments }));
      if (reportType === 'outstanding') reportRows = reportRows.filter(r => r.balance > 0).sort((a, b) => b.balance - a.balance);
    }
    setRows(reportRows);
    setLoading(false);
  };

  const exportExcel = () => {
    const ws = XLSX.utils.json_to_sheet(rows.map(r => ({ Period: r.label, Sales: r.sales, Payments: r.payments, Balance: r.balance })));
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Report'); XLSX.writeFile(wb, `kupa_${reportType}_report.xlsx`);
  };

  const exportPDF = () => {
    const doc = new jsPDF(); doc.setFontSize(16); doc.text('Kupa Fruit Mandi', 14, 20); doc.setFontSize(10); doc.text(`${reportType} Report`, 14, 28);
    autoTable(doc, { startY: 35, head: [['Period', 'Sales', 'Payments', 'Balance']], body: rows.map(r => [r.label, formatCurrency(r.sales), formatCurrency(r.payments), formatCurrency(r.balance)]), styles: { fontSize: 8 }, headStyles: { fillColor: [34, 197, 94] } });
    doc.save(`kupa_${reportType}_report.pdf`);
  };

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-gray-900 dark:text-white">{t.reports.title}</h2>
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4 space-y-3">
        <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t.reports.selectReport}</label>
          <select value={reportType} onChange={e => setReportType(e.target.value as ReportType)} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-green-500 outline-none">
            <option value="daily">{t.reports.daily}</option><option value="weekly">{t.reports.weekly}</option><option value="monthly">{t.reports.monthly}</option><option value="customer">{t.reports.customerWise}</option><option value="outstanding">{t.reports.outstanding}</option>
          </select></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">{t.reports.fromDate}</label><input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-green-500 outline-none" /></div>
          <div><label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">{t.reports.toDate}</label><input type="date" value={toDate} onChange={e => setToDate(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-green-500 outline-none" /></div>
        </div>
        <button onClick={generateReport} disabled={loading} className="w-full py-2.5 rounded-lg bg-green-600 hover:bg-green-700 text-white text-sm font-medium transition-colors disabled:opacity-50">{t.reports.generate}</button>
      </div>

      {rows.length > 0 && (
        <>
          <div className="flex gap-2">
            <button onClick={exportExcel} className="flex items-center gap-2 px-4 py-2 rounded-lg bg-green-600 hover:bg-green-700 text-white text-sm font-medium transition-colors"><FileSpreadsheet size={16} />{t.reports.exportExcel}</button>
            <button onClick={exportPDF} className="flex items-center gap-2 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-medium transition-colors"><FileText size={16} />{t.reports.exportPDF}</button>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4">
            <ResponsiveContainer width="100%" height={300}><BarChart data={rows}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" /><XAxis dataKey="label" tick={{ fontSize: 10 }} stroke="#9ca3af" /><YAxis tick={{ fontSize: 10 }} stroke="#9ca3af" /><Tooltip formatter={(value) => formatCurrency(Number(value))} />
              <Bar dataKey="sales" fill="#22c55e" radius={[4, 4, 0, 0]} name="Sales" /><Bar dataKey="payments" fill="#3b82f6" radius={[4, 4, 0, 0]} name="Payments" />
            </BarChart></ResponsiveContainer>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
            <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="bg-gray-50 dark:bg-gray-700/50">
              <th className="text-left px-4 py-3 font-medium text-gray-600 dark:text-gray-400">Period</th>
              <th className="text-right px-4 py-3 font-medium text-gray-600 dark:text-gray-400">Sales</th>
              <th className="text-right px-4 py-3 font-medium text-gray-600 dark:text-gray-400">Payments</th>
              <th className="text-right px-4 py-3 font-medium text-gray-600 dark:text-gray-400">Balance</th>
            </tr></thead><tbody>{rows.map((row, i) => (
              <tr key={i} className="border-t border-gray-100 dark:border-gray-700">
                <td className="px-4 py-2.5 text-gray-900 dark:text-white">{row.label}</td>
                <td className="px-4 py-2.5 text-right text-green-600 dark:text-green-400">{formatCurrency(row.sales)}</td>
                <td className="px-4 py-2.5 text-right text-blue-600 dark:text-blue-400">{formatCurrency(row.payments)}</td>
                <td className="px-4 py-2.5 text-right font-bold text-gray-900 dark:text-white">{formatCurrency(row.balance)}</td>
              </tr>))}</tbody></table></div>
          </div>
        </>
      )}
      {rows.length === 0 && !loading && <div className="text-center py-12 text-gray-400 dark:text-gray-500"><BarChart3 size={40} className="mx-auto mb-3 opacity-50" /><p>{t.common.noData}</p></div>}
    </div>
  );
}
