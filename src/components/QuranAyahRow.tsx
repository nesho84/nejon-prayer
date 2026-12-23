import { getQuranFont } from "@/constants/fonts";
import { globalStyles, HIT_SLOP_8, LINE_1PX } from "@/constants/styles";
import { Translations } from "@/types/language.types";
import { QuranFontKey, Verse } from '@/types/quran.types';
import { ThemeColors } from "@/types/theme.types";
import { copyText, shareText } from "@/utils/system";
import { Ionicons } from "@react-native-vector-icons/ionicons/static";
import React from "react";
import { Pressable, StyleSheet, Text, TouchableOpacity, View } from "react-native";

interface Props {
  surahId: number;
  surahName: string;
  verse: Verse;               // Arabic — always from local JSON
  translation: string | null; // User language — from API, null if Arabic
  theme: ThemeColors;
  tr: Translations;
  arabicFontSize: number;
  translationFontSize: number;
  arabicFontKey: QuranFontKey;
  isSelected: boolean;
  isAyahFavorited: boolean;
  onPress: () => void;
  onToggleAyahFavorite: () => void;
}

// Main Component
const QuranAyahRow = React.memo(({
  surahId,
  surahName,
  verse,
  translation,
  theme,
  tr,
  arabicFontSize,
  translationFontSize,
  arabicFontKey,
  isSelected,
  isAyahFavorited,
  onPress,
  onToggleAyahFavorite,
}: Props) => {
  // Each face has its own optical size, so scale the user's chosen size per font
  const arabicFont = getQuranFont(arabicFontKey);
  const arabicSize = arabicFontSize * arabicFont.sizeScale;

  // ------------------------------------------------------------
  // Share text cross-platform
  // ------------------------------------------------------------
  const handleShare = async () => {
    const title = `${surahId}) ${surahName}, Ayah ${verse.id}`;
    const body = translation ? `${verse.text}\n\n${translation}` : verse.text;
    await shareText(title, body);
  };

  // ------------------------------------------------------------
  // Copy text (title + body)
  // ------------------------------------------------------------
  const handleCopy = async () => {
    const title = `${surahId}) ${surahName}, Ayah ${verse.id}`;
    const body = translation ? `${verse.text}\n\n${translation}` : verse.text;
    await copyText(title, body);
  };

  // Main Component
  return (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={onPress}
    >
      <View
        style={[
          styles.container,
          isSelected && { backgroundColor: theme.accentLight },
        ]}
      >

        {/* Top bar */}
        <View style={styles.topBar}>
          {/* Ayah number badge — surahId:ayahNumber */}
          <View style={[styles.badge, { backgroundColor: theme.accentLight, borderColor: theme.accent }]}>
            <Text style={[styles.badgeText, { color: theme.accent }]}>
              {surahId}:{verse.id}
            </Text>
          </View>

          {/* Share + Copy + Bookmark */}
          <View style={styles.icons}>
            {/* Share button */}
            <Pressable
              style={({ pressed }) => [globalStyles.iconButton, pressed && { backgroundColor: theme.pressed }]}
              hitSlop={HIT_SLOP_8}
              onPress={handleShare}
              accessibilityRole="button"
              accessibilityLabel={tr.buttons.share}
            >
              <Ionicons name="share-social-outline" size={22} color={theme.accent} />
            </Pressable>
            {/* Copy button */}
            <Pressable
              style={({ pressed }) => [globalStyles.iconButton, pressed && { backgroundColor: theme.pressed }]}
              hitSlop={HIT_SLOP_8}
              onPress={handleCopy}
              accessibilityRole="button"
              accessibilityLabel={tr.buttons.copy}
            >
              <Ionicons name="copy-outline" size={22} color={theme.accent} />
            </Pressable>
            {/* Bookmark button */}
            <Pressable
              style={({ pressed }) => [globalStyles.iconButton, pressed && { backgroundColor: theme.pressed }]}
              hitSlop={HIT_SLOP_8}
              onPress={onToggleAyahFavorite}
              accessibilityRole="togglebutton"
              accessibilityLabel={tr.labels.a11yBookmark}
              accessibilityState={{ checked: isAyahFavorited }}
            >
              <Ionicons
                name={isAyahFavorited ? "bookmark" : "bookmark-outline"}
                size={22}
                color={isAyahFavorited ? theme.linkHover : theme.accent}
              />
            </Pressable>
          </View>
        </View>

        {/* Arabic text */}
        <Text style={[styles.arabicText, { color: theme.accent, fontFamily: arabicFont.family, fontSize: arabicSize, lineHeight: arabicSize * arabicFont.lineHeightRatio }]}>
          {verse.text}
        </Text>

        {/* Translation */}
        {translation && (
          <Text style={[styles.translationText, { color: theme.text, fontSize: translationFontSize, lineHeight: translationFontSize * 1.55 }]}>
            {translation}
          </Text>
        )}

      </View>

      {/* Divider */}
      <View style={[styles.divider, { backgroundColor: theme.divider2 }]} />

    </TouchableOpacity>
  );
});

QuranAyahRow.displayName = 'QuranAyahRow';

export default QuranAyahRow;

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginRight: -8,
    marginBottom: 8,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 13,
    fontWeight: "600",
  },
  icons: {
    flexDirection: "row",
    gap: 20,
  },
  arabicText: {
    fontSize: 26,
    lineHeight: 48,
    textAlign: "right",
    marginBottom: 12,
  },
  translationText: {
    fontSize: 18,
    lineHeight: 28,
    textAlign: "justify",
  },
  divider: {
    height: LINE_1PX,
    marginHorizontal: 16,
  },
});
