import { getAccountState } from './account';
import { supabase } from './supabase';

export type RelationshipPlace = {
  id: string;
  user_id: string;
  place_name: string;
  latitude: number;
  longitude: number;
  visited: boolean;
  notes: string;
  category: 'home' | 'school' | 'work' | 'other';
  created_at: string;
  visited_at: string | null;
};

async function getPairedUserId() {
  const account = await getAccountState();
  if (account.status !== 'paired' || !account.user_id || !account.couple_id) throw new Error('Pair your account to save shared places.');
  return account.user_id;
}

export async function getRelationshipPlaces() {
  await getPairedUserId();
  const { data, error } = await supabase.from('relationship_places')
    .select('id,user_id,place_name,latitude,longitude,visited,notes,category,created_at,visited_at')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as RelationshipPlace[];
}

export async function addRelationshipPlace(name: string, latitude: number, longitude: number, visited = false, notes = '', category: RelationshipPlace['category'] = 'other') {
  const placeName = name.trim();
  if (!placeName || placeName.length > 120) throw new Error('Enter a place name (up to 120 characters).');
  const userId = await getPairedUserId();
  const { data, error } = await supabase.from('relationship_places').insert({
    user_id: userId,
    place_name: placeName,
    latitude,
    longitude,
    visited,
    notes: notes.trim(),
    category,
    visited_at: visited ? new Date().toISOString() : null,
  }).select('id,user_id,place_name,latitude,longitude,visited,notes,category,created_at,visited_at').single();
  if (error) throw error;
  return data as RelationshipPlace;
}

export async function setRelationshipPlaceVisited(placeId: string, visited: boolean) {
  await getPairedUserId();
  const { error } = await supabase.from('relationship_places')
    .update({ visited, visited_at: visited ? new Date().toISOString() : null })
    .eq('id', placeId);
  if (error) throw error;
}

export async function subscribeRelationshipPlaces(onChange: () => void) {
  const userId = await getPairedUserId();
  const channel = supabase.channel(`relationship-places:${userId}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'relationship_places' }, onChange)
    .subscribe();
  return () => { void supabase.removeChannel(channel); };
}
