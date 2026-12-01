import { appearanceMode, applyAppearance, paletteId, paletteIds, paletteOrder } from '../shared/palettes';
import { pageRoute } from '../shared/pageRoutes';
import { acceptPageHistory, initializePageHistory, pushPageHistory, replacePageHistory } from './pageHistory';
import { closeModal, isBackdropClick, showModal } from './modal';
import { Component, lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, useTransition, type ReactNode, type ComponentType, type ComponentProps } from 'react';
import { createPortal } from 'react-dom';
import { liveQuery } from 'dexie';
import { registerSW } from 'virtual:pwa-register';
import type { LearningHandle } from './Learning';
import { version as appVersion } from '../../package.json';
import { localDay } from '../core/dailyQuoteFormat';
import { communityPackageReady } from '../data/communityInstall';
import type { CompletionTime } from '../data/completionTiming';
import { attempts, bootstrapSyncEvents, communityPacks, createCombinedPractice, createSession, db, profiles, projectPreferences, saveSetting, sessions, settings, syncClocks, type Attempt, type Session } from '../data/db';
import { purgeDeletedRecords, restartPractice } from '../data/deletion';
import { installedOfflineGroups } from '../data/offline';
import { activeCombinedPractice, activeCorpusPractice, selectPractice } from '../data/practice';
import { mergeLearningRecords, progressRecords, type CompletionSummary, type ResolvedSummary } from '../data/progress';
import { installedSourcePacks } from '../data/sourcePacks';
import { readSyncEvents } from '../data/sync';
import { startSyncSchedule } from '../data/syncSchedule';
import { languageOptions, loadUiLocale, messages } from '../locales';
import { loadInstructionLocale } from '../locales/teaching';
import { asTestLesson, type Lesson, type Locale } from '../shared/content';
import { localeDirection, localeSchema } from '../shared/locale';
import { automaticPractice, practiceSelectionMatches, readPracticeSelection, type PracticeSelection } from '../shared/practiceSelection';
import { preferencesSchema, type Preferences } from '../shared/preferences';
import { CorpusPractice, prepareCorpusPractice } from './CorpusPractice';
import { DailyQuote, prepareDailyQuote, type DailyQuoteSelection } from './DailyQuote';
import { Fern } from './Fern';
import { FirstRun, firstRunCopy } from './FirstRun';
import { copy, initialLocale } from './i18n';
import { NavIcon } from './NavIcon';
import { NotFound } from './NotFound';
import { navDisplay, type InitialInterface, type NavDisplay } from './initialInterface';
import { readLookupHistory } from '../data/lookupHistory';
import { updatePageMetadata } from './pageMetadata';
import type { PublicPageState } from '../shared/prerender';
import { defaultOnlineDictionary, onlineDictionaries, type OnlineDictionaryId } from './onlineDictionaries';
import { PracticeCard, practiceCardProgress } from './PracticeCard';
import { PracticeOptions } from './PracticeOptions';
import { scrollbarVisibility } from './scrollbarVisibility';
import { activateWaitingUpdate, checkServiceWorkerUpdate } from './serviceWorkerUpdate';
import { PreferencePicker } from './SettingsPicker';
import { TaskCatalogue } from './TaskCatalogue';
import { TaskDetail } from './TaskDetail';
import { touchFeedback } from './touchFeedback';
import { useGithubSession } from './useGithubSession';
import { retryPage } from './retryPage';

const publicViews = {
  '/introduction': () => import('./Welcome').then(module => ({ default: module.Welcome })),
  '/library/ipa': () => import('./IpaChart').then(module => ({ default: module.IpaChart })),
  '/settings/about': () => import('./About').then(module => ({ default: module.About })),
  '/library/dictionary': () => import('./Dictionary').then(module => ({ default: module.Dictionary })),
  '/library/grammar': () => import('./GrammarLookup').then(module => ({ default: module.GrammarLookup })),
  '/library/trees': () => import('./TreeDiagram').then(module => ({ default: module.TreeDiagram })),
};
let Welcome: ComponentType<ComponentProps<typeof import('./Welcome').Welcome>> = lazy(publicViews['/introduction']);
let IpaChart: ComponentType<ComponentProps<typeof import('./IpaChart').IpaChart>> = lazy(publicViews['/library/ipa']);
let About: ComponentType<ComponentProps<typeof import('./About').About>> = lazy(publicViews['/settings/about']);
let Dictionary: ComponentType<ComponentProps<typeof import('./Dictionary').Dictionary>> = lazy(publicViews['/library/dictionary']);
let GrammarLookup: ComponentType<ComponentProps<typeof import('./GrammarLookup').GrammarLookup>> = lazy(publicViews['/library/grammar']);
let TreeDiagram: ComponentType<ComponentProps<typeof import('./TreeDiagram').TreeDiagram>> = lazy(publicViews['/library/trees']);
const Learning = lazy(() => import('./Learning'));
const loadGithubIdentity = () => import('./GithubIdentity').then(module => ({ default: module.GithubIdentity }));
let GithubIdentity: ComponentType<ComponentProps<typeof import('./GithubIdentity').GithubIdentity>> = lazy(loadGithubIdentity);
const loadProfileBackup = () => import('./ProfileBackup').then(module => ({ default: module.ProfileBackup }));
let ProfileBackup: ComponentType<ComponentProps<typeof import('./ProfileBackup').ProfileBackup>> = lazy(loadProfileBackup);
const SavedWords = lazy(() => import('./SavedWords').then(module => ({ default: module.SavedWords })));
const ProgressRecords = lazy(() => import('./ProgressRecords').then(module => ({ default: module.ProgressRecords })));
const CompletionTiming = lazy(() => import('./CompletionTiming').then(module => ({ default: module.CompletionTiming })));
const SessionHistory = lazy(() => import('./SessionHistory').then(module => ({ default: module.SessionHistory })));
const loadSyncConflicts = () => import('./SyncConflicts').then(module => ({ default: module.SyncConflicts }));
let SyncConflicts: ComponentType<ComponentProps<typeof import('./SyncConflicts').SyncConflicts>> = lazy(loadSyncConflicts);
const OfflineInstall = lazy(() => import('./OfflineInstall').then(module => ({ default: module.OfflineInstall })));
const CommunityImport = lazy(() => import('./CommunityImport').then(module => ({ default: module.CommunityImport })));
const InstalledResources = lazy(() => import('./CommunityImport').then(module => ({ default: module.InstalledResources })));
const LookupHistory = lazy(() => import('./LookupHistory').then(module => ({ default: module.LookupHistory })));
const UnsavedDemo: ComponentType<{ lesson: Lesson; locale: Locale; onClose: () => void }> = import.meta.env.MODE === 'test-fixtures'
  ? lazy(() => import('./UnsavedDemo').then(module => ({ default: module.UnsavedDemo })))
  : () => null;
export async function preloadPublicPage(path: string) {
  switch (path) {
    case '/introduction': {
      const [welcome, identity, backup, conflicts] = await Promise.all([publicViews[path](), loadGithubIdentity(), loadProfileBackup(), loadSyncConflicts()]);
      Welcome = welcome.default;
      GithubIdentity = identity.default; ProfileBackup = backup.default; SyncConflicts = conflicts.default;
      break;
    }
    case '/library/ipa': IpaChart = (await publicViews[path]()).default; break;
    case '/settings/about': About = (await publicViews[path]()).default; break;
    case '/library/dictionary': Dictionary = (await publicViews[path]()).default; break;
    case '/library/grammar': GrammarLookup = (await publicViews[path]()).default; break;
    case '/library/trees': TreeDiagram = (await publicViews[path]()).default; break;
    default: throw Error('PUBLIC_PAGE_MISMATCH');
  }
}

const lookupHistoryCopy = messages('lookupHistory_lookupHistoryCopy');
const unsavedCopy = messages('unsavedDemo_unsavedCopy');

const { catalogue } = import.meta.env.MODE === 'test-fixtures'
  ? await import('../../tests/fixtures/catalogue')
  : { catalogue: [] as Lesson[] };
const lesson = catalogue.find(item => item.targetLevel === 'A1' && item.skill === 'reading');
const owner = crypto.randomUUID();
let firstEntry = typeof location !== 'undefined' && location.pathname === '/';
const route = () => location.pathname === '/' ? '/today' : location.pathname;
function welcomeSeen() {
  try { return localStorage.getItem('lingfern.onboarding.seen') === '1'; }
  catch { return true; }
}

export function App({ initialPage, initialInterface }: { initialPage?: PublicPageState; initialInterface?: InitialInterface }) {
  useEffect(touchFeedback, []);
  const [path, setPath] = useState(() => initialPage?.path ?? route());
  const [navigating, startNavigation] = useTransition();
  const githubSession = useGithubSession(path === '/settings');
  const currentPath = useRef(path); currentPath.current = path;
  const learning = useRef<LearningHandle>(null), leaving = useRef(false);
  const [todayDate, setTodayDate] = useState(() => initialPage?.day ?? localDay(new Date()));
  const todayQuote = useRef<DailyQuoteSelection>(undefined);
  const [unsavedDemo, setUnsavedDemo] = useState(false);
  useEffect(() => { setUnsavedDemo(false); }, [path]);
  const [locale, setLocale] = useState<Locale>(() => initialPage ? initialPage.locale ?? 'en' : initialInterface?.locale ?? initialLocale());
  const localeRequest = useRef(0);
  const [theme, setTheme] = useState(initialInterface?.theme ?? 'system');
  const [palette, setPalette] = useState(paletteId(initialInterface?.palette));
  const [desktopNavDisplay, setDesktopNavDisplay] = useState<NavDisplay | undefined>(initialPage ? undefined : initialInterface?.desktopNavDisplay ?? 'text');
  const [mobileNavDisplay, setMobileNavDisplay] = useState<NavDisplay | undefined>(initialPage ? undefined : initialInterface?.mobileNavDisplay ?? 'both');
  useLayoutEffect(() => {
    if (!initialPage || !initialInterface) return;
    setLocale(initialInterface.locale);
    setDesktopNavDisplay(initialInterface.desktopNavDisplay); setMobileNavDisplay(initialInterface.mobileNavDisplay);
  }, [initialPage, initialInterface]);
  const [onlineDictionary, setOnlineDictionary] = useState<OnlineDictionaryId>('cambridge');
  const [preferences, setPreferences] = useState<Preferences>();
  const [activeProfile, setActiveProfile] = useState('local-guest');
  const currentProfile = useRef(activeProfile); currentProfile.current = activeProfile;
  useLayoutEffect(() => {
    if (path === '/start') return () => { localeRequest.current++; };
  }, [path, activeProfile]);
  const [logicalProfile, setLogicalProfile] = useState('local-guest');
  const [online, setOnline] = useState(() => initialPage ? true : navigator.onLine);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  const [combinedDetail, setCombinedDetail] = useState<[Lesson, Lesson]>();
  const combinedInvoker = useRef<HTMLElement | null>(null);
  const [combinedPreparing, setCombinedPreparing] = useState(false);
  const [combinedError, setCombinedError] = useState('');
  const practiceRequest = useRef(0);
  useEffect(() => {
    practiceRequest.current++;
    setCombinedPreparing(false); setCombinedDetail(undefined); setCombinedError('');
  }, [path, activeProfile]);
  const [practiceSelections, setPracticeSelections] = useState<Record<'reading' | 'listening', PracticeSelection>>({ reading: automaticPractice, listening: automaticPractice });
  const [combinedTopicsChanged, setCombinedTopicsChanged] = useState(false);
  const [history, setHistory] = useState<Session[]>([]);
  const [pageSearch, setPageSearch] = useState(initialPage ? '' : location.search);
  useEffect(scrollbarVisibility, [path, pageSearch]);
  const missing = !pageRoute(path);
  useLayoutEffect(() => {
    updatePageMetadata(path, pageSearch, locale);
    document.body.classList.toggle('not-found', missing);
  }, [path, pageSearch, locale, missing]);
  const linkNavigation = useRef<'keyboard' | 'pointer' | undefined>(undefined);
  useLayoutEffect(() => {
    if (!linkNavigation.current) return;
    const main = document.getElementById('main');
    main?.setAttribute('data-navigated', '');
    if (linkNavigation.current === 'keyboard') main?.focus({ preventScroll: true });
    linkNavigation.current = undefined;
    scrollTo(0, 0);
  }, [path, pageSearch]);
  useEffect(() => {
    if (!ready || path !== '/settings' || location.hash !== '#mcp') return;
    const locate = () => { const target = document.getElementById('mcp'); target?.scrollIntoView(); return !!target; };
    if (locate()) return;
    // Retry fragment scrolling after the lazy card mounts.
    const observer = new MutationObserver(() => { if (locate()) observer.disconnect(); });
    observer.observe(document.getElementById('main')!, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [path, ready]);
  const lookupQuery = new URLSearchParams(pageSearch).get('q') ?? '';
  const [records, setRecords] = useState<Attempt[]>([]);
  const [fernLookups, setFernLookups] = useState<number>();
  const [summaries, setSummaries] = useState<ResolvedSummary[]>([]);
  const [unavailableSummaries, setUnavailableSummaries] = useState<CompletionSummary[]>([]);
  const [timingRows, setTimingRows] = useState<CompletionTime[]>([]);
  const [summaryConflicts, setSummaryConflicts] = useState(0);
  const [communityLessons, setCommunityLessons] = useState<Lesson[]>([]);
  const [localCorpus, setLocalCorpus] = useState(false);
  const [localSpoken, setLocalSpoken] = useState(false);
  const [starting, setStarting] = useState(false);
  const [offlineSnapshot, setOfflineSnapshot] = useState<{ profileId: string; groups: Set<string> }>();
  const [installedGroups, setInstalledGroups] = useState<Set<string>>(new Set());
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [updateBlocked, setUpdateBlocked] = useState(false);
  const [updateDismissed, setUpdateDismissed] = useState(false);
  const [confirmUpdate, setConfirmUpdate] = useState(false);
  const [applyingUpdate, setApplyingUpdate] = useState(false);
  const updateDialog = useRef<HTMLDialogElement>(null), updateCancel = useRef<HTMLButtonElement>(null), updateTrigger = useRef<HTMLButtonElement | null>(null);
  const [updateCheck, setUpdateCheck] = useState<'idle' | 'checking' | 'preparing' | 'current' | 'offline' | 'unavailable' | 'failed'>('idle');
  const updateOperation = useRef<AbortController | undefined>(undefined);
  const updateBusy = updateCheck === 'checking' || updateCheck === 'preparing';
  const t = copy[locale];
  const sessionId = path.startsWith('/learn/') ? path.slice(7) : undefined;
  const loadRevision = useRef(0), localPreferenceRevision = useRef(0);
  async function load(rejectFailure = false): Promise<void> {
    const current = ++loadRevision.current, preferencesAtStart = localPreferenceRevision.current;
    let loadingProfile: string | undefined;
    setError('');
    try {
      // Reopen IndexedDB after a transient failure.
      await db.open();
      const profileId = await db.transaction('rw', profiles, settings, async () => {
        const selected = (await settings.get('activeProfile'))?.value;
        let profile = selected ? await profiles.get(selected) : undefined;
        profile ??= await profiles.toCollection().first();
        if (!profile) {
          profile = { id: 'local-guest', name: 'Local profile', createdAt: new Date().toISOString() };
          await profiles.add(profile);
        }
        if (selected !== profile.id) await settings.put({ key: 'activeProfile', value: profile.id });
        return profile.id;
      });
      loadingProfile = profileId;
      await bootstrapSyncEvents(profileId).catch(() => { if (current === loadRevision.current) setError('save'); });
      await purgeDeletedRecords(profileId);
      const [all, answers, imported, context, clock, events, lookups] = await Promise.all([
        sessions.where('profileId').equals(profileId).toArray(), attempts.where('profileId').equals(profileId).toArray(),
        communityPacks.where('profileId').equals(profileId).filter(pack => pack.state === 'ready').toArray(),
        projectPreferences(profileId).then(async snapshot => {
          const language = localeSchema.safeParse(snapshot.values.get('locale'));
          const nextLocale = language.success ? language.data : initialLocale();
          await Promise.all([loadUiLocale(nextLocale), loadInstructionLocale(nextLocale)]);
          return { ...snapshot, nextLocale };
        }),
        syncClocks.get(profileId), readSyncEvents(profileId, db, ['completion', 'completion_timing', 'deletion']),
        readLookupHistory(profileId).then(rows => rows.length).catch(() => undefined),
      ]);
      const available = (await Promise.all(imported.map(async pack => await communityPackageReady(pack) ? pack : undefined))).filter(pack => pack !== undefined);
      if (current !== loadRevision.current) return;
      const importedLessons = available.flatMap(pack => pack.lessons);
      const effective = await mergeLearningRecords([...catalogue, ...importedLessons], all, answers, events);
      const logicalProfileId = clock?.logicalProfileId ?? profileId;
      if (current !== loadRevision.current) return;
      // Prefer local saves over older snapshots.
      if (preferencesAtStart !== localPreferenceRevision.current) return load(rejectFailure);
      setCommunityLessons(importedLessons);
      setLocalCorpus(available.some(pack => !!pack.corpus?.records.length));
      setLocalSpoken(available.some(pack => !!pack.spoken?.records.length));
      setTimingRows(effective.timingRows); setSummaries(effective.summaries); setUnavailableSummaries(effective.unavailable); setSummaryConflicts(effective.conflicting.size);
      if (currentProfile.current !== profileId) setCombinedTopicsChanged(false);
      currentProfile.current = profileId; setActiveProfile(profileId);
      setLogicalProfile(logicalProfileId);
      const { preferences: storedPreferences, values: savedValues, nextLocale } = context;
      setPreferences(storedPreferences ? preferencesSchema.parse(storedPreferences) : undefined);
      const showFirstRun = firstEntry && !storedPreferences?.completed && !all.length;
      firstEntry = false;
      if (showFirstRun) { const next = !storedPreferences && !welcomeSeen() ? '/introduction' : '/start'; replacePageHistory(null, next); if (next === '/introduction') prepareDailyQuote(); setPath(next); }
      else if (location.pathname === '/') { replacePageHistory(null, '/today'); setPath('/today'); }
      setLocale(nextLocale);
      setPalette(paletteId(savedValues.get('palette')));
      setTheme(appearanceMode(savedValues.get('theme')));
      const desktopDisplay = savedValues.get('desktopNavDisplay');
      const mobileDisplay = savedValues.get('mobileNavDisplay');
      setDesktopNavDisplay(navDisplay(desktopDisplay) ? desktopDisplay : 'text');
      setMobileNavDisplay(navDisplay(mobileDisplay) ? mobileDisplay : 'both');
      setOnlineDictionary(defaultOnlineDictionary(savedValues.get('onlineDictionary')));
      setPracticeSelections({ reading: readPracticeSelection(savedValues.get('readingPractice')), listening: readPracticeSelection(savedValues.get('listeningPractice')) });
      setHistory(all.sort((a,b) => b.startedAt.localeCompare(a.startedAt))); setRecords(effective.records); setFernLookups(lookups); setReady(true);
    } catch {
      if (current === loadRevision.current) {
        setError('read');
        // Preserve the editor on same-profile refresh failures.
        if (!learning.current || loadingProfile && loadingProfile !== currentProfile.current) setReady(false);
      }
      if (rejectFailure) throw new Error('SYNC_APPLY_FAILED');
    }
  }
  const syncLoad = useRef(load); syncLoad.current = load;
  useEffect(() => {
    const summary = githubSession.summary;
    return ready && githubSession.status === 'ready' && summary?.account ? startSyncSchedule(activeProfile, () => syncLoad.current(true), summary) : undefined;
  }, [activeProfile, ready, githubSession.status, githubSession.summary]);
  useEffect(() => {
    initializePageHistory();
    const navigate = (event?: PopStateEvent) => {
      if (event && !acceptPageHistory(() => route() === currentPath.current || (learning.current?.confirmLeave() ?? true))) return;
      practiceRequest.current++;
      const next = route();
      if (event) linkNavigation.current = undefined;
      if (next !== currentPath.current && currentPath.current.startsWith('/learn/')) setReady(false);
      startNavigation(() => { setPath(next); setPageSearch(location.search); });
    };
    const click = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !(event.target instanceof Element)) return;
      const anchor = event.target.closest<HTMLAnchorElement>('a[href^="/"]');
      if (!anchor || anchor.target || anchor.hasAttribute('download')) return;
      const url = new URL(anchor.href);
      if (url.origin !== location.origin || !pageRoute(url.pathname) || url.hash) return;
      event.preventDefault();
      if (url.pathname === location.pathname && url.search === location.search) return;
      if (learning.current && !learning.current.confirmLeave()) return;
      linkNavigation.current = event.detail === 0 ? 'keyboard' : 'pointer';
      pushPageHistory(null, url.pathname + url.search);
      navigate();
    };
    const network = () => setOnline(navigator.onLine);
    network();
    document.addEventListener('click', click); addEventListener('popstate', navigate); addEventListener('online', network); addEventListener('offline', network);
    return () => { document.removeEventListener('click', click); removeEventListener('popstate', navigate); removeEventListener('online', network); removeEventListener('offline', network); };
  }, []);
  useEffect(() => { void load(); }, [path]);
  useEffect(() => {
    if (!ready) return;
    const observer = liveQuery(async () => ({ profile: await profiles.get(activeProfile), selected: (await settings.get('activeProfile'))?.value })).subscribe({ next({ profile, selected }) {
      if (!profile || selected !== activeProfile) void syncLoad.current();
    }, error() { setError('read'); } });
    return () => observer.unsubscribe();
  }, [activeProfile, ready]);
  useEffect(() => {
    registerSW({ immediate: true, onNeedRefresh: () => { updateOperation.current?.abort(); setUpdateCheck('idle'); setUpdateAvailable(true); setUpdateDismissed(false); } });
    return () => updateOperation.current?.abort();
  }, []);
  useEffect(() => {
    let live = true, revision = 0;
    const refresh = () => {
      const current = ++revision;
      void Promise.all([installedOfflineGroups(), installedSourcePacks(activeProfile)]).then(([groups, sources]) => {
        if (!live || current !== revision) return;
        setInstalledGroups(groups);
        setOfflineSnapshot({ profileId: activeProfile, groups: new Set([...groups, ...sources]) });
      }).catch(() => { if (live && current === revision) setOfflineSnapshot(undefined); });
    };
    refresh();
    const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('lingfern-resources') : undefined;
    if (channel) channel.onmessage = refresh;
    window.addEventListener('lingfern-resources-installed', refresh);
    return () => { live = false; channel?.close(); window.removeEventListener('lingfern-resources-installed', refresh); };
  }, [activeProfile]);
  useLayoutEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = localeDirection(locale);
  }, [locale]);
  useLayoutEffect(() => {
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
  async function previewFirstRunLocale(value: Locale) {
    const request = ++localeRequest.current;
    await Promise.all([loadUiLocale(value), loadInstructionLocale(value)]);
    if (request === localeRequest.current && activeProfile === currentProfile.current) setLocale(value);
  }
  async function setting(key: string, value: string) {
    const request = key === 'locale' ? ++localeRequest.current : undefined;
    if (key === 'locale') { await Promise.all([loadUiLocale(value as Locale), loadInstructionLocale(value as Locale)]); if (request !== localeRequest.current) return; }
    await saveSetting(activeProfile, key, value);
    localPreferenceRevision.current++;
    if (activeProfile !== currentProfile.current || (key === 'locale' && request !== localeRequest.current)) return;
    if (key === 'locale') setLocale(value as Locale);
    else if (key === 'theme') setTheme(value);
    else if (key === 'palette') setPalette(paletteId(value));
    else if (key === 'desktopNavDisplay' && navDisplay(value)) setDesktopNavDisplay(value);
    else if (key === 'mobileNavDisplay' && navDisplay(value)) setMobileNavDisplay(value);
    else if (key === 'onlineDictionary') setOnlineDictionary(defaultOnlineDictionary(value));
  }
  async function start(selected: Lesson) {
    const request = ++practiceRequest.current;
    setStarting(true); setError('');
    try {
      if (selected.mode === 'check') throw new Error('CHECK_UNAVAILABLE');
      const prior = individualHistory.find(s => s.status === 'active' && !s.recordsDeleted && s.lesson.id === selected.id && s.lesson.mode === selected.mode && JSON.stringify(s.lesson) === JSON.stringify(selected));
      const frozenTest = selected.mode === 'test' && history.some(s => !s.lesson.mode && s.lesson.id === selected.id && JSON.stringify(asTestLesson(s.lesson)) === JSON.stringify(selected));
      const prepared = prior || frozenTest ? selected : (await import('../core/practiceOrganization')).organizePractice(selected);
      const session = prior ?? await createSession(prepared, activeProfile);
      // Retain the session after dismissal or navigation.
      if (request !== practiceRequest.current || activeProfile !== currentProfile.current) { await syncLoad.current(); return; }
      if (window.history.state?.practicePreview) replacePageHistory(null, `/learn/${session.id}`); else pushPageHistory(null, `/learn/${session.id}`);
      setCombinedDetail(undefined); setPath(route()); scrollTo(0, 0);
    }
    catch { if (request === practiceRequest.current && activeProfile === currentProfile.current) setError('save'); } finally { setStarting(false); }
  }
  async function savePracticeSelection(skill: 'reading' | 'listening', value: PracticeSelection) {
    practiceRequest.current++; setCombinedPreparing(false); setCombinedDetail(undefined); setCombinedError('');
    await saveSetting(activeProfile, `${skill}Practice`, JSON.stringify(value));
    localPreferenceRevision.current++;
    if (activeProfile !== currentProfile.current) return;
    setPracticeSelections(previous => ({ ...previous, [skill]: value }));
    setCombinedTopicsChanged(true);
  }
  async function openCombined() {
    const request = ++practiceRequest.current;
    combinedInvoker.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setCombinedPreparing(true); setCombinedError('');
    try {
      if (combinedPracticeSession && !combinedTopicsChanged && combinedPeers.every(session => practiceSelectionMatches(session.lesson, practiceSelections[session.lesson.skill]))) {
        if (combinedPracticeSession.lesson.mode === 'test') {
          pushPageHistory(null, `/learn/${combinedPracticeSession.id}`); setPath(route()); scrollTo(0, 0);
        } else {
          setCombinedDetail([combinedPeers.find(item => item.lesson.skill === 'reading')!.lesson, combinedPeers.find(item => item.lesson.skill === 'listening')!.lesson]);
        }
      } else {
        const reading = await prepareCorpusPractice({ locale, profileId: activeProfile, preferences, history, records, online, skill: 'reading', selection: practiceSelections.reading });
        if (request !== practiceRequest.current) return;
        if (!reading.lesson) { setCombinedError(practiceSelections.reading.kinds.length || practiceSelections.reading.materials.length ? messages('practiceOptions')[locale].unsuitable : practiceSelections.reading.topics.length ? training.readingEmpty : t.checkInsufficient); return; }
        const listening = await prepareCorpusPractice({ locale, profileId: activeProfile, preferences, history, records, online, skill: 'listening', selection: practiceSelections.listening, previewRoots: new Set(reading.lesson.materials.map(material => material.rootId)) });
        if (request !== practiceRequest.current) return;
        if (!listening.lesson) { setCombinedError(practiceSelections.listening.kinds.length || practiceSelections.listening.materials.length ? messages('practiceOptions')[locale].unsuitable : practiceSelections.listening.topics.length ? training.listeningEmpty : t.checkInsufficient); return; }
        setCombinedDetail([reading.lesson, listening.lesson]);
      }
    } catch { if (request === practiceRequest.current) setCombinedError(t.checkInsufficient); }
    finally { if (request === practiceRequest.current) setCombinedPreparing(false); }
  }
  async function startCombinedPractice(test = false) {
    if (!combinedDetail) return;
    const request = ++practiceRequest.current;
    setStarting(true); setError('');
    try {
      const pair: [Lesson, Lesson] = test ? [asTestLesson(combinedDetail[0]), asTestLesson(combinedDetail[1])] : combinedDetail;
      const resume = combinedPracticeSession && combinedPracticeSession.lesson.mode === pair[0].mode && combinedPeers.every(item => pair.some(lesson => JSON.stringify(lesson) === JSON.stringify(item.lesson)));
      const destination = resume ? combinedPracticeSession! : (await createCombinedPractice(pair[0], pair[1], activeProfile))[0];
      if (request !== practiceRequest.current || activeProfile !== currentProfile.current) { await syncLoad.current(); return; }
      if (window.history.state?.practicePreview) replacePageHistory(null, `/learn/${destination.id}`); else pushPageHistory(null, `/learn/${destination.id}`);
      setCombinedDetail(undefined); setCombinedTopicsChanged(false); setPath(route()); scrollTo(0, 0);
    } catch { if (request === practiceRequest.current && activeProfile === currentProfile.current) setError('save'); } finally { setStarting(false); }
  }
  useEffect(() => { if (confirmUpdate) { showModal(updateDialog.current); updateCancel.current?.focus(); } }, [confirmUpdate]);
  function requestUpdate(trigger: HTMLButtonElement) { updateTrigger.current = trigger; setUpdateBlocked(false); setConfirmUpdate(true); }
  function closeUpdate() { if (applyingUpdate) return; closeModal(updateDialog.current, () => { setConfirmUpdate(false); updateTrigger.current?.focus(); }); }
  async function applyUpdate() {
    if (applyingUpdate) return;
    setApplyingUpdate(true);
    try {
      const current = await sessions.where('status').equals('active').toArray();
      if (sessionId || current.some(session => session.owner && session.leaseUntil > Date.now())) { setUpdateBlocked(true); return; }
      setUpdateBlocked(false); setUpdateCheck('idle');
      const registration = await navigator.serviceWorker?.getRegistration('/');
      if (!registration?.active) throw new Error('UPDATE_UNAVAILABLE');
      await activateWaitingUpdate(navigator.serviceWorker, registration);
      window.location.reload();
    } catch { setUpdateCheck('failed'); } finally { setApplyingUpdate(false); }
  }
  async function checkForUpdates() {
    if (updateOperation.current) return;
    if (!navigator.onLine) { setUpdateCheck('offline'); return; }
    const operation = new AbortController();
    updateOperation.current = operation; setUpdateCheck('checking');
    try {
      const container = navigator.serviceWorker;
      if (!container) { setUpdateCheck('unavailable'); return; }
      const existing = await container.getRegistration('/');
      if (operation.signal.aborted) return;
      if (!existing && !import.meta.env.PROD) { setUpdateCheck('unavailable'); return; }
      const registration = existing ?? await container.register('/sw.js', { scope: '/' });
      if (operation.signal.aborted) return;
      const available = await checkServiceWorkerUpdate(registration, () => setUpdateCheck('preparing'), operation.signal);
      if (operation.signal.aborted) return;
      if (available) { setUpdateAvailable(true); setUpdateDismissed(false); setUpdateCheck('idle'); }
      else setUpdateCheck('current');
    } catch (error) {
      if (!operation.signal.aborted) {
        const blocked = error instanceof DOMException && error.name === 'SecurityError';
        setUpdateCheck(!navigator.onLine ? 'offline' : blocked ? 'unavailable' : 'failed');
      }
    } finally { if (updateOperation.current === operation) updateOperation.current = undefined; }
  }
  const individualHistory = history.filter(item => !item.practiceGroupId || item.status !== 'active');
  const todayReading = selectPractice(catalogue, individualHistory, records, 'reading', undefined, new Date(), preferences, summaries);
  const todayListening = selectPractice(catalogue, individualHistory, records, 'listening', item => online || installedGroups.has(`audio-${item.targetLevel.toLowerCase()}`), new Date(), preferences, summaries);
  const combinedPractice = useMemo(() => activeCombinedPractice(history), [history]);
  const combinedPracticeSession = combinedPractice?.session;
  const training = messages('app_training')[locale];
  const combinedPeers = combinedPractice?.peers ?? [];
  const individualSessions = {
    reading: todayReading?.session ?? activeCorpusPractice(individualHistory, activeProfile, 'reading'),
    listening: todayListening?.session ?? activeCorpusPractice(individualHistory, activeProfile, 'listening'),
  };
  const recommendation = ([
    { skill: 'reading', progress: practiceCardProgress(individualSessions.reading ? [individualSessions.reading] : [], records) },
    { skill: 'listening', progress: practiceCardProgress(individualSessions.listening ? [individualSessions.listening] : [], records) },
    { skill: 'combined', progress: practiceCardProgress(combinedPeers, records) },
  ] as const).filter(item => item.progress.answered > 0).sort((a, b) => (b.progress.lastActivityAt ?? '').localeCompare(a.progress.lastActivityAt ?? ''))[0]?.skill;
  async function restartSelected(session: Session) {
    await restartPractice(activeProfile, session.id);
    setCombinedDetail(undefined); setCombinedError('');
    await load();
  }
  const nav = ['today','library','settings'] as const;
  const todayEntries = useMemo(() => path === '/today' ? progressRecords([], history, records, summaries).valid : [], [path, history, records, summaries]);
  const activeNav = path === '/progress' ? 'today' : path.startsWith('/library/') ? 'library' : path.startsWith('/settings/') ? 'settings' : path.slice(1);
  const introducing = path === '/introduction';
  const entryPending = !initialPage && location.pathname === '/' && !ready && !error;
  const pageReady = ready || initialPage?.path === path;
  const showMobileNav = !sessionId && !introducing && !entryPending && path !== '/start';
  useLayoutEffect(() => {
    const root = document.documentElement;
    const header = document.querySelector<HTMLElement>('#root>header');
    const nav = document.querySelector<HTMLElement>('#root>.mobile-nav');
    if (!header) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      root.style.setProperty('--site-header-height', `${header.offsetHeight}px`);
      if (nav) root.style.setProperty('--mobile-nav-height', `${nav.offsetHeight}px`);
    };
    const observer = new ResizeObserver(() => {
      if (!frame) frame = requestAnimationFrame(measure);
    });
    observer.observe(header, { box: 'border-box' });
    if (nav) observer.observe(nav, { box: 'border-box' });
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      root.style.removeProperty('--site-header-height');
      root.style.removeProperty('--mobile-nav-height');
    };
  }, [introducing, entryPending, showMobileNav]);
  const preferenceFeedback = { saveError: firstRunCopy[locale].error, retry: t.retry };
  const settingsPage = <section className="settings-page">
        <h1>{t.settings}</h1>
        <section key={activeProfile} className="settings-preferences settings-group" aria-labelledby="settings-preferences-title">
          <h2 id="settings-preferences-title">{t.preferences}</h2>
          <div className="settings-group-list">
            <div className="settings-language settings-card"><PreferencePicker {...preferenceFeedback} label={t.language} value={locale} options={languageOptions} onSave={value => setting('locale', value)}/></div>
            <div className="settings-appearance settings-card">
              <PreferencePicker {...preferenceFeedback} label={t.theme} value={theme} options={[{ value: 'system', label: t.system }, { value: 'light', label: t.light }, { value: 'dark', label: t.dark }]} onSave={value => setting('theme', value)}/>
              <PreferencePicker {...preferenceFeedback} label={t.palette} value={palette} options={paletteOrder.map(value => ({ value, label: t.paletteNames[paletteIds.indexOf(value)], palette: value }))} onSave={value => setting('palette', value)}/>
              <PreferencePicker {...preferenceFeedback} label={t.desktopNavDisplay} value={desktopNavDisplay ?? 'text'} options={[{ value: 'text', label: t.navText }, { value: 'icon', label: t.navIcons }, { value: 'both', label: t.navBoth }]} onSave={value => setting('desktopNavDisplay', value)}/>
              <PreferencePicker {...preferenceFeedback} label={t.mobileNavDisplay} value={mobileNavDisplay ?? 'both'} options={[{ value: 'text', label: t.navText }, { value: 'icon', label: t.navIcons }, { value: 'both', label: t.navBoth }]} onSave={value => setting('mobileNavDisplay', value)}/>
            </div>
            <div className="settings-dictionary-row settings-card">
              <PreferencePicker {...preferenceFeedback} label={t.defaultOnlineDictionary} description={t.onlineLookupPrivacy} value={onlineDictionary} options={onlineDictionaries.map(dictionary => ({ value: dictionary.id, label: dictionary.shortName }))} onSave={value => setting('onlineDictionary', value)}/>
            </div>
            <a className="setting settings-start-link settings-card" href="/start"><span>{firstRunCopy[locale].edit}</span><span dir="ltr" aria-hidden="true">→</span></a>
          </div>
        </section>
        
        
        <div className="settings-data settings-service-groups">
          <PageBoundary locale={locale}><Suspense fallback={<p className="sr-only" role="status">{t.loading}</p>}><GithubIdentity session={githubSession} locale={locale} profileId={logicalProfile} localProfileId={activeProfile} onProfileChange={load}/></Suspense></PageBoundary>
          <SyncConflicts key={activeProfile} locale={locale} profileId={activeProfile}/>
          <PageBoundary locale={locale}><Suspense fallback={<p className="sr-only" role="status">{t.loading}</p>}><ProfileBackup locale={locale} activeProfile={activeProfile} onProfileChange={load}/></Suspense></PageBoundary>
        </div><section className="settings-update settings-card settings-about-update" aria-label={t.softwareUpdate}>
          <button className="update-action settings-about-row settings-update-row" type="button" disabled={updateBusy} aria-disabled={updateBusy} aria-busy={updateBusy} data-update-ready={updateAvailable} onClick={event => { if (updateAvailable) requestUpdate(event.currentTarget); else void checkForUpdates(); }}>
            <span>{t.checkUpdate}</span>
            <span id="settings-update-value" className="settings-update-value" role="status" aria-live="polite" data-update-ready={updateAvailable && !updateBlocked}>
              {updateBusy && <svg className="settings-update-spinner" viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="2" opacity=".3"/><path d="M8 2a6 6 0 0 1 6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>}
              {updateCheck === 'checking' ? t.updateChecking : updateCheck === 'preparing' ? t.updatePreparing : updateBlocked ? t.updateBlocked : updateAvailable ? t.updateNow : updateCheck === 'current' ? t.updateCurrent : updateCheck === 'offline' ? t.updateOffline : updateCheck === 'unavailable' ? t.updateUnavailable : updateCheck === 'failed' ? t.updateFailed : `v${appVersion.split('.').slice(0, 2).join('.')}`}
            </span>
          </button>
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
  function completeFirstRun(keyboard: boolean) {
    linkNavigation.current = keyboard ? 'keyboard' : 'pointer';
    pushPageHistory(null, '/today');
    setPath('/today'); setPageSearch('');
  }
  function beginFirstRun() { try { localStorage.setItem('lingfern.onboarding.seen', '1'); } catch { /* Continue when persistent storage is unavailable. */ } pushPageHistory(null, '/start'); setPath('/start'); scrollTo(0, 0); }
  return <>
    <a className="skip" href="#main" onClick={e => { e.preventDefault(); document.getElementById('main')?.focus(); }}>{t.skip}</a>
    {!introducing && !entryPending && <header dir="ltr" className={sessionId ? 'session-header' : ''}>
      {sessionId ? <><a className="back-button" dir={localeDirection(locale)} href="/today" aria-label={t.leave} onClick={e => { e.preventDefault(); void leaveTask(); }}><span dir="ltr" aria-hidden="true">←</span></a><span className="brand-symbol symbol" role="img" aria-label="Lingfern"/>{history.find(session => session.id === sessionId)?.lesson.mode === 'check' ? <span dir="auto">{t.independentCheck}</span> : history.find(session => session.id === sessionId)?.lesson.mode === 'test' ? <span dir="auto">{(messages('app_test')[locale])}</span> : null}</> : <>
        <a className="home-mark" href="/today" aria-label="Lingfern"><span className="brand-symbol" aria-hidden="true"/></a>
        <a className="mobile-brand" href="/today" aria-label="Lingfern"><span className="brand-symbol" aria-hidden="true"/></a>
        <nav className="desktop-nav" data-display={desktopNavDisplay ?? 'text'} data-pending={!desktopNavDisplay && error !== 'read' ? '' : undefined} aria-label={t.navigation}>{nav.map(n => <a key={n} aria-label={t[n]} aria-current={activeNav === n ? 'page' : undefined} href={`/${n}`}><NavIcon name={n}/><span className="nav-label" dir="auto">{t[n]}</span></a>)}</nav>
      </>}
    </header>}
    <main id="main" tabIndex={-1} className={missing ? 'not-found-main' : introducing ? 'welcome-main' : undefined}>
      {updateAvailable && !updateDismissed && path !== '/settings' && <div className="notice update-notice"><span className="update-message" role="status">{t.updateReady}</span><div className="update-notice-actions"><button className="update-later" type="button" onClick={() => setUpdateDismissed(true)}>{t.updateLater}</button>{!sessionId && <button className="primary update-action" type="button" onClick={event => requestUpdate(event.currentTarget)}>{t.updateNow}</button>}</div></div>}
      {error && <div className="error" role="alert">{error === 'read' ? t.readError : t.saveError} <button className="button" onClick={() => void load()}>{t.retry}</button> {lesson && <button className="button" onClick={() => setUnsavedDemo(true)}>{unsavedCopy[locale].open}</button>}</div>}
      <Suspense fallback={<p className="muted" role="status">{t.loadingPage}</p>}><PageBoundary key={path} locale={locale}>
      {missing ? <NotFound locale={locale}/> : unsavedDemo && lesson ? <UnsavedDemo lesson={lesson} locale={locale} onClose={() => setUnsavedDemo(false)}/> : !pageReady ? (!error && <p className="sr-only" role="status">{t.loading}</p>) : sessionId ? <Learning ref={learning} owner={owner} key={`${activeProfile}:${sessionId}`} id={sessionId} profileId={activeProfile} locale={locale} online={online} onlineDictionary={onlineDictionary} combinedSessions={history.filter(item => item.checkGroupId || item.practiceGroupId)}/> : introducing ? <Welcome locale={locale} profileId={activeProfile} online={online} date={todayDate} onDayChange={setTodayDate} onContinue={beginFirstRun} settings={settingsPage}/> : path === '/start' ? <FirstRun key={activeProfile} onComplete={completeFirstRun} profileId={activeProfile} initial={preferences} locale={locale} onLocale={previewFirstRunLocale} onSaved={value => { localPreferenceRevision.current++; setPreferences(value); }}/> : path === '/today' ? <>
        <div className="today-home"><div className="today-layout"><section className="hero today-hero"><p className="eyebrow"><time dateTime={todayDate}>{new Date(`${todayDate}T12:00:00`).toLocaleDateString(locale, { year: 'numeric', month: 'long', day: 'numeric' })}</time></p><Fern key={activeProfile} profileId={activeProfile} entries={todayEntries} locale={locale} initialLookups={fernLookups}/><h1>{t.today}</h1></section>
        <section className="practice-section" aria-labelledby="practice-section-title"><header className="practice-section-heading"><h2 id="practice-section-title">{messages('app_practice')[locale]}</h2><a className="button records-link" href="/progress">{messages('app_history')[locale]}</a></header>
        <div className="task-grid today-grid">{(['reading', 'listening'] as const).map(skill => {
          const choice = skill === 'reading' ? todayReading : todayListening;
          return <div className={`primary-task${skill === 'reading' ? ' reading-task' : ''}`} key={skill}>
            <CorpusPractice key={`${activeProfile}:${skill}`} fallback={choice ?? undefined} selection={practiceSelections[skill]} onSelection={value => savePracticeSelection(skill, value)} preferences={preferences} skill={skill} locale={locale} profileId={activeProfile} history={history} records={records} online={online} busy={starting} recommended={recommendation === skill} onRestart={restartSelected} onStart={start} onCheck={snapshot => start(asTestLesson(snapshot))} startError={error === 'save' ? t.saveError : ''}/>
          </div>;
        })}<div className="primary-task combined-training"><PracticeCard title={training.title} locale={locale} records={records} sessions={combinedTopicsChanged ? [] : combinedPeers} recommended={recommendation === 'combined'} busy={starting || combinedPreparing} dataSkill="combined" onStart={() => void openCombined()} onRestart={combinedPracticeSession && !combinedTopicsChanged ? () => restartSelected(combinedPracticeSession) : undefined}>
          {(['reading', 'listening'] as const).map(skill => <PracticeOptions history={history} records={records} key={`${activeProfile}:${skill}`} locale={locale} profileId={activeProfile} skill={skill} preferences={preferences} value={practiceSelections[skill]} disabled={starting || combinedPreparing} onChange={value => savePracticeSelection(skill, value)}/>) }
        </PracticeCard>{combinedError && <p className="practice-status" role="status">{combinedError} <a href="/library">{t.library}</a></p>}</div></div></section></div>
        <DailyQuote locale={locale} onDayChange={setTodayDate} initialSelection={todayQuote.current} onSelection={selection => { todayQuote.current = selection; }}/></div>
        
        {(communityLessons.length > 0 || catalogue.length > 0) && <TaskCatalogue selections={practiceSelections} onSelection={savePracticeSelection} preferences={preferences} key={activeProfile} startError={error === 'save' ? t.saveError : ''} profileId={activeProfile} locale={locale} lessons={[...catalogue, ...communityLessons]} history={history} records={records} online={online} installedGroups={installedGroups} localCorpus={localCorpus} localSpoken={localSpoken} busy={starting} onStart={start}/>}
        {combinedDetail && <TaskDetail key={combinedDetail[0].id + combinedDetail[1].id} lesson={combinedDetail[0]} additionalLesson={combinedDetail[1]} heading={training.title} locale={locale} profileId={activeProfile} action={training.start} busy={starting} onStart={() => startCombinedPractice()} onCheck={() => startCombinedPractice(true)} onClose={() => { setCombinedDetail(undefined); requestAnimationFrame(() => { if (combinedInvoker.current?.isConnected && !combinedInvoker.current.matches(':disabled')) combinedInvoker.current.focus({ preventScroll: true }); }); }} startError={error === 'save' ? t.saveError : ''} available={true}/>}
      </> : path === '/progress' ? <section id="today-records">
        <a className="records-back back-button" href="/today" aria-label={t.today}><span dir="ltr" aria-hidden="true">←</span></a>
        <h1>{t.progress}</h1>
        {!history.length && !records.length && !summaries.length && !unavailableSummaries.length && <p className="progress-empty">{t.empty}</p>}<SessionHistory history={history} records={records} locale={locale} profileId={activeProfile} onChange={load}/>
        <ProgressRecords locale={locale} summaries={summaries} unavailable={unavailableSummaries} conflicts={summaryConflicts} profileId={activeProfile} onChange={load}/><CompletionTiming key={activeProfile} locale={locale} profileId={activeProfile} rows={timingRows} onChange={load}/>
        </section> : path === '/library' ? <div className="library-page"><div className="library-page-heading"><h1>{t.library}</h1><div className="library-history-entry"><a className="button records-link" href="/library/history">{lookupHistoryCopy[locale].entry}</a></div></div><section className="library-references"><h2>{t.references}</h2>{[
          { path: 'dictionary', title: t.dictionaryEntry },
          { path: 'grammar', title: t.grammar },
          { path: 'ipa', title: t.ipa },
          { path: 'trees', title: t.trees },
        ].map(reference => <a className="library-reference-tile" key={reference.path} href={`/library/${reference.path}`}>{reference.title}</a>)}</section><OfflineInstall initialInstalled={offlineSnapshot?.profileId === activeProfile ? offlineSnapshot.groups : undefined} key={activeProfile} profileId={activeProfile} locale={locale} online={online} onReady={setInstalledGroups}/><InstalledResources key={`installed:${activeProfile}`} locale={locale} profileId={activeProfile}/><CommunityImport locale={locale} profileId={activeProfile} onInstalled={() => void load()}/></div>
      : path === '/library/history' ? <LookupHistory key={activeProfile} locale={locale} profileId={activeProfile}/>
      : path === '/library/dictionary' ? <div className="library-page"><Dictionary disabled={!ready} key={`${activeProfile}:${pageSearch}`} locale={locale} online={online} profileId={activeProfile} initialQuery={lookupQuery}/></div>
      : path === '/library/saved' ? <div className="library-page"><SavedWords key={activeProfile} locale={locale} profileId={activeProfile} online={online} defaultId={onlineDictionary}/></div>
      : path === '/library/ipa' ? <IpaChart disabled={!ready} key={`${activeProfile}:${pageSearch}`} locale={locale} profileId={activeProfile} initialQuery={lookupQuery} initialEntries={initialPage?.ipa} initialSounds={initialPage?.sounds}/>
      : path === '/library/grammar' ? <GrammarLookup disabled={!ready} key={`${activeProfile}:${pageSearch}`} locale={locale} online={online} profileId={activeProfile} initialQuery={lookupQuery} initialData={initialPage?.grammar}/>
      : path === '/library/trees' ? <TreeDiagram disabled={!ready} key={`${activeProfile}:${pageSearch}`} locale={locale} profileId={activeProfile} initialQuery={lookupQuery}/>
      : path === '/settings/about' ? <About locale={locale}/>
      : path === '/settings' ? settingsPage : <NotFound locale={locale}/>}
      </PageBoundary></Suspense>
    </main>
    {confirmUpdate && createPortal(<dialog ref={updateDialog} className="update-confirm-dialog" aria-labelledby="update-confirm-title" aria-describedby="update-confirm-description" onCancel={event => { event.preventDefault(); closeUpdate(); }} onClick={event => { if (isBackdropClick(event)) closeUpdate(); }}>
      <h2 id="update-confirm-title">{t.updateConfirm}</h2><p id="update-confirm-description">{t.updateConfirmDetail}</p>
      {updateCheck === 'failed' && <p role="alert">{t.updateFailed}</p>}
      {updateBlocked && <p className="error" role="alert">{t.updateBlocked}</p>}
      <div className="update-confirm-actions"><button className="button" ref={updateCancel} type="button" disabled={applyingUpdate} onClick={closeUpdate}>{t.updateCancel}</button><button className="primary" type="button" disabled={applyingUpdate} aria-busy={applyingUpdate} onClick={() => void applyUpdate()}>{t.updateNow}</button></div>
    </dialog>, document.body)}
    {showMobileNav && <nav className="mobile-nav" dir="ltr" data-display={mobileNavDisplay ?? 'both'} data-pending={!mobileNavDisplay && error !== 'read' ? '' : undefined} aria-label={t.navigation}>{nav.map(n => <a key={n} aria-label={t[n]} aria-current={activeNav === n ? 'page' : undefined} href={`/${n}`}><NavIcon name={n}/><span className="nav-label" dir="auto">{t[n]}</span></a>)}</nav>}
    <PageStatus online={online} locale={locale} navigating={navigating}/>
  </>;
}

function PageStatus({ online, locale, navigating }: { online: boolean; locale: Locale; navigating: boolean }) {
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
  const status = state ?? (navigating && slowNavigation ? 'loading' : undefined);
  return <div className="network-status" data-state={status} role="status" aria-live="polite" aria-atomic="true">{status && <div className="service-toast network-status-content" key={status}>
    {status !== 'loading' && <span className="network-status-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{state === 'online' ? <path d="m5 12 4 4L19 6"/> : <><path d="m2 2 20 20M2 8.8a16 16 0 0 1 3.7-2.4M10.7 5A16 16 0 0 1 22 8.8M5 12.5a11 11 0 0 1 4-2.2M14 10.2a11 11 0 0 1 5 2.3M8.5 16a5.5 5.5 0 0 1 7 0"/><circle cx="12" cy="20" r="1" fill="currentColor" stroke="none"/></>}</svg></span>}
    <span>{status === 'loading' ? t.loadingPage : status === 'online' ? t.online : t.offline}</span>
  </div>}</div>;
}

class PageBoundary extends Component<{ locale: Locale; children: ReactNode }, { failed: boolean; retrying: boolean }> {
  state = { failed: false, retrying: false };
  private retryController?: AbortController;
  static getDerivedStateFromError() { return { failed: true }; }
  componentWillUnmount() { this.retryController?.abort(); }
  retry = async () => {
    if (this.retryController) return;
    const controller = new AbortController(); this.retryController = controller;
    this.setState({ retrying: true });
    try { await retryPage(controller.signal); }
    catch { /* Keep the existing error visible for another explicit retry. */ }
    finally { this.retryController = undefined; if (!controller.signal.aborted) this.setState({ retrying: false }); }
  };
  render() {
    const t = copy[this.props.locale];
    return this.state.failed ? <div className="error" role="alert">{t.readError} <button className="button" disabled={this.state.retrying} aria-busy={this.state.retrying} onClick={() => void this.retry()}>{t.retry}</button></div> : this.props.children;
  }
}
