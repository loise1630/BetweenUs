import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View, Pressable, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import LiveMap from '../components/LiveMap';
import { useLiveLocationSharing } from '../hooks/use-live-location-sharing';
import { getAccountState } from '../lib/account';
import { RelationshipNotification, getRelationshipNotifications, subscribeRelationshipNotifications } from '../lib/relationshipData';
import { PartnerMessage, getPartnerMessages, subscribePartnerMessages } from '../lib/partnerMessages';

function ago(value?: string) {
  if (!value) return '';
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60_000));
  return minutes < 1 ? 'just now' : minutes < 60 ? `${minutes}m ago` : `${Math.floor(minutes / 60)}h ago`;
}

function UpdateCard({ icon, title, subtitle, time, color, badge, onPress }: { icon: 'notifications-outline' | 'chatbubble-outline'; title: string; subtitle: string; time: string; color: string; badge: number; onPress: () => void }) {
  return <Pressable onPress={onPress} style={({ pressed }) => [styles.updateCard, pressed && { opacity: 0.8 }]}>
    <View style={[styles.updateIcon, { backgroundColor: color }]}><Ionicons name={icon} size={21} color={icon.startsWith('notifications') ? '#FFFFFF' : '#C94F65'} />{badge > 0 ? <View style={styles.badge}><Text style={styles.badgeText}>{badge > 9 ? '9+' : badge}</Text></View> : null}</View>
    <View style={styles.updateCopy}><Text style={styles.updateTitle}>{title}</Text><Text numberOfLines={1} style={styles.updateSubtitle}>{subtitle}</Text><Text style={styles.time}>{time}</Text></View>
    <Ionicons name="chevron-forward" size={25} color="#C5C4C6" />
  </Pressable>;
}

export default function DashboardScreen() {
  const { width, height } = useWindowDimensions();
  const mapHeight = Math.min(width * 0.67, height * 0.41);
  const location = useLiveLocationSharing();
  const [partnerId, setPartnerId] = useState<string>();
  const [notification, setNotification] = useState<RelationshipNotification | null>(null);
  const [message, setMessage] = useState<PartnerMessage | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const loadUpdates = useCallback(async () => {
    try {
      const [account, notifications, messages] = await Promise.all([
        getAccountState(), getRelationshipNotifications(), getPartnerMessages(),
      ]);
      const pairedId = account.members?.find((member) => member.user_id !== account.user_id)?.user_id;
      setPartnerId(pairedId);
      setNotification(notifications.find((item) => item.actor_id === pairedId) ?? null);
      setUnreadCount(notifications.filter((item) => item.actor_id === pairedId && !item.read_at).length);
      setMessage(messages.find((item) => item.sender_id === pairedId) ?? null);
    } catch (error) {
      console.warn('Could not load dashboard updates:', error);
    }
  }, []);
  const notificationText = notification ? ({
    message: 'Your partner sent a message',
    reply: 'Your partner replied to you',
    shared_checkin: 'Your partner shared a check-in',
    shared_want: 'Your partner added a want',
    shared_entry: 'Your partner added to Between Us',
    shared_place: 'Your partner saved a place',
  }[notification.kind]) : 'No new updates';
  useFocusEffect(useCallback(() => {
    let active = true;
    let stopNotifications: (() => void) | undefined;
    let stopMessages: (() => void) | undefined;
    void loadUpdates();
    void subscribeRelationshipNotifications(() => { if (active) void loadUpdates(); })
      .then((stop) => { if (active) stopNotifications = stop; else stop(); })
      .catch((error) => console.warn('Dashboard notification updates are unavailable:', error));
    void subscribePartnerMessages(() => { if (active) void loadUpdates(); })
      .then((stop) => { if (active) stopMessages = stop; else stop(); })
      .catch((error) => console.warn('Dashboard message updates are unavailable:', error));
    return () => { active = false; stopNotifications?.(); stopMessages?.(); };
  }, [loadUpdates]));

  return <SafeAreaView style={styles.safe} edges={['top']}><View style={styles.wrap}>
    <View pointerEvents="none" style={styles.glowOne} /><View pointerEvents="none" style={styles.glowTwo} />
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <LiveMap locations={location.locations} currentUserId={location.currentUserId} tracking={location.tracking} backgroundTracking={location.backgroundTracking} permissionGranted={location.permissionGranted} error={location.error} onEnableLocation={() => void location.enable()} onEnableBackground={() => void location.enableBackground()} onStopSharing={() => void location.disable()} onOpenDirections={() => { const target = location.locations.find((item) => item.user_id !== location.currentUserId); if (target) router.push({ pathname: '/navigation', params: { latitude: String(target.latitude), longitude: String(target.longitude), destinationName: 'Your partner', mode: 'Bicycle' } } as unknown as import('expo-router').Href); }} mapHeight={mapHeight} onToggleExpanded={() => router.push('/map-details')} onOpenPlaces={() => router.push('/our-places')} />
      <View style={styles.sectionHeader}><View style={styles.sectionLabel}><Ionicons name="notifications-outline" size={25} color="#171A46" /><Text style={styles.sectionTitle}>Notification</Text></View><Pressable onPress={() => router.push('/notifications')} style={styles.seeAll}><Text style={styles.seeAllText}>See all</Text><Ionicons name="chevron-forward" size={22} color="#8057E8" /></Pressable></View>
      <View style={styles.updates}>
        <UpdateCard icon="notifications-outline" title={notification ? 'New notification' : 'New notification'} subtitle={notification ? notificationText : 'From your partner'} time={ago(notification?.created_at) || '2m ago'} color="#D9E7FF" badge={unreadCount} onPress={() => router.push('/notifications')} />
        <UpdateCard icon="notifications-outline" title="Message" subtitle={message && message.sender_id === partnerId ? message.body : 'No new messages'} time={message ? ago(message.created_at) : ''} color="#FAD9E0" badge={message && message.sender_id === partnerId && !message.read_at ? 1 : 0} onPress={() => router.push('/messages')} />
      </View>
      <View style={styles.highlightHeading}><Ionicons name="sparkles" size={22} color="#8057E8" /><Text style={styles.sectionTitle}>Highlight</Text></View>
      <Text style={styles.hint}>Your partner&apos;s pinned message</Text>
      <Pressable onPress={() => router.push('/messages')} style={styles.highlight} accessibilityRole="button" accessibilityLabel="Open your messages">
        {message ? <Text numberOfLines={4} style={styles.highlightText}>{message.body}</Text> : <View style={styles.emptyHighlight}><Text style={styles.emptyTitle}>No pinned message yet ♡</Text><Text style={styles.emptyHint}>Pin something special!</Text></View>}
        <Ionicons name="heart" size={48} color="#C684EF" style={styles.highlightHeart} />
      </Pressable>
    </ScrollView>
  </View></SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F5F2FF' }, wrap: { flex: 1, backgroundColor: '#F4F2FF' }, content: { paddingHorizontal: 14, paddingTop: 3, paddingBottom: 104 },
  glowOne: { position: 'absolute', width: 330, height: 330, borderRadius: 180, backgroundColor: '#E4D5FF', opacity: 0.42, top: -160, left: -100 }, glowTwo: { position: 'absolute', width: 260, height: 260, borderRadius: 140, backgroundColor: '#EDD9FF', opacity: 0.38, bottom: 20, right: -120 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 22, marginBottom: 10 }, sectionLabel: { flexDirection: 'row', alignItems: 'center', gap: 14 }, sectionTitle: { color: '#171A46', fontSize: 18, fontWeight: '700' }, seeAll: { flexDirection: 'row', alignItems: 'center', gap: 4 }, seeAllText: { color: '#8057E8', fontSize: 15, fontWeight: '600' }, updates: { gap: 12 },
  updateCard: { height: 88, paddingHorizontal: 14, borderRadius: 26, flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.88)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.9)', shadowColor: '#5A4C9A', shadowOpacity: 0.1, shadowRadius: 12, shadowOffset: { width: 0, height: 5 }, elevation: 3 },
  updateIcon: { width: 50, height: 50, borderRadius: 26, alignItems: 'center', justifyContent: 'center' }, badge: { position: 'absolute', right: -4, top: -3, width: 22, height: 22, borderRadius: 12, backgroundColor: '#E72E45', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#FFFFFF' }, badgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  updateCopy: { flex: 1, marginLeft: 13 }, updateTitle: { color: '#15172D', fontSize: 16, fontWeight: '700' }, updateSubtitle: { marginTop: 2, color: '#6F718A', fontSize: 13 }, time: { marginTop: 1, color: '#9698AA', fontSize: 11 },
  highlightHeading: { marginTop: 22, flexDirection: 'row', alignItems: 'center', gap: 12 }, hint: { marginLeft: 34, marginTop: 3, color: '#666A87', fontSize: 13 }, highlight: { position: 'relative', overflow: 'hidden', marginTop: 14, height: 128, padding: 16, borderRadius: 30, backgroundColor: 'rgba(255,255,255,0.66)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.95)', shadowColor: '#6B55A8', shadowOpacity: 0.12, shadowRadius: 14, shadowOffset: { width: 0, height: 5 }, elevation: 3, justifyContent: 'center' }, highlightText: { color: '#51434A', fontSize: 14, lineHeight: 20 }, emptyHighlight: { alignItems: 'center', marginRight: 34 }, emptyTitle: { color: '#74758E', fontSize: 16 }, emptyHint: { marginTop: 7, color: '#9293A9', fontSize: 13 }, highlightHeart: { position: 'absolute', right: 22, top: 32 },
});
