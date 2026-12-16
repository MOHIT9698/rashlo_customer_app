import { apiRequest } from '@/api/apiClient';
import { endPoints } from '@/api/endPoints';
import AnimatedScreen from '@/components/animated_screen/AnimatedScreen';
import GradientFill from '@/components/common_ui/GradientFill';
import OrderSuccess from '@/components/order_success/OrderSuccess';
import { getCategoryById } from '@/constants/Rashancategories';
import { Colors, typography } from '@/constants/theme';
import { useCart } from '@/context/CartContext';
import { useProfile } from '@/context/ProfileContext';
import { useToast } from '@/context/ToastContext';
import { ApiResponse } from '@/types/auth';
import { goBack } from '@/utils/navigation';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    BackHandler,
    Keyboard,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

/* -------------------------------------------------------------------------- */
/*  Data: the trusted shop comes from the profile API, the address from the     */
/*  customer's saved addresses (the default one).                               */
/* -------------------------------------------------------------------------- */
type Shop = { id: number; name: string; area: string; phone: string | null; verified: boolean; openNow: boolean };
type Address = { id: string; label: string; line: string; phone: string };

type TrustedShopApi = {
    id: number;
    name: string;
    full_address: string;
    phone_number: string | null;
    verified: boolean;
    open_now: boolean;
};

// Re-read on every focus, so a shop chosen on another screen shows up here.
function useTrustedShop(): { shop: Shop | null; loading: boolean } {
    const [shop, setShop] = useState<Shop | null>(null);
    const [loading, setLoading] = useState(true);
    useFocusEffect(
        useCallback(() => {
            let alive = true;
            apiRequest<{ status: boolean; data?: { trusted_shop: TrustedShopApi | null } }>({
                method: 'GET',
                endpoint: endPoints.profile.get,
            })
                .then((res) => {
                    if (!alive) return;
                    const s = res?.data?.trusted_shop;
                    setShop(
                        s
                            ? {
                                  id: s.id,
                                  name: s.name,
                                  area: s.full_address,
                                  phone: s.phone_number,
                                  verified: s.verified,
                                  openNow: s.open_now,
                              }
                            : null,
                    );
                })
                .catch(() => alive && setShop(null))
                .finally(() => alive && setLoading(false));
            return () => {
                alive = false;
            };
        }, []),
    );
    return { shop, loading };
}

function useSelectedAddress(): Address | null {
    const { addresses, phone } = useProfile();
    const chosen = addresses.find((a) => a.isDefault) ?? addresses[0];
    return chosen ? { id: chosen.id, label: chosen.label, line: chosen.text, phone } : null;
}

type Fulfilment = 'delivery' | 'pickup';
type Payment = 'cod' | 'online';
type Slot = 'asap' | 'afternoon' | 'evening';

// endHour: slot is unavailable once the current hour reaches it
const SLOTS: { id: Slot; label: string; hint: string; endHour: number }[] = [
    { id: 'asap', label: 'As soon as possible', hint: 'Usually within 1–2 hours', endHour: 24 },
    { id: 'afternoon', label: 'Today afternoon', hint: '2 PM – 5 PM', endHour: 17 },
    { id: 'evening', label: 'Today evening', hint: '5 PM – 8 PM', endHour: 20 },
];


function makeKey() {
    return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export default function CheckoutScreen() {
    const router = useRouter();
    const navigation = useNavigation();
    const insets = useSafeAreaInsets();
    const { cart, clearCart } = useCart(); // clearCart: add it to your context if missing
    const { showToast } = useToast();
    const { shop, loading: shopLoading } = useTrustedShop();
    const address = useSelectedAddress();

    const [fulfilment, setFulfilment] = useState<Fulfilment>('delivery');
    const [slot, setSlot] = useState<Slot>('asap');
    const [payment, setPayment] = useState<Payment>('cod');
    const [note, setNote] = useState('');
    const [itemsOpen, setItemsOpen] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [placed, setPlaced] = useState(false);
    // Set when the order exists on the server but online payment is still pending
    const [pendingOrderId, setPendingOrderId] = useState<string | null>(null);

    const scrollRef = useRef<ScrollView>(null);
    const mounted = useRef(true);
    const submittingRef = useRef(false); // synchronous guard against double taps
    const idempotencyKey = useRef(makeKey());
    const pendingOrderRef = useRef<string | null>(null);

    const locked = pendingOrderId !== null; // order created, only payment retry allowed
    const busy = submitting || placed;

    const totalPacks = cart.reduce((s: number, c: any) => s + c.count, 0);
    const needsAddress = fulfilment === 'delivery' && !address;
    const shopTakesOrders = !!shop && shop.verified && shop.openNow;
    const canPlace = shopTakesOrders && !needsAddress && cart.length > 0 && !submitting;

    const slotAvailable = (id: Slot) => {
        const s = SLOTS.find((x) => x.id === id)!;
        return new Date().getHours() < s.endHour;
    };

    /* ------------------------------ lifecycle -------------------------------- */

    useEffect(() => {
        mounted.current = true;
        return () => {
            mounted.current = false;
        };
    }, []);

    // Keyboard: scroll the note field into view (the button stays visible above the keyboard)
    useEffect(() => {
        const evt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
        const sub = Keyboard.addListener(evt, () => {
            setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 120);
        });
        return () => sub.remove();
    }, []);

    // Block hardware back + iOS swipe-back while submitting / showing success
    useEffect(() => {
        const sub = BackHandler.addEventListener('hardwareBackPress', () => busy);
        return () => sub.remove();
    }, [busy]);

    useEffect(() => {
        navigation.setOptions?.({ gestureEnabled: !busy });
    }, [busy, navigation]);

    // If the chosen time slot expires while the screen is open, fall back to ASAP
    useEffect(() => {
        const t = setInterval(() => {
            if (!slotAvailable(slot)) setSlot('asap');
        }, 30000);
        return () => clearInterval(t);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [slot]);

    /* ------------------------------- actions --------------------------------- */

    const guarded = (fn: () => void) => () => {
        if (busy || locked) return;
        fn();
    };

    const finishSuccess = useCallback(() => {
        pendingOrderRef.current = null;
        // Clear the cart immediately so a crash/kill during the animation can't cause a re-order
        clearCart?.();
        idempotencyKey.current = makeKey();
        if (mounted.current) {
            setPendingOrderId(null);
            setPlaced(true);
        }
    }, [clearCart]);



    async function handlePlaceOrder() {
        if (submittingRef.current || placed) return; // double-tap guard

        // // ---- pre-flight checks (no network needed) ----
        if (cart.length === 0) {
            showToast('Your cart is empty', 'info');
            return;
        }
        if (!shop) {
            showToast('Choose a shop', 'info');
            return;
        }
        if (fulfilment === 'delivery' && !address) {
            showToast('Add an address', 'info');
            return;
        }
        if (fulfilment === 'delivery' && !slotAvailable(slot)) {
            setSlot('asap');
            showToast('Time slot passed', 'info');
            return;
        }

        Keyboard.dismiss();
        submittingRef.current = true;
        setSubmitting(true);

        const items = cart.map((itm: any) => ({
            // Typed-in items have no catalog id; brand is optional (null = no brand).
            item_id: itm?.isCustom ? null : itm?.itemId || null,
            item_name: itm?.itemName ?? '',
            category_id: itm?.categoryId ?? '',
            brand: itm?.brand?.trim() ? itm.brand.trim() : null,
            quantity: itm?.quantity ?? '',
            count: itm?.count,
            is_custom: itm?.isCustom ?? false,
        }));

        // Pickup orders must NOT send address_id or delivery_slot: the API rejects them.
        const formattedData: Record<string, unknown> = {
            fulfillment_type: fulfilment,
            items,
            payment_method: payment === 'cod' ? 'cash_on_delivery' : 'online',
        };
        if (fulfilment === 'delivery') {
            formattedData.address_id = Number(address!.id);
            formattedData.delivery_slot = slot;
        }
        if (note.trim()) formattedData.note = note.trim();

        try {
            const result = await apiRequest<ApiResponse>({
                method: "POST",
                endpoint: endPoints.order.post,
                data: formattedData
            })

            if (result.status && result.data) {
                finishSuccess();
            }
        } catch (err: any) {
            showToast(err?.message ?? "something went wrong!", "error");
        } finally {
            submittingRef.current = false;
            if (mounted.current) setSubmitting(false);
        }
    }

    // Called by <OrderSuccess /> after ~3 seconds
    function handleSuccessFinish() {
        router.replace('/customer/tabs/orders');
    }

    /* ------------------------------ empty cart -------------------------------- */

    if (cart.length === 0 && !placed) {
        return (
            <AnimatedScreen>
                <SafeAreaView style={styles.safeArea} edges={['top']}>
                    <View style={styles.header}>
                        <TouchableOpacity onPress={() => goBack(router)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                            <Ionicons name="chevron-back" size={24} color={Colors.textPrimary} />
                        </TouchableOpacity>
                        <Text style={styles.headerTitle}>Checkout</Text>
                        <View style={{ width: 24 }} />
                    </View>
                    <View style={styles.emptyWrap}>
                        <Text style={styles.emptyIcon}>🛒</Text>
                        <Text style={styles.emptyTitle}>Nothing to check out</Text>
                        <Text style={styles.emptySubtitle}>Your cart is empty. Add some items to place an order.</Text>
                        <TouchableOpacity style={styles.browseButton} activeOpacity={0.85} onPress={() => router.replace('/customer/tabs')}><GradientFill />
                            <Text style={styles.browseButtonText}>Browse Categories</Text>
                        </TouchableOpacity>
                    </View>
                </SafeAreaView>
            </AnimatedScreen>
        );
    }

    const ctaLabel = needsAddress
        ? 'Add a delivery address'
        : locked
            ? 'Complete payment'
            : payment === 'cod'
                ? 'Place order'
                : 'Continue to payment';

    return (
        <AnimatedScreen>
            <SafeAreaView style={styles.safeArea} edges={['top']}>
                {/* Header */}
                <View style={styles.header}>
                    <TouchableOpacity
                        onPress={() => !busy && goBack(router)}
                        disabled={busy}
                        style={busy && styles.dimmed}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                        <Ionicons name="chevron-back" size={24} color={Colors.textPrimary} />
                    </TouchableOpacity>
                    <Text style={styles.headerTitle}>Checkout</Text>
                    <View style={{ width: 24 }} />
                </View>

                <KeyboardAvoidingView
                    style={{ flex: 1 }}
                    behavior="padding"
                    keyboardVerticalOffset={insets.top + 56}
                >
                    <ScrollView
                        ref={scrollRef}
                        contentContainerStyle={styles.scrollContent}
                        showsVerticalScrollIndicator={false}
                        keyboardShouldPersistTaps="handled"
                        keyboardDismissMode="on-drag"
                    >
                        {locked && (
                            <View style={styles.lockBanner}>
                                <Ionicons name="time-outline" size={18} color="#8A5A00" />
                                <Text style={styles.lockBannerText}>
                                    Your order is saved but not paid yet. Complete the payment to confirm it. Unpaid orders are cancelled
                                    automatically.
                                </Text>
                            </View>
                        )}

                        {/* 1. Shop */}
                        <SectionTitle title="Your shop" />
                        <View style={styles.card}>
                            {shopLoading && !shop ? (
                                <ActivityIndicator color={Colors.primary} />
                            ) : shop ? (
                                <View style={styles.row}>
                                    <View style={[styles.circleIcon, { backgroundColor: Colors.primaryTint }]}>
                                        <Ionicons name="storefront-outline" size={20} color={Colors.primary} />
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        <View style={styles.row}>
                                            <Text style={styles.cardTitle} numberOfLines={1}>{shop.name}</Text>
                                            <View style={styles.trustBadge}>
                                                <Ionicons name="shield-checkmark" size={11} color={Colors.primary} />
                                                <Text style={styles.trustBadgeText}>Trusted</Text>
                                            </View>
                                        </View>
                                        <Text style={styles.metaText} numberOfLines={1}>{shop.area}</Text>
                                    </View>
                                    {!locked && (
                                        <TouchableOpacity onPress={guarded(() => router.push('/customer/tabs/shops'))}>
                                            <Text style={styles.link}>Change</Text>
                                        </TouchableOpacity>
                                    )}
                                </View>
                            ) : (
                                <TouchableOpacity style={styles.row} onPress={guarded(() => router.push('/customer/tabs/shops'))}>
                                    <Text style={[styles.link, { flex: 1 }]}>Choose a trusted shop</Text>
                                    <Ionicons name="chevron-forward" size={18} color={Colors.textSecondary} />
                                </TouchableOpacity>
                            )}
                            {shop && !shopTakesOrders && (
                                <View style={styles.warnBanner}>
                                    <Ionicons name="alert-circle-outline" size={16} color={Colors.warningDark} />
                                    <Text style={styles.warnBannerText}>
                                        {!shop.verified
                                            ? "This shop isn't taking orders on Rashloo yet. Choose another shop to order."
                                            : "This shop isn't taking orders right now. Please try again later."}
                                    </Text>
                                </View>
                            )}
                        </View>

                        {/* 2. Pickup or delivery */}
                        <SectionTitle title="How do you want your order?" />
                        <View style={styles.segment}>
                            <SegmentOption
                                active={fulfilment === 'delivery'}
                                icon="bicycle-outline"
                                title="Delivery"
                                sub="To your address"
                                disabled={busy || locked}
                                onPress={() => setFulfilment('delivery')}
                            />
                            <SegmentOption
                                active={fulfilment === 'pickup'}
                                icon="walk-outline"
                                title="Pickup"
                                sub="From the shop"
                                disabled={busy || locked}
                                onPress={() => setFulfilment('pickup')}
                            />
                        </View>

                        {/* 3. Address / pickup location */}
                        {fulfilment === 'delivery' ? (
                            <>
                                <SectionTitle title="Delivery address" />
                                <View style={styles.card}>
                                    {address ? (
                                        <View style={styles.row}>
                                            <View style={[styles.circleIcon, { backgroundColor: Colors.secondaryTint }]}>
                                                <Ionicons name="location-outline" size={20} color={Colors.secondary} />
                                            </View>
                                            <View style={{ flex: 1 }}>
                                                <Text style={styles.cardTitle}>{address.label}</Text>
                                                <Text style={styles.addressText}>{address.line}</Text>
                                                <Text style={styles.metaText}>{address.phone}</Text>
                                            </View>
                                            {!locked && (
                                                <TouchableOpacity onPress={guarded(() => router.push('/customer/profile'))}>
                                                    <Text style={styles.link}>Change</Text>
                                                </TouchableOpacity>
                                            )}
                                        </View>
                                    ) : (
                                        <View style={styles.noAddress}>
                                            <Text style={styles.emptyAddressText}>
                                                No delivery address yet. Add one in your profile to continue.
                                            </Text>
                                            <TouchableOpacity
                                                style={styles.outlineButton}
                                                activeOpacity={0.8}
                                                onPress={guarded(() => router.push('/customer/profile'))}
                                            >
                                                <Ionicons name="add-circle-outline" size={18} color={Colors.primary} />
                                                <Text style={styles.outlineButtonText}>Add address</Text>
                                            </TouchableOpacity>
                                        </View>
                                    )}
                                    {address && !locked && (
                                        <Text style={styles.footnote}>
                                            Want another address? Tap Change to pick from your saved addresses.
                                        </Text>
                                    )}
                                </View>

                                <SectionTitle title="Delivery time" />
                                <View style={styles.card}>
                                    {SLOTS.map((s, i) => {
                                        const available = slotAvailable(s.id);
                                        return (
                                            <View key={s.id}>
                                                {i > 0 && <View style={styles.divider} />}
                                                <RadioRow
                                                    selected={slot === s.id}
                                                    title={s.label}
                                                    sub={available ? s.hint : 'Not available today'}
                                                    disabled={!available || busy || locked}
                                                    onPress={() => setSlot(s.id)}
                                                />
                                            </View>
                                        );
                                    })}
                                </View>
                            </>
                        ) : (
                            shop && (
                                <>
                                    <SectionTitle title="Pickup from" />
                                    <View style={styles.card}>
                                        <View style={styles.row}>
                                            <View style={[styles.circleIcon, { backgroundColor: Colors.secondaryTint }]}>
                                                <Ionicons name="location-outline" size={20} color={Colors.secondary} />
                                            </View>
                                            <View style={{ flex: 1 }}>
                                                <Text style={styles.cardTitle}>{shop.name}</Text>
                                                <Text style={styles.addressText}>{shop.area}</Text>
                                                {shop.phone ? <Text style={styles.metaText}>{shop.phone}</Text> : null}
                                            </View>
                                        </View>
                                        <Text style={styles.footnote}>
                                            The shop will tell you when your order is ready to collect.
                                        </Text>
                                    </View>
                                </>
                            )
                        )}

                        {/* 4. Payment */}
                        <SectionTitle title="Payment method" />
                        <View style={styles.card}>
                            <RadioRow
                                selected={payment === 'cod'}
                                icon="cash-outline"
                                title={fulfilment === 'delivery' ? 'Cash on delivery' : 'Pay at the shop'}
                                sub={fulfilment === 'delivery' ? 'Pay when your order arrives' : 'Pay in cash when you collect'}
                                disabled={busy || locked}
                                onPress={() => setPayment('cod')}
                            />
                            <View style={styles.divider} />
                            <RadioRow
                                selected={payment === 'online'}
                                icon="phone-portrait-outline"
                                title="Pay online"
                                sub="UPI, cards or net banking"
                                disabled={busy || locked}
                                onPress={() => setPayment('online')}
                            />
                        </View>

                        {/* 5. Order summary */}
                        <SectionTitle title="Order summary" />
                        <View style={styles.card}>
                            <TouchableOpacity style={styles.row} activeOpacity={0.7} onPress={() => setItemsOpen((v) => !v)}>
                                <Text style={[styles.cardTitle, { flex: 1 }]}>
                                    {cart.length} {cart.length === 1 ? 'product' : 'products'} · {totalPacks}{' '}
                                    {totalPacks === 1 ? 'pack' : 'packs'}
                                </Text>
                                <Ionicons name={itemsOpen ? 'chevron-up' : 'chevron-down'} size={18} color={Colors.textSecondary} />
                            </TouchableOpacity>

                            {itemsOpen && (
                                <View style={{ marginTop: 10 }}>
                                    {cart.map((item: any) => (
                                        <View key={item.cartItemId} style={styles.summaryItem}>
                                            <Text style={styles.summaryIcon}>{getCategoryById(item.categoryId)?.icon ?? '📦'}</Text>
                                            <View style={{ flex: 1 }}>
                                                <Text style={styles.summaryName} numberOfLines={1}>{item.itemName}</Text>
                                                <Text style={styles.metaText} numberOfLines={1}>
                                                    {item.brand ? `${item.brand} · ` : ''}
                                                    {item.quantity}
                                                </Text>
                                            </View>
                                            <Text style={styles.summaryCount}>× {item.count}</Text>
                                        </View>
                                    ))}
                                </View>
                            )}

                            <View style={styles.infoBanner}>
                                <Ionicons name="information-circle-outline" size={16} color={Colors.primary} />
                                <Text style={styles.infoBannerText}>
                                    The shop confirms prices and availability, then shares the final bill with you.
                                </Text>
                            </View>
                        </View>

                        {/* 6. Note */}
                        <SectionTitle title="Note for the shop (optional)" />
                        <View style={styles.card}>
                            <TextInput
                                value={note}
                                onChangeText={setNote}
                                placeholder="e.g. Please pack the atta separately"
                                placeholderTextColor="#B5B5B5"
                                style={styles.noteInput}
                                multiline
                                maxLength={200}
                                editable={!busy && !locked}
                                onFocus={() => setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 250)}
                            />
                            <Text style={styles.counter}>{note.length}/200</Text>
                        </View>
                    </ScrollView>

                    {/* Sticky footer: stays visible above the keyboard */}
                    <View style={styles.footer}>
                        <View style={styles.footerSummary}>
                            <Text style={styles.footerLine} numberOfLines={1}>
                                {fulfilment === 'delivery' ? 'Delivery' : 'Pickup'} · {payment === 'cod' ? 'Cash' : 'Online'}
                            </Text>
                            <Text style={styles.footerPacks}>{totalPacks} packs</Text>
                        </View>
                        <TouchableOpacity
                            style={[styles.placeOrderButton, !canPlace && styles.placeOrderDisabled]}
                            activeOpacity={0.85}
                            disabled={!canPlace}
                            onPress={handlePlaceOrder}
                        >{canPlace && <GradientFill />}
                            {submitting ? (
                                <ActivityIndicator color="#FFFFFF" />
                            ) : (
                                <Text style={styles.placeOrderText}>{ctaLabel}</Text>
                            )}
                        </TouchableOpacity>
                    </View>
                </KeyboardAvoidingView>

                <OrderSuccess
                    visible={placed}
                    title="Order placed!"
                    subtitle={`${shop?.name ?? 'Your shop'} has received your order`}
                    onFinish={handleSuccessFinish}
                />
            </SafeAreaView>
        </AnimatedScreen>
    );
}

/* ----------------------------- small components ---------------------------- */

function SectionTitle({ title }: { title: string }) {
    return <Text style={styles.sectionTitle}>{title}</Text>;
}

function SegmentOption({
    active,
    icon,
    title,
    sub,
    onPress,
    disabled,
}: {
    active: boolean;
    icon: keyof typeof Ionicons.glyphMap;
    title: string;
    sub: string;
    onPress: () => void;
    disabled?: boolean;
}) {
    return (
        <TouchableOpacity
            style={[styles.segmentOption, active && styles.segmentOptionActive, disabled && styles.dimmed]}
            activeOpacity={0.85}
            onPress={onPress}
            disabled={disabled}
        >
            <Ionicons name={icon} size={24} color={active ? Colors.primary : Colors.textSecondary} />
            <Text style={[styles.segmentTitle, active && { color: Colors.primary }]}>{title}</Text>
            <Text style={styles.segmentSub}>{sub}</Text>
        </TouchableOpacity>
    );
}

function RadioRow({
    selected,
    title,
    sub,
    icon,
    onPress,
    disabled,
}: {
    selected: boolean;
    title: string;
    sub?: string;
    icon?: keyof typeof Ionicons.glyphMap;
    onPress: () => void;
    disabled?: boolean;
}) {
    return (
        <TouchableOpacity
            style={[styles.row, disabled && styles.dimmed]}
            activeOpacity={0.7}
            onPress={onPress}
            disabled={disabled}
        >
            {icon && (
                <View style={[styles.circleIcon, { backgroundColor: Colors.background }]}>
                    <Ionicons name={icon} size={20} color={Colors.textPrimary} />
                </View>
            )}
            <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>{title}</Text>
                {sub ? <Text style={styles.metaText}>{sub}</Text> : null}
            </View>
            <View style={[styles.radio, selected && styles.radioActive]}>
                {selected && <View style={styles.radioDot} />}
            </View>
        </TouchableOpacity>
    );
}

/* --------------------------------- styles ---------------------------------- */

const styles = StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: Colors.background },
    dimmed: { opacity: 0.5 },
    lockBanner: {
        flexDirection: 'row',
        gap: 8,
        padding: 12,
        borderRadius: 12,
        backgroundColor: Colors.warningTint,
        marginBottom: 4,
    },
    lockBannerText: { fontFamily: typography.regular, flex: 1, fontSize: 12, color: '#8A5A00', lineHeight: 17 },
    slotUnavailable: { fontSize: 12, color: '#E03C31', marginTop: 2 },
    emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40 },
    emptyIcon: { fontSize: 56, marginBottom: 12 },
    emptyTitle: { fontSize: 17, fontFamily: typography.bold, color: Colors.textPrimary, marginBottom: 6 },
    emptySubtitle: { fontFamily: typography.regular, fontSize: 13, color: Colors.textSecondary, textAlign: 'center', marginBottom: 20 },
    browseButton: { overflow: 'hidden',
        backgroundColor: Colors.primary,
        borderRadius: 14,
        paddingHorizontal: 24,
        paddingVertical: 12,
    },
    browseButtonText: { color: '#FFFFFF', fontSize: 14, fontFamily: typography.bold },

    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingVertical: 14,
        backgroundColor: '#FFFFFF',
        borderBottomWidth: 1,
        borderBottomColor: Colors.border,
    },
    headerTitle: { fontSize: 18, fontFamily: typography.bold, color: Colors.textPrimary },
    scrollContent: { padding: 16, paddingBottom: 24 },

    sectionTitle: {
        fontSize: 14,
        fontFamily: typography.bold,
        color: Colors.textPrimary,
        marginTop: 18,
        marginBottom: 8,
        marginLeft: 2,
    },
    card: {
        backgroundColor: '#FFFFFF',
        borderRadius: 14,
        padding: 14,
        ...Platform.select({
            ios: {
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.05,
                shadowRadius: 6,
            },
            android: { elevation: 1 },
        }),
    },
    row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    circleIcon: {
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
    },
    cardTitle: { fontSize: 15, fontFamily: typography.semibold, color: Colors.textPrimary, flexShrink: 1 },
    metaText: { fontFamily: typography.regular, fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
    addressText: { fontFamily: typography.regular, fontSize: 13, color: '#4A4A4A', marginTop: 3, lineHeight: 18 },
    link: { fontSize: 13, fontFamily: typography.bold, color: Colors.primary },
    divider: { height: 1, backgroundColor: '#F0F0F0', marginVertical: 12 },
    footnote: { fontFamily: typography.regular, fontSize: 12, color: Colors.textSecondary, marginTop: 12, lineHeight: 17 },

    trustBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 3,
        backgroundColor: Colors.primaryTint,
        borderRadius: 8,
        paddingHorizontal: 6,
        paddingVertical: 2,
    },
    trustBadgeText: { fontSize: 10, fontFamily: typography.bold, color: Colors.primary },

    segment: { flexDirection: 'row', gap: 12 },
    segmentOption: {
        flex: 1,
        alignItems: 'center',
        gap: 4,
        paddingVertical: 16,
        backgroundColor: '#FFFFFF',
        borderRadius: 14,
        borderWidth: 1.5,
        borderColor: 'transparent',
    },
    segmentOptionActive: { borderColor: Colors.primary, backgroundColor: Colors.primaryTint },
    segmentTitle: { fontSize: 15, fontFamily: typography.bold, color: Colors.textPrimary, marginTop: 4 },
    segmentSub: { fontFamily: typography.regular, fontSize: 12, color: Colors.textSecondary },

    noAddress: { gap: 12 },
    emptyAddressText: { fontFamily: typography.regular, fontSize: 13, color: '#4A4A4A', lineHeight: 18 },
    outlineButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        borderWidth: 1.5,
        borderColor: Colors.primary,
        borderStyle: 'dashed',
        borderRadius: 14,
        paddingVertical: 12,
    },
    outlineButtonText: { color: Colors.primary, fontSize: 14, fontFamily: typography.bold },

    radio: {
        width: 22,
        height: 22,
        borderRadius: 11,
        borderWidth: 2,
        borderColor: '#D0D0D0',
        alignItems: 'center',
        justifyContent: 'center',
    },
    radioActive: { borderColor: Colors.primary },
    radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: Colors.primary },

    summaryItem: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
    summaryIcon: { fontSize: 18, width: 28, textAlign: 'center' },
    summaryName: { fontSize: 14, fontFamily: typography.semibold, color: Colors.textPrimary },
    summaryCount: { fontSize: 13, fontFamily: typography.bold, color: Colors.textPrimary },
    infoBanner: {
        flexDirection: 'row',
        gap: 8,
        marginTop: 12,
        padding: 10,
        borderRadius: 10,
        backgroundColor: Colors.primaryTint,
    },
    warnBanner: {
        flexDirection: 'row',
        gap: 8,
        marginTop: 12,
        padding: 10,
        borderRadius: 10,
        backgroundColor: Colors.warningTint,
    },
    warnBannerText: { fontFamily: typography.semibold, flex: 1, fontSize: 12, color: '#8A4B00', lineHeight: 17 },
    infoBannerText: { fontFamily: typography.regular, flex: 1, fontSize: 12, color: Colors.textPrimary, lineHeight: 17 },

    counter: { fontFamily: typography.regular, fontSize: 11, color: '#B5B5B5', textAlign: 'right', marginTop: 4 },
    noteInput: { fontFamily: typography.regular, minHeight: 60, fontSize: 14, color: Colors.textPrimary, textAlignVertical: 'top' },

    footer: {
        padding: 16,
        gap: 10,
        backgroundColor: '#FFFFFF',
        borderTopWidth: 1,
        borderTopColor: Colors.border,
    },
    footerSummary: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    footerLine: { fontSize: 13, color: Colors.textSecondary, fontFamily: typography.semibold },
    footerPacks: { fontSize: 13, color: Colors.textPrimary, fontFamily: typography.bold },
    placeOrderButton: { overflow: 'hidden',
        backgroundColor: Colors.primary,
        borderRadius: 14,
        paddingVertical: 15,
        alignItems: 'center',
        ...Platform.select({
            ios: { shadowColor: Colors.primary, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.25, shadowRadius: 10 },
            android: { elevation: 3 },
            default: { boxShadow: '0 6px 16px rgba(244,81,30,0.25)' },
        }),
    },
    placeOrderDisabled: { opacity: 0.45 },
    placeOrderText: { color: '#FFFFFF', fontSize: 15, fontFamily: typography.bold },
});