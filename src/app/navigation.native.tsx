import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import Mapbox from '@rnmapbox/maps';
import Navigation, { RNNavigationView, type Route } from '@rnmapbox/navigation';
import { router, useLocalSearchParams } from 'expo-router';
import * as Location from 'expo-location';
import { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getMapboxProfile, isTravelMode, TRAVEL_MODES, type TravelMode } from '../lib/mapNavigation';

const TOKEN = process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN?.trim() ?? '';
if (TOKEN) {
  Mapbox.setAccessToken(TOKEN);
  Navigation.setAccessToken(TOKEN);
}

function param(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default function NavigationScreen() {
  const params = useLocalSearchParams<{ latitude?: string; longitude?: string; destinationName?: string; mode?: string }>();
  const latitude = Number(param(params.latitude));
  const longitude = Number(param(params.longitude));
  const destinationName = param(params.destinationName) || 'Your partner';
  const initialMode = param(params.mode);
  const [mode, setMode] = useState<TravelMode>(isTravelMode(initialMode) ? initialMode : 'Bicycle');
  const [route, setRoute] = useState<Route | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showControls, setShowControls] = useState(false);
  const destination = useMemo<[number, number]>(() => [longitude, latitude], [latitude, longitude]);

  useEffect(() => {
    let active = true;
    let requestedRoute: Route | undefined;

    const start = async () => {
      try {
        setRoute(null);
        setLoading(true);
        setError('');
        await Promise.resolve();
        if (!TOKEN) throw new Error('Mapbox access token is missing.');
        if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) throw new Error('The destination location is unavailable.');

        const permission = await Location.requestForegroundPermissionsAsync();
        if (!permission.granted) throw new Error('Allow location access to start navigation.');
        if (Platform.OS === 'android' && !(await Mapbox.requestAndroidLocationPermissions())) {
          throw new Error('Allow location access to start navigation.');
        }
        const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        const origin: [number, number] = [position.coords.longitude, position.coords.latitude];
        const response = await Navigation.requestRoutes({
          waypoints: [origin, { coordinate: destination, name: destinationName }],
          profile: getMapboxProfile(mode),
          alternatives: true,
          language: 'en',
          units: 'metric',
        });
        response.alternatives.forEach((alternative) => alternative.release());
        requestedRoute = response.main;
        if (!active) {
          requestedRoute.release();
          return;
        }
        setRoute(requestedRoute);
      } catch (reason) {
        if (active) setError(reason instanceof Error ? reason.message : 'Could not find a route. Check your location and connection, then try again.');
      } finally {
        if (active) setLoading(false);
      }
    };

    void start();
    return () => {
      active = false;
      if (requestedRoute && !requestedRoute.isReleased) requestedRoute.release();
    };
  }, [destination, destinationName, latitude, longitude, mode]);

  useEffect(() => () => Navigation.stopNavigation(), []);

  return <SafeAreaView edges={['top']} style={styles.safe}>
    {route ? <RNNavigationView
      key={`${latitude}:${longitude}:${mode}`}
      style={StyleSheet.absoluteFill}
      route={route}
      simulate={false}
      appearance="day"
      distanceUnit="metric"
      routeLineStyle={{ color: '#3478F6', alternativeColor: '#8BB7FF', casingColor: '#FFFFFF' }}
      onCancel={() => router.back()}
      onError={(navigationError) => setError(navigationError.message)}
    >
      <Mapbox.PointAnnotation id="navigation-destination" coordinate={destination} title={destinationName}>
        <View collapsable={false} style={styles.partnerPin}><Ionicons name="heart" size={15} color="#FFFFFF" /></View>
      </Mapbox.PointAnnotation>
    </RNNavigationView> : <View style={styles.mapPlaceholder}><Ionicons name="navigate-circle-outline" size={38} color="#3478F6" /><Text style={styles.status}>{loading ? 'Finding the best route…' : error}</Text>{!loading ? <Pressable onPress={() => router.back()} style={styles.backButton}><Text style={styles.backText}>Back to map</Text></Pressable> : null}</View>}
    <Pressable onPress={() => router.back()} style={styles.back} accessibilityRole="button" accessibilityLabel="Back to map"><Ionicons name="chevron-back" size={22} color="#242332" /></Pressable>
    <View style={[styles.sideControls, showControls && styles.sideControlsOpen]}>
      <Pressable onPress={() => setShowControls((value) => !value)} style={styles.sideToggle} accessibilityRole="button" accessibilityLabel={showControls ? 'Hide navigation options' : 'Show navigation options'} accessibilityState={{ expanded: showControls }}>
        <Ionicons name={showControls ? 'close' : 'options-outline'} size={19} color="#242332" />
      </Pressable>
      {showControls ? <><Text style={styles.sideTitle}>Navigate to {destinationName}</Text><Text style={styles.subtitle}>{loading ? 'Getting a live route' : error || `Route mode · ${mode}`}</Text><View style={styles.modeGrid}>{TRAVEL_MODES.map((item) => <Pressable key={item} onPress={() => setMode(item)} style={[styles.modeButton, mode === item && styles.modeSelected]} accessibilityRole="button" accessibilityState={{ selected: mode === item }}>{item === 'Motorcycle' ? <MaterialCommunityIcons name="motorbike" size={17} color={mode === item ? '#FFFFFF' : '#423E4C'} /> : <Ionicons name={item === 'Bicycle' ? 'bicycle-outline' : item === 'Walk' ? 'walk-outline' : 'car-outline'} size={17} color={mode === item ? '#FFFFFF' : '#423E4C'} />}<Text style={[styles.modeText, mode === item && styles.modeTextSelected]}>{item}</Text></Pressable>)}</View></> : null}
    </View>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F6F5FA' },
  back: { position: 'absolute', zIndex: 2, top: 12, left: 12, width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.96)', elevation: 3 },
  sideControls: { position: 'absolute', zIndex: 3, top: 120, right: 10, width: 48, padding: 5, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.96)', elevation: 4 }, sideControlsOpen: { width: 190, padding: 10 }, sideToggle: { minHeight: 38, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }, sideTitle: { marginTop: 5, color: '#242332', fontSize: 13, fontWeight: '700' }, subtitle: { marginTop: 3, color: '#7B7787', fontSize: 10 },
  modeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 }, modeButton: { width: '48%', minHeight: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 4, backgroundColor: '#F1F0F5' }, modeSelected: { backgroundColor: '#3478F6' }, modeText: { color: '#423E4C', fontSize: 9, fontWeight: '600' }, modeTextSelected: { color: '#FFFFFF' },
  partnerPin: { width: 32, height: 32, borderWidth: 3, borderColor: '#FFFFFF', borderRadius: 17, backgroundColor: '#E65076', alignItems: 'center', justifyContent: 'center', elevation: 4 },
  mapPlaceholder: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 30, backgroundColor: '#F5F2FF' }, status: { color: '#514E5D', fontSize: 13, textAlign: 'center' }, backButton: { paddingHorizontal: 20, paddingVertical: 10, borderRadius: 20, backgroundColor: '#3478F6' }, backText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
});
