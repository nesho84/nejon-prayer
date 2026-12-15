import { showFeedbackModal } from '@/components/FeedbackModal';
import { sendFeedback } from '@/services/feedbackService';
import { useModalStore } from '@/store/modalStore';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Platform } from 'react-native';

jest.mock('@/store/storage', () => ({
  mmkvStorage: { getItem: jest.fn(() => null), setItem: jest.fn(), removeItem: jest.fn() },
}));
jest.mock('expo-router', () => ({ router: { navigate: jest.fn() } }));
jest.mock('@/services/feedbackService', () => ({ sendFeedback: jest.fn() }));
jest.mock('@/services/billingService', () => ({}));
jest.mock('@/services/adsService', () => ({}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@react-native-vector-icons/ionicons/static', () => {
  const React = require('react');
  return { Ionicons: ({ name }: any) => React.createElement('View', { testID: `icon-${name}` }) };
});
jest.mock('@react-native-vector-icons/material-design-icons/static', () => {
  const React = require('react');
  return { MaterialDesignIcons: ({ name }: any) => React.createElement('View', { testID: `mdi-${name}` }) };
});

const mockSendFeedback = sendFeedback as jest.Mock;

const show = () => useModalStore.getState().show as jest.Mock;
const hide = () => useModalStore.getState().hide as jest.Mock;

// Renders the content of the modal that was shown, so its buttons can be pressed
const renderShownModal = () => render(show().mock.calls[0][0].component);

// Shows the modal like About does and moves past the intro to the rating step
const showAtRating = () => {
  showFeedbackModal();
  renderShownModal();
  fireEvent.press(screen.getByText('Start'));
};

// Answers the rating step and moves on
const rateAndNext = (stars = 4) => {
  fireEvent.press(screen.getByTestId(`star-${stars}`));
  fireEvent.press(screen.getByText('Next'));
};

beforeEach(() => {
  jest.clearAllMocks();
  useModalStore.setState({ visible: false, show: jest.fn(), hide: jest.fn() } as any);
});

describe('sending', () => {
  beforeEach(() => {
    showAtRating();
  });

  // Rating 4 → two "most used" chips → nothing on "improve" → "Maybe" → message
  const answerAll = () => {
    rateAndNext(4);
    fireEvent.press(screen.getByText('Prayer times'));
    fireEvent.press(screen.getByText('Qibla'));
    fireEvent.press(screen.getByText('Next'));
    fireEvent.press(screen.getByText('Next'));
    fireEvent.press(screen.getByText('Maybe'));
    fireEvent.press(screen.getByText('Next'));
    fireEvent.changeText(screen.getByPlaceholderText('Write your ideas here...'), '  More reciters please  ');
  };

  it('sends the ids, rating and trimmed message, then shows the thank-you step', async () => {
    mockSendFeedback.mockResolvedValue({ ok: true });
    answerAll();
    fireEvent.press(screen.getByText('Send'));

    expect(await screen.findByText('Thank you!')).toBeTruthy();
    expect(mockSendFeedback).toHaveBeenCalledWith({
      rating: 4,
      answers: { most_used: ['prayer_times', 'qibla'], donation_interest: 'maybe' },
      message: 'More reciters please',
      language: 'en',
    });
  });

  it.each([
    ['offline', 'No internet connection. Check your connection and try again.'],
    ['server', 'Something went wrong. Please try again.'],
  ])('shows the %s error step, and Retry resends the kept answers', async (error, text) => {
    mockSendFeedback.mockResolvedValueOnce({ error }).mockResolvedValueOnce({ ok: true });
    answerAll();
    fireEvent.press(screen.getByText('Send'));

    expect(await screen.findByText(text)).toBeTruthy();
    expect(screen.getByText('Error')).toBeTruthy();
    expect(screen.queryByText('What should we improve or add?')).toBeNull();

    fireEvent.press(screen.getByText('Retry'));
    expect(await screen.findByText('Thank you!')).toBeTruthy();
    expect(mockSendFeedback).toHaveBeenCalledTimes(2);
    expect(mockSendFeedback.mock.calls[1][0]).toEqual(mockSendFeedback.mock.calls[0][0]);
  });

  it('a second failure stays on the error step', async () => {
    mockSendFeedback.mockResolvedValue({ error: 'server' });
    answerAll();
    fireEvent.press(screen.getByText('Send'));
    await screen.findByText('Error');

    fireEvent.press(screen.getByText('Retry'));
    await screen.findByText('Retry');

    expect(mockSendFeedback).toHaveBeenCalledTimes(2);
    expect(screen.getByText('Something went wrong. Please try again.')).toBeTruthy();
  });

  it('the rate limit has no Retry — only Close', async () => {
    mockSendFeedback.mockResolvedValue({ error: 'rateLimited' });
    answerAll();
    fireEvent.press(screen.getByText('Send'));

    expect(await screen.findByText('Too many submissions today. Please try again tomorrow.')).toBeTruthy();
    expect(screen.queryByText('Retry')).toBeNull();

    fireEvent.press(screen.getByText('Close'));
    expect(hide()).toHaveBeenCalledWith('close');
  });

  it('the thank-you step has no support link on iOS for now', async () => {
    (Platform as { OS: string }).OS = 'ios';
    mockSendFeedback.mockResolvedValue({ ok: true });
    answerAll();
    fireEvent.press(screen.getByText('Send'));
    await screen.findByText('Thank you!');

    expect(screen.queryByText('Support the app')).toBeNull();
  });
});
