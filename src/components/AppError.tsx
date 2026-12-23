import AppCard from '@/components/AppCard';
import { globalStyles, LINE_1PX } from '@/constants/styles';
import { useThemeStore } from '@/store/themeStore';
import { Ionicons } from "@react-native-vector-icons/ionicons/static";
import { ReactNode } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

interface Props {
    icon?: ReactNode;
    iconColor?: string; // the circle and the default icon (6-digit hex)
    message?: string;
    buttonText?: string;
    buttonIcon?: ReactNode;
    buttonColor?: string;
    onPress?: () => void;
}

// Replaces the whole screen. Every part can be changed; the defaults are the red error
export default function AppError({
    icon,
    iconColor,
    message = 'Something went wrong.',
    buttonText = 'Try Again',
    buttonIcon,
    buttonColor,
    onPress,
}: Props) {
    // Stores
    const theme = useThemeStore((state) => state.theme);

    // Colors: the circle and the default icon (6-digit hex) and the button (6-digit hex)
    const iconTint = iconColor ?? theme.danger;
    const buttonTint = buttonColor ?? theme.primary;

    return (
        <View style={[styles.errorContainer, { backgroundColor: theme.bg }]}>
            <AppCard style={[styles.errorCard, { borderColor: theme.borderCard }]}>
                <View style={globalStyles.bannerContainer}>
                    <View style={[styles.iconCircle, { backgroundColor: iconTint + '20' }]}>
                        {icon ?? <Ionicons name="alert-circle-outline" size={40} color={iconTint} />}
                    </View>
                    <Text style={[globalStyles.bannerMessage, styles.errorText, { color: theme.text2 }]}>
                        {message}
                    </Text>
                </View>

                {/* No button when there is nothing to do (e.g. no compass sensor) */}
                {onPress && (
                    <TouchableOpacity
                        style={[styles.errorButton, { backgroundColor: buttonTint + '20', borderColor: buttonTint + '40' }]}
                        onPress={onPress}
                        activeOpacity={0.8}
                    >
                        {buttonIcon}
                        <Text style={[styles.errorButtonText, { color: buttonTint }]}>
                            {buttonText}
                        </Text>
                    </TouchableOpacity>
                )}
            </AppCard>
        </View>
    );
}

const styles = StyleSheet.create({
    errorContainer: {
        flex: 1,
        justifyContent: 'center',
        padding: 20,
    },
    errorCard: {
        padding: 20,
        gap: 12,
        borderWidth: LINE_1PX,
        shadowOpacity: 0,
        elevation: 0,
    },
    iconCircle: {
        width: 64,
        height: 64,
        borderRadius: 32,
        alignItems: 'center',
        justifyContent: 'center',
    },
    errorText: {
        marginTop: 10,
    },
    errorButton: {
        flexDirection: 'row',
        gap: 6,
        alignItems: 'center',
        justifyContent: 'center',
        height: 50,
        borderRadius: 14,
        borderWidth: 1,
    },
    errorButtonText: {
        fontSize: 16,
        fontWeight: '600',
        includeFontPadding: false,
    },
});
