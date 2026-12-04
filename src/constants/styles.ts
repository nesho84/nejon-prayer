import { Insets, PixelRatio, StyleSheet } from 'react-native';

// 1px line in whole physical pixels, so every line rounds the same on every row and phone
export const LINE_1PX = PixelRatio.roundToNearestPixel(1);

// Extra touch area for small icon buttons.
export const HIT_SLOP_8: Insets = { top: 8, bottom: 8, left: 8, right: 8 };
export const HIT_SLOP_6_4: Insets = { top: 6, bottom: 6, left: 4, right: 4 };

// Static, theme-independent styles shared across the app.
export const globalStyles = StyleSheet.create({
  // Layout
  container: {
    flex: 1,
  },

  // Scroll containers
  scrollContainer: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 8,
    gap: 10,
  },

  // Progress bar
  progressWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: LINE_1PX,
  },
  progressTrack: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: 6,
    borderRadius: 3,
    opacity: 0.5,
  },

  // Header (Extras screens): gradient + colours set inline per screen
  headerCard: {
    paddingVertical: 48,
    paddingHorizontal: 20,
    borderLeftWidth: 2,
    borderRightWidth: 2,
    marginHorizontal: 8,
    marginBottom: 10,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  headerText: {
    flex: 1,
    gap: 4.5,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '700',
  },
  headerSubtitle: {
    fontSize: 14,
    fontWeight: '400',
  },
  headerIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  // Header with a divider + one line below the row (Ramazani, Holidays)
  headerCardStacked: {
    paddingTop: 20,
    paddingBottom: 14,
  },
  headerDivider: {
    height: LINE_1PX,
    marginTop: 14,
    marginBottom: 10,
  },

  // Badge
  numberCircle: {
    alignSelf: 'flex-start',
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },

  // Modals
  modalContainer: {
    flexGrow: 1,
    paddingTop: 12,
    paddingBottom: 14,
    paddingHorizontal: 8,
    gap: 10,
  },
  modalFooter: {
    flexDirection: 'row',
    borderTopWidth: LINE_1PX,
    padding: 6,
    gap: 6,
  },
  modalButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 8,
    height: 42,
    paddingHorizontal: 10,
    gap: 6,
  },
  modalButtonText: {
    fontSize: 16,
    fontWeight: '600',
    includeFontPadding: false,
  },

  // Banner
  bannerContainer: {
    alignItems: 'center',
    paddingVertical: 8,
    gap: 6,
  },
  bannerEmoji: {
    fontSize: 44,
    lineHeight: 56,
  },
  bannerTitle: {
    fontSize: 19,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 10,
    marginBottom: 4,
  },
  bannerMessage: {
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 8,
  },

  // Action buttons
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9.5,
    paddingHorizontal: 12,
    borderRadius: 10,
    gap: 6,
  },
  actionText: {
    fontSize: 14,
    fontWeight: '500',
    includeFontPadding: false,
  },

  // Icon-only buttons (pair with HIT_SLOP_8 and a theme.pressed tint)
  iconButton: {
    padding: 8,
    borderRadius: 999,
  },

  // Dividers
  fullDivider: {
    height: 1.5,
    width: '100%',
  },

  // AppCard shadow
  cardShadow: {
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
});
