import type { ApiOrderStatus, Fulfillment } from '@/constants/orderStatus';

/** Shapes returned by /customer/orders (see backend orders/schema.py). */
export interface OrderSummary {
  id: number;
  order_number: string;
  shop_id: number | null;
  shop_name: string;
  status: ApiOrderStatus;
  order_date: string;
  item_count: number;
  amount: number | null; // null until the shop accepts
}

export interface OrderLine {
  id: number;
  item_id: string | null;
  item_name: string;
  category_id: string;
  brand: string | null;
  quantity: string;
  count: number;
  is_custom: boolean;
  price: number | null;
  line_total: number | null;
}

export interface OrderDetail extends OrderSummary {
  payment_method: 'cash_on_delivery' | 'online';
  fulfillment_type: Fulfillment;
  delivery_slot: 'asap' | 'afternoon' | 'evening' | null;
  delivery_address_type: string | null;
  delivery_address: string | null;
  note: string | null;
  items: OrderLine[];
  items_total: number | null;
  delivery_fee: number | null;
  updated_at: string;
}

export interface ApiEnvelope<T> {
  status: boolean;
  msg: string;
  data: T;
}
