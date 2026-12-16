import { Ionicons } from '@expo/vector-icons';

/** Order statuses as the API sends them, with how the app shows each one. */
export type ApiOrderStatus =
  | 'placed'
  | 'accepted'
  | 'out_for_delivery'
  | 'ready_for_pickup'
  | 'delivered'
  | 'cancelled';

export type Fulfillment = 'delivery' | 'pickup';

type IconName = keyof typeof Ionicons.glyphMap;

export const STATUS_META: Record<ApiOrderStatus, { label: string; icon: IconName; fg: string; bg: string }> = {
  placed: { label: 'Placed', icon: 'time-outline', fg: '#B26A00', bg: '#FFF4E0' },
  accepted: { label: 'Accepted', icon: 'checkmark-circle-outline', fg: '#1565C0', bg: '#E7F0FB' },
  out_for_delivery: { label: 'On the way', icon: 'bicycle-outline', fg: '#6A1B9A', bg: '#F1EAFB' },
  ready_for_pickup: { label: 'Ready to collect', icon: 'bag-check-outline', fg: '#00796B', bg: '#E5F6F6' },
  delivered: { label: 'Delivered', icon: 'checkmark-done-circle', fg: '#2E7D32', bg: '#E8F3E8' },
  cancelled: { label: 'Cancelled', icon: 'close-circle-outline', fg: '#C62828', bg: '#FDECEC' },
};

export const ACTIVE_STATUSES: ApiOrderStatus[] = ['placed', 'accepted', 'out_for_delivery', 'ready_for_pickup'];

/** The steps an order goes through, for the progress bar and timeline. */
export function orderSteps(fulfillment: Fulfillment): { status: ApiOrderStatus; title: string; hint: string }[] {
  return [
    { status: 'placed', title: 'Order placed', hint: 'Sent to your shop' },
    { status: 'accepted', title: 'Accepted & priced', hint: 'The shop confirmed your bill' },
    fulfillment === 'pickup'
      ? { status: 'ready_for_pickup', title: 'Ready to collect', hint: 'Packed and waiting at the shop' }
      : { status: 'out_for_delivery', title: 'On the way', hint: 'Out for delivery' },
    { status: 'delivered', title: fulfillment === 'pickup' ? 'Collected' : 'Delivered', hint: 'Enjoy!' },
  ];
}

/** 0-based index of the current step, or -1 for a cancelled order. */
export function stepIndex(status: ApiOrderStatus, fulfillment: Fulfillment) {
  if (status === 'cancelled') return -1;
  return orderSteps(fulfillment).findIndex((s) => s.status === status);
}

export const SLOT_LABEL: Record<string, string> = {
  asap: 'As soon as possible',
  afternoon: 'Today afternoon · 2–5 PM',
  evening: 'Today evening · 5–8 PM',
};

export function formatOrderDate(iso: string) {
  const d = new Date(iso);
  const date = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const time = d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  return `${date}, ${time}`;
}

export const rupees = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
