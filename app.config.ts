import type { ConfigContext, ExpoConfig } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  plugins: [
    ...(config.plugins ?? []),
    [
      '@rnmapbox/maps',
      {
        RNMapboxMapsVersion: '11.33.0',
      },
    ],
    [
      '@rnmapbox/navigation',
      {
        RNMapboxNavigationVersion: '3.33.0',
        locationWhenInUsePermission: 'Between Us uses your location to guide you to your partner or a saved place.',
      },
    ],
    [
      'expo-location',
      {
        locationWhenInUsePermission: 'Between Us uses your location to show you and your partner on your shared map.',
        locationAlwaysAndWhenInUsePermission: 'Between Us shares your live location with your partner when you turn on background sharing.',
        isIosBackgroundLocationEnabled: true,
        isAndroidBackgroundLocationEnabled: true,
        isAndroidForegroundServiceEnabled: true,
      },
    ],
  ],
  extra: {
    ...config.extra,
    eas: {
      ...config.extra?.eas,
      projectId: process.env.EXPO_PUBLIC_EAS_PROJECT_ID ?? config.extra?.eas?.projectId,
    },
  },
} as ExpoConfig);
