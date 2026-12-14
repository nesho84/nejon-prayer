import QuotesCarouselCard from '@/components/QuotesCarouselCard';
import { QUOTES_TR } from '@/constants/translations/quotes.tr';
import { useLanguageStore } from '@/store/languageStore';
import { useThemeStore } from '@/store/themeStore';
import { fireEvent, render, screen } from '@testing-library/react-native';

jest.mock('@/store/storage', () => ({
  mmkvStorage: { getItem: jest.fn(() => null), setItem: jest.fn(), removeItem: jest.fn() },
}));
jest.mock('@react-native-vector-icons/ionicons/static', () => {
  const React = require('react');
  return { Ionicons: ({ name }: { name: string }) => React.createElement('View', { testID: `icon-${name}` }) };
});

const mockTheme = { accent: '#007AFF', text2: '#555', card: '#fff' };

beforeEach(() => {
  useThemeStore.setState({ theme: mockTheme as any });
  useLanguageStore.setState({ language: 'en' as any });
});

describe('QuotesCarouselCard', () => {
  it('shows no quote before its width is known', () => {
    render(<QuotesCarouselCard />);
    expect(screen.queryAllByTestId('icon-book-outline')).toHaveLength(0);
  });

  it('shows 7 different quotes once its width is known', () => {
    const { UNSAFE_getAllByType } = render(<QuotesCarouselCard />);
    const { View } = require('react-native');

    // fire onLayout to set containerWidth
    const views = UNSAFE_getAllByType(View);
    const layoutView = views.find(v => v.props.onLayout);

    if (!layoutView) {
      throw new Error('onLayout View not found');
    }

    fireEvent(layoutView, 'layout', { nativeEvent: { layout: { width: 300 } } });

    // Seven different quotes, each in its own card
    expect(screen.getAllByTestId('icon-book-outline')).toHaveLength(7);
    expect(QUOTES_TR.en.filter((quote) => screen.queryByText(quote))).toHaveLength(7);
  });
});
