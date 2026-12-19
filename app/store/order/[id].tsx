import { apiRequest } from '@/api/apiClient';
import { endPoints } from '@/api/endPoints';
import BrandBadge from '@/components/common_ui/BrandBadge';
import GradientFill from '@/components/common_ui/GradientFill';
import ReasonSheet from '@/components/store/ReasonSheet';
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
import { useToast } from '@/context/ToastContext';
import type { ApiEnvelope, OrderDetail, OrderLine } from '@/types/order';
import { confirmAction } from '@/utils/confirm';
import { goBack } from '@/utils/navigation';
import { minutesSince, timeAgo } from '@/utils/timeAgo';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Image,
    KeyboardAvoidingView,
    Linking,
    Platform,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Switch,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

/* ------------------------------------------------------------------ */
/* Types: extra fields the store-side API adds to the customer's types */
/* ------------------------------------------------------------------ */
type StoreLine = OrderLine & {
    available?: boolean | null; // null/undefined = store has not reviewed it yet
    unit_price?: number | null; // price for ONE unit of "quantity" (e.g. 1 kg)
};

type StoreOrder = Omit<OrderDetail, 'items'> & {
    items: StoreLine[];
    customer_name?: string | null;
    customer_phone?: string | null;
    payment_status?: 'pending' | 'paid' | null;
    cancel_reason?: string | null;
    cancelled_by?: 'customer' | 'store' | null;
};

type SheetKind = 'reject' | 'cancel' | 'failed' | 'notCollected';
type LoadMode = 'initial' | 'pull' | 'silent';

const SHEETS: Record<
    SheetKind,
    { title: string; subtitle: string; confirm: string; reasons: string[]; done: string }
> = {
    reject: {
        title: 'Reject this order?',
        subtitle: 'The customer will see the reason you pick.',
        confirm: 'Reject order',
        reasons: ['Items out of stock', 'Shop is closed right now', 'Outside delivery area', 'Cannot fulfil these quantities'],
        done: 'Order rejected.',
    },
    cancel: {
        title: 'Cancel this order?',
        subtitle: "You already accepted it, so tell the customer why it can't be completed.",
        confirm: 'Cancel order',
        reasons: ['An item went out of stock', 'Unable to deliver today', 'Customer asked to cancel', 'Price or bill mistake'],
        done: 'Order cancelled.',
    },
    failed: {
        title: "Couldn't deliver?",
        subtitle: 'This cancels the order. Pick what went wrong.',
        confirm: 'Mark as failed',
        reasons: ['Customer not reachable', 'Wrong or incomplete address', 'Customer refused the order'],
        done: 'Marked as not delivered.',
    },
    notCollected: {
        title: 'Order not collected?',
        subtitle: 'This cancels the order. Pick what happened.',
        confirm: 'Mark as not collected',
        reasons: ['Customer did not come to the shop', 'Customer asked to cancel'],
        done: 'Marked as not collected.',
    },
};

/* ------------------------------ helpers ------------------------------ */
const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** Text -> positive float with max 2 decimals. Anything invalid becomes 0. */
const num = (s?: string) => {
    const n = parseFloat(s ?? '');
    return Number.isFinite(n) && n > 0 ? round2(n) : 0;
};

/** Keeps digits and a single "." with max 2 decimals while typing ("1..2" / "3.456" can't happen). */
const cleanDecimal = (t: string) => {
    const s = t.replace(/[^0-9.]/g, '');
    const [whole, ...rest] = s.split('.');
    return rest.length ? `${whole}.${rest.join('').slice(0, 2)}` : whole;
};

/**
 * What we send as "price" for a line the shop cannot supply.
 * The accept API wants a number for every line (null is rejected), so 0 means "unavailable".
 * If your backend would rather not receive those lines, filter them out of the items array instead.
 */
const UNAVAILABLE_PRICE = 0;

/** A single unit above this is almost certainly a typo (e.g. 9000 instead of 90). */
const MAX_UNIT_PRICE = 100000;

/** After this many minutes a still-new order is flagged as late. */
const LATE_AFTER_MIN = 10;

/** Re-check the order every so often so a customer cancellation shows up without a manual refresh. */
const POLL_MS = 20000;

const isUnavailable = (line: StoreLine, status: string) =>
    line.available === false || (status !== 'placed' && status !== 'cancelled' && line.line_total === 0);

export default function StoreOrderDetailScreen() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const router = useRouter();
    const [order, setOrder] = useState<StoreOrder | null>(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [sheet, setSheet] = useState<SheetKind | null>(null);
    const { showToast } = useToast();

    // Keep latest values in refs so load() / the poller stay stable and never restart on re-render.
    const toastRef = useRef(showToast);
    toastRef.current = showToast;
    const statusRef = useRef<string | null>(null);

    // Drafts for the review step (only used while status === 'placed').
    const [avail, setAvail] = useState<Record<string, boolean>>({});
    const [prices, setPrices] = useState<Record<string, string>>({});
    const [fee, setFee] = useState('');
    const [formError, setFormError] = useState<string | null>(null);

    const load = useCallback(
        async (mode: LoadMode = 'initial') => {
            if (mode === 'pull') setRefreshing(true);
            try {
                const res = await apiRequest<ApiEnvelope<StoreOrder>>({
                    method: 'GET',
                    endpoint: endPoints.storeOrder.detail(Number(id)),
                });
                const next = res.data;
                const prev = statusRef.current;
                statusRef.current = next.status;
                // The customer cancelled while the shop was looking at the order.
                if (prev && prev !== next.status && next.status === 'cancelled' && next.cancelled_by === 'customer') {
                    toastRef.current('The customer cancelled this order.', 'error');
                }
                setOrder(next);
                setError(null);
            } catch (e) {
                // A failed background check must not replace a screen the owner is working on.
                if (mode !== 'silent') setError(e instanceof Error ? e.message : 'Could not load this order');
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
            const t = setInterval(() => {
                const s = statusRef.current;
                if (s === 'delivered' || s === 'cancelled') return;
                load('silent');
            }, POLL_MS);
            return () => clearInterval(t);
        }, [load]),
    );

    // Seed drafts once per line. Refreshing never wipes what the owner already typed.
    useEffect(() => {
        if (!order || order.status !== 'placed') return;
        setAvail((prev) => {
            const next = { ...prev };
            order.items.forEach((l) => {
                const k = String(l.id);
                if (!(k in next)) next[k] = l.available !== false;
            });
            return next;
        });
        setPrices((prev) => {
            const next = { ...prev };
            order.items.forEach((l) => {
                const k = String(l.id);
                if (!(k in next)) next[k] = l.unit_price ? String(l.unit_price) : '';
            });
            return next;
        });
    }, [order]);

    const pickup = order?.fulfillment_type === 'pickup';
    const reviewing = order?.status === 'placed';

    /* Live bill while reviewing */
    const draft = useMemo(() => {
        if (!order) return { itemsTotal: 0, availableCount: 0, missing: 0, tooHigh: 0 };
        let itemsTotal = 0;
        let availableCount = 0;
        let missing = 0;
        let tooHigh = 0;
        order.items.forEach((l) => {
            const k = String(l.id);
            if (avail[k] === false) return;
            availableCount += 1;
            const p = num(prices[k]);
            if (!p) missing += 1;
            if (p > MAX_UNIT_PRICE) tooHigh += 1;
            itemsTotal += p * l.count;
        });
        return { itemsTotal: round2(itemsTotal), availableCount, missing, tooHigh };
    }, [order, avail, prices]);

    const draftFee = pickup ? 0 : num(fee);
    const draftTotal = round2(draft.itemsTotal + draftFee);

    // True when the owner has typed something that would be lost by leaving.
    const dirty =
        !!reviewing &&
        (fee !== '' || Object.values(avail).some((v) => v === false) || Object.values(prices).some((v) => v !== ''));

    /* ------------------------------ actions ------------------------------ */
    const back = () => {
        if (dirty) {
            confirmAction('Leave without accepting?', 'The prices you entered will be lost.', 'Leave', async () =>
                goBack(router, '/store/tabs/orders'),
            );
            return;
        }
        goBack(router, '/store/tabs/orders');
    };

    const accept = () => {
        if (!order || busy) return;
        if (draft.availableCount === 0) {
            setFormError('Every item is marked unavailable. Reject the order instead.');
            return;
        }
        if (draft.missing > 0) {
            setFormError(`Add a price for ${draft.missing} ${draft.missing === 1 ? 'item' : 'items'} or mark ${draft.missing === 1 ? 'it' : 'them'} unavailable.`);
            return;
        }
        if (draft.tooHigh > 0) {
            setFormError('One of the prices looks too high. Check for an extra digit.');
            return;
        }
        setFormError(null);
        const removed = order.items.length - draft.availableCount;
        confirmAction(
            'Accept this order?',
            `Bill: ${rupees(draftTotal)}${removed ? `\n${removed} unavailable ${removed === 1 ? 'item' : 'items'} will be removed.` : ''}\nThe customer will be notified and can no longer cancel.`,
            'Accept order',
            async () => {
                setBusy(true);
                try {
                    const res = await apiRequest<ApiEnvelope<StoreOrder>>({
                        method: 'POST',
                        endpoint: endPoints.storeOrder.accept(Number(id)),
                        data: {
                            // Only id + price, both plain numbers. Unavailable lines go as price 0, never null.
                            items: order.items.map((l) => {
                                const ok = avail[String(l.id)] !== false;
                                return {
                                    id: Number(l.id),
                                    price: ok ? num(prices[String(l.id)]) : UNAVAILABLE_PRICE,
                                };
                            }),
                            delivery_fee: draftFee,
                        },
                    });

                    if (res.status) {
                        showToast(res?.msg ?? 'Order accepted.', 'success');
                    } else {
                        showToast(res?.msg ?? 'Could not accept the order.', 'error');
                    }
                } catch (e: any) {
                    showToast(e?.message ?? 'Something went wrong!', 'error');
                } finally {
                    setBusy(false);
                    // Always resync: the customer may have cancelled, or another device may have acted.
                    load();
                }
            },
        );
    };

    const moveTo = (status: 'out_for_delivery' | 'ready_for_pickup' | 'delivered') => {
        if (!order || busy) return;
        const cod = order.payment_method !== 'online' && order.payment_status !== 'paid';
        const copy = {
            out_for_delivery: ['Send out for delivery?', 'The customer will be told the order is on its way.', 'Out for delivery'],
            ready_for_pickup: ['Order packed?', 'The customer will be told it is ready to collect.', 'Ready for pickup'],
            delivered: pickup
                ? [
                    'Handed over to the customer?',
                    cod ? `Collect ${rupees(order.amount ?? 0)} at the shop before you confirm.` : 'This completes the order.',
                    'Handed over',
                ]
                : [
                    'Delivered to the customer?',
                    cod ? `Confirm you collected ${rupees(order.amount ?? 0)} in cash.` : 'This completes the order.',
                    'Mark delivered',
                ],
        }[status];

        confirmAction(copy[0], copy[1], copy[2], async () => {
            setBusy(true);
            try {
                const res = await apiRequest<ApiEnvelope<StoreOrder>>({
                    method: 'POST',
                    endpoint: endPoints.storeOrder.status(Number(id)),
                    data: { status },
                });

                if (res.status) {
                    showToast(res?.msg ?? 'Order updated.', 'success');
                } else {
                    showToast(res?.msg ?? 'Could not update the order.', 'error');
                }
            } catch (e: any) {
                showToast(e?.message ?? 'Something went wrong!', 'error');
            } finally {
                setBusy(false);
                load();
            }
        });
    };

    /** Reject / cancel / delivery failed / not collected: all end in a cancelled order with a reason. */
    const confirmReason = async (reason: string) => {
        if (busy || !sheet) return;
        const doneMsg = SHEETS[sheet].done;
        setBusy(true);
        try {
            const res = await apiRequest<ApiEnvelope<StoreOrder>>({
                method: 'POST',
                endpoint: endPoints.storeOrder.cancel(Number(id)),
                data: { reason },
            });

            if (res.status) {
                showToast(res?.msg ?? doneMsg, 'success');
            } else {
                showToast(res?.msg ?? 'Could not cancel the order.', 'error');
            }
        } catch (e: any) {
            showToast(e?.message ?? 'Something went wrong!', 'error');
        } finally {
            setBusy(false);
            setSheet(null);
            load();
        }
    };

    const call = () => order?.customer_phone && Linking.openURL(`tel:${order.customer_phone}`);
    const openMaps = () =>
        order?.delivery_address &&
        Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(order.delivery_address)}`);

    /* ------------------------------- header ------------------------------ */
    const header = (
        <View style={styles.header}>
            <TouchableOpacity
                onPress={back}
                style={styles.iconBtn}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                accessibilityLabel="Go back"
            >
                <Ionicons name="arrow-back" size={22} color={Colors.textPrimary} />
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
                <Text style={styles.headerTitle}>Manage order</Text>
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

    /* ------------------------------ derived ------------------------------ */
    const meta = STATUS_META[order.status];
    const steps = orderSteps(order.fulfillment_type);
    const current = stepIndex(order.status, order.fulfillment_type);
    const finished = order.status === 'delivered' || order.status === 'cancelled';
    const priced = order.amount != null;
    const online = order.payment_method === 'online';
    const paid = online || order.payment_status === 'paid';
    const waiting = minutesSince(order.order_date);
    const late = reviewing && waiting >= LATE_AFTER_MIN;

    const nextStatus: 'out_for_delivery' | 'ready_for_pickup' | 'delivered' | null =
        order.status === 'accepted'
            ? pickup
                ? 'ready_for_pickup'
                : 'out_for_delivery'
            : order.status === 'out_for_delivery' || order.status === 'ready_for_pickup'
                ? 'delivered'
                : null;

    const nextLabel =
        nextStatus === 'out_for_delivery'
            ? 'Out for delivery'
            : nextStatus === 'ready_for_pickup'
                ? 'Ready for pickup'
                : pickup
                    ? 'Handed over'
                    : 'Mark delivered';
    const nextIcon: keyof typeof Ionicons.glyphMap =
        nextStatus === 'out_for_delivery' ? 'bicycle' : nextStatus === 'ready_for_pickup' ? 'bag-check' : 'checkmark-done';

    const negative: { kind: SheetKind; label: string } | null =
        order.status === 'placed'
            ? { kind: 'reject', label: 'Reject' }
            : order.status === 'accepted'
                ? { kind: 'cancel', label: 'Cancel' }
                : order.status === 'out_for_delivery'
                    ? { kind: 'failed', label: 'Delivery failed' }
                    : order.status === 'ready_for_pickup'
                        ? { kind: 'notCollected', label: 'Not collected' }
                        : null;

    const heroSub =
        order.status === 'placed'
            ? 'Check each item, set prices, then accept'
            : order.status === 'accepted'
                ? 'Pack the items, then dispatch or mark ready'
                : order.status === 'out_for_delivery'
                    ? 'Mark delivered once the customer receives it'
                    : order.status === 'ready_for_pickup'
                        ? 'Waiting for the customer to collect'
                        : order.status === 'delivered'
                            ? `Completed · ${formatOrderDate(order.updated_at)}`
                            : order.cancelled_by === 'customer'
                                ? 'The customer cancelled this order'
                                : 'You cancelled this order';

    const sheetCfg = sheet ? SHEETS[sheet] : null;

    return (
        <SafeAreaView style={styles.safeArea} edges={['top']}>
            {header}

            <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
                <ScrollView
                    contentContainerStyle={styles.content}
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
                            <Text style={styles.heroSub}>{heroSub}</Text>
                        </View>
                    </View>

                    {late && (
                        <View style={styles.lateNotice}>
                            <Ionicons name="alert-circle" size={18} color={Colors.error} />
                            <Text style={styles.lateText}>
                                Customer has been waiting {timeAgo(order.order_date).replace(' ago', '')}. Accept or reject soon.
                            </Text>
                        </View>
                    )}

                    {/* Cancellation reason */}
                    {order.status === 'cancelled' && order.cancel_reason ? (
                        <View style={styles.card}>
                            <Text style={styles.sectionTitle}>Reason</Text>
                            <Text style={styles.noteText}>{order.cancel_reason}</Text>
                        </View>
                    ) : null}

                    {/* Customer */}
                    <View style={styles.card}>
                        <View style={styles.infoRow}>
                            <View style={styles.infoIcon}>
                                <Ionicons name="person" size={18} color={Colors.primary} />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.label}>Customer</Text>
                                <Text style={styles.value}>{order.customer_name || 'Customer'}</Text>
                                {order.customer_phone ? <Text style={styles.subValue}>{order.customer_phone}</Text> : null}
                            </View>
                            {order.customer_phone && !finished && (
                                <TouchableOpacity style={styles.roundAction} onPress={call} accessibilityLabel="Call customer">
                                    <Ionicons name="call" size={18} color={Colors.primary} />
                                </TouchableOpacity>
                            )}
                        </View>
                        <View style={styles.divider} />
                        <View style={styles.infoRow}>
                            <View style={[styles.infoIcon, { backgroundColor: Colors.secondaryTint }]}>
                                <Ionicons name={pickup ? 'walk' : 'bicycle'} size={18} color={Colors.secondary} />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.label}>
                                    {pickup ? 'Self pickup' : `Delivery · ${order.delivery_address_type ?? 'Address'}`}
                                </Text>
                                <Text style={styles.value}>
                                    {pickup ? 'Customer will collect from your shop' : order.delivery_address ?? '—'}
                                </Text>
                                {!pickup && order.delivery_slot && (
                                    <View style={styles.slotPill}>
                                        <Ionicons name="time-outline" size={13} color={Colors.primaryDark} />
                                        <Text style={styles.slotText}>{SLOT_LABEL[order.delivery_slot]}</Text>
                                    </View>
                                )}
                            </View>
                            {!pickup && order.delivery_address && !finished && (
                                <TouchableOpacity style={styles.roundAction} onPress={openMaps} accessibilityLabel="Open in maps">
                                    <Ionicons name="navigate" size={18} color={Colors.primary} />
                                </TouchableOpacity>
                            )}
                        </View>
                    </View>

                    {/* Customer note: shown early, shopkeepers must not miss it */}
                    {order.note ? (
                        <View style={[styles.card, styles.noteCard]}>
                            <View style={styles.noteHead}>
                                <Ionicons name="chatbubble-ellipses" size={16} color={Colors.warningDark} />
                                <Text style={styles.noteTitle}>Customer note</Text>
                            </View>
                            <Text style={styles.noteText}>“{order.note}”</Text>
                        </View>
                    ) : null}

                    {/* Items */}
                    <View style={styles.card}>
                        <Text style={styles.sectionTitle}>
                            Items <Text style={styles.sectionCount}>({order.items.length})</Text>
                        </Text>
                        {reviewing && (
                            <Text style={styles.helper}>
                                Switch off anything you don't have. Enter the price for one unit; we multiply by the count.
                            </Text>
                        )}
                        {order.items.map((line, i) =>
                            reviewing ? (
                                <ReviewRow
                                    key={line.id}
                                    line={line}
                                    last={i === order.items.length - 1}
                                    available={avail[String(line.id)] !== false}
                                    price={prices[String(line.id)] ?? ''}
                                    onToggle={(v) => {
                                        setFormError(null);
                                        setAvail((p) => ({ ...p, [String(line.id)]: v }));
                                    }}
                                    onPrice={(t) => {
                                        setFormError(null);
                                        setPrices((p) => ({ ...p, [String(line.id)]: cleanDecimal(t) }));
                                    }}
                                />
                            ) : (
                                <ItemRow
                                    key={line.id}
                                    line={line}
                                    last={i === order.items.length - 1}
                                    removed={isUnavailable(line, order.status)}
                                />
                            ),
                        )}
                    </View>

                    {/* Delivery fee input while reviewing */}
                    {reviewing && !pickup && (
                        <View style={styles.card}>
                            <Text style={styles.sectionTitle}>Delivery fee</Text>
                            <Text style={styles.helper}>Leave empty for free delivery.</Text>
                            <View style={styles.feeBox}>
                                <Text style={styles.rupee}>₹</Text>
                                <TextInput
                                    style={styles.feeInput}
                                    value={fee}
                                    onChangeText={(t) => {
                                        setFormError(null);
                                        setFee(cleanDecimal(t));
                                    }}
                                    placeholder="0"
                                    placeholderTextColor={Colors.textSecondary}
                                    keyboardType="decimal-pad"
                                    maxLength={7}
                                />
                            </View>
                        </View>
                    )}

                    {/* Bill */}
                    <View style={styles.card}>
                        <Text style={styles.sectionTitle}>Bill summary</Text>
                        {reviewing ? (
                            <>
                                <BillRow label="Items total" value={rupees(draft.itemsTotal)} />
                                <BillRow
                                    label={pickup ? 'Pickup' : 'Delivery fee'}
                                    value={draftFee ? rupees(draftFee) : 'FREE'}
                                    free={!draftFee}
                                />
                                <View style={styles.dashed} />
                                <View style={styles.billRow}>
                                    <Text style={styles.totalLabel}>Customer pays</Text>
                                    <Text style={styles.totalValue}>{rupees(draftTotal)}</Text>
                                </View>
                            </>
                        ) : priced ? (
                            <>
                                <BillRow label="Items total" value={rupees(order.items_total ?? 0)} />
                                <BillRow
                                    label={pickup ? 'Pickup' : 'Delivery fee'}
                                    value={order.delivery_fee ? rupees(order.delivery_fee) : 'FREE'}
                                    free={!order.delivery_fee}
                                />
                                <View style={styles.dashed} />
                                <View style={styles.billRow}>
                                    <Text style={styles.totalLabel}>{paid ? 'Total' : 'To collect'}</Text>
                                    <Text style={styles.totalValue}>{rupees(order.amount!)}</Text>
                                </View>
                            </>
                        ) : (
                            <View style={styles.notice}>
                                <Ionicons name="information-circle" size={18} color={Colors.warningDark} />
                                <Text style={styles.noticeText}>This order was cancelled before it was priced.</Text>
                            </View>
                        )}
                        <View style={styles.divider} />
                        <View style={styles.infoRow}>
                            <View style={styles.infoIcon}>
                                <Ionicons name={online ? 'card-outline' : 'cash-outline'} size={18} color={Colors.primary} />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.label}>Payment</Text>
                                <Text style={styles.value}>
                                    {online ? 'Paid online (UPI / card)' : pickup ? 'Collect cash at the shop' : 'Cash on delivery'}
                                </Text>
                            </View>
                            {priced || reviewing ? (
                                <View style={[styles.payTag, paid ? styles.payTagPaid : styles.payTagDue]}>
                                    <Text style={[styles.payTagText, { color: paid ? Colors.primaryDark : Colors.warningDark }]}>
                                        {paid ? 'Paid' : 'Due'}
                                    </Text>
                                </View>
                            ) : null}
                        </View>
                    </View>

                    {/* Timeline */}
                    {order.status !== 'cancelled' && (
                        <View style={styles.card}>
                            <Text style={styles.sectionTitle}>Progress</Text>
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
                                            ) : null}
                                        </View>
                                    </View>
                                );
                            })}
                        </View>
                    )}

                    {formError && <Text style={styles.errorText}>{formError}</Text>}
                    {error && <Text style={styles.errorText}>{error}</Text>}
                </ScrollView>
            </KeyboardAvoidingView>

            {/* Actions */}
            {!finished && (
                <View style={styles.footer}>
                    {negative && (
                        <TouchableOpacity
                            style={[styles.outlineBtn, busy && { opacity: 0.6 }]}
                            onPress={() => setSheet(negative.kind)}
                            disabled={busy}
                            activeOpacity={0.85}
                        >
                            <Text style={styles.outlineBtnText}>{negative.label}</Text>
                        </TouchableOpacity>
                    )}
                    {reviewing ? (
                        <TouchableOpacity
                            style={[styles.primaryBtn, { flex: 1 }, (busy || draft.availableCount === 0) && { opacity: 0.6 }]}
                            onPress={accept}
                            disabled={busy}
                            activeOpacity={0.85}
                        >
                            <GradientFill />
                            {busy ? (
                                <ActivityIndicator color="#fff" />
                            ) : (
                                <>
                                    <Ionicons name="checkmark-circle" size={18} color="#fff" />
                                    <Text style={styles.primaryBtnText}>Accept · {rupees(draftTotal)}</Text>
                                </>
                            )}
                        </TouchableOpacity>
                    ) : nextStatus ? (
                        <TouchableOpacity
                            style={[styles.primaryBtn, { flex: 1 }, busy && { opacity: 0.6 }]}
                            onPress={() => moveTo(nextStatus)}
                            disabled={busy}
                            activeOpacity={0.85}
                        >
                            <GradientFill />
                            {busy ? (
                                <ActivityIndicator color="#fff" />
                            ) : (
                                <>
                                    <Ionicons name={nextIcon} size={18} color="#fff" />
                                    <Text style={styles.primaryBtnText}>{nextLabel}</Text>
                                </>
                            )}
                        </TouchableOpacity>
                    ) : null}
                </View>
            )}

            <ReasonSheet
                visible={!!sheet}
                title={sheetCfg?.title ?? ''}
                subtitle={sheetCfg?.subtitle}
                reasons={sheetCfg?.reasons ?? []}
                confirmLabel={sheetCfg?.confirm ?? 'Confirm'}
                busy={busy}
                onClose={() => setSheet(null)}
                onConfirm={confirmReason}
            />
        </SafeAreaView>
    );
}

/* ------------------------------------------------------------------ */
/* Rows                                                                */
/* ------------------------------------------------------------------ */
function Thumb({ line }: { line: StoreLine }) {
    const img = (line.item_id && itemImages[line.item_id]) || categoryImages[line.category_id];
    return (
        <View style={styles.itemImgWrap}>
            {img ? (
                <Image source={img} style={styles.itemImg} resizeMode="contain" />
            ) : (
                <Ionicons name="cube-outline" size={24} color={Colors.textSecondary} />
            )}
        </View>
    );
}

function Meta({ line }: { line: StoreLine }) {
    return (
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
    );
}

/** Editable row used while the store reviews a new order. */
function ReviewRow({
    line,
    last,
    available,
    price,
    onToggle,
    onPrice,
}: {
    line: StoreLine;
    last: boolean;
    available: boolean;
    price: string;
    onToggle: (v: boolean) => void;
    onPrice: (t: string) => void;
}) {
    const lineTotal = round2(num(price) * line.count);
    return (
        <View style={[styles.reviewRow, !last && styles.itemBorder]}>
            <View style={[styles.reviewTop, !available && { opacity: 0.5 }]}>
                <Thumb line={line} />
                <View style={{ flex: 1 }}>
                    <Text style={[styles.itemName, !available && styles.struck]} numberOfLines={2}>
                        {line.item_name}
                    </Text>
                    <Meta line={line} />
                    {line.is_custom && (
                        <View style={styles.customTag}>
                            <Text style={styles.customTagText}>Typed by customer</Text>
                        </View>
                    )}
                </View>
                <Text style={styles.itemCount}>× {line.count}</Text>
            </View>

            <View style={styles.reviewControls}>
                <View style={styles.availBox}>
                    <Switch
                        value={available}
                        onValueChange={onToggle}
                        trackColor={{ false: '#D5DAE0', true: Colors.primary }}
                        thumbColor="#fff"
                    />
                    <Text style={[styles.availText, !available && { color: Colors.error }]}>
                        {available ? 'Available' : 'Unavailable'}
                    </Text>
                </View>
                {available && (
                    <View style={styles.priceWrap}>
                        <View style={styles.priceBox}>
                            <Text style={styles.rupee}>₹</Text>
                            <TextInput
                                style={styles.priceInput}
                                value={price}
                                onChangeText={onPrice}
                                placeholder="Price"
                                placeholderTextColor={Colors.textSecondary}
                                keyboardType="decimal-pad"
                                maxLength={9}
                            />
                        </View>
                        {lineTotal > 0 && line.count > 1 && <Text style={styles.lineTotal}>= {rupees(lineTotal)}</Text>}
                    </View>
                )}
            </View>
        </View>
    );
}

/** Read-only row for every status after the review. */
function ItemRow({ line, last, removed }: { line: StoreLine; last: boolean; removed: boolean }) {
    return (
        <View style={[styles.itemRow, !last && styles.itemBorder, removed && { opacity: 0.55 }]}>
            <Thumb line={line} />
            <View style={{ flex: 1 }}>
                <Text style={[styles.itemName, removed && styles.struck]} numberOfLines={2}>
                    {line.item_name}
                </Text>
                <Meta line={line} />
            </View>
            <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.itemCount}>× {line.count}</Text>
                {removed ? (
                    <Text style={styles.removedText}>Unavailable</Text>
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

/* ------------------------------------------------------------------ */
/* Styles (same tokens as the customer order screen)                   */
/* ------------------------------------------------------------------ */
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

    lateNotice: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: '#FFF7F7',
        borderWidth: 1,
        borderColor: '#F3C4C4',
        padding: 12,
        borderRadius: 14,
    },
    lateText: { flex: 1, fontFamily: typography.semibold, fontSize: 13, color: Colors.error },

    card: { backgroundColor: Colors.surface, borderRadius: 18, padding: 16, borderWidth: 1, borderColor: '#EEF0F3', ...shadow },
    noteCard: { backgroundColor: Colors.warningTint, borderColor: '#FFE2B8' },
    noteHead: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
    noteTitle: { fontFamily: typography.bold, fontSize: 13, color: Colors.warningDark },
    sectionTitle: { fontFamily: typography.extraBold, fontSize: 16, color: Colors.textPrimary, marginBottom: 6 },
    sectionCount: { fontFamily: typography.semibold, color: Colors.textSecondary },
    helper: { fontFamily: typography.medium, fontSize: 12.5, color: Colors.textSecondary, lineHeight: 18, marginBottom: 6 },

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
    roundAction: {
        width: 38,
        height: 38,
        borderRadius: 19,
        backgroundColor: Colors.primaryTint,
        alignItems: 'center',
        justifyContent: 'center',
    },
    label: { fontFamily: typography.semibold, fontSize: 12, color: Colors.textSecondary, textTransform: 'capitalize' },
    value: { fontFamily: typography.bold, fontSize: 14.5, color: Colors.textPrimary, marginTop: 1, lineHeight: 20 },
    subValue: { fontFamily: typography.medium, fontSize: 13, color: Colors.textSecondary, marginTop: 1 },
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
    removedText: { fontFamily: typography.semibold, fontSize: 12, color: Colors.error, marginTop: 2 },
    customTag: {
        alignSelf: 'flex-start',
        marginTop: 6,
        backgroundColor: Colors.secondaryTint,
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 8,
    },
    customTagText: { fontFamily: typography.semibold, fontSize: 11, color: Colors.secondary },

    reviewRow: { paddingVertical: 12, gap: 10 },
    reviewTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    reviewControls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
    availBox: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    availText: { fontFamily: typography.semibold, fontSize: 13, color: Colors.textPrimary },
    priceWrap: { alignItems: 'flex-end', gap: 3 },
    priceBox: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        minWidth: 120,
        height: 42,
        paddingHorizontal: 12,
        borderRadius: 12,
        borderWidth: 1.5,
        borderColor: Colors.border,
        backgroundColor: '#F7F8FA',
    },
    priceInput: { flex: 1, fontFamily: typography.bold, fontSize: 15, color: Colors.textPrimary, paddingVertical: 0 },
    rupee: { fontFamily: typography.bold, fontSize: 15, color: Colors.textSecondary },
    lineTotal: { fontFamily: typography.semibold, fontSize: 12, color: Colors.primaryDark },

    feeBox: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        height: 46,
        paddingHorizontal: 14,
        borderRadius: 12,
        borderWidth: 1.5,
        borderColor: Colors.border,
        backgroundColor: '#F7F8FA',
        marginTop: 2,
    },
    feeInput: { flex: 1, fontFamily: typography.bold, fontSize: 16, color: Colors.textPrimary, paddingVertical: 0 },

    billRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 5 },
    billLabel: { fontFamily: typography.medium, fontSize: 14, color: Colors.textSecondary },
    billValue: { fontFamily: typography.bold, fontSize: 14, color: Colors.textPrimary },
    dashed: { borderTopWidth: 1, borderStyle: 'dashed', borderColor: '#D5DAE0', marginVertical: 8 },
    totalLabel: { fontFamily: typography.extraBold, fontSize: 16, color: Colors.textPrimary },
    totalValue: { fontFamily: typography.extraBold, fontSize: 20, color: Colors.primary },
    notice: { flexDirection: 'row', gap: 8, backgroundColor: Colors.warningTint, padding: 12, borderRadius: 12 },
    noticeText: { flex: 1, fontFamily: typography.medium, fontSize: 13, color: '#8A4B00', lineHeight: 18 },
    noteText: { fontFamily: typography.medium, fontSize: 14, color: Colors.textPrimary, fontStyle: 'italic', lineHeight: 20 },
    errorText: { fontFamily: typography.semibold, color: Colors.error, textAlign: 'center' },

    payTag: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
    payTagPaid: { backgroundColor: Colors.primaryTint },
    payTagDue: { backgroundColor: Colors.warningTint },
    payTagText: { fontFamily: typography.bold, fontSize: 12 },

    footer: {
        flexDirection: 'row',
        gap: 10,
        padding: 16,
        paddingBottom: 20,
        backgroundColor: Colors.surface,
        borderTopWidth: 1,
        borderTopColor: Colors.border,
    },
    primaryBtn: {
        overflow: 'hidden',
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
        minWidth: 110,
    },
    outlineBtnText: { fontFamily: typography.bold, color: Colors.error, fontSize: 15 },
});