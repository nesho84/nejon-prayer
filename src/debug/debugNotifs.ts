import { SOUNDS } from "@/constants/sounds";
import { getVibrationChannelId } from "@/services/notificationsService";
import { useNotificationsStore } from "@/store/notificationsStore";
import { Cords } from "@/types/location.types";
import { NotifSettings } from "@/types/notification.types";
import { formatDateAndTime, toDateKey } from "@/utils/datetime";
import { Alert, Platform } from "react-native";
import notifee, {
    AndroidCategory,
    AndroidColor,
    AndroidStyle,
    AuthorizationStatus,
    RepeatFrequency,
    TimestampTrigger,
    TriggerNotification,
    TriggerType
} from "react-native-notify-kit";

interface DebugNParams {
    options: {
        language: string;
        location?: Cords | null;
        hasAlarm?: boolean;
    },
    notifSettings?: NotifSettings | null;
    seconds?: number;
}

// The repeats the app uses: name in the JSON, days between rings
const REPEATS: Partial<Record<RepeatFrequency, { name: string; days: number }>> = {
    [RepeatFrequency.DAILY]: { name: 'daily', days: 1 },
    [RepeatFrequency.WEEKLY]: { name: 'weekly', days: 7 },
};

// The code's key order for data: Android hands the keys back in its own order
const DATA_ORDER = [
    'type', 'subType', 'holidayType', 'prayerName', 'prayerDate', 'prayerTime', 'eventName', 'eventDate', 'eventTime',
    'offset', 'sound', 'volume', 'vibration', 'snooze', 'reminderTitle', 'reminderBody', 'appScheduled',
];

// Unknown keys go last
function sortData(data: TriggerNotification['notification']['data']) {
    if (!data) return data;
    const rank = (key: string) => (DATA_ORDER.indexOf(key) + 1) || DATA_ORDER.length + 1;
    return Object.fromEntries(Object.entries(data).sort(([a], [b]) => rank(a) - rank(b)));
}

// ------------------------------------------------------------
// Bail out (with a heads-up alert) if notifications are disabled on the
// device — otherwise the test schedules silently and never fires
// ------------------------------------------------------------
async function notificationsAreOff(): Promise<boolean> {
    const { authorizationStatus } = await notifee.getNotificationSettings();
    const off = authorizationStatus !== AuthorizationStatus.AUTHORIZED;
    if (off) {
        Alert.alert("Notifications are off", "Enable notifications for this app in system settings to test this.");
    }
    return off;
}

// ------------------------------------------------------------
// Debug utility: schedule a test prayer notification
// ------------------------------------------------------------
export async function debugPrayerN({ options, notifSettings, seconds = 10 }: DebugNParams) {
    try {
        if (await notificationsAreOff()) return;

        // Default to 10 seconds later if no timestamp passed
        const triggerTime = Date.now() + seconds * 1000;

        // Prepare notification content
        const title = `» Sabahu «`;
        const body = `Koha për namaz (06:49)`;
        const sound = SOUNDS.azan1_short;
        const volume = String(notifSettings?.volume ?? 1.0);
        const vibration = notifSettings?.vibration ?? 'short';
        const snooze = String(notifSettings?.snooze ?? 5);
        const reminderTitle = `» Sabahu «`;
        const reminderBody = `Kujtesë Lutjeje`;

        await notifee.createTriggerNotification(
            {
                // Fajr is the useful case — its delivery sweeps all other notifications
                id: "prayer-test",
                title: title,
                body: body,
                data: {
                    type: "prayer",
                    prayerName: 'Fajr',
                    prayerDate: toDateKey(new Date(triggerTime)),
                    prayerTime: '06:49',
                    offset: 0,
                    sound: sound,
                    volume: volume,
                    vibration: vibration,
                    snooze: snooze,
                    reminderTitle: reminderTitle,
                    reminderBody: reminderBody,
                    appScheduled: formatDateAndTime(triggerTime),
                },
                android: {
                    channelId: getVibrationChannelId(vibration),
                    category: AndroidCategory.ALARM,
                    smallIcon: "ic_stat_prayer",
                    largeIcon: require("../../assets/images/moon-islam.png"),
                    color: AndroidColor.OLIVE,
                    style: { type: AndroidStyle.INBOX, lines: [body] },
                    actions: [
                        { title: "✓ Falur", pressAction: { id: 'done' } },
                        { title: "Anulo", pressAction: { id: "dismiss" } },
                        { title: "Më kujto më vonë", pressAction: { id: "snooze" } },
                    ],
                    pressAction: { id: "default", launchActivity: "default" },
                    lightUpScreen: true,
                    showTimestamp: true,
                    autoCancel: false,
                    ongoing: true,
                },
                ios: {
                    categoryId: "prayer-category",
                    interruptionLevel: "active",
                },
            },
            {
                type: TriggerType.TIMESTAMP,
                timestamp: triggerTime,
                alarmManager: options.hasAlarm,
                // repeatFrequency: RepeatFrequency.DAILY,
            }
        );

        const remainingSeconds = Math.max(0, Math.floor((triggerTime - Date.now()) / 1000) + 1);

        console.log(`🔔 Test notification scheduled to trigger in ${remainingSeconds}seconds...
            channelId: ${getVibrationChannelId(vibration)}
            language: ${options?.language},
            alarm: ${options.hasAlarm},
            volume: ${volume},
            vibration: ${vibration},
            snooze: ${snooze}
            `);

    } catch (err) {
        console.error("❌ Failed to schedule test notification:", err);
    }
}

// ------------------------------------------------------------
// Debug utility: schedule a test prayer-event notification (Imsak/Sunrise)
// ------------------------------------------------------------
export async function debugEventN({ options, notifSettings, seconds = 10 }: DebugNParams) {
    try {
        if (await notificationsAreOff()) return;

        // Default to 10 seconds later if no timestamp passed
        const triggerTime = Date.now() + seconds * 1000;

        // Prepare notification content
        const title = `» Imsak «`;
        const body = `It is now time for (Imsak) 04:52`;
        const sound = SOUNDS.alarm2;
        const volume = String(notifSettings?.volume ?? 1.0);
        const vibration = notifSettings?.vibration;

        await notifee.createTriggerNotification(
            {
                id: "prayer-event-test",
                title: title,
                body: body,
                data: {
                    type: "prayer-event",
                    eventName: 'Imsak',
                    eventDate: toDateKey(new Date(triggerTime)),
                    eventTime: '04:52',
                    offset: 0,
                    sound: sound,
                    volume: volume,
                    vibration: vibration ?? 'short',
                    appScheduled: formatDateAndTime(triggerTime),
                },
                android: {
                    channelId: getVibrationChannelId(vibration),
                    category: AndroidCategory.ALARM,
                    smallIcon: "ic_stat_prayer",
                    color: AndroidColor.BLUE,
                    style: { type: AndroidStyle.INBOX, lines: [body] },
                    pressAction: { id: "default", launchActivity: "default" },
                    lightUpScreen: true,
                    showTimestamp: true,
                    autoCancel: false,
                    ongoing: true,
                },
                ios: {
                    interruptionLevel: "active",
                },
            },
            {
                type: TriggerType.TIMESTAMP,
                timestamp: triggerTime,
                alarmManager: options.hasAlarm,
                // repeatFrequency: RepeatFrequency.DAILY,
            }
        );

        const remainingSeconds = Math.max(0, Math.floor((triggerTime - Date.now()) / 1000) + 1);
        console.log(`🔔 Test prayer-event notification scheduled in ${remainingSeconds}s`);
    } catch (err) {
        console.error("❌ Failed to schedule test prayer-event notification:", err);
    }
}

// ------------------------------------------------------------
// Debug utility: schedule a test prayer-reminder notification
// ------------------------------------------------------------
export async function debugPrayerReminderN({ options, notifSettings = null, seconds = 10 }: DebugNParams) {
    try {
        if (await notificationsAreOff()) return;

        const triggerTime = Date.now() + seconds * 1000;

        // Prepare notification content
        const title = `» Sabahu «`;
        const body = `Kujtesë Lutjeje`;
        const sound = SOUNDS.alarm1;
        const vibration = notifSettings?.vibration;

        await notifee.createTriggerNotification(
            {
                id: `reminder-test-${Date.now()}`,
                title: title,
                body: body,
                data: {
                    type: "prayer-reminder",
                    sound: sound,
                    vibration: vibration ?? 'short',
                },
                android: {
                    channelId: getVibrationChannelId(vibration),
                    category: AndroidCategory.ALARM,
                    smallIcon: "ic_stat_prayer",
                    color: AndroidColor.RED,
                    style: { type: AndroidStyle.INBOX, lines: [body] },
                    pressAction: { id: "default", launchActivity: "default" },
                    lightUpScreen: true,
                    showTimestamp: true,
                    autoCancel: false,
                    ongoing: true,
                },
                ios: {
                    interruptionLevel: "active",
                },
            },
            {
                type: TriggerType.TIMESTAMP,
                timestamp: triggerTime,
                alarmManager: options.hasAlarm,
            }
        );

        const remainingSeconds = Math.max(0, Math.floor((triggerTime - Date.now()) / 1000) + 1);
        console.log(`🔔 Test prayer-reminder notification scheduled in ${remainingSeconds}s`);
    } catch (err) {
        console.error("❌ Failed to schedule test prayer-reminder notification:", err);
    }
}

// ------------------------------------------------------------
// Debug utility: schedule a test Friday special notification
// ------------------------------------------------------------
export async function debugFridayN({ options, notifSettings, seconds = 10 }: DebugNParams) {
    try {
        if (await notificationsAreOff()) return;

        const triggerTime = Date.now() + seconds * 1000;

        // Prepare notification content
        const title = `Jumu'ah Reminder`;
        const body = `Today is Jumu'ah. Make time for prayer.`;
        const vibration = notifSettings?.vibration === 'off' ? 'off' : 'short';

        await notifee.createTriggerNotification(
            {
                id: `special-friday-test-${Date.now()}`,
                title: title,
                body: body,
                data: {
                    type: "special",
                    subType: "friday-reminder",
                    vibration: vibration,
                    appScheduled: formatDateAndTime(triggerTime),
                },
                android: {
                    channelId: getVibrationChannelId(vibration),
                    smallIcon: "ic_stat_prayer",
                    color: AndroidColor.GREEN,
                    style: { type: AndroidStyle.INBOX, lines: [body] },
                    pressAction: { id: "default", launchActivity: "default" },
                    lightUpScreen: true,
                    showTimestamp: true,
                    autoCancel: false,
                    ongoing: true,
                },
                ios: {
                    interruptionLevel: "active",
                },
            },
            {
                type: TriggerType.TIMESTAMP,
                timestamp: triggerTime,
                alarmManager: options.hasAlarm,
                // repeatFrequency: RepeatFrequency.WEEKLY,
            }
        );

        const remainingSeconds = Math.max(0, Math.floor((triggerTime - Date.now()) / 1000) + 1);
        console.log(`🔔 Test Friday notification scheduled in ${remainingSeconds}s`);
    } catch (err) {
        console.error("❌ Failed to schedule test Friday notification:", err);
    }
}

// ------------------------------------------------------------
// Debug utility: schedule a test Islamic Holiday notification
// ------------------------------------------------------------
export async function debugHolidayN({ options, notifSettings, seconds = 10 }: DebugNParams) {
    try {
        if (await notificationsAreOff()) return;

        const triggerTime = Date.now() + seconds * 1000;

        // Prepare notification content
        const title = `» Ramazani «`;
        const body = `Muaji i shenjtë i Ramazanit · 08.02.2027`;
        const vibration = notifSettings?.vibration === 'off' ? 'off' : 'short';

        await notifee.createTriggerNotification(
            {
                id: `special-holiday-test-${Date.now()}`,
                title: title,
                body: body,
                data: {
                    type: "special",
                    subType: "islamic-holiday",
                    holidayType: "Ramadan",
                    vibration: vibration,
                    appScheduled: formatDateAndTime(triggerTime),
                },
                android: {
                    channelId: getVibrationChannelId(vibration),
                    smallIcon: "ic_stat_prayer",
                    color: AndroidColor.GREEN,
                    style: { type: AndroidStyle.BIGTEXT, text: body },
                    pressAction: { id: "default", launchActivity: "default" },
                    lightUpScreen: true,
                    showTimestamp: true,
                    autoCancel: false,
                    ongoing: true,
                },
                ios: {
                    interruptionLevel: "active",
                },
            },
            {
                type: TriggerType.TIMESTAMP,
                timestamp: triggerTime,
                alarmManager: options.hasAlarm,
            }
        );

        const remainingSeconds = Math.max(0, Math.floor((triggerTime - Date.now()) / 1000) + 1);
        console.log(`🔔 Test Islamic holiday notification scheduled in ${remainingSeconds}s`);
    } catch (err) {
        console.error("❌ Failed to schedule test Islamic holiday notification:", err);
    }
}

// ------------------------------------------------------------
// Debug utility: schedule a test Daily Quote special notification
// ------------------------------------------------------------
export async function debugDailyQuoteN({ options, notifSettings, seconds = 10 }: DebugNParams) {
    try {
        if (await notificationsAreOff()) return;

        const triggerTime = Date.now() + seconds * 1000;

        // Prepare notification content
        const title = `Daily Reminder`;
        const body = `Verily, in the remembrance of Allah do hearts find rest 💚 (Ar-Ra'd 13:28)`;
        const vibration = notifSettings?.vibration === 'off' ? 'off' : 'short';

        await notifee.createTriggerNotification(
            {
                id: "special-daily-quote-test",
                title: title,
                body: body,
                data: {
                    type: "special",
                    subType: "daily-quote",
                    vibration: vibration,
                    appScheduled: formatDateAndTime(triggerTime),
                },
                android: {
                    channelId: getVibrationChannelId(vibration),
                    smallIcon: "ic_stat_prayer",
                    color: AndroidColor.GREEN,
                    style: { type: AndroidStyle.BIGTEXT, text: body },
                    pressAction: { id: "default", launchActivity: "default" },
                    lightUpScreen: true,
                    showTimestamp: true,
                    autoCancel: false,
                    ongoing: true,
                },
                ios: {
                    interruptionLevel: "active",
                },
            },
            {
                type: TriggerType.TIMESTAMP,
                timestamp: triggerTime,
                alarmManager: options.hasAlarm,
                // repeatFrequency: RepeatFrequency.DAILY,
            }
        );

        const remainingSeconds = Math.max(0, Math.floor((triggerTime - Date.now()) / 1000) + 1);
        console.log(`🔔 Test daily-quote notification scheduled in ${remainingSeconds}s`);
    } catch (err) {
        console.error("❌ Failed to schedule test daily-quote notification:", err);
    }
}

// ------------------------------------------------------------
// One scheduled notification: data as saved, in the code's key order (appScheduled = the app's plan), plus what the repeat made of it
// ------------------------------------------------------------
function toScheduledEntry(n: TriggerNotification) {
    const { timestamp, repeatFrequency } = n.trigger as TimestampTrigger;
    const repeat = REPEATS[repeatFrequency ?? RepeatFrequency.NONE];

    if (!repeat) {
        return {
            id: n.notification.id,
            channelId: n.notification.android?.channelId,
            repeat: 'none',
            repeatScheduled: 'none',
            timestamp: formatDateAndTime(timestamp),
            data: sortData(n.notification.data),
        };
    }

    // Android moves the alarm after each ring; iOS keeps the first time and rings the same clock time on later days
    const repeatScheduled = new Date(timestamp);
    if (Platform.OS === 'ios') {
        while (repeatScheduled.getTime() <= Date.now()) {
            repeatScheduled.setDate(repeatScheduled.getDate() + repeat.days);
        }
    }

    return {
        id: n.notification.id,
        channelId: n.notification.android?.channelId,
        repeat: repeat.name,
        repeatScheduled: formatDateAndTime(repeatScheduled.getTime()),
        timestamp: formatDateAndTime(timestamp),
        data: sortData(n.notification.data),
    };
}

// ------------------------------------------------------------
// The last reschedule with its time readable (saved as text before Dec 26 2026, until the next one)
// ------------------------------------------------------------
function formatLastReschedule() {
    const { lastReschedule } = useNotificationsStore.getState();
    return lastReschedule && { ...lastReschedule, at: typeof lastReschedule.at === 'number' ? formatDateAndTime(lastReschedule.at) : lastReschedule.at };
}

// ------------------------------------------------------------
// All channels + scheduled notifications, for the debug JSON viewer modal
// ------------------------------------------------------------
export async function getScheduledNData(): Promise<object> {
    const channels = await notifee.getChannels();
    const scheduled = await notifee.getTriggerNotifications();
    const settings = await notifee.getNotificationSettings();
    return {
        lastReschedule: formatLastReschedule(),
        channels: channels.map(c => ({
            id: c.id,
            name: c.name,
            vibration: c.vibration,
            vibrationPattern: c.vibrationPattern?.join(', '), // one line instead of one per number
            importance: c.importance,
        })),
        scheduled: scheduled.map(toScheduledEntry),
        settings: settings,
    };
}

// ------------------------------------------------------------
// Debug utility: log all channels and scheduled notifications
// ------------------------------------------------------------
export async function logScheduledN() {
    try {
        const channels = await notifee.getChannels();
        const channelsObj = channels.map(c => ({
            id: c.id,
            name: c.name,
            vibration: c.vibration,
            vibrationPattern: c.vibrationPattern?.join(', '), // one line instead of one per number
            importance: c.importance
        }));
        console.log('🔁 Last reschedule:', formatLastReschedule());
        console.log('📡 All channels:', channelsObj);

        const scheduled = await notifee.getTriggerNotifications();
        const scheduledObj = scheduled.map(toScheduledEntry);
        console.log('⏰ Scheduled trigger notifications:', JSON.stringify(scheduledObj, null, 2));

        const settings = await notifee.getNotificationSettings();
        console.log('🔧 Notification settings:', settings);
    } catch (err) {
        console.error('❌ debugChannelsAndScheduled failed:', err);
    }
}
