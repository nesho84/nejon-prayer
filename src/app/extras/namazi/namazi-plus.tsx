import AppCard from "@/components/AppCard";
import AppLayout from "@/components/AppLayout";
import { globalStyles, LINE_1PX } from "@/constants/styles";
import { NAMAZI_PLUS_TR, NamaziPlusContent } from "@/constants/translations/namazi-plus.tr";
import { useLanguageStore } from "@/store/languageStore";
import { useThemeStore } from "@/store/themeStore";
import { copyText, shareText } from "@/utils/system";
import { Feather } from "@react-native-vector-icons/feather/static";
import { Ionicons } from "@react-native-vector-icons/ionicons/static";
import { MaterialDesignIcons } from "@react-native-vector-icons/material-design-icons/static";
import { Fragment, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

interface ItemType {
  id: string;
  prayer: NamaziPlusContent;
}

export default function NamaziPlusScreen() {
  // Stores
  const theme = useThemeStore((state) => state.theme);
  const tr = useLanguageStore((state) => state.tr);
  const language = useLanguageStore((state) => state.language);
  const namaziPlusTr = NAMAZI_PLUS_TR[language] ?? NAMAZI_PLUS_TR.sq;

  // Local state
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [sharedId, setSharedId] = useState<string | null>(null);
  // Pending label resets: a new tap cancels the old one
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sharedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Safe area insets
  const insets = useSafeAreaInsets();
  const topInset = 12;
  const bottomInset = insets.bottom + 12;

  // ------------------------------------------------------------
  // Items data
  // ------------------------------------------------------------
  const ITEMS: ItemType[] = useMemo(() => {
    return Object.entries(namaziPlusTr.prayers).map(([id, prayer]) => ({
      id,
      prayer,
    }));
  }, [namaziPlusTr]);

  // ------------------------------------------------------------
  // Toggle prayer accordion
  // ------------------------------------------------------------
  const togglePrayer = (id: string) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  // ------------------------------------------------------------
  // Share text cross-platform
  // ------------------------------------------------------------
  const handleShare = async (id: string, title: string, body: string) => {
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
  const handleCopy = async (id: string, title: string, body: string) => {
    if (await copyText(title, body)) {
      setCopiedId(id);
      if (copiedTimer.current) {
        clearTimeout(copiedTimer.current);
      }
      copiedTimer.current = setTimeout(() => setCopiedId(null), 2000);
    }
  };

  // ------------------------------------------------------------
  // Render field row
  // ------------------------------------------------------------
  const renderField = (label: string, value: string | number | undefined) => {
    if (!value) return null;
    return (
      <View style={styles.fieldRow}>
        <Text style={[styles.fieldLabel, { color: theme.accent2 }]}>{label}:</Text>
        <Text style={[styles.fieldValue, { color: theme.textSecondary }]}>{String(value)}</Text>
      </View>
    );
  };

  // ------------------------------------------------------------
  // Field as text for copy/share
  // ------------------------------------------------------------
  const getFieldText = (label: string, value: string | number | undefined) => {
    if (!value) return "";
    return `${label}:\n${value}\n\n`;
  };

  // ------------------------------------------------------------
  // Render prayer row with accordion
  // ------------------------------------------------------------
  const renderItem = (item: ItemType) => {
    const isExpanded = expandedId === item.id;
    const shareBody = (
      getFieldText(namaziPlusTr.fieldDesc, item.prayer.description) +
      getFieldText(namaziPlusTr.fieldTime, item.prayer.time) +
      getFieldText(namaziPlusTr.fieldRakats, item.prayer.rakats) +
      getFieldText(namaziPlusTr.fieldMethod, item.prayer.method) +
      getFieldText(namaziPlusTr.fieldForm, item.prayer.form) +
      getFieldText(namaziPlusTr.fieldStatus, item.prayer.status) +
      getFieldText(namaziPlusTr.fieldNotes, item.prayer.notes)
    ).trim();

    return (
      <View>
        <Pressable
          onPress={() => togglePrayer(item.id)}
          style={({ pressed }) => [isExpanded && [styles.expandedHeader, { backgroundColor: theme.card }], { opacity: pressed ? 0.7 : 1 }]}
          android_ripple={{ color: theme.overlayLight, borderless: false }}
        >
          <View style={styles.itemRow}>
            <View style={[styles.itemIcon, { backgroundColor: theme.islamicGreen + '25' }]}>
              <MaterialDesignIcons name="rug" size={20} color={theme.islamicGreen2} />
            </View>
            <View style={styles.itemContent}>
              <Text style={[styles.itemTitle, { color: theme.text2 }]}>{item.prayer.name}</Text>
              <Text style={[styles.itemDesc, { color: theme.textMuted }]} numberOfLines={1}>
                {item.prayer.description}
              </Text>
            </View>
            <Ionicons
              name={isExpanded ? "chevron-up" : "chevron-down"}
              size={18}
              color={theme.text2}
            />
          </View>
        </Pressable>

        {isExpanded && (
          <View style={[styles.detailContainer, { backgroundColor: theme.insetBg }]}>
            {renderField(namaziPlusTr.fieldDesc, item.prayer.description)}
            {renderField(namaziPlusTr.fieldTime, item.prayer.time)}
            {renderField(namaziPlusTr.fieldRakats, item.prayer.rakats)}
            {renderField(namaziPlusTr.fieldMethod, item.prayer.method)}
            {renderField(namaziPlusTr.fieldForm, item.prayer.form)}
            {renderField(namaziPlusTr.fieldStatus, item.prayer.status)}
            {renderField(namaziPlusTr.fieldNotes, item.prayer.notes)}

            <View style={styles.actionsRow}>
              {/* Copy button */}
              <TouchableOpacity
                onPress={() => handleCopy(item.id, item.prayer.name, shareBody)}
                style={globalStyles.actionButton}
              >
                <Feather name={copiedId === item.id ? "check" : "copy"} size={16} color={copiedId === item.id ? theme.success : theme.actionLink} />
                <Text style={[globalStyles.actionText, { color: copiedId === item.id ? theme.success : theme.actionLink }]}>
                  {copiedId === item.id ? tr.buttons.copied : tr.buttons.copy}
                </Text>
              </TouchableOpacity>
              {/* Share button */}
              <TouchableOpacity
                onPress={() => handleShare(item.id, item.prayer.name, shareBody)}
                style={globalStyles.actionButton}
              >
                <Feather name={sharedId === item.id ? "check" : "share-2"} size={16} color={sharedId === item.id ? theme.success : theme.actionLink} />
                <Text style={[globalStyles.actionText, { color: sharedId === item.id ? theme.success : theme.actionLink }]}>
                  {sharedId === item.id ? tr.buttons.shared : tr.buttons.share}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>
    );
  };

  // Main Content
  return (
    <AppLayout>

      <ScrollView
        style={[globalStyles.scrollContainer, { backgroundColor: theme.bg }]}
        contentContainerStyle={[
          globalStyles.scrollContent,
          { paddingTop: topInset, paddingBottom: bottomInset }
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* HEADER */}
        <AppCard style={[globalStyles.headerCard, { borderColor: theme.islamicGreen, marginHorizontal: 0, marginBottom: 0, backgroundImage: `linear-gradient(160deg, ${theme.islamicGreen}40 0%, ${theme.card} 70%)` }]}>
          <View style={globalStyles.headerRow}>
            <View style={globalStyles.headerText}>
              <Text style={[globalStyles.headerTitle, { color: theme.text }]}>{namaziPlusTr.headerTitle}</Text>
              <Text style={[globalStyles.headerSubtitle, { color: theme.textSecondary }]}>{namaziPlusTr.headerSubtitle}</Text>
            </View>
            <View style={[globalStyles.headerIcon, { backgroundColor: theme.islamicGreen + '25' }]}>
              <MaterialDesignIcons name="mosque-outline" size={26} color={theme.islamicGreen2} />
            </View>
          </View>
        </AppCard>

        {/* PRAYERS */}
        <AppCard style={[styles.sectionCard, { backgroundColor: theme.card }]}>
          {ITEMS.map((item, index) => (
            <Fragment key={item.id}>
              {index > 0 && <View style={[styles.rowDivider, { backgroundColor: theme.divider2 }]} />}
              {renderItem(item)}
            </Fragment>
          ))}
        </AppCard>

        {/* FOOTER */}
        <AppCard style={[styles.footerCard, { backgroundColor: theme.card, borderLeftColor: theme.placeholder }]}>
          <Text style={[styles.footerText, { color: theme.placeholder }]}>{namaziPlusTr.footerText}</Text>
        </AppCard>
      </ScrollView>

    </AppLayout>
  );
}

const styles = StyleSheet.create({
  // Section card
  sectionCard: {
    overflow: "hidden",
  },
  rowDivider: {
    height: LINE_1PX,
    marginHorizontal: 16,
  },

  // Prayer rows
  // Shadow below the open header
  expandedHeader: {
    zIndex: 1,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  itemRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    gap: 12,
  },
  // Nudged to align with the text below
  itemIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    transform: [{ translateX: -2 }],
    alignItems: "center",
    justifyContent: "center",
  },
  itemContent: {
    flex: 1,
    gap: 4.5,
  },
  itemTitle: {
    fontSize: 16,
    fontWeight: "600",
    includeFontPadding: false,
  },
  itemDesc: {
    fontSize: 13,
    fontStyle: "italic",
    includeFontPadding: false,
  },

  // Detail rows
  detailContainer: {
    padding: 16,
    gap: 10,
  },
  fieldRow: {
    gap: 2,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: "600",
    fontStyle: "italic",
    letterSpacing: 0.3,
    marginBottom: 3,
  },
  fieldValue: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: "400",
  },
  // Cancels the buttons' padding
  actionsRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 8,
    marginRight: -8,
    marginTop: -3.5,
    marginBottom: -5.5,
  },

  // Footer card: scrollContent pads the sides
  footerCard: {
    padding: 22,
    borderLeftWidth: 4,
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
