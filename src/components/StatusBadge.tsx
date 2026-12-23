import { LINE_1PX } from "@/constants/styles";
import { useThemeStore } from "@/store/themeStore";
import { Ionicons } from "@react-native-vector-icons/ionicons/static";
import { MaterialDesignIcons } from "@react-native-vector-icons/material-design-icons/static";
import { ReactNode, useState } from "react";
import { StyleProp, StyleSheet, Text, TextLayoutEvent, TextStyle, View, ViewStyle } from "react-native";

interface Props {
    type?: "info" | "success" | "warning" | "error";
    icon?: ReactNode;          // any icon, sized for one line; it grows with its circle
    iconColor?: string;        // the circle and the default icon (6-digit hex)
    message: string;
    color?: string;            // text and border
    textStyle?: StyleProp<TextStyle>;
    rightIcon?: ReactNode;
    size?: "sm" | "md" | "lg"; // next to 12, 14 or 16 px text
    style?: StyleProp<ViewStyle>;
}

// The default icon of each type
const ICONS = { warning: "alert", error: "close", info: "information" } as const;
// One line, more lines
const ICON_SIZES = { sm: [18, 26], md: [20, 30], lg: [22, 34] };

// Small badge: round icon on the left, text on the right. The type gives the colours and the icon, every part can be changed.
// The spacing inside is the same everywhere: `style` is for margins and colours, `textStyle` for the font
export default function StatusBadge({
    type = "info",
    icon,
    iconColor,
    message,
    color,
    textStyle,
    rightIcon,
    size = "sm",
    style,
}: Props) {
    // Stores
    const theme = useThemeStore((state) => state.theme);

    // Local state
    const [wrappedText, setWrappedText] = useState<string | null>(null);

    // Text and border: `color`, otherwise the colour of the type
    const tint = color ?? { success: theme.leafGreen, warning: theme.accent, error: theme.danger, info: theme.textSecondary }[type];
    // A new text is measured again
    const wrapped = wrappedText === message;
    // The circle grows on more lines; the icon fills 62% of it
    const sizes = ICON_SIZES[size];
    const iconSize = sizes[wrapped ? 1 : 0];
    const glyphSize = Math.round(iconSize * 0.62);
    // A passed icon grows with its circle, like the default one
    const iconScale = glyphSize / Math.round(sizes[0] * 0.62);

    // ------------------------------------------------------------
    // More lines: more room and a bigger icon. Android can report one line in a later layout, so only ever switch on
    // ------------------------------------------------------------
    function handleTextLayout(event: TextLayoutEvent) {
        if (event.nativeEvent.lines.length > 1) {
            setWrappedText(message);
        }
    }

    // ------------------------------------------------------------
    // A stronger fill on the small one-line circle, so it shows. The gold accent has its own alpha
    // ------------------------------------------------------------
    function getCircleColor() {
        if (type === "success") {
            return color ?? theme.green;
        }
        if (type === "warning" && !iconColor && !color) {
            return theme.accentLight;
        }
        return (iconColor ?? tint) + (wrapped ? '20' : '40');
    }

    // ------------------------------------------------------------
    // Done: a white bold check on a solid circle
    // ------------------------------------------------------------
    function getDefaultIcon() {
        if (type === "success") {
            return <MaterialDesignIcons name="check-bold" size={glyphSize} color={theme.white} />;
        }
        return <Ionicons name={ICONS[type]} size={glyphSize} color={iconColor ?? tint} />;
    }

    // Main Component
    return (
        <View style={[styles.badge, styles[size], wrapped && styles.wrapped, { gap: iconSize / 3, borderColor: tint }, style]}>
            <View style={[styles.iconCircle, { width: iconSize, height: iconSize, backgroundColor: getCircleColor() }]}>
                {icon ? <View style={{ transform: [{ scale: iconScale }] }}>{icon}</View> : getDefaultIcon()}
            </View>
            <Text style={[styles.text, { color: tint }, textStyle ?? styles.defaultText]} onTextLayout={handleTextLayout}>
                {message}
            </Text>
            {rightIcon}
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
    },
    sm: {
        paddingVertical: 5,
        paddingLeft: 7,
        paddingRight: 12,
    },
    md: {
        paddingVertical: 6,
        paddingLeft: 8,
        paddingRight: 14,
    },
    lg: {
        paddingVertical: 7,
        paddingLeft: 9,
        paddingRight: 16,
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
