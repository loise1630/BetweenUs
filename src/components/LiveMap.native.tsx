import { Ionicons } from '@expo/vector-icons';
import MapView, { Marker, type LatLng, type Region } from 'react-native-maps';
import { useEffect, useRef } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import type { SharedLocation } from '../lib/locationSharing';
import type { RelationshipPlace } from '../lib/relationshipPlaces';

// Keep Google's road and place data while matching Between Us's soft pastel map.
const BETWEEN_US_MAP_STYLE = [
  { elementType: 'geometry', stylers: [{ color: '#f5f1f2' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#766f75' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#fbf9fa' }] },
  { featureType: 'administrative', elementType: 'geometry.stroke', stylers: [{ color: '#e4dfe2' }] },
  { featureType: 'landscape', elementType: 'geometry', stylers: [{ color: '#f7f3f4' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#dcebd3' }] },
  { featureType: 'poi', elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#ffffff' }] },
  { featureType: 'road', elementType: 'geometry.stroke', stylers: [{ color: '#e8e2e5' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#fffdfd' }] },
  { featureType: 'road.highway', elementType: 'geometry.stroke', stylers: [{ color: '#e8dfe4' }] },
  { featureType: 'transit', elementType: 'geometry', stylers: [{ color: '#eadfe5' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#bfe3ec' }] },
];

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
  onMapPress?: (coordinate: LatLng) => void;
  mapHeight?: number;
  onOpenPlaces?: () => void;
  expanded?: boolean;
  onToggleExpanded?: () => void;
};

export default function LiveMap({ locations, places = [], currentUserId, tracking, backgroundTracking, permissionGranted, error, onEnableLocation, onEnableBackground, onStopSharing, onMapPress, mapHeight = 270, onOpenPlaces, expanded = false, onToggleExpanded }: Props) {
  const mapRef = useRef<MapView>(null);
  const centered = useRef(false);
  const mine = locations.find((location) => location.user_id === currentUserId);
  const partner = locations.find((location) => location.user_id !== currentUserId);
  const center = mine ?? partner;
  const centerLatitude = center?.latitude;
  const centerLongitude = center?.longitude;

  useEffect(() => {
    if (centered.current || centerLatitude == null || centerLongitude == null || !mapRef.current) return;
    centered.current = true;
    const region: Region = {
      latitude: centerLatitude,
      longitude: centerLongitude,
      latitudeDelta: 0.018,
      longitudeDelta: 0.018,
    };
    mapRef.current.animateToRegion(region, 500);
  }, [centerLatitude, centerLongitude]);

  function recenter() {
    if (centerLatitude == null || centerLongitude == null) return;
    mapRef.current?.animateToRegion({ latitude: centerLatitude, longitude: centerLongitude, latitudeDelta: 0.018, longitudeDelta: 0.018 }, 400);
  }

  const partnerFreshness = partner
    ? `Last update ${new Date(partner.updated_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`
    : '';

  return <View style={[styles.container, { height: mapHeight }]}>
    <MapView
      ref={mapRef}
      style={StyleSheet.absoluteFill}
      customMapStyle={BETWEEN_US_MAP_STYLE}
      showsCompass={false}
      showsScale={false}
      showsUserLocation={permissionGranted}
      showsMyLocationButton={false}
      onPress={onMapPress ? (event) => onMapPress(event.nativeEvent.coordinate) : undefined}
      accessibilityLabel="Live map showing your shared locations"
    >
      {mine ? <Marker coordinate={{ latitude: mine.latitude, longitude: mine.longitude }} title="You" description={tracking ? 'Sharing your live location' : 'Last shared location'}><View style={styles.pin}><Ionicons name="person" size={14} color="#FFFFFF" /></View></Marker> : null}
      {partner ? <Marker coordinate={{ latitude: partner.latitude, longitude: partner.longitude }} title="Your partner" description={partnerFreshness}><View style={styles.pin}><Ionicons name="heart" size={14} color="#FFFFFF" /></View></Marker> : null}
      {places.map((place) => <Marker key={place.id} coordinate={{ latitude: place.latitude, longitude: place.longitude }} title={place.place_name} description={place.visited ? 'A place you have visited' : 'A place you want to visit'} pinColor={place.visited ? '#8D73C7' : '#D97791'} />)}
    </MapView>
    <View style={styles.mapTools}>
      <Pressable onPress={onOpenPlaces} style={styles.mapTool} accessibilityRole="button" accessibilityLabel="Open saved places"><Ionicons name="bookmark-outline" size={20} color="#29272D" /></Pressable>
      <Pressable onPress={() => { if (partner) void Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${partner.latitude},${partner.longitude}&travelmode=bicycling`); }} style={styles.mapTool} accessibilityRole="button" accessibilityLabel="Get bicycle directions to your partner"><Ionicons name="bicycle-outline" size={20} color="#29272D" /></Pressable>
      <Pressable onPress={onToggleExpanded} style={styles.mapTool} accessibilityRole="button" accessibilityLabel={expanded ? 'Collapse map' : 'Expand map'}><Ionicons name={expanded ? 'contract-outline' : 'expand-outline'} size={20} color="#29272D" /></Pressable>
    </View>
    {!tracking ? <View style={styles.permissionCard}><View style={styles.copy}><Text style={styles.permissionTitle}>Share your live location</Text><Text style={styles.permissionText}>Your partner can see your location while you use the map. You can turn sharing off anytime.</Text></View><Pressable onPress={onEnableLocation} style={styles.enable} accessibilityRole="button" accessibilityLabel="Enable live location sharing"><Ionicons name="navigate" size={17} color="#FFFFFF" /></Pressable></View> : <View style={styles.liveChip}><View style={styles.liveDot} /><Text style={styles.liveText}>Location sharing on</Text></View>}
    {tracking ? <Pressable onPress={onStopSharing} style={styles.liveChip} accessibilityRole="button" accessibilityLabel="Turn off location sharing"><View style={styles.liveDot} /><Text style={styles.liveText}>{backgroundTracking ? 'Sharing in background' : 'Sharing live'}</Text><Ionicons name="close-circle" size={15} color="#827C84" /></Pressable> : null}
    {partner ? <View pointerEvents="none" style={styles.partnerChip}><Ionicons name="heart" size={12} color="#D95971" /><Text style={styles.partnerText}>{partnerFreshness}</Text></View> : null}
    {tracking && !backgroundTracking && onEnableBackground ? <Pressable onPress={onEnableBackground} style={styles.backgroundButton} accessibilityRole="button"><Ionicons name="phone-portrait-outline" size={13} color="#51434A" /><Text style={styles.backgroundText}>Keep sharing when app is closed</Text></Pressable> : null}
    {error ? <View style={styles.errorCard}><Text style={styles.errorText}>{error}</Text>{error.toLowerCase().includes('settings') ? <Pressable onPress={() => void Linking.openSettings()}><Text style={styles.settingsLink}>Open settings</Text></Pressable> : null}</View> : null}
    {center ? <Pressable onPress={recenter} style={styles.recenter} accessibilityRole="button" accessibilityLabel="Center map on shared locations"><Ionicons name="navigate-outline" size={19} color="#2D2B32" /></Pressable> : null}
    {onMapPress ? <View pointerEvents="none" style={styles.mapHint}><Text style={styles.mapHintText}>Tap the map to choose a place</Text></View> : null}
  </View>;
}

const styles = StyleSheet.create({
  container: { overflow: 'hidden', borderRadius: 17, backgroundColor: '#E8E8E8' },
  pin: { width: 30, height: 30, borderRadius: 16, borderWidth: 3, borderColor: '#FFFFFF', backgroundColor: '#F04450', alignItems: 'center', justifyContent: 'center', shadowColor: '#000000', shadowOpacity: 0.22, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 4 },
  mapTools: { position: 'absolute', right: 10, top: 14, gap: 7 },
  mapTool: { width: 32, height: 32, borderRadius: 17, backgroundColor: 'rgba(255,255,255,0.97)', alignItems: 'center', justifyContent: 'center', shadowColor: '#352A37', shadowOpacity: 0.16, shadowRadius: 5, shadowOffset: { width: 0, height: 2 }, elevation: 3 },
  permissionCard: { position: 'absolute', left: 12, right: 12, bottom: 12, minHeight: 76, paddingHorizontal: 13, paddingVertical: 10, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.97)', flexDirection: 'row', alignItems: 'center', gap: 10, shadowColor: '#352A37', shadowOpacity: 0.15, shadowRadius: 9, shadowOffset: { width: 0, height: 3 }, elevation: 4 },
  copy: { flex: 1 }, permissionTitle: { color: '#27232A', fontSize: 12, fontWeight: '700' }, permissionText: { marginTop: 3, color: '#807781', fontSize: 9, lineHeight: 13 },
  enable: { width: 38, height: 38, borderRadius: 20, backgroundColor: '#E15F7B', alignItems: 'center', justifyContent: 'center' },
  liveChip: { position: 'absolute', left: 10, top: 10, height: 30, paddingHorizontal: 10, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.96)', flexDirection: 'row', alignItems: 'center', gap: 6 }, liveDot: { width: 7, height: 7, borderRadius: 5, backgroundColor: '#42AA76' }, liveText: { color: '#3D3A41', fontSize: 9, fontWeight: '700' },
  partnerChip: { position: 'absolute', right: 10, top: 10, height: 30, paddingHorizontal: 9, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.96)', flexDirection: 'row', alignItems: 'center', gap: 5 }, partnerText: { color: '#625A65', fontSize: 9, fontWeight: '600' },
  backgroundButton: { position: 'absolute', left: 10, bottom: 10, paddingHorizontal: 10, height: 32, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.96)', flexDirection: 'row', alignItems: 'center', gap: 5 }, backgroundText: { color: '#51434A', fontSize: 9, fontWeight: '700' },
  errorCard: { position: 'absolute', left: 10, right: 10, bottom: 10, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.96)' }, errorText: { color: '#B34C5B', fontSize: 10, lineHeight: 14 }, settingsLink: { marginTop: 4, color: '#AE4E65', fontSize: 10, fontWeight: '700' },
  recenter: { position: 'absolute', right: 10, bottom: 10, width: 38, height: 38, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.96)', alignItems: 'center', justifyContent: 'center', shadowColor: '#352A37', shadowOpacity: 0.15, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 3 },
  mapHint: { position: 'absolute', bottom: 12, alignSelf: 'center', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.94)' }, mapHintText: { color: '#51434A', fontSize: 10, fontWeight: '600' },
});
