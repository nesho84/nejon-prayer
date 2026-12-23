export const LIGHT_COLORS = {
    // Backgrounds
    bg: "#fafafa",
    bg2: "#f8faf8",
    bg3: "#f3f4f6",
    bg4: "#e5e7eb",
    bgGold: "#d1a12715",

    // Typography
    text: "#111827",
    text2: "#374151",
    textSecondary: "#4b5563",
    textMuted: "#6b7280",

    // Brand
    primary: "#2563eb",
    secondary: "#0ea5e9",
    accent: "#d97706",
    accent2: "#e0ac2abd",
    accentLight: '#f59e0b26',
    highlight: "#22c55e",

    // Status
    danger: "#dc2626",
    success: "#16a34a",
    warning: "#facc15",
    info: "#0284c7",
    pink: "#db2777",
    yellow: "#8f8500",
    fuchsia: "#a80bbf",
    rose: "#f45fb5",
    purple: "#4a12c4",
    bronze: "#6b3410",
    turquoise: "#00a3a8",
    emerald: "#04734a",
    violet: "#7c3aed",
    brown: "#92400e",
    gray: "#808080",
    green: "#50C878",
    teal: "#0d9488",
    indigo: "#4f46e5",
    orange: "#ea580c",
    sand: "#8a6d2c",
    dangerSoft: "#8f3f3f",
    sage: "#3f7a5c",
    amber: "#ff9800",
    amber2: "#d2721e",
    red: "#f44336",
    coral: "#ff6b6b",
    leafGreen: "#4caf50",

    // Surfaces & Borders
    card: "#f3f3f3",
    card2: "#e9ecef",
    card3: "#dee2e6",
    borderCard: "#dde0e6ff",
    borderCard2: "#ced4da",
    borderCard3: "#adb5bd",
    borderGold: "#d1a12750",
    borderButton: "#b4bac4",
    border: "#dce0e6",
    divider: "#d1d5db",
    divider2: "#d3d7de",
    divider3: "#c8cbd3",
    compassRing: "#555555",
    compassRing2: "#666666",
    handle: "#c6c6c6",
    statusbar: "#e6e6e6",
    placeholder: "#9ca3af",

    // Interactive
    iconActive: "#1a2130",
    iconInactive: "#a5aebc",
    link: "#2060e3",
    linkHover: "#1d4ed8",
    actionLink: "#0ea5e9",

    // Tabs
    tab: "#f9fafb",
    tabActive: "#3e4a5c",
    tabInactive: "#929aa6",
    tabDivider: "#ebecf0",
    tabActiveIndicator: "#1e5de0",

    // Overlays
    shadow: "#00000020",
    overlay: "#00000030",
    overlayLight: "#00000012",
    insetBg: "rgba(0,0,0,0.05)",
    surfaceBg: "#d9dbde",
    pressed: "#0000001f",

    // Utility
    white: "#ffffff",
    black: "#000000",
    gold: "#d1a127",
    islamicGreen: "#009000",
    islamicGreen2: "#009000",
    transparent: "transparent",
};

export const DARK_COLORS = {
    // Backgrounds
    bg: "#121212",
    bg2: "#1d1d1d",
    bg3: "#2a2a2a",
    bg4: "#374151",
    bgGold: "#1d1d1d",

    // Typography
    text: "#f3f4f6",
    text2: "#d1d5db",
    textSecondary: "#9ca3af",
    textMuted: "#6b7280",

    // Brand
    primary: "#3b82f6",
    secondary: "#38bdf8",
    accent: "#fbbe24e1",
    accent2: "#e0ac2abd",
    accentLight: '#f59e0b26',
    highlight: "#22c55e",

    // Status
    danger: "#f87171",
    success: "#4ade80",
    warning: "#fde047",
    info: "#60a5fa",
    pink: "#f472b6",
    yellow: "#ffe600",
    fuchsia: "#d936e8",
    rose: "#ff8ac8",
    purple: "#7a4dff",
    bronze: "#b0682f",
    turquoise: "#17b8b3",
    emerald: "#4df0b0",
    violet: "#a78bfa",
    brown: "#d97706",
    gray: "#808080",
    green: "#009000",
    teal: "#2dd4bf",
    indigo: "#818cf8",
    orange: "#fb923c",
    sand: "#bca874",
    dangerSoft: "#d09c9c",
    sage: "#a2c4b3",
    amber: "#ff9800",
    amber2: "#ff9800",
    red: "#f44336",
    coral: "#ff6b6b",
    leafGreen: "#4caf50",

    // Surfaces & Borders
    card: "#1f2937",
    card2: "#2d3748",
    card3: "#3e4a5b",
    borderCard: "#2d3649",
    borderCard2: "#4a5568",
    borderCard3: "#4d5b6e",
    borderGold: "#d1a12750",
    borderButton: "#2b3547",
    border: "#3d4a5e",
    divider: "#4b5563",
    divider2: "#2f3d50ff",
    divider3: "#1c232eff",
    compassRing: "#555555",
    compassRing2: "#666666",
    handle: "#5d5d5d",
    statusbar: "transparent",
    placeholder: "#5c636e",

    // Interactive
    iconActive: "#ffffff",
    iconInactive: "#4e545e",
    link: "#5a9ff8",
    linkHover: "#93c5fd",
    actionLink: "#38bdf8a6",

    // Tabs
    tab: "#1e1e1e",
    tabActive: "#edf0f3",
    tabInactive: "#a4adb8",
    tabDivider: "#232527ff",
    tabActiveIndicator: "#4286f7",

    // Overlays
    shadow: "#00000080",
    overlay: "#00000060",
    overlayLight: "#00000033",
    insetBg: "rgba(0,0,0,0.25)",
    surfaceBg: "#2a3244",
    pressed: "#ffffff1f",

    // Utility
    white: "#ffffff",
    black: "#000000",
    gold: "#d1a127",
    islamicGreen: "#009000",
    islamicGreen2: "#22c55e",
    transparent: "transparent",
};

// Surface variants - Dark
export const DARK_NEUTRAL = { ...DARK_COLORS, card: "#2b2b2b", card2: "#383838", card3: "#4a4a4a", borderCard: "#393939", surfaceBg: "#353535", divider2: "#3d3d3d", borderButton: "#373737" };
export const DARK_WARM = { ...DARK_COLORS, card: "#312822", card2: "#413630", card3: "#57483e", borderCard: "#3f342c", surfaceBg: "#3d332e", divider2: "#453a30", borderButton: "#3e342f" };
export const DARK_GREEN = { ...DARK_COLORS, card: "#232f28", card2: "#303f36", card3: "#41564a", borderCard: "#2e3c33", surfaceBg: "#2e3c34", divider2: "#344639", borderButton: "#2f3d36" };
export const DARK_VIOLET = { ...DARK_COLORS, card: "#2f2447", card2: "#3c2f5a", card3: "#514075", borderCard: "#3a2d55", surfaceBg: "#392c52", divider2: "#43355f", borderButton: "#3c3058" };

// Surface variants - Light
export const LIGHT_NEUTRAL = { ...LIGHT_COLORS, card: "#e9eff8", card2: "#dde6f3", card3: "#cdd9ec", borderCard: "#d4dfef", surfaceBg: "#ccd6e8", divider2: "#cad6e8", borderButton: "#abb9ce" };
export const LIGHT_WARM = { ...LIGHT_COLORS, card: "#f8f1e2", card2: "#f0e7d4", card3: "#e5d8bf", borderCard: "#e8dcc2", surfaceBg: "#e0d5bd", divider2: "#e3d5b7", borderButton: "#c4b89d" };
export const LIGHT_GREEN = { ...LIGHT_COLORS, card: "#e8f4ec", card2: "#d8ebde", card3: "#c9e0d1", borderCard: "#d3e6da", surfaceBg: "#c9dfd2", divider2: "#c9e0d2", borderButton: "#aac3b8" };
export const LIGHT_VIOLET = { ...LIGHT_COLORS, card: "#f3e3f8", card2: "#ead5f2", card3: "#dcc0e8", borderCard: "#e6cfee", surfaceBg: "#dabde6", divider2: "#ddc3e9", borderButton: "#bea6cf" };
