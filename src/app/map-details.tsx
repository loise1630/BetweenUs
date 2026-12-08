import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Animated, PanResponder, Pressable, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Navigation, { type Route } from '@rnmapbox/navigation';
import * as Location from 'expo-location';
import LiveMap from '../components/LiveMap';
import { useLiveLocationSharing } from '../hooks/use-live-location-sharing';
import { getMapboxProfile, TRAVEL_MODES, type TravelMode } from '../lib/mapNavigation';
import { sendPartnerMessage } from '../lib/partnerMessages';

export default function MapDetailsScreen() {
  const { height } = useWindowDimensions();
  const [expanded, setExpanded] = useState(false);
  const [showRoute, setShowRoute] = useState(false);
  const [mode, setMode] = useState<TravelMode>('Bicycle');
  const [route, setRoute] = useState<Route | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState('');
  const [notificationMessage, setNotificationMessage] = useState('');
  const [sendingMessage, setSendingMessage] = useState(false);
  const minSheetHeight = height * 0.35;
  const maxSheetHeight = Math.min(height * 0.72, height - 48);
  const [sheetHeight] = useState(() => new Animated.Value(minSheetHeight));
  const sheetHeightRef = useRef(minSheetHeight);
  const gestureStartRef = useRef(minSheetHeight);
  const handleDragRef = useRef(false);
  // PanResponder saves these callbacks and only invokes them after a gesture event.
  // eslint-disable-next-line react-hooks/refs
  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dy) > 8,
    onPanResponderGrant: (event) => {
      gestureStartRef.current = sheetHeightRef.current;
      handleDragRef.current = event.nativeEvent.locationY <= 42;
    },
    onPanResponderMove: (_, gesture) => {
      const min = expanded ? minSheetHeight : minSheetHeight - (handleDragRef.current ? 0 : 22);
      const max = expanded ? maxSheetHeight : handleDragRef.current ? maxSheetHeight : minSheetHeight;
      const next = Math.max(min, Math.min(max, gestureStartRef.current - gesture.dy));
      sheetHeightRef.current = next;
      sheetHeight.setValue(next);
    },
    onPanResponderRelease: (_, gesture) => {
      const nextExpanded = handleDragRef.current && (gesture.dy < -35 || (Math.abs(gesture.dy) <= 35 && expanded));
      const target = nextExpanded ? maxSheetHeight : minSheetHeight;
      sheetHeightRef.current = target;
      setExpanded(nextExpanded);
      Animated.spring(sheetHeight, { toValue: target, useNativeDriver: false, speed: 18, bounciness: 4 }).start();
    },
  }), [expanded, maxSheetHeight, minSheetHeight, sheetHeight]);
  const location = useLiveLocationSharing();
  const mine = location.locations.find((item) => item.user_id === location.currentUserId);
  const partner = location.locations.find((item) => item.user_id !== location.currentUserId);
  const distance = mine && partner ? distanceKm(mine.latitude, mine.longitude, partner.latitude, partner.longitude) : undefined;
  const routeDistanceKm = route ? route.distance / 1000 : undefined;
  const originLatitude = mine ? Number(mine.latitude.toFixed(3)) : null;
  const originLongitude = mine ? Number(mine.longitude.toFixed(3)) : null;
  const destinationLatitude = partner ? Number(partner.latitude.toFixed(4)) : null;
  const destinationLongitude = partner ? Number(partner.longitude.toFixed(4)) : null;
  const distanceLabel = routeDistanceKm != null ? `${routeDistanceKm < 10 ? routeDistanceKm.toFixed(1) : Math.round(routeDistanceKm)} km` : distance == null ? '—' : `${distance < 10 ? distance.toFixed(1) : Math.round(distance)} km`;
  const etaMinutes = route ? Math.max(1, Math.round(route.expectedTravelTime / 60)) : undefined;

  useEffect(() => {
    let active = true;
    let requestedRoute: Route | undefined;
    const requestRoute = async () => {
      try {
        setRoute(null);
        setRouteError('');
        setRouteLoading(destinationLatitude != null && destinationLongitude != null);
        await Promise.resolve();
        if (destinationLatitude == null || destinationLongitude == null) return;
        let origin: [number, number];
        if (originLatitude != null && originLongitude != null) {
          origin = [originLongitude, originLatitude];
        } else {
          const permission = await Location.requestForegroundPermissionsAsync();
          if (!permission.granted) throw new Error('Allow location access to calculate a route from your current position.');
          const current = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
          origin = [current.coords.longitude, current.coords.latitude];
        }
        const response = await Navigation.requestRoutes({
          waypoints: [origin, { coordinate: [destinationLongitude, destinationLatitude], name: 'Your partner' }],
          profile: getMapboxProfile(mode),
          alternatives: false,
          language: 'en',
          units: 'metric',
        });
        requestedRoute = response.main;
        if (!active) {
          requestedRoute.release();
          return;
        }
        setRoute(requestedRoute);
      } catch (reason) {
        if (active) setRouteError(reason instanceof Error ? reason.message : 'Could not find a route. Check your location and connection.');
      } finally {
        if (active) setRouteLoading(false);
      }
    };
    void requestRoute();
    return () => {
      active = false;
      if (requestedRoute && !requestedRoute.isReleased) requestedRoute.release();
    };
  }, [mode, originLatitude, originLongitude, destinationLatitude, destinationLongitude]);
  const getDirections = () => {
    if (!partner) return;
    setShowRoute(true);
    setExpanded(true);
    const target = maxSheetHeight;
    sheetHeightRef.current = target;
    Animated.spring(sheetHeight, { toValue: target, useNativeDriver: false, speed: 18, bounciness: 3 }).start();
  };
  const startNavigation = () => {
    if (!partner) return;
    router.push({ pathname: '/navigation', params: { latitude: String(partner.latitude), longitude: String(partner.longitude), destinationName: 'Your partner', mode } } as unknown as import('expo-router').Href);
  };
  const sendMapMessage = async () => {
    if (!notificationMessage.trim() || sendingMessage) return;
    try {
      setSendingMessage(true);
      await sendPartnerMessage(notificationMessage);
      setNotificationMessage('');
      Alert.alert('Message sent', 'Your partner received your message.');
    } catch (reason) {
      Alert.alert('Could not send message', reason instanceof Error ? reason.message : 'Please try again.');
    } finally {
      setSendingMessage(false);
    }
  };

  return <SafeAreaView style={styles.safe} edges={[]}><View style={styles.background}>
      <View style={styles.mapFrame}><LiveMap locations={location.locations} currentUserId={location.currentUserId} tracking={location.tracking} backgroundTracking={location.backgroundTracking} permissionGranted={location.permissionGranted} error={location.error} routeGeometry={route?.geometry} onOpenDirections={getDirections} onEnableLocation={() => void location.enable()} onEnableBackground={() => void location.enableBackground()} onStopSharing={() => void location.disable()} mapHeight={height * 0.84} expanded controls="map-details" onToggleExpanded={() => router.back()} onOpenPlaces={() => router.push('/our-places')} /></View>
      <Pressable onPress={() => router.back()} style={styles.back}><Ionicons name="chevron-back" size={23} color="#17182C" /></Pressable>
      <Animated.View {...pan.panHandlers} style={[styles.sheet, { height: sheetHeight, overflow: 'hidden' }]}>
        <View style={styles.dragArea}><View style={styles.grabber} /></View>
        <View style={styles.peopleRow}>
          <View style={styles.person}><View style={[styles.avatar, styles.blue]}><Ionicons name="person" size={22} color="#3478F6" /></View><View><Text style={styles.personName}>You</Text><Text style={styles.muted}>{mine ? (location.tracking ? 'Sharing location' : 'Last shared location') : 'Location off'}</Text></View></View>
          <View style={styles.divider} />
          <View style={styles.person}><View style={[styles.avatar, styles.pink]}><Ionicons name="person" size={24} color="#111" /></View><View><Text style={styles.personName}>Your partner</Text><Text style={styles.muted}>{partner ? 'Location shared' : 'Waiting for location'}</Text></View></View>
        </View>
        <View style={styles.metrics}>
          <Metric icon="navigate" value={distanceLabel} label={route ? 'Route distance' : 'Direct distance'} />
          <Metric icon="time-outline" value={etaMinutes == null ? (routeLoading ? '…' : '—') : `≈ ${etaMinutes} Min`} label="Route time" />
          <Metric mode={mode} />
        </View>
        {showRoute ? <>
          <View style={styles.routeHeading}><View style={styles.routeModeIcon}>{mode === 'Motorcycle' ? <MaterialCommunityIcons name="motorbike" size={30} color="#151622" /> : <Ionicons name={mode === 'Bicycle' ? 'bicycle-outline' : mode === 'Car' ? 'car-outline' : 'walk-outline'} size={30} color="#151622" />}</View><View style={styles.routeCopy}><Text style={styles.routeTitle}>Route to your partner</Text><Text style={styles.routeSubtitle}>{routeLoading ? `Finding a ${mode.toLowerCase()} route…` : routeError || route?.legs[0]?.summary || `${mode} route`}</Text></View></View>
          <View style={styles.routeStats}><Text style={styles.routeStat}>{distanceLabel}{'\n'}<Text style={styles.routeMuted}>Route distance</Text></Text><View style={styles.routeDivider} /><Text style={styles.routeStat}>{etaMinutes == null ? '—' : `≈ ${etaMinutes} Min`}{'\n'}<Text style={styles.routeMuted}>Travel time</Text></Text></View>
          <View style={styles.routeStep}><Ionicons name="navigate" size={25} color="#E85F82" /><View style={styles.routeCopy}><Text style={styles.routeTitle}>{route?.legs[0]?.steps[0]?.instruction || (routeLoading ? 'Calculating route instructions…' : 'Route instructions unavailable')}</Text><Text style={styles.routeSubtitle}>{route ? `${route.legs[0]?.steps[0]?.name || 'First leg'} · ${distanceLabel}` : 'The live route and turn instructions load from Mapbox.'}</Text></View></View>
          <Pressable onPress={() => setShowRoute(false)} style={styles.backToDetails}><Text style={styles.routeSubtitle}>Back to location details</Text></Pressable>
          <Pressable disabled={!route} onPress={startNavigation} style={[styles.directions, !route && { opacity: 0.55 }]}><Ionicons name="navigate" size={22} color="#FFFFFF" /><Text style={styles.directionsText}>{routeLoading ? 'Finding Route…' : 'Start Navigation'}</Text></Pressable>
        </> : <>
          <View style={styles.transport}><Text style={styles.transportTitle}>Mode of Transportation</Text><View style={styles.modeRow}>{TRAVEL_MODES.map((item) => <Pressable key={item} onPress={() => setMode(item)} style={[styles.modeButton, mode === item && styles.modeSelected]} accessibilityRole="button" accessibilityState={{ selected: mode === item }}>{item === 'Motorcycle' ? <MaterialCommunityIcons name="motorbike" size={23} color="#151622" /> : <Ionicons name={item === 'Bicycle' ? 'bicycle-outline' : item === 'Car' ? 'car-outline' : 'walk-outline'} size={23} color="#151622" />}<Text style={styles.modeText}>{item}</Text></Pressable>)}</View></View>
          {expanded ? (
            <>
              <View style={styles.notify}>
                <Ionicons name="chatbubble-ellipses" size={24} color="#9A9AA5" />
                <TextInput value={notificationMessage} onChangeText={setNotificationMessage} maxLength={500} placeholder="Message your partner…" placeholderTextColor="#B8B8BE" style={styles.notifyInput} returnKeyType="send" onSubmitEditing={() => void sendMapMessage()} />
                <Pressable disabled={!notificationMessage.trim() || sendingMessage} onPress={() => void sendMapMessage()} accessibilityRole="button" accessibilityLabel="Send message"><Ionicons name={sendingMessage ? 'hourglass-outline' : 'send'} size={19} color={!notificationMessage.trim() || sendingMessage ? '#AAA8B1' : '#8057E8'} /></Pressable>
              </View>
              <View style={styles.actions}>
                <Action icon="bookmark-outline" title="Add Place" onPress={() => router.push('/our-places')} />
                <Action icon="chatbubble-ellipses" title="Message" onPress={() => router.push('/messages')} />
              </View>
            </>
          ) : null}
        </>}
        {!showRoute ? <Pressable onPress={getDirections} disabled={!partner} style={({ pressed }) => [styles.directions, (!partner || pressed) && { opacity: 0.65 }]}><Ionicons name="navigate" size={24} color="#FFFFFF" /><Text style={styles.directionsText}>Get Directions</Text></Pressable> : null}
      </Animated.View>
  </View></SafeAreaView>;
}

function Metric({ mode, icon, value, label }: { mode?: TravelMode; icon?: 'navigate' | 'time-outline'; value?: string; label?: string }) {
  return <View style={styles.metric}>{mode ? (mode === 'Motorcycle' ? <MaterialCommunityIcons name="motorbike" size={26} color="#10111A" /> : <Ionicons name={mode === 'Bicycle' ? 'bicycle-outline' : mode === 'Car' ? 'car-outline' : 'walk-outline'} size={26} color="#10111A" />) : <Ionicons name={icon!} size={26} color="#10111A" />}<Text style={styles.metricValue}>{mode ?? value}</Text><Text style={styles.muted}>{mode ? 'Mode' : label}</Text></View>;
}

function Action({ icon, title, onPress }: { icon: 'bookmark-outline' | 'chatbubble-ellipses'; title: string; onPress: () => void }) {
  return <Pressable onPress={onPress} style={styles.action}><Ionicons name={icon} size={20} color="#FFFFFF" /><Text style={styles.actionText}>{title}</Text></Pressable>;
}

function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number) {
  const rad = (n: number) => n * Math.PI / 180;
  const dLat = rad(lat2 - lat1), dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F2EFFF' }, background: { flex: 1, backgroundColor: '#F2EFFF' }, mapFrame: { position: 'absolute', top: 42, left: 0, right: 0, borderRadius: 32, overflow: 'hidden' },
  back: { position: 'absolute', zIndex: 5, top: 52, left: 18, width: 42, height: 42, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.94)', elevation: 4 }, sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingBottom: 6, paddingTop: 6, borderTopLeftRadius: 30, borderTopRightRadius: 30, backgroundColor: 'rgba(255,255,255,0.98)', borderTopWidth: 1, borderColor: 'rgba(255,255,255,0.9)' }, dragArea: { height: 20, justifyContent: 'flex-start' }, grabber: { alignSelf: 'center', width: 60, height: 4, borderRadius: 3, backgroundColor: '#D7D4E4', marginBottom: 10 },
  peopleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: '#EAE7F2' }, person: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 9 }, avatar: { width: 46, height: 46, borderRadius: 24, alignItems: 'center', justifyContent: 'center' }, blue: { backgroundColor: '#CDE0FF' }, pink: { backgroundColor: '#FFD0DA' }, personName: { color: '#151622', fontSize: 15, fontWeight: '700' }, muted: { marginTop: 2, color: '#85869E', fontSize: 11 }, divider: { width: 1, height: 36, backgroundColor: '#DFDCE9', marginHorizontal: 9 },
  metrics: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 7, borderTopWidth: 1, borderTopColor: '#EEEAF3' }, metric: { flex: 1, minHeight: 42, alignItems: 'center', justifyContent: 'center' }, metricValue: { marginTop: 2, color: '#151622', fontSize: 12, fontWeight: '700' }, directions: { height: 46, marginTop: 7, borderRadius: 26, backgroundColor: '#111111', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 }, directionsText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  transport: { marginTop: 5, padding: 9, borderRadius: 20, backgroundColor: '#F3F4F6' }, transportTitle: { fontSize: 12, fontWeight: '700', color: '#151622', marginBottom: 6 }, modeRow: { flexDirection: 'row', gap: 5 }, modeButton: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 48, borderRadius: 15, backgroundColor: '#E9EAEC', borderWidth: 1, borderColor: '#E1E2E5', gap: 2 }, modeSelected: { backgroundColor: '#E1EEFF', borderColor: '#3988FF', borderWidth: 2 }, modeText: { color: '#151622', fontSize: 9, fontWeight: '600' }, notify: { marginTop: 7, minHeight: 44, paddingHorizontal: 12, borderRadius: 24, backgroundColor: '#F3F4F6', flexDirection: 'row', alignItems: 'center', gap: 9 }, notifyInput: { flex: 1, height: 36, paddingHorizontal: 14, backgroundColor: '#FFFFFF', borderRadius: 20, borderWidth: 1, borderColor: '#E2E2E5', color: '#151622', fontSize: 13 }, actions: { flexDirection: 'row', gap: 6, marginTop: 7 }, action: { flex: 1, minHeight: 36, borderRadius: 22, backgroundColor: '#111111', flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 4 }, actionText: { color: '#FFFFFF', fontSize: 10, fontWeight: '700' },
  routeHeading: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12 }, routeModeIcon: { width: 58, height: 58, borderRadius: 30, backgroundColor: '#FFD0DA', alignItems: 'center', justifyContent: 'center' }, routeCopy: { flex: 1 }, routeTitle: { color: '#151622', fontSize: 16, fontWeight: '700' }, routeSubtitle: { marginTop: 4, color: '#85869E', fontSize: 12 }, routeStats: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingVertical: 14, backgroundColor: '#FFE0E1', borderRadius: 22 }, routeStat: { flex: 1, textAlign: 'center', color: '#151622', fontSize: 17, fontWeight: '700', lineHeight: 25 }, routeMuted: { color: '#85869E', fontSize: 11, fontWeight: '400' }, routeDivider: { width: 1, height: 40, backgroundColor: '#E9CBCD' }, routeStep: { minHeight: 70, marginTop: 12, marginBottom: 4, paddingHorizontal: 15, borderRadius: 20, borderWidth: 1, borderColor: '#E2E2E5', backgroundColor: '#F8FBFD', flexDirection: 'row', alignItems: 'center', gap: 14 }, backToDetails: { alignSelf: 'center', paddingVertical: 8 },
});
