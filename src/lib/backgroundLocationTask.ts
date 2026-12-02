import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import { publishMyLocation } from './locationSharing';

export const BACKGROUND_LOCATION_TASK = 'betweenus-background-location';

if (Platform.OS !== 'web' && !TaskManager.isTaskDefined(BACKGROUND_LOCATION_TASK)) {
  TaskManager.defineTask<{ locations: Location.LocationObject[] }>(
    BACKGROUND_LOCATION_TASK,
    async ({ data, error }) => {
      if (error || !data?.locations?.length) return;
      const location = data.locations[data.locations.length - 1];
      try {
        await publishMyLocation(
          location.coords.latitude,
          location.coords.longitude,
          location.coords.accuracy,
        );
      } catch (reason) {
        console.warn('Background location update could not be shared:', reason);
      }
    },
  );
}
