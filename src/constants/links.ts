// ------------------------------------------------------------
// App IDs (for the store links below)
// ------------------------------------------------------------
const ANDROID_PACKAGE_ID = "com.nejon.nejonprayer";
const APP_STORE_ID = ""; // @TODO: set once the iOS app is published to the App Store

// ------------------------------------------------------------
// Websites
// ------------------------------------------------------------
export const NEJON_WEBSITE_URL = "https://nejon.net";
export const APP_WEBSITE_URL = "https://nejon-prayer.nejon.net";
export const PRIVACY_POLICY_URL = "https://nejon-prayer.nejon.net/privacy.html";

// ------------------------------------------------------------
// Contact
// ------------------------------------------------------------
export const CONTACT_EMAIL = "mailto:support@nejon.net";
export const HELP_EMAIL = "mailto:help@nejon.net";

// ------------------------------------------------------------
// Google Play
// ------------------------------------------------------------
export const GOOGLE_PLAY_URL = `https://play.google.com/store/apps/details?id=${ANDROID_PACKAGE_ID}`;
export const GOOGLE_PLAY_NATIVE_URL = `market://details?id=${ANDROID_PACKAGE_ID}`;
export const MORE_APPS_GOOGLE_PLAY_URL = "https://play.google.com/store/apps/developer?id=Neshat%20Ademi";
// export const MORE_APPS_GOOGLE_PLAY_URL_ALT = "https://play.google.com/store/search?q=nejon&c=apps"; // Alternative search URL

// ------------------------------------------------------------
// App Store
// Opens our website until APP_STORE_ID is set, so the links never break
// ------------------------------------------------------------
export const APPLE_STORE_URL = APP_STORE_ID ? `https://apps.apple.com/app/id${APP_STORE_ID}` : APP_WEBSITE_URL;
export const APPLE_STORE_NATIVE_URL = APP_STORE_ID ? `itms-apps://itunes.apple.com/app/id${APP_STORE_ID}` : APP_WEBSITE_URL;
export const MORE_APPS_APP_STORE_URL = NEJON_WEBSITE_URL; // @TODO: set to the App Store developer page once confirmed

// ------------------------------------------------------------
// APIs
// ------------------------------------------------------------
export const PRAYERS_API_URL = "https://api.aladhan.com/v1";
export const HOLIDAYS_API_URL = "https://api.aladhan.com/v1";
export const QURAN_API_URL = "https://api.alquran.cloud/v1";
export const QURAN_AUDIO_URL = "https://cdn.islamic.network/quran/audio-surah";
export const FEEDBACK_URL = "https://nejon.net/api/integrations/nejon-prayer/feedback"; // POST, public by design (no key)
