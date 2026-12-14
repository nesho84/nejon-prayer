import { Translations } from '@/types/language.types';
import { Cords, LocationData, TimeZone } from '@/types/location.types';
import NetInfo from '@react-native-community/netinfo';
import * as Sentry from '@sentry/react-native';
import * as Location from 'expo-location';
import { Alert, Linking } from 'react-native';

// Location services off / no GPS fix: expected, not a bug.
// Matched by message, not code: release builds minify the class names expo derives codes from.
const EXPECTED_LOCATION_ERROR = /location is unavailable|unsatisfied device settings/i;

// expo-location 58 never answers on Android 13+ when Google's lookup fails (fixed in 59, expo/expo#50657).
// A working lookup answers in under a second; one that runs out counts as offline and is repaired later
const GEOCODE_TIMEOUT_MS = 10 * 1000;

// ------------------------------------------------------------
// Get user's current location with address and timezone information
// ------------------------------------------------------------
export async function getUserLocation(tr: Translations | null): Promise<LocationData | null> {
    try {
        // Request location permission first
        const { status, canAskAgain } = await Location.requestForegroundPermissionsAsync();

        if (status !== 'granted') {
            // If denied permanently, show alert to open settings
            if (!canAskAgain) {
                Alert.alert(
                    tr?.labels.locationAccessTitle ?? "Enable Location Access",
                    tr?.labels.locationAccessMessage ?? "Location access is required to show accurate prayer times. Please enable it in your device settings.",
                    [
                        { text: tr?.buttons.cancel ?? "Cancel", style: "cancel" },
                        {
                            text: tr?.buttons.openSettings ?? "Open Settings",
                            onPress: () => Linking.openSettings(),
                        },
                    ],
                    { cancelable: true }
                );
            } else {
                // Temporarily denied but can ask again
                Alert.alert(
                    tr?.labels.locationDeniedTitle ?? "Location Access Needed",
                    tr?.labels.locationDeniedMessage ?? "Please allow location access to detect your city and display the correct prayer times."
                );
            }
            return null;
        }

        // Check internet connectivity first
        const { isConnected } = await NetInfo.fetch();

        // GPS without Internet access
        if (!isConnected) {
            Alert.alert(
                tr?.labels.gpsOfflineWarningTitle ?? "No Internet Connection",
                tr?.labels.gpsOfflineWarningMessage ?? "Without internet, GPS is slower and only works outdoors. If it fails, try again.\n\nFor faster results, connect to internet first.",
            );
        }

        // Adjust accuracy based on connectivity. There is no timeout option: without a fix Android gives up after ~30 s
        const locationOptions = isConnected
            ? { accuracy: Location.Accuracy.Highest }
            : { accuracy: Location.Accuracy.Balanced }; // Use Balanced offline

        // Get current position
        let loc;
        try {
            loc = await Location.getCurrentPositionAsync(locationOptions);
        } catch (err) {
            // "No thanks" in Android's turn-on-location dialog: the user decided, so no second dialog and no error
            if (String(err).includes('unsatisfied device settings')) {
                return null;
            }
            // No second try: it would wait the same ~30 s for a fix that is not there
            throw err;
        }

        if (!loc?.coords) {
            const title = tr?.labels.error ?? "Error";
            const message = tr?.labels.locationError ?? "Failed to get location.";
            Alert.alert(title, message);
            return null;
        }

        // Get address and timezone info (already handles offline gracefully)
        const { fullAddress, timeZone } = await getAddressInfo(loc.coords);

        return {
            location: loc.coords,
            fullAddress,
            timeZone,
        };
    } catch (err) {
        console.warn('❌ Location error:', err);
        if (!EXPECTED_LOCATION_ERROR.test(String(err))) {
            Sentry.captureException(err);
        }
        const title = tr?.labels.error ?? "Error";
        const message = tr?.labels.locationError ?? "Failed to get location.";
        Alert.alert(title, message);
        return null;
    }
}

// ------------------------------------------------------------
// Detects if user's location, address, or timezone has changed
// ------------------------------------------------------------
export const hasLocationChanged = (
    storedSettings: Partial<LocationData> | null | undefined,
    newData: LocationData
): boolean => {
    const current = storedSettings?.location;

    // Early return if newData.location is null
    if (!newData.location) {
        return true; // Consider it changed if new location is null
    }

    const LAT_LON_THRESHOLD = 0.00005; // roughly 5 meters

    // Compare coordinates individually to detect changes
    const hasChanged = !current
        || typeof current.latitude !== 'number'
        || typeof current.longitude !== 'number'
        || Math.abs(current.latitude - newData.location.latitude) > LAT_LON_THRESHOLD
        || Math.abs(current.longitude - newData.location.longitude) > LAT_LON_THRESHOLD;

    // If nothing changed, skip saving and re-rendering
    if (!hasChanged
        && storedSettings?.fullAddress === newData.fullAddress
        && JSON.stringify(storedSettings?.timeZone) === JSON.stringify(newData.timeZone)) {
        return false; // unchanged
    }

    return true; // changed
};

// ------------------------------------------------------------
// Helper: for reverse-geocoding
// ------------------------------------------------------------
async function fetchReverseGeocode(coordinates: Cords) {
    // No location services check: turning a saved position into an address needs only the permission
    if (!coordinates?.latitude || !coordinates?.longitude) {
        console.warn("⚠️ Invalid location coordinates", coordinates);
        return null;
    }

    // Check connectivity
    const { isConnected } = await NetInfo.fetch();
    if (!isConnected) {
        console.log("🌐 Offline mode — skipping reverse geocoding");
        return null;
    }

    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
        // Perform reverse geocode
        const [place] = await Promise.race([
            Location.reverseGeocodeAsync({
                latitude: coordinates.latitude,
                longitude: coordinates.longitude,
            }),
            new Promise<Location.LocationGeocodedAddress[]>((resolve) => {
                timeout = setTimeout(() => {
                    console.warn("⚠️ Reverse geocoding timed out");
                    resolve([]);
                }, GEOCODE_TIMEOUT_MS);
            }),
        ]);
        return place || null;
    } catch (err) {
        console.warn("⚠️ Reverse geocoding failed:", err);
        return null;
    } finally {
        clearTimeout(timeout);
    }
}

// ------------------------------------------------------------
// Address and timezone from one lookup, so they can't disagree
// ------------------------------------------------------------
export async function getAddressInfo(coordinates: Cords): Promise<{ fullAddress: string; timeZone: TimeZone | null }> {
    const place = await fetchReverseGeocode(coordinates);
    return {
        fullAddress: formatUserAddress(coordinates, place),
        timeZone: getTimeZoneInfo(place),
    };
}

// ------------------------------------------------------------
// Get timezone and location information (works offline too)
// ------------------------------------------------------------
function getTimeZoneInfo(place: Location.LocationGeocodedAddress | null): TimeZone | null {
    try {
        const city = place?.city || place?.region || "";
        const country = place?.country || "";
        const countryCode = place?.isoCountryCode || "";

        // Timezone works offline
        const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        const now = new Date();

        const zoneName =
            new Intl.DateTimeFormat("en-GB", {
                timeZone: timezone,
                timeZoneName: "long",
            }).formatToParts(now).find((part) => part.type === "timeZoneName")?.value || "";

        const offset =
            new Intl.DateTimeFormat("en-GB", {
                timeZone: timezone,
                timeZoneName: "shortOffset",
            }).format(now).split(" ").pop() || "";

        const locationName = [city, country].filter(Boolean).join(", ");

        return {
            timezone,               // "Europe/Berlin"
            zoneName,               // "Central European Summer Time"
            offset,                 // "GMT+2"
            city,                   // "Vienna"
            country,                // "Austria"
            countryCode,            // "AT"
            location: locationName, // "Vienna, Austria"
            offline: !place,        // mark if we were offline
        };
    } catch (err) {
        console.error("❌ Failed to get timezone information:", err);
        Sentry.captureException(err);
        return null;
    }
}

// ------------------------------------------------------------
// Turns the geocoded place into a human-readable Address
// ------------------------------------------------------------
function formatUserAddress(coordinates: Cords, place: Location.LocationGeocodedAddress | null): string {
    if (!place) {
        // Offline fallback
        const { latitude, longitude } = coordinates;
        return `Lat: ${latitude.toFixed(4)}, Lon: ${longitude.toFixed(4)}`;
    }

    return [
        place.street,
        place.name,
        place.postalCode,
        place.city,
        place.country,
    ].filter(Boolean).join(", ");
}

// ------------------------------------------------------------
// Reports how far true north is from magnetic north here (east positive); null without location permission
// ------------------------------------------------------------
export async function watchMagneticDeclination(onDeclination: (degrees: number) => void): Promise<Location.LocationSubscription | null> {
    try {
        const { status } = await Location.getForegroundPermissionsAsync();
        if (status !== "granted") return null;

        return await Location.watchHeadingAsync(({ trueHeading, magHeading }) => {
            // -1 until the phone knows its position
            if (trueHeading < 0) return;
            onDeclination(((trueHeading - magHeading + 540) % 360) - 180);
        });
    } catch (err) {
        console.warn("⚠️ Magnetic declination unavailable:", err);
        return null;
    }
}
