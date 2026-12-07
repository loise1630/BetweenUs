import { Ionicons } from '@expo/vector-icons';
import { router, usePathname } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

const ITEMS = [
  { route: '/notifications', icon: 'notifications' as const, label: 'Notifications' },
  { route: '/between-us', icon: 'people' as const, label: 'Between Us' },
  { route: '/dashboard', icon: 'home' as const, label: 'Home' },
  { route: '/settings', icon: 'settings' as const, label: 'Settings' },
];

export default function SharedBottomNav() {
  const pathname = usePathname();
  const { width } = useWindowDimensions();
  const selectedIndex = Math.max(0, ITEMS.findIndex((item) => pathname === item.route));
  const [slider] = useState(() => new Animated.Value(selectedIndex));
  const slotWidth = (width - 48) / ITEMS.length;
  useEffect(() => {
    Animated.spring(slider, { toValue: selectedIndex, useNativeDriver: true, speed: 20, bounciness: 5 }).start();
  }, [selectedIndex, slider]);
  const sliderX = slider.interpolate({ inputRange: [0, 3], outputRange: [0, slotWidth * 3] });
  return <View style={styles.bar}>
    <Animated.View pointerEvents="none" style={[styles.slider, { width: slotWidth, transform: [{ translateX: sliderX }] }]} />
    {ITEMS.map((item) => {
      const selected = pathname === item.route;
      return <Pressable key={item.route} onPress={() => { if (!selected) router.push(item.route as never); }} style={styles.item} accessibilityRole="button" accessibilityLabel={item.label} accessibilityState={{ selected }}>
        <View style={[styles.icon, selected && styles.selected]}><Ionicons name={item.icon} size={22} color={selected ? '#FFFFFF' : '#8D91AA'} /></View><Text style={[styles.label, selected && styles.activeLabel]}>{item.label}</Text>
      </Pressable>;
    })}
  </View>;
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', left: 14, right: 14, bottom: 8, minHeight: 76, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 40, backgroundColor: 'rgba(255,255,255,0.9)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.95)', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', shadowColor: '#5A4C9A', shadowOpacity: 0.12, shadowRadius: 15, shadowOffset: { width: 0, height: 4 }, elevation: 7 },
  slider: { position: 'absolute', left: 10, top: 7, bottom: 7, borderRadius: 30, backgroundColor: '#E8D9FF' },
  item: { flex: 1, minHeight: 60, alignItems: 'center', justifyContent: 'center', gap: 3, zIndex: 1 },
  icon: { width: 38, height: 30, alignItems: 'center', justifyContent: 'center' },
  label: { height: 17, color: '#8D91AA', fontSize: 11 }, activeLabel: { color: '#8057E8', fontWeight: '700' },
  selected: { backgroundColor: '#8851E8', borderRadius: 18 },
});
