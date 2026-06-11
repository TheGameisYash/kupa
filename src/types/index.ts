export interface Customer {
  id: string;
  name: string;
  mobile: string;
  shop_name: string;
  address: string;
  gst_number: string;
  notes: string;
  user_id: string;
  created_at: string;
}

export interface Sale {
  id: string;
  customer_id: string;
  date: string;
  fruit_name: string;
  quantity: number;
  unit: 'Kg' | 'Box' | 'Crate' | 'Dozen';
  rate: number;
  total_amount: number;
  user_id: string;
  created_at: string;
  customer?: Customer;
}

export interface Payment {
  id: string;
  customer_id: string;
  date: string;
  payment_method: 'Cash' | 'UPI' | 'Bank Transfer';
  amount: number;
  user_id: string;
  created_at: string;
  customer?: Customer;
}

export interface InventoryItem {
  id: string;
  fruit_name: string;
  available_stock: number;
  incoming_stock: number;
  sold_stock: number;
  remaining_stock: number;
  user_id: string;
  created_at: string;
  updated_at: string;
}

export interface Notification {
  id: string;
  type: 'overdue' | 'low_stock' | 'large_outstanding';
  title: string;
  message: string;
  is_read: boolean;
  reference_id: string | null;
  user_id: string;
  created_at: string;
}

export interface CustomerBalance {
  customer: Customer;
  total_purchases: number;
  total_paid: number;
  outstanding: number;
  last_payment_date: string | null;
}

export interface LedgerEntry {
  date: string;
  type: 'sale' | 'payment';
  description: string;
  sale_amount: number;
  payment_amount: number;
  running_balance: number;
}
