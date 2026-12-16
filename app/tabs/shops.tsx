import AnimatedScreen from '@/components/animated_screen/AnimatedScreen';
// NOTE: AppMap must also export Polyline (re-export it from react-native-maps, see notes)
import MapView, { Marker, Polyline, Region } from '@/components/maps/AppMap';
import { calculateDistanceKm } from '@/constants/distance';
import { MOCK_USER_LOCATION, Shop, shops } from '@/constants/shops';
import { Colors } from '@/constants/theme';
import { Address, AddressLabel, useProfile } from '@/context/ProfileContext';
import { useShop } from '@/context/ShopContext';
import ShopCard from '@/sections/shops_section/ShopCard';
import ShopDetailModal from '@/sections/shops_section/ShopDetailModal';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import { ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  formatDistance,
  formatDuration,
  isValidCoord,
  useAddressCoords,
  useRoute
} from '../../src/constants/routeService'; // adjust the path to where you put routeService.ts

type ViewMode = 'map' | 'list';
type LocationStatus = 'loading' | 'granted' | 'denied';

/* -------------------------------------------------------------------------- */
/*  TODO: replace with your real "currently selected address" source          */
/*  (profile / address context). kind decides the icon: home | work | other.  */
/* -------------------------------------------------------------------------- */
// function useSelectedAddress(): Address | null {
//   return {
//     id: 'a1',
//     label: 'Home',
//     text: 'H.No. 24, Sector 13-17, Panipat, Haryana 132103',
//     latitude: 29.3909,
//     longitude: 76.9635,
//   };
// }

const KIND_META: Record<AddressLabel, { icon: keyof typeof Ionicons.glyphMap; color: string; label: string }> = {
  Home: { icon: 'home', color: '#7B61FF', label: 'Home' },
  Work: { icon: 'briefcase', color: '#0E8AA6', label: 'Work' },
  Other: { icon: 'location', color: '#E8663D', label: 'Other' },
};

const LOCATION_TIMEOUT_MS = 8000;
const FAR_SHOP_KM = 15; // show a warning if the trusted shop is farther than this

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      }
    );
  });
}

export default function ShopsScreen() {
  const router = useRouter();
  const { shopsList, trustedShop, setTrustedShopApi, delTrustedShopApi } = useShop();
  const mapRef = useRef<MapView>(null);
  const { addresses } = useProfile();
  const [viewMode, setViewMode] = useState<ViewMode>('map');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedShop, setSelectedShop] = useState<Shop | null>(null);
  const [locationStatus, setLocationStatus] = useState<LocationStatus>('loading');
  const [userLocation, setUserLocation] = useState(MOCK_USER_LOCATION);

  const address = useMemo(() => {
    return addresses?.find((ele) => ele?.isDefault) ?? null;
  }, [addresses])
  const { coords: addressCoords, status: addressStatus } = useAddressCoords(address);

  // The trusted shop's full record (prefer the live list, fall back to the context copy)
  const trustedShopFull = useMemo(
    () => shopsList?.find((s) => s.id === trustedShop?.id) ?? trustedShop ?? null,
    [shopsList, trustedShop]
  );

  const { route, loading: routeLoading, reason, retry } = useRoute(addressCoords, trustedShopFull);


  // The trusted shop is "on the map" only if a marker is actually rendered for it
  // (same conditions as the markers: present in shopsList AND valid coordinates)
  const trustedShopOnMap = useMemo(() => {
    if (!trustedShop?.id) return null;
    const s = shopsList?.find((shop) => shop.id === trustedShop.id);
    return s && isValidCoord(s) ? s : null;
  }, [shopsList, trustedShop?.id]);

  // Route that is allowed to be drawn / fitted on the map
  const mapRoute = useMemo(
    () => (trustedShopOnMap && route && route.coordinates.length > 1 ? route : null),
    [trustedShopOnMap, route]
  );
  // Ask for location permission but NEVER block the screen on it:
  // permission denied, GPS off, or a hanging request all fall back gracefully.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { status } = await withTimeout(Location.requestForegroundPermissionsAsync(), 30000);
        if (status !== 'granted') {
          if (!cancelled) setLocationStatus('denied');
          return;
        }
        let position: Location.LocationObject | null = null;
        try {
          position = await withTimeout(
            Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
            LOCATION_TIMEOUT_MS
          );
        } catch {
          position = await Location.getLastKnownPositionAsync(); // GPS slow / indoors
        }
        if (cancelled) return;
        if (position && isValidCoord(position.coords)) {
          setUserLocation({ latitude: position.coords.latitude, longitude: position.coords.longitude });
          setLocationStatus('granted');
        } else {
          setLocationStatus('denied');
        }
      } catch {
        if (!cancelled) setLocationStatus('denied');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Where the map should be centred when no route is shown
  const focusPoint = addressCoords ?? userLocation;

  const shopsWithDistance = useMemo(() => {
    return shops
      .map((shop) => ({
        shop,
        distanceKm: calculateDistanceKm(
          focusPoint.latitude,
          focusPoint.longitude,
          shop.latitude,
          shop.longitude
        ),
      }))
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }, [focusPoint.latitude, focusPoint.longitude]);

  const filteredShops = useMemo(() => {
    if (!searchQuery.trim()) return shopsWithDistance;
    const q = searchQuery.trim().toLowerCase();
    return shopsWithDistance.filter(
      ({ shop }) => shop.name.toLowerCase().includes(q) || shop.address.toLowerCase().includes(q)
    );
  }, [shopsWithDistance, searchQuery]);

  /* ----------------------------- map helpers ------------------------------- */

  const fitRoute = useCallback(() => {
    const map: any = mapRef.current;
    if (!map) return;
    try {
      if (mapRoute) {
        map.fitToCoordinates?.(mapRoute.coordinates, {
          edgePadding: { top: 90, right: 60, bottom: 90, left: 60 },
          animated: true,
        });
      } else if (addressCoords) {
        map.animateToRegion?.(
          { ...addressCoords, latitudeDelta: 0.03, longitudeDelta: 0.03 },
          500
        );
      }
    } catch {
      // map not ready yet
    }
  }, [mapRoute, addressCoords]);

  // Re-fit whenever the route / address changes or the map is shown again
  useEffect(() => {
    if (viewMode !== 'map' || locationStatus === 'loading') return;
    if (!mapRoute && !addressCoords) return;
    const t = setTimeout(fitRoute, 450);
    return () => clearTimeout(t);
  }, [mapRoute, addressCoords, viewMode, locationStatus, fitRoute]);

  function handleSelectFromSearch(shop: Shop) {
    setSearchQuery('');
    setSelectedShop(shop);
    if (viewMode === 'map') {
      mapRef.current?.animateToRegion(
        { latitude: shop.latitude, longitude: shop.longitude, latitudeDelta: 0.03, longitudeDelta: 0.03 },
        500
      );
    }
  }

  function handleRecenter() {
    mapRef.current?.animateToRegion(
      { latitude: userLocation.latitude, longitude: userLocation.longitude, latitudeDelta: 0.05, longitudeDelta: 0.05 },
      500
    );
  }

  function handleSetTrusted() {
    if (!selectedShop) return;
    setTrustedShopApi(selectedShop.id);
    setSelectedShop(null);
  }

  function handleRemoveTrusted() {
    delTrustedShopApi();
    setSelectedShop(null);
  }

  const initialRegion: Region = {
    latitude: focusPoint.latitude,
    longitude: focusPoint.longitude,
    latitudeDelta: 0.06,
    longitudeDelta: 0.06,
  };

  return (
    <AnimatedScreen>
      <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
        <SafeAreaView style={styles.safeArea} edges={['top']}>
          {/* Header + view toggle */}
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Shops</Text>
            <View style={styles.toggleWrap}>
              <TouchableOpacity
                style={[styles.toggleButton, viewMode === 'map' && styles.toggleButtonActive]}
                onPress={() => setViewMode('map')}
              >
                <Ionicons name="map-outline" size={16} color={viewMode === 'map' ? '#FFFFFF' : Colors.primary} />
                <Text style={[styles.toggleText, viewMode === 'map' && styles.toggleTextActive]}>Map</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.toggleButton, viewMode === 'list' && styles.toggleButtonActive]}
                onPress={() => setViewMode('list')}
              >
                <Ionicons name="list-outline" size={16} color={viewMode === 'list' ? '#FFFFFF' : Colors.primary} />
                <Text style={[styles.toggleText, viewMode === 'list' && styles.toggleTextActive]}>List</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Search bar shared by both views */}
          <View style={styles.searchWrap}>
            <Ionicons name="search" size={18} color="#8A8A8A" />
            <TextInput
              style={styles.searchInput}
              placeholder="Search shop name or area"
              placeholderTextColor="#B0B0B0"
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <Ionicons name="close-circle" size={18} color="#B0B0B0" />
              </TouchableOpacity>
            )}
          </View>

          {/* Search suggestions dropdown */}
          {searchQuery.length > 0 && (
            <View style={styles.suggestionsWrap}>
              {filteredShops.length === 0 ? (
                <Text style={styles.noResultsText}>No shops match "{searchQuery}"</Text>
              ) : (
                filteredShops.slice(0, 4).map(({ shop }) => (
                  <TouchableOpacity
                    key={shop.id}
                    style={styles.suggestionRow}
                    onPress={() => handleSelectFromSearch(shop)}
                  >
                    <Ionicons name="storefront-outline" size={16} color={Colors.primary} />
                    <Text style={styles.suggestionText} numberOfLines={1}>{shop.name}</Text>
                    <Text style={styles.suggestionAddress} numberOfLines={1}>{shop.address}</Text>
                  </TouchableOpacity>
                ))
              )}
            </View>
          )}

          {/* Delivery address + route summary (visible in both Map and List) */}
          {(trustedShopOnMap) && <DeliveryRouteBar
            address={address}
            addressStatus={addressStatus}
            shopName={trustedShopFull?.name}
            reason={reason}
            loading={routeLoading}
            route={route}
            onChangeAddress={() => router.push('/profile')}
            onRetry={retry}
          />}

          {locationStatus === 'denied' && (
            <View style={styles.locationBanner}>
              <Ionicons name="information-circle-outline" size={16} color="#E8A33D" />
              <Text style={styles.locationBannerText}>
                {address
                  ? 'Live location is off — showing the map around your delivery address.'
                  : 'Location access is off — showing shops near your default area instead.'}
              </Text>
            </View>
          )}

          {/* Map view */}
          {viewMode === 'map' && (
            <View style={styles.mapWrap}>
              {locationStatus === 'loading' && !addressCoords ? (
                <View style={styles.loadingWrap}>
                  <ActivityIndicator size="large" color={Colors.primary} />
                </View>
              ) : (
                <>
                  <MapView
                    ref={mapRef}
                    style={StyleSheet.absoluteFill}
                    initialRegion={initialRegion}
                    showsUserLocation={locationStatus === 'granted'}
                    showsMyLocationButton={false}
                  >
                    {/* Route: white casing + coloured line. Dashed when it is only an estimate. */}
                    {mapRoute && (
                      <>
                        <Polyline
                          coordinates={mapRoute.coordinates}
                          strokeColor="#FFFFFF"
                          strokeWidth={9}
                          zIndex={1}
                        />
                        <Polyline
                          coordinates={mapRoute.coordinates}
                          strokeColor={Colors.primary}
                          strokeWidth={5}
                          lineDashPattern={mapRoute.isApproximate ? [10, 10] : undefined}
                          zIndex={2}
                        />
                      </>
                    )}

                    {shopsList?.map((shop) => {
                      const isTrusted = shop.id === trustedShop?.id;
                      const isSelected = shop.id === selectedShop?.id;
                      if (!isValidCoord(shop)) return null; // bad data must not crash the map
                      return (
                        <Marker
                          key={shop.id}
                          coordinate={{ latitude: shop.latitude, longitude: shop.longitude }}
                          onPress={() => setSelectedShop(shop)}
                          tracksViewChanges={isSelected || isTrusted}
                          zIndex={isTrusted ? 5 : 3}
                        >
                          <TouchableOpacity
                            style={styles.markerWrap}
                            activeOpacity={0.7}
                            onPress={() => setSelectedShop(shop)}
                          >
                            <View
                              style={[
                                styles.markerPin,
                                isTrusted && styles.markerPinTrusted,
                                isSelected && styles.markerPinSelected,
                              ]}
                            >
                              <Text style={styles.markerIcon}>🏬</Text>
                              {isTrusted && (
                                <View style={styles.markerStar}>
                                  <Ionicons name="star" size={9} color="#FFFFFF" />
                                </View>
                              )}
                            </View>
                            <View style={styles.markerLabel}>
                              <Text style={styles.markerLabelText} numberOfLines={1}>{shop.name}</Text>
                            </View>
                          </TouchableOpacity>
                        </Marker>
                      );
                    })}

                    {/* Selected delivery address (icon depends on Home / Work / Other) */}
                    {address && addressCoords && (
                      <AddressMarker address={address} coordinate={addressCoords} />
                    )}
                  </MapView>

                  <View style={styles.mapButtons}>
                    {(mapRoute || addressCoords) && (
                      <TouchableOpacity style={styles.roundButton} onPress={fitRoute}>
                        <Ionicons name="scan-outline" size={20} color={Colors.primary} />
                      </TouchableOpacity>
                    )}
                    {locationStatus === 'granted' && (
                      <TouchableOpacity style={styles.roundButton} onPress={handleRecenter}>
                        <Ionicons name="locate" size={20} color={Colors.primary} />
                      </TouchableOpacity>
                    )}


                  </View>
                </>
              )}
            </View>
          )}

          {/* List view */}
          {viewMode === 'list' && (
            <FlatList
              data={shopsList ?? []}
              keyExtractor={(shop) => shop.id.toString()}
              contentContainerStyle={styles.listContent}
              showsVerticalScrollIndicator={false}
              ListEmptyComponent={<Text style={styles.noResultsText}>No shops match your search.</Text>}
              renderItem={({ item }) => (
                <ShopCard
                  shop={item}
                  distanceKm={item.distance_km}
                  isTrusted={item.id === trustedShop?.id}
                  onPress={() => setSelectedShop(item)}
                />
              )}
            />
          )}

          <ShopDetailModal
            visible={!!selectedShop}
            shop={selectedShop}
            distanceKm={selectedShop ? selectedShop?.distance_km : 0}
            isTrusted={selectedShop?.id === trustedShop?.id}
            onClose={() => setSelectedShop(null)}
            onSetTrusted={handleSetTrusted}
            onRemoveTrusted={handleRemoveTrusted}
          />
        </SafeAreaView>
      </TouchableWithoutFeedback>
    </AnimatedScreen>
  );
}

/* -------------------------------------------------------------------------- */
/*  Address marker                                                            */
/* -------------------------------------------------------------------------- */

function AddressMarker({
  address,
  coordinate,
}: {
  address: Address;
  coordinate: { latitude: number; longitude: number };
}) {
  const meta = KIND_META[address.label] ?? KIND_META.Other;

  // Android draws custom marker views only if tracksViewChanges is on for a moment
  const [track, setTrack] = useState(true);
  useEffect(() => {
    setTrack(true);
    const t = setTimeout(() => setTrack(false), 600);
    return () => clearTimeout(t);
  }, [address.label, address.text]);

  const label = address.label === 'Other' && address.text ? address.text : meta.label;

  return (
    <Marker coordinate={coordinate} tracksViewChanges={track} zIndex={10}>
      <View style={styles.markerWrap}>
        <View style={[styles.addressPin, { backgroundColor: meta.color }]}>
          <Ionicons name={meta.icon} size={18} color="#FFFFFF" />
        </View>
        <View style={styles.markerLabel}>
          <Text style={styles.markerLabelText} numberOfLines={1}>{label}</Text>
        </View>
      </View>
    </Marker>
  );
}

/* -------------------------------------------------------------------------- */
/*  Address + route summary card                                              */
/* -------------------------------------------------------------------------- */

function DeliveryRouteBar({
  address,
  addressStatus,
  shopName,
  reason,
  loading,
  route,
  onChangeAddress,
  onRetry,
}: {
  address: Address | null;
  addressStatus: 'none' | 'ok' | 'geocoding' | 'failed';
  shopName?: string;
  reason: string;
  loading: boolean;
  route: ReturnType<typeof useRoute>['route'];
  onChangeAddress: () => void;
  onRetry: () => void;
}) {
  // 1. No address selected
  if (!address) {
    return (
      <View style={styles.bar}>
        <View style={styles.barRow}>
          <View style={[styles.barIcon, { backgroundColor: '#F0F0F0' }]}>
            <Ionicons name="location-outline" size={18} color="#8A8A8A" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.barTitle}>No delivery address selected</Text>
            <Text style={styles.barSub}>Add one to see how far your trusted shop is.</Text>
          </View>
          <TouchableOpacity onPress={onChangeAddress}>
            <Text style={styles.barLink}>Add</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const meta = KIND_META[address.label] ?? KIND_META.Other;
  const title = address.label === 'Other' && address.text ? address.text : meta.label;

  // Status line under the address
  let status: ReactNode = null;
  if (addressStatus === 'geocoding') {
    status = (
      <View style={styles.statusRow}>
        <ActivityIndicator size="small" color={Colors.primary} />
        <Text style={styles.statusText}>Locating your address…</Text>
      </View>
    );
  } else if (addressStatus === 'failed') {
    status = (
      <Text style={styles.statusWarn}>
        We couldn't place this address on the map. Re-save it in your profile with a map pin.
      </Text>
    );
  } else if (reason === 'no-shop') {
    status = <Text style={styles.statusText}>Choose a trusted shop to see the route.</Text>;
  } else if (reason === 'invalid-shop') {
    status = <Text style={styles.statusWarn}>This shop's location is unavailable right now.</Text>;
  } else if (reason === 'same-place') {
    status = <Text style={styles.statusText}>{shopName ?? 'Your trusted shop'} is right at your address.</Text>;
  } else if (loading) {
    status = (
      <View style={styles.statusRow}>
        <ActivityIndicator size="small" color={Colors.primary} />
        <Text style={styles.statusText}>Finding the best route…</Text>
      </View>
    );
  } else if (route) {
    status = (
      <View>
        <View style={styles.statusRow}>
          <Ionicons name="navigate" size={14} color={Colors.primary} />
          <Text style={styles.routeText}>
            {route.isApproximate ? '≈ ' : ''}
            {formatDistance(route.distanceKm)} · {route.isApproximate ? '≈ ' : ''}
            {formatDuration(route.durationMin)}
          </Text>
          <Text style={styles.statusText} numberOfLines={1}>
            to {shopName ?? 'trusted shop'}
          </Text>
        </View>
        {route.isApproximate && (
          <View style={styles.statusRow}>
            <Text style={styles.statusWarn}>Couldn't load the road route — showing an estimate.</Text>
            <TouchableOpacity onPress={onRetry}>
              <Text style={styles.barLink}>Retry</Text>
            </TouchableOpacity>
          </View>
        )}
        {route.distanceKm > FAR_SHOP_KM && (
          <Text style={styles.statusWarn}>
            This shop is quite far from your address. Delivery may not be available.
          </Text>
        )}
      </View>
    );
  }

  return (
    <View style={styles.bar}>
      <View style={styles.barRow}>
        <View style={[styles.barIcon, { backgroundColor: meta.color }]}>
          <Ionicons name={meta.icon} size={18} color="#FFFFFF" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.barTitle}>Delivering to {title}</Text>
          <Text style={styles.barSub} numberOfLines={1}>{address.text}</Text>
        </View>
        <TouchableOpacity onPress={onChangeAddress}>
          <Text style={styles.barLink}>Change</Text>
        </TouchableOpacity>
      </View>
      {status ? <View style={styles.barStatus}>{status}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F6F7F9' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 12,
  },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#1A1A1A' },
  toggleWrap: {
    flexDirection: 'row',
    backgroundColor: Colors.primaryTint,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.primary,
    gap: 3,
  },
  toggleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 9,
  },
  toggleButtonActive: { backgroundColor: Colors.primary },
  toggleText: { fontSize: 12, fontWeight: '700', color: Colors.primary },
  toggleTextActive: { color: '#FFFFFF' },

  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#EFEFEF',
  },
  searchInput: { flex: 1, fontSize: 14, color: '#1A1A1A' },

  suggestionsWrap: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    marginTop: 6,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#EFEFEF',
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#F5F5F5',
  },
  suggestionText: { fontSize: 13, fontWeight: '600', color: '#1A1A1A' },
  suggestionAddress: { flex: 1, fontSize: 11, color: '#8A8A8A', textAlign: 'right' },
  noResultsText: { fontSize: 13, color: '#8A8A8A', textAlign: 'center', paddingVertical: 16 },

  /* delivery / route bar */
  bar: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    marginTop: 8,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#EFEFEF',
  },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  barIcon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  barTitle: { fontSize: 13, fontWeight: '700', color: '#1A1A1A' },
  barSub: { fontSize: 11, color: '#8A8A8A', marginTop: 1 },
  barLink: { fontSize: 12, fontWeight: '700', color: Colors.primary },
  barStatus: { marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#F2F2F2', gap: 4 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  statusText: { fontSize: 12, color: '#6A6A6A', flexShrink: 1 },
  routeText: { fontSize: 13, fontWeight: '700', color: '#1A1A1A' },
  statusWarn: { fontSize: 11, color: '#B26A00', flexShrink: 1 },

  locationBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFF3E0',
    marginHorizontal: 16,
    marginTop: 8,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  locationBannerText: { flex: 1, fontSize: 11, color: '#8A6A2E' },

  mapWrap: { flex: 1, marginTop: 10 },
  loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  markerWrap: { alignItems: 'center' },
  markerPin: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#3B7FB0',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  markerPinTrusted: { backgroundColor: '#E8A33D' },
  markerPinSelected: { borderColor: '#1E9E4C', borderWidth: 3 },
  markerIcon: { fontSize: 16 },
  markerStar: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#1E9E4C',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  addressPin: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
  markerLabel: {
    backgroundColor: '#FFFFFF',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginTop: 2,
    maxWidth: 110,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 2,
      },
      android: { elevation: 2 },
    }),
  },
  markerLabelText: { fontSize: 10, fontWeight: '700', color: '#1A1A1A' },

  mapButtons: { position: 'absolute', bottom: 20, right: 16, gap: 10 },
  roundButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.15,
        shadowRadius: 6,
      },
      android: { elevation: 3 },
    }),
  },

  listContent: { padding: 16, paddingBottom: 24 },
});