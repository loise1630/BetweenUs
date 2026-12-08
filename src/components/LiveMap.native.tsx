import { Ionicons } from '@expo/vector-icons';
import Mapbox from '@rnmapbox/maps';
import { useEffect, useRef } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import type { LineString } from '@rnmapbox/navigation';
import type { SharedLocation } from '../lib/locationSharing';
import type { RelationshipPlace } from '../lib/relationshipPlaces';

const MAPBOX_ACCESS_TOKEN = process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN?.trim() ?? '';
if (MAPBOX_ACCESS_TOKEN) Mapbox.setAccessToken(MAPBOX_ACCESS_TOKEN);

type Props = {
  locations: SharedLocation[];
  places?: RelationshipPlace[];
  currentUserId?: string;
  tracking: boolean;
  backgroundTracking: boolean;
  permissionGranted: boolean;
  error?: string;
  onEnableLocation: () => void;
  onEnableBackground?: () => void;
  onStopSharing?: () => void;
  onOpenDirections?: () => void;
  routeGeometry?: LineString;
  onMapPress?: (coordinate: { latitude: number; longitude: number }) => void;
  mapHeight?: number;
  onOpenPlaces?: () => void;
  expanded?: boolean;
  onToggleExpanded?: () => void;
  controls?: 'standard' | 'map-editor' | 'dashboard' | 'map-details';
};

export default function LiveMap({ locations, places = [], currentUserId, tracking, backgroundTracking, permissionGranted, error, onEnableLocation, onEnableBackground, onStopSharing, onOpenDirections, routeGeometry, onMapPress, mapHeight = 270, onOpenPlaces, expanded = false, onToggleExpanded, controls = 'standard' }: Props) {
  const cameraRef = useRef<Mapbox.Camera>(null);
  const centered = useRef(false);
  const fittedPair = useRef(false);
  const mine = locations.find((location) => location.user_id === currentUserId);
  const partner = locations.find((location) => location.user_id !== currentUserId);
  const center = mine ?? partner;
  const mineLatitude = mine?.latitude;
  const mineLongitude = mine?.longitude;
  const partnerLatitude = partner?.latitude;
  const partnerLongitude = partner?.longitude;
  const centerLatitude = center?.latitude;
  const centerLongitude = center?.longitude;

  useEffect(() => {
    if (!cameraRef.current) return;
    if (mineLatitude != null && mineLongitude != null && partnerLatitude != null && partnerLongitude != null && !fittedPair.current) {
      fittedPair.current = true;
      const northEast: [number, number] = [Math.max(mineLongitude, partnerLongitude), Math.max(mineLatitude, partnerLatitude)];
      const southWest: [number, number] = [Math.min(mineLongitude, partnerLongitude), Math.min(mineLatitude, partnerLatitude)];
      if (northEast[0] - southWest[0] < 0.0003) {
        northEast[0] += 0.00015;
        southWest[0] -= 0.00015;
      }
      if (northEast[1] - southWest[1] < 0.0003) {
        northEast[1] += 0.00015;
        southWest[1] -= 0.00015;
      }
      cameraRef.current.fitBounds(northEast, southWest, [75, 45, 110, 45], 500);
      return;
    }
    if (centered.current || centerLatitude == null || centerLongitude == null) return;
    centered.current = true;
    cameraRef.current.flyTo([centerLongitude, centerLatitude], 500);
  }, [centerLatitude, centerLongitude, mineLatitude, mineLongitude, partnerLatitude, partnerLongitude]);

  function recenter() {
    if (centerLatitude == null || centerLongitude == null) return;
    if (mine && partner) {
      const northEast: [number, number] = [Math.max(mine.longitude, partner.longitude), Math.max(mine.latitude, partner.latitude)];
      const southWest: [number, number] = [Math.min(mine.longitude, partner.longitude), Math.min(mine.latitude, partner.latitude)];
      if (northEast[0] - southWest[0] < 0.0003) { northEast[0] += 0.00015; southWest[0] -= 0.00015; }
      if (northEast[1] - southWest[1] < 0.0003) { northEast[1] += 0.00015; southWest[1] -= 0.00015; }
      cameraRef.current?.fitBounds(northEast, southWest, [75, 45, 110, 45], 400);
      return;
    }
    cameraRef.current?.flyTo([centerLongitude, centerLatitude], 400);
  }

  const partnerFreshness = partner
    ? `Last update ${new Date(partner.updated_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`
    : '';

  return <View style={[styles.container, { height: mapHeight }]}>
    {MAPBOX_ACCESS_TOKEN ? (
      <Mapbox.MapView
        style={StyleSheet.absoluteFill}
        styleURL={Mapbox.StyleURL.Light}
        compassEnabled={false}
        scaleBarEnabled={false}
        onPress={onMapPress ? (feature) => {
          const [longitude, latitude] = feature.geometry.coordinates;
          onMapPress({ latitude, longitude });
        } : undefined}
        accessibilityLabel="Live map showing your shared locations"
      >
        <Mapbox.Camera
          ref={cameraRef}
          centerCoordinate={centerLatitude != null && centerLongitude != null ? [centerLongitude, centerLatitude] : undefined}
          zoomLevel={center ? 14 : 2}
          animationDuration={400}
        />
        {mine ? <Mapbox.PointAnnotation id="my-location" coordinate={[mine.longitude, mine.latitude]} title="You" snippet={tracking ? 'Sharing your live location' : 'Last shared location'}><View collapsable={false} style={[styles.pin, styles.youPin]}><Ionicons name="person" size={14} color="#FFFFFF" /></View></Mapbox.PointAnnotation> : null}
        {partner ? <Mapbox.PointAnnotation id="partner-location" coordinate={[partner.longitude, partner.latitude]} title="Your partner" snippet={partnerFreshness}><View collapsable={false} style={[styles.pin, styles.partnerPin]}><Ionicons name="heart" size={14} color="#FFFFFF" /></View></Mapbox.PointAnnotation> : null}
        {places.map((place) => <Mapbox.PointAnnotation key={place.id} id={`place-${place.id}`} coordinate={[place.longitude, place.latitude]} title={place.place_name} snippet={place.notes || (place.visited ? 'A place you have visited' : 'A place you want to visit')}><View collapsable={false} style={[styles.pin, styles.placePin, place.visited && styles.visitedPin]}><Ionicons name={placeIcon(place)} size={13} color="#FFFFFF" /></View></Mapbox.PointAnnotation>)}
        {routeGeometry ? <Mapbox.ShapeSource id="route-preview-source" shape={routeGeometry}><Mapbox.LineLayer id="route-preview-line" style={{ lineColor: '#3478F6', lineWidth: 5, lineCap: 'round', lineJoin: 'round' }} /></Mapbox.ShapeSource> : null}
      </Mapbox.MapView>
    ) : (
      <View style={styles.mapUnavailable} accessibilityRole="summary">
        <Ionicons name="map-outline" size={25} color="#827C84" />
        <Text style={styles.mapUnavailableTitle}>Map setup needed</Text>
        <Text style={styles.mapUnavailableText}>Add a Mapbox public access token to enable the live map.</Text>
      </View>
    )}
    <View style={[styles.mapTools, controls === 'map-editor' && styles.editorMapTools]}>
      {controls === 'dashboard' ? <Pressable onPress={onToggleExpanded} style={styles.fullSizeButton} accessibilityRole="button" accessibilityLabel="Open full size map"><Ionicons name="expand-outline" size={16} color="#282433" /><Text style={styles.fullSizeText}>Full Size</Text></Pressable> : null}
      {controls === 'standard' ? <>
        <Pressable onPress={onOpenPlaces} style={styles.mapTool} accessibilityRole="button" accessibilityLabel="Open saved places"><Ionicons name="bookmark-outline" size={20} color="#29272D" /></Pressable>
        <Pressable onPress={onOpenDirections} disabled={!partner || !onOpenDirections} style={[styles.mapTool, (!partner || !onOpenDirections) && styles.disabledTool]} accessibilityRole="button" accessibilityLabel="Get directions to your partner"><Ionicons name="navigate-outline" size={19} color="#29272D" /></Pressable>
      </> : null}
      {controls !== 'dashboard' ? <Pressable onPress={onToggleExpanded} style={styles.mapTool} accessibilityRole="button" accessibilityLabel={expanded ? 'Collapse map' : 'Expand map'}><Ionicons name={expanded ? 'contract-outline' : 'expand-outline'} size={20} color="#29272D" /></Pressable> : null}
      {controls === 'map-editor' ? <Pressable onPress={recenter} style={styles.mapTool} accessibilityRole="button" accessibilityLabel="Center map on shared locations"><Ionicons name="locate-outline" size={20} color="#29272D" /></Pressable> : null}
    </View>
    {controls !== 'map-editor' && controls !== 'map-details' && !tracking ? <View style={styles.permissionCard}><View style={styles.copy}><Text style={styles.permissionTitle}>Share your live location</Text><Text style={error ? styles.errorText : styles.permissionText}>{error || 'Your partner can see your location while you use the map. You can turn sharing off anytime.'}</Text>{error && (error.toLowerCase().includes('settings') || error.toLowerCase().includes('location services')) ? <Pressable onPress={() => void Linking.openSettings()}><Text style={styles.settingsLink}>Open settings</Text></Pressable> : null}</View><Pressable onPress={onEnableLocation} style={styles.enable} accessibilityRole="button" accessibilityLabel="Enable live location sharing"><Ionicons name="navigate" size={17} color="#FFFFFF" /></Pressable></View> : null}
    {controls !== 'map-editor' && controls !== 'map-details' && tracking ? <Pressable onPress={onStopSharing} style={styles.liveChip} accessibilityRole="button" accessibilityLabel="Turn off location sharing"><View style={styles.liveDot} /><Text style={styles.liveText}>{backgroundTracking ? 'Sharing in background' : 'Sharing live'}</Text><Ionicons name="close-circle" size={15} color="#827C84" /></Pressable> : null}
    {controls === 'standard' && partner ? <View pointerEvents="none" style={styles.partnerChip}><Ionicons name="heart" size={12} color="#D95971" /><Text style={styles.partnerText}>{partnerFreshness}</Text></View> : null}
    {controls !== 'map-editor' && controls !== 'map-details' && tracking && !backgroundTracking && onEnableBackground ? <Pressable onPress={onEnableBackground} style={styles.backgroundButton} accessibilityRole="button"><Ionicons name="phone-portrait-outline" size={13} color="#51434A" /><Text style={styles.backgroundText}>Keep sharing when app is closed</Text></Pressable> : null}
    {center && controls === 'standard' ? <Pressable onPress={recenter} style={styles.recenter} accessibilityRole="button" accessibilityLabel="Center map on shared locations"><Ionicons name="navigate-outline" size={19} color="#2D2B32" /></Pressable> : null}
    {onMapPress ? <View pointerEvents="none" style={styles.mapHint}><Text style={styles.mapHintText}>Tap the map to choose a place</Text></View> : null}
  </View>;
}

const styles = StyleSheet.create({
  container: { overflow: 'hidden', borderRadius: 17, backgroundColor: '#E8E8E8' },
  mapUnavailable: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 26, gap: 8, backgroundColor: '#EEEAF0' },
  mapUnavailableTitle: { color: '#51434A', fontSize: 13, fontWeight: '700' },
  mapUnavailableText: { color: '#807781', fontSize: 11, lineHeight: 16, textAlign: 'center' },
  pin: { width: 30, height: 30, borderRadius: 16, borderWidth: 3, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', shadowColor: '#000000', shadowOpacity: 0.22, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 4 },
  youPin: { backgroundColor: '#3478F6' }, partnerPin: { backgroundColor: '#E65076' }, disabledTool: { opacity: 0.45 },
  visitedPin: { backgroundColor: '#8D73C7' }, placePin: { backgroundColor: '#E15F7B' },
  mapTools: { position: 'absolute', right: 10, top: 14, gap: 7 }, editorMapTools: { top: 104 },
  mapTool: { width: 32, height: 32, borderRadius: 17, backgroundColor: 'rgba(255,255,255,0.97)', alignItems: 'center', justifyContent: 'center', shadowColor: '#352A37', shadowOpacity: 0.16, shadowRadius: 5, shadowOffset: { width: 0, height: 2 }, elevation: 3 },
  fullSizeButton: { height: 36, paddingHorizontal: 12, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.97)', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, shadowColor: '#352A37', shadowOpacity: 0.16, shadowRadius: 5, shadowOffset: { width: 0, height: 2 }, elevation: 3 }, fullSizeText: { color: '#282433', fontSize: 12, fontWeight: '700' },
  permissionCard: { position: 'absolute', left: 12, right: 12, bottom: 12, minHeight: 76, paddingHorizontal: 13, paddingVertical: 10, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.97)', flexDirection: 'row', alignItems: 'center', gap: 10, shadowColor: '#352A37', shadowOpacity: 0.15, shadowRadius: 9, shadowOffset: { width: 0, height: 3 }, elevation: 4 },
  copy: { flex: 1 }, permissionTitle: { color: '#27232A', fontSize: 12, fontWeight: '700' }, permissionText: { marginTop: 3, color: '#807781', fontSize: 9, lineHeight: 13 },
  enable: { width: 38, height: 38, borderRadius: 20, backgroundColor: '#E15F7B', alignItems: 'center', justifyContent: 'center' },
  liveChip: { position: 'absolute', left: 10, top: 10, height: 30, paddingHorizontal: 10, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.96)', flexDirection: 'row', alignItems: 'center', gap: 6 }, liveDot: { width: 7, height: 7, borderRadius: 5, backgroundColor: '#42AA76' }, liveText: { color: '#3D3A41', fontSize: 9, fontWeight: '700' },
  partnerChip: { position: 'absolute', left: 10, top: 48, height: 30, paddingHorizontal: 9, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.96)', flexDirection: 'row', alignItems: 'center', gap: 5 }, partnerText: { color: '#625A65', fontSize: 9, fontWeight: '600' },
  backgroundButton: { position: 'absolute', left: 10, bottom: 10, paddingHorizontal: 10, height: 32, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.96)', flexDirection: 'row', alignItems: 'center', gap: 5 }, backgroundText: { color: '#51434A', fontSize: 9, fontWeight: '700' },
  errorText: { marginTop: 3, color: '#B34C5B', fontSize: 9, lineHeight: 13 }, settingsLink: { marginTop: 4, color: '#AE4E65', fontSize: 10, fontWeight: '700' },
  recenter: { position: 'absolute', right: 10, bottom: 104, width: 38, height: 38, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.96)', alignItems: 'center', justifyContent: 'center', shadowColor: '#352A37', shadowOpacity: 0.15, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 3 },
  mapHint: { position: 'absolute', bottom: 12, alignSelf: 'center', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.94)' }, mapHintText: { color: '#51434A', fontSize: 10, fontWeight: '600' },
});

function placeIcon(place: RelationshipPlace): React.ComponentProps<typeof Ionicons>['name'] {
  const name = place.place_name.toLowerCase();
  if (/airport|naia|terminal|airfield/.test(name)) return 'airplane';
  if (/school|university|college|academy|campus/.test(name)) return 'school';
  if (/mall|shopping center|shopping centre/.test(name)) return 'storefront';
  if (/hospital|clinic|medical/.test(name)) return 'medkit';
  if (/park|garden/.test(name)) return 'leaf';
  if (place.category === 'home') return 'home';
  if (place.category === 'school') return 'school';
  if (place.category === 'work') return 'briefcase';
  return 'location';
}
