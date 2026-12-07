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
        const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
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
    <View style={styles.topPanel}>
      <View style={styles.heading}>
        <Pressable onPress={() => router.back()} style={styles.back} accessibilityRole="button" accessibilityLabel="Back to map"><Ionicons name="chevron-back" size={22} color="#242332" /></Pressable>
        <View style={styles.headingCopy}><Text style={styles.title}>Navigate to {destinationName}</Text><Text style={styles.subtitle}>{loading ? 'Getting a live route' : error || `Route mode · ${mode}`}</Text></View>
      </View>
      <View style={styles.modeRow}>{TRAVEL_MODES.map((item) => <Pressable key={item} onPress={() => setMode(item)} style={[styles.modeButton, mode === item && styles.modeSelected]} accessibilityRole="button" accessibilityState={{ selected: mode === item }}>{item === 'Motorcycle' ? <MaterialCommunityIcons name="motorbike" size={16} color={mode === item ? '#FFFFFF' : '#423E4C'} /> : <Ionicons name={item === 'Bicycle' ? 'bicycle-outline' : item === 'Walk' ? 'walk-outline' : 'car-outline'} size={16} color={mode === item ? '#FFFFFF' : '#423E4C'} />}<Text style={[styles.modeText, mode === item && styles.modeTextSelected]}>{item}</Text></Pressable>)}</View>
    </View>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F6F5FA' },
  topPanel: { position: 'absolute', top: 8, left: 10, right: 10, padding: 10, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.96)', elevation: 5 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  back: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F2F1F7' },
  headingCopy: { flex: 1 }, title: { color: '#242332', fontSize: 14, fontWeight: '700' }, subtitle: { marginTop: 2, color: '#7B7787', fontSize: 11 },
  modeRow: { flexDirection: 'row', gap: 6, marginTop: 9 }, modeButton: { flex: 1, minHeight: 35, borderRadius: 14, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 3, backgroundColor: '#F1F0F5' }, modeSelected: { backgroundColor: '#3478F6' }, modeText: { color: '#423E4C', fontSize: 9, fontWeight: '600' }, modeTextSelected: { color: '#FFFFFF' },
  partnerPin: { width: 32, height: 32, borderWidth: 3, borderColor: '#FFFFFF', borderRadius: 17, backgroundColor: '#E65076', alignItems: 'center', justifyContent: 'center', elevation: 4 },
  mapPlaceholder: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 30, backgroundColor: '#F5F2FF' }, status: { color: '#514E5D', fontSize: 13, textAlign: 'center' }, backButton: { paddingHorizontal: 20, paddingVertical: 10, borderRadius: 20, backgroundColor: '#3478F6' }, backText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
});
