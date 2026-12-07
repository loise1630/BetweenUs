# Live map and location sharing

The mobile map uses `@rnmapbox/maps`, `@rnmapbox/navigation`, `expo-location`, and Supabase Realtime. Directions and turn-by-turn navigation stay inside Between Us. Bicycle, walking, car, and motorcycle selections choose Mapbox cycling, walking, driving-traffic, and driving routes respectively; Mapbox does not provide a motorcycle-specific profile, so motorcycle uses its driving profile. Mapbox navigation requests may be billed separately from map display.

Location sharing is off until a member enables it. The foreground switch shares while Between Us is open; the separate background option requests the platform's Always/background permission and keeps publishing while the app is backgrounded. Turning sharing off stops both watchers and deletes that member's current location row.

## Project setup

1. Set `EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN` to a Mapbox public access token (`pk...`) in `.env`. Mapbox native maps require a development or production build and do not run in Expo Go.
2. Set `EXPO_PUBLIC_EAS_PROJECT_ID` and configure EAS Android FCM and iOS APNs credentials to enable remote notifications. The Supabase push function also needs its server secrets and a database webhook; see [the push delivery setup](supabase/functions/send-relationship-push/README.md).
3. Apply the database migration with the Supabase CLI after linking the intended project:

   ```sh
   npx supabase link --project-ref YOUR_PROJECT_REF
   npx supabase db push
   ```

4. Create a fresh native build after installing the location and Mapbox packages. Background location and Mapbox are not supported in Expo Go; they require a development or production build.

The migration adds partner-scoped row-level security for current locations and saved places, plus realtime publication. Members can only write their own records; paired members can read each other's records. Location updates are shared approximately every 15 seconds while the map screen is open, or on the operating system's background schedule when the user enables background sharing. Background delivery is controlled by iOS and Android and can pause if the app is force-closed, the device loses location/network access, or the OS applies power limits. The map shows the timestamp of the partner's last received position.

The migration `202612080001_relationship_place_notes.sql` adds shared notes to saved map pins. Apply the migrations before testing shared saved places and notes on both partner accounts.
