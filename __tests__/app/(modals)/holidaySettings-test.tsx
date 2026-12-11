import HolidaySettingsScreen from '@/app/(modals)/holidaySettings';
import { useHolidaysStore } from '@/store/holidaysStore';
import { useLanguageStore } from '@/store/languageStore';
import { useThemeStore } from '@/store/themeStore';
import { fireEvent, render, screen } from '@testing-library/react-native';

jest.mock('@/store/storage', () => ({
  mmkvStorage: { getItem: jest.fn(() => null), setItem: jest.fn(), removeItem: jest.fn() },
}));
jest.mock('@sentry/react-native', () => ({ captureException: jest.fn() }));
jest.mock('@/store/deviceSettingsStore', () => ({
  useDeviceSettingsStore: { getState: jest.fn(() => ({ internetConnection: true })) },
}));
const mockClose = jest.fn();
jest.mock('@/components/ModalSheet', () => {
  const React = require('react');
  const { View } = require('react-native');
  return React.forwardRef(({ children, footer }: any, ref: any) => {
    React.useImperativeHandle(ref, () => ({ close: mockClose }));
    return React.createElement(View, null, children, footer);
  });
});
jest.mock('@react-native-vector-icons/material-design-icons/static', () => ({ MaterialDesignIcons: () => null }));

const DATES = {
  ramadan_start: ['2027-02-08', '2028-01-28'],
  laylat_qadr: ['2027-03-06', '2028-02-23'],
  eid_fitr: ['2027-03-09', '2028-02-26'],
};

beforeEach(() => {
  jest.useFakeTimers().setSystemTime(new Date(2026, 11, 10, 12));
  mockClose.mockClear();
  useThemeStore.setState({ theme: {} as any });
  useLanguageStore.setState({
    tr: { labels: { localeDate: 'en-GB', days: 'days' }, buttons: { cancel: 'Cancel', save: 'Save' } } as any,
    language: 'en' as any,
  });
  useHolidaysStore.setState({ yearlyHolidays: DATES, originalDates: {} });
});

afterEach(() => {
  jest.useRealTimers();
});

describe('HolidaySettingsScreen', () => {
  it('shows the start and Eid of the next Ramadan', () => {
    render(<HolidaySettingsScreen />);
    expect(screen.getByText('Monday, 08 February 2027')).toBeTruthy();
    expect(screen.getByText('29 days  ·  Eid al-Fitr: Tuesday, 09 March 2027')).toBeTruthy();
  });

  it('previews the new dates and saves them', () => {
    render(<HolidaySettingsScreen />);
    fireEvent.press(screen.getByTestId('ramadan-plus'));
    expect(screen.getByText('Tuesday, 09 February 2027')).toBeTruthy();
    expect(screen.getByText(/Wednesday, 10 March 2027/)).toBeTruthy();
    expect(useHolidaysStore.getState().yearlyHolidays).toBe(DATES);

    fireEvent.press(screen.getByText('Save'));
    expect(useHolidaysStore.getState().yearlyHolidays).toEqual({
      ramadan_start: ['2027-02-09', '2028-01-28'],
      laylat_qadr: ['2027-03-07', '2028-02-23'],
      eid_fitr: ['2027-03-10', '2028-02-26'],
    });
    expect(mockClose).toHaveBeenCalled();
    // Still the saved date while the sheet closes, not moved twice
    expect(screen.getByText('Tuesday, 09 February 2027')).toBeTruthy();
  });

  it('cancel saves nothing', () => {
    render(<HolidaySettingsScreen />);
    fireEvent.press(screen.getByTestId('ramadan-minus'));
    fireEvent.press(screen.getByText('Cancel'));
    expect(useHolidaysStore.getState().yearlyHolidays).toBe(DATES);
    expect(mockClose).toHaveBeenCalled();
  });

  it('stops at 2 days each way', () => {
    render(<HolidaySettingsScreen />);
    for (let i = 0; i < 6; i++) fireEvent.press(screen.getByTestId('ramadan-plus'));
    expect(screen.getByText('Wednesday, 10 February 2027')).toBeTruthy();
    for (let i = 0; i < 12; i++) fireEvent.press(screen.getByTestId('ramadan-minus'));
    expect(screen.getByText('Saturday, 06 February 2027')).toBeTruthy();
  });

  it('counts the limit from the calendar date, however often it is saved', () => {
    const openAndPress = (icon: string, times: number) => {
      const { unmount } = render(<HolidaySettingsScreen />);
      for (let i = 0; i < times; i++) fireEvent.press(screen.getByTestId(`ramadan-${icon}`));
      fireEvent.press(screen.getByText('Save'));
      unmount();
    };
    const start = () => useHolidaysStore.getState().yearlyHolidays?.ramadan_start?.[0];

    openAndPress('plus', 1);
    expect(start()).toBe('2027-02-09');
    openAndPress('plus', 5);
    expect(start()).toBe('2027-02-10');
    openAndPress('plus', 5);
    expect(start()).toBe('2027-02-10');

    openAndPress('minus', 9);
    expect(start()).toBe('2027-02-06');
    openAndPress('minus', 9);
    expect(start()).toBe('2027-02-06');

    openAndPress('plus', 2);
    expect(useHolidaysStore.getState().yearlyHolidays).toEqual(DATES);
  });

  it('can undo a change that ended Ramadan', () => {
    jest.setSystemTime(new Date(2027, 2, 8, 12)); // last day
    const { unmount } = render(<HolidaySettingsScreen />);
    fireEvent.press(screen.getByTestId('ramadan-minus'));
    fireEvent.press(screen.getByText('Save'));
    unmount();

    render(<HolidaySettingsScreen />);
    fireEvent.press(screen.getByTestId('ramadan-plus'));
    fireEvent.press(screen.getByText('Save'));
    expect(useHolidaysStore.getState().yearlyHolidays).toEqual(DATES);
  });

  it.each([
    ['during Ramadan', new Date(2027, 1, 20), /February 2027/],
    ['6 days after Eid', new Date(2027, 2, 15), /February 2027/],
    ['a week after Eid', new Date(2027, 2, 16), /28 January 2028/],
  ])('shows the right Ramadan %s', (_, today, start) => {
    jest.setSystemTime(today);
    render(<HolidaySettingsScreen />);
    expect(screen.getByText(start)).toBeTruthy();
  });

  it('opens on the changed date and can move it back', () => {
    useHolidaysStore.setState({ yearlyHolidays: { ramadan_start: ['2027-02-09'], laylat_qadr: ['2027-03-07'], eid_fitr: ['2027-03-10'] } });
    render(<HolidaySettingsScreen />);
    expect(screen.getByText('Tuesday, 09 February 2027')).toBeTruthy();

    fireEvent.press(screen.getByTestId('ramadan-minus'));
    fireEvent.press(screen.getByText('Save'));
    expect(useHolidaysStore.getState().yearlyHolidays).toEqual({ ramadan_start: ['2027-02-08'], laylat_qadr: ['2027-03-06'], eid_fitr: ['2027-03-09'] });
  });
});
