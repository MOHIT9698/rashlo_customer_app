import { apiRequest } from '@/api/apiClient';
import { endPoints } from '@/api/endPoints';
import BrandBadge from '@/components/common_ui/BrandBadge';
import GradientFill from '@/components/common_ui/GradientFill';
import { categoryImages } from '@/constants/categoryImages';
import { itemImages } from '@/constants/itemImages';
import {
  formatOrderDate,
  orderSteps,
  rupees,
  SLOT_LABEL,
  STATUS_META,
  stepIndex,
} from '@/constants/orderStatus';
import { Colors, typography } from '@/constants/theme';
import { useCart } from '@/context/CartContext';
import type { ApiEnvelope, OrderDetail, OrderLine } from '@/types/order';
import { confirmAction } from '@/utils/confirm';
import { goBack } from '@/utils/navigation';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

/** The shop priced this line at 0 after accepting, which means it can't supply it. */
const isUnavailable = (line: OrderLine, status: string) =>
  status !== 'placed' && line.line_total != null && Number(line.line_total) === 0;

export default function OrderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { addToCart } = useCart();
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback(
    async (pull = false) => {
      if (pull) setRefreshing(true);
      try {
        const res = await apiRequest<ApiEnvelope<OrderDetail>>({
          method: 'GET',
          endpoint: endPoints.order.detail(id),
        });
        setOrder(res.data);
        setError(null);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not load this order');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [id],
  );

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const cancel = () =>
    confirmAction('Cancel this order?', 'The shop has not accepted it yet, so you can still cancel.', 'Cancel order', async () => {
      setCancelling(true);
      try {
        const res = await apiRequest<ApiEnvelope<OrderDetail>>({
          method: 'POST',
          endpoint: endPoints.order.cancel(id),
        });
        setOrder(res.data);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not cancel the order');
      } finally {
        setCancelling(false);
      }
    });

  const orderAgain = () => {
    if (!order) return;
    for (const line of order.items) {
      addToCart({
        itemId: line.item_id ?? `custom-${line.item_name}`,
        itemName: line.item_name,
        categoryId: line.category_id,
        brand: line.brand ?? undefined,
        quantity: line.quantity,
        isCustom: line.is_custom,
      });
    }
    router.push('/customer/tabs/cart');
  };

  const header = (
    <View style={styles.header}>
      <TouchableOpacity
        onPress={() => goBack(router, '/customer/tabs/orders')}
        style={styles.iconBtn}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        accessibilityLabel="Go back"
      >
        <Ionicons name="arrow-back" size={22} color={Colors.textPrimary} />
      </TouchableOpacity>
      <View style={{ flex: 1 }}>
        <Text style={styles.headerTitle}>Order details</Text>
        {order && <Text style={styles.headerSub}>{order.order_number}</Text>}
      </View>
    </View>
  );

  if (loading || !order) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        {header}
        <View style={styles.center}>
          {loading ? (
            <ActivityIndicator color={Colors.primary} size="large" />
          ) : (
            <>
              <Ionicons name="alert-circle-outline" size={48} color={Colors.error} />
              <Text style={styles.centerTitle}>{error ?? 'Order not found'}</Text>
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={() => {
                  setLoading(true);
                  load();
                }}
              >
                <Text style={styles.primaryBtnText}>Try again</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </SafeAreaView>
    );
  }

  const meta = STATUS_META[order.status];
  const pickup = order.fulfillment_type === 'pickup';
  const steps = orderSteps(order.fulfillment_type);
  const current = stepIndex(order.status, order.fulfillment_type);
  const priced = order.amount != null;
  const canCancel = order.status === 'placed';
  const finished = order.status === 'delivered' || order.status === 'cancelled';
  const unavailableCount = order.items.filter((l) => isUnavailable(l, order.status)).length;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {header}

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => load(true)} colors={[Colors.primary]} tintColor={Colors.primary} />
        }
      >
        {/* Status hero */}
        <View style={[styles.hero, { backgroundColor: meta.bg }]}>
          <View style={[styles.heroIcon, { backgroundColor: '#fff' }]}>
            <Ionicons name={meta.icon} size={30} color={meta.fg} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.heroTitle, { color: meta.fg }]}>
              {order.status === 'delivered' && pickup ? 'Collected' : meta.label}
            </Text>
            <Text style={styles.heroSub}>
              {order.status === 'placed'
                ? 'Waiting for the shop to confirm your order and prices'
                : order.status === 'cancelled'
                  ? 'This order was cancelled'
                  : order.status === 'delivered'
                    ? `Completed · ${formatOrderDate(order.updated_at)}`
                    : steps[Math.max(current, 0)].hint}
            </Text>
          </View>
        </View>

        {/* Timeline */}
        {order.status !== 'cancelled' && (
          <View style={styles.card}>
            {steps.map((s, i) => {
              const done = i <= current;
              const isNow = i === current && !finished;
              return (
                <View key={s.status} style={styles.stepRow}>
                  <View style={styles.stepRail}>
                    <View style={[styles.dot, done && styles.dotDone, isNow && styles.dotNow]}>
                      {done && <Ionicons name="checkmark" size={12} color="#fff" />}
                    </View>
                    {i < steps.length - 1 && <View style={[styles.rail, i < current && styles.railDone]} />}
                  </View>
                  <View style={styles.stepText}>
                    <Text style={[styles.stepTitle, !done && { color: Colors.textSecondary }]}>{s.title}</Text>
                    {i === 0 ? (
                      <Text style={styles.stepHint}>{formatOrderDate(order.order_date)}</Text>
                    ) : isNow ? (
                      <Text style={[styles.stepHint, { color: Colors.primary }]}>{s.hint}</Text>
                    ) : null}
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {/* Shop + fulfilment */}
        <View style={styles.card}>
          <View style={styles.infoRow}>
            <View style={styles.infoIcon}>
              <Ionicons name="storefront" size={18} color={Colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Shop</Text>
              <Text style={styles.value}>{order.shop_name}</Text>
            </View>
          </View>
          <View style={styles.divider} />
          <View style={styles.infoRow}>
            <View style={[styles.infoIcon, { backgroundColor: Colors.secondaryTint }]}>
              <Ionicons name={pickup ? 'walk' : 'bicycle'} size={18} color={Colors.secondary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>{pickup ? 'Self pickup' : `Delivery · ${order.delivery_address_type ?? 'Address'}`}</Text>
              <Text style={styles.value}>
                {pickup ? 'Collect your order from the shop' : order.delivery_address ?? '—'}
              </Text>
              {!pickup && order.delivery_slot && (
                <View style={styles.slotPill}>
                  <Ionicons name="time-outline" size={13} color={Colors.primaryDark} />
                  <Text style={styles.slotText}>{SLOT_LABEL[order.delivery_slot]}</Text>
                </View>
              )}
            </View>
          </View>
        </View>

        {/* Items */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>
            Items <Text style={styles.sectionCount}>({order.items.length})</Text>
          </Text>
          {unavailableCount > 0 && (
            <View style={styles.unavailNotice}>
              <Ionicons name="alert-circle" size={16} color={Colors.warningDark} />
              <Text style={styles.unavailText}>
                {unavailableCount === 1
                  ? "1 item wasn't available at the shop. It isn't in your bill."
                  : `${unavailableCount} items weren't available at the shop. They aren't in your bill.`}
              </Text>
            </View>
          )}
          {order.items.map((line, i) => (
            <ItemRow
              key={line.id}
              line={line}
              last={i === order.items.length - 1}
              unavailable={isUnavailable(line, order.status)}
            />
          ))}
        </View>

        {/* Bill */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Bill summary</Text>
          {priced ? (
            <>
              <BillRow label="Items total" value={rupees(order.items_total ?? 0)} />
              <BillRow
                label={pickup ? 'Pickup' : 'Delivery fee'}
                value={order.delivery_fee ? rupees(order.delivery_fee) : 'FREE'}
                free={!order.delivery_fee}
              />
              <View style={styles.dashed} />
              <View style={styles.billRow}>
                <Text style={styles.totalLabel}>To pay</Text>
                <Text style={styles.totalValue}>{rupees(order.amount!)}</Text>
              </View>
            </>
          ) : (
            <View style={styles.notice}>
              <Ionicons name="information-circle" size={18} color={Colors.warningDark} />
              <Text style={styles.noticeText}>
                {order.status === 'cancelled'
                  ? 'This order was cancelled before it was priced.'
                  : 'Your shop will price each item when it accepts the order. The bill shows up here.'}
              </Text>
            </View>
          )}
          <View style={styles.divider} />
          <View style={styles.infoRow}>
            <View style={styles.infoIcon}>
              <Ionicons
                name={order.payment_method === 'online' ? 'card-outline' : 'cash-outline'}
                size={18}
                color={Colors.primary}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Payment</Text>
              <Text style={styles.value}>
                {order.payment_method === 'online' ? 'Online (UPI / card)' : pickup ? 'Pay at the shop' : 'Cash on delivery'}
              </Text>
            </View>
          </View>
        </View>

        {order.note ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Your note</Text>
            <Text style={styles.noteText}>“{order.note}”</Text>
          </View>
        ) : null}

        {error && <Text style={styles.errorText}>{error}</Text>}
      </ScrollView>

      {/* Actions */}
      <View style={styles.footer}>
        {canCancel && (
          <TouchableOpacity style={styles.outlineBtn} onPress={cancel} disabled={cancelling} activeOpacity={0.85}>
            {cancelling ? (
              <ActivityIndicator color={Colors.error} />
            ) : (
              <Text style={styles.outlineBtnText}>Cancel order</Text>
            )}
          </TouchableOpacity>
        )}
        <TouchableOpacity style={[styles.primaryBtn, { flex: 1 }]} onPress={orderAgain} activeOpacity={0.85}><GradientFill />
          <Ionicons name="refresh" size={18} color="#fff" />
          <Text style={styles.primaryBtnText}>Order again</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

function ItemRow({ line, last, unavailable }: { line: OrderLine; last: boolean; unavailable: boolean }) {
  const img = (line.item_id && itemImages[line.item_id]) || categoryImages[line.category_id];
  return (
    <View style={[styles.itemRow, !last && styles.itemBorder]}>
      <View style={[styles.itemImgWrap, unavailable && { opacity: 0.45 }]}>
        {img ? (
          <Image source={img} style={styles.itemImg} resizeMode="contain" />
        ) : (
          <Ionicons name="cube-outline" size={24} color={Colors.textSecondary} />
        )}
      </View>
      <View style={[{ flex: 1 }, unavailable && { opacity: 0.55 }]}>
        <Text style={[styles.itemName, unavailable && styles.struck]} numberOfLines={2}>
          {line.item_name}
        </Text>
        <View style={styles.itemMeta}>
          {line.brand ? (
            <>
              <BrandBadge name={line.brand} size={18} />
              <Text style={styles.itemMetaText} numberOfLines={1}>
                {line.brand} · {line.quantity}
              </Text>
            </>
          ) : (
            <Text style={styles.itemMetaText}>Any brand · {line.quantity}</Text>
          )}
        </View>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={[styles.itemCount, unavailable && { opacity: 0.55 }]}>× {line.count}</Text>
        {unavailable ? (
          <Text style={styles.unavailTag}>Unavailable</Text>
        ) : line.line_total != null ? (
          <Text style={styles.itemPrice}>{rupees(line.line_total)}</Text>
        ) : null}
      </View>
    </View>
  );
}

function BillRow({ label, value, free }: { label: string; value: string; free?: boolean }) {
  return (
    <View style={styles.billRow}>
      <Text style={styles.billLabel}>{label}</Text>
      <Text style={[styles.billValue, free && { color: Colors.primary }]}>{value}</Text>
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
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingTop: 10, paddingBottom: 8 },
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
  headerTitle: { fontFamily: typography.extraBold, fontSize: 20, color: Colors.textPrimary },
  headerSub: { fontFamily: typography.semibold, fontSize: 12.5, color: Colors.textSecondary, marginTop: -2 },
  content: { padding: 16, paddingBottom: 24, gap: 12 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 32 },
  centerTitle: { fontFamily: typography.bold, fontSize: 16, color: Colors.textPrimary, textAlign: 'center' },

  hero: { flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: 20, padding: 16 },
  heroIcon: { width: 56, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  heroTitle: { fontFamily: typography.extraBold, fontSize: 20 },
  heroSub: { fontFamily: typography.medium, fontSize: 13, color: Colors.textPrimary, opacity: 0.75, marginTop: 2, lineHeight: 18 },

  card: { backgroundColor: Colors.surface, borderRadius: 18, padding: 16, borderWidth: 1, borderColor: '#EEF0F3', ...shadow },
  sectionTitle: { fontFamily: typography.extraBold, fontSize: 16, color: Colors.textPrimary, marginBottom: 6 },
  sectionCount: { fontFamily: typography.semibold, color: Colors.textSecondary },

  stepRow: { flexDirection: 'row', gap: 12 },
  stepRail: { alignItems: 'center', width: 22 },
  dot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: '#D5DAE0',
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotDone: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  dotNow: { borderColor: '#FFC7B3', borderWidth: 4, width: 26, height: 26, borderRadius: 13, marginHorizontal: -2 },
  rail: { width: 2, flex: 1, minHeight: 22, backgroundColor: '#E3E7EB', marginVertical: 2 },
  railDone: { backgroundColor: Colors.primary },
  stepText: { flex: 1, paddingBottom: 16 },
  stepTitle: { fontFamily: typography.bold, fontSize: 14.5, color: Colors.textPrimary, lineHeight: 22 },
  stepHint: { fontFamily: typography.medium, fontSize: 12.5, color: Colors.textSecondary },

  infoRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  infoIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: Colors.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { fontFamily: typography.semibold, fontSize: 12, color: Colors.textSecondary, textTransform: 'capitalize' },
  value: { fontFamily: typography.bold, fontSize: 14.5, color: Colors.textPrimary, marginTop: 1, lineHeight: 20 },
  slotPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    marginTop: 8,
    backgroundColor: Colors.primaryTint,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  slotText: { fontFamily: typography.semibold, fontSize: 12, color: Colors.primaryDark },
  divider: { height: 1, backgroundColor: '#F1F3F5', marginVertical: 14 },

  itemRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  itemBorder: { borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  itemImgWrap: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: '#F7F8FA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemImg: { width: 42, height: 42 },
  itemName: { fontFamily: typography.bold, fontSize: 14.5, color: Colors.textPrimary },
  struck: { textDecorationLine: 'line-through' },
  itemMeta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  itemMetaText: { fontFamily: typography.medium, fontSize: 12.5, color: Colors.textSecondary, flexShrink: 1 },
  itemCount: { fontFamily: typography.bold, fontSize: 13, color: Colors.textSecondary },
  itemPrice: { fontFamily: typography.extraBold, fontSize: 14.5, color: Colors.textPrimary, marginTop: 2 },
  unavailTag: { fontFamily: typography.semibold, fontSize: 12, color: Colors.error, marginTop: 2 },
  unavailNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.warningTint,
    padding: 10,
    borderRadius: 12,
    marginVertical: 6,
  },
  unavailText: { flex: 1, fontFamily: typography.medium, fontSize: 12.5, color: '#8A4B00', lineHeight: 17 },

  billRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 5 },
  billLabel: { fontFamily: typography.medium, fontSize: 14, color: Colors.textSecondary },
  billValue: { fontFamily: typography.bold, fontSize: 14, color: Colors.textPrimary },
  dashed: { borderTopWidth: 1, borderStyle: 'dashed', borderColor: '#D5DAE0', marginVertical: 8 },
  totalLabel: { fontFamily: typography.extraBold, fontSize: 16, color: Colors.textPrimary },
  totalValue: { fontFamily: typography.extraBold, fontSize: 20, color: Colors.primary },
  notice: { flexDirection: 'row', gap: 8, backgroundColor: Colors.warningTint, padding: 12, borderRadius: 12 },
  noticeText: { flex: 1, fontFamily: typography.medium, fontSize: 13, color: '#8A4B00', lineHeight: 18 },
  noteText: { fontFamily: typography.medium, fontSize: 14, color: Colors.textPrimary, fontStyle: 'italic' },
  errorText: { fontFamily: typography.semibold, color: Colors.error, textAlign: 'center' },

  footer: {
    flexDirection: 'row',
    gap: 10,
    padding: 16,
    paddingBottom: 20,
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  primaryBtn: { overflow: 'hidden',
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
    paddingHorizontal: 22,
    paddingVertical: 14,
    borderRadius: 14,
  },
  primaryBtnText: { fontFamily: typography.bold, color: '#fff', fontSize: 15 },
  outlineBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#F3C4C4',
    backgroundColor: '#FFF7F7',
    minWidth: 130,
  },
  outlineBtnText: { fontFamily: typography.bold, color: Colors.error, fontSize: 15 },
});