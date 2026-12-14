import PrayerIcon from '@/components/PrayerIcon';
import { render, screen } from '@testing-library/react-native';

jest.mock('@react-native-vector-icons/ionicons/static', () => {
  const React = require('react');
  return { Ionicons: ({ name }: { name: string }) => React.createElement('View', { testID: `ion-${name}` }) };
});
jest.mock('@react-native-vector-icons/material-design-icons/static', () => {
  const React = require('react');
  return { MaterialDesignIcons: ({ name }: { name: string }) => React.createElement('View', { testID: `mci-${name}` }) };
});

describe('PrayerIcon', () => {
  // Unknown names fall back to time-outline; names are case-insensitive
  it.each([
    ['Fajr', 'ion-moon-outline'],
    ['Imsak', 'ion-time-outline'],
    ['Sunrise', 'mci-weather-sunset-up'],
    ['Dhuhr', 'ion-sunny'],
    ['Asr', 'ion-partly-sunny-outline'],
    ['Maghrib', 'mci-weather-sunset-down'],
    ['Isha', 'ion-moon-sharp'],
    ['Midnight', 'ion-time-outline'],
    ['FAJR', 'ion-moon-outline'],
  ])('renders the right icon for %s (%s)', (name, testId) => {
    render(<PrayerIcon name={name} size={24} color="#fff" />);
    expect(screen.getByTestId(testId)).toBeTruthy();
  });
});
