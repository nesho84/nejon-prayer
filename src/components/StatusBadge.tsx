import { LINE_1PX } from "@/constants/styles";
import { useThemeStore } from "@/store/themeStore";
import { MaterialDesignIcons } from "@react-native-vector-icons/material-design-icons/static";
import { ReactNode } from "react";
import { StyleProp, StyleSheet, Text, TextStyle, View, ViewStyle } from "react-native";

// Small badge: icon on the left, text on the right. With `ok` it's green or red: what the last tap did.
// The spacing inside is the same everywhere: `style` is for margins and colours, `textStyle` for the font
interface Props {
    text: string;
    ok?: boolean;
    icon?: ReactNode;
    color?: string;
    style?: StyleProp<ViewStyle>;
    textStyle?: StyleProp<TextStyle>;
}

export default function StatusBadge({ text, ok, icon, color, style, textStyle }: Props) {
    // Stores
    const theme = useThemeStore((state) => state.theme);

    const tint = color ?? (ok ? theme.success : theme.danger);

    return (
        <View style={[styles.badge, { borderColor: tint }, style]}>
            {icon}
            {!icon && ok !== undefined && (
                <MaterialDesignIcons name={ok ? "check-circle-outline" : "close-circle-outline"} size={14} color={tint} />
            )}
            <Text style={[styles.text, { color: tint }, textStyle ?? styles.defaultText]}>{text}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    badge: {
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'center',
        borderWidth: LINE_1PX,
        borderRadius: 20,
        marginTop: 8,
        paddingHorizontal: 12,
        paddingVertical: 6,
        gap: 6,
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
