import { LINE_1PX } from "@/constants/styles";
import { useThemeStore } from "@/store/themeStore";
import { Ionicons, IoniconsIconName } from "@react-native-vector-icons/ionicons/static";
import { ActivityIndicator, StyleProp, StyleSheet, Text, TouchableOpacity, View, ViewStyle } from "react-native";

// Small box inside a screen that still works; AppError replaces the whole screen
interface Props {
    type?: "warning" | "error"; // gold: still works or the user can fix it; red: really failed
    message: string;
    buttonText?: string; // present → full-width button; absent → whole notice tappable
    buttonIcon?: IoniconsIconName;
    loading?: boolean; // with a button: locks the button and shows a spinner in it
    onPress?: () => void; // without onPress it's only a message
    style?: StyleProp<ViewStyle>;
}

const ICONS = { warning: "alert", error: "close" } as const;

export default function AppNotice({
    type = "warning",
    message,
    buttonText,
    buttonIcon,
    loading,
    style,
    onPress,
}: Props) {
    // Stores
    const theme = useThemeStore((state) => state.theme);

    const colors = {
        warning: { tint: theme.accent, tintBg: theme.accentLight, text: theme.sand, bg: theme.bgGold, border: theme.borderGold },
        error: { tint: theme.danger, tintBg: theme.danger + '20', text: theme.dangerSoft, bg: theme.danger + '15', border: theme.danger + '60' },
    }[type];
    const boxStyle = [styles.box, { backgroundColor: colors.bg, borderColor: colors.border }, style];
    const icon = (
        <View style={[styles.iconCircle, { backgroundColor: colors.tintBg, borderColor: theme.divider2 }]}>
            <Ionicons name={ICONS[type]} size={20} color={colors.tint} />
        </View>
    );

    // Only a message
    if (!onPress) {
        return (
            <View style={[boxStyle, styles.row]}>
                {icon}
                <Text style={[styles.text, { color: colors.text }]}>{message}</Text>
            </View>
        );
    }

    // Tappable: the whole notice is tappable (opens settings, or retries)
    if (!buttonText) {
        return (
            <TouchableOpacity style={[boxStyle, styles.row]} activeOpacity={0.3} onPress={onPress}>
                {icon}
                <Text style={[styles.text, { color: colors.text }]} numberOfLines={3}>
                    {message}
                </Text>
                <Ionicons name="settings-outline" size={22} color={colors.tint} style={styles.gear} />
            </TouchableOpacity>
        );
    }

    // With button: icon, text and a button
    return (
        <View style={[boxStyle, styles.withButton]}>
            <View style={styles.textRow}>
                {icon}
                <Text style={[styles.text, { color: colors.text }]}>{message}</Text>
            </View>

            {/* Button */}
            <TouchableOpacity
                style={[styles.button, { backgroundColor: colors.tintBg, borderColor: colors.border }]}
                activeOpacity={0.3}
                onPress={onPress}
                disabled={loading}
            >
                {loading ? (
                    <ActivityIndicator size="small" color={colors.tint} />
                ) : (
                    <>
                        {buttonIcon && <Ionicons name={buttonIcon} size={18} color={colors.tint} />}
                        <Text style={[styles.buttonText, { color: colors.tint }]}>{buttonText}</Text>
                    </>
                )}
            </TouchableOpacity>
        </View>
    );
}

const styles = StyleSheet.create({
    box: {
        marginTop: 10,
        marginHorizontal: 7,
        borderRadius: 12,
        borderWidth: 1,
    },
    // The gap is a third of the icon
    iconCircle: {
        width: 32,
        height: 32,
        borderRadius: 16,
        borderWidth: LINE_1PX,
        alignItems: 'center',
        justifyContent: 'center',
    },
    text: {
        flex: 1,
        fontSize: 14,
        fontWeight: '500',
        letterSpacing: 0.3,
        includeFontPadding: false,
    },

    // Message and tappable
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 10,
        paddingHorizontal: 12,
        gap: 11,
    },

    // Softer than the round icon (the accent has its own alpha, so no suffix)
    gear: {
        opacity: 0.7,
    },

    // With button
    withButton: {
        padding: 14,
        gap: 12,
    },
    textRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 11,
    },
    button: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 8,
        borderWidth: 1,
        padding: 10,
        minHeight: 42, // same height with the spinner
        gap: 6,
    },
    buttonText: {
        fontSize: 16,
        fontWeight: '600',
        includeFontPadding: false,
    },
});
