import QiblaCompass from '@/components/QiblaCompass';
import { act, render, screen, waitFor } from '@testing-library/react-native';
import { Dimensions, Platform, StyleSheet } from 'react-native';

jest.mock('@/store/storage', () => ({
  mmkvStorage: { getItem: jest.fn(() => null), setItem: jest.fn(), removeItem: jest.fn() },
}));
jest.mock('@react-native-vector-icons/ionicons/static', () => {
  const React = require('react');
  return { Ionicons: ({ name }: { name: string }) => React.createElement('View', { testID: `icon-${name}` }) };
});
jest.mock('expo-router', () => ({ router: { navigate: jest.fn() }, useIsFocused: () => true }));

// The test sends the declination itself
let mockSendDeclination: ((degrees: number) => void) | undefined;
jest.mock('@/services/locationService', () => ({
  watchMagneticDeclination: jest.fn(async (onDeclination: (degrees: number) => void) => {
    mockSendDeclination = onDeclination;
    return { remove: jest.fn() };
  }),
}));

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

describe('QiblaCompass — readings around north', () => {
  // Phone lying flat, its top pointing to the given heading
  const reading = (heading: number) => {
    const rad = (heading * Math.PI) / 180;
    return { x: -40 * Math.sin(rad), y: 40 * Math.cos(rad), z: 0 };
  };

  const showReadings = async (...headings: number[]) => {
    render(<QiblaCompass loading={false} latitude={48.2} longitude={16.37} timeZone="Wien" />);
    await waitFor(() => expect(mockListeners.mag).toBeDefined());
    act(() => {
      mockListeners.accel({ x: 0, y: 0, z: 1 });
      mockListeners.motion({ orientation: 0 });
      for (const heading of headings) {
        mockListeners.mag(reading(heading));
      }
    });
  };

  beforeEach(() => setPlatform('android'));

  it('averages 359° and 1° to 0°, not 180°', async () => {
    await showReadings(359, 1);
    expect(screen.getByText('0°')).toBeTruthy();
  });

  it('averages 350°, 355° and 15° to 0°', async () => {
    await showReadings(350, 355, 15);
    expect(screen.getByText('0°')).toBeTruthy();
  });

  it('shows 359.7° as 0°, never 360°', async () => {
    await showReadings(359.7);
    expect(screen.getByText('0°')).toBeTruthy();
  });
});

describe('QiblaCompass — true north', () => {
  beforeEach(() => setPlatform('android'));

  it('adds the declination to the magnetic heading', async () => {
    render(<QiblaCompass loading={false} latitude={48.2} longitude={16.37} timeZone="Wien" />);
    await waitFor(() => expect(mockListeners.mag).toBeDefined());
    await waitFor(() => expect(mockSendDeclination).toBeDefined());
    act(() => {
      mockSendDeclination?.(5.7);
      mockListeners.accel({ x: 0, y: 0, z: 1 });
      mockListeners.motion({ orientation: 0 });
      mockListeners.mag({ x: -20, y: 34.64, z: 0 });
    });
    expect(screen.getByText('36°')).toBeTruthy();
  });

  it('stays on magnetic north until a declination arrives', async () => {
    await showHeading30(0);
    expect(screen.getByText('30°')).toBeTruthy();
  });
});

describe('QiblaCompass — no compass sensor', () => {
  it('explains that the direction cannot be shown', async () => {
    const { Magnetometer } = require('expo-sensors');
    Magnetometer.isAvailableAsync.mockResolvedValueOnce(false);
    render(<QiblaCompass loading={false} latitude={48.2} longitude={16.37} timeZone="Wien" />);
    expect(await screen.findByText(/no compass sensor/)).toBeTruthy();
    expect(screen.getByTestId('icon-compass-outline')).toBeTruthy();
  });

  it('shows the compass when the sensor is there', async () => {
    await showHeading30(0);
    expect(screen.queryByText(/no compass sensor/)).toBeNull();
  });
});

describe('QiblaCompass — layout', () => {
  const rootDirection = () => StyleSheet.flatten((screen.toJSON() as any).props.style).flexDirection;

  it('landscape: texts beside the compass, so it fits without scrolling', async () => {
    setWindow(800, 400);
    await showHeading30(0);
    expect(rootDirection()).toBe('row');
  });

  // Phone held upright: the "hold it flat" warning shows; its group decides where it sits
  const warningGroupPosition = async () => {
    render(<QiblaCompass loading={false} latitude={48.2} longitude={16.37} timeZone="Wien" />);
    await waitFor(() => expect(mockListeners.mag).toBeDefined());
    act(() => mockListeners.accel({ x: 0, y: 1, z: 0 }));
    // Nearest floating ancestor of the warning, if any
    let node = (await screen.findByText('Hold device flat')).parent;
    while (node) {
      if (StyleSheet.flatten(node.props.style)?.position === 'absolute') {
        return 'absolute';
      }
      node = node.parent;
    }
    return undefined;
  };

  it('landscape: warnings sit above the texts, not over the compass', async () => {
    setWindow(800, 400);
    expect(await warningGroupPosition()).toBeUndefined();
  });

  it('portrait: warnings float above the heading', async () => {
    setWindow(400, 800);
    expect(await warningGroupPosition()).toBe('absolute');
  });

  it('portrait: texts above and below the compass', async () => {
    setWindow(400, 800);
    await showHeading30(0);
    expect(rootDirection()).toBeUndefined();
  });
});

describe('QiblaCompass — direction to the Kaaba (published values)', () => {
  it.each([
    ['Vienna', 48.2082, 16.3738, '137°'],
    ['London', 51.5074, -0.1278, '119°'],
    ['New York', 40.7128, -74.006, '58°'],
    ['Jakarta', -6.2088, 106.8456, '295°'],
  ])('%s', async (_city, latitude, longitude, direction) => {
    render(<QiblaCompass loading={false} latitude={latitude} longitude={longitude} timeZone="" />);
    await waitFor(() => expect(mockListeners.mag).toBeDefined());
    expect(screen.getByText(direction)).toBeTruthy();
  });
});
