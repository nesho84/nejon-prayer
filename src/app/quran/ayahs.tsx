import AppLayout from '@/components/AppLayout';
import AppLoading from '@/components/AppLoading';
import QuranAyahRow from '@/components/QuranAyahRow';
import { showStoreReviewModal } from '@/components/StoreReviewModal';
import AppNotice from '@/components/AppNotice';
import { APPLE_STORE_URL, GOOGLE_PLAY_URL } from '@/constants/links';
import { globalStyles, HIT_SLOP_8, LINE_1PX } from '@/constants/styles';
import { canShowStoreReview } from '@/hooks/useAutoModalsSync';
import { useDebugStore } from '@/debug/debugStore';
import { useDeviceSettingsStore } from '@/store/deviceSettingsStore';
import { useLanguageStore } from '@/store/languageStore';
import { useModalStore } from '@/store/modalStore';
import { useQuranStore } from '@/store/quranStore';
import { useThemeStore } from '@/store/themeStore';
import { Verse } from '@/types/quran.types';
import { shareText } from '@/utils/system';
import { Ionicons } from "@react-native-vector-icons/ionicons/static";
import { MaterialDesignIcons } from "@react-native-vector-icons/material-design-icons/static";
import { FlashList, FlashListRef, ViewToken } from "@shopify/flash-list";
import * as Haptics from 'expo-haptics';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Reading position (ayah number within the surah) that triggers the store review request
const REVIEW_AYAH = 20;

export default function AyahsScreen() {
  const { surahId, surahName, readingMode } = useLocalSearchParams();
  const surahIdNum = parseInt(surahId as string, 10);
  const surahNameStr = surahName as string;
  const mode = (readingMode as string) || "reading";

  // Stores
  const theme = useThemeStore((state) => state.theme);
  const language = useLanguageStore((state) => state.language);
  const tr = useLanguageStore((state) => state.tr);
  const internetConnection = useDeviceSettingsStore((state) => state.internetConnection);

  // Quran Store
  const ayahs = useQuranStore((state) => state.ayahs);
  const isLoadingAyahs = useQuranStore((state) => state.isLoadingAyahs);
  const isQuranReady = useQuranStore((state) => state.isQuranReady);
  const ayahsError = useQuranStore((state) => state.ayahsError);
  const lastReadSurahId = useQuranStore((state) => state.lastReadSurahId);
  const lastReadAyahId = useQuranStore((state) => state.lastReadAyahId);
  const lastKhatamSurahId = useQuranStore((state) => state.lastKhatamSurahId);
  const lastKhatamAyahId = useQuranStore((state) => state.lastKhatamAyahId);
  const arabicFontSize = useQuranStore((state) => state.arabicFontSize);
  const translationFontSize = useQuranStore((state) => state.translationFontSize);
  const arabicFontKey = useQuranStore((state) => state.arabicFontKey);
  const selectedEditions = useQuranStore((state) => state.selectedEditions);
  const getSurahById = useQuranStore((state) => state.getSurahById);
  const fetchAyahs = useQuranStore((state) => state.fetchAyahs);
  const setLastRead = useQuranStore((state) => state.setLastRead);
  const setLastKhatam = useQuranStore((state) => state.setLastKhatam);
  const completeKhatam = useQuranStore((state) => state.completeKhatam);
  const favoriteAyahs = useQuranStore((state) => state.favoriteAyahs);
  const toggleAyahFavorite = useQuranStore((state) => state.toggleAyahFavorite);
  const isAyahFavorite = useQuranStore((state) => state.isAyahFavorite);

  // DEBUG: force-show the translation notice (Debug Panel toggle)
  const forceNoTranslation = useDebugStore((state) => state.forceError === "noTranslation");

  // Local state / refs
  const [selectedAyah, setSelectedAyah] = useState<number | null>(() => {
    if (mode === "reading") {
      return lastReadSurahId === surahIdNum ? lastReadAyahId : null;
    } else {
      return lastKhatamSurahId === surahIdNum ? lastKhatamAyahId : null;
    }
  });
  const flashListRef = useRef<FlashListRef<Verse>>(null);
  const scrollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasScrolledRef = useRef(false);
  // Counts the Khatam once, however often its button is tapped
  const [khatamCompleted, setKhatamCompleted] = useState(false);
  // Retry keeps the page: the notice button shows the spinner, not the full-screen loading
  const [retrying, setRetrying] = useState(false);
  const userInteractedRef = useRef(false);

  // Safe area insets
  const insets = useSafeAreaInsets();
  const topInset = 12;
  const bottomInset = insets.bottom + 12;

  // Arabic verses — always from local JSON
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const verses = getSurahById(surahIdNum)?.verses ?? [];

  // ------------------------------------------------------------
  // Translation keyed by verse number for fast lookup
  // ------------------------------------------------------------
  const translationMap = useMemo(() =>
    new Map(ayahs?.map((a) => [a.numberInSurah, a.text])),
    [ayahs]);

  // ------------------------------------------------------------
  // Fetch translation when ready or language changes (Arabic only clears an old error)
  // ------------------------------------------------------------
  useEffect(() => {
    if (!isQuranReady) return;

    // FlashList will remount after fetch; re-enable scroll-to-last-read
    hasScrolledRef.current = false;

    fetchAyahs(surahIdNum);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isQuranReady, language, selectedEditions]);

  // ------------------------------------------------------------
  // Retry the translation download
  // ------------------------------------------------------------
  const handleRetry = async () => {
    setRetrying(true);
    try {
      await fetchAyahs(surahIdNum);
    } catch (err) {
      console.error("Ayahs retry failed:", err);
    } finally {
      setRetrying(false);
    }
  };

  // ------------------------------------------------------------
  // Internet back while the translation notice shows: retry by itself.
  // After the fetch effect above, which already cleared the error on a fresh open
  // ------------------------------------------------------------
  useEffect(() => {
    if (!isQuranReady || !internetConnection || !useQuranStore.getState().ayahsError) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    handleRetry();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [internetConnection]);

  // ------------------------------------------------------------
  // Scroll to the last-read ayah
  // ------------------------------------------------------------
  const scrollToAyah = useCallback(() => {
    if (!selectedAyah) return;

    const index = verses.findIndex(v => v.id === selectedAyah);
    if (index === -1) return;

    flashListRef.current?.scrollToIndex({ index, animated: false });
  }, [selectedAyah, verses]);

  // ------------------------------------------------------------
  // Handle viewable items change to update last read only after user interaction.
  // Identity stays stable for FlashList: params and store setters never change per mount
  // ------------------------------------------------------------
  const onViewableItemsChanged = useCallback(({ viewableItems }: { viewableItems: ViewToken<Verse>[] }) => {
    if (!userInteractedRef.current) return; // <-- do nothing until user scrolls or taps

    const firstVisible = viewableItems[0]?.item;
    if (!firstVisible) return;

    if (scrollTimeoutRef.current) {
      clearTimeout(scrollTimeoutRef.current);
    }

    scrollTimeoutRef.current = setTimeout(() => {
      // Stored position before this write, to spot the moment reading reaches REVIEW_AYAH
      const { lastReadAyahId, lastKhatamAyahId } = useQuranStore.getState();
      const previousAyahId = (mode === "reading" ? lastReadAyahId : lastKhatamAyahId) ?? 0;

      // setSelectedAyah(firstVisible.id); // <-- optional: update selected on scroll
      if (mode === "reading") {
        setLastRead(surahIdNum, surahNameStr, firstVisible.id);
      } else {
        setLastKhatam(surahIdNum, surahNameStr, firstVisible.id);
      }

      // Reading reached ayah REVIEW_AYAH — ask for a store review
      if (previousAyahId < REVIEW_AYAH && firstVisible.id >= REVIEW_AYAH && canShowStoreReview()) {
        showStoreReviewModal();
      }
    }, 200);
  }, [mode, surahIdNum, surahNameStr, setLastRead, setLastKhatam]);

  // ------------------------------------------------------------
  // Render a single ayah row
  // ------------------------------------------------------------
  const renderAyahItem = useCallback(({ item }: { item: Verse }) => {
    // Arabic needs no translation — show transliteration instead
    const ayahTranslation = language === "ar" ? item.transliteration : (translationMap.get(item.id) ?? null);

    return (
      <QuranAyahRow
        surahId={surahIdNum}
        surahName={surahNameStr}
        verse={item}
        translation={ayahTranslation}
        theme={theme}
        tr={tr}
        arabicFontSize={arabicFontSize}
        translationFontSize={translationFontSize}
        arabicFontKey={arabicFontKey}
        isSelected={selectedAyah === item.id}
        isAyahFavorited={isAyahFavorite(surahIdNum, item.id)}
        onPress={() => {
          userInteractedRef.current = true;
          setSelectedAyah(item.id);
          if (mode === "reading") {
            setLastRead(surahIdNum, surahNameStr, item.id);
          } else {
            setLastKhatam(surahIdNum, surahNameStr, item.id);
          }
        }}
        onToggleAyahFavorite={() => toggleAyahFavorite({
          surahId: surahIdNum,
          surahName: surahNameStr,
          ayahId: item.id,
          arabicText: item.text,
          translation: ayahTranslation,
        })}
      />
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [surahIdNum, surahNameStr, mode, theme, tr, arabicFontSize, translationFontSize, arabicFontKey, selectedAyah, translationMap, setLastRead, setLastKhatam, favoriteAyahs, toggleAyahFavorite, isAyahFavorite]);

  // ------------------------------------------------------------
  // Share the Khatam celebration
  // ------------------------------------------------------------
  const handleShare = useCallback(async (khatamCount: number) => {
    const storeUrl = Platform.OS === "ios" ? APPLE_STORE_URL : GOOGLE_PLAY_URL;
    // The count only from the 2nd Khatam on
    const message = khatamCount > 1
      ? tr.labels.khatamShareMessageCount.replace('{count}', String(khatamCount))
      : tr.labels.khatamShareMessage;
    const hadith = `“${tr.labels.khatamHadith}” ${tr.labels.khatamHadithSource}`;
    await shareText(tr.labels.khatamShareTitle, `${message}\n\n${hadith}\n\n${tr.labels.khatamShareVia}\n${storeUrl}`);
    router.back();
  }, [tr]);

  // ------------------------------------------------------------
  // Footer: Next Surah button (or Complete Khatam on surah 114)
  // ------------------------------------------------------------
  const renderFooter = useCallback(() => {
    if (surahIdNum === 114) {
      if (mode !== "khatam") return null;

      return (
        <View style={[styles.footerCard, { backgroundColor: theme.gold + '18', borderColor: theme.divider2 }]}>
          <Pressable
            style={({ pressed }) => [styles.footerCardContent, { opacity: pressed ? 0.7 : 1 }]}
            android_ripple={{ color: theme.pressed, borderless: false }}
            disabled={khatamCompleted}
            onPress={() => {
              setKhatamCompleted(true);
              completeKhatam();
              const { khatamCount } = useQuranStore.getState();
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

              // Show Khatam celebration modal
              useModalStore.getState().show({
                type: 'alert',
                celebrationAnimation: true,
                // Only OK or Share, which both leave the finished Khatam
                dismissable: false,
                component: (
                  <View style={globalStyles.bannerContainer}>
                    <View style={[styles.modalIconCircle, { backgroundColor: theme.gold + '20' }]}>
                      <Text style={styles.modalIconEmoji}>📖</Text>
                    </View>
                    <Text style={[globalStyles.bannerTitle, { color: theme.text, marginBottom: 1 }]}>{tr.labels.khatamCompleteTitle}</Text>
                    <Text style={[globalStyles.bannerMessage, { color: theme.textMuted }]}>{tr.labels.khatamCompleteMessage}</Text>
                    <View style={globalStyles.statTiles}>
                      <View style={[globalStyles.statTile, { backgroundColor: theme.gold + '15', borderColor: theme.borderGold }]}>
                        <Text style={[globalStyles.statTileValue, { color: theme.accent }]}>{khatamCount}</Text>
                        <Text style={[globalStyles.statTileLabel, { color: theme.textSecondary }]}>{tr.labels.khatam}</Text>
                      </View>
                      <View style={[globalStyles.statTile, { backgroundColor: theme.text + '15', borderColor: 'transparent' }]}>
                        <Text style={[globalStyles.statTileValue, { color: theme.text2 }]}>114</Text>
                        <Text style={[globalStyles.statTileLabel, { color: theme.textSecondary }]}>{tr.labels.surahs}</Text>
                      </View>
                      <View style={[globalStyles.statTile, { backgroundColor: theme.text + '15', borderColor: 'transparent' }]}>
                        <Text style={[globalStyles.statTileValue, { color: theme.text2 }]}>6236</Text>
                        <Text style={[globalStyles.statTileLabel, { color: theme.textSecondary }]}>{tr.labels.ayahs}</Text>
                      </View>
                    </View>
                    <View style={[globalStyles.quoteCard, { backgroundColor: theme.gold + '15' }]}>
                      <MaterialDesignIcons name="format-quote-open" size={20} color={theme.gold} />
                      <Text style={[globalStyles.quoteCardText, { color: theme.text2 }]}>{tr.labels.khatamHadith}</Text>
                      <Text style={[globalStyles.quoteCardSource, { color: theme.textMuted }]}>{tr.labels.khatamHadithSource}</Text>
                    </View>
                  </View>
                ),
                buttons: [
                  {
                    label: 'OK',
                    action: 'ok',
                    onPress: () => router.back(),
                    buttonStyle: { backgroundColor: theme.overlay },
                    labelStyle: { fontSize: 16, fontWeight: '600', color: theme.text2 },
                  },
                  {
                    label: tr.buttons.share,
                    action: 'share',
                    icon: <Ionicons name="share-social-outline" size={17} color={theme.islamicGreen} />,
                    onPress: () => handleShare(khatamCount),
                    buttonStyle: { backgroundColor: theme.islamicGreen + '20', borderWidth: 1, borderColor: theme.islamicGreen + '40' },
                    labelStyle: { fontSize: 16, fontWeight: '600', color: theme.islamicGreen },
                  }
                ],
              });
            }}
          >
            <View style={[styles.footerIcon, { backgroundColor: theme.gold + '25' }]}>
              <Ionicons name="checkmark-circle-outline" size={22} color={theme.gold} />
            </View>
            <Text style={[styles.footerCardLabel, { color: theme.gold }]}>
              {tr.labels.khatamFinish}
            </Text>
          </Pressable>
        </View>
      );
    }

    // For other surahs, show "Next Surah" button in both modes
    const nextSurah = getSurahById(surahIdNum + 1);
    if (!nextSurah) return null;

    return (
      // "Next Surah" Button
      <View style={[styles.footerCard, { backgroundColor: theme.overlayLight, borderColor: theme.divider2 }]}>
        <Pressable
          style={({ pressed }) => [styles.footerCardContent, { opacity: pressed ? 0.7 : 1 }]}
          android_ripple={{ color: theme.pressed, borderless: false }}
          onPress={() => {
            if (mode === "khatam") {
              const firstAyahId = nextSurah.verses?.[0]?.id ?? null;
              if (firstAyahId !== null) {
                setLastKhatam(nextSurah.id, nextSurah.transliteration, firstAyahId);
              }
            }
            router.replace({
              pathname: "/quran/ayahs",
              params: {
                surahId: nextSurah.id,
                surahName: nextSurah.transliteration,
                readingMode: mode,
              },
            });
          }}
        >
          <View style={[styles.footerIcon, { backgroundColor: theme.gold + '20' }]}>
            <Ionicons name="arrow-forward-circle-outline" size={22} color={theme.gold} />
          </View>
          <View style={styles.footerCardText}>
            <Text style={[styles.footerCardHint, { color: theme.text2 }]}>
              {tr.labels.nextSurah}
            </Text>
            <Text style={[styles.footerCardLabel, { color: theme.text }]}>
              {nextSurah.transliteration}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={theme.gold} />
        </Pressable>
      </View>
    );
  }, [surahIdNum, mode, theme, tr, getSurahById, setLastKhatam, completeKhatam, handleShare, khatamCompleted]);

  // Loading state
  if (isLoadingAyahs && !retrying) {
    return <AppLoading text={tr.labels.loading} />;
  }

  // Main Component
  return (
    <AppLayout>

      {/* Top Navigation bar */}
      <Stack.Screen
        options={{
          title: surahNameStr,
          headerRight: () => (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 32 }}>
              {/* Quran Settings Icon */}
              <Pressable
                style={({ pressed }) => [globalStyles.iconButton, { marginRight: -8 }, pressed && { backgroundColor: theme.pressed }]}
                hitSlop={HIT_SLOP_8}
                disabled={isLoadingAyahs}
                onPress={() => router.navigate('/(sheets)/quranSettings')}
                accessibilityRole="button"
                accessibilityLabel={tr.labels.quranSettingsTitle}
              >
                <Ionicons name="settings-outline" size={24} color={theme.text2} />
              </Pressable>
            </View>
          ),
        }}
      />

      {/* Translation failed (offline): the Arabic text is local, so only this notice is shown.
          Above the list, so scrolling to the last-read ayah can't hide it */}
      {(!!ayahsError || retrying || forceNoTranslation) && (
        <View style={styles.translationNotice}>
          <AppNotice
            type={internetConnection ? "error" : "warning"}
            variant="button"
            icon={internetConnection
                ? <Ionicons name="alert-circle-outline" size={22} color={theme.danger} />
                : <Ionicons name="cloud-offline-outline" size={22} color={theme.accent} />}
            message={tr.labels.quranAyahsError}
            buttonText={tr.buttons.retry}
            buttonIcon={<Ionicons name="refresh" size={18} color={internetConnection ? theme.danger : theme.accent} />}
            loading={retrying}
            onPress={handleRetry}
          />
        </View>
      )}

      {/* AYAHS List */}
      <FlashList
        ref={flashListRef}
        data={verses}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderAyahItem}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={{ itemVisiblePercentThreshold: 50 }}
        contentContainerStyle={{ paddingTop: topInset, paddingBottom: bottomInset }}
        showsVerticalScrollIndicator={false}
        ListFooterComponent={renderFooter}
        onScrollBeginDrag={() => userInteractedRef.current = true}
        onLayout={() => {
          if (hasScrolledRef.current) return;
          scrollToAyah();
          setTimeout(() => scrollToAyah(), 200);
          hasScrolledRef.current = true;
        }}
      />

    </AppLayout>
  );
}

const styles = StyleSheet.create({
  // Translation error notice
  translationNotice: {
    marginHorizontal: 5,
    marginBottom: 12, // the list's top padding scrolls away on a jump to the last-read ayah
  },

  // Khatam celebration modal
  modalIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  modalIconEmoji: {
    fontSize: 30,
    lineHeight: 36,
    textAlign: "center",
    includeFontPadding: false,
  },

  // Footer Card
  footerCard: {
    marginHorizontal: 12,
    marginTop: 24,
    marginBottom: 32,
    borderWidth: LINE_1PX,
    borderRadius: 14,
    overflow: "hidden", // clips the ripple to the rounded corners
  },
  footerCardContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  footerIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  footerCardText: {
    flex: 1,
  },
  footerCardHint: {
    fontSize: 11,
    fontWeight: "500",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  footerCardLabel: {
    fontSize: 15,
    fontWeight: "600",
  },
});
