import { LINE_1PX } from "@/constants/styles";
import { watchMagneticDeclination } from "@/services/locationService";
import { useLanguageStore } from "@/store/languageStore";
import { Ionicons } from "@react-native-vector-icons/ionicons/static";
import { router, useIsFocused } from 'expo-router';
import { Accelerometer, DeviceMotion, Magnetometer } from 'expo-sensors';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Dimensions, Platform, StyleSheet, Text, TouchableOpacity, useWindowDimensions, Vibration, View } from 'react-native';

interface Props {
    loading: boolean;
    latitude: number | undefined;
    longitude: number | undefined;
    timeZone: string | undefined;
    bgColor?: string;
    color?: string;
    textColor?: string;
    borderColor?: string;
}

// Kaaba coordinates (Mecca)
const KAABA_LAT = 21.4225;
const KAABA_LNG = 39.8262;
const MAX_HISTORY = 5;

export default function QiblaCompass({
    loading,
    latitude,
    longitude,
    timeZone,
    bgColor = '#eee',
    color = '#2563eb',
    textColor = '#333',
    borderColor = '#2e2b2bff'
}: Props) {
    // Stores
    const tr = useLanguageStore((state) => state.tr);

    // Local state
    const isFocused = useIsFocused();
    const { width, height } = useWindowDimensions();
    const isLandscape = width > height;
    const [compassHeading, setCompassHeading] = useState(0);
    const [magnetometerAccuracy, setMagnetometerAccuracy] = useState('unknown');
    const [showCalibration, setShowCalibration] = useState(false);
    const [distanceToKaaba, setDistanceToKaaba] = useState(0);
    const [isFlat, setIsFlat] = useState(true);
    const [isAligned, setIsAligned] = useState(false);
    const [hasCompass, setHasCompass] = useState(true);

    // Refs
    const accelRef = useRef({ x: 0, y: 0, z: 0 });
    const headingHistoryRef = useRef<number[]>([]);
    const screenRotationRef = useRef(0);
    const declinationRef = useRef(0);

    // ------------------------------------------------------------
    // Calculate distance using Haversine formula
    // ------------------------------------------------------------
    const calculateDistance = (lat1: number, lng1: number, lat2: number, lng2: number) => {
        const toRad = (deg: number) => (deg * Math.PI) / 180;
        const R = 6371; // Earth's radius in km

        const dLat = toRad(lat2 - lat1);
        const dLng = toRad(lng2 - lng1);
        const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
            Math.sin(dLng / 2) * Math.sin(dLng / 2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return R * c;
    };

    // ------------------------------------------------------------
    // Calculate Qibla direction (bearing from user to Kaaba)
    // ------------------------------------------------------------
    const calculateQiblaDirection = (userLat: number, userLng: number) => {
        const toRad = (deg: number) => (deg * Math.PI) / 180;

        const lat1 = toRad(userLat);
        const lng1 = toRad(userLng);
        const lat2 = toRad(KAABA_LAT);
        const lng2 = toRad(KAABA_LNG);

        const dLng = lng2 - lng1;
        const y = Math.sin(dLng) * Math.cos(lat2);
        const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);

        let bearing = Math.atan2(y, x) * (180 / Math.PI);
        return (bearing + 360) % 360;
    };

    // ------------------------------------------------------------
    // Memoize Qibla direction - only recalculate when location changes
    // ------------------------------------------------------------
    const qiblaDirection = useMemo(() => {
        if (!latitude || !longitude) return 0;
        return calculateQiblaDirection(latitude, longitude);
    }, [latitude, longitude]);

    // ------------------------------------------------------------
    // Smooth heading with moving average filter
    // ------------------------------------------------------------
    const smoothHeading = (newHeading: number) => {
        headingHistoryRef.current.push(newHeading);
        if (headingHistoryRef.current.length > MAX_HISTORY) {
            headingHistoryRef.current.shift();
        }
        // Average as angles: 359° and 1° give 0°, not 180°
        const toRad = (deg: number) => (deg * Math.PI) / 180;
        const sin = headingHistoryRef.current.reduce((a, b) => a + Math.sin(toRad(b)), 0);
        const cos = headingHistoryRef.current.reduce((a, b) => a + Math.cos(toRad(b)), 0);
        return (Math.atan2(sin, cos) * (180 / Math.PI) + 360) % 360;
    };

    // ------------------------------------------------------------
    // Calculate distance when location changes
    // ------------------------------------------------------------
    useEffect(() => {
        if (latitude && longitude) {
            const dist = calculateDistance(latitude, longitude, KAABA_LAT, KAABA_LNG);
            // Intentional: store computed distance when coordinates change.
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setDistanceToKaaba(Math.round(dist));
        }
    }, [latitude, longitude]);

    // ------------------------------------------------------------
    // Monitor device tilt with accelerometer
    // ------------------------------------------------------------
    useEffect(() => {
        if (!isFocused) return;

        Accelerometer.setUpdateInterval(200);
        const sub = Accelerometer.addListener(({ x, y, z }) => {
            accelRef.current = { x, y, z };
            // z ≈ ±1g when the phone lies flat; > 0.8 means flat enough for a reliable heading
            setIsFlat(Math.abs(z) > 0.8);
        });

        return () => sub?.remove();
    }, [isFocused]);

    // ------------------------------------------------------------
    // Track the screen rotation (0, 90, 180, -90) so the heading follows the top of the screen
    // ------------------------------------------------------------
    useEffect(() => {
        if (!isFocused) return;

        DeviceMotion.setUpdateInterval(500);
        const sub = DeviceMotion.addListener(({ orientation }) => {
            if (Platform.OS !== 'ios') {
                screenRotationRef.current = orientation;
                return;
            }
            // iOS gives how the phone is held: opposite sign, and 0 while it lies flat
            const { width, height } = Dimensions.get('window');
            if (width < height) {
                screenRotationRef.current = 0;
            } else if (orientation === 90 || orientation === -90) {
                screenRotationRef.current = -orientation;
            }
        });

        return () => sub.remove();
    }, [isFocused]);

    // ------------------------------------------------------------
    // Correct magnetic north to true north (stays magnetic until the phone knows its position)
    // ------------------------------------------------------------
    useEffect(() => {
        if (!isFocused) return;

        let sub: { remove: () => void } | null = null;
        const subscribe = async () => {
            sub = await watchMagneticDeclination((degrees) => {
                declinationRef.current = degrees;
            });
        };

        subscribe();

        return () => sub?.remove();
    }, [isFocused]);

    // ------------------------------------------------------------
    // Monitor compass heading with magnetometer
    // ------------------------------------------------------------
    useEffect(() => {
        if (!isFocused) return;

        let sub: any;
        const subscribe = async () => {
            const available = await Magnetometer.isAvailableAsync();
            if (!available) {
                setHasCompass(false);
                return;
            }

            Magnetometer.setUpdateInterval(100);
            sub = Magnetometer.addListener((mag) => {
                const { x: mx, y: my, z: mz } = mag;
                const { x: ax, y: ay, z: az } = accelRef.current;

                // Tilt-compensated heading: derive pitch/roll from the accelerometer, then
                // project the magnetometer onto the horizontal plane (Xh, Yh) so the heading
                // stays correct even when the phone isn't held perfectly flat
                const pitch = Math.atan2(-ax, Math.sqrt(ay * ay + az * az));
                const roll = Math.atan2(ay, az);
                const Xh = mx * Math.cos(pitch) + mz * Math.sin(pitch);
                const Yh = mx * Math.sin(roll) * Math.sin(pitch) + my * Math.cos(roll) - mz * Math.sin(roll) * Math.cos(pitch);

                // heading (azimuth) of the screen's top from true north: the phone's top, the screen rotation and the declination
                const heading = (Math.atan2(-Xh, Yh) * (180 / Math.PI) + screenRotationRef.current + declinationRef.current + 720) % 360;

                // smooth & set
                setCompassHeading(smoothHeading(heading));

                // Earth's magnetic field is ~25–65 µT; readings far outside that band signal
                // nearby interference (metal/magnets), so flag the heading as less accurate
                const magnitude = Math.sqrt(mx * mx + my * my + mz * mz);
                if (magnitude < 20 || magnitude > 100) setMagnetometerAccuracy('low');
                else if (magnitude < 30 || magnitude > 70) setMagnetometerAccuracy('medium');
                else setMagnetometerAccuracy('high');
            });
        };

        subscribe();

        return () => sub?.remove();
    }, [isFocused]);

    // ------------------------------------------------------------
    // Check if aligned with Qibla (within 5 degrees)
    // ------------------------------------------------------------
    useEffect(() => {
        if (!isFocused) return;

        // Calculate difference between where we're facing (up = 0°) and Qibla direction
        let diff = Math.abs(qiblaDirection - compassHeading);
        // Normalize to 0-180 range
        if (diff > 180) diff = 360 - diff;

        const aligned = diff < 5; // Within 5 degrees

        // Intentional: update alignment state in response to heading changes.
        /* eslint-disable react-hooks/set-state-in-effect */
        if (aligned && !isAligned) {
            Vibration.vibrate(100); // Haptic feedback
            setIsAligned(true);
        } else if (!aligned && isAligned) {
            setIsAligned(false);
        }
        /* eslint-enable react-hooks/set-state-in-effect */
    }, [compassHeading, qiblaDirection, isAligned, isFocused]);

    // ------------------------------------------------------------
    // Show calibration hint after 3 seconds of low accuracy
    // ------------------------------------------------------------
    useEffect(() => {
        if (magnetometerAccuracy === 'low' && isFocused) {
            const timer = setTimeout(() => setShowCalibration(true), 3000);
            return () => clearTimeout(timer);
        }
    }, [magnetometerAccuracy, isFocused]);

    // Loading state
    if (loading) {
        return (
            <View style={[styles.container, { backgroundColor: bgColor }]}>
                <Ionicons name="compass" size={80} color={color} />
                <Text style={[styles.msgText, { color: textColor, marginTop: 16 }]}>
                    {tr.labels.loadingSettings}
                </Text>
            </View>
        );
    }

    // No compass sensor
    if (!hasCompass) {
        return (
            <View style={[styles.container, { backgroundColor: bgColor }]}>
                <Ionicons name="compass-outline" size={80} color="#ff6b6b" />
                <Text style={[styles.errorSubText, { color: textColor, marginTop: 8 }]}>
                    {tr.labels.compassUnavailable}
                </Text>
            </View>
        );
    }

    // No location set
    if (!latitude || !longitude) {
        return (
            <View style={[styles.container, { backgroundColor: bgColor }]}>
                <Ionicons name="location-outline" size={80} color="#ff6b6b" />
                <Text style={[styles.errorSubText, { color: textColor, marginTop: 8 }]}>
                    {tr.labels.locationOff}
                </Text>
                <TouchableOpacity
                    style={[styles.errorButton, { backgroundColor: color }]}
                    onPress={() => router.navigate("/(tabs)/settings")}>
                    <Text style={styles.errorButtonText}>{tr.labels.goToSettings}</Text>
                </TouchableOpacity>
            </View>
        );
    }

    // Direction & Location Display: above the compass, or beside it in landscape
    const headingDisplay = (
        <>
            <Text style={[styles.degreeText, isLandscape && styles.degreeTextLandscape, { color: isAligned ? color : textColor }]}>
                {Math.round(compassHeading) % 360}°
            </Text>
            <Text style={[styles.locationText, { color: textColor }]}>
                {timeZone || ""}
            </Text>
        </>
    );

    // Warning Banners: floating above the compass, or at the top of the texts in landscape
    const warnings = (
        <View style={isLandscape ? styles.warningsLandscape : styles.warnings}>
            {!isFlat && (
                <View style={[styles.warning, { backgroundColor: '#ff9800' }]}>
                    <Ionicons name="phone-portrait-outline" size={20} color="#fff" />
                    <Text style={styles.warningText}>{tr.labels.compassWarning1}</Text>
                </View>
            )}

            {magnetometerAccuracy === 'low' && showCalibration && (
                <View style={[styles.warning, { backgroundColor: '#f44336' }]}>
                    <Ionicons name="refresh" size={20} color="#fff" />
                    <Text style={styles.warningText}>{tr.labels.compassWarning2}</Text>
                    <TouchableOpacity
                        onPress={() => setShowCalibration(false)}
                        accessibilityRole="button"
                        accessibilityLabel={tr.labels.a11yClose}
                    >
                        <Ionicons name="close" size={20} color="#fff" style={{ marginLeft: 8 }} />
                    </TouchableOpacity>
                </View>
            )}

            {magnetometerAccuracy === 'medium' && (
                <View style={[styles.warning, { backgroundColor: '#ff9800' }]}>
                    <Ionicons name="magnet-outline" size={20} color="#fff" />
                    <Text style={styles.warningText}>{tr.labels.compassWarning3}</Text>
                </View>
            )}
        </View>
    );

    return (
        <View style={[styles.container, isLandscape && styles.containerLandscape, { backgroundColor: bgColor }]}>

            {!isLandscape && warnings}

            {!isLandscape && headingDisplay}

            {/* Compass */}
            <View style={[styles.compassContainer, isLandscape && styles.compassContainerLandscape]}>
                {/* Rotating background circle */}
                <Animated.View style={[styles.compassCircle, {
                    borderColor: isAligned ? color : '#555',
                    transform: [{ rotate: `${-compassHeading}deg` }]
                }]}>
                    {/* Aligned indicator ring */}
                    {isAligned && <View style={[styles.alignedRing, { borderColor: color }]} />}

                    {/* Inner circle */}
                    <View style={styles.innerCircle} />

                    {/* Cardinal directions */}
                    <View style={styles.cardinals}>
                        <Text style={[styles.cardinal, styles.cardinalN, { color }, { transform: [{ rotate: `${compassHeading}deg` }] }]}>N</Text>
                        <Text style={[styles.cardinal, styles.cardinalE, { color: textColor }, { transform: [{ rotate: `${compassHeading}deg` }] }]}>E</Text>
                        <Text style={[styles.cardinal, styles.cardinalS, { color: textColor }, { transform: [{ rotate: `${compassHeading}deg` }] }]}>S</Text>
                        <Text style={[styles.cardinal, styles.cardinalW, { color: textColor }, { transform: [{ rotate: `${compassHeading}deg` }] }]}>W</Text>
                    </View>

                    {/* Needle INSIDE the rotating ring */}
                    <View style={[styles.needleContainer, { transform: [{ rotate: `${qiblaDirection}deg` }] }]}>
                        <View style={[styles.needleShaft, { backgroundColor: color }]} />
                        <View style={[styles.needleArrow, { borderBottomColor: color }]} />
                        <View style={[styles.needleBackLine, { backgroundColor: color }]} />
                    </View>
                </Animated.View>

                {/* Fixed center dot */}
                <View style={[styles.needleDot, { backgroundColor: "#333" }]} />
            </View>

            <View style={styles.infoColumn}>
                {isLandscape && warnings}
                {isLandscape && headingDisplay}

                {/* Info Row */}
                <View style={styles.infoRow}>
                    <View style={styles.infoItem}>
                        <Ionicons name="navigate" size={20} color={color} />
                        <Text style={[styles.infoText, { color: textColor }]}>
                            {Math.round(qiblaDirection) % 360}°
                        </Text>
                    </View>
                    <View style={styles.infoItem}>
                        <Ionicons name="map-outline" size={20} color={color} />
                        <Text style={[styles.infoText, { color: textColor }]}>
                            {distanceToKaaba.toLocaleString()} km
                        </Text>
                    </View>
                </View>

                {/* Accuracy Indicator */}
                <View style={styles.accuracyRow}>
                    <View style={[styles.accuracyDot, {
                        backgroundColor: magnetometerAccuracy === 'high' ? '#4CAF50' :
                            magnetometerAccuracy === 'medium' ? '#ff9800' : '#f44336'
                    }]} />
                    <Text style={[styles.accuracyText, { color: textColor }]}>
                        {tr.labels.accuracy}: {magnetometerAccuracy}
                    </Text>
                </View>

                {/* Instruction for alignment */}
                <View style={styles.alignBadgeContainer}>
                    {isAligned ? (
                        <View style={[styles.alignBadge, { backgroundColor: color + '22', borderColor: color }]}>
                            <Ionicons name="checkmark-circle" size={18} color={color} />
                            <Text style={[styles.alignBadgeText, { color }]}>
                                {tr.labels.compasAligned}
                            </Text>
                        </View>
                    ) : (
                        <View style={[styles.alignBadge, { borderColor }]}>
                            <Ionicons name="arrow-forward" size={18} color="#f44336" />
                            <Text style={[styles.instructionText, { color: textColor }]}>
                                {tr.labels.compasNotAligned}
                            </Text>
                        </View>
                    )}
                </View>
            </View>

        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingTop: 12,
        paddingHorizontal: 24,
    },
    containerLandscape: {
        flexDirection: 'row',
        gap: 48,
    },
    infoColumn: {
        alignItems: 'center',
    },

    // Info top
    degreeText: {
        fontSize: 36,
        fontWeight: 'bold',
        marginTop: 48,
        marginBottom: 4,
    },
    degreeTextLandscape: {
        marginTop: 0,
    },
    locationText: {
        fontSize: 15,
        fontWeight: '500',
        marginBottom: 30,
        opacity: 0.6,
    },

    // Compass
    compassContainer: {
        width: 280,
        height: 280,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 30,
        position: 'relative',
    },
    compassContainerLandscape: {
        marginBottom: 0,
    },
    compassCircle: {
        width: 280,
        height: 280,
        borderRadius: 140,
        borderWidth: 3,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(0,0,0,0.05)',
        position: 'absolute',
    },
    innerCircle: {
        position: 'absolute',
        width: 200,
        height: 200,
        borderRadius: 100,
        borderWidth: 2,
        borderColor: '#666', // light gray
        opacity: 0.6,
    },
    alignedRing: {
        position: 'absolute',
        width: 290,
        height: 290,
        borderRadius: 145,
        borderWidth: 6,
        borderStyle: 'dashed',
        top: -8,
        left: -8,
    },
    cardinals: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        alignItems: 'center',
        justifyContent: 'center',
    },
    cardinal: {
        position: 'absolute',
        fontWeight: 'bold',
        textAlign: 'center',
    },
    cardinalS: { bottom: 5, fontSize: 20 },
    cardinalN: { top: 6, fontSize: 20 },
    cardinalW: { left: 10, top: '50%', marginTop: -13, fontSize: 20 },
    cardinalE: { right: 14, top: '50%', marginTop: -13, fontSize: 20 },

    // Needle
    needleContainer: {
        position: 'absolute',
        alignItems: 'center',
        height: 280,
        width: 280,
    },
    needleDot: {
        position: 'absolute',
        width: 16,
        height: 16,
        borderRadius: 8,
    },
    needleShaft: {
        width: 4,
        height: 95,
        borderRadius: 2,
        position: 'absolute',
        top: 77,
    },
    needleArrow: {
        width: 0,
        height: 0,
        borderLeftWidth: 12,
        borderRightWidth: 12,
        borderBottomWidth: 24,
        borderLeftColor: 'transparent',
        borderRightColor: 'transparent',
        position: 'absolute',
        top: 55,
    },
    needleBackLine: {
        width: 4,
        height: 25,
        borderRadius: 2,
        position: 'absolute',
        bottom: 55,
        opacity: 0.5,
    },

    // Info row
    infoRow: {
        flexDirection: 'row',
        gap: 24,
        marginBottom: 12,
    },
    infoItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    infoText: {
        fontSize: 16,
        fontWeight: '600',
        includeFontPadding: false,
    },
    accuracyRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        marginBottom: 12,
    },
    accuracyDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
    },
    accuracyText: {
        fontSize: 12,
        opacity: 0.7,
    },
    instructionText: {
        fontSize: 14,
        textAlign: 'center',
        opacity: 0.7,
        maxWidth: 280,
    },
    alignBadgeContainer: {
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 10,
    },
    alignBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingVertical: 6,
        paddingHorizontal: 10,
        borderRadius: 20,
        borderWidth: LINE_1PX,
    },
    alignBadgeText: {
        fontSize: 14,
        fontWeight: '600',
    },

    // Error / Text
    warnings: {
        position: 'absolute',
        top: 10,
        left: 20,
        right: 20,
        zIndex: 1,
    },
    warningsLandscape: {
        alignSelf: 'stretch',
    },
    warning: {
        marginBottom: 8,
        padding: 12,
        borderRadius: 8,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    warningText: {
        fontSize: 14,
        fontWeight: '600',
        color: '#fff',
        flex: 1,
    },
    msgText: {
        fontSize: 16,
        fontWeight: '500',
        textAlign: 'center',
    },
    errorButton: {
        marginTop: 16,
        padding: 12,
        paddingHorizontal: 24,
        borderRadius: 8,
    },
    errorButtonText: {
        fontSize: 16,
        fontWeight: 'bold',
        color: '#fff',
    },
    errorSubText: {
        fontSize: 14,
        opacity: 0.7,
        textAlign: 'center',
        paddingHorizontal: 20,
    },
});
