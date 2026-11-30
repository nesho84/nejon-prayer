import AdBanner from '@/components/AdBanner';
import { BANNER_CLOSE_DELAY_MS, BANNER_DISMISS_RESET_MS, CONNECTIVITY_DEBOUNCE_MS } from '@/constants/ads';
import { useAdsStore } from '@/store/adsStore';
import { useLanguageStore } from '@/store/languageStore';
import { useSupporterStore } from '@/store/supporterStore';
import { useThemeStore } from '@/store/themeStore';
import NetInfo from '@react-native-community/netinfo';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

jest.mock('@/store/storage', () => ({
  mmkvStorage: { getItem: jest.fn(() => null), setItem: jest.fn(), removeItem: jest.fn() },
}));
jest.mock('@/services/billingService', () => ({}));
jest.mock('@react-native-vector-icons/ionicons/static', () => {
  const React = require('react');
  const { View } = require('react-native');
  return { Ionicons: ({ name }: any) => React.createElement(View, { testID: `icon-${name}` }) };
});
jest.mock('@react-native-community/netinfo', () => ({ addEventListener: jest.fn() }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
// Press = ad loaded, long-press = load failure — the only way to drive the native view's callbacks
jest.mock('react-native-google-mobile-ads', () => {
  const React = require('react');
  const { Pressable } = require('react-native');
  const BannerAd = React.forwardRef((props: any, ref: any) => {
    React.useImperativeHandle(ref, () => ({ load: mockLoad }));
    return React.createElement(Pressable, {
      testID: 'banner-ad',
      onPress: () => props.onAdLoaded?.({ width: 320, height: 50 }),
      onLongPress: () => props.onAdFailedToLoad?.(new Error('no fill')),
    });
  });
  return {
    __esModule: true,
    BannerAd,
    BannerAdSize: { INLINE_ADAPTIVE_BANNER: 'INLINE_ADAPTIVE_BANNER' },
    TestIds: { ADAPTIVE_BANNER: 'test-banner-id' },
    // Captures the callback so a test can simulate the app returning to the foreground
    useForeground: (callback: () => void) => {
      mockForeground.current = callback;
    },
  };
});

const mockLoad = jest.fn();
const mockForeground: { current: (() => void) | undefined } = { current: undefined };

const mockTheme = {
  bg: '#000', border: '#333', placeholder: '#aaa', pressed: 'rgba(255,255,255,0.1)',
} as any;

// Captured NetInfo listener — lets each test drive connectivity by hand
let netInfoListener: ((state: any) => void) | undefined;
const mockUnsubscribe = jest.fn();

// Pushes a connectivity reading. The first is applied immediately by the component;
// later ones are debounced, so advance timers unless testing the pending window.
function emitConnectivity(isConnected: boolean, { settle = true } = {}) {
  act(() => {
    netInfoListener?.({ isConnected, isInternetReachable: isConnected });
  });
  if (settle) {
    act(() => {
      jest.advanceTimersByTime(CONNECTIVITY_DEBOUNCE_MS);
    });
  }
}

// Simulates the ad loading, then waits out the close button's delay
function loadAdAndRevealClose() {
  fireEvent.press(screen.getByTestId('banner-ad'));
  act(() => {
    jest.advanceTimersByTime(BANNER_CLOSE_DELAY_MS);
  });
}

// The wrapper collapses to zero height until an ad has actually rendered
function isCollapsed() {
  const { StyleSheet } = require('react-native');
  const style = StyleSheet.flatten(screen.getByTestId('ad-banner-container').props.style);
  return style?.height === 0;
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers();
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  netInfoListener = undefined;
  mockForeground.current = undefined;
  (NetInfo.addEventListener as jest.Mock).mockImplementation((listener) => {
    netInfoListener = listener;
    return mockUnsubscribe;
  });
  useThemeStore.setState({ theme: mockTheme });
  useAdsStore.setState({ canRequestAds: true, bannerLoaded: false, bannerDismissed: false, bannerDismissedAt: null });
  useSupporterStore.setState({ isSupporter: false });
});

afterEach(() => {
  jest.useRealTimers();
});

afterAll(() => {
  jest.restoreAllMocks();
});

describe('AdBanner — consent gate', () => {
  it('renders nothing when consent means ads cannot be requested', () => {
    useAdsStore.setState({ canRequestAds: false });

    render(<AdBanner />);
    emitConnectivity(true);

    expect(screen.queryByTestId('banner-ad')).toBeNull();
  });

  it('renders the banner once ads can be requested and the device is online', () => {
    render(<AdBanner />);
    emitConnectivity(true);

    expect(screen.getByTestId('banner-ad')).toBeTruthy();
  });

  it('renders nothing for a supporter', () => {
    useSupporterStore.setState({ isSupporter: true });

    render(<AdBanner />);
    emitConnectivity(true);

    expect(screen.queryByTestId('ad-banner-container')).toBeNull();
  });

  it('disappears when someone becomes a supporter mid-session', () => {
    render(<AdBanner />);
    emitConnectivity(true);
    expect(screen.getByTestId('banner-ad')).toBeTruthy();

    act(() => useSupporterStore.setState({ isSupporter: true }));

    expect(screen.queryByTestId('ad-banner-container')).toBeNull();
  });
});

describe('AdBanner — connectivity gating', () => {
  it('never mounts the ad when starting up offline', () => {
    render(<AdBanner />);
    emitConnectivity(false);

    expect(screen.queryByTestId('banner-ad')).toBeNull();
  });

  it('mounts the ad once connectivity arrives', () => {
    render(<AdBanner />);
    emitConnectivity(false);
    expect(screen.queryByTestId('banner-ad')).toBeNull();

    emitConnectivity(true);

    expect(screen.getByTestId('banner-ad')).toBeTruthy();
  });

  it('debounces connectivity changes so flapping does not act on every event', () => {
    render(<AdBanner />);
    emitConnectivity(false);

    // Flap several times without letting the debounce settle
    emitConnectivity(true, { settle: false });
    emitConnectivity(false, { settle: false });
    emitConnectivity(true, { settle: false });
    expect(screen.queryByTestId('banner-ad')).toBeNull();

    act(() => {
      jest.advanceTimersByTime(CONNECTIVITY_DEBOUNCE_MS);
    });

    // One settled transition, one mount
    expect(screen.getByTestId('banner-ad')).toBeTruthy();
  });

  it('treats unresolved reachability as online — null must not read as offline', () => {
    render(<AdBanner />);

    // NetInfo emits isInternetReachable: null while its probe is still running
    act(() => {
      netInfoListener?.({ isConnected: true, isInternetReachable: null });
    });

    // Mounted immediately, without waiting out a debounce window
    expect(screen.getByTestId('banner-ad')).toBeTruthy();
  });

  it('does not double-request when connectivity first arrives — mounting already requests', () => {
    render(<AdBanner />);
    emitConnectivity(false);

    emitConnectivity(true);

    expect(screen.getByTestId('banner-ad')).toBeTruthy();
    expect(mockLoad).not.toHaveBeenCalled();
  });

  it('forces a retry when connectivity returns and no ad ever loaded', () => {
    render(<AdBanner />);
    emitConnectivity(true);
    expect(mockLoad).not.toHaveBeenCalled();

    emitConnectivity(false);
    emitConnectivity(true);

    expect(mockLoad).toHaveBeenCalledTimes(1);
  });

  it('does not force a retry when an ad has already loaded', () => {
    render(<AdBanner />);
    emitConnectivity(true);
    fireEvent.press(screen.getByTestId('banner-ad'));

    emitConnectivity(false);
    emitConnectivity(true);

    expect(mockLoad).not.toHaveBeenCalled();
  });

  it('unsubscribes from NetInfo on unmount', () => {
    const { unmount } = render(<AdBanner />);

    unmount();

    expect(mockUnsubscribe).toHaveBeenCalledTimes(1);
  });
});

describe('AdBanner — foreground reload', () => {
  // The ad's WebView can be reclaimed while suspended, leaving the container expanded but
  // empty. The connectivity retry cannot cover this — it bails once an ad has loaded.
  it('reloads on resume even after an ad has already loaded', () => {
    render(<AdBanner />);
    emitConnectivity(true);
    fireEvent.press(screen.getByTestId('banner-ad'));
    expect(mockLoad).not.toHaveBeenCalled();

    act(() => mockForeground.current?.());

    expect(mockLoad).toHaveBeenCalledTimes(1);
  });

  it('reloads on resume when nothing ever filled', () => {
    render(<AdBanner />);
    emitConnectivity(true);

    act(() => mockForeground.current?.());

    expect(mockLoad).toHaveBeenCalledTimes(1);
  });
});

describe('AdBanner — collapse', () => {
  it('collapses to zero height before the ad loads', () => {
    render(<AdBanner />);
    emitConnectivity(true);

    expect(isCollapsed()).toBe(true);
    expect(screen.queryByTestId('icon-close')).toBeNull();
  });

  it('expands once the ad has loaded', () => {
    render(<AdBanner />);
    emitConnectivity(true);

    loadAdAndRevealClose();

    expect(isCollapsed()).toBe(false);
    expect(screen.getByTestId('icon-close')).toBeTruthy();
  });

  it('shows the close button only after the delay, not together with the ad', () => {
    render(<AdBanner />);
    emitConnectivity(true);
    fireEvent.press(screen.getByTestId('banner-ad'));

    act(() => {
      jest.advanceTimersByTime(BANNER_CLOSE_DELAY_MS - 1);
    });
    expect(screen.queryByTestId('icon-close')).toBeNull();

    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(screen.getByTestId('icon-close')).toBeTruthy();
  });

  it('stays collapsed but keeps the ad mounted when the first load fails', () => {
    render(<AdBanner />);
    emitConnectivity(true);

    fireEvent(screen.getByTestId('banner-ad'), 'longPress');

    expect(isCollapsed()).toBe(true);
    // Collapsed, not unmounted — the ad must stay mounted to ever load
    expect(screen.getByTestId('banner-ad')).toBeTruthy();
  });

  it('keeps a visible ad expanded when a later refresh fails', () => {
    render(<AdBanner />);
    emitConnectivity(true);
    loadAdAndRevealClose();

    fireEvent(screen.getByTestId('banner-ad'), 'longPress');

    expect(isCollapsed()).toBe(false);
    expect(screen.getByTestId('icon-close')).toBeTruthy();
  });

  it('keeps a visible ad expanded when the device goes offline', () => {
    render(<AdBanner />);
    emitConnectivity(true);
    fireEvent.press(screen.getByTestId('banner-ad'));

    emitConnectivity(false);

    expect(isCollapsed()).toBe(false);
    expect(screen.getByTestId('banner-ad')).toBeTruthy();
  });
});

describe('AdBanner — logging', () => {
  it('warns when a load fails while online', () => {
    render(<AdBanner />);
    emitConnectivity(true);

    fireEvent(screen.getByTestId('banner-ad'), 'longPress');

    expect(console.warn).toHaveBeenCalled();
  });

  it('stays quiet when a load fails while offline', () => {
    render(<AdBanner />);
    emitConnectivity(true);
    emitConnectivity(false);

    fireEvent(screen.getByTestId('banner-ad'), 'longPress');

    expect(console.warn).not.toHaveBeenCalled();
  });
});

describe('AdBanner — dismissal', () => {
  it('removes the banner entirely when dismissed', () => {
    render(<AdBanner />);
    emitConnectivity(true);
    loadAdAndRevealClose();

    fireEvent.press(screen.getByTestId('icon-close').parent!);

    expect(screen.queryByTestId('banner-ad')).toBeNull();
    expect(screen.queryByTestId('icon-close')).toBeNull();
  });

  it('labels the close button for TalkBack', () => {
    render(<AdBanner />);
    emitConnectivity(true);
    loadAdAndRevealClose();

    expect(screen.getByLabelText(useLanguageStore.getState().tr.labels.closeAd)).toBeTruthy();
  });

  it('stays dismissed across re-renders — dismissal is per-session', () => {
    const { rerender } = render(<AdBanner />);
    emitConnectivity(true);
    loadAdAndRevealClose();
    fireEvent.press(screen.getByTestId('icon-close').parent!);

    rerender(<AdBanner />);

    expect(screen.queryByTestId('banner-ad')).toBeNull();
  });
});

describe('AdBanner — dismissal reset', () => {
  // Shows an ad, waits out the close delay, then dismisses it
  function dismissLoadedBanner() {
    render(<AdBanner />);
    emitConnectivity(true);
    loadAdAndRevealClose();
    fireEvent.press(screen.getByTestId('icon-close').parent!);
  }

  it('brings the banner back on a resume after the reset window, collapsed until a fresh ad loads', () => {
    dismissLoadedBanner();
    expect(screen.queryByTestId('banner-ad')).toBeNull();

    act(() => {
      jest.advanceTimersByTime(BANNER_DISMISS_RESET_MS);
    });
    act(() => mockForeground.current?.());

    expect(screen.getByTestId('banner-ad')).toBeTruthy();
    expect(isCollapsed()).toBe(true);
    expect(screen.queryByTestId('icon-close')).toBeNull();
  });

  it('makes the close button wait its full delay again after the banner returns', () => {
    dismissLoadedBanner();
    act(() => {
      jest.advanceTimersByTime(BANNER_DISMISS_RESET_MS);
    });
    act(() => mockForeground.current?.());

    fireEvent.press(screen.getByTestId('banner-ad'));
    act(() => {
      jest.advanceTimersByTime(BANNER_CLOSE_DELAY_MS - 1);
    });
    expect(screen.queryByTestId('icon-close')).toBeNull();

    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(screen.getByTestId('icon-close')).toBeTruthy();
  });

  it('keeps the banner dismissed on a resume inside the reset window', () => {
    dismissLoadedBanner();

    act(() => {
      jest.advanceTimersByTime(BANNER_DISMISS_RESET_MS - 1);
    });
    act(() => mockForeground.current?.());

    expect(screen.queryByTestId('banner-ad')).toBeNull();
  });

  it('does not bring the banner back without a resume, however long it has been', () => {
    dismissLoadedBanner();

    act(() => {
      jest.advanceTimersByTime(BANNER_DISMISS_RESET_MS * 2);
    });

    expect(screen.queryByTestId('banner-ad')).toBeNull();
  });

  it('brings the banner back when the app is reopened in a surviving process', () => {
    const { unmount } = render(<AdBanner />);
    emitConnectivity(true);
    loadAdAndRevealClose();
    fireEvent.press(screen.getByTestId('icon-close').parent!);
    unmount();

    // Reopen: the store still holds the dismissal, the banner mounts again
    render(<AdBanner />);
    emitConnectivity(true);

    expect(useAdsStore.getState().bannerDismissed).toBe(false);
    expect(screen.getByTestId('banner-ad')).toBeTruthy();
    expect(isCollapsed()).toBe(true);
  });
});
