import { apiRequest } from '@/api/apiClient';
import { endPoints } from '@/api/endPoints';
import { Colors, typography } from '@/constants/theme';
import type { ApiEnvelope, OrderSummary } from '@/types/order';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, RefreshControl, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type StoreOrder = OrderSummary & { customer_name?: string | null; customer_phone?: string | null; fulfillment_type?: 'delivery' | 'pickup' };
type Customer = { key: string; name: string; phone: string; orders: StoreOrder[]; latest: string; spent: number; active: number };
type Filter = 'all' | 'active' | 'completed' | 'cancelled';
const ACTIVE = ['placed', 'accepted', 'out_for_delivery', 'ready_for_pickup'];
const money = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
const date = (v: string) => new Date(v).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export default function StoreCustomers() {
  const router = useRouter();
  const [orders, setOrders] = useState<StoreOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [shopReady, setShopReady] = useState<boolean | null>(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<'recent' | 'orders' | 'spend'>('recent');
  const [selected, setSelected] = useState<Customer | null>(null);

  const load = useCallback(async (refresh = false) => {
    refresh ? setRefreshing(true) : setLoading(true);
    try {
      const shopRes = await apiRequest<ApiEnvelope<{ verified?: boolean; verification_status?: string; is_active?: boolean } | null>>({ method: 'GET', endpoint: endPoints.storeShop.mine });
      const shop = shopRes?.data;
      const ready = !!shop && (shop.verified === true || shop.verification_status === 'approved') && shop.is_active !== false;
      setShopReady(ready);
      if (!ready) { setOrders([]); setError(''); return; }
      const allOrders: StoreOrder[] = [];
      const pageSize = 50;
      // Bounded pagination avoids silently omitting repeat customers on busy shops.
      for (let page = 0; page < 25; page += 1) {
        const res = await apiRequest<ApiEnvelope<{ items: StoreOrder[]; total: number }>>({ method: 'GET', endpoint: endPoints.storeOrder.list, params: { limit: pageSize, offset: page * pageSize } });
        const batch = res?.data?.items ?? [];
        allOrders.push(...batch);
        if (batch.length < pageSize || allOrders.length >= (res?.data?.total ?? Infinity)) break;
      }
      setOrders(allOrders); setError('');
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to load customers.'); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const customers = useMemo<Customer[]>(() => {
    const grouped = new Map<string, StoreOrder[]>();
    orders.forEach(o => {
      const phone = (o.customer_phone || '').trim();
      const key = phone || `name:${(o.customer_name || 'unknown').trim().toLowerCase()}`;
      grouped.set(key, [...(grouped.get(key) ?? []), o]);
    });
    return [...grouped.entries()].map(([key, list]) => {
      const sorted = [...list].sort((a,b) => new Date(b.order_date).getTime() - new Date(a.order_date).getTime());
      return { key, name: sorted.find(o => o.customer_name)?.customer_name || 'Customer', phone: sorted.find(o => o.customer_phone)?.customer_phone || '', orders: sorted, latest: sorted[0]?.order_date || '', spent: sorted.filter(o => o.status === 'delivered').reduce((s,o) => s + (o.amount ?? 0), 0), active: sorted.filter(o => ACTIVE.includes(o.status)).length };
    });
  }, [orders]);
  const visible = useMemo(() => customers.filter(c => {
    const matches = `${c.name} ${c.phone}`.toLowerCase().includes(query.toLowerCase());
    const status = filter === 'all' || (filter === 'active' && c.active > 0) || (filter === 'completed' && c.orders.some(o => o.status === 'delivered')) || (filter === 'cancelled' && c.orders.some(o => o.status === 'cancelled'));
    return matches && status;
  }).sort((a,b) => sort === 'orders' ? b.orders.length-a.orders.length : sort === 'spend' ? b.spent-a.spent : new Date(b.latest).getTime()-new Date(a.latest).getTime()), [customers, query, filter, sort]);

  if (loading) return <SafeAreaView style={s.safe}><View style={s.center}><ActivityIndicator size="large" color={Colors.primary}/><Text style={s.muted}>Loading your customers…</Text></View></SafeAreaView>;
  if (shopReady === false) return <SafeAreaView style={s.safe}><View style={s.center}><Ionicons name="shield-checkmark-outline" size={40} color={Colors.primary}/><Text style={s.emptyTitle}>Shop verification required</Text><Text style={s.muted}>Create your shop and get admin approval before viewing customer orders.</Text></View></SafeAreaView>;
  return <SafeAreaView style={s.safe} edges={['top']}>
    <FlatList data={visible} keyExtractor={x=>x.key} contentContainerStyle={s.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={()=>load(true)} tintColor={Colors.primary}/>} ListHeaderComponent={<>
      <Text style={s.eyebrow}>YOUR SHOP</Text><Text style={s.title}>Customers</Text><Text style={s.subtitle}>People who have placed an order with your shop.</Text>
      <View style={s.stats}><View style={s.stat}><Text style={s.statNum}>{customers.length}</Text><Text style={s.statLabel}>Customers</Text></View><View style={s.stat}><Text style={s.statNum}>{orders.length}</Text><Text style={s.statLabel}>Total orders</Text></View><View style={s.stat}><Text style={s.statNum}>{customers.filter(c=>c.active>0).length}</Text><Text style={s.statLabel}>With active orders</Text></View></View>
      <View style={s.search}><Ionicons name="search" size={19} color={Colors.textSecondary}/><TextInput value={query} onChangeText={setQuery} placeholder="Search name or mobile number" placeholderTextColor={Colors.textSecondary} style={s.searchInput}/>{query ? <TouchableOpacity onPress={()=>setQuery('')}><Ionicons name="close-circle" size={18} color={Colors.textSecondary}/></TouchableOpacity> : null}</View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filters}>{(['all','active','completed','cancelled'] as Filter[]).map(v=><TouchableOpacity key={v} onPress={()=>setFilter(v)} style={[s.chip,filter===v&&s.chipOn]}><Text style={[s.chipText,filter===v&&s.chipTextOn]}>{v==='all'?'All':v==='active'?'Active orders':v==='completed'?'Completed':'Cancelled'}</Text></TouchableOpacity>)}</ScrollView>
      <View style={s.sortRow}><Text style={s.section}>Customer list</Text><View style={s.sorts}>{(['recent','orders','spend'] as const).map(v=><TouchableOpacity key={v} onPress={()=>setSort(v)}><Text style={[s.sortText,sort===v&&s.sortOn]}>{v==='recent'?'Recent':v==='orders'?'Orders':'Spend'}</Text></TouchableOpacity>)}</View></View>
      {error ? <View style={s.error}><Text style={s.errorText}>{error}</Text><TouchableOpacity onPress={()=>load()}><Text style={s.retry}>Retry</Text></TouchableOpacity></View> : null}
    </>} ListEmptyComponent={<View style={s.empty}><Ionicons name="people-outline" size={36} color={Colors.textSecondary}/><Text style={s.emptyTitle}>{orders.length ? 'No customers match' : 'No customers yet'}</Text><Text style={s.muted}>{orders.length ? 'Try changing your search or filters.' : 'Customers will appear here after they place an order.'}</Text></View>} renderItem={({item})=><TouchableOpacity style={s.customerCard} activeOpacity={0.8} onPress={()=>setSelected(item)}>
      <View style={s.avatar}><Text style={s.avatarText}>{item.name.trim().charAt(0).toUpperCase()}</Text></View><View style={{flex:1}}><Text style={s.customerName}>{item.name}</Text><Text style={s.phone}>{item.phone || 'Mobile number not available'}</Text><Text style={s.last}>Last order · {date(item.latest)}</Text></View><View style={s.right}><Text style={s.orderCount}>{item.orders.length} orders</Text><Text style={s.spent}>{money(item.spent)}</Text><Ionicons name="chevron-forward" size={17} color={Colors.textSecondary}/></View>
    </TouchableOpacity>} />
    <Modal visible={!!selected} animationType="slide" transparent onRequestClose={()=>setSelected(null)}><View style={s.modalShade}><View style={s.modal}>
      <View style={s.modalHead}><View><Text style={s.modalTitle}>{selected?.name}</Text><Text style={s.phone}>{selected?.phone || 'Phone unavailable'}</Text></View><TouchableOpacity onPress={()=>setSelected(null)} style={s.close}><Ionicons name="close" size={22} color={Colors.textPrimary}/></TouchableOpacity></View>
      <View style={s.modalStats}><View><Text style={s.statNum}>{selected?.orders.length ?? 0}</Text><Text style={s.statLabel}>Orders</Text></View><View><Text style={s.statNum}>{money(selected?.spent ?? 0)}</Text><Text style={s.statLabel}>Delivered value</Text></View><View><Text style={s.statNum}>{selected?.active ?? 0}</Text><Text style={s.statLabel}>Active</Text></View></View>
      <Text style={s.section}>Order history</Text><ScrollView>{selected?.orders.map(o=><TouchableOpacity key={o.id} style={s.orderRow} onPress={()=>{setSelected(null);router.push({pathname:'/store/order/[id]',params:{id:String(o.id)}});}}><View style={{flex:1}}><Text style={s.orderId}>#{o.order_number || o.id}</Text><Text style={s.last}>{date(o.order_date)} · {o.item_count} items</Text></View><View style={{alignItems:'flex-end'}}><Text style={s.orderAmount}>{o.amount == null ? 'Awaiting review' : money(o.amount)}</Text><Text style={[s.status,{color:o.status==='delivered'?Colors.success:o.status==='cancelled'?Colors.error:Colors.primary}]}>{o.status.replaceAll('_',' ')}</Text></View><Ionicons name="chevron-forward" size={16} color={Colors.textSecondary}/></TouchableOpacity>)}</ScrollView>
      <TouchableOpacity style={s.done} onPress={()=>setSelected(null)}><Text style={s.doneText}>Close</Text></TouchableOpacity>
    </View></View></Modal>
  </SafeAreaView>;
}
const s=StyleSheet.create({safe:{flex:1,backgroundColor:Colors.background},content:{padding:18,paddingBottom:30},center:{flex:1,alignItems:'center',justifyContent:'center',gap:10},eyebrow:{fontFamily:typography.bold,fontSize:10,letterSpacing:1.4,color:Colors.primary},title:{fontFamily:typography.extraBold,fontSize:28,color:Colors.textPrimary,marginTop:4},subtitle:{fontFamily:typography.regular,fontSize:13,color:Colors.textSecondary,marginTop:3},stats:{flexDirection:'row',backgroundColor:'#fff',borderRadius:16,padding:15,marginTop:18,justifyContent:'space-between'},stat:{alignItems:'center',flex:1},statNum:{fontFamily:typography.extraBold,fontSize:20,color:Colors.textPrimary},statLabel:{fontFamily:typography.medium,fontSize:10,color:Colors.textSecondary,marginTop:3},search:{height:48,backgroundColor:'#fff',borderRadius:12,marginTop:16,paddingHorizontal:13,flexDirection:'row',alignItems:'center',gap:9,borderWidth:1,borderColor:Colors.border},searchInput:{flex:1,fontFamily:typography.regular,color:Colors.textPrimary,fontSize:13},filters:{gap:8,paddingVertical:14},chip:{paddingHorizontal:14,paddingVertical:8,borderRadius:20,backgroundColor:'#fff',borderWidth:1,borderColor:Colors.border},chipOn:{backgroundColor:Colors.primaryTint,borderColor:Colors.primary},chipText:{fontFamily:typography.semibold,fontSize:11,color:Colors.textSecondary},chipTextOn:{color:Colors.primary},sortRow:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:10},section:{fontFamily:typography.bold,fontSize:16,color:Colors.textPrimary},sorts:{flexDirection:'row',gap:10},sortText:{fontFamily:typography.semibold,fontSize:11,color:Colors.textSecondary},sortOn:{color:Colors.primary},customerCard:{backgroundColor:'#fff',borderRadius:15,padding:13,marginBottom:9,flexDirection:'row',alignItems:'center',gap:11},avatar:{height:43,width:43,borderRadius:22,backgroundColor:Colors.primaryTint,alignItems:'center',justifyContent:'center'},avatarText:{fontFamily:typography.bold,fontSize:18,color:Colors.primary},customerName:{fontFamily:typography.bold,fontSize:14,color:Colors.textPrimary},phone:{fontFamily:typography.medium,fontSize:11,color:Colors.textSecondary,marginTop:2},last:{fontFamily:typography.regular,fontSize:10,color:Colors.textSecondary,marginTop:5},right:{alignItems:'flex-end',gap:3},orderCount:{fontFamily:typography.bold,fontSize:11,color:Colors.primary},spent:{fontFamily:typography.bold,fontSize:12,color:Colors.textPrimary},empty:{alignItems:'center',padding:35,gap:8},emptyTitle:{fontFamily:typography.bold,fontSize:16,color:Colors.textPrimary},muted:{fontFamily:typography.regular,fontSize:12,color:Colors.textSecondary},error:{padding:12,backgroundColor:'#FEECEC',borderRadius:10,marginBottom:12},errorText:{fontFamily:typography.medium,color:Colors.error,fontSize:12},retry:{fontFamily:typography.bold,color:Colors.primary,marginTop:5},modalShade:{flex:1,backgroundColor:'#0008',justifyContent:'flex-end'},modal:{maxHeight:'85%',backgroundColor:'#fff',borderTopLeftRadius:24,borderTopRightRadius:24,padding:20},modalHead:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:16},modalTitle:{fontFamily:typography.extraBold,fontSize:21,color:Colors.textPrimary},close:{padding:7,backgroundColor:Colors.background,borderRadius:20},modalStats:{flexDirection:'row',justifyContent:'space-around',padding:14,backgroundColor:Colors.background,borderRadius:14,marginBottom:18},orderRow:{flexDirection:'row',alignItems:'center',gap:9,paddingVertical:13,borderBottomWidth:1,borderBottomColor:Colors.border},orderId:{fontFamily:typography.bold,fontSize:13,color:Colors.textPrimary},orderAmount:{fontFamily:typography.bold,fontSize:12,color:Colors.textPrimary},status:{fontFamily:typography.bold,fontSize:10,marginTop:3,textTransform:'capitalize'},done:{marginTop:14,backgroundColor:Colors.primary,borderRadius:12,padding:14,alignItems:'center'},doneText:{fontFamily:typography.bold,color:'#fff',fontSize:13}});
