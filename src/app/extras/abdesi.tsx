import AppCard from "@/components/AppCard";
import AppLayout from "@/components/AppLayout";
import ImageViewer from "@/components/ImageViewer";
import { globalStyles } from "@/constants/styles";
import { ABDESI_TR } from "@/constants/translations/abdesi.tr";
import { useLanguageStore } from "@/store/languageStore";
import { useThemeStore } from "@/store/themeStore";
import { Ionicons } from "@react-native-vector-icons/ionicons/static";
import { MaterialDesignIcons } from "@react-native-vector-icons/material-design-icons/static";
import { FlashList } from "@shopify/flash-list";
import { Image } from "expo-image";
import { useCallback, useMemo, useState } from "react";
import { ImageRequireSource, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

interface StepType {
    id: number;
    text: string;
    image?: ImageRequireSource;
}

export default function AbdesiScreen() {
    // Stores
    const theme = useThemeStore((state) => state.theme);
    const tr = useLanguageStore((state) => state.tr);
    const language = useLanguageStore((state) => state.language);
    const abdesiTr = ABDESI_TR[language] ?? ABDESI_TR.en;

    // Local state
    const [currentStep, setCurrentStep] = useState(1);
    const [viewerSource, setViewerSource] = useState<ImageRequireSource | null>(null);

    // Safe area insets
    const insets = useSafeAreaInsets();
    const topInset = 12;
    const bottomInset = insets.bottom + 12;

    // ------------------------------------------------------------
    // Steps data
    // ------------------------------------------------------------
    const STEPS: StepType[] = useMemo(() => {
        return [
            { id: 1, text: abdesiTr.step1 },
            { id: 2, text: abdesiTr.step2, image: require("../../../assets/images/abdesi/step2.svg") },
            { id: 3, text: abdesiTr.step3, image: require("../../../assets/images/abdesi/step3.svg") },
            { id: 4, text: abdesiTr.step4, image: require("../../../assets/images/abdesi/step4.svg") },
            { id: 5, text: abdesiTr.step5, image: require("../../../assets/images/abdesi/step5.svg") },
            { id: 6, text: abdesiTr.step6, image: require("../../../assets/images/abdesi/step6.svg") },
            { id: 7, text: abdesiTr.step7, image: require("../../../assets/images/abdesi/step7.svg") },
            { id: 8, text: abdesiTr.step8, image: require("../../../assets/images/abdesi/step8.svg") },
            { id: 9, text: abdesiTr.step9, image: require("../../../assets/images/abdesi/step9.svg") },
            { id: 10, text: abdesiTr.step10 },
        ];
    }, [abdesiTr]);

    // ------------------------------------------------------------
    // Progress tracking
    // ------------------------------------------------------------
    const handleScroll = useCallback((e: { nativeEvent: { contentOffset: { y: number }; contentSize: { height: number }; layoutMeasurement: { height: number } } }) => {
        const { contentOffset: { y }, contentSize: { height: contentH }, layoutMeasurement: { height: layoutH } } = e.nativeEvent;
        const maxScroll = contentH - layoutH;
        if (maxScroll <= 0) return;
        const step = Math.min(STEPS.length, Math.max(1, Math.ceil((y / maxScroll) * STEPS.length)));
        setCurrentStep(step);
    }, [STEPS.length]);

    // ------------------------------------------------------------
    // Render item
    // ------------------------------------------------------------
    const renderItem = useCallback(({ item }: { item: StepType }) => (
        <AppCard style={[styles.stepCard, { backgroundColor: theme.card }]}>
            <View style={styles.stepHeader}>
                <View style={[globalStyles.numberCircle, { backgroundColor: theme.secondary }]}>
                    <Text style={[styles.stepNumber, { color: theme.card }]}>{item.id}</Text>
                </View>
                <Text style={[styles.stepText, { color: theme.text2 }]}>{item.text}</Text>
            </View>

            {item.image && (
                <Pressable
                    style={({ pressed }) => [styles.imageContainer, { backgroundColor: theme.bg, opacity: pressed ? 0.85 : 1 }]}
                    android_ripple={{ color: theme.overlayLight, borderless: false }}
                    onPress={() => setViewerSource(item.image!)}
                    accessibilityRole="button"
                    accessibilityLabel={tr.labels.a11yEnlargeImage}
                >
                    <Image source={item.image} style={styles.stepImage} contentFit="cover" />
                    <View style={[styles.zoomBadge, { backgroundColor: theme.secondary }]}>
                        <Ionicons name="expand" size={13} color={theme.card} />
                    </View>
                </Pressable>
            )}
        </AppCard>
    ), [theme, tr]);

    // Main Component
    return (
        <AppLayout>

            {/* PROGRESS */}
            <View style={[globalStyles.progressWrapper, { backgroundColor: theme.statusbar, borderBottomColor: theme.divider2 }]}>
                <View style={[globalStyles.progressTrack, { backgroundColor: theme.border }]}>
                    <View style={[globalStyles.progressFill, { backgroundColor: theme.secondary, width: `${(currentStep / STEPS.length) * 100}%` as any }]} />
                </View>
                <Text style={[styles.progressText, { color: theme.placeholder }]}>
                    {tr.labels.stepLabel} {currentStep} / {STEPS.length}
                </Text>
            </View>

            {/* STEPS List */}
            <FlashList
                data={STEPS}
                keyExtractor={(item) => String(item.id)}
                ListHeaderComponent={
                    // HEADER
                    <AppCard style={[globalStyles.headerCard, { borderColor: theme.secondary, backgroundImage: `linear-gradient(160deg, ${theme.secondary}40 0%, ${theme.card} 70%)` }]}>
                        <View style={globalStyles.headerRow}>
                            <View style={globalStyles.headerText}>
                                <Text style={[globalStyles.headerTitle, { color: theme.text }]}>{abdesiTr.headerTitle}</Text>
                                <Text style={[globalStyles.headerSubtitle, { color: theme.textSecondary }]}>{abdesiTr.headerSubtitle}</Text>
                            </View>
                            <View style={[globalStyles.headerIcon, { backgroundColor: theme.secondary + '25' }]}>
                                <MaterialDesignIcons name="shimmer" size={26} color={theme.secondary} />
                            </View>
                        </View>
                    </AppCard>
                }
                renderItem={renderItem}
                ListFooterComponent={
                    // FOOTER
                    <AppCard style={[styles.footerCard, { backgroundColor: theme.card, borderLeftColor: theme.placeholder }]}>
                        <Text style={[styles.footerText, { color: theme.placeholder }]}>
                            {abdesiTr.footerText}
                        </Text>
                    </AppCard>
                }
                contentContainerStyle={{ paddingTop: topInset, paddingBottom: bottomInset }}
                showsVerticalScrollIndicator={false}
                onScroll={handleScroll}
            />

            <ImageViewer
                visible={viewerSource !== null}
                source={viewerSource}
                onClose={() => setViewerSource(null)}
            />

        </AppLayout>
    );
}

const styles = StyleSheet.create({
    // Progress indicator
    progressText: {
        fontSize: 12,
        fontWeight: "600",
        minWidth: 62,
        textAlign: "right",
    },

    // Step cards
    stepCard: {
        padding: 16,
        marginHorizontal: 8,
        marginBottom: 10,
        gap: 10,
    },
    stepHeader: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
    },
    stepNumber: {
        fontSize: 15,
        fontWeight: "700",
    },
    stepText: {
        flex: 1,
        fontSize: 16,
        textAlign: "justify",
        lineHeight: 22,
        fontWeight: "400",
    },
    imageContainer: {
        width: "100%",
        alignItems: "center",
        justifyContent: "center",
        padding: 10,
        marginTop: 16,
        borderRadius: 16,
    },
    stepImage: {
        width: 141,
        height: 141,
        borderRadius: 70.5,
    },
    zoomBadge: {
        position: "absolute",
        bottom: 14,
        right: "30%",
        width: 26,
        height: 26,
        borderRadius: 13,
        alignItems: "center",
        justifyContent: "center",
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
