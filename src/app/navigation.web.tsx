import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

export default function NavigationScreen() {
  return <View style={styles.screen}><Text style={styles.title}>Navigation is available in the Between Us mobile app.</Text><Pressable onPress={() => router.back()} style={styles.button}><Text style={styles.buttonText}>Back to map</Text></Pressable></View>;
}

const styles = StyleSheet.create({ screen: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 28, backgroundColor: '#F5F2FF' }, title: { color: '#514E5D', fontSize: 15, textAlign: 'center' }, button: { paddingHorizontal: 20, paddingVertical: 11, borderRadius: 22, backgroundColor: '#3478F6' }, buttonText: { color: '#FFFFFF', fontWeight: '700' } });
