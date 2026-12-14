import AppCard from "@/components/AppCard";
import AppLayout from "@/components/AppLayout";
import { globalStyles } from "@/constants/styles";
import { QUOTES_TR } from "@/constants/translations/quotes.tr";
import { useLanguageStore } from "@/store/languageStore";
import { useThemeStore } from "@/store/themeStore";
import { copyText, shareText } from "@/utils/system";
import { Feather } from "@react-native-vector-icons/feather/static";
import { MaterialDesignIcons } from "@react-native-vector-icons/material-design-icons/static";
import { FlashList } from "@shopify/flash-list";
import { useCallback, useMemo, useRef, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function QuotesScreen() {
  // Stores
  const theme = useThemeStore((state) => state.theme);
  const tr = useLanguageStore((state) => state.tr);
  const language = useLanguageStore((state) => state.language);

  // Local state
  const [currentQuote, setCurrentQuote] = useState(1);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [sharedId, setSharedId] = useState<number | null>(null);
  // Pending label resets: a new tap cancels the old one
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sharedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Safe area insets
  const insets = useSafeAreaInsets();
  const topInset = 12;
  const bottomInset = insets.bottom + 12;

  // ------------------------------------------------------------
  // Quotes data
  // ------------------------------------------------------------
  const quotes = useMemo(() => {
    return QUOTES_TR[language as keyof typeof QUOTES_TR] ?? QUOTES_TR.en;
  }, [language]);

  // ------------------------------------------------------------
  // Progress tracking
  // ------------------------------------------------------------
  const handleScroll = useCallback((e: { nativeEvent: { contentOffset: { y: number }; contentSize: { height: number }; layoutMeasurement: { height: number } } }) => {
    const { contentOffset: { y }, contentSize: { height: contentH }, layoutMeasurement: { height: layoutH } } = e.nativeEvent;
    const maxScroll = contentH - layoutH;
    if (maxScroll <= 0) return;
    const q = Math.min(quotes.length, Math.max(1, Math.ceil((y / maxScroll) * quotes.length)));
    setCurrentQuote(q);
  }, [quotes.length]);

  // ------------------------------------------------------------
  // Share text cross-platform
  // ------------------------------------------------------------
  const handleShare = async (id: number, title: string, body: string) => {
    if (await shareText(title, body)) {
      setSharedId(id);
      if (sharedTimer.current) {
        clearTimeout(sharedTimer.current);
      }
      sharedTimer.current = setTimeout(() => setSharedId(null), 10000);
    }
  };

  // ------------------------------------------------------------
  // Copy text (title + message)
  // ------------------------------------------------------------
  const handleCopy = async (id: number, title: string, body: string) => {
    if (await copyText(title, body)) {
      setCopiedId(id);
      if (copiedTimer.current) {
        clearTimeout(copiedTimer.current);
      }
      copiedTimer.current = setTimeout(() => setCopiedId(null), 2000);
    }
  };

  // ------------------------------------------------------------
  // Render quote item with actions
  // ------------------------------------------------------------
  const renderItem = useCallback(({ item, index }: { item: string; index: number }) => (
    <AppCard style={[styles.quoteCard, { backgroundColor: theme.card }]}>
      <View style={styles.quoteHeader}>
        <View style={[styles.quoteIcon, { backgroundColor: theme.gold + '25' }]}>
          <MaterialDesignIcons name="format-quote-open" size={20} color={theme.gold} />
        </View>
        <Text style={[styles.quoteText, { color: theme.text2 }]}>{item}</Text>
      </View>

      <View style={styles.actionsRow}>
        {/* Copy button */}
        <TouchableOpacity
          onPress={() => handleCopy(index, tr.labels.quotes, item)}
          style={globalStyles.actionButton}
        >
          <Feather name={copiedId === index ? "check" : "copy"} size={16} color={copiedId === index ? theme.success : theme.actionLink} />
          <Text style={[globalStyles.actionText, { color: copiedId === index ? theme.success : theme.actionLink }]}>
            {copiedId === index ? tr.buttons.copied : tr.buttons.copy}
          </Text>
        </TouchableOpacity>
        {/* Share button */}
        <TouchableOpacity
          onPress={() => handleShare(index, tr.labels.quotes, item)}
          style={globalStyles.actionButton}
        >
          <Feather name={sharedId === index ? "check" : "share-2"} size={16} color={sharedId === index ? theme.success : theme.actionLink} />
          <Text style={[globalStyles.actionText, { color: sharedId === index ? theme.success : theme.actionLink }]}>
            {sharedId === index ? tr.buttons.shared : tr.buttons.share}
          </Text>
        </TouchableOpacity>
      </View>
    </AppCard>
  ), [copiedId, sharedId, theme, tr]);

  // Main Content
  return (
    <AppLayout>

      {/* PROGRESS */}
      <View style={[globalStyles.progressWrapper, { backgroundColor: theme.statusbar, borderBottomColor: theme.divider2 }]}>
        <View style={[globalStyles.progressTrack, { backgroundColor: theme.border }]}>
          <View style={[globalStyles.progressFill, { backgroundColor: theme.accent2, width: `${(currentQuote / quotes.length) * 100}%` as any }]} />
        </View>
        <Text style={[styles.progressText, { color: theme.placeholder }]}>
          {currentQuote} / {quotes.length}
        </Text>
      </View>

      {/* QUOTES List */}
      <FlashList
        data={quotes}
        keyExtractor={(_, idx) => String(idx)}
        ListHeaderComponent={
          // HEADER
          <AppCard style={[globalStyles.headerCard, { borderColor: theme.accent2, backgroundImage: `linear-gradient(160deg, ${theme.gold}40 0%, ${theme.card} 70%)` }]}>
            <View style={globalStyles.headerRow}>
              <View style={globalStyles.headerText}>
                <Text style={[globalStyles.headerTitle, { color: theme.text }]}>{tr.labels.quotes}</Text>
                <Text style={[globalStyles.headerSubtitle, { color: theme.textSecondary }]}>{tr.labels.quotesDesc}</Text>
              </View>
              <View style={[globalStyles.headerIcon, { backgroundColor: theme.gold + '25' }]}>
                <MaterialDesignIcons name="book-outline" size={26} color={theme.gold} />
              </View>
            </View>
          </AppCard>
        }
        renderItem={renderItem}
        ListFooterComponent={
          // FOOTER
          <AppCard style={[styles.footerCard, { backgroundColor: theme.card, borderLeftColor: theme.placeholder }]}>
            <Text style={[styles.footerText, { color: theme.placeholder }]}>
              {tr.labels.quotesFooter}
            </Text>
          </AppCard>
        }
        contentContainerStyle={{ paddingTop: topInset, paddingBottom: bottomInset }}
        showsVerticalScrollIndicator={false}
        onScroll={handleScroll}
      />

    </AppLayout>
  );
}

const styles = StyleSheet.create({
  // Progress indicator
  progressText: {
    fontSize: 12,
    fontWeight: "600",
    minWidth: 40,
    textAlign: "right",
  },

  // Quote cards
  quoteCard: {
    padding: 16,
    marginHorizontal: 8,
    marginBottom: 10,
    gap: 16,
  },
  quoteHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  quoteIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  quoteText: {
    flex: 1,
    fontSize: 15,
    lineHeight: 22,
    fontWeight: "400",
    textAlign: "justify",
  },

  // Action Buttons
  // Cancels the buttons' padding
  actionsRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 8,
    marginRight: -8,
    marginTop: -9.5,
    marginBottom: -5.5,
  },

  // Footer card
  footerCard: {
    padding: 22,
    borderLeftWidth: 4,
    marginHorizontal: 8,
    marginBottom: 10,
  },
  footerText: {
    fontSize: 14,
    lineHeight: 22,
    fontWeight: "400",
    fontStyle: "italic",
    textAlign: "justify",
  },
});
