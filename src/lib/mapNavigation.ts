export type TravelMode = 'Bicycle' | 'Walk' | 'Car' | 'Motorcycle';

export const TRAVEL_MODES: TravelMode[] = ['Bicycle', 'Walk', 'Car', 'Motorcycle'];

export function getMapboxProfile(mode: TravelMode) {
  switch (mode) {
    case 'Bicycle': return 'cycling' as const;
    case 'Walk': return 'walking' as const;
    case 'Car': return 'driving-traffic' as const;
    case 'Motorcycle': return 'driving' as const;
  }
}

export function isTravelMode(value: string | undefined): value is TravelMode {
  return TRAVEL_MODES.includes(value as TravelMode);
}
