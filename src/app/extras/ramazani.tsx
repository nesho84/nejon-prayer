import AppCard from "@/components/AppCard";
import AppLayout from "@/components/AppLayout";
import { globalStyles, HIT_SLOP_8, LINE_1PX } from "@/constants/styles";
import { HOLIDAYS_TR } from "@/constants/translations/holidays.tr";
import { RAMAZANI_TR } from "@/constants/translations/ramazani.tr";
import { getRamadanStatus } from "@/services/holidaysService";
import { useHolidaysStore } from "@/store/holidaysStore";
import { useLanguageStore } from "@/store/languageStore";
import { usePrayersStore } from "@/store/prayersStore";
import { useThemeStore } from "@/store/themeStore";
import { formatDateKeyLong, toDateKey } from "@/utils/datetime";
import { copyText, shareText } from "@/utils/system";
import { Feather } from "@react-native-vector-icons/feather/static";
import { Ionicons } from "@react-native-vector-icons/ionicons/static";
import { MaterialDesignIcons } from "@react-native-vector-icons/material-design-icons/static";
import { router, Stack } from "expo-router";
import { Fragment, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

interface FastType {
    id: number;
    title: string;
    when: string;
    source?: string;
}

interface DuaType {
    id: number;
    text: string;
    meaning?: string;
}

interface TipType {
    id: number;
    title: string;
    desc: string;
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
    const holidaysTr = HOLIDAYS_TR[language] ?? HOLIDAYS_TR.en;

    // Prayers store (keeps today in sync after midnight)
    const prayerTimesDate = usePrayersStore((state) => state.prayerTimesDate);

    // Local state
    const [expandedTipId, setExpandedTipId] = useState<number | null>(null);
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
    // Iftar duas data; ids apart from the tips (shared copied/shared state)
    // ------------------------------------------------------------
    const DUAS: DuaType[] = useMemo(() => {
        return [
            { id: 101, text: ramazaniTr.duaText1, meaning: ramazaniTr.duaMeaning1 },
            { id: 102, text: ramazaniTr.duaText2, meaning: ramazaniTr.duaMeaning2 },
            { id: 103, text: ramazaniTr.duaText3, meaning: ramazaniTr.duaMeaning3 },
        ];
    }, [ramazaniTr]);

    // ------------------------------------------------------------
    // Tips data
    // ------------------------------------------------------------
    const TIPS: TipType[] = useMemo(() => {
        return [
            { id: 1, title: ramazaniTr.tipTitle1, desc: ramazaniTr.tipDesc1 },
            { id: 2, title: ramazaniTr.tipTitle2, desc: ramazaniTr.tipDesc2 },
            { id: 3, title: ramazaniTr.tipTitle3, desc: ramazaniTr.tipDesc3 },
            { id: 4, title: ramazaniTr.tipTitle4, desc: ramazaniTr.tipDesc4 },
            { id: 5, title: ramazaniTr.tipTitle5, desc: ramazaniTr.tipDesc5 },
            { id: 6, title: ramazaniTr.tipTitle6, desc: ramazaniTr.tipDesc6 },
            { id: 7, title: ramazaniTr.tipTitle7, desc: ramazaniTr.tipDesc7 },
            { id: 8, title: ramazaniTr.tipTitle8, desc: ramazaniTr.tipDesc8 },
            { id: 9, title: ramazaniTr.tipTitle9, desc: ramazaniTr.tipDesc9 },
            { id: 10, title: ramazaniTr.tipTitle10, desc: ramazaniTr.tipDesc10 },
            { id: 11, title: ramazaniTr.tipTitle11, desc: ramazaniTr.tipDesc11 },
            { id: 12, title: ramazaniTr.tipTitle12, desc: ramazaniTr.tipDesc12 },
            { id: 13, title: ramazaniTr.tipTitle13, desc: ramazaniTr.tipDesc13 },
            { id: 14, title: ramazaniTr.tipTitle14, desc: ramazaniTr.tipDesc14 },
            { id: 15, title: ramazaniTr.tipTitle15, desc: ramazaniTr.tipDesc15 },
        ];
    }, [ramazaniTr]);

    // Faint violet wash on the section headers, so the cards read apart
    const sectionHeaderBg = { backgroundImage: `linear-gradient(160deg, ${theme.violet}20 0%, ${theme.card} 70%)` };

    // ------------------------------------------------------------
    // Header content per phase; no holiday dates yet (offline first launch) → intro text
    // ------------------------------------------------------------
    const countdown: CountdownContent = useMemo(() => {
        const status = yearlyHolidays ? getRamadanStatus(yearlyHolidays, prayerTimesDate ?? toDateKey()) : null;
        if (status?.phase === "before") {
            return {
                label: ramazaniTr.untilRamadan,
                value: String(status.daysUntil),
                unit: tr.labels.days,
                footer: `${ramazaniTr.startsOn}: ${formatDateKeyLong(status.startDate, tr.labels.localeDate)}`,
            };
        }
        if (status?.phase === "during") {
            return {
                label: ramazaniTr.ramadan,
                value: `${ramazaniTr.ramadanDay} ${status.day}`,
                unit: `/ ${status.length}`,
                footer: `${ramazaniTr.eidOn}: ${formatDateKeyLong(status.eidDate, tr.labels.localeDate)}`,
            };
        }
        return { label: ramazaniTr.headerTitle, value: null, unit: "", footer: ramazaniTr.headerSubtitle };
    }, [yearlyHolidays, prayerTimesDate, ramazaniTr, tr]);

    // ------------------------------------------------------------
    // Toggle tip accordion
    // ------------------------------------------------------------
    const toggleTip = (id: number) => {
        setExpandedTipId((prev) => (prev === id ? null : id));
    };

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
    // Render tip row with accordion
    // ------------------------------------------------------------
    const renderTip = (tip: TipType) => {
        const isExpanded = expandedTipId === tip.id;
        const shareBody = `${tip.title}\n\n${tip.desc}`;

        return (
            <View>
                <Pressable
                    onPress={() => toggleTip(tip.id)}
                    style={({ pressed }) => [isExpanded && [styles.expandedHeader, { backgroundColor: theme.card }], { opacity: pressed ? 0.7 : 1 }]}
                    android_ripple={{ color: theme.overlayLight, borderless: false }}
                >
                    <View style={styles.tipRow}>
                        <View style={[styles.tipIcon, { backgroundColor: theme.violet + '25' }]}>
                            <MaterialDesignIcons name="lightbulb-on-outline" size={20} color={theme.violet} />
                        </View>
                        <View style={styles.tipContent}>
                            <Text style={[styles.tipTitle, { color: theme.text2 }]}>{tip.title}</Text>
                            <Text style={[styles.tipDesc, { color: theme.textMuted }]} numberOfLines={1}>
                                {tip.desc}
                            </Text>
                        </View>
                        <Ionicons name={isExpanded ? "chevron-up" : "chevron-down"} size={18} color={theme.text2} />
                    </View>
                </Pressable>

                {isExpanded && (
                    <View style={[styles.tipDetail, { backgroundColor: theme.insetBg }]}>
                        <Text style={[styles.tipDetailText, { color: theme.textSecondary }]}>{tip.desc}</Text>

                        <View style={styles.actionsRow}>
                            {/* Copy button */}
                            <TouchableOpacity
                                onPress={() => handleCopy(tip.id, ramazaniTr.tipsTitle, shareBody)}
                                style={globalStyles.actionButton}
                            >
                                <Feather name={copiedId === tip.id ? "check" : "copy"} size={16} color={copiedId === tip.id ? theme.success : theme.actionLink} />
                                <Text style={[globalStyles.actionText, { color: copiedId === tip.id ? theme.success : theme.actionLink }]}>
                                    {copiedId === tip.id ? tr.buttons.copied : tr.buttons.copy}
                                </Text>
                            </TouchableOpacity>
                            {/* Share button */}
                            <TouchableOpacity
                                onPress={() => handleShare(tip.id, ramazaniTr.tipsTitle, shareBody)}
                                style={globalStyles.actionButton}
                            >
                                <Feather name={sharedId === tip.id ? "check" : "share-2"} size={16} color={sharedId === tip.id ? theme.success : theme.actionLink} />
                                <Text style={[globalStyles.actionText, { color: sharedId === tip.id ? theme.success : theme.actionLink }]}>
                                    {sharedId === tip.id ? tr.buttons.shared : tr.buttons.share}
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
            {/* Settings icon (only with dates) */}
            <Stack.Screen
                options={{
                    headerRight: countdown.value ? () => (
                        <Pressable
                            style={({ pressed }) => [globalStyles.iconButton, { marginRight: -8 }, pressed && { backgroundColor: theme.pressed }]}
                            hitSlop={HIT_SLOP_8}
                            onPress={() => router.navigate('/(modals)/holidaySettings')}
                            accessibilityRole="button"
                            accessibilityLabel={holidaysTr.settingsTitle}
                        >
                            <Ionicons name="settings-outline" size={24} color={theme.text2} />
                        </Pressable>
                    ) : undefined,
                }}
            />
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
                        countdown.value ? styles.stackedHeader : {},
                        { borderColor: theme.violet, marginHorizontal: 0, marginBottom: 0, backgroundImage: `linear-gradient(160deg, ${theme.violet}40 0%, ${theme.card} 70%)` },
                    ]}
                >
                    <View style={globalStyles.headerRow}>
                        {countdown.value ? (
                            <View style={styles.countdownText}>
                                <Text style={[styles.countdownLabel, { color: theme.text2 }]}>{countdown.label}</Text>
                                <Text style={[styles.countdownValue, { color: theme.text }]}>
                                    {countdown.value}
                                    <Text style={[styles.countdownUnit, { color: theme.textSecondary }]}> {countdown.unit}</Text>
                                </Text>
                            </View>
                        ) : (
                            <View style={globalStyles.headerText}>
                                <Text style={[globalStyles.headerTitle, { color: theme.text }]}>{countdown.label}</Text>
                                <Text style={[globalStyles.headerSubtitle, { color: theme.textSecondary }]}>{countdown.footer}</Text>
                            </View>
                        )}
                        <View style={[globalStyles.headerIcon, { backgroundColor: theme.violet + '25' }]}>
                            <MaterialDesignIcons name="moon-waning-crescent" size={26} color={theme.violet} />
                        </View>
                    </View>
                    {countdown.value && (
                        <>
                            <View style={[globalStyles.headerDivider, { backgroundColor: theme.divider2 }]} />
                            <Text style={[styles.countdownFooter, { color: theme.textSecondary }]}>{countdown.footer}</Text>
                        </>
                    )}
                </AppCard>

                {/* VOLUNTARY FASTS */}
                <AppCard style={[styles.sectionCard, { backgroundColor: theme.card }]}>
                    <View style={[styles.sectionHeader, sectionHeaderBg]}>
                        <Text style={[styles.sectionTitle, { color: theme.violet }]}>{ramazaniTr.fastsTitle}</Text>
                    </View>
                    <View style={[styles.sectionDivider, { backgroundColor: theme.divider2 }]} />

                    <View style={styles.listSection}>
                        {FASTS.map((fast) => (
                            <View key={fast.id} style={styles.listRow}>
                                <View style={[styles.fastDot, { backgroundColor: theme.textMuted }]} />
                                <View style={styles.listContent}>
                                    <Text style={[styles.listTitle, { color: theme.text2 }]}>{fast.title}</Text>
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

                {/* IFTAR DUAS */}
                <AppCard style={[styles.sectionCard, { backgroundColor: theme.card }]}>
                    <View style={[styles.sectionHeader, sectionHeaderBg]}>
                        <Text style={[styles.sectionTitle, { color: theme.violet }]}>{ramazaniTr.duaTitle}</Text>
                    </View>
                    <View style={[styles.sectionDivider, { backgroundColor: theme.divider2 }]} />

                    {/* Same layout as the fasts, plus the tips' actions and dividers */}
                    {DUAS.map((dua, index) => {
                        // Arabic has no meaning
                        const shareBody = dua.meaning ? `${dua.text}\n\n${dua.meaning}` : dua.text;
                        return (
                            <Fragment key={dua.id}>
                                {index > 0 && <View style={[styles.rowDivider, { backgroundColor: theme.divider2 }]} />}
                                <View style={[styles.listSection, index > 0 && styles.duaAfterDivider, index < DUAS.length - 1 && styles.duaBeforeDivider]}>
                                    <View style={styles.listRow}>
                                        <MaterialDesignIcons name="rhombus" size={12} color={theme.textMuted} style={styles.duaIcon} />
                                        <View style={styles.listContent}>
                                            <Text style={[styles.listTitle, { color: theme.text2 }]}>{dua.text}</Text>
                                            {dua.meaning && (
                                                <View style={[styles.duaMeaningBox, { backgroundColor: theme.insetBg }]}>
                                                    <Text style={[styles.duaMeaningText, { color: theme.textSecondary }]}>{dua.meaning}</Text>
                                                </View>
                                            )}
                                        </View>
                                    </View>
                                    <View style={styles.actionsRow}>
                                        {/* Copy button */}
                                        <TouchableOpacity
                                            onPress={() => handleCopy(dua.id, ramazaniTr.duaTitle, shareBody)}
                                            style={globalStyles.actionButton}
                                        >
                                            <Feather name={copiedId === dua.id ? "check" : "copy"} size={16} color={copiedId === dua.id ? theme.success : theme.actionLink} />
                                            <Text style={[globalStyles.actionText, { color: copiedId === dua.id ? theme.success : theme.actionLink }]}>
                                                {copiedId === dua.id ? tr.buttons.copied : tr.buttons.copy}
                                            </Text>
                                        </TouchableOpacity>
                                        {/* Share button */}
                                        <TouchableOpacity
                                            onPress={() => handleShare(dua.id, ramazaniTr.duaTitle, shareBody)}
                                            style={globalStyles.actionButton}
                                        >
                                            <Feather name={sharedId === dua.id ? "check" : "share-2"} size={16} color={sharedId === dua.id ? theme.success : theme.actionLink} />
                                            <Text style={[globalStyles.actionText, { color: sharedId === dua.id ? theme.success : theme.actionLink }]}>
                                                {sharedId === dua.id ? tr.buttons.shared : tr.buttons.share}
                                            </Text>
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            </Fragment>
                        );
                    })}
                </AppCard>

                {/* TIPS */}
                <AppCard style={[styles.sectionCard, { backgroundColor: theme.card }]}>
                    <View style={[styles.sectionHeader, sectionHeaderBg]}>
                        <Text style={[styles.sectionTitle, { color: theme.violet }]}>{ramazaniTr.tipsTitle}</Text>
                        <View style={[styles.countBadge, { backgroundColor: theme.violet + '25' }]}>
                            <Text style={[styles.countText, { color: theme.textSecondary }]}>{TIPS.length}</Text>
                        </View>
                    </View>
                    <View style={[styles.sectionDivider, { backgroundColor: theme.divider2 }]} />

                    {TIPS.map((tip, index) => (
                        <Fragment key={tip.id}>
                            {index > 0 && <View style={[styles.rowDivider, { backgroundColor: theme.divider2 }]} />}
                            {renderTip(tip)}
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
    // Header with a second row: tighter padding
    stackedHeader: {
        paddingTop: 20,
        paddingBottom: 14,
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

    // Lists (fasts and duas)
    listSection: {
        padding: 16,
        gap: 16,
    },
    listRow: {
        flexDirection: "row",
        gap: 12,
    },
    listContent: {
        flex: 1,
        gap: 3,
    },
    listTitle: {
        fontSize: 16,
        fontWeight: "600",
    },

    // Voluntary fasts
    // Centered on the title's first line
    fastDot: {
        width: 9,
        height: 9,
        borderRadius: 4.5,
        marginTop: 7,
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

    // Iftar duas
    duaIcon: {
        marginTop: 5.5,
        marginHorizontal: -1.5,
    },
    // Space around the dividers
    duaBeforeDivider: {
        paddingBottom: 12.5,
    },
    duaAfterDivider: {
        paddingTop: 12.5,
    },
    // Nudged to align with the text above
    duaMeaningBox: {
        marginTop: 6,
        marginLeft: -2,
        paddingVertical: 8,
        paddingHorizontal: 12,
        borderRadius: 12,
    },
    duaMeaningText: {
        fontSize: 15,
        lineHeight: 22,
    },

    // Tip rows
    // Shadow below the open header
    expandedHeader: {
        zIndex: 1,
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 2,
        elevation: 2,
    },
    tipRow: {
        flexDirection: "row",
        alignItems: "center",
        padding: 16,
        gap: 12,
    },
    // Nudged to align with the text below
    tipIcon: {
        width: 36,
        height: 36,
        borderRadius: 12,
        transform: [{ translateX: -2 }],
        alignItems: "center",
        justifyContent: "center",
    },
    tipContent: {
        flex: 1,
        gap: 4.5,
    },
    tipTitle: {
        fontSize: 16,
        fontWeight: "600",
        includeFontPadding: false,
    },
    tipDesc: {
        fontSize: 13,
        fontStyle: "italic",
        includeFontPadding: false,
    },

    // Open tip
    tipDetail: {
        padding: 16,
        gap: 16,
    },
    tipDetailText: {
        fontSize: 15,
        lineHeight: 22,
        fontWeight: "400",
        textAlign: "justify",
    },
    // Cancels the buttons' padding
    actionsRow: {
        flexDirection: "row",
        justifyContent: "flex-end",
        gap: 8,
        marginRight: -8,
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
