import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { SharedLocation } from '../lib/locationSharing';
import type { RelationshipPlace } from '../lib/relationshipPlaces';

export default function LiveMap({ tracking, onEnableLocation }: { locations: SharedLocation[]; places?: RelationshipPlace[]; currentUserId?: string; tracking: boolean; backgroundTracking: boolean; permissionGranted: boolean; error?: string; onEnableLocation: () => void; onEnableBackground?: () => void; onStopSharing?: () => void; onOpenDirections?: () => void; routeGeometry?: import('@rnmapbox/navigation').LineString; onMapPress?: (coordinate: { latitude: number; longitude: number }) => void }) {
  return <View style={styles.map}><Ionicons name="map-outline" size={32} color="#C86984" /><Text style={styles.title}>Open the mobile app for the live map</Text><Text style={styles.description}>Device location and live sharing are available in the iOS and Android apps.</Text>{!tracking ? <Pressable onPress={onEnableLocation} style={styles.button}><Text style={styles.buttonText}>Enable location sharing</Text></Pressable> : null}</View>;
}

const styles = StyleSheet.create({ map: { height: 300, borderRadius: 24, backgroundColor: '#F7F1F4', alignItems: 'center', justifyContent: 'center', padding: 24 }, title: { marginTop: 12, color: '#342C31', fontSize: 14, fontWeight: '700', textAlign: 'center' }, description: { marginTop: 5, color: '#92828A', fontSize: 11, lineHeight: 16, textAlign: 'center' }, button: { marginTop: 12, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 14, backgroundColor: '#D97791' }, buttonText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' } });
