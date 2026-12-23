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

// Wait for a first position. Offline the GPS finds the satellites without help, which takes longer
const FIX_TIMEOUT_MS = 30 * 1000;
const OFFLINE_FIX_TIMEOUT_MS = 2 * 60 * 1000; // the locatingOffline text says 2 minutes

// ------------------------------------------------------------
// Get user's current location with address and timezone information.
// alerts false: the caller shows the failure notice itself (onboarding).
// The permission alerts always show: they open the settings
// ------------------------------------------------------------
export async function getUserLocation(tr: Translations | null, alerts = true): Promise<LocationData | null> {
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

        // Offline the fix is slower: the screen shows the locatingOffline text meanwhile
        const { isConnected } = await NetInfo.fetch();

        // Get current position
        let loc;
        try {
            loc = await getFirstFix(isConnected ? FIX_TIMEOUT_MS : OFFLINE_FIX_TIMEOUT_MS);
        } catch (err) {
            // "No thanks" in Android's turn-on-location dialog: the user decided, so no second dialog and no error
            if (String(err).includes('unsatisfied device settings')) {
                return null;
            }
            throw err;
        }

        if (!loc?.coords) {
            if (alerts) {
                Alert.alert(tr?.labels.error ?? "Error", tr?.labels.locationError ?? "Failed to get location.");
            }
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
        if (alerts) {
            Alert.alert(tr?.labels.error ?? "Error", tr?.labels.locationError ?? "Failed to get location.");
        }
        return null;
    }
}

// ------------------------------------------------------------
// First position from a watch, or null after timeoutMs. Highest also offline: Balanced is served
// from Wi-Fi and cell towers, which need internet, so the GPS never started.
// getCurrentPositionAsync can't wait longer: Android gives up after ~30 s
// ------------------------------------------------------------
async function getFirstFix(timeoutMs: number): Promise<Location.LocationObject | null> {
    let resolveFix!: (loc: Location.LocationObject | null) => void;
    const fix = new Promise<Location.LocationObject | null>((resolve) => {
        resolveFix = resolve;
    });
    // Resolves after Android's turn-on-location dialog, so the wait starts once location is on
    const subscription = await Location.watchPositionAsync({ accuracy: Location.Accuracy.Highest }, resolveFix);
    const timeout = setTimeout(() => resolveFix(null), timeoutMs);
    try {
        return await fix;
    } finally {
        clearTimeout(timeout);
        subscription.remove();
    }
}

// ------------------------------------------------------------
// True when a new position (5 m), address or timezone differs from the saved data
// ------------------------------------------------------------
export const differsFromSavedLocation = (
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
