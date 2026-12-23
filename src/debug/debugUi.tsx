import { HIT_SLOP_8 } from "@/constants/styles";
import { DebugSectionTitle, useDebugStore } from "@/debug/debugStore";
import { useModalStore } from "@/store/modalStore";
import { useThemeStore } from "@/store/themeStore";
import { MaterialDesignIcons } from "@react-native-vector-icons/material-design-icons/static";
import * as Clipboard from "expo-clipboard";
import { ReactNode, useState } from "react";
import { Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";

interface ToggleProps {
  label: string;
  value: boolean;
  hint?: string;
  onPress: () => void;
}

interface ButtonProps {
  label: string;
  color?: string;
  right?: ReactNode;
  hint?: string;
  json?: boolean;
  onPress: () => void;
}

interface InfoButtonProps {
  active: boolean;
  onPress: () => void;
}

interface HintProps {
  text: string;
}

interface BadgeProps {
  label: string;
  color: string;
  bg: string;
}

interface JsonViewerProps {
  json: string;
}

interface SectionProps {
  title: DebugSectionTitle;
  color: string;
  active?: boolean;
  children: ReactNode;
}

// ------------------------------------------------------------
// Small rounded status badge (ON/OFF state, delay seconds, …)
// ------------------------------------------------------------
export function Badge({ label, color, bg }: BadgeProps) {
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[styles.badgeText, { color }]}>{label}</Text>
    </View>
  );
}

// ------------------------------------------------------------
// ⓘ button that toggles a hint
// ------------------------------------------------------------
function InfoButton({ active, onPress }: InfoButtonProps) {
  const theme = useThemeStore((state) => state.theme);
  return (
    <TouchableOpacity
      style={[styles.infoButton, active && { backgroundColor: theme.pressed }]}
      activeOpacity={0.6}
      hitSlop={HIT_SLOP_8}
      onPress={onPress}
    >
      <MaterialDesignIcons name="information-outline" size={18} color={theme.textMuted} />
    </TouchableOpacity>
  );
}

// ------------------------------------------------------------
// Explanation shown under a row or auto-modal title
// ------------------------------------------------------------
function Hint({ text }: HintProps) {
  const theme = useThemeStore((state) => state.theme);
  return <Text style={[styles.hint, { color: theme.danger, backgroundColor: theme.overlayLight }]}>{text}</Text>;
}

// ------------------------------------------------------------
// Small debug button, several per row — label, optional ⓘ hint and
// value/indicator (e.g. "10s"). The hint opens below it, full width.
// `json` makes it smaller and grey, for the JSON viewers
// ------------------------------------------------------------
export function DebugButton({ label, color, right, hint, json, onPress }: ButtonProps) {
  const theme = useThemeStore((state) => state.theme);
  const [showHint, setShowHint] = useState(false);
  return (
    <>
      <TouchableOpacity
        style={[styles.button, json && styles.buttonJson, { backgroundColor: theme.overlayLight }]}
        activeOpacity={0.6}
        onPress={onPress}
      >
        <Text style={[styles.buttonText, json && styles.buttonTextJson, { color: color ?? theme.textSecondary + "CC" }, json && { color: theme.gray }]}>{label}</Text>
        {hint && <InfoButton active={showHint} onPress={() => setShowHint((v) => !v)} />}
        {right}
      </TouchableOpacity>
      {hint && showHint && <Hint text={hint} />}
    </>
  );
}

// ------------------------------------------------------------
// Debug button with an ON / OFF state badge
// ------------------------------------------------------------
export function DebugToggle({ label, value, hint, onPress }: ToggleProps) {
  const theme = useThemeStore((state) => state.theme);
  return (
    <DebugButton
      label={label}
      hint={hint}
      onPress={onPress}
      right={
        <Badge
          label={value ? "ON" : "OFF"}
          color={value ? theme.islamicGreen : theme.placeholder}
          bg={value ? theme.islamicGreen + "20" : theme.overlay}
        />
      }
    />
  );
}

// ------------------------------------------------------------
// Feature section — one card: tap its heading to open or close it.
// `active` shows ON beside the title: a switch inside is on
// ------------------------------------------------------------
export function DebugSection({ title, color, active, children }: SectionProps) {
  const theme = useThemeStore((state) => state.theme);
  const open = useDebugStore((state) => state.openSections.includes(title));
  const toggleSection = useDebugStore((state) => state.toggleSection);
  return (
    <View style={[styles.section, { backgroundColor: theme.card }]}>
      <TouchableOpacity style={styles.sectionHeader} activeOpacity={0.6} onPress={() => toggleSection(title)}>
        <Text style={[styles.sectionTitle, { color }]}>{title}</Text>
        {active && <Badge label="ON" color={theme.islamicGreen} bg={theme.islamicGreen + "20"} />}
        <MaterialDesignIcons
          name={open ? "chevron-up" : "chevron-down"}
          size={22}
          color={theme.textMuted}
          style={styles.sectionArrow}
        />
      </TouchableOpacity>
      {open && <View style={styles.sectionBody}>{children}</View>}
    </View>
  );
}

// ------------------------------------------------------------
// JSON viewer for debugging: scrollable, selectable, copy-to-clipboard
// ------------------------------------------------------------
function JsonViewer({ json }: JsonViewerProps) {
  const theme = useThemeStore((s) => s.theme);

  return (
    <View style={{ flex: 1 }}>
      <ScrollView style={{ flex: 1, backgroundColor: theme.bg2 }} contentContainerStyle={{ padding: 6 }}>
        <Text
          selectable
          style={{
            fontFamily: Platform.OS === "ios" ? "Courier New" : "monospace",
            fontSize: 11,
            color: theme.textMuted,
            lineHeight: 17,
          }}
        >
          {json}
        </Text>
      </ScrollView>
      <TouchableOpacity
        style={[styles.copyBtn, { backgroundColor: theme.green + "20" }]}
        activeOpacity={0.7}
        onPress={() => Clipboard.setStringAsync(json)}
      >
        <Text style={[styles.copyBtnText, { color: theme.green }]}>
          Copy JSON
        </Text>
      </TouchableOpacity>
    </View>
  );
}

// ------------------------------------------------------------
// Open a fullscreen JSON viewer modal via ModalProvider
// ------------------------------------------------------------
export const showJsonViewerModal = (title: string, data: object) =>
  useModalStore.getState().show({
    type: "fullscreen",
    showCloseIcon: true,
    title,
    component: <JsonViewer json={JSON.stringify(data, null, 2)} />,
  });

const styles = StyleSheet.create({
  // Feature section
  section: {
    borderRadius: 10,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    height: 38,
    paddingHorizontal: 12,
    gap: 10,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.7,
    textTransform: "uppercase",
    includeFontPadding: false,
    top: 0.4,
  },
  sectionArrow: {
    marginLeft: "auto",
  },
  sectionBody: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingHorizontal: 6,
    paddingBottom: 6,
    gap: 6,
  },

  infoButton: {
    borderRadius: 9,
  },
  hint: {
    width: "100%",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 12,
    lineHeight: 17,
  },

  // Small button: label + indicators
  button: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 34,
    maxWidth: "100%",
    borderRadius: 8,
    paddingHorizontal: 10,
    gap: 10,
  },
  buttonJson: {
    minHeight: 28,
  },
  // `top` is optical centring
  buttonText: {
    flexShrink: 1,
    fontSize: 13,
    fontWeight: "500",
    includeFontPadding: false,
    top: 0.4,
  },
  buttonTextJson: {
    fontSize: 11.5,
  },

  // Rounded status badge (ON/OFF, delay seconds)
  badge: {
    height: 18,
    justifyContent: "center",
    paddingHorizontal: 7,
    borderRadius: 9,
  },
  badgeText: {
    fontSize: 10.5,
    fontWeight: "700",
    includeFontPadding: false,
    top: 0.4,
  },

  // Copy-to-clipboard button for JSON viewer
  copyBtn: {
    paddingVertical: 10,
    alignItems: "center",
    marginTop: 8,
  },
  copyBtnText: {
    fontSize: 13,
    fontWeight: "600",
  },
});
