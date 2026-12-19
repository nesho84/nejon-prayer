import { useThemeStore } from "@/store/themeStore";
import { Ionicons } from "@react-native-vector-icons/ionicons/static";
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View, ViewStyle } from "react-native";

// Small box inside a screen that still works; AppError replaces the whole screen
interface Props {
    type?: "warning" | "error"; // gold: still works or the user can fix it; red: really failed
    icon?: React.ReactNode;
    text: string;
    buttonText?: string; // present → full-width button; absent → whole notice tappable
    buttonIcon?: React.ReactNode;
    actionIcon?: React.ReactNode; // without a button: replaces the settings icon
    loading?: boolean; // with a button: locks the button and shows a spinner in it
    onPress: () => void;
    style?: ViewStyle;
}

export default function AppNotice({ type = "warning", icon, text, buttonText, buttonIcon, actionIcon, loading, onPress, style }: Props) {
    // Stores
    const theme = useThemeStore((state) => state.theme);

    const isError = type === "error";
    const tint = isError ? theme.danger : theme.accent;
    const tintBg = isError ? theme.danger + '20' : theme.accentLight;
    const textColor = isError ? theme.dangerSoft : theme.sand;
    const borderColor = isError ? theme.danger + '60' : theme.borderGold;
    const boxStyle = [styles.box, { backgroundColor: isError ? theme.danger + '15' : theme.bgGold, borderColor }, style];

    // Tappable: the whole notice is tappable (opens settings, or retries)
    if (!buttonText) {
        return (
            <TouchableOpacity style={[boxStyle, styles.tappable]} activeOpacity={0.3} onPress={onPress}>
                <View style={[styles.iconSquare, { backgroundColor: tintBg, borderColor: theme.divider2 }]}>
                    {icon}
                </View>
                <Text style={[styles.text, { color: textColor }]} numberOfLines={3}>
                    {text}
                </Text>
                {actionIcon ?? <Ionicons name="settings-outline" size={22} color={tint} />}
            </TouchableOpacity>
        );
    }

    // With button: icon, text and a button
    return (
        <View style={[boxStyle, styles.withButton]}>
            <View style={styles.textRow}>
                {/* Same icon box and text as the tappable notice */}
                <View style={[styles.iconSquare, { backgroundColor: tintBg, borderColor: theme.divider2 }]}>
                    {icon ?? <Ionicons name="alert-circle-outline" size={22} color={tint} />}
                </View>
                <Text style={[styles.text, { color: textColor }]}>{text}</Text>
            </View>

            {/* Button */}
            <TouchableOpacity
                style={[styles.button, { backgroundColor: tintBg, borderColor }]}
                activeOpacity={0.3}
                onPress={onPress}
                disabled={loading}
            >
                {loading ? (
                    <ActivityIndicator size="small" color={tint} />
                ) : (
                    <>
                        {buttonIcon}
                        <Text style={[styles.buttonText, { color: tint }]}>{buttonText}</Text>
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

    // Tappable
    tappable: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 10,
        paddingHorizontal: 12,
        gap: 12,
    },
    iconSquare: {
        width: 38,
        height: 38,
        borderRadius: 12,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },

    // With button
    withButton: {
        padding: 14,
        gap: 12,
    },
    textRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    text: {
        flex: 1,
        fontSize: 14,
        fontWeight: '500',
        letterSpacing: 0.3,
        includeFontPadding: false,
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
