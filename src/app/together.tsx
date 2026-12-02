import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Screen, PressScale } from '../lib/ui';
import SharedBottomNav from '../components/SharedBottomNav';

const ITEMS = [
  { title: 'Date generator', note: 'Find an idea for your next date', icon: 'sparkles-outline' as const, tint: '#FFF0EB', color: '#E17C69', route: '/date-night' },
  { title: 'Little things', note: 'Save small gestures to make each other smile', icon: 'heart-outline' as const, tint: '#FEF0F3', color: '#E57991', route: '/little-things' },
  { title: 'Our bucket list', note: 'Collect the things you want to do together', icon: 'compass-outline' as const, tint: '#EAF6EE', color: '#70A982', route: '/bucket-list' },
];

export default function TogetherScreen() {
  return <Screen><View style={styles.screen}><ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
    <Text style={styles.kicker}>MADE FOR THE TWO OF YOU</Text><Text style={styles.title}>Together</Text><Text style={styles.subtitle}>Make room for more little moments, plans, and memories.</Text>
    <View style={styles.list}>{ITEMS.map((item) => <PressScale key={item.route} onPress={() => router.push(item.route as never)} style={styles.card} contentStyle={styles.cardContent}>
      <View style={[styles.icon, { backgroundColor: item.tint }]}><Ionicons name={item.icon} size={22} color={item.color} /></View><View style={styles.copy}><Text style={styles.cardTitle}>{item.title}</Text><Text style={styles.note}>{item.note}</Text></View><Ionicons name="chevron-forward" size={19} color="#B5AEB5" />
    </PressScale>)}</View>
  </ScrollView><SharedBottomNav /></View></Screen>;
}

const styles = StyleSheet.create({ screen: { flex: 1 }, content: { padding: 22, paddingBottom: 95 }, kicker: { marginTop: 14, color: '#E57991', fontSize: 9, fontWeight: '800', letterSpacing: 1.4 }, title: { marginTop: 7, color: '#30282D', fontSize: 28, fontWeight: '700' }, subtitle: { marginTop: 6, marginBottom: 22, color: '#8E7F87', fontSize: 13, lineHeight: 19 }, list: { gap: 12 }, card: { minHeight: 88, borderRadius: 20, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#F0E1E6' }, cardContent: { flex: 1, flexDirection: 'row', alignItems: 'center', padding: 14 }, icon: { width: 46, height: 46, borderRadius: 16, alignItems: 'center', justifyContent: 'center' }, copy: { flex: 1, marginHorizontal: 12 }, cardTitle: { color: '#342C31', fontSize: 14, fontWeight: '700', textTransform: 'capitalize' }, note: { marginTop: 4, color: '#92828A', fontSize: 11, lineHeight: 16 } });
