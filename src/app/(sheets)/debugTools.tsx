import ModalSheet from "@/components/ModalSheet";
import { globalStyles, HIT_SLOP_8, LINE_1PX } from "@/constants/styles";
import DebugPanel from "@/debug/DebugPanel";
import { useDebugStore } from "@/debug/debugStore";
import { useThemeStore } from "@/store/themeStore";
import { MaterialDesignIcons } from "@react-native-vector-icons/material-design-icons/static";
import { ComponentRef, useRef } from "react";
import { NativeScrollEvent, NativeSyntheticEvent, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { ScrollView } from "react-native-gesture-handler";

// Last scroll position: the bottom sheet reopens where it was left (until the app restarts)
let lastScrollY = 0;

export default function DebugToolsScreen() {
  // Stores
  const theme = useThemeStore((state) => state.theme);
  const anyOpen = useDebugStore((state) => state.openSections.length > 0);
  const toggleAllSections = useDebugStore((state) => state.toggleAllSections);

  // Refs
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const restored = useRef(false);

  // ------------------------------------------------------------
  // Restore the last scroll position once the list has its full height
  // ------------------------------------------------------------
  const restoreScroll = () => {
    if (restored.current) {
      return;
    }
    restored.current = true;
    scrollRef.current?.scrollTo({ y: lastScrollY, animated: false });
  };

  // ------------------------------------------------------------
  // Remember the scroll position
  // ------------------------------------------------------------
  const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    lastScrollY = e.nativeEvent.contentOffset.y;
  };

  // Main Content
  return (
    <ModalSheet size="xxl" scrolling={false} colors={{ sheetBackgroundColor: theme.bg2, handleColor: theme.handle }}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={{ flexGrow: 1 }}
        bounces={false}
        nestedScrollEnabled={true}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={100}
        onScroll={handleScroll}
        onContentSizeChange={restoreScroll}
      >
        <View style={globalStyles.bottomSheetContainer}>
          {/* Header */}
          <View style={styles.headerContainer}>
            <MaterialDesignIcons name="wrench" size={21} color={theme.danger} />
            <Text style={[styles.headerTitle, { color: theme.danger }]}>Debug tools</Text>
            <TouchableOpacity
              style={[styles.headerButton, { borderColor: theme.danger + "50" }]}
              activeOpacity={0.6}
              hitSlop={HIT_SLOP_8}
              onPress={toggleAllSections}
              accessibilityRole="button"
              accessibilityLabel={anyOpen ? "Close all sections" : "Open all sections"}
            >
              <MaterialDesignIcons
                name={anyOpen ? "unfold-less-horizontal" : "unfold-more-horizontal"}
                size={17}
                color={theme.danger}
              />
            </TouchableOpacity>
          </View>
          <View style={[styles.divider, { backgroundColor: theme.text + "15" }]} />

          <DebugPanel />
        </View>
      </ScrollView>
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  // Sheet header
  headerContainer: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    gap: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "700",
    includeFontPadding: false,
  },
  // marginRight centres it above the section arrows
  headerButton: {
    width: 24,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderRadius: 12,
    marginLeft: "auto",
    marginRight: -1,
  },
  divider: {
    height: LINE_1PX,
  },
});
