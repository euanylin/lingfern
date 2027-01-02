import { catalogue } from 'virtual:fixture-catalogue';
import { compareTimestamps } from '../shared/timestamps';
import { readWithReconnect } from './useReferenceData';
import { useMessageKey } from './useMessageKey';
import { keyboardClick } from './cardInteraction';
import { appearanceMode, applyAppearance, paletteId, paletteIds, paletteOrder } from '../shared/palettes';
import { untilAborted } from '../shared/deadline';
import { learningRoute, pageRoute } from '../shared/pageRoutes';
import { publicPages } from '../shared/seo';
import { acceptPageHistory, initializePageHistory, pushPageHistory, replacePageHistory, restoreReloadScroll, searchForProfile } from './pageHistory';
import { closeModal, isBackdropClick, showModal } from './modal';
import { Component, lazy, Suspense, use, useCallback, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, useTransition, type ReactNode, type ComponentType } from 'react';
import { createPortal } from 'react-dom';
import Dexie, { liveQuery, type ObservabilitySet } from 'dexie';
import type { LearningHandle } from './Learning';
import { RecipientHistories, type HistoryBoundaries } from './api/request';
import { version as appVersion } from '../../package.json';
import { formatCalendarDay, localDay } from '../core/dailyQuoteFormat';
import { cataloguePacks, practiceInventory } from '../data/practicePacks';
import type { CompletionTime } from '../data/completionTiming';
import { attempts, bootstrapSyncEvents, createCombinedPractice, createSession, practiceFromHistory, db, profiles, projectPreferences, saveLanguage, saveSetting, sessions, settings, syncClocks, syncEvents, whenLearningIdle, withSubmissionState, type Attempt, type Profile, type Session } from '../data/db';
import { purgeDeletedRecords, restartPractice } from '../data/deletion';
import { installedOfflineGroups } from '../data/offline';
import { loadCachedRuntimeResources, loadRuntimeResources, watchResourceChanges } from '../data/runtimeResources';
import { activeCombinedPractice, activeCorpusPractice, canResume, openPracticeTest, previewPracticeTest, selectPractice, watchPracticeChanges, type PracticeTestPreview } from '../data/practice';
import { mergeLearningRecords, progressRecords, type CompletionSummary, type SubmittedAnswer, type ResolvedSummary } from '../data/progress';
import { installedSourcePacks } from '../data/sourcePacks';
import { learningEventTypes, readLearningSnapshot } from '../data/sync';
import { startSyncSchedule } from '../data/syncSchedule';
import { readSyncAccount } from '../data/syncAccount';
import { hasWritingDocument, readWritingView } from '../data/writing';
import { loadWordEditor } from './writing/wordModules';
import { loadUiLocale, messages } from '../locales';
import { docsLabels } from '../locales/docs';
import { docsPath } from '../shared/docs';
import { loadInstructionLocale } from '../locales/teaching';
import type { Lesson, Locale } from '../shared/content';
import { localeDirection, localeSchema } from '../shared/locale';
import { automaticPractice, practiceSelectionMatches, readPracticeSelection, type PracticeSelection } from '../shared/practiceSelection';
import { preferencesSchema, type Preferences } from '../shared/preferences';
import { DailyQuote, prepareDailyQuote, type DailyQuoteSelection } from './DailyQuote';
import { SettingsEntry } from './SettingsNavigation';
import { FirstRun, firstRunCopy } from './FirstRun';
import { copy, initialLocale, languageChoices } from './i18n';
import { AppNav, HomeMark, slideToLink } from './AppNav';
import { watchNavigationHeight } from './navigationHeight';
import { NotFound } from './NotFound';
import { applyInterfaceDisplay, navDisplay, readInitialInterface, type InitialInterface, type NavDisplay } from './initialInterface';
import { updatePageMetadata } from './pageMetadata';
import type { PublicPageState } from '../shared/prerender';
import { defaultOnlineDictionary, onlineDictionaries, type OnlineDictionaryId } from './onlineDictionaries';
import { createPracticePreviews, PracticeCard, practiceCardProgress, PracticePreviews, usePracticePreviewKey } from './PracticeCard';
import { scrollbarVisibility } from './scrollbarVisibility';
import { activateUpdateWithSaveBarrier } from './activateUpdateWithSaveBarrier';
import { prepareUpdateReload, reloadForUpdate, type UpdateCandidate } from './serviceWorkerUpdate';
import { useAppUpdate } from './useAppUpdate';
import { PreferencePicker } from './SettingsPicker';
import { touchFeedback } from './touchFeedback';
import { useGithubSession } from './useGithubSession';
import { PageRetry } from './PageRetry';

const updateStatusKeys = {
  checking: 'updateChecking', delayed: 'updateDelayed', preparing: 'updatePreparing', current: 'updateCurrent',
  offline: 'updateOffline', unavailable: 'updateUnavailable', failed: 'updateFailed',
} as const;

function entrySection<P extends object>(load: () => Promise<(props: P) => ReactNode>) {
  let resolved: ((props: P) => ReactNode) | undefined, pending: ReturnType<typeof load> | undefined;
  const preload = () => pending ??= load().then(view => (resolved = view));
  function Deferred(props: P) {
    const Content = use(preload());
    return <Content {...props}/>;
  }
  function View(props: P) {
    // Keep the mounted section when a preload finishes during interaction.
    const [Content] = useState(() => resolved ?? Deferred);
    return <Content {...props}/>;
  }
  return { View, preload };
}
const { View: Welcome, preload: loadWelcome } = entrySection(async () => (await import('./Welcome')).Welcome);
const { View: IpaChart, preload: loadIpaChart } = entrySection(async () => (await import('./IpaChart')).IpaChart);
const { View: About, preload: loadAbout } = entrySection(async () => (await import('./About')).About);
const { View: Dictionary, preload: loadDictionary } = entrySection(async () => (await import('./Dictionary')).Dictionary);
const { View: GrammarLookup, preload: loadGrammarLookup } = entrySection(async () => (await import('./GrammarLookup')).GrammarLookup);
const loadTodayArt = () => import('./Fern');
const { View: Fern, preload: loadFern } = entrySection(async () => (await loadTodayArt()).Fern);
const loadPractice = () => import('./CorpusPractice');
const { View: CorpusPractice, preload: loadCards } = entrySection(async () => (await loadPractice()).CorpusPractice);
const { View: PracticeOptions, preload: loadOptions } = entrySection(async () => (await loadPractice()).PracticeOptions);
const { View: TaskCatalogue, preload: loadCatalogue } = entrySection(async () => (await import('./TaskCatalogue')).TaskCatalogue);
const prepareTodaySections = () => Promise.all([loadFern(), loadCards(), loadOptions()]);
const { View: TreeDiagram, preload: loadTreeDiagram } = entrySection(async () => (await import('./TreeDiagram')).TreeDiagram);
const { View: Learning, preload: loadLearning } = entrySection(async () => (await import('./Learning')).default);
const { View: GithubIdentity, preload: loadGithubIdentity } = entrySection(async () => (await import('./GithubIdentity')).GithubIdentity);
const { View: ProfileBackup, preload: loadProfileBackup } = entrySection(async () => (await import('./ProfileBackup')).ProfileBackup);
const { View: SavedWords, preload: loadSavedWords } = entrySection(async () => (await import('./SavedWords')).SavedWords);
const { View: CompletionTiming, preload: loadCompletionTiming } = entrySection(async () => (await import('./CompletionTiming')).CompletionTiming);
const { View: SessionHistory, preload: loadSessionHistory } = entrySection(async () => (await import('./SessionHistory')).SessionHistory);
const { View: HistoryResources, preload: loadHistoryResources } = entrySection(async () => (await import('./HistoryResources')).HistoryResources);
const { View: SyncConflicts, preload: loadSyncConflicts } = entrySection(async () => (await import('./SyncConflicts')).SyncConflicts);
const { View: OfflineInstall, preload: loadOfflineInstall } = entrySection(async () => (await import('./OfflineInstall')).OfflineInstall);
const { View: CommunityImport, preload: loadCommunityImport } = entrySection(async () => (await import('./CommunityImport')).CommunityImport);
const { View: InstalledResources, preload: loadInstalledResources } = entrySection(async () => (await import('./CommunityImport')).InstalledResources);
const { View: LookupHistory, preload: loadLookupHistory } = entrySection(async () => (await import('./LookupHistory')).LookupHistory);
const UnsavedDemo: ComponentType<{ lesson: Lesson; locale: Locale; onClose: () => void }> = import.meta.env.MODE === 'test-fixtures'
  ? lazy(() => import('./UnsavedDemo').then(module => ({ default: module.UnsavedDemo })))
  : () => null;
const { View: Writing, preload: loadWriting } = entrySection(async () => (await import('./writing/Writing')).Writing);
async function preloadWritingEditor(profileId: string) {
  // Keep empty workspaces light. The editor still reads the live revision on mount.
  void readWritingView(profileId).then(view => {
    if (view?.rails?.assistant) return import('./writing/Assistant');
  }).catch(() => {});
  if (await hasWritingDocument(profileId)) {
    await Promise.all([loadWordEditor(), import('./writing/formats')]);
  }
}
const { View: GrowthSettings, preload: loadGrowthSettings } = entrySection(async () => (await import('./growth/GrowthSettings')).GrowthSettings);
const { View: ApiSettings, preload: loadApiSettings } = entrySection(async () => (await import('./api/ApiSettings')).ApiSettings);
const { View: ApiSettingsSummary, preload: loadApiSettingsSummary } = entrySection(async () => (await import('./api/ApiSettingsSummary')).ApiSettingsSummary);
const prepareHistorySections = () => Promise.all([loadSessionHistory(), loadHistoryResources(), loadCompletionTiming()]);
const prepareLibrarySections = () => Promise.all([loadOfflineInstall(), loadCommunityImport(), loadInstalledResources(), loadCachedRuntimeResources()]);
const prepareSettingsSections = () => Promise.all([loadApiSettingsSummary(), loadGithubIdentity(), loadProfileBackup(), loadSyncConflicts()]);
function prepareTab(path: string) {
  const pending = path === '/library' ? prepareLibrarySections() : path === '/settings' ? prepareSettingsSections()
    : path === '/writing' ? loadWriting() : path === '/today' ? prepareTodaySections() : undefined;
  void pending?.catch(() => {}); // Keep failures with the destination's retry boundary.
}
const entryPreloads: Record<string, () => Promise<unknown>> = {
  '/today': prepareTodaySections,
  '/settings': prepareSettingsSections,
  '/settings/assistant': loadApiSettings,
  '/settings/growth': loadGrowthSettings,
  '/progress': prepareHistorySections,
  '/library/saved': loadSavedWords,
  '/library/history': loadLookupHistory,
};
export function prepareEntrySections(path: string) {
  const preload = learningRoute(path) ? loadLearning : entryPreloads[path];
  const pending = Object.hasOwn(publicPages, path) ? preloadPublicPage(path) : preload?.();
  // Rendering reports each failed import through its existing boundary and retry.
  void pending?.catch(() => {});
  return pending;
}
export async function preloadPublicPage(path: string) {
  switch (path) {
    case '/writing': await loadWriting(); break;
    case '/library':
      // The directory is in the shell. Its profile tools load independently after hydration.
      if (!import.meta.env.SSR) void prepareLibrarySections().catch(() => {});
      break;
    case '/introduction': {
      const settingsPreview = prepareSettingsSections();
      if (import.meta.env.SSR) await settingsPreview;
      else void settingsPreview.catch(() => {});
      await loadWelcome();
      break;
    }
    case '/library/ipa': await loadIpaChart(); break;
    case '/settings/about': await loadAbout(); break;
    case '/library/dictionary': await loadDictionary(); break;
    case '/library/grammar': await loadGrammarLookup(); break;
    case '/library/trees': await loadTreeDiagram(); break;
    default: throw Error('PUBLIC_PAGE_MISMATCH');
  }
}

const lookupHistoryCopy = messages('lookupHistory_lookupHistoryCopy');
const unsavedCopy = messages('unsavedDemo_unsavedCopy');

const lesson = catalogue.find(item => item.targetLevel === 'A1' && item.skill === 'reading');
const owner = crypto.randomUUID();
let firstEntry = typeof location !== 'undefined' && location.pathname === '/';
const route = () => location.pathname === '/' ? '/today' : location.pathname;
const usesLearningRecords = (path: string) => path === '/today' || path === '/progress' || path === '/settings/growth' || learningRoute(path);
const emptyLearning = {
  profileId: '', logicalId: '', revision: -1, history: [] as Session[], records: [] as Attempt[], historyRecords: [] as Attempt[],
  summaries: [] as ResolvedSummary[], unavailableSummaries: [] as CompletionSummary[], summaryConflicts: 0,
  remoteActivity: [] as Awaited<ReturnType<typeof mergeLearningRecords>>['activity'], syncedAnswers: new Map<string, SubmittedAnswer>(),
  timingRows: [] as CompletionTime[], communityLessons: [] as Lesson[], localCorpus: false, localSpoken: false,
};
function countSyncEvents(profileId: string, type: 'practice_part' | 'writing_version') {
  return syncEvents.where('[profileId+type]').equals([profileId, type]).count();
}

async function applyPendingWriting(profileId: string) {
  if (!await countSyncEvents(profileId, 'writing_version')) return;
  const { applyWritingSync } = await import('../data/writingSync');
  await applyWritingSync(profileId);
}

function welcomeSeen() {
  try { return localStorage.getItem('lingfern.onboarding.seen') === '1'; }
  catch { return true; }
}

export function App({ initialPage, initialInterface, initialLibraryCheck }: { initialPage?: PublicPageState; initialInterface?: InitialInterface; initialLibraryCheck?: ReturnType<typeof loadRuntimeResources> }) {
  useEffect(touchFeedback, []);
  useLayoutEffect(restoreReloadScroll, []);
  const [path, setPath] = useState(() => initialPage?.path ?? route());
  const [libraryCheck, setLibraryCheck] = useState(initialLibraryCheck);
  const writingPage = path === '/writing';
  const growthPage = path === '/settings/growth';
  const entryPath = useRef<string | undefined>(path);
  const directEntry = path === entryPath.current;
  const [navigating, startNavigation] = useTransition();
  const [writingLinked, setWritingLinked] = useState(false);
  const localWriting = writingPage && directEntry && !writingLinked;
  const githubSession = useGithubSession(path === '/settings', !localWriting);
  const currentPath = useRef(path); currentPath.current = path;
  const learning = useRef<LearningHandle>(null), leaving = useRef(false);
  const confirmWritingLeave = useRef<() => boolean>(null);
  const confirmTreeLeave = useRef<() => boolean>(null);
  const [todayDate, setTodayDate] = useState(() => initialPage?.day ?? localDay(new Date()));
  const todayQuote = useRef<DailyQuoteSelection>(undefined);
  const [unsavedDemo, setUnsavedDemo] = useState(false);
  useEffect(() => { setUnsavedDemo(false); }, [path]);
  const [savedLocale, setSavedLocale] = useState<Locale>(() => initialPage ? initialPage.locale ?? 'en' : initialInterface?.locale ?? initialLocale());
  const [savedFollowBrowser, setSavedFollowBrowser] = useState(initialPage || !initialInterface ? true : !!initialInterface.followBrowser);
  const [previewLanguage, setPreviewLanguage] = useState<{ locale: Locale; followBrowser: boolean }>();
  const preview = path === '/start' ? previewLanguage : undefined;
  const locale = preview?.locale ?? savedLocale;
  const followBrowser = preview?.followBrowser ?? savedFollowBrowser;
  // The build and the browser can use different locale data for the same date.
  const prerenderedDayLabel = initialPage?.day === todayDate && (initialPage.locale ?? 'en') === locale ? initialPage.dayLabel : undefined;
  const localeRequest = useRef(0), savedLocaleRequest = useRef(0);
  const [theme, setTheme] = useState(initialPage ? undefined : initialInterface?.theme ?? 'system');
  const [palette, setPalette] = useState(initialPage ? undefined : paletteId(initialInterface?.palette));
  const [desktopNavDisplay, setDesktopNavDisplay] = useState<NavDisplay | undefined>(initialPage ? undefined : initialInterface?.desktopNavDisplay ?? 'text');
  const [mobileNavDisplay, setMobileNavDisplay] = useState<NavDisplay | undefined>(initialPage ? undefined : initialInterface?.mobileNavDisplay ?? 'both');
  useLayoutEffect(() => {
    if (!initialPage || !initialInterface) return;
    setSavedLocale(initialInterface.locale);
    setSavedFollowBrowser(!!initialInterface.followBrowser);
    setTheme(initialInterface.theme); setPalette(initialInterface.palette);
    setDesktopNavDisplay(initialInterface.desktopNavDisplay); setMobileNavDisplay(initialInterface.mobileNavDisplay);
  }, [initialPage, initialInterface]);
  const [onlineDictionary, setOnlineDictionary] = useState<OnlineDictionaryId>('cambridge');
  const [preferences, setPreferences] = useState<Preferences>();
  const [selectedProfile, setSelectedProfile] = useState<Profile>();
  const activeProfile = selectedProfile?.id ?? 'local-guest';
  const writingProfileId = selectedProfile?.id ?? initialInterface?.writingProfileId ?? activeProfile;
  const [recipientHistories] = useState<HistoryBoundaries>(() => new Map());
  useLayoutEffect(() => () => recipientHistories.clear(), [activeProfile, recipientHistories]);
  const currentProfile = useRef(activeProfile); currentProfile.current = activeProfile;
  useLayoutEffect(() => {
    if (path === '/start') return () => { localeRequest.current++; setPreviewLanguage(undefined); };
  }, [path, activeProfile]);
  const [logicalProfile, setLogicalProfile] = useState('local-guest');
  const [online, setOnline] = useState(() => initialPage ? true : navigator.onLine);
  const [error, setError] = useState('');
  const [loaded, setReady] = useState<boolean>();
  const ready = loaded === true;
  const [learningData, setLearningData] = useState(emptyLearning);
  const recordsReady = ready && learningData.profileId === activeProfile && learningData.logicalId === logicalProfile;
  const { history, records, historyRecords, summaries, remoteActivity, syncedAnswers, unavailableSummaries, timingRows,
    summaryConflicts, communityLessons, localCorpus, localSpoken } = recordsReady ? learningData : emptyLearning;
  // A quick return to Today can reuse the visible profile's last read while it refreshes.
  // Discard inactive records on edits in any tab or when the page leaves the foreground.
  const learningRevision = useRef(0);
  useEffect(() => {
    const tables = ['sessions', 'attempts', 'syncEvents', 'communityPacks'].map(name => `idb://${db.name}/${name}/`);
    const discardInactive = () => {
      if (!usesLearningRecords(currentPath.current)) setLearningData(emptyLearning);
    };
    const changed = (parts: ObservabilitySet) => {
      if (!Object.keys(parts).some(part => tables.some(prefix => part.startsWith(prefix)))) return;
      learningRevision.current++;
      discardInactive();
    };
    const visibility = () => { if (document.hidden) discardInactive(); };
    Dexie.on('storagemutated', changed);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      Dexie.on.storagemutated.unsubscribe(changed);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, []);
  useLayoutEffect(() => {
    if (!usesLearningRecords(path) && (document.hidden || learningData.revision !== learningRevision.current)) setLearningData(emptyLearning);
  }, [path, learningData]);
  const [combinedDetail, setCombinedDetail] = useState<{ View: typeof import('./TaskDetail').TaskDetail; reading: Lesson; listening: Lesson }>();
  const combinedInvoker = useRef<HTMLElement | null>(null);
  const [combinedPreparing, setCombinedPreparing] = useState(false);
  const t = copy[locale];
  const training = messages('app_training')[locale];
  const [combinedError, setCombinedError] = useMessageKey({
    checkInsufficient: t.checkInsufficient, unsuitable: messages('practiceOptions')[locale].unsuitable,
    readingEmpty: training.readingEmpty, listeningEmpty: training.listeningEmpty,
  });
  const practiceRequest = useRef(0);
  const [practicePreviews] = useState(createPracticePreviews);
  const [practiceSelections, setPracticeSelections] = useState<Record<'reading' | 'listening', PracticeSelection>>({ reading: automaticPractice, listening: automaticPractice });
  const practiceKey = usePracticePreviewKey(practiceSelections, preferences, 'combined');
  useLayoutEffect(() => {
    practicePreviews.cancel();
    practiceRequest.current++;
    setCombinedDetail(undefined); setCombinedError('');
  }, [path, activeProfile, practiceKey, practicePreviews]);
  const [pageSearch, setPageSearch] = useState(() => typeof location === 'undefined' ? '' : location.search);
  const currentPageSearch = useRef(pageSearch); currentPageSearch.current = pageSearch;
  const writingReady = useRef<(() => void) | undefined>(undefined);
  const markWritingReady = useCallback(() => writingReady.current?.(), []);
  useEffect(scrollbarVisibility, [path, pageSearch]);
  const missing = !pageRoute(path);
  // Today is only a placeholder until the root entry has resolved local preferences.
  const metadataPath = firstEntry && path === '/today' ? '/' : path;
  useLayoutEffect(() => {
    updatePageMetadata(metadataPath, pageSearch, locale);
    document.body.classList.toggle('not-found', missing);
  }, [metadataPath, pageSearch, locale, missing]);
  const [growthSaved,setGrowthSaved] = useState(false);
  const [growthProfileChanged, setGrowthProfileChanged] = useState(false);
  const canReplaceGrowth = useRef<() => boolean>(null);
  useEffect(() => {
    if (!growthSaved) return;
    if (path !== '/settings') { setGrowthSaved(false); return; }
    const timer = window.setTimeout(() => setGrowthSaved(false), 2000);
    return () => window.clearTimeout(timer);
  }, [growthSaved,path]);
  const linkNavigation = useRef<'keyboard' | 'pointer' | 'tab-forward' | 'tab-back' | undefined>(undefined);
  const pendingFocus = useRef<Element | null>(null);
  const tabSlide = useRef<ReturnType<typeof slideToLink>>(undefined);
  useLayoutEffect(() => {
    if (entryPath.current !== path) entryPath.current = undefined;
    const slide = tabSlide.current;
    if (slide) {
      tabSlide.current = undefined;
      if (slide.motion.playState === 'finished') slide.clear();
      else slide.motion.onfinish = slide.clear;
    }
    const main = document.getElementById('main');
    pendingFocus.current = null;
    if (!linkNavigation.current) {
      main?.removeAttribute('data-navigated');
      return;
    }
    main?.setAttribute('data-navigated', linkNavigation.current);
    if (linkNavigation.current === 'keyboard') {
      if (usesLearningRecords(path) && recordsReady !== true) pendingFocus.current = document.activeElement;
      else main?.focus({ preventScroll: true });
    }
    linkNavigation.current = undefined;
    scrollTo(0, 0);
  }, [path, pageSearch]);
  useLayoutEffect(() => {
    if (!pendingFocus.current || recordsReady !== true && !error) return;
    // The first Tab should reach the first control. Leave any newer focus choice intact.
    if (document.activeElement === pendingFocus.current || document.activeElement === document.body)
      document.getElementById('main')?.focus({ preventScroll: true });
    pendingFocus.current = null;
  }, [recordsReady, error]);
  useEffect(() => {
    if (!ready || path !== '/settings' || !['#mcp', '#github-identity'].includes(location.hash)) return;
    if (document.documentElement.hasAttribute('data-update-reload')) return;
    const section = location.hash.slice(1);
    const locate = () => { const target = document.getElementById(section); target?.scrollIntoView(); return !!target; };
    if (locate()) return;
    // Retry fragment scrolling after the lazy card mounts.
    const observer = new MutationObserver(() => { if (locate()) observer.disconnect(); });
    observer.observe(document.getElementById('main')!, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [path, ready]);
  const lookupQuery = new URLSearchParams(pageSearch).get('q') ?? '';
  const [starting, setStarting] = useState(false);
  const [offlineSnapshot, setOfflineSnapshot] = useState<{ profileId: string; groups: Set<string> }>();
  const [installedGroups, setInstalledGroups] = useState<Set<string>>(new Set());
  const { candidate: update, checkState: updateCheck, check: checkForUpdates, applied: updateApplied } = useAppUpdate(ready, !!error);
  const [dismissedUpdate, setDismissedUpdate] = useState<ServiceWorker | null>(null);
  const [confirmUpdate, setConfirmUpdate] = useState<UpdateCandidate | null>(null);
  const [applyError, setApplyError] = useState<'blocked' | 'failed' | 'unsaved' | null>(null);
  const [applyingUpdate, setApplyingUpdate] = useState(false);
  const activation = useRef<AbortController | null>(null);
  const prepareEditorUpdate = useRef<(signal: AbortSignal) => Promise<boolean>>(null);
  const updateDialog = useRef<HTMLDialogElement>(null), updateCancel = useRef<HTMLButtonElement>(null), updateTrigger = useRef<HTMLButtonElement | null>(null);
  const updateBusy = updateCheck === 'checking' || updateCheck === 'preparing';
  const sessionId = learningRoute(path) ? path.slice(7) : undefined;
  const [archivedLearning, setArchivedLearning] = useState<string>();
  const learningKey = sessionId ? `${activeProfile}:${sessionId}` : undefined;
  const blocksUpdateHere = !!learningKey && archivedLearning !== learningKey;
  const loadRevision = useRef(0), localPreferenceRevision = useRef(0);
  const observedPracticeRevision = useRef(0), observedSettingsRevision = useRef(0);
  const todayPreview = useRef<AbortController | null>(null);
  function prepareToday(profileId: string) {
    todayPreview.current?.abort();
    const visit = todayPreview.current = new AbortController();
    return Promise.all([prepareTodaySections(), loadTodayArt().then(module => module.preloadTodayArt(profileId, visit.signal))]);
  }
  const canLeave = () => (learning.current?.confirmLeave() ?? true)
    && (confirmWritingLeave.current?.() ?? true) && (confirmTreeLeave.current?.() ?? true);
  async function load(rejectFailure = false, retryRecords = true): Promise<void> {
    const current = ++loadRevision.current, preferencesAtStart = localPreferenceRevision.current;
    const practiceAtStart = observedPracticeRevision.current, settingsAtStart = observedSettingsRevision.current;
    const projectionFailed = (cause: unknown): undefined => {
      if (current === loadRevision.current) setError('merge');
      if (rejectFailure) throw new Error('SYNC_APPLY_FAILED', { cause });
    };
    setError('');
    try {
      // Reopen IndexedDB after a transient failure.
      await db.open();
      const profile = await db.transaction('rw', profiles, settings, async () => {
        const selected = (await settings.get('activeProfile'))?.value;
        let profile = selected ? await profiles.get(selected) : undefined;
        profile ??= await profiles.toCollection().first();
        if (!profile) {
          profile = { id: 'local-guest', name: 'Local profile', createdAt: new Date().toISOString() };
          await profiles.add(profile);
          const choice = localeSchema.safeParse((await settings.get('initialLocale'))?.value);
          if (choice.success) {
            await settings.put({ key: 'profile:local-guest:locale', value: choice.data });
            await settings.delete('initialLocale');
          }
        }
        if (selected !== profile.id) await settings.put({ key: 'activeProfile', value: profile.id });
        return profile;
      });
      const profileId = profile.id;
      await bootstrapSyncEvents(profileId).catch(projectionFailed);
      await purgeDeletedRecords(profileId);
      // Retry a handoff deferred while this browser was still editing the session.
      const skippedConflicts = await countSyncEvents(profileId, 'practice_part')
        ? await (await import('../data/practiceSync')).applyPracticeUpdates(profileId).catch(projectionFailed) : undefined;
      const readLearning = usesLearningRecords(currentPath.current);
      const revision = learningRevision.current;
      const todayLookups = currentPath.current === '/today' && !firstEntry
        ? prepareToday(profileId).catch(() => undefined) : undefined;
      const [all, answers, available, context, clock, events] = await Promise.all([
        readLearning ? sessions.where('profileId').equals(profileId).toArray() : [],
        readLearning ? attempts.where('profileId').equals(profileId).toArray() : [],
        readLearning ? cataloguePacks(profileId, catalogue.length > 0) : [],
        projectPreferences(profileId).then(async snapshot => {
          // Remote writing heads land with the same merge that projects preferences.
          await applyPendingWriting(profileId).catch(projectionFailed);
          const language = localeSchema.safeParse(snapshot.values.get('locale'));
          const nextLocale = language.success && !snapshot.followBrowser ? language.data : initialLocale();
          await Promise.all([loadUiLocale(nextLocale), loadInstructionLocale(nextLocale)]);
          return { ...snapshot, nextLocale };
        }),
        syncClocks.get(profileId), readLearning ? readLearningSnapshot(profileId) : [],
        todayLookups,
      ]);
      if (current !== loadRevision.current) return;
      const importedLessons = available.flatMap(pack => pack.lessons);
      const { preferences: storedPreferences, values: savedValues, nextLocale } = context;
      const firstPath = firstEntry && (location.pathname === '/' || location.pathname === '/introduction') && !storedPreferences?.completed && !all.length
        ? !storedPreferences && !welcomeSeen() ? '/introduction' : '/start' : undefined;
      if (firstPath === '/introduction' && location.pathname === '/') { replacePageHistory(null, firstPath); prepareDailyQuote(); }
      if (firstEntry && !firstPath && location.pathname === '/') prepareDailyQuote('/today');
      const [effective, projected] = await Promise.all([
        mergeLearningRecords(readLearning ? [...catalogue, ...importedLessons] : [], all, answers, events, skippedConflicts),
        Array.isArray(events) ? all : withSubmissionState(profileId, all, events.merged.deletedRecords),
        firstEntry && !firstPath && currentPath.current === '/today' && prepareToday(profileId).catch(() => undefined),
        currentPath.current === '/today' && (catalogue.length || importedLessons.length) && loadCatalogue().catch(() => undefined),
        firstPath === '/introduction' && preloadPublicPage(firstPath).catch(() => { /* The page boundary offers retry. */ }),
      ]);
      const logicalProfileId = clock?.logicalProfileId ?? profileId;
      if (current !== loadRevision.current || (firstPath === '/introduction' && location.pathname !== firstPath)) return;
      // Give pending answers time to save before checking for unsaved work.
      if (currentProfile.current !== profileId && learning.current) {
        await untilAborted(AbortSignal.timeout(2000), learning.current.pendingAnswers).catch(() => {});
        if (current !== loadRevision.current) return;
      }
      // Prefer local saves over older snapshots.
      if (preferencesAtStart !== localPreferenceRevision.current) return load(rejectFailure);
      // A write can finish before the live queries start. Retry once, even if a lease keeps changing.
      if (readLearning && retryRecords && revision !== learningRevision.current && usesLearningRecords(currentPath.current)) {
        return load(rejectFailure, false);
      }
      // Other tabs can change profiles without going through the navigation handler.
      if (currentProfile.current !== profileId && canReplaceGrowth.current?.() === false) {
        setGrowthProfileChanged(true);
        return;
      }
      setGrowthProfileChanged(false);
      if (currentProfile.current !== profileId && !canLeave()) return;
      if (readLearning) setLearningData({
        profileId, logicalId: logicalProfileId, revision,
        history: projected.sort((a, b) => compareTimestamps(b.startedAt, a.startedAt)), records: effective.records, historyRecords: effective.historyRecords,
        summaries: effective.summaries, remoteActivity: effective.activity, syncedAnswers: effective.answers,
        unavailableSummaries: effective.unavailable, summaryConflicts: effective.conflicting.size, timingRows: effective.timingRows,
        communityLessons: importedLessons, localCorpus: available.some(pack => !!pack.corpus?.records.length),
        localSpoken: available.some(pack => !!pack.spoken?.records.length),
      });
      else setLearningData(previous => previous.profileId === profileId && previous.logicalId === logicalProfileId ? previous : emptyLearning);
      // A live update can arrive while history is still loading.
      if (currentProfile.current !== profileId || practiceAtStart === observedPracticeRevision.current) {
        setPracticeSelections({ reading: readPracticeSelection(savedValues.get('readingPractice')), listening: readPracticeSelection(savedValues.get('listeningPractice')) });
      }
      setPageSearch(searchForProfile(profileId));
      currentProfile.current = profileId; setSelectedProfile(profile);
      setLogicalProfile(logicalProfileId);
      firstEntry = false;
      if (firstPath) { if (location.pathname !== firstPath) replacePageHistory(null, firstPath); setPath(firstPath); }
      else if (location.pathname === '/') { replacePageHistory(null, '/today'); setPath('/today'); }
      setSavedLocale(nextLocale);
      setSavedFollowBrowser(context.followBrowser);
      if (activeProfile !== profileId || settingsAtStart === observedSettingsRevision.current) {
        setPreferences(storedPreferences ? preferencesSchema.parse(storedPreferences) : undefined);
        setPalette(paletteId(savedValues.get('palette')));
        setTheme(appearanceMode(savedValues.get('theme')));
        setOnlineDictionary(defaultOnlineDictionary(savedValues.get('onlineDictionary')));
      }
      const desktopDisplay = savedValues.get('desktopNavDisplay');
      const mobileDisplay = savedValues.get('mobileNavDisplay');
      setDesktopNavDisplay(navDisplay(desktopDisplay) ? desktopDisplay : 'text');
      setMobileNavDisplay(navDisplay(mobileDisplay) ? mobileDisplay : 'both');
      setReady(true);
    } catch (cause) {
      if (rejectFailure && cause instanceof Error && cause.message === 'SYNC_APPLY_FAILED') throw cause;
      if (current === loadRevision.current) {
        setError('read');
        // Do not unmount an editor while it may still hold the only copy of a draft.
        if (!confirmTreeLeave.current && !confirmWritingLeave.current && !learning.current && !canReplaceGrowth.current) setReady(false);
      }
      if (rejectFailure) throw cause;
    }
  }
  const syncLoad = useRef(load); syncLoad.current = load;
  const refreshHistory = useCallback(() => syncLoad.current(), []);
  useEffect(() => {
    const summary = githubSession.summary;
    return ready && githubSession.status === 'ready' && summary?.account ? startSyncSchedule(activeProfile, () => syncLoad.current(true), summary, githubSession.refresh) : undefined;
  }, [activeProfile, ready, githubSession.status, githubSession.summary, githubSession.refresh]);
  const navigationSearch = useEffectEvent(() => searchForProfile(selectedProfile?.id));
  useEffect(() => {
    initializePageHistory();
    let writingEntry: ViewTransition | undefined;
    let writingSlide: ReturnType<typeof slideToLink>;
    const cancelSlide = () => {
      writingSlide?.clear();
      writingSlide = undefined;
    };
    let navigation = 0;
    const navigate = (event?: PopStateEvent) => {
      if (event) {
        cancelSlide();
        tabSlide.current?.clear();
        tabSlide.current = undefined;
      }
      if (event && !acceptPageHistory(() => (route() === currentPath.current && location.search === currentPageSearch.current) || canLeave())) return;
      practicePreviews.cancel();
      practiceRequest.current++;
      const next = route();
      const changed = next !== currentPath.current;
      if (changed) prepareTab(next);
      // Verify once per visit while the page modules load. OfflineInstall handles errors and retries.
      const check = changed && next === '/library' ? loadRuntimeResources('verify') : undefined;
      void check?.catch(() => {});
      const revision = ++navigation;
      writingEntry?.skipTransition();
      writingEntry = undefined;
      writingReady.current?.();
      if (event) linkNavigation.current = undefined;
      if (next !== currentPath.current && learningRoute(currentPath.current)) setReady(false);
      const commit = () => startNavigation(() => {
        if (changed) setLibraryCheck(check);
        // A quick return can keep Today mounted while another page is loading.
        if (next === '/today') setTodayDate(localDay(new Date()));
        setPath(next); setPageSearch(navigationSearch());
      });
      if (next !== '/writing' || next === currentPath.current || !document.startViewTransition ||
          linkNavigation.current === 'keyboard' || matchMedia('(prefers-reduced-motion: reduce)').matches ||
          !CSS.supports('selector(:active-view-transition-type(writing-entry))') || document.visibilityState !== 'visible') {
        commit();
        return;
      }
      writingEntry = document.startViewTransition({ types: ['writing-entry'], update: () => new Promise<void>(resolve => {
        if (revision !== navigation) { resolve(); return; }
        const done = () => {
          clearTimeout(timeout);
          writingReady.current = undefined;
          resolve();
        };
        // A failed editor import must still leave the destination reachable.
        const timeout = window.setTimeout(done, 2500);
        writingReady.current = done;
        commit();
      }) });
      void writingEntry.finished.catch(() => {});
    };
    const click = async (event: MouseEvent) => {
      if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !(event.target instanceof Element)) return;
      const anchor = event.target.closest<HTMLAnchorElement>('a[href^="/"]');
      if (!anchor || anchor.target || anchor.hasAttribute('download')) return;
      const url = new URL(anchor.href);
      if (url.origin !== location.origin || !pageRoute(url.pathname) || url.hash) return;
      event.preventDefault();
      const keyboard = keyboardClick(event);
      if (writingSlide && !keyboard && url.pathname === '/writing') return;
      if (url.pathname === location.pathname && url.search === location.search) { cancelSlide(); return; }
      if (!keyboard && url.pathname === '/writing') {
        const slide = slideToLink(anchor);
        if (slide) {
          const address = location.href;
          writingSlide = slide;
          void loadWriting().catch(() => {});
          void preloadWritingEditor(currentProfile.current).catch(() => {});
          try { await slide.motion.finished; } catch {
            if (writingSlide === slide) writingSlide = undefined;
            return;
          }
          if (writingSlide !== slide) return;
          if (!anchor.isConnected || location.href !== address) { cancelSlide(); return; }
        }
      }
      if (!canLeave()) { cancelSlide(); return; }
      const tab = !keyboard && anchor.parentElement?.matches('#root > .mobile-nav, #root > header > .desktop-nav');
      // Start the highlight before React renders a potentially lazy destination.
      const slide = tab && url.pathname !== '/writing' ? slideToLink(anchor) : undefined;
      if (url.pathname !== '/writing') cancelSlide();
      else writingSlide = undefined;
      if (!slide) tabSlide.current?.clear();
      tabSlide.current = slide;
      linkNavigation.current = keyboard ? 'keyboard' : slide ? (slide.forward ? 'tab-forward' : 'tab-back') : 'pointer';
      pushPageHistory(null, url.pathname + url.search);
      navigate();
    };
    const press = (event: PointerEvent) => {
      if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !(event.target instanceof Element)) return;
      const tab = event.target.closest<HTMLAnchorElement>('.desktop-nav a[href],.mobile-nav a[href]');
      if (tab && tab.pathname !== currentPath.current) prepareTab(tab.pathname);
    };
    const network = () => setOnline(navigator.onLine);
    network();
    document.addEventListener('pointerdown', press);
    document.addEventListener('click', click); addEventListener('popstate', navigate); addEventListener('online', network); addEventListener('offline', network);
    return () => {
      navigation++;
      cancelSlide();
      writingEntry?.skipTransition();
      writingReady.current?.();
      document.removeEventListener('pointerdown', press);
      document.removeEventListener('click', click); removeEventListener('popstate', navigate); removeEventListener('online', network); removeEventListener('offline', network);
    };
  }, []);
  useEffect(() => {
    void load();
    return () => { todayPreview.current?.abort(); todayPreview.current = null; };
  }, [path]);
  useEffect(() => {
    if (ready && (path === '/today' || path === '/progress')) return watchPracticeChanges(history, refreshHistory, path === '/progress' ? historyRecords : undefined);
  }, [path, history, historyRecords, ready, refreshHistory]);
  useEffect(() => {
    if (!ready || path !== '/today') return;
    // A change in another tab invalidates previews without reloading the material catalogue.
    const keys = ['readingPractice', 'listeningPractice'].map(key => `profile:${activeProfile}:${key}`);
    const observer = liveQuery(async () => {
      const [reading, listening] = await settings.bulkGet(keys);
      return { reading: readPracticeSelection(reading?.value), listening: readPracticeSelection(listening?.value) };
    }).subscribe({
      next(next) {
        if (currentProfile.current !== activeProfile) return;
        observedPracticeRevision.current++;
        setPracticeSelections(previous => JSON.stringify(previous) === JSON.stringify(next) ? previous : next);
      },
      error() { setError('read'); },
    });
    return () => observer.unsubscribe();
  }, [activeProfile, path, ready]);
  useEffect(() => {
    if (!ready || !['/today','/progress','/settings/growth'].includes(path)) return;
    let last: string | undefined;
    const observer = liveQuery(async () => {
      const packs = path === '/today' ? (await practiceInventory(activeProfile)).hashes : [];
      const ids = await db.transaction('r', [sessions, attempts, db.table('syncEvents')], () => Promise.all([
        path !== '/settings/growth' && sessions.where('profileId').equals(activeProfile).primaryKeys(),
        attempts.where('profileId').equals(activeProfile).primaryKeys(),
        ...learningEventTypes.concat('practice_part').map(type =>
          db.table('syncEvents').where('[profileId+type]').equals([activeProfile, type]).primaryKeys()),
      ]));
      return JSON.stringify([packs, ids]);
    }).subscribe({ next(value) {
      const changed = last === undefined ? recordsReady && learningData.revision !== learningRevision.current : value !== last;
      if (changed) void syncLoad.current();
      last = value;
    }, error() { setError('read'); } });
    return () => observer.unsubscribe();
  }, [activeProfile, path, ready]);
  useEffect(() => {
    if (!ready) return;
    const prefix = `profile:${activeProfile}:`;
    const observer = liveQuery(async () => {
      const [selected, theme, palette, dictionary] = await settings.bulkGet([
        'activeProfile', prefix + 'theme', prefix + 'palette', prefix + 'onlineDictionary',
      ]);
      return {
        profile: await profiles.get(activeProfile), selected: selected?.value,
        theme: appearanceMode(theme?.value), palette: paletteId(palette?.value),
        dictionary: defaultOnlineDictionary(dictionary?.value),
        linked: localWriting && !!await readSyncAccount(activeProfile),
      };
    }).subscribe({ next({ profile, selected, theme, palette, dictionary, linked }) {
      if (currentProfile.current !== activeProfile) return;
      if (!profile || selected !== activeProfile) void syncLoad.current();
      else {
        setGrowthProfileChanged(false);
        observedSettingsRevision.current++;
        const next = preferencesSchema.optional().safeParse(profile.preferences);
        if (next.success) setPreferences(previous => JSON.stringify(previous) === JSON.stringify(next.data) ? previous : next.data);
        else setError('read');
        setTheme(theme); setPalette(palette); setOnlineDictionary(dictionary);
        if (linked) setWritingLinked(true);
      }
    }, error() { setError('read'); } });
    return () => observer.unsubscribe();
  }, [activeProfile, ready, localWriting]);
  // Only scan installed packages for pages that consume them. Library verifies its own first read.
  const treeGroups = path === '/library/trees';
  const needsGroups = treeGroups || path === '/today' && (catalogue.length || communityLessons.length);
  const hasProgressSummaries = !!(summaries.length || unavailableSummaries.length || summaryConflicts);
  const historyResources = path === '/progress' && (history.length > 0 || hasProgressSummaries);
  const inventory = historyResources ? 'all' : needsGroups ? 'groups' : 'idle';
  const watchResources = inventory !== 'idle' || !!offlineSnapshot;
  useEffect(() => {
    if (!watchResources) return;
    let stopRead: (() => void) | undefined;
    const refresh = () => {
      stopRead?.();
      stopRead = readWithReconnect(() => Promise.all([
        installedOfflineGroups(treeGroups ? 'if-stored' : 'always'),
        inventory === 'groups' ? undefined : installedSourcePacks(activeProfile),
      ]), ([groups, sources]) => {
        setInstalledGroups(groups);
        if (sources) setOfflineSnapshot({ profileId: activeProfile, groups: new Set([...groups, ...sources]) });
      }, () => setOfflineSnapshot(undefined));
    };
    if (inventory !== 'idle') refresh();
    // Keep the last verified Library list across navigation. A background
    // install invalidates it without rescanning banks on unrelated pages.
    const changed = () => {
      if (inventory === 'idle' || inventory === 'groups') setOfflineSnapshot(undefined);
      if (inventory !== 'idle') refresh();
    };
    const stop = watchResourceChanges(changed);
    return () => { stop(); stopRead?.(); };
  }, [activeProfile, inventory, watchResources, treeGroups]);
  useLayoutEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = localeDirection(locale);
  }, [locale]);
  useLayoutEffect(() => {
    if (!desktopNavDisplay || !mobileNavDisplay) return;
    // Setup previews stay local until the learner saves the step.
    applyInterfaceDisplay(savedLocale, desktopNavDisplay, mobileNavDisplay, savedFollowBrowser);
    delete document.documentElement.dataset.localePending;
    delete document.getElementById('root')!.dataset.publicPage;
  }, [savedLocale, desktopNavDisplay, mobileNavDisplay, savedFollowBrowser]);
  useEffect(() => {
    if (!ready) return;
    // A navigation update from another tab must not cancel a pending language choice.
    let refreshRequest = 0;
    const refresh = async (event: Event): Promise<void> => {
      const browser = event.type === 'languagechange';
      if (browser && !savedFollowBrowser && !preview?.followBrowser) return;
      if (event instanceof StorageEvent && event.key !== 'lingfern-interface-v1') return;
      const request = ++refreshRequest;
      const revision = localPreferenceRevision.current;
      const next = browser ? undefined : await readInitialInterface(initialLocale());
      const language = next?.locale ?? initialLocale();
      if (language !== savedLocale) await Promise.all([loadUiLocale(language), loadInstructionLocale(language)]);
      if (request !== refreshRequest || activeProfile !== currentProfile.current) return;
      if (next && revision !== localPreferenceRevision.current) return refresh(event);
      if (next) {
        setSavedLocale(language);
        setSavedFollowBrowser(!!next.followBrowser);
        setDesktopNavDisplay(next.desktopNavDisplay);
        setMobileNavDisplay(next.mobileNavDisplay);
      } else {
        if (savedFollowBrowser) setSavedLocale(language);
        setPreviewLanguage(value => value?.followBrowser ? { ...value, locale: language } : value);
      }
    };
    const change = (event: Event) => { void refresh(event).catch(() => { /* Keep the last usable language when offline. */ }); };
    window.addEventListener('storage', change);
    window.addEventListener('languagechange', change);
    return () => {
      refreshRequest++;
      window.removeEventListener('storage', change);
      window.removeEventListener('languagechange', change);
    };
  }, [ready, savedLocale, savedFollowBrowser, preview?.followBrowser, activeProfile]);
  useLayoutEffect(() => {
    if (!theme || !palette) return;
    applyAppearance(theme, palette);
    const systemDark = matchMedia('(prefers-color-scheme: dark)');
    const syncThemeMetadata = () => {
      const dark = theme === 'dark' || (theme === 'system' && systemDark.matches);
      document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]')?.setAttribute('content', dark ? 'dark' : 'light');
      document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(document.documentElement).backgroundColor);
    };
    syncThemeMetadata();
    systemDark.addEventListener('change', syncThemeMetadata);
    return () => systemDark.removeEventListener('change', syncThemeMetadata);
  }, [theme, palette]);
  async function changeLanguage(value: string, preview = false) {
    const request = ++localeRequest.current;
    const next = value === 'browser' ? initialLocale() : localeSchema.parse(value);
    await Promise.all([loadUiLocale(next), loadInstructionLocale(next)]);
    if (request !== localeRequest.current || activeProfile !== currentProfile.current) return;
    if (preview) {
      setPreviewLanguage({ locale: next, followBrowser: value === 'browser' });
      return;
    }
    await saveLanguage(activeProfile, value);
    localPreferenceRevision.current++;
    // A newer choice can still fail to load or save.
    if (request < savedLocaleRequest.current || activeProfile !== currentProfile.current) return;
    savedLocaleRequest.current = request;
    setSavedLocale(next);
    setSavedFollowBrowser(value === 'browser');
  }
  function saveSetupStep(value: Preferences, open: boolean) {
    if (activeProfile !== currentProfile.current) return;
    localPreferenceRevision.current++;
    if (!open) { void syncLoad.current(); return; }
    setPreferences(value);
    setSavedLocale(locale);
    setSavedFollowBrowser(followBrowser);
    setPreviewLanguage(undefined);
  }
  async function setting(key: string, value: string) {
    const settingsAtStart = observedSettingsRevision.current;
    await saveSetting(activeProfile, key, value);
    localPreferenceRevision.current++;
    if (activeProfile !== currentProfile.current) return;
    if (key === 'theme' || key === 'palette' || key === 'onlineDictionary') {
      if (settingsAtStart !== observedSettingsRevision.current) return;
      if (key === 'theme') setTheme(value);
      else if (key === 'palette') setPalette(paletteId(value));
      else setOnlineDictionary(defaultOnlineDictionary(value));
    } else if (key === 'desktopNavDisplay' && navDisplay(value)) setDesktopNavDisplay(value);
    else if (key === 'mobileNavDisplay' && navDisplay(value)) setMobileNavDisplay(value);
  }
  async function enterPractice(prepare: () => Promise<Session | undefined>, fromHistory = false) {
    practicePreviews.cancel();
    const request = ++practiceRequest.current;
    setStarting(true); setError('');
    try {
      const workspace = loadLearning().catch(() => {});
      const session = await prepare();
      // Resolve the view alongside the write. Avoid briefly replacing the dialog with a suspended route.
      await workspace;
      // Retain the session after dismissal or navigation.
      if (!session || request !== practiceRequest.current || activeProfile !== currentProfile.current) { await syncLoad.current(); return; }
      if (window.history.state?.practicePreview) replacePageHistory(null, `/learn/${session.id}`); else pushPageHistory(null, `/learn/${session.id}`);
      setCombinedDetail(undefined); setPath(route()); scrollTo(0, 0);
    }
    catch (cause) {
      if (fromHistory) throw cause;
      if (request === practiceRequest.current && activeProfile === currentProfile.current) setError('save');
    } finally { setStarting(false); }
  }
  function start(selected: Lesson, source?: 'history' | 'preview') {
    const fromHistory = source === 'history';
    return enterPractice(async () => {
      if (selected.mode === 'check') throw new Error('CHECK_UNAVAILABLE');
      if (fromHistory) return practiceFromHistory(selected, activeProfile);
      const prior = individualHistory.find(s => canResume(s) && s.lesson.id === selected.id && s.lesson.mode === selected.mode && JSON.stringify(s.lesson) === JSON.stringify(selected));
      if (prior) return prior;
      // Keep the preview's exact questions, including authored fallbacks without a quantity report.
      const prepared = source === 'preview' ? selected : (await import('../core/practiceOrganization')).organizePractice(selected);
      return createSession(prepared, activeProfile);
    }, fromHistory);
  }
  async function startFromHistory(resolve: () => Promise<Lesson | undefined>) {
    // Establish click order before a summary loads or regenerates its lesson.
    const request = ++practiceRequest.current;
    const lesson = await resolve();
    if (lesson && request === practiceRequest.current && activeProfile === currentProfile.current) await start(lesson, 'history');
  }
  function startTest(test: PracticeTestPreview) {
    return enterPractice(() => openPracticeTest(test));
  }
  async function savePracticeSelection(skill: 'reading' | 'listening', value: PracticeSelection) {
    practicePreviews.cancel();
    practiceRequest.current++; setCombinedDetail(undefined); setCombinedError('');
    await saveSetting(activeProfile, `${skill}Practice`, JSON.stringify(value));
    localPreferenceRevision.current++;
    if (activeProfile !== currentProfile.current) return;
    setPracticeSelections(previous => ({ ...previous, [skill]: value }));
  }
  async function openCombined() {
    const finish = practicePreviews.begin(() => { practiceRequest.current++; setCombinedPreparing(false); });
    const request = ++practiceRequest.current;
    combinedInvoker.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setCombinedPreparing(true); setCombinedError('');
    try {
      if (combinedPracticeSession) {
        if (combinedPracticeSession.syncSessionId || combinedPracticeSession.lesson.mode === 'test') {
          pushPageHistory(null, `/learn/${combinedPracticeSession.id}`); setPath(route()); scrollTo(0, 0);
        } else {
          const { TaskDetail: View } = await import('./TaskDetail');
          if (request !== practiceRequest.current) return;
          setCombinedDetail({ View, reading: combinedPeers.find(item => item.lesson.skill === 'reading')!.lesson, listening: combinedPeers.find(item => item.lesson.skill === 'listening')!.lesson });
        }
      } else {
        const { prepareCorpusPractice } = await loadPractice();
        const isCurrent = () => request === practiceRequest.current;
        if (request !== practiceRequest.current) return;
        const [reading, { TaskDetail: View }] = await Promise.all([
          prepareCorpusPractice({ locale, profileId: activeProfile, preferences, history, records, online, isCurrent, skill: 'reading', selection: practiceSelections.reading }),
          import('./TaskDetail'),
        ]);
        if (request !== practiceRequest.current) return;
        if (!reading.lesson) { setCombinedError(practiceSelections.reading.kinds.length || practiceSelections.reading.materials.length ? 'unsuitable' : practiceSelections.reading.topics.length ? 'readingEmpty' : 'checkInsufficient'); return; }
        const listening = await prepareCorpusPractice({ locale, profileId: activeProfile, preferences, history, records, online, isCurrent, skill: 'listening', selection: practiceSelections.listening, previewRoots: new Set(reading.lesson.materials.map(material => material.rootId)) });
        if (request !== practiceRequest.current) return;
        if (!listening.lesson) { setCombinedError(practiceSelections.listening.kinds.length || practiceSelections.listening.materials.length ? 'unsuitable' : practiceSelections.listening.topics.length ? 'listeningEmpty' : 'checkInsufficient'); return; }
        setCombinedDetail({ View, reading: reading.lesson, listening: listening.lesson });
      }
    } catch { if (request === practiceRequest.current) setCombinedError('checkInsufficient'); }
    finally { finish(); if (request === practiceRequest.current) setCombinedPreparing(false); }
  }
  async function startCombinedPractice() {
    if (!combinedDetail) return;
    const { reading, listening } = combinedDetail;
    return enterPractice(async () => {
      const resume = activeCombinedPractice(history, lesson => {
        const target = lesson.skill === 'reading' ? reading : listening;
        return lesson.id === target.id && JSON.stringify(lesson) === JSON.stringify(target);
      });
      return resume?.session ?? (await createCombinedPractice(reading, listening, activeProfile))[0];
    });
  }
  useEffect(() => { if (confirmUpdate) { showModal(updateDialog.current); updateCancel.current?.focus(); } }, [confirmUpdate]);
  useLayoutEffect(() => {
    setConfirmUpdate(null); setApplyingUpdate(false); setApplyError(null);
    return () => { activation.current?.abort(); activation.current = null; };
  }, [path, pageSearch, writingProfileId]);
  function requestUpdate(trigger: HTMLButtonElement) {
    if (!update) return;
    updateTrigger.current = trigger; setApplyError(null); setConfirmUpdate(update);
  }
  function closeUpdate() {
    if (activation.current) return;
    closeModal(updateDialog.current, () => { setConfirmUpdate(null); updateTrigger.current?.focus(); });
  }
  async function applyUpdate() {
    if (!confirmUpdate || activation.current) return;
    const operation = new AbortController();
    activation.current = operation;
    setApplyError(null); setApplyingUpdate(true);
    let reloading = false;
    const address = window.location.href;
    const isCurrent = () => activation.current === operation && !operation.signal.aborted
      && window.location.href === address && currentPath.current === path && currentProfile.current === activeProfile;
    try {
      const prepare = writingPage || path === '/library/trees'
        ? async (signal: AbortSignal) => await prepareEditorUpdate.current?.(signal) ?? false
        : growthPage && canReplaceGrowth.current ? async () => canReplaceGrowth.current?.() ?? false : undefined;
      const { worker, registration } = confirmUpdate;
      const result = await activateUpdateWithSaveBarrier(navigator.serviceWorker, confirmUpdate, operation.signal,
        { prepare, isCurrent, whenIdle: activate => whenLearningIdle(() => isCurrent() && !blocksUpdateHere && activate()) });
      if (!isCurrent() || result === 'stale') return;
      if (result !== 'activated') { setApplyError(result); return; }
      const revision = await prepareUpdateReload(worker, operation.signal);
      if (!isCurrent()) return;
      if (navigator.serviceWorker.controller !== worker || registration.active !== worker || worker.state !== 'activated') {
        throw new Error('UPDATE_REPLACED');
      }
      // reload() returns before the old document goes away. Never unlock the
      // confirmation during that gap. A cancelled navigation must remain retryable.
      reloadForUpdate(revision, operation.signal);
      reloading = true;
      const timer = window.setTimeout(() => {
        if (activation.current !== operation) return;
        operation.abort();
        activation.current = null;
        setApplyingUpdate(false);
        setApplyError('failed');
      }, 15_000);
      operation.signal.addEventListener('abort', () => clearTimeout(timer), { once: true });
    } catch {
      if (isCurrent()) setApplyError('failed');
    } finally {
      if (!reloading && activation.current === operation) { operation.abort(); activation.current = null; setApplyingUpdate(false); }
    }
  }
  const catalogueLessons = useMemo(() => [...catalogue, ...communityLessons], [communityLessons]);
  const individualHistory = useMemo(() => history.filter(item => !item.practiceGroupId || item.status !== 'active'), [history]);
  const { todayReading, todayListening, combinedPractice, recommendation } = useMemo(() => {
    if (path !== '/today') return {};
    const community = new Set(communityLessons.map(lesson => lesson.communityPackageId));
    const matches = (lesson: Lesson) => (!lesson.communityPackageId || lesson.generation || community.has(lesson.communityPackageId))
      && practiceSelectionMatches(lesson, practiceSelections[lesson.skill]);
    const choose = (skill: Lesson['skill']): { session?: Session; lesson?: Lesson } => {
      const session = activeCorpusPractice(individualHistory, activeProfile, skill, matches);
      if (session) return { session };
      const { topics, kinds, materials } = practiceSelections[skill];
      if (topics.length || kinds.length || materials.length) return {};
      return selectPractice(catalogue, individualHistory, records, skill,
        lesson => skill === 'reading' || online || installedGroups.has(`audio-${lesson.targetLevel.toLowerCase()}`),
        new Date(), preferences, summaries) ?? {};
    };
    const todayReading = choose('reading'), todayListening = choose('listening');
    const combinedPractice = activeCombinedPractice(history, matches);
    const recommendation = ([
      { skill: 'reading', progress: practiceCardProgress(todayReading.session ? [todayReading.session] : [], historyRecords) },
      { skill: 'listening', progress: practiceCardProgress(todayListening.session ? [todayListening.session] : [], historyRecords) },
      { skill: 'combined', progress: practiceCardProgress(combinedPractice?.peers ?? [], historyRecords) },
    ] as const).filter(item => item.progress.lastActivityAt).sort((a, b) => Date.parse(b.progress.lastActivityAt!) - Date.parse(a.progress.lastActivityAt!))[0]?.skill;
    return { todayReading, todayListening, combinedPractice, recommendation };
  }, [path, history, individualHistory, records, historyRecords, preferences, summaries, online, installedGroups, communityLessons, activeProfile, practiceSelections, todayDate]);
  const combinedPracticeSession = combinedPractice?.session;
  const combinedPeers = combinedPractice?.peers ?? [];
  const combinedTest = useMemo(() => combinedDetail && previewPracticeTest(history, activeProfile, combinedDetail.reading, combinedDetail.listening), [combinedDetail, history, activeProfile]);
  async function restartSelected(session: Session, responses: string) {
    try { await restartPractice(activeProfile, session.id, session.practiceGroupId ? combinedPeers : [session], responses); }
    catch (error) {
      if (error instanceof Error && error.message === 'CONFLICT') await load(true);
      throw error;
    }
    setCombinedDetail(undefined); setCombinedError('');
    await load();
  }
  const navLabels = { ...t, writing: messages('writing')[locale].title };
  const growthEntries = useCallback(() => [...progressRecords([], history, records, summaries).valid, ...remoteActivity], [history, records, summaries, remoteActivity]);
  const todayEntries = useMemo(() => path === '/today' ? growthEntries() : [], [path, growthEntries]);
  const activeNav = missing ? '' : path === '/progress' ? 'today' : path.split('/')[1];
  const introducing = path === '/introduction';
  const [entryDataReady, setEntryDataReady] = useState(false);
  const markEntryRead = useCallback(() => setEntryDataReady(true), []);
  const quoteAtEntry = directEntry && !initialPage && path === '/today' && matchMedia('(max-width:767px)').matches;
  const onEntryRead = directEntry && (quoteAtEntry || sessionId || path === '/library/saved' || path === '/library/history') ? markEntryRead : undefined;
  const initialRead = !initialPage && directEntry && !missing && !error && (loaded === undefined || ready && !!onEntryRead && !entryDataReady);
  const [slowInitialRead, setSlowInitialRead] = useState(false);
  // The address changes before Welcome finishes loading. Keep the placeholder
  // Today navigation out of the page if another update renders in between.
  const choosingRoot = !initialPage && (location.pathname === '/' || metadataPath === '/');
  useEffect(() => {
    if (!initialRead || choosingRoot) return;
    // Keep navigation available if the initial reads stall.
    const timer = setTimeout(() => setSlowInitialRead(true), 120);
    return () => clearTimeout(timer);
  }, [initialRead, choosingRoot]);
  const entryPending = initialRead && (choosingRoot || !slowInitialRead);
  const pageReady = ready && (recordsReady === true || !usesLearningRecords(path)) || initialPage?.path === path;
  const hideShell = introducing || choosingRoot || writingPage;
  const showMobileNav = !hideShell && !sessionId && path !== '/start';
  useLayoutEffect(watchNavigationHeight, [hideShell, showMobileNav]);
  const status = <PageStatus online={online} locale={locale} navigating={navigating} updated={updateApplied && path !== '/settings'}/>;
  if (choosingRoot && initialRead && !update) return <><p className="sr-only" role="status">{t.loading}</p>{status}</>;
  const preferenceFeedback = { saveError: firstRunCopy[locale].error, retry: t.retry };
  const settingsPage = (introducing || path === '/settings') && <section className="settings-page">
        {introducing ? <div className="preview-title">{t.settings}</div> : <h1>{t.settings}</h1>}
        {growthSaved && <div className="service-toast" role="status">{messages('writing')[locale].saved}</div>}
        <section key={activeProfile} className="settings-preferences settings-group" aria-labelledby="settings-preferences-title">
          <h2 id="settings-preferences-title">{t.preferences}</h2>
          <div className="settings-group-list">
            <div className="settings-language settings-card"><PreferencePicker {...preferenceFeedback} label={t.language} value={followBrowser ? 'browser' : locale} options={languageChoices(locale)} onSave={changeLanguage}/></div>
            <div className="settings-appearance settings-card">
              <PreferencePicker {...preferenceFeedback} label={t.theme} value={theme ?? 'system'} options={[{ value: 'system', label: t.system }, { value: 'light', label: t.light }, { value: 'dark', label: t.dark }]} onSave={value => setting('theme', value)}/>
              <PreferencePicker {...preferenceFeedback} label={t.palette} value={palette ?? 'basic'} options={paletteOrder.map(value => ({ value, label: t.paletteNames[paletteIds.indexOf(value)], palette: value }))} onSave={value => setting('palette', value)}/>
              <PreferencePicker {...preferenceFeedback} label={t.desktopNavDisplay} value={desktopNavDisplay ?? 'text'} options={[{ value: 'text', label: t.navText }, { value: 'icon', label: t.navIcons }, { value: 'both', label: t.navBoth }]} onSave={value => setting('desktopNavDisplay', value)}/>
              <PreferencePicker {...preferenceFeedback} label={t.mobileNavDisplay} value={mobileNavDisplay ?? 'both'} options={[{ value: 'text', label: t.navText }, { value: 'icon', label: t.navIcons }, { value: 'both', label: t.navBoth }]} onSave={value => setting('mobileNavDisplay', value)}/>
            </div>
            <div className="settings-dictionary-row settings-card">
              <PreferencePicker {...preferenceFeedback} label={t.defaultOnlineDictionary} description={t.onlineLookupPrivacy} value={onlineDictionary} options={onlineDictionaries.map(dictionary => ({ value: dictionary.id, label: dictionary.shortName }))} onSave={value => setting('onlineDictionary', value)}/>
            </div>
            <SettingsEntry id="growth" className="growth-custom" href="/settings/growth" title={messages('growth')[locale].setting}/>
            <SettingsEntry className="settings-start-link" href="/start" title={firstRunCopy[locale].edit}/>
          </div>
        </section>
        <div className="settings-data settings-service-groups">
          <PageBoundary locale={locale}><section className="github-identity" id="github-identity">
            <h2>{messages('githubIdentity')[locale].title}</h2>
            <Suspense fallback={<span className="github-status" role="status" data-connect-pending={githubSession.status === 'ready' && !githubSession.summary?.account || undefined}>
              <span className="github-status-dot" aria-hidden="true"/>{messages('githubIdentity')[locale].loading}
            </span>}>
              <GithubIdentity session={githubSession} locale={locale} profileId={logicalProfile} localProfileId={activeProfile} onProfileChange={load}/>
            </Suspense>
          </section></PageBoundary>
          <PageBoundary locale={locale}><section className="api-settings-summary mcp-settings" id="mcp" aria-labelledby="api-settings-title">
            <h2 id="api-settings-title"><SettingsEntry className="settings-assistant-link" href="/settings/assistant" title={messages('writing')[locale].assistant}/></h2>
            <Suspense fallback={<div className="settings-endpoint-pending"><span className="sr-only" role="status">{t.loading}</span></div>}>
              <ApiSettingsSummary key={activeProfile} locale={locale} profileId={activeProfile} online={online} accountId={githubSession.status === 'ready' ? githubSession.summary?.account?.id : undefined}/>
            </Suspense>
          </section></PageBoundary>
          <PageBoundary locale={locale}><Suspense fallback={null}><SyncConflicts key={activeProfile} locale={locale} profileId={activeProfile}/></Suspense></PageBoundary>
          <PageBoundary locale={locale}><Suspense fallback={<p className="sr-only" role="status">{t.loading}</p>}><ProfileBackup locale={locale} activeProfile={activeProfile} selectedProfile={selectedProfile} onProfileChange={load}/></Suspense></PageBoundary>
        </div><section className="settings-update settings-card settings-about-update" aria-label={t.softwareUpdate}>
          <button className="update-action settings-about-row settings-update-row" type="button" disabled={updateBusy} aria-disabled={updateBusy} aria-busy={updateBusy} data-update-ready={!!update} onClick={event => { if (update) requestUpdate(event.currentTarget); else void checkForUpdates(); }}>
            <span>{t.checkUpdate}</span>
            <span id="settings-update-value" className="settings-update-value" role="status" aria-live="polite" data-update-ready={!!update}>
              {updateCheck === 'preparing' && <svg className="settings-update-spinner" viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="2" opacity=".3"/><path d="M8 2a6 6 0 0 1 6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>}
              {update ? t.updateNow : updateCheck === 'idle' ? <>{updateApplied && <span>{t.updateApplied}</span>}<bdi dir="ltr">v{appVersion.split('.').slice(0, 2).join('.')}</bdi></> : t[updateStatusKeys[updateCheck]]}
            </span>
          </button>
          {path === '/settings' && <a className="settings-about-row settings-docs-link" href={docsPath(locale)}><span>{docsLabels[locale].title}</span><span dir="ltr" aria-hidden="true">→</span></a>}
          <a className="settings-about-row settings-about-link" href="/settings/about"><span>{t.about}</span><span dir="ltr" aria-hidden="true">→</span></a>
        </section>
      </section>;
  async function leaveTask() {
    if (leaving.current || learning.current && !learning.current.confirmLeave()) return;
    leaving.current = true;
    const released = learning.current?.release() ?? Promise.resolve();
    setReady(false);
    try {
      await released;
      if (currentPath.current !== path || currentProfile.current !== activeProfile) return;
      pushPageHistory(null, '/today'); setPath(route()); scrollTo(0, 0);
    } catch { setError('save'); }
    finally { leaving.current = false; }
  }
  function goToPage(target: '/today' | '/settings', keyboard: boolean) {
    prepareTab(target);
    linkNavigation.current = keyboard ? 'keyboard' : 'pointer';
    pushPageHistory(null, target);
    setPath(target); setPageSearch('');
  }
  function goToToday(keyboard: boolean) { goToPage('/today', keyboard); }
  function beginFirstRun() { try { localStorage.setItem('lingfern.onboarding.seen', '1'); } catch { /* Continue when persistent storage is unavailable. */ } pushPageHistory(null, '/start'); setPath('/start'); scrollTo(0, 0); }
  const pageError = error && <div className="error" role="alert">{error === 'read' ? t.readError : error === 'merge' ? t.mergeFailed : t.saveError} <button className="button" onClick={() => void load()}>{t.retry}</button> {lesson && <button className="button" onClick={() => setUnsavedDemo(true)}>{unsavedCopy[locale].open}</button>}</div>;
  return <>
    <a className="skip" href="#main" onClick={e => { e.preventDefault(); document.getElementById('main')?.focus(); }}>{t.skip}</a>
    {!hideShell && <header dir="ltr" className={sessionId ? 'session-header' : undefined}>
      {sessionId ? <><a className="back-button" dir={localeDirection(locale)} href="/today" aria-label={t.leave} onClick={e => { e.preventDefault(); void leaveTask(); }}><span dir="ltr" aria-hidden="true">←</span></a><span className="brand-symbol symbol" role="img" aria-label="Lingfern"/>{history.find(session => session.id === sessionId)?.lesson.mode === 'check' ? <span dir="auto">{t.independentCheck}</span> : history.find(session => session.id === sessionId)?.lesson.mode === 'test' ? <span dir="auto">{(messages('app_test')[locale])}</span> : null}</> : <>
        <HomeMark/>
        <AppNav active={activeNav} labels={navLabels} display={desktopNavDisplay} pending={!desktopNavDisplay && error !== 'read'}/>
      </>}
    </header>}
    <main id="main" tabIndex={-1} data-quote-pending={quoteAtEntry && ready && entryPending ? '' : undefined} className={missing ? 'not-found-main' : introducing ? 'welcome-main' : writingPage ? 'writing-workspace' : undefined}>
      {update && dismissedUpdate !== update.worker && path !== '/settings' && <div className="notice update-notice"><span className="update-message" role="status">{blocksUpdateHere ? t.updateAfterTask : t.updateReady}</span><div className="update-notice-actions"><button className="update-later" type="button" onClick={() => setDismissedUpdate(update.worker)}>{t.updateLater}</button>{!blocksUpdateHere && <button className="primary update-action" type="button" onClick={event => requestUpdate(event.currentTarget)}>{t.updateNow}</button>}</div></div>}
      {(!writingPage || unsavedDemo) && pageError}
      <RecipientHistories.Provider value={recipientHistories}>
      <Suspense fallback={<p className="sr-only" role="status">{t.loadingPage}</p>}><PageBoundary key={path} locale={locale}>
      {missing ? <NotFound locale={locale}/> : unsavedDemo && lesson ? <UnsavedDemo lesson={lesson} locale={locale} onClose={() => setUnsavedDemo(false)}/> : !pageReady && !writingPage ? (!error && <p className="sr-only" role="status">{t.loading}</p>) : sessionId ? <Learning ref={learning} onEntryRead={onEntryRead} onArchive={() => setArchivedLearning(learningKey)} owner={owner} key={learningKey} id={sessionId} profileId={activeProfile} locale={locale} online={online} onlineDictionary={onlineDictionary} combinedSessions={history.filter(item => item.id === sessionId || item.checkGroupId || item.practiceGroupId)}/> : introducing ? <Welcome locale={locale} profileId={activeProfile} online={online} date={todayDate} dateLabel={prerenderedDayLabel} onDayChange={setTodayDate} onContinue={beginFirstRun} settings={settingsPage}/> : path === '/start' ? <FirstRun key={activeProfile} onComplete={goToToday} profileId={activeProfile} initial={preferences} locale={locale} followBrowser={followBrowser} onLocale={value => changeLanguage(value, true)} onSaved={saveSetupStep}/> : path === '/today' ? <PracticePreviews value={practicePreviews}>
        <div className="today-home"><div className="today-layout"><section className="hero today-hero"><p className="eyebrow"><time dateTime={todayDate}>{formatCalendarDay(todayDate, locale)}</time></p><PageBoundary locale={locale}><Fern key={activeProfile} profileId={activeProfile} entries={todayEntries} locale={locale}/></PageBoundary><h1 className="sr-only">{t.today}</h1>
          <DailyQuote locale={locale} date={todayDate} onDayChange={setTodayDate} initialSelection={todayQuote.current} onSelection={selection => { todayQuote.current = selection; }} onEntryRead={onEntryRead}/>
        </section>
        <section className="practice-section" aria-labelledby="practice-section-title"><header className="practice-section-heading"><h2 id="practice-section-title">{messages('app_practice')[locale]}</h2><a className="button records-link" href="/progress">{t.progress}</a></header>
        <div className="task-grid today-grid">{(['reading', 'listening'] as const).map(skill => {
          const choice = skill === 'reading' ? todayReading : todayListening;
          return <div className={`primary-task${skill === 'reading' ? ' reading-task' : ''}`} key={skill}>
            <CorpusPractice key={`${activeProfile}:${skill}`} today={choice} selection={practiceSelections[skill]} onSelection={value => savePracticeSelection(skill, value)} preferences={preferences} skill={skill} locale={locale} profileId={activeProfile} history={history} records={records} historyRecords={historyRecords} online={online} busy={starting} recommended={recommendation === skill} onRestart={restartSelected} onStart={start} onCheck={startTest} startError={error === 'save' ? t.saveError : ''}/>
          </div>;
        })}<div className="primary-task combined-training"><PracticeCard title={training.title} locale={locale} records={historyRecords} sessions={combinedPeers} recommended={recommendation === 'combined'} busy={starting || combinedPreparing} dataSkill="combined"
          onPrepare={combinedPracticeSession ? undefined : () => void loadPractice().then(module => module.warmPracticeCode('combined', preferences)).catch(() => {})}
          onStart={() => void openCombined()} onRestart={combinedPracticeSession ? responses => restartSelected(combinedPracticeSession, responses) : undefined}>
          {(['reading', 'listening'] as const).map(skill => <PracticeOptions history={history} records={records} key={`${activeProfile}:${skill}`} locale={locale} profileId={activeProfile} skill={skill} preferences={preferences} value={practiceSelections[skill]} disabled={starting || combinedPreparing} onChange={value => savePracticeSelection(skill, value)}/>) }
        </PracticeCard>{combinedError && <p className="practice-status" role="status">{combinedError} <a href="/library">{t.library}</a></p>}</div></div></section></div>
        </div>
        
        {(communityLessons.length > 0 || catalogue.length > 0) && <TaskCatalogue selections={practiceSelections} onSelection={savePracticeSelection} preferences={preferences} key={activeProfile} startError={error === 'save' ? t.saveError : ''} profileId={activeProfile} locale={locale} lessons={catalogueLessons} history={history} records={records} historyRecords={historyRecords} online={online} installedGroups={installedGroups} localCorpus={localCorpus} localSpoken={localSpoken} busy={starting} onStart={start}/>}
        {combinedDetail && <combinedDetail.View key={combinedDetail.reading.id + combinedDetail.listening.id} lesson={combinedDetail.reading} additionalLesson={combinedDetail.listening} heading={training.title} locale={locale} profileId={activeProfile} action={training.start} busy={starting} onStart={startCombinedPractice} onCheck={combinedTest ? () => startTest(combinedTest) : undefined} onClose={() => { setCombinedDetail(undefined); requestAnimationFrame(() => { if (combinedInvoker.current?.isConnected && !combinedInvoker.current.matches(':disabled')) combinedInvoker.current.focus({ preventScroll: true }); }); }} startError={error === 'save' ? t.saveError : ''} available={true}/>}
      </PracticePreviews> : path === '/progress' ? <section id="today-records">
        <a className="records-back back-button" href="/today" aria-label={t.today}><span dir="ltr" aria-hidden="true">←</span></a>
        <h1>{t.progress}</h1>
        {!history.length && !historyRecords.length && !hasProgressSummaries && !timingRows.length && <p className="progress-empty">{t.empty}</p>}
        {(history.length > 0 || hasProgressSummaries) && <HistoryResources key={activeProfile} onInstalled={load} onPractice={startFromHistory} locale={locale} online={online} profileId={activeProfile} installed={offlineSnapshot?.profileId === activeProfile ? offlineSnapshot.groups : undefined}>
          <PageSection locale={locale} directEntry={directEntry}>
            <SessionHistory history={history} records={historyRecords} answers={syncedAnswers} summaries={summaries} unavailable={unavailableSummaries}
              conflicts={summaryConflicts} locale={locale} profileId={activeProfile} onChange={refreshHistory}/>
          </PageSection>
        </HistoryResources>}
        {timingRows.length > 0 && <PageSection locale={locale} directEntry={directEntry}><CompletionTiming key={activeProfile} locale={locale} profileId={activeProfile} rows={timingRows} onChange={load}/></PageSection>}
        </section> : path === '/library' ? <div className="library-page library-home"><div className="library-page-heading"><h1>{t.library}</h1><div className="library-history-entry"><a className="button records-link" href="/library/history">{lookupHistoryCopy[locale].entry}</a></div></div><section className="library-references"><h2>{t.references}</h2>{[
          { path: 'dictionary', title: t.dictionaryEntry },
          { path: 'grammar', title: t.grammar },
          { path: 'ipa', title: t.ipa },
          { path: 'trees', title: t.trees },
        ].map(reference => <a className="library-reference-tile" key={reference.path} href={`/library/${reference.path}`}>{reference.title}</a>)}</section>
        {ready && <>
          <PageSection locale={locale} directEntry={directEntry}>
            <OfflineInstall initialCheck={libraryCheck} initialInstalled={offlineSnapshot?.profileId === activeProfile ? offlineSnapshot.groups : undefined} key={activeProfile} profileId={activeProfile} locale={locale} online={online}
              onReady={(groups, installed) => { setInstalledGroups(groups); setOfflineSnapshot({ profileId: activeProfile, groups: installed }); }}/>
          </PageSection>
          <PageSection locale={locale} directEntry={directEntry}>
            <InstalledResources key={`installed:${activeProfile}`} locale={locale} profileId={activeProfile}/>
            <CommunityImport locale={locale} profileId={activeProfile} onInstalled={() => void load()}/>
          </PageSection>
        </>}
      </div>
      : path === '/library/history' ? <LookupHistory key={activeProfile} onEntryRead={onEntryRead} entryPending={entryPending} locale={locale} profileId={activeProfile}/>
      : path === '/library/dictionary' ? <div className="library-page"><Dictionary disabled={!ready} key={`${activeProfile}:${pageSearch}`} locale={locale} online={online} profileId={activeProfile} initialQuery={lookupQuery}/></div>
      : path === '/library/saved' ? <div className="library-page"><SavedWords key={activeProfile} onEntryRead={onEntryRead} entryPending={entryPending} locale={locale} profileId={activeProfile} online={online} defaultId={onlineDictionary}/></div>
      : path === '/library/ipa' ? <IpaChart disabled={!ready} key={`${activeProfile}:${pageSearch}`} locale={locale} profileId={activeProfile} initialQuery={lookupQuery} initialEntries={initialPage?.ipa} initialSounds={initialPage?.sounds}/>
      : path === '/library/grammar' ? <GrammarLookup disabled={!ready} key={`${activeProfile}:${pageSearch}`} locale={locale} online={online} profileId={activeProfile} initialQuery={lookupQuery} initialData={initialPage?.grammar} initialTranslation={initialPage?.locale === locale ? initialPage.grammarTranslation : undefined}/>
      : path === '/library/trees' ? <TreeDiagram disabled={!ready} key={`${activeProfile}:${pageSearch}`} locale={locale} profileId={activeProfile} online={online} installedGroups={installedGroups} initialQuery={lookupQuery} confirmLeave={confirmTreeLeave} prepareUpdate={prepareEditorUpdate}/>
      : writingPage ? <Writing key={writingProfileId} profileId={writingProfileId} ready={ready} locale={locale} onToday={goToToday} confirmLeave={confirmWritingLeave}
        profileError={pageError} onEntryReady={markWritingReady} prepareUpdate={prepareEditorUpdate}/>
      : path === '/settings/about' ? <About locale={locale}/>
      : growthPage ? <GrowthSettings key={activeProfile} profileId={activeProfile} locale={locale} entries={growthEntries} canReplace={canReplaceGrowth} profileChanged={growthProfileChanged} onApply={keyboard => { goToPage('/settings', keyboard); setGrowthSaved(true); }}/>
      : path === '/settings/assistant' ? <ApiSettings key={activeProfile} profileId={activeProfile} locale={locale}/>
      : path === '/settings' ? settingsPage : <NotFound locale={locale}/>}
      </PageBoundary></Suspense>
      </RecipientHistories.Provider>
    </main>
    {confirmUpdate && createPortal(<dialog ref={updateDialog} className="update-confirm-dialog" aria-labelledby="update-confirm-title" aria-describedby="update-confirm-description" onCancel={event => { event.preventDefault(); closeUpdate(); }} onClick={event => { if (isBackdropClick(event)) closeUpdate(); }}>
      <h2 id="update-confirm-title" aria-live="polite">{applyingUpdate ? t.updateApplying : t.updateConfirm}</h2><p id="update-confirm-description">{t.updateConfirmDetail}</p>
      {applyError === 'failed' && <p role="alert">{t.updateApplyFailed}</p>}
      {applyError === 'blocked' && <p className="error" role="alert">{t.updateBlocked}</p>}
      {applyError === 'unsaved' && <p className="error" role="alert">{growthPage ? t.updateAfterGrowth : writingPage ? messages('writing')[locale].saveError : messages('treeDiagram')[locale].autoSaveFailed}</p>}
      <div className="update-confirm-actions"><button className="button" ref={updateCancel} type="button" disabled={applyingUpdate} onClick={closeUpdate}>{t.updateCancel}</button><button className="primary" type="button" disabled={applyingUpdate} aria-busy={applyingUpdate} onClick={() => void applyUpdate()}>{t.updateNow}</button></div>
    </dialog>, document.body)}
    {showMobileNav && <AppNav mobile active={activeNav} labels={navLabels} display={mobileNavDisplay} pending={!mobileNavDisplay && error !== 'read'}/>}
    {status}
  </>;
}

function PageStatus({ online, locale, navigating, updated }: { online: boolean; locale: Locale; navigating: boolean; updated: boolean }) {
  const [slowNavigation, setSlowNavigation] = useState(false);
  useEffect(() => {
    if (!navigating) { setSlowNavigation(false); return; }
    // Keep fast local route changes free of a transient announcement.
    const timer = setTimeout(() => setSlowNavigation(true), 450);
    return () => clearTimeout(timer);
  }, [navigating]);
  const wasOnline = useRef(online);
  const [state, setState] = useState<'offline' | 'online' | undefined>(online ? undefined : 'offline');
  useEffect(() => {
    if (online && wasOnline.current) return;
    wasOnline.current = online;
    setState(online ? 'online' : 'offline');
    const timer = setTimeout(() => setState(undefined), 3500);
    return () => clearTimeout(timer);
  }, [online]);
  const t = copy[locale];
  const status = updated ? 'updated' : state ?? (navigating && slowNavigation ? 'loading' : undefined);
  return <div className="network-status" data-state={status} role="status" aria-live="polite" aria-atomic="true">{status && <div className="service-toast network-status-content" key={status}>
    {status !== 'loading' && <span className="network-status-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{status !== 'offline' ? <path d="m5 12 4 4L19 6"/> : <><path d="m2 2 20 20M2 8.8a16 16 0 0 1 3.7-2.4M10.7 5A16 16 0 0 1 22 8.8M5 12.5a11 11 0 0 1 4-2.2M14 10.2a11 11 0 0 1 5 2.3M8.5 16a5.5 5.5 0 0 1 7 0"/><circle cx="12" cy="20" r="1" fill="currentColor" stroke="none"/></>}</svg></span>}
    <span>{status === 'loading' ? t.loadingPage : status === 'updated' ? t.updateApplied : status === 'online' ? t.online : t.offline}</span>
  </div>}</div>;
}

function PageSection({ locale, directEntry, children }: { locale: Locale; directEntry: boolean; children: ReactNode }) {
  // During a link transition the outer Suspense keeps the previous page interactive.
  return <PageBoundary locale={locale}>{directEntry
    ? <Suspense fallback={<span className="sr-only" role="status">{copy[locale].loadingPage}</span>}>{children}</Suspense>
    : children}</PageBoundary>;
}

class PageBoundary extends Component<{ locale: Locale; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  override render() {
    const t = copy[this.props.locale];
    return this.state.failed ? <div className="error" role="alert">{t.readError} <PageRetry className="button">{t.retry}</PageRetry></div> : this.props.children;
  }
}
