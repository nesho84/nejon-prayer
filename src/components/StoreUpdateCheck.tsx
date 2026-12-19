import StatusBadge from "@/components/StatusBadge";
import { showStoreUpdateModal } from "@/components/StoreUpdateModal";
import { LINE_1PX } from "@/constants/styles";
import { StoreUpdatePreview, useDebugStore } from "@/debug/debugStore";
import { checkForStoreUpdate } from "@/services/storeUpdateService";
import { useLanguageStore } from "@/store/languageStore";
import { useThemeStore } from "@/store/themeStore";
import { Translations } from "@/types/language.types";
import { MaterialDesignIcons } from "@react-native-vector-icons/material-design-icons/static";
import Constants from "expo-constants";
import { useState } from "react";
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from "react-native";

type CheckStatus = "idle" | "checking" | "upToDate" | "error";

// ------------------------------------------------------------
// Text to show for the current status
// ------------------------------------------------------------
function getStatusMessage(shown: StoreUpdatePreview | CheckStatus, tr: Translations) {
  if (shown === "upToDate") {
    return tr.labels.upToDateMessage;
  }
  if (shown === "error") {
    return tr.labels.updateCheckError;
  }
  return tr.labels.checkUpdateInfo;
}

// Main component
export default function StoreUpdateCheck() {
  // Stores
  const theme = useThemeStore((state) => state.theme);
  const tr = useLanguageStore((state) => state.tr);
  const preview = useDebugStore((state) => state.storeUpdatePreview);
  const debugModeEnabled = useDebugStore((state) => state.debugModeEnabled);

  // Local state
  const [status, setStatus] = useState<CheckStatus>("idle");
  const [errorDetail, setErrorDetail] = useState<string | null>(null);

  // ------------------------------------------------------------
  // Run the store check
  // ------------------------------------------------------------
  const runCheck = async () => {
    if (status === "checking") return;

    setStatus("checking");
    setErrorDetail(null);
    try {
      const result = await checkForStoreUpdate();
      if (result === "available") {
        showStoreUpdateModal(true);
        setStatus("idle");
      } else if (result === "offline") {
        setErrorDetail("No internet connection");
        setStatus("error");
      } else {
        setStatus("upToDate");
      }
    } catch (err) {
      // Most common cause is ERROR_APP_NOT_OWNED, which is expected on sideloaded/dev builds
      // (the Play In-App Update API only works for apps installed via Play) — not a crash.
      console.warn("⚠️ [StoreUpdateCheck] checkForUpdate failed:", err);
      setErrorDetail(err instanceof Error ? err.message : String(err));
      setStatus("error");
    }
  };

  // ------------------------------------------------------------
  // A debug preview (only while debug mode is on) overrides the real status when set
  // ------------------------------------------------------------
  const shown: StoreUpdatePreview | CheckStatus = debugModeEnabled && preview !== "idle" ? preview : status;
  const statusMessage = getStatusMessage(shown, tr);

  return (
    <>
      {/* Check for Update Button */}
      <TouchableOpacity
        style={[styles.wideButton, { backgroundColor: theme.primary + "20" }]}
        onPress={runCheck}
        disabled={status === "checking"}
        activeOpacity={0.6}
      >
        {status === "checking" ? (
          <ActivityIndicator size="small" color={theme.textSecondary} />
        ) : (
          <>
            <MaterialDesignIcons name="update" size={18} color={theme.gray} />
            <Text style={[styles.wideButtonText, { color: theme.gray }]}>
              {tr.labels.checkUpdateButton}
            </Text>
          </>
        )}
      </TouchableOpacity>

      {/* Version */}
      <Text style={[styles.versionText, { color: theme.placeholder, opacity: 0.8 }]}>
        Version {Constants?.expoConfig?.version}
      </Text>

      {/* Idle/checking hint */}
      {(shown === "idle" || shown === "checking") && (
        <Text style={[styles.infoText, { textAlign: "center", color: theme.placeholder }]}>
          {statusMessage}
        </Text>
      )}

      {/* Check result badge */}
      {(shown === "upToDate" || shown === "error") && (
        <StatusBadge ok={shown === "upToDate"} text={statusMessage} style={styles.statusBadge} />
      )}

      {/* Dev-only: raw error text, so a failed check is debuggable without digging through logs */}
      {__DEV__ && shown === "error" && errorDetail && (
        <>
          <View style={[styles.divider, { marginTop: 12, backgroundColor: theme.divider2 }]} />
          <Text style={[styles.devErrorText, { color: theme.placeholder }]}>
            {errorDetail}
          </Text>
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  divider: {
    width: "100%",
    height: LINE_1PX,
    marginVertical: 8,
  },
  wideButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: 10,
    marginTop: 5,
    borderRadius: 8,
    gap: 6,
  },
  wideButtonText: {
    fontSize: 16,
    fontWeight: "600",
    includeFontPadding: false,
  },
  versionText: {
    fontSize: 12,
    textAlign: "center",
    marginVertical: 6,
  },
  infoText: {
    fontSize: 13,
    marginTop: 4,
    marginBottom: 1,
  },
  statusBadge: {
    marginTop: 6,
  },
  devErrorText: {
    fontSize: 12,
    textAlign: "center",
  },
});
