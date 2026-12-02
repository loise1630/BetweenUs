# Live map and location sharing

The mobile map uses `react-native-maps` (Apple Maps on iOS and Google Maps on Android), `expo-location`, and Supabase Realtime. Location sharing is off until a member enables it. The foreground switch shares while Between Us is open; the separate background option requests the platform's Always/background permission and keeps publishing while the app is backgrounded. Turning sharing off stops both watchers and deletes that member's current location row.

## Project setup

1. Set `GOOGLE_MAPS_ANDROID_API_KEY` in the local build environment and in EAS for Android builds. Enable Maps SDK for Android and restrict the key to the app's Android package and signing certificate. iOS uses Apple Maps and does not need this key. Expo Go includes a map provider for development; store and development binaries need the app's own Android key.
2. Set `EXPO_PUBLIC_EAS_PROJECT_ID` and configure EAS Android FCM and iOS APNs credentials to enable remote notifications. The Supabase push function also needs its server secrets and a database webhook; see [the push delivery setup](supabase/functions/send-relationship-push/README.md).
3. Apply the database migration with the Supabase CLI after linking the intended project:

   ```sh
   npx supabase link --project-ref YOUR_PROJECT_REF
   npx supabase db push
   ```

4. Create a fresh native development build after installing the location and map packages. Background location is not supported in Expo Go; it requires a development or production build. Foreground map and location can be previewed in Expo Go.

The migration adds partner-scoped row-level security for current locations and saved places, plus realtime publication. Members can only write their own records; paired members can read each other's records. Location updates are shared approximately every 15 seconds while the map screen is open, or on the operating system's background schedule when the user enables background sharing. Background delivery is controlled by iOS and Android and can pause if the app is force-closed, the device loses location/network access, or the OS applies power limits. The map shows the timestamp of the partner's last received position.
