import { apiRequest } from '@/api/apiClient';
import { endPoints } from '@/api/endPoints';
import GradientFill from '@/components/common_ui/GradientFill';
import {
  ACTIVE_STATUSES,
  formatOrderDate,
  rupees,
  STATUS_META,
} from '@/constants/orderStatus';
import { Colors, typography } from '@/constants/theme';
import type { ApiEnvelope, OrderSummary } from '@/types/order';
import { goBack } from '@/utils/navigation';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type Filter = 'all' | 'active' | 'delivered' | 'cancelled';

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'active', label: 'Active' },
  { key: 'delivered', label: 'Delivered' },
  { key: 'cancelled', label: 'Cancelled' },
];

/** How far along the 4-step journey an order is (placed → accepted → on its way/ready → done). */
const PROGRESS: Record<string, number> = {
  placed: 0,
  accepted: 1,
  out_for_delivery: 2,
  ready_for_pickup: 2,
  delivered: 3,
};

const PROGRESS_HINT: Record<string, string> = {
  placed: 'Waiting for the shop to confirm',
  accepted: 'Shop confirmed · packing your items',
  out_for_delivery: 'On the way to you',
  ready_for_pickup: 'Packed and ready at the shop',
};

export default function OrdersScreen() {
  const router = useRouter();
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('all');

  const load = useCallback(async (pull = false) => {
    pull ? setRefreshing(true) : setLoading((l) => l && true);
    try {
      const res = await apiRequest<ApiEnvelope<{ items: OrderSummary[]; total: number }>>({
        method: 'GET',
        endpoint: endPoints.order.list,
        params: { limit: 50 },
      });
      setOrders(res?.data?.items ?? []);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load your orders');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Refresh every time the tab comes into view, so a newly placed order shows up.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const counts = useMemo(
    () => ({
      all: orders.length,
      active: orders.filter((o) => ACTIVE_STATUSES.includes(o.status)).length,
      delivered: orders.filter((o) => o.status === 'delivered').length,
      cancelled: orders.filter((o) => o.status === 'cancelled').length,
    }),
    [orders],
  );

  const shown = useMemo(() => {
    if (filter === 'all') return orders;
    if (filter === 'active') return orders.filter((o) => ACTIVE_STATUSES.includes(o.status));
    return orders.filter((o) => o.status === filter);
  }, [orders, filter]);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => goBack(router)}
          style={styles.iconBtn}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityLabel="Go back"
        >
          <Ionicons name="arrow-back" size={22} color={Colors.textPrimary} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>My Orders</Text>
          {!loading && orders.length > 0 && (
            <Text style={styles.headerSub}>
              {counts.active > 0 ? `${counts.active} active · ` : ''}
              {orders.length} in total
            </Text>
          )}
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{
          flexGrow: 0,
          flexShrink: 0,
        }}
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
            >{on && <GradientFill />}
              <Text style={[styles.chipText, on && styles.chipTextOn]}>{f.label}</Text>
              {counts[f.key] > 0 && (
                <View style={[styles.chipCount, on && styles.chipCountOn]}>
                  <Text style={[styles.chipCountText, on && { color: Colors.primary }]}>
                    {counts[f.key]}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={Colors.primary} size="large" />
          <Text style={styles.muted}>Loading your orders…</Text>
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
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => load(true)} colors={[Colors.primary]} tintColor={Colors.primary} />
          }
          renderItem={({ item }) => <OrderCard order={item} />}
          ListEmptyComponent={
            orders.length === 0 ? (
              <EmptyState
                icon="bag-handle-outline"
                title="No orders yet"
                text="Your rashan orders will show up here. Fill your cart and your trusted shop will take it from there."
                action="Start shopping"
                onAction={() => router.replace('/customer/tabs')}
              />
            ) : (
              <EmptyState
                icon="file-tray-outline"
                title={`No ${filter} orders`}
                text="Try another filter."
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

function OrderCard({ order }: { order: OrderSummary }) {
  const router = useRouter();
  const meta = STATUS_META[order.status];
  const active = ACTIVE_STATUSES.includes(order.status);
  const step = PROGRESS[order.status];

  return (
    <TouchableOpacity
      style={[styles.card, active && styles.cardActive]}
      activeOpacity={0.85}
      onPress={() => router.push(`/customer/order/${order.id}`)}
    >
      <View style={styles.cardTop}>
        <View style={styles.shopIcon}>
          <Ionicons name="storefront" size={20} color={Colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.shopName} numberOfLines={1}>
            {order.shop_name}
          </Text>
          <Text style={styles.metaText}>
            {order.order_number} · {formatOrderDate(order.order_date)}
          </Text>
        </View>
        <View style={[styles.pill, { backgroundColor: meta.bg }]}>
          <Ionicons name={meta.icon} size={13} color={meta.fg} />
          <Text style={[styles.pillText, { color: meta.fg }]}>{meta.label}</Text>
        </View>
      </View>

      {active && (
        <View style={styles.progressWrap}>
          <View style={styles.progressTrack}>
            {[0, 1, 2, 3].map((i) => (
              <View
                key={i}
                style={[styles.progressSeg, i <= step && { backgroundColor: Colors.primary }]}
              />
            ))}
          </View>
          <Text style={styles.progressHint}>{PROGRESS_HINT[order.status]}</Text>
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
          <Text style={styles.pendingPrice}>Price on confirmation</Text>
        )}
        <View style={styles.detailsLink}>
          <Text style={styles.detailsText}>Details</Text>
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
      <TouchableOpacity style={styles.emptyBtn} onPress={onAction} activeOpacity={0.85}><GradientFill />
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
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 6,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  headerTitle: { fontFamily: typography.extraBold, fontSize: 22, color: Colors.textPrimary },
  headerSub: { fontFamily: typography.medium, fontSize: 12.5, color: Colors.textSecondary, marginTop: -2 },

  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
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
  cardActive: { borderColor: '#FFD3C2' },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  shopIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: Colors.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shopName: { fontFamily: typography.bold, fontSize: 15.5, color: Colors.textPrimary },
  metaText: { fontFamily: typography.medium, fontSize: 12.5, color: Colors.textSecondary, marginTop: 2 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 20,
  },
  pillText: { fontFamily: typography.bold, fontSize: 11.5 },

  progressWrap: { marginTop: 14 },
  progressTrack: { flexDirection: 'row', gap: 5 },
  progressSeg: { flex: 1, height: 5, borderRadius: 3, backgroundColor: '#E6EAEE' },
  progressHint: { fontFamily: typography.semibold, fontSize: 12.5, color: Colors.primaryDark, marginTop: 8 },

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
