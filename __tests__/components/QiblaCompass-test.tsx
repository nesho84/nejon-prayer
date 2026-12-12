import QiblaCompass from '@/components/QiblaCompass';
import { act, render, screen, waitFor } from '@testing-library/react-native';
import { Dimensions, Platform } from 'react-native';

jest.mock('@/store/storage', () => ({
  mmkvStorage: { getItem: jest.fn(() => null), setItem: jest.fn(), removeItem: jest.fn() },
}));
jest.mock('@react-native-vector-icons/ionicons/static', () => {
  const React = require('react');
  return { Ionicons: ({ name }: { name: string }) => React.createElement('View', { testID: `icon-${name}` }) };
});
jest.mock('expo-router', () => ({ router: { navigate: jest.fn() }, useIsFocused: () => true }));

// Each sensor keeps its latest listener so a test can send readings
const mockListeners: Record<string, (data: any) => void> = {};
jest.mock('expo-sensors', () => {
  const sensor = (name: string) => ({
    setUpdateInterval: jest.fn(),
    isAvailableAsync: jest.fn(() => Promise.resolve(true)),
    addListener: jest.fn((listener: (data: any) => void) => {
      mockListeners[name] = listener;
      return { remove: jest.fn() };
    }),
  });
  return { Accelerometer: sensor('accel'), Magnetometer: sensor('mag'), DeviceMotion: sensor('motion') };
});

// Phone lying flat, its top pointing 30° (north-north-east); motion readings sent before it
const showHeading30 = async (...orientations: number[]) => {
  render(<QiblaCompass loading={false} latitude={48.2} longitude={16.37} timeZone="Wien" />);
  await waitFor(() => expect(mockListeners.mag).toBeDefined());
  act(() => {
    mockListeners.accel({ x: 0, y: 0, z: 1 });
    for (const orientation of orientations) {
      mockListeners.motion({ orientation });
    }
    mockListeners.mag({ x: -20, y: 34.64, z: 0 });
  });
};

const setPlatform = (os: string) => {
  Object.defineProperty(Platform, 'OS', { value: os, writable: true, configurable: true });
};

const setWindow = (width: number, height: number) => {
  jest.spyOn(Dimensions, 'get').mockReturnValue({ width, height, scale: 1, fontScale: 1 });
};

const originalOS = Platform.OS;

beforeEach(() => {
  for (const name of Object.keys(mockListeners)) {
    delete mockListeners[name];
  }
});

afterEach(() => {
  setPlatform(originalOS);
  jest.restoreAllMocks();
});

describe('QiblaCompass — heading follows the top of the screen (Android: screen rotation)', () => {
  beforeEach(() => setPlatform('android'));

  it('portrait: the phone\'s top', async () => {
    await showHeading30(0);
    expect(screen.getByText('30°')).toBeTruthy();
  });

  it('turned left: 90° more', async () => {
    await showHeading30(90);
    expect(screen.getByText('120°')).toBeTruthy();
  });

  it('turned right: 90° less', async () => {
    await showHeading30(-90);
    expect(screen.getByText('300°')).toBeTruthy();
  });

  it('upside down: 180° more', async () => {
    await showHeading30(180);
    expect(screen.getByText('210°')).toBeTruthy();
  });
});

describe('QiblaCompass — heading follows the top of the screen (iOS: how the phone is held)', () => {
  beforeEach(() => setPlatform('ios'));

  it('portrait screen: a sideways phone changes nothing (rotation lock)', async () => {
    setWindow(400, 800);
    await showHeading30(-90);
    expect(screen.getByText('30°')).toBeTruthy();
  });

  it('turned left (iOS -90): 90° more', async () => {
    setWindow(800, 400);
    await showHeading30(-90);
    expect(screen.getByText('120°')).toBeTruthy();
  });

  it('turned right (iOS 90): 90° less', async () => {
    setWindow(800, 400);
    await showHeading30(90);
    expect(screen.getByText('300°')).toBeTruthy();
  });

  it('turned left, then laid flat: keeps the turn', async () => {
    setWindow(800, 400);
    await showHeading30(-90, 0);
    expect(screen.getByText('120°')).toBeTruthy();
  });
});
