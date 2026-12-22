import { LINE_1PX } from "@/constants/styles";
import { useThemeStore } from "@/store/themeStore";
import { Ionicons, IoniconsIconName } from "@react-native-vector-icons/ionicons/static";
import { MaterialDesignIcons } from "@react-native-vector-icons/material-design-icons/static";
import { useState } from "react";
import { StyleProp, StyleSheet, Text, TextLayoutEvent, TextStyle, View, ViewStyle } from "react-native";

// Small badge: round icon on the left, text on the right. Green or red: what the last tap did.
// The spacing inside is the same everywhere: `style` is for margins and colours, `textStyle` for the font
interface Props {
    type: "success" | "error" | "neutral";
    icon?: IoniconsIconName;
    iconColor?: string; // when it isn't the text colour (6-digit hex)
    message: string;
    color?: string;
    large?: boolean; // next to 14 px text (Qibla, Tesbih)
    style?: StyleProp<ViewStyle>;
    textStyle?: StyleProp<TextStyle>;
}

const ICONS = { error: "close", neutral: "information" } as const;
// One line, more lines
const ICON_SIZES = { small: [18, 26], large: [20, 30] };

export default function StatusBadge({
    type,
    icon,
    iconColor,
    message,
    color,
    large,
    style,
    textStyle
}: Props) {
    // Stores
    const theme = useThemeStore((state) => state.theme);

    // Local state
    const [wrappedText, setWrappedText] = useState<string | null>(null);

    const tint = color ?? { success: theme.leafGreen, error: theme.danger, neutral: theme.textSecondary }[type];
    // A new text is measured again
    const wrapped = wrappedText === message;
    const iconSize = (large ? ICON_SIZES.large : ICON_SIZES.small)[wrapped ? 1 : 0];

    // More lines: more room and a bigger icon. Android can report one line in a later layout, so only ever switch on
    function handleTextLayout(event: TextLayoutEvent) {
        if (event.nativeEvent.lines.length > 1) {
            setWrappedText(message);
        }
    }

    return (
        <View style={[styles.badge, large && styles.large, wrapped && styles.wrapped, { gap: iconSize / 3, borderColor: tint }, style]}>
            {type === "success" ? (
                // Done: a solid circle and a bold check
                <View style={[styles.iconCircle, { width: iconSize, height: iconSize, backgroundColor: color ?? theme.green }]}>
                    <MaterialDesignIcons name="check-bold" size={Math.round(iconSize * 0.62)} color={theme.white} />
                </View>
            ) : (
                // A stronger fill on the small one-line circle, so it shows
                <View style={[styles.iconCircle, { width: iconSize, height: iconSize, backgroundColor: (iconColor ?? tint) + (wrapped ? '20' : '40') }]}>
                    <Ionicons name={icon ?? ICONS[type]} size={Math.round(iconSize * 0.62)} color={iconColor ?? tint} />
                </View>
            )}
            <Text style={[styles.text, { color: tint }, textStyle ?? styles.defaultText]} onTextLayout={handleTextLayout}>
                {message}
            </Text>
        </View>
    );
}

const styles = StyleSheet.create({
    badge: {
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'center',
        borderWidth: LINE_1PX,
        borderRadius: 999,
        marginTop: 8,
        paddingVertical: 5,
        paddingLeft: 7,
        paddingRight: 12,
    },
    large: {
        paddingVertical: 6,
        paddingLeft: 8,
        paddingRight: 14,
    },
    // More room on the right, so the text keeps away from the round end
    wrapped: {
        padding: 12,
        paddingRight: 18,
    },
    iconCircle: {
        borderRadius: 999,
        alignItems: 'center',
        justifyContent: 'center',
    },
    text: {
        flexShrink: 1,
        includeFontPadding: false,
    },
    defaultText: {
        fontSize: 12,
        fontWeight: '500',
    },
});
