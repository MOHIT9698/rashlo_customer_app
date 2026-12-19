import { apiRequest } from '@/api/apiClient';
import { endPoints } from '@/api/endPoints';
import GradientFill from '@/components/common_ui/GradientFill';
import { formatOrderDate, rupees, STATUS_META } from '@/constants/orderStatus';
import { Colors, typography } from '@/constants/theme';
import type { ApiEnvelope, OrderSummary } from '@/types/order';
import { minutesSince, timeAgo } from '@/utils/timeAgo';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

/** Extra fields the store-side API adds on top of the customer's OrderSummary. */
type StoreOrderSummary = OrderSummary & {
  customer_name?: string | null;
  customer_phone?: string | null;
  fulfillment_type?: 'delivery' | 'pickup';
  delivery_slot?: string | null;
  payment_method?: 'online' | 'cod' | 'cash' | string;
};

type Filter = 'new' | 'ongoing' | 'done' | 'cancelled' | 'all';

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'new', label: 'New' },
  { key: 'ongoing', label: 'In progress' },
  { key: 'done', label: 'Completed' },
  { key: 'cancelled', label: 'Cancelled' },
  { key: 'all', label: 'All' },
];

const ONGOING = ['accepted', 'out_for_delivery', 'ready_for_pickup'];
const POLL_MS = 15000;
/** A new order waiting longer than this is flagged as late. */
const LATE_AFTER_MIN = 10;

const PROGRESS: Record<string, number> = {
  placed: 0,
  accepted: 1,
  out_for_delivery: 2,
  ready_for_pickup: 2,
  delivered: 3,
};

/** What the store has to do next, shown on the card. */
const NEXT_ACTION: Record<string, string> = {
  placed: 'Review & accept',
  accepted: 'Pack & dispatch',
  out_for_delivery: 'Mark delivered',
  ready_for_pickup: 'Hand over',
};

const matches = (o: StoreOrderSummary, f: Filter) => {
  if (f === 'all') return true;
  if (f === 'new') return o.status === 'placed';
  if (f === 'ongoing') return ONGOING.includes(o.status);
  if (f === 'done') return o.status === 'delivered';
  return o.status === 'cancelled';
};

export default function StoreOrdersScreen() {
  const router = useRouter();
  const [shopReady, setShopReady] = useState<boolean | null>(null);
  const [orders, setOrders] = useState<StoreOrderSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('new');
  const [query, setQuery] = useState('');
  const pickedInitialFilter = useRef(false);

  const load = useCallback(async (mode: 'initial' | 'pull' | 'silent' = 'initial') => {
    if (mode === 'pull') setRefreshing(true);
    try {
      const shopRes = await apiRequest<ApiEnvelope<{ verified?: boolean; verification_status?: string; is_active?: boolean } | null>>({ method: 'GET', endpoint: endPoints.storeShop.mine });
      const shop = shopRes?.data;
      const ready = !!shop && (shop.verified === true || shop.verification_status === 'approved') && shop.is_active !== false;
      setShopReady(ready);
      if (!ready) { setOrders([]); setError(null); return; }
      const res = await apiRequest<ApiEnvelope<{ items: StoreOrderSummary[]; total: number }>>({
        method: 'GET',
        endpoint: endPoints.storeOrder.list,
        params: { limit: 20 },
      });
      const items = res?.data?.items ?? [];
      setOrders(items);
      setError(null);
      // First load only: land on "New" if there is something to accept, else show everything.
      if (!pickedInitialFilter.current) {
        pickedInitialFilter.current = true;
        setFilter(items.some((o) => o.status === 'placed') ? 'new' : 'all');
      }
    } catch (e) {
      // A failed background poll should never wipe the screen the owner is looking at.
      if (mode !== 'silent') setError(e instanceof Error ? e.message : 'Could not load orders');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Refresh on focus and keep polling while the tab is visible so new orders appear on their own.
  useFocusEffect(
    useCallback(() => {
      load();
      const t = setInterval(() => load('silent'), POLL_MS);
      return () => clearInterval(t);
    }, [load]),
  );

  const counts = useMemo(
    () => ({
      new: orders.filter((o) => matches(o, 'new')).length,
      ongoing: orders.filter((o) => matches(o, 'ongoing')).length,
      done: orders.filter((o) => matches(o, 'done')).length,
      cancelled: orders.filter((o) => matches(o, 'cancelled')).length,
      all: orders.length,
    }),
    [orders],
  );

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders
      .filter((o) => matches(o, filter))
      .filter(
        (o) =>
          !q ||
          o.order_number?.toLowerCase().includes(q) ||
          o.customer_name?.toLowerCase().includes(q) ||
          o.customer_phone?.includes(q),
      )
      .sort((a, b) => {
        // New orders first, then newest first.
        if ((a.status === 'placed') !== (b.status === 'placed')) return a.status === 'placed' ? -1 : 1;
        return new Date(b.order_date).getTime() - new Date(a.order_date).getTime();
      });
  }, [orders, filter, query]);

  if (shopReady === false) return (
    <SafeAreaView style={styles.safeArea} edges={['top']}><View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 28 }}><Ionicons name="shield-checkmark-outline" size={46} color={Colors.primary}/><Text style={{ fontFamily: typography.bold, fontSize: 19, color: Colors.textPrimary, marginTop: 14 }}>Shop verification required</Text><Text style={{ fontFamily: typography.regular, fontSize: 13, color: Colors.textSecondary, textAlign: 'center', marginTop: 7, lineHeight: 20 }}>Create your shop and get admin approval before you can receive and manage customer orders.</Text><TouchableOpacity onPress={() => router.push('/store/tabs/shops')} style={{ backgroundColor: Colors.primary, paddingHorizontal: 22, paddingVertical: 13, borderRadius: 12, marginTop: 18 }}><Text style={{ color: '#fff', fontFamily: typography.bold }}>Set up my shop</Text></TouchableOpacity></View></SafeAreaView>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Orders</Text>
          {!loading && orders.length > 0 && (
            <Text style={styles.headerSub}>
              {counts.new > 0 ? `${counts.new} new · ` : ''}
              {counts.ongoing} in progress
            </Text>
          )}
        </View>
        {counts.new > 0 && (
          <View style={styles.newBadge}>
            <Ionicons name="notifications" size={14} color="#fff" />
            <Text style={styles.newBadgeText}>{counts.new} to accept</Text>
          </View>
        )}
      </View>

      <View style={styles.searchWrap}>
        <Ionicons name="search" size={18} color={Colors.textSecondary} />
        <TextInput
          style={styles.searchInput}
          value={query}
          onChangeText={setQuery}
          placeholder="Search order no., customer or phone"
          placeholderTextColor={Colors.textSecondary}
          returnKeyType="search"
          autoCorrect={false}
        />
        {query.length > 0 && (
          <TouchableOpacity onPress={() => setQuery('')} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Ionicons name="close-circle" size={18} color={Colors.textSecondary} />
          </TouchableOpacity>
        )}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0, flexShrink: 0 }}
        contentContainerStyle={styles.filterRow}
      >
        {FILTERS.map((f) => {
          const on = filter === f.key;
          return (
            <TouchableOpacity
              key={f.key}
              onPress={() => setFilter(f.key)}
              style={[styles.chip, on && styles.chipOn]}
              activeOpacity={0.8}
            >
              {on && <GradientFill />}
              <Text style={[styles.chipText, on && styles.chipTextOn]}>{f.label}</Text>
              {counts[f.key] > 0 && (
                <View style={[styles.chipCount, on && styles.chipCountOn]}>
                  <Text style={[styles.chipCountText, on && { color: Colors.primary }]}>{counts[f.key]}</Text>
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={Colors.primary} size="large" />
          <Text style={styles.muted}>Loading orders…</Text>
        </View>
      ) : error && orders.length === 0 ? (
        <EmptyState
          icon="cloud-offline-outline"
          title="Couldn't load orders"
          text={error}
          action="Try again"
          onAction={() => {
            setLoading(true);
            load();
          }}
        />
      ) : (
        <FlatList
          data={shown}
          keyExtractor={(o) => String(o.id)}
          contentContainerStyle={[styles.listContent, shown.length === 0 && { flexGrow: 1 }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => load('pull')}
              colors={[Colors.primary]}
              tintColor={Colors.primary}
            />
          }
          renderItem={({ item }) => <OrderCard order={item} />}
          ListEmptyComponent={
            query.trim() ? (
              <EmptyState
                icon="search-outline"
                title="No matching orders"
                text="Check the order number, name or phone and try again."
                action="Clear search"
                onAction={() => setQuery('')}
              />
            ) : orders.length === 0 ? (
              <EmptyState
                icon="bag-handle-outline"
                title="No orders yet"
                text="New orders from your customers will appear here. Keep this tab open and we'll refresh it for you."
                action="Refresh"
                onAction={() => load('pull')}
              />
            ) : (
              <EmptyState
                icon="file-tray-outline"
                title={filter === 'new' ? 'No new orders' : 'Nothing here'}
                text={filter === 'new' ? "You're all caught up. New orders show up here." : 'Try another filter.'}
                action="Show all"
                onAction={() => setFilter('all')}
              />
            )
          }
        />
      )}
    </SafeAreaView>
  );
}

function OrderCard({ order }: { order: StoreOrderSummary }) {
  const router = useRouter();
  const meta = STATUS_META[order.status];
  const isNew = order.status === 'placed';
  const ongoing = ONGOING.includes(order.status);
  const pickup = order.fulfillment_type === 'pickup';
  const waiting = minutesSince(order.order_date);
  const late = isNew && waiting >= LATE_AFTER_MIN;
  const step = PROGRESS[order.status];
  const online = order.payment_method === 'online';

  return (
    <TouchableOpacity
      style={[styles.card, isNew && styles.cardNew, late && styles.cardLate]}
      activeOpacity={0.85}
      onPress={() => router.push(`/store/order/${order.id}`)}
    >
      <View style={styles.cardTop}>
        <View style={styles.avatar}>
          <Ionicons name="person" size={20} color={Colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.customer} numberOfLines={1}>
            {order.customer_name || 'Customer'}
          </Text>
          <Text style={styles.metaText}>
            {order.order_number} · {isNew || ongoing ? timeAgo(order.order_date) : formatOrderDate(order.order_date)}
          </Text>
        </View>
        <View style={[styles.pill, { backgroundColor: meta.bg }]}>
          <Ionicons name={meta.icon} size={13} color={meta.fg} />
          <Text style={[styles.pillText, { color: meta.fg }]}>
            {order.status === 'delivered' && pickup ? 'Collected' : meta.label}
          </Text>
        </View>
      </View>

      {order.fulfillment_type && (
        <View style={styles.tagRow}>
          <View style={styles.tag}>
            <Ionicons name={pickup ? 'walk' : 'bicycle'} size={13} color={Colors.secondary} />
            <Text style={styles.tagText}>{pickup ? 'Self pickup' : 'Home delivery'}</Text>
          </View>
          {!pickup && order.delivery_slot ? (
            <View style={styles.tag}>
              <Ionicons name="time-outline" size={13} color={Colors.primaryDark} />
              <Text style={styles.tagText}>{order.delivery_slot.replace(/_/g, ' ')}</Text>
            </View>
          ) : null}
          {order.payment_method ? (
            <View style={styles.tag}>
              <Ionicons name={online ? 'card-outline' : 'cash-outline'} size={13} color={Colors.primary} />
              <Text style={styles.tagText}>{online ? 'Paid online' : pickup ? 'Pay at shop' : 'Cash on delivery'}</Text>
            </View>
          ) : null}
        </View>
      )}

      {late && (
        <View style={styles.lateNotice}>
          <Ionicons name="alert-circle" size={15} color={Colors.error} />
          <Text style={styles.lateText}>Customer has been waiting {waiting} min. Accept or reject soon.</Text>
        </View>
      )}

      {ongoing && (
        <View style={styles.progressWrap}>
          <View style={styles.progressTrack}>
            {[0, 1, 2, 3].map((i) => (
              <View key={i} style={[styles.progressSeg, i <= step && { backgroundColor: Colors.primary }]} />
            ))}
          </View>
        </View>
      )}

      <View style={styles.divider} />

      <View style={styles.cardBottom}>
        <View style={styles.bottomLeft}>
          <Ionicons name="basket-outline" size={15} color={Colors.textSecondary} />
          <Text style={styles.metaText}>
            {order.item_count} {order.item_count === 1 ? 'item' : 'items'}
          </Text>
        </View>
        {order.amount != null ? (
          <Text style={styles.amount}>{rupees(order.amount)}</Text>
        ) : order.status === 'cancelled' ? (
          <Text style={styles.metaText}>—</Text>
        ) : (
          <Text style={styles.pendingPrice}>Needs pricing</Text>
        )}
        <View style={styles.detailsLink}>
          <Text style={styles.detailsText}>{NEXT_ACTION[order.status] ?? 'Details'}</Text>
          <Ionicons name="chevron-forward" size={15} color={Colors.primary} />
        </View>
      </View>
    </TouchableOpacity>
  );
}

function EmptyState({
  icon,
  title,
  text,
  action,
  onAction,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  text: string;
  action: string;
  onAction: () => void;
}) {
  return (
    <View style={styles.center}>
      <View style={styles.emptyIcon}>
        <Ionicons name={icon} size={40} color={Colors.primary} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyText}>{text}</Text>
      <TouchableOpacity style={styles.emptyBtn} onPress={onAction} activeOpacity={0.85}>
        <GradientFill />
        <Text style={styles.emptyBtnText}>{action}</Text>
      </TouchableOpacity>
    </View>
  );
}

const shadow = Platform.select({
  ios: { shadowColor: '#0F172A', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.06, shadowRadius: 8 },
  android: { elevation: 2 },
  default: { boxShadow: '0 3px 10px rgba(15,23,42,0.06)' } as object,
});

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 6,
  },
  headerTitle: { fontFamily: typography.extraBold, fontSize: 22, color: Colors.textPrimary },
  headerSub: { fontFamily: typography.medium, fontSize: 12.5, color: Colors.textSecondary, marginTop: -2 },
  newBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
  },
  newBadgeText: { fontFamily: typography.bold, fontSize: 12.5, color: '#fff' },

  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginTop: 6,
    paddingHorizontal: 14,
    height: 44,
    borderRadius: 14,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  searchInput: { flex: 1, fontFamily: typography.medium, fontSize: 14, color: Colors.textPrimary, paddingVertical: 0 },

  filterRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 10 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    minHeight: 38,
    flexShrink: 0,
    borderRadius: 20,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  chipOn: { overflow: 'hidden', backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText: { fontFamily: typography.semibold, fontSize: 13, color: Colors.textPrimary },
  chipTextOn: { color: '#fff' },
  chipCount: {
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: Colors.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipCountOn: { backgroundColor: '#fff' },
  chipCountText: { fontFamily: typography.bold, fontSize: 11, color: Colors.primary },

  listContent: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 32 },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 18,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#EEF0F3',
    ...shadow,
  },
  cardNew: { borderColor: '#FFD3C2' },
  cardLate: { borderColor: '#F3C4C4' },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: Colors.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customer: { fontFamily: typography.bold, fontSize: 15.5, color: Colors.textPrimary },
  metaText: { fontFamily: typography.medium, fontSize: 12.5, color: Colors.textSecondary, marginTop: 2 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 20 },
  pillText: { fontFamily: typography.bold, fontSize: 11.5 },

  tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12 },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F7F8FA',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 10,
  },
  tagText: { fontFamily: typography.semibold, fontSize: 11.5, color: Colors.textPrimary, textTransform: 'capitalize' },

  lateNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
    backgroundColor: '#FFF7F7',
    padding: 10,
    borderRadius: 10,
  },
  lateText: { flex: 1, fontFamily: typography.semibold, fontSize: 12, color: Colors.error },

  progressWrap: { marginTop: 14 },
  progressTrack: { flexDirection: 'row', gap: 5 },
  progressSeg: { flex: 1, height: 5, borderRadius: 3, backgroundColor: '#E6EAEE' },

  divider: { height: 1, backgroundColor: '#F1F3F5', marginVertical: 12 },
  cardBottom: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  bottomLeft: { flexDirection: 'row', alignItems: 'center', gap: 5, flex: 1 },
  amount: { fontFamily: typography.extraBold, fontSize: 16, color: Colors.textPrimary },
  pendingPrice: { fontFamily: typography.semibold, fontSize: 12, color: Colors.warningDark },
  detailsLink: { flexDirection: 'row', alignItems: 'center', gap: 1 },
  detailsText: { fontFamily: typography.bold, fontSize: 13, color: Colors.primary },

  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 8 },
  muted: { fontFamily: typography.medium, color: Colors.textSecondary, marginTop: 8 },
  emptyIcon: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: Colors.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  emptyTitle: { fontFamily: typography.extraBold, fontSize: 18, color: Colors.textPrimary },
  emptyText: {
    fontFamily: typography.regular,
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 300,
  },
  emptyBtn: {
    overflow: 'hidden',
    marginTop: 12,
    backgroundColor: Colors.primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 14,
  },
  emptyBtnText: { fontFamily: typography.bold, color: '#fff', fontSize: 14.5 },
});