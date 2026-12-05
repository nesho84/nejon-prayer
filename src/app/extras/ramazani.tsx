import AppCard from "@/components/AppCard";
import AppLayout from "@/components/AppLayout";
import { globalStyles, LINE_1PX } from "@/constants/styles";
import { RAMAZANI_TR } from "@/constants/translations/ramazani.tr";
import { getRamadanStatus } from "@/services/holidaysService";
import { useHolidaysStore } from "@/store/holidaysStore";
import { useLanguageStore } from "@/store/languageStore";
import { useThemeStore } from "@/store/themeStore";
import { formatDate, keyToDate, toDateKey } from "@/utils/datetime";
import { copyText, shareText } from "@/utils/system";
import { Feather } from "@react-native-vector-icons/feather/static";
import { Ionicons } from "@react-native-vector-icons/ionicons/static";
import { MaterialDesignIcons } from "@react-native-vector-icons/material-design-icons/static";
import { Fragment, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

interface ItemType {
    id: number;
    title: string;
    desc: string;
}

interface FastType {
    id: number;
    title: string;
    when: string;
    source?: string;
}

interface CountdownContent {
    label: string;
    value: string | null;
    unit: string;
    footer: string;
}

export default function RamadanScreen() {
    // Stores
    const theme = useThemeStore((state) => state.theme);
    const tr = useLanguageStore((state) => state.tr);
    const language = useLanguageStore((state) => state.language);
    const yearlyHolidays = useHolidaysStore((state) => state.yearlyHolidays);
    const ramazaniTr = RAMAZANI_TR[language] ?? RAMAZANI_TR.en;

    // Local state
    const [expandedId, setExpandedId] = useState<number | null>(null);
    const [copiedId, setCopiedId] = useState<number | null>(null);
    const [sharedId, setSharedId] = useState<number | null>(null);

    // Safe area insets
    const insets = useSafeAreaInsets();
    const topInset = 12;
    const bottomInset = insets.bottom + 12;

    // ------------------------------------------------------------
    // Items data
    // ------------------------------------------------------------
    const ITEMS: ItemType[] = useMemo(() => {
        return [
            { id: 1, title: ramazaniTr.title1, desc: ramazaniTr.desc1 },
            { id: 2, title: ramazaniTr.title2, desc: ramazaniTr.desc2 },
            { id: 3, title: ramazaniTr.title3, desc: ramazaniTr.desc3 },
            { id: 4, title: ramazaniTr.title4, desc: ramazaniTr.desc4 },
            { id: 5, title: ramazaniTr.title5, desc: ramazaniTr.desc5 },
            { id: 6, title: ramazaniTr.title6, desc: ramazaniTr.desc6 },
            { id: 7, title: ramazaniTr.title7, desc: ramazaniTr.desc7 },
            { id: 8, title: ramazaniTr.title8, desc: ramazaniTr.desc8 },
            { id: 9, title: ramazaniTr.title9, desc: ramazaniTr.desc9 },
            { id: 10, title: ramazaniTr.title10, desc: ramazaniTr.desc10 },
            { id: 11, title: ramazaniTr.title11, desc: ramazaniTr.desc11 },
            { id: 12, title: ramazaniTr.title12, desc: ramazaniTr.desc12 },
            { id: 13, title: ramazaniTr.title13, desc: ramazaniTr.desc13 },
            { id: 14, title: ramazaniTr.title14, desc: ramazaniTr.desc14 },
            { id: 15, title: ramazaniTr.title15, desc: ramazaniTr.desc15 },
        ];
    }, [ramazaniTr]);

    // ------------------------------------------------------------
    // Voluntary fasts data
    // ------------------------------------------------------------
    const FASTS: FastType[] = useMemo(() => {
        return [
            { id: 1, title: ramazaniTr.fastTitle1, when: ramazaniTr.fastWhen1, source: ramazaniTr.fastSource1 },
            { id: 2, title: ramazaniTr.fastTitle2, when: ramazaniTr.fastWhen2, source: ramazaniTr.fastSource2 },
            { id: 3, title: ramazaniTr.fastTitle3, when: ramazaniTr.fastWhen3, source: ramazaniTr.fastSource3 },
            { id: 4, title: ramazaniTr.fastTitle4, when: ramazaniTr.fastWhen4, source: ramazaniTr.fastSource4 },
            { id: 5, title: ramazaniTr.fastTitle5, when: ramazaniTr.fastWhen5 },
        ];
    }, [ramazaniTr]);

    // ------------------------------------------------------------
    // Header content per phase; no holiday dates yet (offline first launch) → intro text
    // ------------------------------------------------------------
    const countdown: CountdownContent = useMemo(() => {
        // "e hënë, 8 Shkurt 2027": month capitalized like the Home date header
        const formatFullDate = (dateKey: string) => {
            const time = keyToDate(dateKey).getTime();
            const weekday = formatDate(time, tr.labels.localeDate, { weekday: "long" });
            const date = formatDate(time, tr.labels.localeDate, { day: "numeric", month: "long", year: "numeric" })
                .replace(/\p{L}/u, (c) => c.toUpperCase());
            return `${weekday}, ${date}`;
        };

        const status = yearlyHolidays ? getRamadanStatus(yearlyHolidays, toDateKey()) : null;
        if (status?.phase === "before") {
            return {
                label: ramazaniTr.untilRamadan,
                value: String(status.daysUntil),
                unit: tr.labels.days,
                footer: `${ramazaniTr.startsOn} ${formatFullDate(status.startDate)}`,
            };
        }
        if (status?.phase === "during") {
            return {
                label: ramazaniTr.ramadan,
                value: `${ramazaniTr.ramadanDay} ${status.day}`,
                unit: `/ ${status.length}`,
                footer: `${ramazaniTr.eidOn}: ${formatFullDate(status.eidDate)}`,
            };
        }
        return { label: ramazaniTr.headerTitle, value: null, unit: "", footer: ramazaniTr.headerSubtitle };
    }, [yearlyHolidays, ramazaniTr, tr]);

    // ------------------------------------------------------------
    // Toggle tip accordion
    // ------------------------------------------------------------
    const toggleTip = (id: number) => {
        setExpandedId((prev) => (prev === id ? null : id));
    };

    // ------------------------------------------------------------
    // Share text cross-platform
    // ------------------------------------------------------------
    const handleShare = async (id: number, title: string, body: string) => {
        if (await shareText(title, body)) {
            setSharedId(id);
            setTimeout(() => setSharedId(null), 10000);
        }
    };

    // ------------------------------------------------------------
    // Copy text (title + message)
    // ------------------------------------------------------------
    const handleCopy = async (id: number, title: string, body: string) => {
        if (await copyText(title, body)) {
            setCopiedId(id);
            setTimeout(() => setCopiedId(null), 2000);
        }
    };

    // ------------------------------------------------------------
    // Render tip row with accordion
    // ------------------------------------------------------------
    const renderItem = (item: ItemType) => {
        const isExpanded = expandedId === item.id;

        return (
            <View>
                <Pressable
                    onPress={() => toggleTip(item.id)}
                    style={({ pressed }) => [isExpanded && [styles.expandedHeader, { backgroundColor: theme.card }], { opacity: pressed ? 0.7 : 1 }]}
                    android_ripple={{ color: theme.overlayLight, borderless: false }}
                >
                    <View style={styles.itemRow}>
                        <View style={[styles.itemIcon, { backgroundColor: theme.violet + '25' }]}>
                            <MaterialDesignIcons name="lightbulb-on-outline" size={20} color={theme.violet} />
                        </View>
                        <View style={styles.itemContent}>
                            <Text style={[styles.itemTitle, { color: theme.text2 }]}>{item.title}</Text>
                            <Text style={[styles.itemDesc, { color: theme.textMuted }]} numberOfLines={1}>
                                {item.desc}
                            </Text>
                        </View>
                        <Ionicons name={isExpanded ? "chevron-up" : "chevron-down"} size={18} color={theme.text2} />
                    </View>
                </Pressable>

                {isExpanded && (
                    <View style={[styles.detailContainer, { backgroundColor: theme.insetBg }]}>
                        <Text style={[styles.detailText, { color: theme.textSecondary }]}>{item.desc}</Text>

                        <View style={styles.actionsRow}>
                            {/* Copy button */}
                            <TouchableOpacity
                                onPress={() => handleCopy(item.id, item.title, item.desc)}
                                style={globalStyles.actionButton}
                            >
                                <Feather name={copiedId === item.id ? "check" : "copy"} size={16} color={copiedId === item.id ? theme.success : theme.actionLink} />
                                <Text style={[globalStyles.actionText, { color: copiedId === item.id ? theme.success : theme.actionLink }]}>
                                    {copiedId === item.id ? tr.buttons.copied : tr.buttons.copy}
                                </Text>
                            </TouchableOpacity>
                            {/* Share button */}
                            <TouchableOpacity
                                onPress={() => handleShare(item.id, item.title, item.desc)}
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
                <AppCard
                    style={[
                        globalStyles.headerCard,
                        styles.countdownCard,
                        { borderColor: theme.violet, backgroundImage: `linear-gradient(160deg, ${theme.violet}40 0%, ${theme.card} 70%)` },
                    ]}
                >
                    <View style={globalStyles.headerRow}>
                        <View style={styles.countdownText}>
                            <Text style={[styles.countdownLabel, { color: theme.text2 }]}>{countdown.label}</Text>
                            {countdown.value && (
                                <Text style={[styles.countdownValue, { color: theme.text }]}>
                                    {countdown.value}
                                    <Text style={[styles.countdownUnit, { color: theme.textSecondary }]}> {countdown.unit}</Text>
                                </Text>
                            )}
                        </View>
                        <View style={[globalStyles.headerIcon, { backgroundColor: theme.violet + '25' }]}>
                            <MaterialDesignIcons name="moon-waning-crescent" size={26} color={theme.violet} />
                        </View>
                    </View>
                    <View style={[globalStyles.headerDivider, { backgroundColor: theme.divider2 }]} />
                    <Text style={[styles.countdownFooter, { color: theme.textSecondary }]}>{countdown.footer}</Text>
                </AppCard>

                {/* VOLUNTARY FASTS */}
                <AppCard style={[styles.sectionCard, { backgroundColor: theme.card }]}>
                    <View style={styles.sectionHeader}>
                        <Text style={[styles.sectionTitle, { color: theme.violet }]}>{ramazaniTr.fastsTitle}</Text>
                    </View>
                    <View style={[styles.sectionDivider, { backgroundColor: theme.divider2 }]} />

                    <View style={styles.fastsList}>
                        {FASTS.map((fast) => (
                            <View key={fast.id} style={styles.fastRow}>
                                <View style={[styles.fastDot, { backgroundColor: theme.textMuted }]} />
                                <View style={styles.fastContent}>
                                    <Text style={[styles.fastTitle, { color: theme.text2 }]}>{fast.title}</Text>
                                    <Text style={[styles.fastWhen, { color: theme.textSecondary }]}>{fast.when}</Text>
                                    {fast.source && (
                                        <Text style={[styles.fastSource, { color: theme.textMuted }]}>{fast.source}</Text>
                                    )}
                                </View>
                            </View>
                        ))}
                    </View>

                    <View style={[styles.rowDivider, { backgroundColor: theme.divider2 }]} />
                    <Text style={[styles.fastsNote, { color: theme.textMuted }]}>{ramazaniTr.fastsNote}</Text>
                </AppCard>

                {/* TIPS */}
                <AppCard style={[styles.sectionCard, { backgroundColor: theme.card }]}>
                    <View style={styles.sectionHeader}>
                        <Text style={[styles.sectionTitle, { color: theme.violet }]}>{ramazaniTr.tipsTitle}</Text>
                        <View style={[styles.countBadge, { backgroundColor: theme.violet + '25' }]}>
                            <Text style={[styles.countText, { color: theme.textSecondary }]}>{ITEMS.length}</Text>
                        </View>
                    </View>
                    <View style={[styles.sectionDivider, { backgroundColor: theme.divider2 }]} />

                    {ITEMS.map((item, index) => (
                        <Fragment key={item.id}>
                            {index > 0 && <View style={[styles.rowDivider, { backgroundColor: theme.divider2 }]} />}
                            {renderItem(item)}
                        </Fragment>
                    ))}
                </AppCard>

                {/* FOOTER */}
                <AppCard style={[styles.footerCard, { backgroundColor: theme.card, borderLeftColor: theme.placeholder }]}>
                    <Text style={[styles.footerText, { color: theme.placeholder }]}>{ramazaniTr.footerText}</Text>
                </AppCard>
            </ScrollView>
        </AppLayout>
    );
}

const styles = StyleSheet.create({
    // Tighter padding for the divider + footer line; scrollContent spaces the header
    countdownCard: {
        paddingTop: 20,
        paddingBottom: 14,
        marginHorizontal: 0,
        marginBottom: 0,
    },
    countdownText: {
        flex: 1,
        gap: 4,
    },
    countdownLabel: {
        fontSize: 18,
        fontWeight: "600",
    },
    // Light like the Home countdown digits
    countdownValue: {
        fontSize: 48,
        fontWeight: "400",
        lineHeight: 52,
        letterSpacing: -0.5,
        includeFontPadding: false,
    },
    countdownUnit: {
        fontSize: 16,
        letterSpacing: 0,
    },
    countdownFooter: {
        fontSize: 14,
    },

    // Section card
    sectionCard: {
        overflow: "hidden",
    },
    sectionHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
        paddingHorizontal: 16,
        paddingTop: 16,
        paddingBottom: 12,
    },
    sectionTitle: {
        flex: 1,
        fontSize: 17.5,
        fontWeight: "700",
        letterSpacing: 0.5,
    },
    countBadge: {
        borderRadius: 999,
        paddingHorizontal: 9,
        paddingVertical: 3,
    },
    countText: {
        fontSize: 12,
        fontWeight: "600",
    },
    sectionDivider: {
        height: LINE_1PX,
    },
    rowDivider: {
        height: LINE_1PX,
        marginHorizontal: 16,
    },

    // Voluntary fasts
    fastsList: {
        padding: 16,
        gap: 16,
    },
    fastRow: {
        flexDirection: "row",
        gap: 12,
    },
    // Centered on the title's first line
    fastDot: {
        width: 9,
        height: 9,
        borderRadius: 4.5,
        marginTop: 7,
    },
    fastContent: {
        flex: 1,
        gap: 3,
    },
    fastTitle: {
        fontSize: 16,
        fontWeight: "600",
    },
    fastWhen: {
        fontSize: 14,
        lineHeight: 19,
    },
    fastSource: {
        fontSize: 12,
        fontStyle: "italic",
    },
    fastsNote: {
        fontSize: 13,
        lineHeight: 18,
        fontStyle: "italic",
        padding: 16,
    },

    // Tip rows
    // Soft shadow below the open header instead of a divider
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
    itemIcon: {
        width: 36,
        height: 36,
        borderRadius: 12,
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

    // Open tip
    detailContainer: {
        padding: 16,
        gap: 16,
    },
    detailText: {
        fontSize: 15,
        lineHeight: 22,
        fontWeight: "400",
    },
    // Cancel the invisible actionButton padding (tap area stays); bottom keeps 4 to match the text's top gap
    actionsRow: {
        flexDirection: "row",
        justifyContent: "flex-end",
        gap: 8,
        marginRight: -10,
        marginTop: -9.5,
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
