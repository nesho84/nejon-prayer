import { useDebugStore } from '@/debug/debugStore';
import { useLocationStore } from '@/store/locationStore';
import { usePrayersStore } from '@/store/prayersStore';

type AppNoticeKind = 'noTimes' | 'moved' | 'outdated' | 'noAddress' | 'monthOld';

// ------------------------------------------------------------
// The one app-wide problem that Home and Settings show, most important first.
// The prayer times bottom sheet shows only 'outdated', above its times.
// Problems of a single screen (a surah's translation, holiday dates) stay in that screen.
// ------------------------------------------------------------
export function useAppNotice(): AppNoticeKind | null {
    const prayersError = usePrayersStore((state) => state.prayersError);
    const prayersOutdated = usePrayersStore((state) => state.prayersOutdated);
    const showOutdatedWarning = usePrayersStore((state) => state.showOutdatedWarning);
    const locationChanged = useLocationStore((state) => state.locationChanged);
    const addressMissing = useLocationStore((state) => state.timeZone?.offline);

    // DEBUG: force-show one of them (Debug Panel toggles)
    const forceNoPrayerTimes = useDebugStore((state) => state.forceNoPrayerTimes);
    const forceLocationChange = useDebugStore((state) => state.forceLocationChange);
    const forceOutdated = useDebugStore((state) => state.forceOutdated);
    const forceNoPlaceName = useDebugStore((state) => state.forceNoPlaceName);

    // No times at all: the screen reads the reason from prayersError
    if (forceNoPrayerTimes || prayersError) {
        return 'noTimes';
    }
    // Before outdated: Update Location also downloads the right times
    if (locationChanged || forceLocationChange) {
        return 'moved';
    }
    // Last year's times, or the old place's
    if (forceOutdated ? forceOutdated === 'outdated' : prayersOutdated) {
        return 'outdated';
    }
    if (addressMissing || forceNoPlaceName) {
        return 'noAddress';
    }
    // Settings only
    if (showOutdatedWarning || forceOutdated === 'month') {
        return 'monthOld';
    }
    return null;
}
