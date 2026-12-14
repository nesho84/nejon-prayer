import AppCard from "@/components/AppCard";
import AppLayout from "@/components/AppLayout";
import { globalStyles, LINE_1PX } from "@/constants/styles";
import { NAMAZI_SURAHS } from "@/constants/translations/namazi-guide.tr";
import { NAMAZI_TABLE_TR } from "@/constants/translations/namazi-table.tr";
import { useLanguageStore } from "@/store/languageStore";
import { useThemeStore } from "@/store/themeStore";
import { MaterialDesignIcons } from "@react-native-vector-icons/material-design-icons/static";
import { useMemo } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

interface TableRowType {
    name: string;
    sunnet: string;
    farz: string;
    sunnet2: string;
    vitri: string;
}

// Table text grows at most 1.3x with the system font size, so the cells keep whole words
const TABLE_MAX_FONT_SCALE = 1.3;

export default function NamaziTableScreen() {
    // Stores
    const theme = useThemeStore((state) => state.theme);
    const tr = useLanguageStore((state) => state.tr);
    const language = useLanguageStore((state) => state.language);
    const namaziTr = NAMAZI_TABLE_TR[language] ?? NAMAZI_TABLE_TR.en;

    // Safe area insets
    const insets = useSafeAreaInsets();
    const topInset = 12;
    const bottomInset = insets.bottom + 12;

    // ------------------------------------------------------------
    // Prayer table data
    // ------------------------------------------------------------
    const prayerTableData: TableRowType[] = useMemo(() => {
        return [
            { name: tr.prayers.Fajr, sunnet: "2", farz: "2", sunnet2: "", vitri: "" },
            { name: tr.prayers.Dhuhr, sunnet: "4", farz: "4", sunnet2: "2", vitri: "" },
            { name: tr.prayers.Asr, sunnet: "(4)", farz: "4", sunnet2: "", vitri: "" },
            { name: tr.prayers.Maghrib, sunnet: "", farz: "3", sunnet2: "2", vitri: "" },
            { name: tr.prayers.Isha, sunnet: "(4)", farz: "4", sunnet2: "2", vitri: "3" },
        ];
    }, [tr]);

    // ------------------------------------------------------------
    // Detailed surah breakdown per rak'ah for each prayer
    // ------------------------------------------------------------
    const prayerSurahsData = useMemo(() => {
        // UI labels from translations (column headers + selam label)
        const { tableSunnetHeader: sun, tableFarzHeader: farz, tableVitriHeader: vitr, tableRekatetLabel: rek, selamiLabel: sel } = namaziTr;
        // Surah display names from the surah data constant
        const { subhaneke: { name: subhaneke }, taawwudh: { name: taawwudh }, fatiha: { name: fatiha }, kawthar: { name: kawthar }, ikhlas: { name: ikhlas }, attahiyyatu: { name: attahiyyatu } } = NAMAZI_SURAHS;

        // 1st rak'at of any prayer: opening duas → fatiha → short surah
        const rakatOpening = `${subhaneke} » ${taawwudh} » ${fatiha} » ${kawthar}`;
        // Middle rak'ats (sunnah 2nd / farz 2nd): fatiha → short surah → tashahhud
        const rakatMiddle = `${fatiha} » ${ikhlas} » ${attahiyyatu}`;
        // Last rak'at of 2-rak'at prayers: same as middle but ends with selam
        const rakatClosing = `${fatiha} » ${ikhlas} » ${attahiyyatu} + ${sel}`;
        // Sunnah 3rd/4th rak'at: fatiha → alternating short surah (Kawthar or Ikhlas)
        const rakatSunnahMid = `${fatiha} » ${kawthar} / ${ikhlas}`;
        // Farz 3rd rak'at: fatiha only, no extra surah recited
        const rakatFarzThird = fatiha;
        // Farz last rak'at (4th, or Maghrib 3rd): fatiha → tashahhud + selam
        const rakatFarzClosing = `${fatiha} » ${attahiyyatu} + ${sel}`;
        return [
            {
                // Fajr: 2 sunnah + 2 farz (shortest prayer, no middle rak'ats)
                name: tr.prayers.Fajr, summary: `2 ${sun} + 2 ${farz}`, sections: [
                    { label: `${sun} (2 ${rek}):`, rows: [rakatOpening, rakatClosing] },
                    { label: `${farz} (2 ${rek}):`, rows: [rakatOpening, rakatClosing] },
                ]
            },
            {
                // Dhuhr: 4 sunnah + 4 farz + 2 sunnah
                name: tr.prayers.Dhuhr, summary: `4 ${sun} + 4 ${farz} + 2 ${sun}`, sections: [
                    { label: `${sun} (4 ${rek}):`, rows: [rakatOpening, rakatMiddle, rakatSunnahMid, rakatClosing] },
                    { label: `${farz} (4 ${rek}):`, rows: [rakatOpening, rakatMiddle, rakatFarzThird, rakatFarzClosing] },
                    { label: `${sun} (2 ${rek}):`, rows: [rakatOpening, rakatClosing] },
                ]
            },
            {
                // Asr: 4 sunnah (optional) + 4 farz
                name: tr.prayers.Asr, summary: `4 ${sun} + 4 ${farz}`, sections: [
                    { label: `${sun} (4 ${rek}):`, rows: [rakatOpening, rakatMiddle, rakatSunnahMid, rakatClosing] },
                    { label: `${farz} (4 ${rek}):`, rows: [rakatOpening, rakatMiddle, rakatFarzThird, rakatFarzClosing] },
                ]
            },
            {
                // Maghrib: 3 farz + 2 sunnah (only 3-rak'at farz, no 4th rak'at)
                name: tr.prayers.Maghrib, summary: `3 ${farz} + 2 ${sun}`, sections: [
                    { label: `${farz} (3 ${rek}):`, rows: [rakatOpening, rakatMiddle, rakatFarzClosing] },
                    { label: `${sun} (2 ${rek}):`, rows: [rakatOpening, rakatClosing] },
                ]
            },
            {
                // Isha: 4 sunnah (optional) + 4 farz + 2 sunnah + 3 witr
                name: tr.prayers.Isha, summary: `4 ${sun} + 4 ${farz} + 2 ${sun} + 3 ${vitr}`, sections: [
                    { label: `${sun} (4 ${rek}):`, rows: [rakatOpening, rakatMiddle, rakatSunnahMid, rakatClosing] },
                    { label: `${farz} (4 ${rek}):`, rows: [rakatOpening, rakatMiddle, rakatFarzThird, rakatFarzClosing] },
                    { label: `${sun} (2 ${rek}):`, rows: [rakatOpening, rakatClosing] },
                    // Witr 3rd rak'at adds Kunut dua before the final tashahhud
                    { label: `${vitr} (3 ${rek}):`, rows: [rakatOpening, rakatMiddle, `${fatiha} » ${ikhlas} » Kunut » ${attahiyyatu} + ${sel}`] },
                ]
            },
        ];
    }, [namaziTr, tr]);

    // Reusable styles
    const borderLeft = { borderLeftWidth: LINE_1PX, borderLeftColor: theme.divider2 };
    const farzColumn = { ...borderLeft, backgroundColor: theme.overlay };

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
                            <Text style={[globalStyles.headerTitle, { color: theme.text }]}>{namaziTr.headerTitle}</Text>
                            <Text style={[globalStyles.headerSubtitle, { color: theme.textSecondary }]}>{namaziTr.headerSubtitle}</Text>
                        </View>
                        <View style={[globalStyles.headerIcon, { backgroundColor: theme.islamicGreen + '25' }]}>
                            <MaterialDesignIcons name="table-large" size={26} color={theme.islamicGreen2} />
                        </View>
                    </View>
                </AppCard>

                {/* --- Rekate Table --- */}
                <AppCard style={[styles.tableCard, { backgroundColor: theme.card }]}>
                    {/* Header Row */}
                    <View style={[styles.tableRow, { borderBottomWidth: LINE_1PX * 2, borderBottomColor: theme.divider2 }]}>
                        <View style={[styles.tableCell, styles.nameColumn, styles.cornerCell]}>
                            <Text maxFontSizeMultiplier={TABLE_MAX_FONT_SCALE} style={[styles.cornerTopText, { color: theme.text2 }]}>
                                {namaziTr.tableRekatetLabel}
                            </Text>
                            <Text maxFontSizeMultiplier={TABLE_MAX_FONT_SCALE} style={[styles.cornerBottomText, { color: theme.text2 }]}>
                                {namaziTr.tableNameHeader}
                            </Text>
                        </View>
                        <View style={[styles.tableCell, borderLeft]}>
                            <Text maxFontSizeMultiplier={TABLE_MAX_FONT_SCALE} style={[styles.tableHeaderText, { color: theme.text2 }]}>
                                {namaziTr.tableSunnetHeader}
                            </Text>
                        </View>
                        <View style={[styles.tableCell, farzColumn]}>
                            <Text maxFontSizeMultiplier={TABLE_MAX_FONT_SCALE} style={[styles.tableHeaderTextBold, { color: theme.accent }]}>
                                {namaziTr.tableFarzHeader}
                            </Text>
                        </View>
                        <View style={[styles.tableCell, borderLeft]}>
                            <Text maxFontSizeMultiplier={TABLE_MAX_FONT_SCALE} style={[styles.tableHeaderText, { color: theme.text2 }]}>
                                {namaziTr.tableSunnetHeader}
                            </Text>
                        </View>
                        <View style={[styles.tableCell, borderLeft]}>
                            <Text maxFontSizeMultiplier={TABLE_MAX_FONT_SCALE} style={[styles.tableHeaderText, { color: theme.text2 }]}>
                                {namaziTr.tableVitriHeader}
                            </Text>
                        </View>
                    </View>
                    {/* Data Rows */}
                    {prayerTableData.map((prayer, idx) => (
                        <View key={idx} style={[styles.tableRow, { borderTopWidth: LINE_1PX, borderTopColor: theme.divider2 }]}>
                            <View style={[styles.tableCell, styles.nameColumn, { backgroundColor: theme.overlay }]}>
                                <Text maxFontSizeMultiplier={TABLE_MAX_FONT_SCALE} style={[styles.tableCellText, { color: theme.text2, fontStyle: 'italic' }]}>
                                    {prayer.name}
                                </Text>
                            </View>
                            <View style={[styles.tableCell, borderLeft]}>
                                <Text maxFontSizeMultiplier={TABLE_MAX_FONT_SCALE} style={[styles.tableCellText, { color: theme.text2 }]}>
                                    {prayer.sunnet}
                                </Text>
                            </View>
                            <View style={[styles.tableCell, farzColumn]}>
                                <Text maxFontSizeMultiplier={TABLE_MAX_FONT_SCALE} style={[styles.tableCellTextBold, { color: theme.accent }]}>
                                    {prayer.farz}
                                </Text>
                            </View>
                            <View style={[styles.tableCell, borderLeft]}>
                                <Text maxFontSizeMultiplier={TABLE_MAX_FONT_SCALE} style={[styles.tableCellText, { color: theme.text2 }]}>
                                    {prayer.sunnet2}
                                </Text>
                            </View>
                            <View style={[styles.tableCell, borderLeft]}>
                                <Text maxFontSizeMultiplier={TABLE_MAX_FONT_SCALE} style={[styles.tableCellText, { color: theme.text2 }]}>
                                    {prayer.vitri}
                                </Text>
                            </View>
                        </View>
                    ))}
                </AppCard>

                {/* --- Surahs Per Rak'ah Card --- */}
                <AppCard style={[styles.prayerSurahCard, { backgroundColor: theme.card }]}>
                    {prayerSurahsData.map((prayer, pIdx) => (
                        <View key={pIdx} style={pIdx > 0 ? [styles.prayerDivider, { borderTopColor: theme.divider2 }] : undefined}>
                            <View style={styles.prayerHeader}>
                                <Text style={[styles.prayerSurahTitle, { color: theme.text2 }]}>{prayer.name}</Text>
                                <Text style={[styles.prayerSummary, { color: theme.text2 }]}> — {prayer.summary}</Text>
                            </View>
                            {prayer.sections.map((section, sIdx) => (
                                <View key={sIdx} style={styles.sectionBlock}>
                                    <Text style={[styles.sectionLabel, { color: theme.accent2 }]}>
                                        {section.label}
                                    </Text>
                                    {section.rows.map((row, rIdx) => (
                                        <Text key={rIdx} style={[styles.rakatRowText, { color: theme.text2 }]}>
                                            <Text style={[styles.rakatNum, { color: theme.textMuted }]}>{'• '}{namaziTr.rakatLabel} {rIdx + 1}:{'  '}</Text>{row}
                                        </Text>
                                    ))}
                                </View>
                            ))}
                        </View>
                    ))}
                </AppCard>

                {/* Footer Note */}
                <AppCard style={[styles.footerCard, { backgroundColor: theme.card, borderLeftColor: theme.placeholder }]}>
                    <Text style={[styles.footerText, { color: theme.placeholder }]}>
                        {namaziTr.footerText}
                    </Text>
                </AppCard>
            </ScrollView>
        </AppLayout>
    );
}

const styles = StyleSheet.create({
    // Table styles
    tableCard: {
        overflow: "hidden",
    },
    tableRow: {
        flexDirection: "row",
    },
    tableCell: {
        flex: 1,
        paddingVertical: 12,
        paddingHorizontal: 8,
        alignItems: "center",
        justifyContent: "center",
    },
    nameColumn: {
        flex: 1.3,
    },
    cornerCell: {
        position: "relative",
    },
    cornerTopText: {
        position: "absolute",
        top: 5,
        right: 8,
        fontSize: 12,
        fontWeight: "500",
    },
    cornerBottomText: {
        position: "absolute",
        bottom: 5,
        left: 8,
        fontSize: 12,
        fontWeight: "500",
    },
    tableHeaderText: {
        fontSize: 14,
        fontWeight: "500",
        textAlign: "center",
    },
    tableHeaderTextBold: {
        fontSize: 16,
        fontWeight: "700",
        textAlign: "center",
    },
    tableCellText: {
        fontSize: 15,
        fontWeight: "400",
        textAlign: "center",
    },
    tableCellTextBold: {
        fontSize: 17,
        fontWeight: "700",
        textAlign: "center",
    },

    // Prayer surahs card
    prayerSurahCard: {
        padding: 16,
    },
    prayerDivider: {
        marginTop: 14,
        paddingTop: 14,
        borderTopWidth: LINE_1PX,
    },
    prayerHeader: {
        flexDirection: "row",
        flexWrap: "wrap",
        alignItems: "baseline",
        marginBottom: 8,
    },
    prayerSurahTitle: {
        fontSize: 17,
        fontWeight: "700",
        textTransform: "uppercase",
    },
    prayerSummary: {
        fontSize: 15,
        fontWeight: "300",
    },
    sectionBlock: {
        marginTop: 10,
        gap: 4,
    },
    sectionLabel: {
        fontSize: 12,
        fontWeight: "600",
        fontStyle: "italic",
        letterSpacing: 0.3,
        marginBottom: 3,
    },
    rakatRowText: {
        fontSize: 13,
        lineHeight: 21,
        paddingLeft: 4,
    },
    rakatNum: {
        fontSize: 12,
        fontWeight: "700",
    },

    // Footer card
    footerCard: {
        padding: 22,
        borderLeftWidth: 4,
    },
    footerText: {
        fontSize: 14,
        lineHeight: 22,
        fontWeight: "400",
        fontStyle: "italic",
        textAlign: "justify",
    },
});
