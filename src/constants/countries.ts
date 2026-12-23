// ------------------------------------------------------------
// Country → Aladhan calculation method, by closest Islamic authority per region.
// Only non-MWL countries are listed; everything else falls back to MWL (3).
// ------------------------------------------------------------
export const COUNTRY_METHOD_MAP: Record<string, number> = {
    // North Africa
    EG: 5,  // Egypt — Egyptian General Authority
    LY: 5,  // Libya
    SD: 5,  // Sudan
    DZ: 19, // Algeria
    TN: 18, // Tunisia
    MA: 21, // Morocco
    // Middle East
    SA: 4,  // Saudi Arabia — Umm Al-Qura
    AE: 16, // UAE — IACAD (Dubai)
    KW: 9,  // Kuwait
    QA: 10, // Qatar
    BH: 8,  // Bahrain — Gulf Region
    OM: 8,  // Oman — Gulf Region
    JO: 23, // Jordan
    IR: 7,  // Iran — Tehran
    SY: 5,  // Syria — Egyptian
    LB: 5,  // Lebanon — Egyptian
    // East Africa (Horn)
    SO: 5,  // Somalia — Egyptian
    DJ: 5,  // Djibouti — Egyptian
    // South Asia
    PK: 1,  // Pakistan — Karachi
    IN: 1,  // India — Karachi
    BD: 1,  // Bangladesh — Karachi
    AF: 1,  // Afghanistan — Karachi
    // Southeast Asia
    MY: 17, // Malaysia — JAKIM
    BN: 17, // Brunei — JAKIM
    SG: 11, // Singapore — MUIS
    ID: 20, // Indonesia — Kemenag
    // Diyanet method (13) — Turkey, Balkans & European diaspora
    TR: 13, // Turkey — Diyanet
    AT: 13, // Austria
    DE: 13, // Germany
    NL: 13, // Netherlands
    BE: 13, // Belgium
    CH: 13, // Switzerland
    BA: 13, // Bosnia
    XK: 13, // Kosovo
    AL: 13, // Albania
    MK: 13, // North Macedonia
    ME: 13, // Montenegro
    RS: 13, // Serbia
    HR: 13, // Croatia
    SI: 13, // Slovenia
    // Western Europe
    GB: 15, // UK — Moonsighting Committee Worldwide
    FR: 12, // France — UOIF
    PT: 22, // Portugal
    // Russia & Central Asia
    RU: 14, // Russia
    KZ: 14, // Kazakhstan
    UZ: 1,  // Uzbekistan — Karachi
    TJ: 1,  // Tajikistan — Karachi
    TM: 1,  // Turkmenistan — Karachi
    KG: 1,  // Kyrgyzstan — Karachi
    // North America
    US: 2,  // USA — ISNA
    CA: 2,  // Canada — ISNA
};

// ------------------------------------------------------------
// Time zones of the countries above (IANA zone.tab, plus the older names India, Bangladesh
// and two US zones can still report), for when the address lookup fails.
// Kosovo has no zone of its own (phones use Europe/Belgrade), so it falls under RS: both use 13
// ------------------------------------------------------------
export const COUNTRY_TIME_ZONES: Record<string, string[]> = {
    EG: ["Africa/Cairo"],
    LY: ["Africa/Tripoli"],
    SD: ["Africa/Khartoum"],
    DZ: ["Africa/Algiers"],
    TN: ["Africa/Tunis"],
    MA: ["Africa/Casablanca"],
    SA: ["Asia/Riyadh"],
    AE: ["Asia/Dubai"],
    KW: ["Asia/Kuwait"],
    QA: ["Asia/Qatar"],
    BH: ["Asia/Bahrain"],
    OM: ["Asia/Muscat"],
    JO: ["Asia/Amman"],
    IR: ["Asia/Tehran"],
    SY: ["Asia/Damascus"],
    LB: ["Asia/Beirut"],
    SO: ["Africa/Mogadishu"],
    DJ: ["Africa/Djibouti"],
    PK: ["Asia/Karachi"],
    IN: ["Asia/Kolkata", "Asia/Calcutta"],
    BD: ["Asia/Dhaka", "Asia/Dacca"],
    AF: ["Asia/Kabul"],
    MY: ["Asia/Kuala_Lumpur", "Asia/Kuching"],
    BN: ["Asia/Brunei"],
    SG: ["Asia/Singapore"],
    ID: ["Asia/Jakarta", "Asia/Pontianak", "Asia/Makassar", "Asia/Jayapura"],
    TR: ["Europe/Istanbul"],
    AT: ["Europe/Vienna"],
    DE: ["Europe/Berlin", "Europe/Busingen"],
    NL: ["Europe/Amsterdam"],
    BE: ["Europe/Brussels"],
    CH: ["Europe/Zurich"],
    BA: ["Europe/Sarajevo"],
    AL: ["Europe/Tirane"],
    MK: ["Europe/Skopje"],
    ME: ["Europe/Podgorica"],
    RS: ["Europe/Belgrade"],
    HR: ["Europe/Zagreb"],
    SI: ["Europe/Ljubljana"],
    GB: ["Europe/London"],
    FR: ["Europe/Paris"],
    PT: ["Europe/Lisbon", "Atlantic/Madeira", "Atlantic/Azores"],
    RU: [
        "Europe/Kaliningrad", "Europe/Moscow", "Europe/Kirov", "Europe/Volgograd", "Europe/Astrakhan",
        "Europe/Saratov", "Europe/Ulyanovsk", "Europe/Samara", "Asia/Yekaterinburg", "Asia/Omsk",
        "Asia/Novosibirsk", "Asia/Barnaul", "Asia/Tomsk", "Asia/Novokuznetsk", "Asia/Krasnoyarsk",
        "Asia/Irkutsk", "Asia/Chita", "Asia/Yakutsk", "Asia/Khandyga", "Asia/Vladivostok", "Asia/Ust-Nera",
        "Asia/Magadan", "Asia/Sakhalin", "Asia/Srednekolymsk", "Asia/Kamchatka", "Asia/Anadyr",
    ],
    KZ: ["Asia/Almaty", "Asia/Qyzylorda", "Asia/Qostanay", "Asia/Aqtobe", "Asia/Aqtau", "Asia/Atyrau", "Asia/Oral"],
    UZ: ["Asia/Samarkand", "Asia/Tashkent"],
    TJ: ["Asia/Dushanbe"],
    TM: ["Asia/Ashgabat"],
    KG: ["Asia/Bishkek"],
    US: [
        "America/New_York", "America/Detroit", "America/Kentucky/Louisville", "America/Kentucky/Monticello",
        "America/Indiana/Indianapolis", "America/Indiana/Vincennes", "America/Indiana/Winamac",
        "America/Indiana/Marengo", "America/Indiana/Petersburg", "America/Indiana/Vevay", "America/Chicago",
        "America/Indiana/Tell_City", "America/Indiana/Knox", "America/Menominee", "America/North_Dakota/Center",
        "America/North_Dakota/New_Salem", "America/North_Dakota/Beulah", "America/Denver", "America/Boise",
        "America/Phoenix", "America/Los_Angeles", "America/Anchorage", "America/Juneau", "America/Sitka",
        "America/Metlakatla", "America/Yakutat", "America/Nome", "America/Adak", "Pacific/Honolulu",
        "America/Indianapolis", "America/Louisville",
    ],
    CA: [
        "America/St_Johns", "America/Halifax", "America/Glace_Bay", "America/Moncton", "America/Goose_Bay",
        "America/Blanc-Sablon", "America/Toronto", "America/Iqaluit", "America/Atikokan", "America/Winnipeg",
        "America/Resolute", "America/Rankin_Inlet", "America/Regina", "America/Swift_Current",
        "America/Edmonton", "America/Cambridge_Bay", "America/Inuvik", "America/Vancouver", "America/Creston",
        "America/Dawson_Creek", "America/Fort_Nelson", "America/Whitehorse", "America/Dawson",
    ],
};
