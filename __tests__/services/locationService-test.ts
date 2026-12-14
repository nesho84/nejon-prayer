import { getAddressInfo, getUserLocation, hasLocationChanged, watchMagneticDeclination } from '@/services/locationService';
import { LocationData } from '@/types/location.types';
import NetInfo from '@react-native-community/netinfo';
import * as Sentry from '@sentry/react-native';
import * as Location from 'expo-location';
import { Alert } from 'react-native';

jest.mock('@sentry/react-native', () => ({
  captureException: jest.fn(),
  captureMessage: jest.fn(),
  init: jest.fn(),
}));

jest.mock('expo-location', () => ({
  requestForegroundPermissionsAsync: jest.fn(),
  getForegroundPermissionsAsync: jest.fn(),
  watchHeadingAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
  hasServicesEnabledAsync: jest.fn(),
  reverseGeocodeAsync: jest.fn(),
  Accuracy: { Highest: 6, Balanced: 3 },
}));

jest.mock('@react-native-community/netinfo', () => ({
  fetch: jest.fn(),
}));

jest.mock('react-native', () => ({
  Alert: { alert: jest.fn() },
  Linking: { openSettings: jest.fn() },
  Platform: { OS: 'ios', select: (obj: Record<string, unknown>) => obj.ios ?? obj.default, Version: 0 },
}));

const BASE_TIMEZONE = {
  timezone: 'Europe/Vienna',
  zoneName: 'CET',
  offset: '+01:00',
  city: 'Vienna',
  country: 'Austria',
  countryCode: 'AT',
  location: 'Vienna, Austria',
  offline: false,
};

const BASE_NEW_DATA: LocationData = {
  location: { latitude: 48.2085, longitude: 16.3721 },
  fullAddress: 'Vienna, Austria',
  timeZone: BASE_TIMEZONE,
};

describe('hasLocationChanged', () => {
  it('returns true when storedSettings is null', () => {
    expect(hasLocationChanged(null, BASE_NEW_DATA)).toBe(true);
  });

  it('returns true when storedSettings has no location', () => {
    expect(hasLocationChanged({ fullAddress: 'Vienna, Austria' }, BASE_NEW_DATA)).toBe(true);
  });

  it('returns true when stored coordinates are not numbers', () => {
    const stored = { location: { latitude: 'bad' as unknown as number, longitude: 16.3721 } };
    expect(hasLocationChanged(stored, BASE_NEW_DATA)).toBe(true);
  });

  it('returns false when coordinates, address and timezone are all identical', () => {
    const stored: Partial<LocationData> = {
      location: { latitude: 48.2085, longitude: 16.3721 },
      fullAddress: 'Vienna, Austria',
      timeZone: BASE_TIMEZONE,
    };
    expect(hasLocationChanged(stored, BASE_NEW_DATA)).toBe(false);
  });

  it('returns false when coordinate difference is within 5m threshold', () => {
    const stored: Partial<LocationData> = {
      location: { latitude: 48.20851, longitude: 16.37211 }, // ~1m off
      fullAddress: 'Vienna, Austria',
      timeZone: BASE_TIMEZONE,
    };
    expect(hasLocationChanged(stored, BASE_NEW_DATA)).toBe(false);
  });

  it('returns true when latitude differs beyond threshold', () => {
    const stored: Partial<LocationData> = {
      location: { latitude: 48.2086, longitude: 16.3721 }, // ~7m off
      fullAddress: 'Vienna, Austria',
      timeZone: BASE_TIMEZONE,
    };
    expect(hasLocationChanged(stored, BASE_NEW_DATA)).toBe(true);
  });

  it('returns true when address changed even if coordinates are the same', () => {
    const stored: Partial<LocationData> = {
      location: { latitude: 48.2085, longitude: 16.3721 },
      fullAddress: 'Graz, Austria',
      timeZone: BASE_TIMEZONE,
    };
    expect(hasLocationChanged(stored, BASE_NEW_DATA)).toBe(true);
  });

  it('returns true when timezone changed even if coordinates and address are the same', () => {
    const stored: Partial<LocationData> = {
      location: { latitude: 48.2085, longitude: 16.3721 },
      fullAddress: 'Vienna, Austria',
      timeZone: { ...BASE_TIMEZONE, timezone: 'Europe/Berlin' },
    };
    expect(hasLocationChanged(stored, BASE_NEW_DATA)).toBe(true);
  });

  it('returns true when newData location is null', () => {
    const newData: LocationData = { ...BASE_NEW_DATA, location: null };
    expect(hasLocationChanged(null, newData)).toBe(true);
  });
});

describe('getUserLocation', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns null and shows settings alert when permission is permanently denied', async () => {
    (Location.requestForegroundPermissionsAsync as jest.Mock).mockResolvedValue({
      status: 'denied',
      canAskAgain: false,
    });

    const result = await getUserLocation(null);

    expect(result).toBeNull();
    expect(Alert.alert).toHaveBeenCalledWith(
      'Enable Location Access',
      expect.any(String),
      expect.arrayContaining([expect.objectContaining({ text: 'Open Settings' })]),
      expect.anything(),
    );
  });

  it('returns null and shows denied alert when permission is temporarily denied', async () => {
    (Location.requestForegroundPermissionsAsync as jest.Mock).mockResolvedValue({
      status: 'denied',
      canAskAgain: true,
    });

    const result = await getUserLocation(null);

    expect(result).toBeNull();
    expect(Alert.alert).toHaveBeenCalledWith('Location Access Needed', expect.any(String));
  });

  it('shows offline warning when device has no internet', async () => {
    (Location.requestForegroundPermissionsAsync as jest.Mock).mockResolvedValue({ status: 'granted', canAskAgain: true });
    (NetInfo.fetch as jest.Mock).mockResolvedValue({ isConnected: false });
    (Location.getCurrentPositionAsync as jest.Mock).mockResolvedValue({ coords: { latitude: 48.2085, longitude: 16.3721 } });
    (Location.hasServicesEnabledAsync as jest.Mock).mockResolvedValue(false);

    await getUserLocation(null);

    expect(Alert.alert).toHaveBeenCalledWith('No Internet Connection', expect.any(String));
  });

  it('returns null and shows error alert when coords are missing', async () => {
    (Location.requestForegroundPermissionsAsync as jest.Mock).mockResolvedValue({ status: 'granted', canAskAgain: true });
    (NetInfo.fetch as jest.Mock).mockResolvedValue({ isConnected: true });
    (Location.getCurrentPositionAsync as jest.Mock).mockResolvedValue({ coords: null });

    const result = await getUserLocation(null);

    expect(result).toBeNull();
    expect(Alert.alert).toHaveBeenCalledWith('Error', 'Failed to get location.');
  });

  // A second try waited another ~30 s for the same missing fix
  it('tries GPS only once and shows the error when there is no fix', async () => {
    (Location.requestForegroundPermissionsAsync as jest.Mock).mockResolvedValue({ status: 'granted', canAskAgain: true });
    (NetInfo.fetch as jest.Mock).mockResolvedValue({ isConnected: false });
    (Location.getCurrentPositionAsync as jest.Mock)
      .mockRejectedValueOnce(new Error('Current location is unavailable. Make sure that location services are enabled'));

    const result = await getUserLocation(null);

    expect(result).toBeNull();
    expect(Location.getCurrentPositionAsync).toHaveBeenCalledTimes(1);
    expect(Location.requestForegroundPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(Alert.alert).toHaveBeenCalledWith('Error', 'Failed to get location.');
  });

  it('reports an unknown GPS error to Sentry', async () => {
    (Location.requestForegroundPermissionsAsync as jest.Mock).mockResolvedValue({ status: 'granted', canAskAgain: true });
    (NetInfo.fetch as jest.Mock).mockResolvedValue({ isConnected: true });
    (Location.getCurrentPositionAsync as jest.Mock).mockRejectedValueOnce(new Error('GPS timeout'));

    const result = await getUserLocation(null);

    expect(result).toBeNull();
    expect(Sentry.captureException).toHaveBeenCalled();
  });

  it.each([
    ['debug build (real code)', 'ERR_CURRENT_LOCATION_IS_UNAVAILABLE', 'Current location is unavailable. Make sure that location services are enabled'],
    ['release build (minified code)', 'ERR_A', 'Current location is unavailable. Make sure that location services are enabled'],
    ['release build, settings unsatisfied', 'ERR_B', 'Location request failed due to unsatisfied device settings'],
  ])('does not report location services off to Sentry — %s', async (_, code, message) => {
    (Location.requestForegroundPermissionsAsync as jest.Mock).mockResolvedValue({ status: 'granted', canAskAgain: true });
    (NetInfo.fetch as jest.Mock).mockResolvedValue({ isConnected: true });
    (Location.getCurrentPositionAsync as jest.Mock).mockRejectedValue(Object.assign(new Error(message), { code }));

    const result = await getUserLocation(null);

    expect(result).toBeNull();
    expect(Sentry.captureException).not.toHaveBeenCalled();
  });

  it('asks only once and shows no error after "No thanks" to turning location on', async () => {
    (Location.requestForegroundPermissionsAsync as jest.Mock).mockResolvedValue({ status: 'granted', canAskAgain: true });
    (NetInfo.fetch as jest.Mock).mockResolvedValue({ isConnected: true });
    (Location.getCurrentPositionAsync as jest.Mock).mockRejectedValue(new Error('Location request failed due to unsatisfied device settings'));

    const result = await getUserLocation(null);

    expect(result).toBeNull();
    expect(Location.getCurrentPositionAsync).toHaveBeenCalledTimes(1);
    expect(Alert.alert).not.toHaveBeenCalled();
  });

  it('captures exception to Sentry and returns null on unexpected error', async () => {
    (Location.requestForegroundPermissionsAsync as jest.Mock)
      .mockImplementation(() => { throw new Error('native crash'); });

    const result = await getUserLocation(null);

    expect(result).toBeNull();
    expect(Sentry.captureException).toHaveBeenCalled();
  });

  it('returns LocationData with correct location on success', async () => {
    (Location.requestForegroundPermissionsAsync as jest.Mock).mockResolvedValue({ status: 'granted', canAskAgain: true });
    (NetInfo.fetch as jest.Mock).mockResolvedValue({ isConnected: true });
    (Location.getCurrentPositionAsync as jest.Mock).mockResolvedValue({ coords: { latitude: 48.2085, longitude: 16.3721 } });
    (Location.hasServicesEnabledAsync as jest.Mock).mockResolvedValue(true);
    (Location.reverseGeocodeAsync as jest.Mock).mockResolvedValue([{
      city: 'Vienna', country: 'Austria', isoCountryCode: 'AT', region: 'Vienna',
    }]);

    const result = await getUserLocation(null);

    expect(result).not.toBeNull();
    expect(result?.location).toEqual({ latitude: 48.2085, longitude: 16.3721 });
    expect(result?.fullAddress).toContain('Vienna');
  });

  // Two lookups could disagree: a failed first one left "Lat/Lon" that the repair never fixed
  it('looks the address up once, so the address and the country agree', async () => {
    (Location.requestForegroundPermissionsAsync as jest.Mock).mockResolvedValue({ status: 'granted', canAskAgain: true });
    (NetInfo.fetch as jest.Mock).mockResolvedValue({ isConnected: true });
    (Location.getCurrentPositionAsync as jest.Mock).mockResolvedValue({ coords: { latitude: 48.2085, longitude: 16.3721 } });
    // Only the first lookup works
    let lookups = 0;
    (Location.reverseGeocodeAsync as jest.Mock).mockImplementation(async () => {
      lookups += 1;
      if (lookups > 1) {
        throw new Error('UNAVAILABLE');
      }
      return [{ city: 'Vienna', country: 'Austria', isoCountryCode: 'AT', region: 'Vienna' }];
    });

    const result = await getUserLocation(null);

    expect(Location.reverseGeocodeAsync).toHaveBeenCalledTimes(1);
    expect(result?.fullAddress).toContain('Vienna');
    expect(result?.timeZone).toMatchObject({ countryCode: 'AT', offline: false });
  });
});

// A saved position is turned into an address with location services off too (needs only the permission)
describe('getAddressInfo', () => {
  const COORDS = { latitude: 48.2085, longitude: 16.3721 };
  const VIENNA = { city: 'Vienna', country: 'Austria', isoCountryCode: 'AT', region: 'Vienna' };

  beforeEach(() => {
    jest.clearAllMocks();
    (NetInfo.fetch as jest.Mock).mockResolvedValue({ isConnected: true });
  });

  it('finds the country with location services off', async () => {
    (Location.hasServicesEnabledAsync as jest.Mock).mockResolvedValue(false);
    (Location.reverseGeocodeAsync as jest.Mock).mockResolvedValue([VIENNA]);

    const { timeZone } = await getAddressInfo(COORDS);

    expect(timeZone).toMatchObject({ countryCode: 'AT', offline: false });
  });

  // expo-location 58 never answers on Android 13+ when Google's lookup fails
  it('counts a lookup that never answers as offline after 10 s', async () => {
    jest.useFakeTimers();
    try {
      (Location.reverseGeocodeAsync as jest.Mock).mockReturnValue(new Promise(() => { }));

      const pending = getAddressInfo(COORDS);
      await jest.advanceTimersByTimeAsync(10_000);
      const { fullAddress, timeZone } = await pending;

      expect(fullAddress).toBe('Lat: 48.2085, Lon: 16.3721');
      expect(timeZone).toMatchObject({ countryCode: '', offline: true });
    } finally {
      jest.useRealTimers();
    }
  });

  it('keeps an answer that comes just before the limit', async () => {
    jest.useFakeTimers();
    try {
      (Location.reverseGeocodeAsync as jest.Mock).mockReturnValue(
        new Promise((resolve) => setTimeout(() => resolve([VIENNA]), 9_999))
      );

      const pending = getAddressInfo(COORDS);
      await jest.advanceTimersByTimeAsync(10_000);
      const { timeZone } = await pending;

      expect(timeZone).toMatchObject({ countryCode: 'AT', offline: false });
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('watchMagneticDeclination', () => {
  const subscription = { remove: jest.fn() };
  let sendHeading: (heading: { trueHeading: number; magHeading: number }) => void;

  beforeEach(() => {
    jest.clearAllMocks();
    (Location.getForegroundPermissionsAsync as jest.Mock).mockResolvedValue({ status: 'granted' });
    (Location.watchHeadingAsync as jest.Mock).mockImplementation(async (callback) => {
      sendHeading = callback;
      return subscription;
    });
  });

  it('reports true minus magnetic north', async () => {
    const onDeclination = jest.fn();
    await expect(watchMagneticDeclination(onDeclination)).resolves.toBe(subscription);
    sendHeading({ trueHeading: 210.4, magHeading: 204.7 });
    expect(onDeclination.mock.calls[0][0]).toBeCloseTo(5.7);
  });

  it('works across north (east and west)', async () => {
    const onDeclination = jest.fn();
    await watchMagneticDeclination(onDeclination);
    sendHeading({ trueHeading: 2, magHeading: 358 });
    sendHeading({ trueHeading: 357, magHeading: 1 });
    expect(onDeclination.mock.calls.map(([degrees]) => degrees)).toEqual([4, -4]);
  });

  it('skips readings before the phone knows its position (-1)', async () => {
    const onDeclination = jest.fn();
    await watchMagneticDeclination(onDeclination);
    sendHeading({ trueHeading: -1, magHeading: 204.7 });
    expect(onDeclination).not.toHaveBeenCalled();
  });

  it('does not watch without location permission', async () => {
    (Location.getForegroundPermissionsAsync as jest.Mock).mockResolvedValue({ status: 'denied' });
    await expect(watchMagneticDeclination(jest.fn())).resolves.toBeNull();
    expect(Location.watchHeadingAsync).not.toHaveBeenCalled();
  });

  it('returns null when the heading is unavailable', async () => {
    (Location.watchHeadingAsync as jest.Mock).mockRejectedValue(new Error('Heading unavailable'));
    await expect(watchMagneticDeclination(jest.fn())).resolves.toBeNull();
  });
});
