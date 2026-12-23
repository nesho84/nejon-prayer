import { LINE_1PX } from "@/constants/styles";
import { useThemeStore } from "@/store/themeStore";
import { Ionicons } from "@react-native-vector-icons/ionicons/static";
import { ReactNode } from "react";
import { ActivityIndicator, StyleProp, StyleSheet, Text, TextStyle, TouchableOpacity, View, ViewStyle } from "react-native";

interface Props {
    type?: "info" | "warning" | "error";    // info: grey; warning (default): gold, still works or the user can fix it; error: red, really failed
    variant?: "static" | "link" | "button"; // static (default): only a message; link: the whole notice is tappable; button: a full-width button below
    icon?: ReactNode;
    iconColor?: string;                     // the circle and the default icon (6-digit hex)
    message: string;
    textStyle?: StyleProp<TextStyle>;
    buttonText?: string;
    buttonIcon?: ReactNode;
    buttonColor?: string;                   // 6-digit hex
    rightIcon?: ReactNode;                  // link: default the gear
    loading?: boolean;                      // button: locks it and shows a spinner in it
    onPress?: () => void;
    style?: StyleProp<ViewStyle>;
}

// The default icon of each type
const ICONS = { info: "information", warning: "alert", error: "close" } as const;

// Small box inside a screen that still works; AppError replaces the whole screen.
// The type gives the colours and the icon, the variant what a tap does; every part can be changed
export default function AppNotice({
    type = "warning",
    variant = "static",
    icon,
    iconColor,
    message,
    textStyle,
    buttonText,
    buttonIcon,
    buttonColor,
    rightIcon,
    loading,
    onPress,
    style,
}: Props) {
    // Stores
    const theme = useThemeStore((state) => state.theme);

    // Determine the colours based on the type (info, warning, error)
    const colors = {
        info: { tint: theme.textSecondary, tintBg: theme.textSecondary + '20', text: theme.text2, bg: theme.bg2, border: theme.border },
        warning: { tint: theme.accent, tintBg: theme.accentLight, text: theme.sand, bg: theme.bgGold, border: theme.borderGold },
        error: { tint: theme.danger, tintBg: theme.danger + '20', text: theme.dangerSoft, bg: theme.danger + '15', border: theme.danger + '60' },
    }[type];
    const iconTint = iconColor ?? colors.tint;
    const boxStyle = [styles.box, { backgroundColor: colors.bg, borderColor: colors.border }, style];
    const textStyles = [styles.text, { color: colors.text }, textStyle];
    const iconBox = (
        <View style={[styles.iconBox, { backgroundColor: iconColor ? iconColor + '20' : colors.tintBg, borderColor: theme.divider2 }]}>
            {icon ?? <Ionicons name={ICONS[type]} size={22} color={iconTint} />}
        </View>
    );

    // Only a message
    if (variant === "static") {
        return (
            <View style={[boxStyle, styles.row]}>
                {iconBox}
                <Text style={textStyles}>{message}</Text>
            </View>
        );
    }

    // Link: the whole notice is tappable (opens settings)
    if (variant === "link") {
        return (
            <TouchableOpacity style={[boxStyle, styles.row]} activeOpacity={0.3} onPress={onPress}>
                {iconBox}
                <Text style={textStyles} numberOfLines={3}>
                    {message}
                </Text>
                {rightIcon ?? <Ionicons name="settings-outline" size={22} color={colors.tint} style={styles.gear} />}
            </TouchableOpacity>
        );
    }

    // With button: icon, text and a button
    const buttonTint = buttonColor ?? colors.tint;

    // Main Component
    return (
        <View style={[boxStyle, styles.withButton]}>
            <View style={styles.textRow}>
                {iconBox}
                <Text style={textStyles}>{message}</Text>
            </View>

            {/* Button */}
            <TouchableOpacity
                style={[styles.button, { backgroundColor: buttonColor ? buttonColor + '20' : colors.tintBg, borderColor: buttonColor ? buttonColor + '40' : colors.border }]}
                activeOpacity={0.3}
                onPress={onPress}
                disabled={loading}
            >
                {loading ? (
                    <ActivityIndicator size="small" color={buttonTint} />
                ) : (
                    <>
                        {buttonIcon}
                        <Text style={[styles.buttonText, { color: buttonTint }]}>{buttonText}</Text>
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
    // The gap is about a third of the icon box
    iconBox: {
        width: 38,
        height: 38,
        borderRadius: 12,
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

    // Static and link
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 10,
        paddingHorizontal: 12,
        gap: 12,
    },

    // Softer than the icon box (the accent has its own alpha, so no suffix)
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
        gap: 12,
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
