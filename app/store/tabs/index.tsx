import { apiRequest } from '@/api/apiClient';
import { endPoints } from '@/api/endPoints';
import { Colors, typography } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import type { ApiEnvelope, OrderSummary } from '@/types/order';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator, Modal, Pressable, RefreshControl, ScrollView,
  StyleSheet, Text, TouchableOpacity, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type StoreOrder = OrderSummary & {
  customer_name?: string | null;
  customer_phone?: string | null;
  fulfillment_type?: 'delivery' | 'pickup';
  payment_method?: string;
};
type Period = 'today' | '7d' | '30d' | 'custom';
const DAY = 86400000;
const dateKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
const money = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
const shortDate = (d: Date) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
const statusLabel: Record<string,string> = {
  placed: 'New', accepted: 'Accepted', out_for_delivery: 'On delivery',
  ready_for_pickup: 'Ready for pickup', delivered: 'Completed', cancelled: 'Cancelled',
};

export default function StoreDashboard() {
  const router = useRouter();
  const { user } = useAuth();
  const [orders, setOrders] = useState<StoreOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [period, setPeriod] = useState<Period>('7d');
  const [selectedDay, setSelectedDay] = useState(dateKey(new Date()));
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [month, setMonth] = useState(new Date());

  const load = useCallback(async (pull = false) => {
    if (pull) setRefreshing(true);
    try {
      const shopRes = await apiRequest<ApiEnvelope<{ verified?: boolean; verification_status?: string; is_active?: boolean } | null>>({ method: 'GET', endpoint: endPoints.storeShop.mine });
      const shop = shopRes?.data;
      if (!shop || (shop.verified !== true && shop.verification_status !== 'approved') || shop.is_active === false) { setOrders([]); setError('Create and verify your shop to start receiving orders.'); return; }
      const res = await apiRequest<ApiEnvelope<{items: StoreOrder[]; total: number}>>({
        method: 'GET', endpoint: endPoints.storeOrder.list, params: { limit: 50 },
      });
      setOrders(res?.data?.items ?? []);
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load dashboard data.');
    } finally {
      setLoading(false); setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const now = new Date();
  const filtered = useMemo(() => {
    return orders.filter(o => {
      const t = new Date(o.order_date).getTime();
      if (!Number.isFinite(t)) return false;
      if (period === 'custom') return dateKey(new Date(t)) === selectedDay;
      const today = startOfDay(now);
      if (period === 'today') return t >= today && t < today + DAY;
      const days = period === '7d' ? 7 : 30;
      return t >= today - (days - 1) * DAY && t < today + DAY;
    });
  }, [orders, period, selectedDay]);

  const stats = useMemo(() => {
    const delivered = filtered.filter(o => o.status === 'delivered');
    const active = filtered.filter(o => ['placed','accepted','out_for_delivery','ready_for_pickup'].includes(o.status));
    const fresh = filtered.filter(o => o.status === 'placed');
    const cancelled = filtered.filter(o => o.status === 'cancelled');
    const revenue = delivered.reduce((s,o) => s + (o.amount ?? 0), 0);
    const customers = new Set(filtered.map(o => o.customer_phone || o.customer_name || `order-${o.id}`)).size;
    const avg = delivered.length ? revenue / delivered.length : 0;
    return { total: filtered.length, delivered: delivered.length, active: active.length, fresh: fresh.length, cancelled: cancelled.length, revenue, customers, avg };
  }, [filtered]);

  const chart = useMemo(() => {
    const count = period === 'today' ? 8 : period === '30d' ? 7 : period === 'custom' ? 1 : 7;
    const buckets = Array.from({length: count}, (_,i) => {
      const d = new Date(now);
      if (period === 'today') d.setHours(0,0,0,0), d.setHours(i*3);
      else if (period === 'custom') { const [y,m,day] = selectedDay.split('-').map(Number); d.setFullYear(y,m-1,day); d.setHours(0,0,0,0); }
      else d.setDate(d.getDate() - (count - 1 - i) * (period === '30d' ? 4 : 1)), d.setHours(0,0,0,0);
      const start = d.getTime();
      const end = period === 'today' ? start + 3*3600000 : period === '30d' ? start + 4*DAY : start + DAY;
      const n = orders.filter(o => { const t = new Date(o.order_date).getTime(); return t >= start && t < end; }).length;
      return { label: period === 'today' ? `${i*3}:00` : shortDate(d), value: n };
    });
    return buckets;
  }, [orders, period, selectedDay]);
  const maxBar = Math.max(1, ...chart.map(x => x.value));

  const recent = useMemo(() => [...filtered].sort((a,b) => new Date(b.order_date).getTime()-new Date(a.order_date).getTime()).slice(0,4), [filtered]);
  const topCustomers = useMemo(() => {
    const map = new Map<string,{name:string;count:number;phone:string}>();
    filtered.forEach(o => {
      const key = o.customer_phone || o.customer_name || `order-${o.id}`;
      const prev = map.get(key);
      map.set(key, { name: o.customer_name || 'Customer', phone: o.customer_phone || '', count: (prev?.count ?? 0)+1 });
    });
    return [...map.values()].filter(c=>c.count>1).sort((a,b)=>b.count-a.count).slice(0,3);
  }, [filtered]);

  const dateTitle = period === 'today' ? 'Today' : period === '7d' ? 'Last 7 days' : period === '30d' ? 'Last 30 days' : new Date(`${selectedDay}T00:00:00`).toLocaleDateString('en-IN',{day:'numeric',month:'long',year:'numeric'});
  const firstDay = new Date(month.getFullYear(), month.getMonth(), 1).getDay();
  const daysInMonth = new Date(month.getFullYear(), month.getMonth()+1, 0).getDate();
  const calendarCells = [...Array(firstDay).fill(0), ...Array.from({length:daysInMonth},(_,i)=>i+1)];

  if (loading) return <SafeAreaView style={s.safe}><View style={s.loading}><ActivityIndicator size="large" color={Colors.primary}/><Text style={s.muted}>Preparing your shop overview…</Text></View></SafeAreaView>;

  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      <ScrollView showsVerticalScrollIndicator={false} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={()=>load(true)} tintColor={Colors.primary}/>}>
        <View style={s.header}>
          <View style={{flex:1}}>
            <Text style={s.eyebrow}>YOUR STORE OVERVIEW</Text>
            <Text style={s.title}>Good {new Date().getHours()<12?'morning':new Date().getHours()<17?'afternoon':'evening'},</Text>
            <Text style={s.owner}>{user?.first_name || 'Store owner'} 👋</Text>
            <Text style={s.sub}>Here’s how your shop is doing.</Text>
          </View>
          <View style={s.headerIcon}><Ionicons name="storefront-outline" size={27} color={Colors.primary}/></View>
        </View>

        <View style={s.periodWrap}>
          <View style={s.periodHead}><Text style={s.sectionTitle}>Performance</Text><TouchableOpacity style={s.dateButton} onPress={()=>{setPeriod('custom');setCalendarOpen(true);}}><Ionicons name="calendar-outline" size={15} color={Colors.primary}/><Text style={s.dateButtonText}>{period==='custom'?'Change date':'Pick a day'}</Text></TouchableOpacity></View>
          <View style={s.periods}>
            {(['today','7d','30d'] as Period[]).map(p=><TouchableOpacity key={p} onPress={()=>setPeriod(p)} style={[s.periodChip,period===p&&s.periodChipOn]}><Text style={[s.periodText,period===p&&s.periodTextOn]}>{p==='today'?'Today':p==='7d'?'7 days':'30 days'}</Text></TouchableOpacity>)}
          </View>
          <Text style={s.rangeText}>{dateTitle} · {stats.total} orders received</Text>
        </View>

        {error ? <View style={s.errorBox}><Ionicons name="cloud-offline-outline" size={18} color={Colors.error}/><Text style={s.errorText}>{error}</Text><TouchableOpacity onPress={()=>load()}><Text style={s.retry}>Retry</Text></TouchableOpacity></View> : null}

        <View style={s.heroCard}>
          <View style={s.heroTop}><View><Text style={s.heroLabel}>Completed sales</Text><Text style={s.heroValue}>{money(stats.revenue)}</Text></View><View style={s.heroIcon}><Ionicons name="wallet-outline" size={23} color="#fff"/></View></View>
          <View style={s.heroDivider}/>
          <View style={s.heroBottom}><View><Text style={s.heroFootLabel}>Delivered orders</Text><Text style={s.heroFootValue}>{stats.delivered}</Text></View><View><Text style={s.heroFootLabel}>Average order value</Text><Text style={s.heroFootValue}>{money(stats.avg)}</Text></View><View><Text style={s.heroFootLabel}>Customers</Text><Text style={s.heroFootValue}>{stats.customers}</Text></View></View>
          <Text style={s.heroNote}>Sales are calculated from delivered orders with an available bill amount.</Text>
        </View>

        <View style={s.sectionHead}><Text style={s.sectionTitle}>Order health</Text><TouchableOpacity onPress={()=>router.push('/store/tabs/orders')}><Text style={s.seeAll}>View orders <Ionicons name="arrow-forward" size={12}/></Text></TouchableOpacity></View>
        <View style={s.metricGrid}>
          <Metric icon="notifications-outline" label="Needs attention" value={stats.fresh} tint="#FFF0E8" color={Colors.primary} hint="New orders" onPress={()=>router.push('/store/tabs/orders')}/>
          <Metric icon="sync-outline" label="In progress" value={stats.active-stats.fresh} tint="#EAF2FF" color="#3768B1" hint="Accepted / moving" onPress={()=>router.push('/store/tabs/orders')}/>
          <Metric icon="checkmark-done-outline" label="Completed" value={stats.delivered} tint="#E8F5E9" color="#2E7D32" hint="Delivered / collected" onPress={()=>router.push('/store/tabs/orders')}/>
          <Metric icon="close-circle-outline" label="Cancelled" value={stats.cancelled} tint="#FDECEC" color="#C62828" hint="Cancelled orders" onPress={()=>router.push('/store/tabs/orders')}/>
        </View>

        <View style={s.sectionHead}><Text style={s.sectionTitle}>Order activity</Text><Text style={s.mutedSmall}>{period==='today'?'3-hour blocks':period==='30d'?'4-day blocks':period==='custom'?'Selected day':'Daily orders'}</Text></View>
        <View style={s.chartCard}>
          <View style={s.chartSummary}><Text style={s.chartBig}>{stats.total}</Text><Text style={s.chartCaption}>orders in this period</Text></View>
          <View style={s.chart} accessibilityLabel="Order activity bar chart">
            {chart.map((b,i)=><View key={`${b.label}-${i}`} style={s.barCol}><View style={s.barTrack}><View style={[s.bar,{height:`${Math.max(b.value ? 10 : 2,(b.value/maxBar)*100)}%`,backgroundColor:b.value?Colors.primary:'#E8EDF3'}]}/></View><Text style={s.barValue}>{b.value || ''}</Text><Text style={s.barLabel}>{b.label}</Text></View>)}
          </View>
          <View style={s.chartLegend}><View style={s.legendDot}/><Text style={s.mutedSmall}>Orders received</Text></View>
        </View>

        <View style={s.sectionHead}><Text style={s.sectionTitle}>Fulfilment snapshot</Text></View>
        <View style={s.fulfilCard}>
          <View style={s.fulfilRow}><View style={[s.fulfilIcon,{backgroundColor:'#FFF0E8'}]}><Ionicons name="bicycle-outline" size={19} color={Colors.primary}/></View><View style={{flex:1}}><Text style={s.fulfilTitle}>Home delivery</Text><Text style={s.fulfilHint}>Orders marked for delivery</Text></View><Text style={s.fulfilCount}>{filtered.filter(o=>o.fulfillment_type==='delivery').length}</Text></View>
          <View style={s.thinDivider}/>
          <View style={s.fulfilRow}><View style={[s.fulfilIcon,{backgroundColor:'#E8F5E9'}]}><Ionicons name="walk-outline" size={19} color={Colors.secondary}/></View><View style={{flex:1}}><Text style={s.fulfilTitle}>Self pickup</Text><Text style={s.fulfilHint}>Customers collecting at shop</Text></View><Text style={s.fulfilCount}>{filtered.filter(o=>o.fulfillment_type==='pickup').length}</Text></View>
          <View style={s.thinDivider}/>
          <View style={s.fulfilRow}><View style={[s.fulfilIcon,{backgroundColor:'#EAF2FF'}]}><Ionicons name="card-outline" size={19} color="#3768B1"/></View><View style={{flex:1}}><Text style={s.fulfilTitle}>Online payments</Text><Text style={s.fulfilHint}>Payment method selected as online</Text></View><Text style={s.fulfilCount}>{filtered.filter(o=>o.payment_method==='online').length}</Text></View>
        </View>

        <View style={s.sectionHead}><Text style={s.sectionTitle}>Recent orders</Text><TouchableOpacity onPress={()=>router.push('/store/tabs/orders')}><Text style={s.seeAll}>See all <Ionicons name="arrow-forward" size={12}/></Text></TouchableOpacity></View>
        <View style={s.recentCard}>
          {recent.length ? recent.map((o,i)=><TouchableOpacity key={o.id} style={[s.recentRow,i>0&&s.thinTop]} onPress={()=>router.push(`/store/order/${o.id}`)}>
            <View style={s.orderIcon}><Ionicons name="receipt-outline" size={18} color={Colors.primary}/></View>
            <View style={{flex:1}}><Text style={s.orderName}>{o.customer_name || o.order_number}</Text><Text style={s.orderMeta}>{o.order_number} · {new Date(o.order_date).toLocaleDateString('en-IN',{day:'numeric',month:'short'})}</Text></View>
            <View style={{alignItems:'flex-end'}}><Text style={s.orderAmount}>{o.amount!=null?money(o.amount):'Pending'}</Text><Text style={[s.orderStatus,{color:o.status==='delivered'?Colors.secondary:o.status==='cancelled'?Colors.error:Colors.primary}]}>{statusLabel[o.status]||o.status}</Text></View>
            <Ionicons name="chevron-forward" size={16} color={Colors.textSecondary}/>
          </TouchableOpacity>) : <Empty text="No orders in this period. Try a wider date range or check back after your next order."/>}
        </View>

        <View style={s.sectionHead}><Text style={s.sectionTitle}>Returning customers</Text><TouchableOpacity onPress={()=>router.push('/store/tabs/customers')}><Text style={s.seeAll}>Customers <Ionicons name="arrow-forward" size={12}/></Text></TouchableOpacity></View>
        <View style={s.recentCard}>
          {topCustomers.length ? topCustomers.map((c,i)=><View key={`${c.name}-${i}`} style={[s.recentRow,i>0&&s.thinTop]}><View style={s.customerAvatar}><Ionicons name="person-outline" size={17} color={Colors.secondary}/></View><View style={{flex:1}}><Text style={s.orderName}>{c.name}</Text><Text style={s.orderMeta}>{c.phone || 'Phone not available'}</Text></View><Text style={s.customerOrders}>{c.count} {c.count===1?'order':'orders'}</Text></View>) : <Empty text="Customer insights will appear once orders are received."/>}
        </View>

        <View style={s.tipCard}><View style={s.tipIcon}><Ionicons name="bulb-outline" size={20} color="#A45A00"/></View><View style={{flex:1}}><Text style={s.tipTitle}>A quick shop tip</Text><Text style={s.tipText}>{stats.fresh>0?`You have ${stats.fresh} new order${stats.fresh===1?'':'s'} waiting. Reviewing them quickly helps customers know their order is being handled.`:'Keep your order list up to date. Accept orders after checking availability, then mark them ready or delivered so customers receive timely updates.'}</Text></View></View>
        <Text style={s.footer}>Dashboard figures are based on the orders returned by your store account.</Text>
      </ScrollView>

      <Modal visible={calendarOpen} transparent animationType="fade" onRequestClose={()=>setCalendarOpen(false)}>
        <Pressable style={s.modalBackdrop} onPress={()=>setCalendarOpen(false)}>
          <Pressable style={s.calendar} onPress={()=>{}}>
            <View style={s.calHead}><TouchableOpacity onPress={()=>setMonth(new Date(month.getFullYear(),month.getMonth()-1,1))}><Ionicons name="chevron-back" size={22} color={Colors.textPrimary}/></TouchableOpacity><Text style={s.calTitle}>{month.toLocaleDateString('en-IN',{month:'long',year:'numeric'})}</Text><TouchableOpacity onPress={()=>setMonth(new Date(month.getFullYear(),month.getMonth()+1,1))}><Ionicons name="chevron-forward" size={22} color={Colors.textPrimary}/></TouchableOpacity></View>
            <View style={s.calGrid}>{['S','M','T','W','T','F','S'].map((d,i)=><Text key={`${d}${i}`} style={s.weekDay}>{d}</Text>)}
              {calendarCells.map((day,i)=>day===0?<View key={`blank-${i}`} style={s.dayCell}/>:<TouchableOpacity key={day} style={[s.dayCell,selectedDay===dateKey(new Date(month.getFullYear(),month.getMonth(),day))&&s.daySelected]} onPress={()=>{setSelectedDay(dateKey(new Date(month.getFullYear(),month.getMonth(),day)));setPeriod('custom');setCalendarOpen(false);}}><Text style={[s.dayText,selectedDay===dateKey(new Date(month.getFullYear(),month.getMonth(),day))&&s.dayTextSelected]}>{day}</Text></TouchableOpacity>)}
            </View>
            <TouchableOpacity style={s.todayBtn} onPress={()=>{setSelectedDay(dateKey(new Date()));setPeriod('custom');setCalendarOpen(false);}}><Text style={s.todayText}>Select today</Text></TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

function Metric({icon,label,value,tint,color,hint,onPress}:{icon:keyof typeof Ionicons.glyphMap;label:string;value:number;tint:string;color:string;hint:string;onPress:()=>void}) {
  return <TouchableOpacity style={s.metric} onPress={onPress} activeOpacity={0.85}><View style={[s.metricIcon,{backgroundColor:tint}]}><Ionicons name={icon} size={19} color={color}/></View><Text style={s.metricValue}>{value}</Text><Text style={s.metricLabel}>{label}</Text><Text style={s.metricHint}>{hint}</Text></TouchableOpacity>;
}
function Empty({text}:{text:string}) { return <View style={s.empty}><Ionicons name="file-tray-outline" size={23} color={Colors.textSecondary}/><Text style={s.emptyText}>{text}</Text></View>; }

const s = StyleSheet.create({
  safe:{flex:1,backgroundColor:Colors.background}, loading:{flex:1,alignItems:'center',justifyContent:'center',gap:12}, muted:{fontFamily:typography.medium,color:Colors.textSecondary,fontSize:12}, mutedSmall:{fontFamily:typography.medium,color:Colors.textSecondary,fontSize:11},
  header:{paddingHorizontal:18,paddingTop:12,paddingBottom:17,flexDirection:'row',alignItems:'center'},eyebrow:{fontFamily:typography.bold,fontSize:10,letterSpacing:1.3,color:Colors.primary,marginBottom:6},title:{fontFamily:typography.bold,fontSize:22,color:Colors.textPrimary},owner:{fontFamily:typography.extraBold,fontSize:25,color:Colors.textPrimary,marginTop:-2},sub:{fontFamily:typography.medium,fontSize:12,color:Colors.textSecondary,marginTop:3},headerIcon:{height:54,width:54,borderRadius:18,backgroundColor:Colors.primaryTint,alignItems:'center',justifyContent:'center'},
  periodWrap:{marginHorizontal:16,marginBottom:14,padding:14,backgroundColor:Colors.surface,borderRadius:17,borderWidth:1,borderColor:Colors.border},periodHead:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},sectionTitle:{fontFamily:typography.bold,fontSize:16,color:Colors.textPrimary},dateButton:{flexDirection:'row',alignItems:'center',gap:5,paddingHorizontal:9,paddingVertical:7,backgroundColor:Colors.primaryTint,borderRadius:9},dateButtonText:{fontFamily:typography.bold,fontSize:11,color:Colors.primary},periods:{flexDirection:'row',gap:8,marginTop:12},periodChip:{paddingHorizontal:15,paddingVertical:8,borderRadius:10,backgroundColor:Colors.background},periodChipOn:{backgroundColor:Colors.primary},periodText:{fontFamily:typography.bold,fontSize:12,color:Colors.textSecondary},periodTextOn:{color:'#fff'},rangeText:{fontFamily:typography.medium,fontSize:11,color:Colors.textSecondary,marginTop:9},
  errorBox:{marginHorizontal:16,marginBottom:12,padding:12,backgroundColor:'#FDECEC',borderRadius:12,flexDirection:'row',alignItems:'center',gap:8},errorText:{flex:1,fontFamily:typography.medium,fontSize:11,color:Colors.error},retry:{fontFamily:typography.bold,color:Colors.primary,fontSize:12},
  heroCard:{marginHorizontal:16,marginBottom:20,padding:17,borderRadius:20,backgroundColor:Colors.primary,overflow:'hidden'},heroTop:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},heroLabel:{fontFamily:typography.semibold,fontSize:12,color:'#FFE8DF'},heroValue:{fontFamily:typography.extraBold,fontSize:32,color:'#fff',marginTop:3},heroIcon:{height:43,width:43,borderRadius:14,backgroundColor:'rgba(255,255,255,0.18)',alignItems:'center',justifyContent:'center'},heroDivider:{height:1,backgroundColor:'rgba(255,255,255,0.25)',marginVertical:14},heroBottom:{flexDirection:'row',justifyContent:'space-between'},heroFootLabel:{fontFamily:typography.medium,fontSize:10,color:'#FFE8DF'},heroFootValue:{fontFamily:typography.bold,fontSize:17,color:'#fff',marginTop:3},heroNote:{fontFamily:typography.regular,fontSize:9,color:'#FFE8DF',marginTop:13},
  sectionHead:{marginHorizontal:17,marginBottom:10,marginTop:3,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},seeAll:{fontFamily:typography.bold,fontSize:11,color:Colors.primary},
  metricGrid:{marginHorizontal:16,flexDirection:'row',flexWrap:'wrap',gap:10,marginBottom:20},metric:{width:'48%',flexGrow:1,backgroundColor:Colors.surface,borderRadius:15,borderWidth:1,borderColor:Colors.border,padding:13,minHeight:137},metricIcon:{height:34,width:34,borderRadius:11,alignItems:'center',justifyContent:'center',marginBottom:8},metricValue:{fontFamily:typography.extraBold,fontSize:24,color:Colors.textPrimary},metricLabel:{fontFamily:typography.bold,fontSize:12,color:Colors.textPrimary,marginTop:1},metricHint:{fontFamily:typography.medium,fontSize:10,color:Colors.textSecondary,marginTop:3},
  chartCard:{marginHorizontal:16,marginBottom:20,padding:15,backgroundColor:Colors.surface,borderRadius:17,borderWidth:1,borderColor:Colors.border},chartSummary:{flexDirection:'row',alignItems:'baseline',gap:7},chartBig:{fontFamily:typography.extraBold,fontSize:25,color:Colors.textPrimary},chartCaption:{fontFamily:typography.medium,fontSize:11,color:Colors.textSecondary},chart:{height:140,flexDirection:'row',alignItems:'flex-end',justifyContent:'space-around',marginTop:8},barCol:{flex:1,alignItems:'center',height:'100%',justifyContent:'flex-end'},barTrack:{height:95,width:18,justifyContent:'flex-end',borderRadius:7,backgroundColor:'#F2F4F7',overflow:'hidden'},bar:{width:'100%',borderRadius:7},barValue:{fontFamily:typography.bold,fontSize:10,color:Colors.textPrimary,marginTop:5,height:13},barLabel:{fontFamily:typography.medium,fontSize:9,color:Colors.textSecondary,marginTop:2},chartLegend:{flexDirection:'row',alignItems:'center',gap:6,marginTop:12},legendDot:{height:7,width:7,borderRadius:4,backgroundColor:Colors.primary},
  fulfilCard:{marginHorizontal:16,marginBottom:20,paddingHorizontal:14,backgroundColor:Colors.surface,borderRadius:16,borderWidth:1,borderColor:Colors.border},fulfilRow:{flexDirection:'row',alignItems:'center',paddingVertical:13,gap:10},fulfilIcon:{height:36,width:36,borderRadius:11,alignItems:'center',justifyContent:'center'},fulfilTitle:{fontFamily:typography.bold,fontSize:12,color:Colors.textPrimary},fulfilHint:{fontFamily:typography.medium,fontSize:10,color:Colors.textSecondary,marginTop:2},fulfilCount:{fontFamily:typography.extraBold,fontSize:19,color:Colors.textPrimary},thinDivider:{height:1,backgroundColor:Colors.border},recentCard:{marginHorizontal:16,marginBottom:20,paddingHorizontal:13,backgroundColor:Colors.surface,borderRadius:16,borderWidth:1,borderColor:Colors.border},recentRow:{flexDirection:'row',alignItems:'center',paddingVertical:12,gap:9},thinTop:{borderTopWidth:1,borderTopColor:Colors.border},orderIcon:{height:35,width:35,borderRadius:11,backgroundColor:Colors.primaryTint,alignItems:'center',justifyContent:'center'},orderName:{fontFamily:typography.bold,fontSize:12,color:Colors.textPrimary},orderMeta:{fontFamily:typography.medium,fontSize:10,color:Colors.textSecondary,marginTop:3},orderAmount:{fontFamily:typography.bold,fontSize:12,color:Colors.textPrimary},orderStatus:{fontFamily:typography.bold,fontSize:10,marginTop:3},customerAvatar:{height:34,width:34,borderRadius:17,backgroundColor:Colors.secondaryTint,alignItems:'center',justifyContent:'center'},customerOrders:{fontFamily:typography.bold,fontSize:11,color:Colors.secondary},empty:{alignItems:'center',padding:20,gap:8},emptyText:{fontFamily:typography.medium,fontSize:11,color:Colors.textSecondary,textAlign:'center',lineHeight:17},
  tipCard:{marginHorizontal:16,marginBottom:14,padding:14,flexDirection:'row',gap:10,backgroundColor:'#FFF7E8',borderRadius:15,borderWidth:1,borderColor:'#F5E4C5'},tipIcon:{height:34,width:34,borderRadius:11,backgroundColor:'#FFE9BF',alignItems:'center',justifyContent:'center'},tipTitle:{fontFamily:typography.bold,fontSize:12,color:'#8A4B00'},tipText:{fontFamily:typography.medium,fontSize:11,color:'#805B2D',lineHeight:17,marginTop:3},footer:{fontFamily:typography.regular,fontSize:9,color:Colors.textSecondary,textAlign:'center',marginHorizontal:25,marginBottom:20},
  modalBackdrop:{flex:1,backgroundColor:'rgba(15,23,42,0.45)',justifyContent:'center',alignItems:'center',padding:24},calendar:{width:'100%',maxWidth:350,padding:18,backgroundColor:Colors.surface,borderRadius:20},calHead:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:18},calTitle:{fontFamily:typography.bold,fontSize:16,color:Colors.textPrimary},calGrid:{flexDirection:'row',flexWrap:'wrap'},weekDay:{width:'14.285%',textAlign:'center',fontFamily:typography.bold,fontSize:11,color:Colors.textSecondary,paddingBottom:10},dayCell:{width:'14.285%',height:40,alignItems:'center',justifyContent:'center',borderRadius:20},daySelected:{backgroundColor:Colors.primary},dayText:{fontFamily:typography.semibold,fontSize:13,color:Colors.textPrimary},dayTextSelected:{color:'#fff'},todayBtn:{alignSelf:'center',paddingHorizontal:18,paddingVertical:10,backgroundColor:Colors.primaryTint,borderRadius:10,marginTop:13},todayText:{fontFamily:typography.bold,fontSize:12,color:Colors.primary},
});
