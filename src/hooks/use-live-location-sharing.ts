import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { useCallback, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { getAccountState } from '../lib/account';
import { getSharedLocations, publishMyLocation, SharedLocation, stopSharingMyLocation, subscribeSharedLocations } from '../lib/locationSharing';
import { BACKGROUND_LOCATION_TASK } from '../lib/backgroundLocationTask';

export function useLiveLocationSharing() {
  const [locations, setLocations] = useState<SharedLocation[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string>();
  const [permissionGranted, setPermissionGranted] = useState(false);
  const [tracking, setTracking] = useState(false);
  const [backgroundTracking, setBackgroundTracking] = useState(false);
  const [error, setError] = useState('');
  const watch = useRef<Location.LocationSubscription | null>(null);
  const startWatching = useRef<(() => Promise<void>) | null>(null);

  const enable = useCallback(async () => {
    try {
      setError('');
      const permission = await Location.requestForegroundPermissionsAsync();
      const granted = permission.granted || permission.status === 'granted';
      setPermissionGranted(granted);
      if (!granted) {
        setError('Location permission is off. Allow it in your device settings to share your location.');
        return;
      }
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      await publishMyLocation(position.coords.latitude, position.coords.longitude, position.coords.accuracy);
      setLocations(await getSharedLocations());
      await startWatching.current?.();
    } catch (reason: any) {
      setError(reason?.message || 'Could not start location sharing. Please try again.');
    }
  }, []);

  const disable = useCallback(async () => {
    try {
      if (await Location.hasStartedLocationUpdatesAsync(BACKGROUND_LOCATION_TASK).catch(() => false)) {
        await Location.stopLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);
      }
      watch.current?.remove();
      watch.current = null;
      setTracking(false);
      setBackgroundTracking(false);
      await stopSharingMyLocation();
      setLocations((current) => current.filter((location) => location.user_id !== currentUserId));
      setError('');
    } catch (reason: any) {
      setTracking(false);
      setBackgroundTracking(false);
      setLocations((current) => current.filter((location) => location.user_id !== currentUserId));
      setError(reason?.message || 'Could not turn off location sharing.');
      Alert.alert('Could not stop sharing', reason?.message || 'Please try again.');
    }
  }, [currentUserId]);

  const enableBackground = useCallback(async () => {
    try {
      setError('');
      const permission = await Location.requestBackgroundPermissionsAsync();
      if (!permission.granted) {
        setError('Allow background location in device settings to keep sharing when the app is not open.');
        return;
      }
      if (!(await TaskManager.isAvailableAsync())) {
        setError('Background sharing needs an iOS or Android development build. Foreground sharing still works here.');
        return;
      }
      const alreadyStarted = await Location.hasStartedLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);
      if (!alreadyStarted) {
        await Location.startLocationUpdatesAsync(BACKGROUND_LOCATION_TASK, {
          accuracy: Location.Accuracy.Balanced,
          timeInterval: 60000,
          distanceInterval: 50,
          deferredUpdatesInterval: 60000,
          deferredUpdatesDistance: 50,
          pausesUpdatesAutomatically: true,
          showsBackgroundLocationIndicator: true,
          foregroundService: {
            notificationTitle: 'Between Us location sharing is on',
            notificationBody: 'Your partner can see your latest location. Tap to manage sharing.',
            notificationColor: '#D97791',
          },
        });
      }
      setBackgroundTracking(true);
      setTracking(true);
    } catch (reason: any) {
      setError(reason?.message || 'Could not enable background location sharing.');
    }
  }, []);

  useFocusEffect(useCallback(() => {
    let active = true;
    let ownerId: string | undefined;
    let unsubscribe: (() => void) | undefined;

    const start = async () => {
      if (watch.current) return;
      watch.current = await Location.watchPositionAsync({
        accuracy: Location.Accuracy.Balanced,
        timeInterval: 15000,
        distanceInterval: 25,
      }, (position) => {
        const next = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
        };
        setLocations((current) => ownerId ? [
          ...current.filter((location) => location.user_id !== ownerId),
          { user_id: ownerId, ...next, updated_at: new Date().toISOString() },
        ] : current);
        void publishMyLocation(next.latitude, next.longitude, next.accuracy).catch((reason) => {
          console.warn('Could not publish a live location update:', reason);
        });
      });
      if (!active) {
        watch.current.remove();
        watch.current = null;
        return;
      }
      setTracking(true);
    };
    startWatching.current = start;

    const load = async () => {
      try {
        const [account, permission, shared] = await Promise.all([
          getAccountState(),
          Location.getForegroundPermissionsAsync(),
          getSharedLocations(),
        ]);
        if (!active) return;
        ownerId = account.user_id;
        setCurrentUserId(account.user_id);
        setPermissionGranted(permission.granted || permission.status === 'granted');
        setLocations(shared);
        const hasMyLocation = shared.some((location) => location.user_id === account.user_id);
        const hasBackgroundTask = await Location.hasStartedLocationUpdatesAsync(BACKGROUND_LOCATION_TASK).catch(() => false);
        setBackgroundTracking(hasBackgroundTask);
        if (hasMyLocation && (permission.granted || permission.status === 'granted')) await start();
        setError('');
      } catch (reason: any) {
        if (active) setError(reason?.message || 'Location sharing is not ready.');
      }
    };

    void load();
    void subscribeSharedLocations(() => {
      void getSharedLocations().then((shared) => { if (active) setLocations(shared); })
        .catch((reason) => console.warn('Could not refresh shared locations:', reason));
    }).then((stop) => { if (active) unsubscribe = stop; else stop(); })
      .catch((reason) => { if (active) setError(reason?.message || 'Live updates are unavailable.'); });

    return () => {
      active = false;
      unsubscribe?.();
      watch.current?.remove();
      watch.current = null;
      startWatching.current = null;
      setTracking(false);
      setBackgroundTracking(false);
    };
  }, []));

  return { locations, currentUserId, permissionGranted, tracking, backgroundTracking, error, enable, enableBackground, disable };
}
