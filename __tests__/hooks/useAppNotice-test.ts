import { useDebugStore } from '@/debug/debugStore';
import { useAppNotice } from '@/hooks/useAppNotice';
import { useLocationStore } from '@/store/locationStore';
import { usePrayersStore } from '@/store/prayersStore';
import { act, renderHook } from '@testing-library/react-native';

jest.mock('@/store/storage', () => ({
  mmkvStorage: { getItem: jest.fn(() => null), setItem: jest.fn(), removeItem: jest.fn() },
}));
jest.mock('@sentry/react-native', () => ({ captureException: jest.fn(), init: jest.fn() }));
jest.mock('@/services/locationService', () => ({ getUserLocation: jest.fn(), differsFromSavedLocation: jest.fn() }));
jest.mock('@/services/prayersService', () => ({ getYearlyPrayerTimes: jest.fn(), getCountryForTimeZone: jest.fn(() => '') }));

beforeEach(() => {
  usePrayersStore.setState({ prayersError: null, prayersOutdated: false, showOutdatedWarning: false });
  useLocationStore.setState({ locationChanged: false, timeZone: null });
  useDebugStore.setState({ forceNoPrayerTimes: null, forceLocationChange: false, forceOutdated: null, forceNoPlaceName: false });
});

describe('useAppNotice', () => {
  it('shows only the most important problem, then the next one once it is solved', () => {
    usePrayersStore.setState({ prayersError: 'prayersError', prayersOutdated: true, showOutdatedWarning: true });
    useLocationStore.setState({ locationChanged: true, timeZone: { offline: true } as any });
    const { result } = renderHook(() => useAppNotice());
    expect(result.current).toBe('prayersError');

    act(() => usePrayersStore.setState({ prayersError: null }));
    expect(result.current).toBe('moved');

    act(() => useLocationStore.setState({ locationChanged: false }));
    expect(result.current).toBe('outdated');

    act(() => usePrayersStore.setState({ prayersOutdated: false }));
    expect(result.current).toBe('noAddress');

    act(() => useLocationStore.setState({ timeZone: null }));
    expect(result.current).toBe('monthOld');

    act(() => usePrayersStore.setState({ showOutdatedWarning: false }));
    expect(result.current).toBeNull();
  });
});
