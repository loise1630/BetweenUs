import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import LiveMap from '../components/LiveMap';
import { useLiveLocationSharing } from '../hooks/use-live-location-sharing';
import { addRelationshipPlace } from '../lib/relationshipPlaces';
import type { RelationshipPlace } from '../lib/relationshipPlaces';

type EditAction = 'spot' | 'notes' | 'mark' | null;

export default function MapsScreen() {
  const { width, height } = useWindowDimensions();
  const location = useLiveLocationSharing();
  const [editing, setEditing] = useState(false);
  const [action, setAction] = useState<EditAction>(null);
  const [coordinate, setCoordinate] = useState<{ latitude: number; longitude: number } | null>(null);
  const [name, setName] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [category, setCategory] = useState<RelationshipPlace['category']>('other');

  async function saveSpot() {
    const placeName = name.trim() || (action === 'notes' ? 'Map note' : '');
    if (!coordinate || !placeName || (action === 'notes' && !notes.trim())) return;
    try {
      setSaving(true);
      await addRelationshipPlace(placeName, coordinate.latitude, coordinate.longitude, action === 'mark', action === 'notes' ? notes : '', category);
      setName(''); setNotes(''); setCoordinate(null); setAction(null); setEditing(false);
      Alert.alert(action === 'notes' ? 'Note saved' : 'Spot saved', 'Your update was added to the shared map.');
    } catch (error) {
      Alert.alert('Could not save spot', error instanceof Error ? error.message : 'Please try again.');
    } finally { setSaving(false); }
  }

  return <SafeAreaView style={styles.safe} edges={[]}>
    <View style={styles.mapWrap}>
      <LiveMap locations={location.locations} currentUserId={location.currentUserId} tracking={location.tracking} backgroundTracking={location.backgroundTracking} permissionGranted={location.permissionGranted} error={location.error} onEnableLocation={() => void location.enable()} onEnableBackground={() => void location.enableBackground()} onStopSharing={() => void location.disable()} mapHeight={height} expanded controls="map-editor" onToggleExpanded={() => router.back()} onMapPress={action ? (point) => setCoordinate(point) : undefined} />
      <Pressable style={styles.back} onPress={() => router.back()}><Ionicons name="chevron-back" size={23} color="#17182C" /></Pressable>
      <Pressable style={styles.edit} onPress={() => { setEditing((v) => !v); setAction(null); }}><Ionicons name={editing ? 'close' : 'create-outline'} size={19} color="#25233A" /><Text style={styles.editText}>{editing ? 'Done' : 'Edit'}</Text></Pressable>
      {editing ? <View style={[styles.menu, { width: Math.min(width - 36, 340) }]}>
        <Text style={styles.menuTitle}>Edit shared map</Text>
        <MenuRow icon="location-outline" title="Add Spot" onPress={() => { setAction('spot'); setCoordinate(null); }} />
        <MenuRow icon="document-text-outline" title="Add Notes" onPress={() => { setAction('notes'); setCoordinate(null); setName(''); setNotes(''); }} />
        <MenuRow icon="checkmark-circle-outline" title="Mark as" onPress={() => { setAction('mark'); setCoordinate(null); }} />
      </View> : null}
      {action ? <View style={styles.editor}><Text style={styles.editorTitle}>{action === 'spot' ? 'Add a spot' : action === 'mark' ? 'Mark a place' : 'Add a map note'}</Text><Text style={styles.editorHint}>{coordinate ? 'Location selected. Add a name and details.' : 'Tap a point on the map to select its location.'}</Text>{coordinate ? <><TextInput value={name} onChangeText={setName} placeholder={action === 'mark' ? 'Place name' : action === 'notes' ? 'Note title (optional)' : 'Spot name'} style={styles.input} />{action !== 'notes' ? <View style={styles.categoryRow}>{PLACE_CATEGORIES.map((item) => <Pressable key={item.id} onPress={() => setCategory(item.id)} style={[styles.category, category === item.id && styles.categorySelected]}><Ionicons name={item.icon} size={15} color={category === item.id ? '#FFFFFF' : '#675D78'} /><Text style={[styles.categoryText, category === item.id && styles.categoryTextSelected]}>{item.label}</Text></Pressable>)}</View> : null}{action === 'notes' ? <TextInput value={notes} onChangeText={setNotes} placeholder="Write a note for your partner…" multiline style={[styles.input, styles.notesInput]} /> : null}<Pressable disabled={(!name.trim() && action !== 'notes') || (action === 'notes' && !notes.trim()) || saving} onPress={() => void saveSpot()} style={styles.save}><Text style={styles.saveText}>{saving ? 'Saving…' : action === 'mark' ? 'Save as visited' : action === 'notes' ? 'Save Note' : 'Add Spot'}</Text></Pressable></> : null}<Pressable onPress={() => setAction(null)} style={styles.cancel}><Text style={styles.cancelText}>Cancel</Text></Pressable></View> : null}
    </View>
  </SafeAreaView>;
}

function MenuRow({ icon, title, onPress }: { icon: 'location-outline' | 'document-text-outline' | 'checkmark-circle-outline'; title: string; onPress: () => void }) {
  return <Pressable onPress={onPress} style={styles.menuRow}><Ionicons name={icon} size={20} color="#8057E8" /><Text style={styles.menuRowText}>{title}</Text><Ionicons name="chevron-forward" size={18} color="#A3A1B1" /></Pressable>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F3EFFF' }, mapWrap: { flex: 1, overflow: 'hidden', backgroundColor: '#F3EFFF' },
  back: { position: 'absolute', top: 48, left: 16, width: 42, height: 42, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.95)', alignItems: 'center', justifyContent: 'center', elevation: 4 },
  edit: { position: 'absolute', top: 48, right: 16, height: 42, paddingHorizontal: 14, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.96)', flexDirection: 'row', alignItems: 'center', gap: 6, elevation: 4 }, editText: { color: '#25233A', fontSize: 13, fontWeight: '700' },
  menu: { position: 'absolute', top: 98, right: 16, padding: 12, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.98)', elevation: 8 }, menuTitle: { color: '#25233A', fontSize: 15, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 5 }, menuRow: { minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 8, borderTopWidth: 1, borderTopColor: '#F0EDF5' }, menuRowText: { flex: 1, color: '#37354A', fontSize: 14, fontWeight: '600' },
  editor: { position: 'absolute', left: 16, right: 16, bottom: 24, padding: 17, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.98)', elevation: 8 }, editorTitle: { fontSize: 17, fontWeight: '700', color: '#25233A' }, editorHint: { marginTop: 5, marginBottom: 10, color: '#77758A', fontSize: 12 }, input: { minHeight: 44, paddingHorizontal: 13, borderRadius: 13, backgroundColor: '#F6F4FA', color: '#25233A' }, categoryRow: { flexDirection: 'row', gap: 6, marginTop: 8 }, category: { flex: 1, height: 36, borderRadius: 12, backgroundColor: '#F2F0F7', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 }, categorySelected: { backgroundColor: '#8057E8' }, categoryText: { color: '#675D78', fontSize: 10, fontWeight: '700' }, categoryTextSelected: { color: '#FFFFFF' }, notesInput: { minHeight: 95, paddingTop: 12, textAlignVertical: 'top' }, save: { height: 44, marginTop: 10, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: '#8057E8' }, saveText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' }, cancel: { alignSelf: 'center', padding: 9 }, cancelText: { color: '#77758A', fontSize: 12, fontWeight: '600' },
});

const PLACE_CATEGORIES: { id: RelationshipPlace['category']; label: string; icon: React.ComponentProps<typeof Ionicons>['name'] }[] = [
  { id: 'home', label: 'Home', icon: 'home-outline' },
  { id: 'school', label: 'School', icon: 'school-outline' },
  { id: 'work', label: 'Work', icon: 'briefcase-outline' },
  { id: 'other', label: 'Other', icon: 'location-outline' },
];
