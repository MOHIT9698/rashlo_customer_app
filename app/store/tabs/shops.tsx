import { apiRequest } from '@/api/apiClient';
import { endPoints } from '@/api/endPoints';
import AppMap, { Marker } from '@/components/maps/AppMap';
import { Colors, typography } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Image, KeyboardAvoidingView, Linking, Platform, RefreshControl, ScrollView, StyleSheet, Switch, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type Shop = { id?: number; name: string; full_address: string; latitude: number; longitude: number; phone_number: string; delivery_radius_km: number; open_now: boolean; categories_served: string[]; is_active: boolean; verified?: boolean; verification_status?: 'pending'|'approved'|'rejected'|'not_submitted'; rejection_reason?: string|null; images?: string[]; owner_profile_image?: string|null; updated_at?: string };
type Envelope<T> = { status: boolean; msg?: string; data: T };
const CATEGORIES = ['atta','oil','spices','rice','dal','sugar','salt','fruits-vegetables','milk-dairy','snacks','beverages','household','personal-care','bread','dry-fruits'];
const DEFAULT: Shop = { name:'', full_address:'', latitude:29.6857, longitude:76.9905, phone_number:'', delivery_radius_km:5, open_now:true, categories_served:[], is_active:true, images:[], owner_profile_image:'' };
const statusText = (shop?: Shop|null) => shop?.verified || shop?.verification_status==='approved' ? 'Verified' : shop?.verification_status==='pending' ? 'Under review' : shop?.verification_status==='rejected' ? 'Changes requested' : 'Not submitted';

export default function StoreShops() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const [shop,setShop]=useState<Shop|null>(null);
  const [draft,setDraft]=useState<Shop>(DEFAULT);
  const [loading,setLoading]=useState(true);
  const [refreshing,setRefreshing]=useState(false);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState('');
  const [editing,setEditing]=useState(false);
  const [ownerImage,setOwnerImage]=useState('');
  const [shopImages,setShopImages]=useState('');
  const [mapRegion,setMapRegion]=useState({latitude:DEFAULT.latitude,longitude:DEFAULT.longitude,latitudeDelta:0.025,longitudeDelta:0.025});
  const [loggingOut,setLoggingOut]=useState(false);

  const load=useCallback(async(pull=false)=>{
    pull?setRefreshing(true):setLoading(true);
    try {
      const res=await apiRequest<Envelope<Shop|null>>({method:'GET',endpoint:endPoints.storeShop.mine});
      const value=res?.data??null;
      setShop(value);
      if(value){setDraft({...DEFAULT,...value,categories_served:value.categories_served??[],images:value.images??[]});setOwnerImage(value.owner_profile_image??'');setShopImages((value.images??[]).join('\n'));setMapRegion(r=>({...r,latitude:value.latitude,longitude:value.longitude}));}
      else {setDraft({...DEFAULT,phone_number:user?.mobile_number??''});}
      setError('');
    }catch(e){
      // A 404 can mean the owner has not created a shop yet; other failures remain visible.
      const status=(e as {status?:number}).status;
      if(status===404){setShop(null);setDraft({...DEFAULT,phone_number:user?.mobile_number??''});setError('');}
      else setError(e instanceof Error?e.message:'Unable to load shop details.');
    }finally{setLoading(false);setRefreshing(false);}
  },[user?.mobile_number]);
  useFocusEffect(useCallback(()=>{load();},[load]));
  const update=(key:keyof Shop,value:unknown)=>setDraft(prev=>({...prev,[key]:value}));
  const toggleCategory=(category:string)=>update('categories_served',draft.categories_served.includes(category)?draft.categories_served.filter(x=>x!==category):[...draft.categories_served,category]);
  const pinLocation=(event:any)=>{
    const coordinate=event?.nativeEvent?.coordinate;
    if(!coordinate)return;
    update('latitude',Number(coordinate.latitude.toFixed(6)));update('longitude',Number(coordinate.longitude.toFixed(6)));
    setMapRegion(r=>({...r,latitude:coordinate.latitude,longitude:coordinate.longitude}));
  };
  const valid=useMemo(()=>draft.name.trim().length>=2&&draft.full_address.trim().length>=8&&/^\d{10}$/.test(draft.phone_number)&&draft.categories_served.length>0&&Number.isFinite(draft.latitude)&&Number.isFinite(draft.longitude)&&draft.delivery_radius_km>0,[draft]);
  const submit=async()=>{
    if(!valid){Alert.alert('Complete shop details','Enter the shop name, full address, valid 10-digit phone, delivery radius, location and at least one category.');return;}
    const images=shopImages.split('\n').map(x=>x.trim()).filter(Boolean);
    if(images.some(x=>!/^https?:\/\//i.test(x))){Alert.alert('Invalid shop image','Please enter valid image URLs, one per line. Image upload selection will be enabled once the image-picker package is added to this project.');return;}
    setSaving(true);
    try{
      const payload={name:draft.name.trim(),full_address:draft.full_address.trim(),latitude:draft.latitude,longitude:draft.longitude,phone_number:draft.phone_number.trim(),delivery_radius_km:Number(draft.delivery_radius_km),open_now:draft.open_now,categories_served:draft.categories_served,is_active:draft.is_active,images,owner_profile_image:ownerImage.trim()||null};
      const res=await apiRequest<Envelope<Shop>>({method:'POST',endpoint:endPoints.storeShop.verificationRequest,data:payload});
      const next=res.data??({...draft,...payload,verification_status:'pending' as const});
      setShop(next);setDraft({...DEFAULT,...next});setEditing(false);Alert.alert('Request submitted',res.msg||'Your shop details have been sent to the admin for verification. You can continue managing your details after review.');
    }catch(e){Alert.alert('Could not submit request',e instanceof Error?e.message:'Please try again.');}
    finally{setSaving(false);}
  };
  const toggleOpen=async(value:boolean)=>{
    if(!shop)return;
    setShop(prev=>prev?{...prev,open_now:value}:prev);
    try{await apiRequest({method:'PATCH',endpoint:endPoints.storeShop.availability,data:{open_now:value}});}
    catch(e){setShop(prev=>prev?{...prev,open_now:!value}:prev);Alert.alert('Availability not updated',e instanceof Error?e.message:'Please try again.');}
  };
  const beginEdit=()=>{setDraft({...DEFAULT,...shop});setShopImages((shop?.images??[]).join('\n'));setOwnerImage(shop?.owner_profile_image??'');setEditing(true);};
  const doLogout=()=>Alert.alert('Log out?','You will need to sign in again to manage your shop.',[{text:'Cancel',style:'cancel'},{text:'Log out',style:'destructive',onPress:async()=>{setLoggingOut(true);try{await logout();router.replace('/auth/login');}finally{setLoggingOut(false);}}}]);
  if(loading)return <SafeAreaView style={s.safe}><View style={s.center}><ActivityIndicator size="large" color={Colors.primary}/><Text style={s.muted}>Loading shop details…</Text></View></SafeAreaView>;
  return <SafeAreaView style={s.safe} edges={['top']}><KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS==='ios'?'padding':undefined}>
    <ScrollView contentContainerStyle={s.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={()=>load(true)} tintColor={Colors.primary}/>} keyboardShouldPersistTaps="handled">
      <View style={s.top}><View style={{flex:1}}><Text style={s.eyebrow}>STORE MANAGEMENT</Text><Text style={s.title}>My shop</Text><Text style={s.subtitle}>Manage your shop profile and verification.</Text></View><TouchableOpacity style={s.logout} onPress={doLogout} disabled={loggingOut}><Ionicons name="log-out-outline" size={19} color={Colors.error}/></TouchableOpacity></View>
      {error?<View style={s.error}><Text style={s.errorText}>{error}</Text><TouchableOpacity onPress={()=>load()}><Text style={s.link}>Retry</Text></TouchableOpacity></View>:null}
      {!shop||editing? <>
        <View style={s.notice}><Ionicons name="shield-checkmark-outline" size={21} color={Colors.primary}/><View style={{flex:1}}><Text style={s.noticeTitle}>{shop?'Request shop changes':'Create your shop'}</Text><Text style={s.muted}>Orders can only be received after your shop profile is created and approved by the admin.</Text></View></View>
        <View style={s.card}><Text style={s.section}>Shop information</Text>
          <Text style={s.label}>Shop name *</Text><TextInput style={s.input} value={draft.name} onChangeText={v=>update('name',v)} placeholder="e.g. FreshMart Grocery"/>
          <Text style={s.label}>Full shop address *</Text><TextInput style={[s.input,s.multiline]} multiline value={draft.full_address} onChangeText={v=>update('full_address',v)} placeholder="House number, road, area, city, state, PIN"/>
          <Text style={s.label}>Shop contact number *</Text><TextInput style={s.input} keyboardType="phone-pad" maxLength={10} value={draft.phone_number} onChangeText={v=>update('phone_number',v.replace(/\D/g,''))} placeholder="10-digit mobile number"/>
          <Text style={s.label}>Delivery radius (km) *</Text><TextInput style={s.input} keyboardType="decimal-pad" value={String(draft.delivery_radius_km)} onChangeText={v=>update('delivery_radius_km',Number(v)||0)} placeholder="5"/>
          <Text style={s.label}>Categories served *</Text><View style={s.categories}>{CATEGORIES.map(c=><TouchableOpacity key={c} onPress={()=>toggleCategory(c)} style={[s.category,draft.categories_served.includes(c)&&s.categoryOn]}><Text style={[s.categoryText,draft.categories_served.includes(c)&&s.categoryTextOn]}>{c.replaceAll('-',' ')}</Text></TouchableOpacity>)}</View>
        </View>
        <View style={s.card}><Text style={s.section}>Shop location</Text><Text style={s.muted}>Move the pin by tapping the map. Confirm it is placed at your shop entrance.</Text>
          <View style={s.map}><AppMap style={{flex:1}} region={mapRegion} onPress={pinLocation}><Marker coordinate={{latitude:draft.latitude,longitude:draft.longitude}} title="Your shop"/></AppMap></View>
          <View style={s.coords}><Text style={s.coordText}>Lat: {draft.latitude.toFixed(6)}</Text><Text style={s.coordText}>Long: {draft.longitude.toFixed(6)}</Text></View>
          <TouchableOpacity style={s.locationBtn} onPress={()=>{const url=`https://www.google.com/maps/search/?api=1&query=${draft.latitude},${draft.longitude}`;Linking.openURL(url);}}><Ionicons name="map-outline" size={16} color={Colors.primary}/><Text style={s.link}>Check pin in Google Maps</Text></TouchableOpacity>
        </View>
        <View style={s.card}><Text style={s.section}>Shop photos & owner profile</Text><Text style={s.label}>Shop image URLs (one per line)</Text><TextInput style={[s.input,s.multiline]} multiline value={shopImages} onChangeText={setShopImages} placeholder="https://…/shop-front.jpg"/><Text style={s.helper}>Add publicly accessible image URLs. Native photo-library upload needs expo-image-picker, which is not currently installed in this project.</Text>
          <Text style={s.label}>Owner profile image URL</Text><TextInput style={s.input} value={ownerImage} onChangeText={setOwnerImage} placeholder="https://…/owner.jpg"/>{ownerImage? <Image source={{uri:ownerImage}} style={s.ownerPreview} onError={()=>{}}/>:null}
        </View>
        <View style={s.card}><Text style={s.section}>Store availability</Text><View style={s.switchRow}><View style={{flex:1}}><Text style={s.labelInline}>Open now</Text><Text style={s.muted}>Customers can see whether you are currently accepting orders.</Text></View><Switch value={draft.open_now} onValueChange={v=>update('open_now',v)} trackColor={{true:Colors.secondary}}/></View><View style={s.switchRow}><View style={{flex:1}}><Text style={s.labelInline}>Shop active</Text><Text style={s.muted}>Turn off to temporarily stop receiving new orders.</Text></View><Switch value={draft.is_active} onValueChange={v=>update('is_active',v)} trackColor={{true:Colors.secondary}}/></View></View>
        <View style={s.actions}>{editing?<TouchableOpacity style={s.cancelBtn} onPress={()=>setEditing(false)}><Text style={s.cancelText}>Cancel</Text></TouchableOpacity>:null}<TouchableOpacity style={[s.primaryBtn,(!valid||saving)&&{opacity:.55}]} disabled={!valid||saving} onPress={submit}>{saving?<ActivityIndicator color="#fff"/>:<><Ionicons name="send-outline" size={17} color="#fff"/><Text style={s.primaryText}>{shop?'Submit changes for review':'Request shop verification'}</Text></>}</TouchableOpacity></View>
      </>:<>
        <View style={s.shopHero}>{shop.images?.[0]?<Image source={{uri:shop.images[0]}} style={s.shopImage}/>:<View style={s.shopImagePlaceholder}><Ionicons name="storefront-outline" size={38} color={Colors.primary}/></View>}<View style={{flex:1}}><Text style={s.shopName}>{shop.name}</Text><Text style={s.muted}>{shop.full_address}</Text><View style={s.statusRow}><View style={[s.statusDot,{backgroundColor:shop.verified||shop.verification_status==='approved'?Colors.success:shop.verification_status==='pending'?Colors.warning:Colors.error}]}/><Text style={s.statusText}>{statusText(shop)}</Text></View></View></View>
        {shop.verification_status==='rejected'?<View style={s.error}><Text style={s.errorText}>{shop.rejection_reason||'Admin requested changes to your shop details.'}</Text></View>:null}
        {shop.verification_status==='pending'?<View style={s.notice}><Ionicons name="time-outline" size={21} color={Colors.warningDark}/><View style={{flex:1}}><Text style={s.noticeTitle}>Verification in progress</Text><Text style={s.muted}>Your request is with the admin. New orders remain disabled until approval.</Text></View></View>:null}
        <View style={s.card}><View style={s.cardTitleRow}><Text style={s.section}>Shop settings</Text><TouchableOpacity onPress={beginEdit}><Text style={s.link}>Edit details</Text></TouchableOpacity></View>
          <View style={s.switchRow}><View style={{flex:1}}><Text style={s.labelInline}>Shop open</Text><Text style={s.muted}>{shop.open_now?'Currently accepting orders':'Marked as closed'}</Text></View><Switch value={shop.open_now} onValueChange={toggleOpen} trackColor={{true:Colors.secondary}} disabled={!shop.verified && shop.verification_status !== 'approved'}/></View>
          <View style={s.switchRow}><View style={{flex:1}}><Text style={s.labelInline}>Shop active</Text><Text style={s.muted}>{shop.is_active?'Shop is active':'Shop is paused'}</Text></View><Switch value={shop.is_active} onValueChange={v=>{setShop(p=>p?{...p,is_active:v}:p);apiRequest({method:'PATCH',endpoint:endPoints.storeShop.availability,data:{is_active:v}}).catch(()=>setShop(p=>p?{...p,is_active:!v}:p));}} trackColor={{true:Colors.secondary}}/></View>
          <View style={s.detail}><Ionicons name="call-outline" size={17} color={Colors.primary}/><Text style={s.detailText}>{shop.phone_number}</Text></View><View style={s.detail}><Ionicons name="navigate-outline" size={17} color={Colors.primary}/><Text style={s.detailText}>{shop.delivery_radius_km} km delivery radius</Text></View><View style={s.detail}><Ionicons name="pricetags-outline" size={17} color={Colors.primary}/><Text style={s.detailText}>{shop.categories_served?.map(x=>x.replaceAll('-',' ')).join(', ')||'No categories selected'}</Text></View>
          <View style={s.map}><AppMap style={{flex:1}} region={{...mapRegion,latitude:shop.latitude,longitude:shop.longitude}}><Marker coordinate={{latitude:shop.latitude,longitude:shop.longitude}} title={shop.name}/></AppMap></View><Text style={s.helper}>Location: {shop.latitude.toFixed(5)}, {shop.longitude.toFixed(5)}</Text>
        </View>
        <View style={s.card}><Text style={s.section}>Owner profile</Text><View style={s.ownerRow}>{shop.owner_profile_image?<Image source={{uri:shop.owner_profile_image}} style={s.ownerAvatar}/>:<View style={s.ownerAvatarPlaceholder}><Ionicons name="person" size={23} color={Colors.primary}/></View>}<View style={{flex:1}}><Text style={s.labelInline}>{[user?.first_name,user?.last_name].filter(Boolean).join(' ')||'Shop owner'}</Text><Text style={s.muted}>{user?.mobile_number||shop.phone_number}</Text></View></View><Text style={s.helper}>To update the owner photo or shop photos, choose Edit details and submit a new admin review request.</Text></View>
      </>}
      <TouchableOpacity style={s.logoutBottom} onPress={doLogout}><Ionicons name="log-out-outline" size={18} color={Colors.error}/><Text style={s.logoutText}>Log out</Text></TouchableOpacity>
    </ScrollView>
  </KeyboardAvoidingView></SafeAreaView>;
}
const s=StyleSheet.create({safe:{flex:1,backgroundColor:Colors.background},content:{padding:18,paddingBottom:34},center:{flex:1,alignItems:'center',justifyContent:'center',gap:10},top:{flexDirection:'row',alignItems:'center',marginBottom:18},eyebrow:{fontFamily:typography.bold,fontSize:10,letterSpacing:1.4,color:Colors.primary},title:{fontFamily:typography.extraBold,fontSize:28,color:Colors.textPrimary,marginTop:4},subtitle:{fontFamily:typography.regular,fontSize:13,color:Colors.textSecondary,marginTop:3},logout:{padding:11,backgroundColor:'#FEECEC',borderRadius:13},notice:{flexDirection:'row',gap:11,alignItems:'center',backgroundColor:Colors.primaryTint,padding:14,borderRadius:14,marginBottom:14},noticeTitle:{fontFamily:typography.bold,fontSize:14,color:Colors.textPrimary,marginBottom:3},muted:{fontFamily:typography.regular,fontSize:11,color:Colors.textSecondary,lineHeight:17},card:{backgroundColor:'#fff',borderRadius:16,padding:15,marginBottom:13},section:{fontFamily:typography.bold,fontSize:16,color:Colors.textPrimary,marginBottom:12},label:{fontFamily:typography.bold,fontSize:11,color:Colors.textPrimary,marginTop:12,marginBottom:6},labelInline:{fontFamily:typography.bold,fontSize:13,color:Colors.textPrimary},input:{borderWidth:1,borderColor:Colors.border,borderRadius:10,paddingHorizontal:12,paddingVertical:11,fontFamily:typography.regular,fontSize:13,color:Colors.textPrimary,backgroundColor:'#fff'},multiline:{minHeight:76,textAlignVertical:'top'},categories:{flexDirection:'row',flexWrap:'wrap',gap:7},category:{paddingHorizontal:10,paddingVertical:8,borderRadius:18,borderWidth:1,borderColor:Colors.border,backgroundColor:'#fff'},categoryOn:{backgroundColor:Colors.primaryTint,borderColor:Colors.primary},categoryText:{fontFamily:typography.medium,fontSize:10,color:Colors.textSecondary,textTransform:'capitalize'},categoryTextOn:{color:Colors.primary,fontFamily:typography.bold},map:{height:205,borderRadius:13,overflow:'hidden',marginTop:12},coords:{flexDirection:'row',justifyContent:'space-between',marginTop:8},coordText:{fontFamily:typography.medium,fontSize:10,color:Colors.textSecondary},locationBtn:{flexDirection:'row',alignItems:'center',gap:7,marginTop:10},link:{fontFamily:typography.bold,fontSize:12,color:Colors.primary},helper:{fontFamily:typography.regular,fontSize:10,color:Colors.textSecondary,lineHeight:15,marginTop:7},switchRow:{flexDirection:'row',alignItems:'center',paddingVertical:9,borderBottomWidth:1,borderBottomColor:Colors.border},actions:{flexDirection:'row',gap:9,marginTop:3},primaryBtn:{flex:1,backgroundColor:Colors.primary,borderRadius:12,padding:14,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:8},primaryText:{fontFamily:typography.bold,fontSize:12,color:'#fff'},cancelBtn:{paddingHorizontal:17,justifyContent:'center',borderWidth:1,borderColor:Colors.border,borderRadius:12},cancelText:{fontFamily:typography.bold,color:Colors.textSecondary},shopHero:{backgroundColor:'#fff',borderRadius:16,padding:13,flexDirection:'row',gap:13,alignItems:'center',marginBottom:14},shopImage:{width:82,height:82,borderRadius:12,backgroundColor:Colors.primaryTint},shopImagePlaceholder:{width:82,height:82,borderRadius:12,backgroundColor:Colors.primaryTint,alignItems:'center',justifyContent:'center'},shopName:{fontFamily:typography.extraBold,fontSize:17,color:Colors.textPrimary,marginBottom:4},statusRow:{flexDirection:'row',alignItems:'center',gap:6,marginTop:8},statusDot:{width:7,height:7,borderRadius:4},statusText:{fontFamily:typography.bold,fontSize:11,color:Colors.textPrimary},error:{backgroundColor:'#FEECEC',padding:12,borderRadius:10,marginBottom:12},errorText:{fontFamily:typography.medium,fontSize:12,color:Colors.error},cardTitleRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},detail:{flexDirection:'row',alignItems:'center',gap:10,paddingTop:12},detailText:{fontFamily:typography.medium,fontSize:12,color:Colors.textPrimary,flex:1,textTransform:'capitalize'},ownerRow:{flexDirection:'row',alignItems:'center',gap:12},ownerAvatar:{width:48,height:48,borderRadius:24},ownerAvatarPlaceholder:{width:48,height:48,borderRadius:24,backgroundColor:Colors.primaryTint,alignItems:'center',justifyContent:'center'},ownerPreview:{height:90,width:90,borderRadius:12,marginTop:10},logoutBottom:{marginTop:5,marginBottom:10,flexDirection:'row',justifyContent:'center',alignItems:'center',gap:8,padding:13},logoutText:{fontFamily:typography.bold,fontSize:13,color:Colors.error}});
