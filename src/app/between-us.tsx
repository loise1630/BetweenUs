import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import SharedBottomNav from '../components/SharedBottomNav';

const communication = [
  { title: 'Unsaid', icon: 'chatbubble-ellipses' as const, tint: '#FFD5E5', route: '/unsaid' },
  { title: 'Want', icon: 'people' as const, tint: '#D9CCF6', route: '/want' },
  { title: 'Messages', icon: 'heart' as const, tint: '#F8CFD8', route: '/messages' },
];
const quickLinks = [
  { title: 'Open When', icon: 'mail' as const, tint: '#F4DDF7', route: '/open-when' },
  { title: 'Ask Me', icon: 'help' as const, tint: '#EDF2E6', route: '/check-in' },
  { title: 'Calendar', icon: 'calendar' as const, tint: '#FFE7E5', route: '/couple' },
];
const together = [
  { title: 'Date Generator', icon: 'rose' as const, tint: '#FFDCE8', route: '/date-night' },
  { title: 'Maps', icon: 'map' as const, tint: '#E1DFFF', route: '/maps' },
  { title: 'Our Bucket List', icon: 'clipboard' as const, tint: '#F7D5DC', route: '/bucket-list' },
];

export default function BetweenUsScreen() {
  return <SafeAreaView style={styles.safe} edges={['top']}><View style={styles.screen}>
    <View pointerEvents="none" style={styles.glowA} /><View pointerEvents="none" style={styles.glowB} />
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.header}><View><Text style={styles.title}>Between Us</Text><Text style={styles.subtitle}>Our little communication</Text></View><Pressable onPress={() => router.push('/settings')} style={styles.settings}><Ionicons name="settings" size={23} color="#85899F" /></Pressable></View>
      <View style={styles.featureRow}>{communication.map((item) => <Feature key={item.title} {...item} large />)}</View>
      <View style={[styles.featureRow, styles.quickRow]}>{quickLinks.map((item) => <Feature key={item.title} {...item} />)}</View>
      <View style={styles.sectionHeading}><Ionicons name="sparkles" size={24} color="#8057E8" /><View><Text style={styles.sectionTitle}>Together</Text><Text style={styles.subtitle}>Our experiences together</Text></View></View>
      <View style={styles.featureRow}>{together.map((item) => <Feature key={item.title} {...item} large />)}</View>
      <Pressable style={styles.mapCard} onPress={() => router.push('/maps')}>
        <View style={styles.mapHeader}><Ionicons name="location" size={25} color="#8057E8" /><View style={styles.mapCopy}><Text style={styles.mapTitle}>Maps</Text><Text style={styles.mapSubtitle}>Plan, mark, and share your memories together!</Text></View><Ionicons name="chevron-forward" size={23} color="#9A9CAE" /></View>
        <View style={styles.mapPreview}><View style={styles.roadOne} /><View style={styles.roadTwo} /><View style={styles.park} /><View style={styles.mapCenter}><Ionicons name="map" size={32} color="#8057E8" /></View><View style={styles.openMaps}><Ionicons name="map" size={17} color="#8057E8" /><Text style={styles.openMapsText}>Open Maps</Text></View></View>
      </Pressable>
    </ScrollView>
    <SharedBottomNav />
  </View></SafeAreaView>;
}

function Feature({ title, icon, tint, route, large = false }: { title: string; icon: React.ComponentProps<typeof Ionicons>['name']; tint: string; route: string; large?: boolean }) {
  return <Pressable onPress={() => router.push(route as never)} style={({ pressed }) => [styles.feature, large && styles.largeFeature, pressed && styles.featurePressed]}>
    <View style={[styles.art, large && styles.largeArt, { backgroundColor: tint }]}><View style={styles.iconHalo}><Ionicons name={icon} size={large ? 45 : 32} color="#A65F91" /></View></View><Text numberOfLines={1} style={styles.featureTitle}>{title}</Text>
  </Pressable>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F2EEFF' }, screen: { flex: 1, backgroundColor: '#F5F2FF' }, content: { paddingHorizontal: 15, paddingTop: 20, paddingBottom: 110 },
  glowA: { position: 'absolute', width: 360, height: 360, borderRadius: 200, top: -220, left: -90, backgroundColor: '#E5D6FF', opacity: 0.55 }, glowB: { position: 'absolute', width: 340, height: 340, borderRadius: 180, bottom: 40, right: -210, backgroundColor: '#E8D7FF', opacity: 0.55 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 25, paddingHorizontal: 4 }, title: { color: '#171A46', fontSize: 25, fontWeight: '800' }, subtitle: { marginTop: 4, color: '#70758E', fontSize: 13 }, settings: { width: 48, height: 48, borderRadius: 25, backgroundColor: 'rgba(255,255,255,0.8)', alignItems: 'center', justifyContent: 'center', elevation: 2 },
  featureRow: { flexDirection: 'row', gap: 9 }, quickRow: { marginTop: 15 }, feature: { flex: 1, height: 112, padding: 7, borderRadius: 25, backgroundColor: 'rgba(255,255,255,0.86)', alignItems: 'center', justifyContent: 'flex-end', elevation: 2, shadowColor: '#6954A0', shadowOpacity: 0.1, shadowRadius: 11, shadowOffset: { width: 0, height: 5 } }, largeFeature: { height: 158 }, featurePressed: { opacity: 0.86, transform: [{ scale: 0.97 }] }, art: { width: '100%', height: 58, borderRadius: 22, alignItems: 'center', justifyContent: 'center' }, largeArt: { height: 112 }, iconHalo: { width: 68, height: 68, borderRadius: 36, backgroundColor: 'rgba(255,255,255,0.42)', alignItems: 'center', justifyContent: 'center' }, featureTitle: { color: '#60677F', fontSize: 11, fontWeight: '700', marginTop: 6, marginBottom: 2 },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 25, marginBottom: 15, paddingHorizontal: 5 }, sectionTitle: { color: '#171A46', fontSize: 19, fontWeight: '800' }, mapCard: { marginTop: 22, padding: 14, borderRadius: 28, backgroundColor: 'rgba(255,255,255,0.82)', elevation: 3 }, mapHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 }, mapCopy: { flex: 1 }, mapTitle: { color: '#171A46', fontSize: 16, fontWeight: '700' }, mapSubtitle: { color: '#747A92', fontSize: 11, marginTop: 3 }, mapPreview: { height: 130, overflow: 'hidden', borderRadius: 22, backgroundColor: '#F1ECEB', justifyContent: 'center', alignItems: 'center' }, roadOne: { position: 'absolute', width: '130%', height: 18, backgroundColor: '#FFFFFF', transform: [{ rotate: '-18deg' }] }, roadTwo: { position: 'absolute', width: '130%', height: 14, backgroundColor: '#FFFFFF', transform: [{ rotate: '35deg' }] }, park: { position: 'absolute', width: 110, height: 70, borderRadius: 30, right: 20, top: 10, backgroundColor: '#D9EDCE' }, mapCenter: { width: 58, height: 58, borderRadius: 30, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.88)' }, openMaps: { position: 'absolute', right: 10, bottom: 10, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, backgroundColor: '#FFFFFF' }, openMapsText: { color: '#8057E8', fontSize: 11, fontWeight: '700' },
});
