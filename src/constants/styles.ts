import { Insets, PixelRatio, StyleSheet } from 'react-native';

// 1px line in whole physical pixels, so every line rounds the same on every row and phone
export const LINE_1PX = PixelRatio.roundToNearestPixel(1);

// Extra touch area for small icon buttons.
export const HIT_SLOP_8: Insets = { top: 8, bottom: 8, left: 8, right: 8 };
export const HIT_SLOP_6_4: Insets = { top: 6, bottom: 6, left: 4, right: 4 };

// Static, theme-independent styles shared across the app. Colours are set inline.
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

  // Header card: gradient, title + subtitle left, icon circle right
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
  // Divider under the header row, when more content follows in the same card
  headerDivider: {
    height: LINE_1PX,
    marginTop: 14,
    marginBottom: 10,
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

  // Banner: centred icon + title + message (modals, cards)
  bannerContainer: {
    alignItems: 'center',
    paddingVertical: 8,
    gap: 6,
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

  // Quote block: icon divider, italic quote, source
  quoteBlock: {
    alignSelf: 'stretch',
    marginTop: 10,
  },
  // Line, icon, line in one row
  iconDivider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 3,
  },
  iconDividerLine: {
    flex: 1,
    height: LINE_1PX,
    opacity: 0.3,
  },
  quoteText: {
    fontSize: 13,
    lineHeight: 18,
    fontStyle: 'italic',
    textAlign: 'center',
    opacity: 0.65,
  },
  quoteSource: {
    marginTop: 4,
    fontSize: 12,
    fontStyle: 'italic',
    textAlign: 'center',
  },

  // Number circle (numbered steps)
  numberCircle: {
    alignSelf: 'flex-start',
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },

  // Count badge: pill with a count circle, uppercase label and an icon circle
  countBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 20,
    padding: 5,
    marginTop: 6,
  },
  countBadgeCircle: {
    minWidth: 28,
    height: 28,
    borderRadius: 14,
    paddingHorizontal: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // top: Android draws the glyphs slightly high (measured)
  countBadgeNumber: {
    fontSize: 14,
    fontWeight: '800',
    includeFontPadding: false,
    top: 0.5,
  },
  countBadgeLabel: {
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    includeFontPadding: false,
    top: 0.75,
  },
  countBadgeIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: LINE_1PX,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Stat tiles: equal tiles in a row, big number over an uppercase label
  statTiles: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
  },
  statTile: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
    borderWidth: LINE_1PX,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 4,
  },
  statTileValue: {
    fontSize: 22,
    lineHeight: 22,
    fontWeight: '800',
    includeFontPadding: false,
  },
  statTileLabel: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },

  // Quote card: tinted card, quote icon above centred text and source
  quoteCard: {
    alignSelf: 'stretch',
    alignItems: 'center',
    gap: 6,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginTop: 10,
  },
  quoteCardText: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  quoteCardSource: {
    fontSize: 12,
    fontStyle: 'italic',
    textAlign: 'center',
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

  // AppCard shadow
  cardShadow: {
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
});
