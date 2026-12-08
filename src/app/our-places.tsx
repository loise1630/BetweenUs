import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import LiveMap from '../components/LiveMap';
import { useLiveLocationSharing } from '../hooks/use-live-location-sharing';
import { addRelationshipPlace, getRelationshipPlaces, RelationshipPlace, setRelationshipPlaceVisited, subscribeRelationshipPlaces } from '../lib/relationshipPlaces';

type PlaceView = 'saved' | 'history' | 'date';

export default function OurPlacesScreen() {
  const location = useLiveLocationSharing();
  const [places, setPlaces] = useState<RelationshipPlace[]>([]);
  const [draft, setDraft] = useState('');
  const [placeNotes, setPlaceNotes] = useState('');
  const [coordinate, setCoordinate] = useState<{ latitude: number; longitude: number } | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [placeView, setPlaceView] = useState<PlaceView>('saved');
  const [selectedDatePlace, setSelectedDatePlace] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [category, setCategory] = useState<RelationshipPlace['category']>('other');

  const loadPlaces = useCallback(async () => {
    try {
      const sharedPlaces = await getRelationshipPlaces();
      setPlaces(sharedPlaces);
    } catch (error: any) {
      Alert.alert('Could not load places', error?.message || 'Apply the location and places database migration, then try again.');
    }
  }, []);

  useFocusEffect(useCallback(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;
    void loadPlaces();
    void subscribeRelationshipPlaces(() => { if (active) void loadPlaces(); })
      .then((stop) => { if (active) unsubscribe = stop; else stop(); })
      .catch((error) => console.warn('Live place updates are unavailable:', error));
    return () => { active = false; unsubscribe?.(); };
  }, [loadPlaces]));

  async function savePlace() {
    if (!draft.trim()) {
      Alert.alert('Name this place', 'Enter a name for the place you selected on the map.');
      return;
    }
    if (!coordinate) {
      Alert.alert('Choose a spot on the map', 'Tap the map to set this place’s location.');
      return;
    }
    try {
      setSaving(true);
      const place = await addRelationshipPlace(draft, coordinate.latitude, coordinate.longitude, false, placeNotes, category);
      setPlaces((current) => [place, ...current]);
      setDraft('');
      setPlaceNotes('');
      setCoordinate(null);
      setShowAdd(false);
    } catch (error: any) {
      Alert.alert('Could not save place', error?.message || 'Please try again.');
    } finally {
      setSaving(false);
    }
  }

  async function markVisited(place: RelationshipPlace) {
    try {
      await setRelationshipPlaceVisited(place.id, true);
      setPlaces((current) => current.map((item) => item.id === place.id ? { ...item, visited: true, visited_at: new Date().toISOString() } : item));
    } catch (error: any) {
      Alert.alert('Could not update place', error?.message || 'Please try again.');
    }
  }

  const visiblePlaces = placeView === 'history' ? places.filter((place) => place.visited) : places;

  return <SafeAreaView style={styles.safe} edges={['top']}><View style={styles.screen}>
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Text style={styles.kicker}>YOUR SHARED MAP</Text>
      <Text style={styles.title}>Our places</Text>
      <Text style={styles.subtitle}>Places you want to visit, and the memories you have made.</Text>

      <LiveMap
        locations={location.locations}
        places={places}
        currentUserId={location.currentUserId}
        tracking={location.tracking}
        backgroundTracking={location.backgroundTracking}
        permissionGranted={location.permissionGranted}
        error={location.error}
        onEnableLocation={() => void location.enable()}
        onEnableBackground={() => void location.enableBackground()}
        onStopSharing={() => void location.disable()}
        onOpenDirections={() => { const target = location.locations.find((item) => item.user_id !== location.currentUserId); if (target) router.push({ pathname: '/navigation', params: { latitude: String(target.latitude), longitude: String(target.longitude), destinationName: 'Your partner', mode: 'Bicycle' } } as unknown as import('expo-router').Href); }}
        onMapPress={(next: { latitude: number; longitude: number }) => { setCoordinate(next); setShowAdd(true); setPlaceView('saved'); }}
      />

      <View style={styles.actions}>
        <Action title="Add Place" icon="add" primary onPress={() => { setShowAdd((value) => !value); setPlaceView('saved'); }} />
        <Action title="Place History" icon="time-outline" onPress={() => setPlaceView('history')} />
        <Action title="View Places" icon="map-outline" onPress={() => setPlaceView('saved')} />
        <Action title="Date Night" icon="sparkles-outline" onPress={() => setPlaceView('date')} />
      </View>

      {showAdd ? <View style={styles.form}>
        <Text style={styles.formTitle}>Add a place you want to visit</Text>
        <Text style={styles.formHint}>{coordinate ? 'Map location selected. Add a name and save it.' : 'Tap anywhere on the map to choose the place location.'}</Text>
        <View style={styles.categoryRow}>{PLACE_CATEGORIES.map((item) => <Pressable key={item.id} onPress={() => setCategory(item.id)} style={[styles.category, category === item.id && styles.categorySelected]}><Ionicons name={item.icon} size={15} color={category === item.id ? '#FFFFFF' : '#A85C73'} /><Text style={[styles.categoryText, category === item.id && styles.categoryTextSelected]}>{item.label}</Text></Pressable>)}</View>
        <View style={styles.inputRow}>
          <TextInput value={draft} onChangeText={setDraft} maxLength={120} placeholder="Place name" placeholderTextColor="#A49AA1" style={styles.input} returnKeyType="done" onSubmitEditing={() => void savePlace()} />
          <Pressable disabled={saving} onPress={() => void savePlace()} style={styles.save} accessibilityRole="button" accessibilityLabel="Save place"><Ionicons name={saving ? 'hourglass-outline' : 'checkmark'} size={20} color="#FFFFFF" /></Pressable>
        </View>
        <TextInput value={placeNotes} onChangeText={setPlaceNotes} maxLength={500} placeholder="Add a note for your partner (optional)" placeholderTextColor="#A49AA1" style={[styles.input, styles.notesInput]} multiline />
      </View> : null}

      {placeView === 'date' ? <View style={styles.form}>
        <Text style={styles.formTitle}>Pick a place for date night</Text>
        {places.length ? places.map((place) => <Pressable key={place.id} onPress={() => setSelectedDatePlace(place.id)} style={styles.placeRow}>
          <Ionicons name={selectedDatePlace === place.id ? 'checkmark-circle' : 'location-outline'} size={19} color="#C86984" />
          <Text style={styles.placeName}>{place.place_name}</Text>
        </Pressable>) : <Text style={styles.emptyText}>Save a place first, or generate an idea without one.</Text>}
        {selectedDatePlace ? <Text style={styles.selectedText}>Place selected for your next date</Text> : null}
        <Pressable onPress={() => router.push('/date-night')} style={styles.dateButton}><Ionicons name="sparkles-outline" size={17} color="#FFFFFF" /><Text style={styles.dateButtonText}>Generate a date idea</Text></Pressable>
      </View> : null}

      <Text style={styles.section}>{placeView === 'history' ? 'Place History' : 'All saved places'}</Text>
      {visiblePlaces.length ? visiblePlaces.map((place) => <View key={place.id} style={styles.placeRow}>
        <Ionicons name={place.visited ? 'checkmark-circle-outline' : placeIcon(place)} size={20} color="#C86984" />
        <View style={styles.placeCopy}><Text style={styles.placeName}>{place.place_name}</Text>{place.notes ? <Text style={styles.placeNote}>{place.notes}</Text> : null}</View>
        {!place.visited ? <Pressable onPress={() => void markVisited(place)} style={styles.visitedButton}><Text style={styles.visitedText}>Been here</Text></Pressable> : null}
      </View>) : <View style={styles.empty}><Ionicons name={placeView === 'history' ? 'time-outline' : 'heart-outline'} size={22} color="#D78CA0" /><Text style={styles.emptyText}>{placeView === 'history' ? 'Places you have visited together will appear here.' : 'Tap Add Place, then choose a spot on the map.'}</Text></View>}
    </ScrollView>
  </View></SafeAreaView>;
}

function Action({ title, icon, primary, onPress }: { title: string; icon: React.ComponentProps<typeof Ionicons>['name']; primary?: boolean; onPress: () => void }) {
  return <Pressable onPress={onPress} style={[styles.action, primary && styles.primary]}><Ionicons name={icon} size={17} color={primary ? '#FFFFFF' : '#C86984'} /><Text style={[styles.actionText, primary && styles.primaryText]}>{title}</Text></Pressable>;
}

const PLACE_CATEGORIES: { id: RelationshipPlace['category']; label: string; icon: React.ComponentProps<typeof Ionicons>['name'] }[] = [
  { id: 'home', label: 'Home', icon: 'home-outline' }, { id: 'school', label: 'School', icon: 'school-outline' },
  { id: 'work', label: 'Work', icon: 'briefcase-outline' }, { id: 'other', label: 'Other', icon: 'location-outline' },
];

function placeIcon(place: RelationshipPlace): React.ComponentProps<typeof Ionicons>['name'] {
  const name = place.place_name.toLowerCase();
  if (/airport|naia|terminal/.test(name)) return 'airplane-outline';
  if (/school|university|college|academy|campus/.test(name)) return 'school-outline';
  if (/mall|shopping center|shopping centre/.test(name)) return 'storefront-outline';
  if (place.category === 'home') return 'home-outline';
  if (place.category === 'school') return 'school-outline';
  if (place.category === 'work') return 'briefcase-outline';
  return 'location-outline';
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FFF8FC' }, screen: { flex: 1 }, content: { padding: 16, paddingBottom: 95 },
  kicker: { marginTop: 5, color: '#C86984', fontSize: 9, fontWeight: '800', letterSpacing: 1.4 }, title: { marginTop: 6, color: '#30282D', fontSize: 27, fontWeight: '700' }, subtitle: { marginTop: 5, marginBottom: 14, color: '#8E7F87', fontSize: 12, lineHeight: 18 },
  actions: { marginTop: 14, flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, action: { minHeight: 40, paddingHorizontal: 10, borderRadius: 14, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#F0E1E6', flexDirection: 'row', alignItems: 'center', gap: 4 }, actionText: { color: '#51434A', fontSize: 10, fontWeight: '600' }, primary: { backgroundColor: '#D97791', borderColor: '#D97791' }, primaryText: { color: '#FFFFFF' },
  form: { marginTop: 13, padding: 13, borderRadius: 16, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#F0E1E6' }, formTitle: { color: '#342C31', fontSize: 12, fontWeight: '700' }, formHint: { marginTop: 4, color: '#92828A', fontSize: 10, lineHeight: 15 }, categoryRow: { flexDirection: 'row', gap: 6, marginTop: 9 }, category: { flex: 1, height: 34, borderRadius: 11, backgroundColor: '#FFF3F6', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 }, categorySelected: { backgroundColor: '#D97791' }, categoryText: { color: '#A85C73', fontSize: 10, fontWeight: '700' }, categoryTextSelected: { color: '#FFFFFF' }, inputRow: { marginTop: 9, flexDirection: 'row', gap: 8 }, input: { flex: 1, height: 42, paddingHorizontal: 12, borderRadius: 12, backgroundColor: '#FFF9FB', borderWidth: 1, borderColor: '#F0E1E6', fontSize: 12, color: '#342C31' }, notesInput: { marginTop: 8, minHeight: 60, paddingTop: 10, textAlignVertical: 'top' }, save: { width: 42, height: 42, borderRadius: 13, backgroundColor: '#D97791', alignItems: 'center', justifyContent: 'center' },
  section: { marginTop: 18, marginBottom: 8, color: '#342C31', fontSize: 13, fontWeight: '700' }, placeRow: { minHeight: 48, marginBottom: 7, paddingHorizontal: 13, borderRadius: 14, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#F0E1E6', flexDirection: 'row', alignItems: 'center', gap: 9 }, placeCopy: { flex: 1, paddingVertical: 8 }, placeName: { color: '#51434A', fontSize: 12, fontWeight: '600' }, placeNote: { marginTop: 2, color: '#92828A', fontSize: 10, lineHeight: 14 }, visitedButton: { paddingHorizontal: 9, paddingVertical: 6, borderRadius: 11, backgroundColor: '#FFF0F4' }, visitedText: { color: '#B65770', fontSize: 9, fontWeight: '700' }, selectedText: { marginTop: 4, color: '#B65770', fontSize: 10, fontWeight: '600' },
  empty: { minHeight: 72, paddingHorizontal: 15, borderRadius: 16, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#F0E1E6', flexDirection: 'row', alignItems: 'center', gap: 10 }, emptyText: { flex: 1, color: '#92828A', fontSize: 11, lineHeight: 16 }, dateButton: { minHeight: 40, marginTop: 10, alignSelf: 'flex-start', paddingHorizontal: 12, borderRadius: 13, backgroundColor: '#D97791', flexDirection: 'row', alignItems: 'center', gap: 5 }, dateButtonText: { color: '#FFFFFF', fontSize: 10, fontWeight: '700' },
});
