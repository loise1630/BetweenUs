import { getAccountState } from './account';
import { supabase } from './supabase';

export type SharedLocation = {
  user_id: string;
  latitude: number;
  longitude: number;
  accuracy: number | null;
  updated_at: string;
};

async function getCurrentAndPartner() {
  const account = await getAccountState();
  if (account.status !== 'paired' || !account.user_id || !account.couple_id) {
    throw new Error('Pair your account before sharing a location.');
  }
  const partner = account.members?.find((member) => member.user_id !== account.user_id);
  if (!partner) throw new Error('Your partner account was not found.');
  return { userId: account.user_id, partnerId: partner.user_id };
}

export async function getSharedLocations(): Promise<SharedLocation[]> {
  const { error, data } = await supabase
    .from('relationship_locations')
    .select('user_id,latitude,longitude,accuracy,updated_at');
  if (error) throw error;
  return (data ?? []) as SharedLocation[];
}

export async function publishMyLocation(latitude: number, longitude: number, accuracy: number | null) {
  const { userId } = await getCurrentAndPartner();
  const { error } = await supabase.from('relationship_locations').upsert({
    user_id: userId,
    latitude,
    longitude,
    accuracy,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'user_id' });
  if (error) throw error;
}

export async function stopSharingMyLocation() {
  const { userId } = await getCurrentAndPartner();
  const { error } = await supabase.from('relationship_locations').delete().eq('user_id', userId);
  if (error) throw error;
}

export async function subscribeSharedLocations(onChange: () => void) {
  const { userId, partnerId } = await getCurrentAndPartner();
  const channel = supabase.channel(`relationship-locations:${userId}:${partnerId}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'relationship_locations' }, onChange)
    .subscribe();
  return () => { void supabase.removeChannel(channel); };
}
