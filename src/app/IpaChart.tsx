import { keyboardClick } from './cardInteraction';
import { AudioStartupTimeout, startAudio } from './audioPlayback';
import './IpaChart.css';
import './viewSwitch.css';
import { messages } from '../locales';
import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ipaComparison, ipaInventory, ipaQuerySymbol, isPhoneme, notation, simpleCategory, simpleSection, simpleSections, sourceNotation, type IpaEntry, type IpaLanguage } from './ipaInventories';
import { ipaLanguages, selectLanguages, useIpaPreferences } from './useIpaPreferences';
import { SettingsPicker } from './SettingsPicker';
import { AnimatedDetails } from './AnimatedDetails';
import { useExitPresence } from './DisclosurePanel';
import { ipaChartSchema, ipaSymbols, officialIpaChart } from './ipaTables';
import { useBriefReferenceWait, useReferenceData } from './useReferenceData';
import { chartSounds, englishSamples, fullIpaAudioSchema } from './ipaFullAudio';
import type { Locale } from '../shared/content';
import { recordLookup } from '../data/lookupHistory';

import { fullVowels, fullPlaces, placeBreaks, fullConsonants, affricates, nonPulmonic, diacritics, suprasegmentals, otherSymbolRows, toneGroups, tieBarExamples } from './fullIpa';

const labels = messages('ipaChart');
const audioIndex = __LINGFERN_IPA_AUDIO_INDEX__;
const referenceChart = ipaComparison([], []);

// Give U+0329 its own space within the selectable grapheme to avoid stem and hook collisions.
function soundText(symbol: string, form: string) {
  if (symbol !== 'ɹ̩' && symbol !== 'ɻ̩') return form;
  const retroflex = symbol === 'ɻ̩';
  const glyph = <span className="ipa-syllabic">
    <span>{symbol}</span>
    <svg aria-hidden="true" viewBox="0 0 18 24" fill="currentColor">
      <path d={retroflex
        ? 'M2 15v-3.3Q8.4 12 8.4 5.7V1h3.4v12q0 3 4.7 2.5v3.2Q8.5 20 8.5 12Q6.8 15 2 15Z'
        : 'M4 15v-3.3Q10.4 12 10.4 5.7V1h3.4v13.8h-3.2V12Q8.8 15 4 15Z'}/>
      <rect x={retroflex ? 3.8 : 7.9} y="17" width="2.2" height="6"/>
    </svg>
  </span>;
  return form === symbol ? glyph : <>{form[0]}{glyph}{form.at(-1)}</>;
}

// Keep embedded specimens such as ŋ̊ and β̞ together without restyling the English prose.
function inlineDiacritics(text: string) {
  return text.split(/(\p{L}\p{M}+)/u).map((part, index) =>
    index % 2 ? <span key={index} lang="und-fonipa">{part}</span> : part);
}

// A diacritic specimen (e.g. ẽ) is a notation guide even when a language has that exact sound.
function referenceSymbol(symbol: string) {
  return <span className="ipa-reference-symbol" key={symbol} data-symbol={symbol}>{symbol}</span>;
}

function ChartGroup({ title, headingId, children }: { title: string; headingId?: string; children: React.ReactNode }) {
  return <section className="ipa-group" lang="en" dir="ltr">
    <h2 id={headingId}>{title}</h2>
    {children}
  </section>;
}

function symbolList(items: readonly (readonly [string, string])[], render = referenceSymbol, columns = '') {
  return <div className={`ipa-symbol-list${columns ? ` ${columns}` : ''}`}>
    {items.map(([symbol, description]) => <div className="ipa-symbol-item" key={symbol}>
      {render(symbol)}<span>{inlineDiacritics(description)}</span>
    </div>)}
  </div>;
}

type IpaPress = {
  id: number; button: HTMLElement; text: HTMLElement; bounds: DOMRect;
  x: number; y: number; selecting: boolean; timer?: number;
};

// Some engines don't initiate native text selection inside a button. A drag
// or long press selects the glyph without activating the recording.
function useIpaSelection() {
  const press = useRef<IpaPress | undefined>(undefined);
  function clear() {
    clearTimeout(press.current?.timer);
    press.current = undefined;
  }
  useEffect(() => clear, []);
  useEffect(() => {
    // Native selection paints the copyable text, but the visible glyph is an SVG.
    function syncGlyphs() {
      const selection = window.getSelection();
      for (const glyph of document.querySelectorAll('.ipa-syllabic')) {
        glyph.toggleAttribute('data-text-selected', !!selection && !selection.isCollapsed && selection.containsNode(glyph, true));
      }
    }
    document.addEventListener('selectionchange', syncGlyphs);
    return () => document.removeEventListener('selectionchange', syncGlyphs);
  }, []);
  function select(current: IpaPress) {
    current.selecting = true;
    if (current.text.isConnected) window.getSelection()?.selectAllChildren(current.text);
  }
  function track(event: React.PointerEvent<HTMLElement>) {
    const current = press.current;
    if (!current || current.id !== event.pointerId) return;
    const { clientX: x, clientY: y } = event;
    const distance = Math.hypot(x - current.x, y - current.y);
    if (event.type === 'pointerup' || distance > 4) clearTimeout(current.timer);
    if (event.pointerType === 'touch') {
      if (distance > 4) current.selecting = true;
      return;
    }
    if (!distance || (event.type === 'pointermove' && !(event.buttons & 1))) return;
    const selection = window.getSelection();
    const inside = selection && !selection.isCollapsed && current.text.contains(selection.anchorNode);
    if (distance <= 2 && !inside) return;
    current.selecting = true;
    if (inside && current.text.contains(selection.focusNode)) return;
    // Auto-scrolling a wide chart can move the next cell under a stationary
    // pointer. Clamp only within the original target, leaving longer ranges alone.
    const { left, right, top, bottom } = current.bounds;
    if (x >= left && x <= right && y >= top && y <= bottom) select(current);
  }
  return {
    onPointerDownCapture(event: React.PointerEvent<HTMLElement>) {
      clear();
      if (!event.isPrimary || event.button !== 0 || !(event.target instanceof Element)) return;
      const button = event.target.closest<HTMLElement>('.ipa-symbol,.ipa-variant,.ipa-word');
      const text = button?.querySelector<HTMLElement>('span');
      if (!button || !text) return;
      const current: IpaPress = { id: event.pointerId, button, text, bounds: button.getBoundingClientRect(),
        x: event.clientX, y: event.clientY, selecting: false };
      press.current = current;
      if (event.pointerType === 'touch') current.timer = window.setTimeout(() => select(current), 480);
    },
    onPointerMoveCapture: track, onPointerUpCapture: track, onPointerCancelCapture: clear,
    onClickCapture(event: React.MouseEvent<HTMLElement>) {
      const current = press.current;
      clear();
      if (current?.selecting && !keyboardClick(event.nativeEvent) && current.button.contains(event.target as Node)) {
        event.preventDefault();
        event.stopPropagation();
      }
    },
  };
}

function linesAfterSpaces(text: string) {
  const parts = text.split(' ');
  return parts.map((part, index) => <span key={`${index}-${part}`}>{index > 0 && <br/>}{part}{index < parts.length - 1 ? ' ' : null}</span>);
}

function revealConsonant({ currentTarget: chart, target, type }: React.SyntheticEvent<HTMLDivElement>) {
  // Pointer focus precedes activation. Keep the target in place until the click.
  if (type === 'focus' && document.documentElement.hasAttribute('data-pointer-input')) return;
  const button = target instanceof Element ? target.closest('button') : null;
  if (!button || chart.scrollWidth <= chart.clientWidth) return;
  const bounds = chart.getBoundingClientRect(), box = button.getBoundingClientRect();
  const start = bounds.left + chart.clientLeft, right = start + chart.clientWidth;
  const left = Math.max(start, button.closest('tr')?.querySelector('th')?.getBoundingClientRect().right ?? start);
  // Reveal feedback beyond sticky row titles without moving the page or intercepting swipes.
  chart.scrollLeft += Math.min(0, box.left - left - 8) + Math.max(0, box.right - right + 8);
}

export function IpaChart({ locale, profileId, initialQuery: query = '', initialEntries, initialSounds, disabled = false }: { locale: Locale; profileId: string; initialQuery?: string; initialEntries?: unknown; initialSounds?: unknown; disabled?: boolean }) {
  const initialQuery = ipaQuerySymbol(query);
  const t = labels[locale];
  const base = useReferenceData('/ipa/entries.json', ipaChartSchema, initialEntries);
  const full = useReferenceData('/ipa/full-sounds.json', fullIpaAudioSchema, initialSounds);
  const entries = base.data?.entries, sounds = full.data?.entries;
  const [audioError, setAudioError] = useState<'failed' | 'timeout'>();
  const [playing, setPlaying] = useState('');
  const { preferences, ready, pending, save, retry: retryPreferences, error: preferenceError } = useIpaPreferences(profileId, disabled);
  const canSave = ready && preferenceError !== 'read';
  const [manualView, setView] = useState<'simple' | 'detailed'>();
  // History stores only the symbol. Borrow a matching chart until the user chooses a view or language.
  const displayed = useMemo(() => {
    if (!initialQuery || manualView || !ready) return preferences;
    const contains = (language: IpaLanguage) => language === 'en' && ipaSymbols.includes(initialQuery)
      || ipaInventory(language, []).some(entry => entry.ipa === initialQuery);
    if (contains(preferences.primary)) return preferences;
    const inReference = referenceChart.cells.has(initialQuery);
    const inComparison = chartSounds.includes(initialQuery) || preferences.comparison && contains(preferences.comparison);
    if (preferences.reference ? inReference : inComparison) return preferences;
    if (inReference || inComparison) return { ...preferences, reference: inReference, comparison: undefined };
    const primary = ipaLanguages.find(contains);
    return primary ? { ...preferences, primary, comparison: undefined } : preferences;
  }, [initialQuery, manualView, preferences, ready]);
  const { primary, comparison, marks, phonemesOnly = false } = displayed;
  const [detail, setDetail] = useState<{ symbol: string; closing?: boolean }>();
  const detailPanel = useRef<HTMLElement>(null);
  const detailTrigger = useRef<HTMLButtonElement>(null);
  const [warning, setWarning] = useState(false);
  useEffect(() => {
    if (!warning) return;
    const timer = window.setTimeout(() => setWarning(false), 4000);
    return () => window.clearTimeout(timer);
  }, [warning]);
  const [historyError, setHistoryError] = useState(false);
  const comparisonChart = useMemo(() => ipaComparison(comparison ? [primary, comparison] : [primary], entries ?? []),
    [primary, comparison, entries]);
  // Simple always uses the primary language, even when Detailed shows the unmarked reference.
  const main = comparisonChart.profiles[0];
  const simple = { profiles: [main], cells: main.index };
  const chart = displayed.reference ? referenceChart : comparisonChart;
  const hasSimpleQuery = main.index.has(initialQuery) || (primary === 'en' && ipaSymbols.includes(initialQuery));
  const view = manualView ?? (chart.cells.has(initialQuery) && !hasSimpleQuery ? 'detailed' : 'simple');
  const detailed = view === 'detailed';
  const reference = detailed && !!displayed.reference;
  const { profiles, cells } = detailed ? chart : simple;
  const languages = profiles.map(profile => profile.language);
  const languageNames = languages.map(lang => t.languages[lang]).join(' / ');
  const marked = detailed && !reference && marks;
  const bySound = useMemo(() => new Map(sounds?.map(entry => [entry.ipa, entry.soundAudio])), [sounds]);
  const needsEnglish = languages.includes('en');
  const needsFull = detailed || primary !== 'en';
  const referenceFailed = needsEnglish && base.failed || needsFull && full.failed;
  const failed = referenceFailed || audioError;
  const waitingForChart = needsEnglish && !entries || needsFull && !sounds;
  const player = useRef<HTMLAudioElement>(null);
  const playback = useRef<{ id: string; request: number; start?: AbortController }>({ id: '', request: 0 });
  const focusedEntry = useRef<HTMLElement>(null);
  const viewButton = useRef<HTMLButtonElement>(null);
  const restoredQuery = useRef('');
  const restoringSymbol = useBriefReferenceWait(restoredQuery.current !== initialQuery && (!ready || waitingForChart) && !referenceFailed && !preferenceError);
  useEffect(() => {
    const audio = player.current, state = playback.current;
    return () => { state.request++; state.id = ''; state.start?.abort(); audio?.pause(); };
  }, []);
  useLayoutEffect(() => {
    if (ready && !restoringSymbol && initialQuery && initialQuery !== restoredQuery.current && focusedEntry.current) {
      restoredQuery.current = initialQuery;
      focusedEntry.current.scrollIntoView({ block: 'center' });
      focusedEntry.current.focus({ preventScroll: true });
    }
  }, [entries, sounds, initialQuery, ready, restoringSymbol, view]);
  function clearPlaying() {
    playback.current.id = '';
    setPlaying('');
  }
  function stop() {
    const state = playback.current;
    state.request++;
    clearPlaying();
    state.start?.abort();
    const audio = player.current;
    if (audio?.hasAttribute('src')) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    }
    setAudioError(undefined);
  }
  async function play(id: string, src: string, term = id) {
    if (disabled) return;
    const audio = player.current;
    if (!audio) return;
    const state = playback.current, request = ++state.request;
    state.start?.abort();
    audio.pause();
    if (state.id === id) {
      clearPlaying(); return;
    }
    const start = new AbortController();
    state.start = start; state.id = id;
    setAudioError(undefined); setPlaying(id);
    audio.src = src;
    // Record the selection independently of audio availability.
    void recordLookup(profileId, 'ipa', term).then(
      () => { if (request === playback.current.request) setHistoryError(false); },
      () => { if (request === playback.current.request) setHistoryError(true); },
    );
    try { await startAudio(audio, start.signal); } catch (error) {
      if (request === state.request) {
        clearPlaying();
        setAudioError(error instanceof AudioStartupTimeout ? 'timeout' : 'failed');
      }
    } finally {
      if (state.start === start) delete state.start;
    }
  }
  function changeView(next: typeof view) {
    if (next === view) return;
    restoredQuery.current = initialQuery;
    const id = playback.current.id;
    const destination = next === 'simple' ? simple : chart;
    if (displayed !== preferences || !destination.cells.has(id) || next === 'detailed' && !sounds
      || demonstration(id, destination.profiles).src !== player.current?.getAttribute('src')) stop();
    setDetail(undefined);
    setWarning(false);
    setView(next);
  }
  function changeLanguages(selected: string[]) {
    const next = selectLanguages(preferences, selected, detailed);
    if (next === preferences) {
      setWarning(true);
      return;
    }
    if (next.primary === primary && next.comparison === comparison && next.reference === displayed.reference) return;
    restoredQuery.current = initialQuery;
    setView(view);
    if (!detailed) setDetail(undefined);
    stop();
    setWarning(false);
    save({ selected, detailed });
  }
  function demonstration(symbol: string, selectedProfiles = profiles) {
    // Resolve the first matching inventory before choosing between its own clip and a general demo.
    const owner = selectedProfiles.find(profile => profile.index.has(symbol))?.language;
    const catalogue = bySound.get(symbol) ?? main.index.get(symbol)?.english?.soundAudio;
    const englishOnly = englishSamples.has(symbol);
    if (owner) {
      const src = owner === 'en' && englishOnly ? catalogue : audioIndex[owner]?.sounds[symbol];
      if (src) return { src, label: t.varieties[owner], specific: true };
    }
    const src = englishOnly ? undefined : catalogue ?? audioIndex.ipa?.sounds[symbol];
    return { src, label: src ? t.demo : t.noDemo, specific: false };
  }
  function wordButton(item: IpaEntry, language: IpaLanguage, position: 'chart' | 'detail' | 'related' = 'chart') {
    // The four Mandarin tone clips already pronounce the corresponding mā, má, mǎ and mà examples.
    const src = language === 'zh' && item.kind === 'tone'
      ? audioIndex.zh?.sounds[item.ipa]
      : item.english?.audio ?? audioIndex[language]?.words[item.example];
    if (!src) return;
    const id = 'word:' + language + ':' + item.ipa;
    const word = item.english;
    const includeSound = position === 'related' || (position === 'detail' && !detailed);
    const label = t.playExample + ' ' + item.example + (includeSound ? ' · ' + notation(item) : '');
    return <button type="button" className="ipa-word" disabled={!ready} aria-label={label}
      aria-description={t.varieties[language]} aria-pressed={playing === id}
      onClick={() => {
        if (position === 'chart' && open) closeDetail(false);
        void play(id, src, item.ipa);
      }}><span lang={language} dir="auto">{word ? <>{word.before}<strong>{word.bold}</strong>{word.after}</> : item.example}</span></button>;
  }
  function relatedExamples(label: string, language: IpaLanguage, rows?: IpaEntry[]) {
    if (!rows?.length) return null;
    return <div className="ipa-related"><span className="muted">{label}</span>{rows.map(row =>
      <span key={row.ipa}><bdi dir="ltr" lang="und-fonipa">{notation(row)}</bdi>{' '}
        {wordButton(row, language, 'related') ?? <bdi lang={language}>{row.example}</bdi>}
      </span>)}</div>;
  }
  function classification(entry: IpaEntry) {
    const role = entry.kind === 'realization' ? 'phone' : entry.kind;
    return `${t.kinds[role]} · ${t.categories[entry.category]}`;
  }
  function description(entry: IpaEntry) {
    const source = sourceNotation(entry);
    return [classification(entry), source ? `${source} → ${notation(entry)}` : notation(entry)].join(' · ');
  }
  function closeDetail(restoreFocus = true) {
    if (detailed && (playing.startsWith('word:') || playing.startsWith('variant:'))) stop();
    if (restoreFocus) detailTrigger.current?.focus({ preventScroll: true });
    if (detail) setDetail({ ...detail, closing: true });
  }
  const validDetail = !reference && detail && cells.has(detail.symbol) && (!detailed || !waitingForChart);
  const open = !!validDetail && !detail?.closing;
  const dismissOutside = useEffectEvent(() => closeDetail(false));
  useEffect(() => {
    if (!open) return;
    // Wait for a click so scrolling and dragging to copy don't dismiss the panel.
    let start: PointerEvent | undefined;
    function rememberPress(event: PointerEvent) {
      if (event.isPrimary) start = event;
    }
    function outside(event: MouseEvent) {
      const target = event.target;
      if (!(target instanceof Element) || keyboardClick(event) || detailPanel.current?.contains(target)) return;
      // Chart controls handle activation after the selection gesture has been checked.
      if (target.closest('button:is(.ipa-symbol,.ipa-word):enabled')) return;
      if (start && window.getSelection()?.type === 'Range'
        && Math.hypot(event.clientX - start.clientX, event.clientY - start.clientY) > 2) return;
      dismissOutside();
    }
    document.addEventListener('pointerdown', rememberPress, true);
    document.addEventListener('click', outside, true);
    return () => {
      document.removeEventListener('pointerdown', rememberPress, true);
      document.removeEventListener('click', outside, true);
    };
  }, [open]);
  const present = useExitPresence(open, detailPanel);
  const selected = validDetail && present ? detail.symbol : undefined;
  const mainDemo = selected ? demonstration(selected) : undefined;
  const otherDemo = selected && profiles[0]?.index.has(selected) && profiles[1]?.index.has(selected)
    ? demonstration(selected, [profiles[1]]) : undefined;
  const compareAudio = otherDemo && otherDemo.src !== mainDemo?.src;
  useLayoutEffect(() => {
    if (detail && !selected) setDetail(undefined);
    const panel = detailPanel.current, trigger = detailTrigger.current;
    if (!open || !panel || !trigger) return;
    // Only reveal a newly activated symbol. Scrolling never changes the dock position.
    panel.scrollTop = 0;
    panel.style.removeProperty('--ipa-detail-offset');
    // The simple chart's example can share a row or wrap below the symbol.
    const box = (trigger.closest('.ipa-simple .ipa-entry') ?? trigger).getBoundingClientRect();
    // Measure the resting position, independent of an entrance or interrupted exit.
    const overlap = box.bottom + 8 - panel.offsetTop;
    if (overlap <= 0 || box.top >= innerHeight || box.right <= panel.offsetLeft || box.left >= panel.offsetLeft + panel.offsetWidth) return;
    // At the end of the chart move the panel above the entry without extending the page.
    if (scrollY + innerHeight + overlap > document.documentElement.scrollHeight) {
      panel.style.setProperty('--ipa-detail-offset', `${panel.offsetTop + panel.offsetHeight - box.top + 8}px`);
      // On short screens the header limits how far the dock can move up.
      const remaining = box.top - panel.offsetTop - panel.offsetHeight - 8;
      if (remaining < -1) window.scrollBy({ top: Math.ceil(remaining), behavior: 'instant' });
    } else {
      window.scrollBy({ top: overlap, behavior: 'instant' });
    }
  }, [open, selected, primary, comparison]);
  const selection = useIpaSelection();
  function detailSound(symbol: string, form: string, demo: ReturnType<typeof demonstration>, language: IpaLanguage) {
    const { src, label } = demo;
    if (!src) return soundText(symbol, form);
    // Keep the chart and its matching transcriptions on the same play/stop toggle.
    const id = compareAudio && language === comparison ? 'variant:' + language + ':' + symbol : symbol;
    return <button type="button" className="ipa-variant" disabled={!ready}
      aria-label={`${t.sound} · ${t.varieties[language]} · ${form}`}
      aria-description={demo.specific ? undefined : label} aria-pressed={playing === id}
      onClick={() => void play(id, src, symbol)}><span lang="und-fonipa" dir="ltr">{soundText(symbol, form)}</span></button>;
  }
  function renderEntry(symbol: string) {
    const entry = profiles[0]?.index.get(symbol);
    const other = profiles[1]?.index.get(symbol);
    const { src, label } = demonstration(symbol);
    const form = !detailed && entry ? notation(entry) : `[${symbol}]`;
    const membership = profiles.flatMap(profile => {
      const item = profile.index.get(symbol);
      return item ? [`${t.varieties[profile.language]} · ${description(item)}`] : [];
    });
    const source = !detailed && entry && sourceNotation(entry);
    const mark = marked ? [inScope(entry) && 'ipa-primary', inScope(other) && 'ipa-comparison'].filter(Boolean).join(' ') : undefined;
    const expanded = open && selected === symbol;
    return <article className={entry || other ? 'ipa-entry' : 'ipa-entry ipa-reference-entry'} key={symbol} data-ipa={symbol}
      ref={symbol === initialQuery ? focusedEntry : undefined} tabIndex={symbol === initialQuery ? -1 : undefined}>
      {source && <span className="ipa-source muted" dir="ltr">{source} →</span>}
      <button data-unavailable={reference && !src || undefined} disabled={!ready || (reference && !src)} type="button" lang={locale} className="ipa-symbol"
        ref={expanded ? detailTrigger : undefined} aria-controls={expanded ? 'ipa-detail' : undefined}
        aria-expanded={reference ? undefined : expanded} aria-label={`${src ? t.sound : reference ? t.noDemo : t.details} ${form}`}
        aria-description={[label, ...membership].join(' · ')} aria-pressed={src ? playing === symbol : undefined}
        onClick={() => {
          if (!reference && !expanded) setDetail({ symbol });
          if (src) void play(symbol, src);
          else stop();
        }}>
        <span className={mark || undefined} lang="und-fonipa" dir="ltr">{soundText(symbol, detailed ? symbol : form)}</span>
      </button>
      {!detailed && entry && (wordButton(entry, primary)
        ?? <span className="ipa-example"><bdi lang={primary}>{entry.example}</bdi></span>)}
    </article>;
  }
  function inScope(entry?: IpaEntry) {
    return entry && (!phonemesOnly || isPhoneme(entry));
  }
  function classifiedRows(group: IpaEntry['group']) {
    return [...chart.categories].filter(([, rows]) => rows[0].group === group).map(([category, rows]) =>
      <section className="ipa-category ipa-classified" key={category} data-category={category}>
        <h3>{labels.en.categories[category]}</h3>
        <div>{rows.map(row => renderEntry(row.ipa))}</div>
      </section>);
  }
  return <section className={`reference-page ipa-page ipa-${view}`} data-restoring={!ready || undefined} {...selection} hidden={restoringSymbol} onKeyDown={event => {
    if (!open || event.defaultPrevented) return;
    if (event.key === 'Escape') { event.preventDefault(); closeDetail(); return; }
    if (event.key !== 'Tab') return;
    const trigger = detailTrigger.current;
    const last = trigger?.closest('.ipa-entry')?.querySelector<HTMLButtonElement>('.ipa-word') ?? trigger;
    const actions = detailPanel.current?.querySelectorAll<HTMLButtonElement>('button:enabled');
    if (!actions?.length || !last) return;
    if (event.target === last && !event.shiftKey) {
      event.preventDefault();
      actions[0].focus({ preventScroll: true });
    } else if (event.target === actions[0] && event.shiftKey) {
      event.preventDefault();
      last.focus();
    } else if (event.target === actions[actions.length - 1] && !event.shiftKey) {
      // Resume native tab order just after the entry, even at a group boundary.
      last.focus({ preventScroll: true });
      closeDetail(false);
    }
  }}>
    <div className="ipa-heading">
      <h1>{t.title}</h1>
      <a className="ipa-official-link" href={officialIpaChart} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">{t.officialChart} <span aria-hidden="true">↗</span></a>
      {reference ? <p className="muted ipa-scope">{t.referenceHint}</p> :
        <AnimatedDetails className="ipa-scope">
          <summary className="ipa-notation">
            <span>{t.kinds.phoneme} <bdi dir="ltr">/ /</bdi></span>
            <span>{t.kinds.phone} <bdi dir="ltr">[ ]</bdi></span>
          </summary>
          <div className="muted">{detailed ? t.fullScope : t.scope}</div>
        </AnimatedDetails>}
    </div>
    <div className="ipa-chart-controls" aria-busy={pending || undefined}>
      <div className="view-switch ipa-view-switch" role="group" aria-label={t.view}>
        {(['simple', 'detailed'] as const).map(value => <button key={value} type="button" disabled={!ready} ref={view === value ? viewButton : undefined} aria-pressed={view === value} onClick={() => changeView(value)}>{t[value]}</button>)}
      </div>
      {detailed ? <SettingsPicker multiple menuAlign="row-start" label={t.choose} disabled={!canSave} pending={pending} value={languages} display={languages.length === 1 ? t.varieties[primary] : languageNames || t.reference}
        options={ipaLanguages.map(value => ({ value, label: `${t.varieties[value]}${value === languages[0] ? ' · ' + t.primary : value === comparison ? ' · ' + t.comparison : ''}` }))}
        onOpen={() => setWarning(false)}
        footer={<div className="ipa-limit" role="status">{warning && t.limit}</div>}
        onChange={changeLanguages}/>
        : <SettingsPicker label={t.primary} disabled={!canSave} pending={pending} value={primary} options={ipaLanguages.map(value => ({ value, label: t.varieties[value] }))} onChange={lang => changeLanguages([lang])}/>}
      {detailed && !reference && <div className="ipa-mark-controls">
        <SettingsPicker floating label={t.marking.label} disabled={!canSave} pending={pending} value={!marks ? 'none' : phonemesOnly ? 'phonemes' : 'all'}
          options={(['all', 'phonemes', 'none'] as const).map(value => ({ value, label: t.marking[value] }))}
          onChange={value => save({ marks: value !== 'none', phonemesOnly: value === 'phonemes' })}/>
      </div>}
    </div>
    {marked && languages.length === 2 && <div className="ipa-legend" aria-live="polite">{languages.map((lang, index) => <span key={lang} data-language={lang}>
      <i aria-hidden="true" className={index ? 'ipa-comparison' : 'ipa-primary'}/>
      {index ? t.comparison : t.primary} · <bdi>{t.varieties[lang]}</bdi>
    </span>)}<span><i aria-hidden="true" className="ipa-primary ipa-comparison"/>{t.shared}</span></div>}
    {preferenceError && <p className="error" role="alert">{messages('firstRun_firstRunCopy')[locale].error} <button type="button" onClick={retryPreferences} disabled={disabled}>{messages('app')[locale].retry}</button></p>}
    {waitingForChart && !failed && <p role="status">{t.loading}</p>}
    {failed && <p role="alert" className="error">{!referenceFailed && audioError === 'timeout' ? messages('audioStartupTimeout')[locale] : t.failed} {referenceFailed && <button type="button" className="button" onClick={event => {
      if (keyboardClick(event.nativeEvent)) viewButton.current?.focus();
      if (needsEnglish && base.failed) base.retry();
      if (needsFull && full.failed) full.retry();
    }}>{messages('app')[locale].retry}</button>}</p>}
    {historyError && <p role="alert" className="error">{messages('lookupHistory_lookupHistoryCopy')[locale].saveFailed}</p>}
    <audio ref={player} preload="none"
      onPause={() => { if (player.current?.paused) clearPlaying(); }}
      onEnded={() => { if (player.current?.ended) clearPlaying(); }}
      onError={() => {
        if (!player.current?.error) return;
        clearPlaying();
        setAudioError(current => current ?? 'failed');
      }}/>
    {(!needsEnglish || entries) && <div className="ipa-content" key={detailed ? view : primary}>{!detailed ? simpleSections.map(group => {
      const rows = profiles[0].entries.filter(entry => simpleSection(entry) === group);
      if (!rows.length) return null;
      const pairs = rows.flatMap(entry => isPhoneme(entry) && entry.english?.voicing === 'voiceless' && entry.english.pair ? [entry.english] : []);
      return <section className="ipa-group" key={group} data-section={group}>
        <h2>{t.groups[group]}</h2>
        {!!pairs.length && <section className="ipa-category"><h3>{t.contrast}</h3><div className="ipa-pairs" dir="ltr">{pairs.map(entry => <div className="ipa-pair" key={entry.ipa}><span>/{entry.ipa}/</span><span aria-hidden="true">↔</span><span>/{entry.pair}/</span></div>)}</div></section>}
        {[...new Set(rows.map(simpleCategory))].map(category => <section className="ipa-category" key={category} data-category={category}>
          <h3>{t.categories[category]}</h3>{primary === 'en' && category === 'rhotic-vowel' && <p className="muted">{t.rhoticNote}</p>}
          <div className="ipa-grid" dir="ltr">{rows.filter(entry => simpleCategory(entry) === category).map(entry => renderEntry(entry.ipa))}</div>
        </section>)}
      </section>;
    }) : sounds && <>
      <div className="ipa-full-chart" lang="en" dir="ltr">
        <ChartGroup title="Vowels">
          <p className="muted">{labels.en.vowelGuide}</p>
          <div className="ipa-vowel-layout">
            <div className="ipa-vowel-scroll" role="region" aria-label="Vowel chart: height and backness" tabIndex={0}><div className="ipa-vowel-map">
              <div className="ipa-vowel-columns"><span>Front</span><span>Central</span><span>Back</span></div>
              <div className="ipa-vowel-body"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M10 8H91V92H49ZM51 8L71 92M23 36H91M36 64H91"/></svg>
              {fullVowels.map(row => <div className="ipa-vowel-row" key={row.height}><span className="ipa-vowel-height" style={{ top: `calc(var(--vowel-inset-y) + (100% - 2 * var(--vowel-inset-y)) * ${row.y} / 100)` }}>{row.height}</span>{row.cells.map(([x, left, right]) => <div className="ipa-vowel-pair" key={x} style={{ left: `calc(var(--vowel-inset-x) + (100% - 2 * var(--vowel-inset-x)) * ${x} / 100)`, top: `calc(var(--vowel-inset-y) + (100% - 2 * var(--vowel-inset-y)) * ${row.y} / 100)` }}>{[left, right].map(symbol => symbol ? renderEntry(symbol) : null)}</div>)}</div>)}
              </div>
            </div></div>
            <div className="ipa-vowel-extras">{classifiedRows('vowel')}</div>
          </div>
        </ChartGroup>
        <ChartGroup title="Consonants (pulmonic)" headingId="ipa-pulmonic">
          <p className="muted">{labels.en.consonantGuide}</p>
          <div className="ipa-table-scroll" role="region" aria-labelledby="ipa-pulmonic" tabIndex={0}
            onClick={revealConsonant} onFocus={revealConsonant}>
            <table className="ipa-table ipa-table-consonants">
              <thead><tr><th scope="col"/>{fullPlaces.map(place => {
                const parts = placeBreaks[place];
                return <th scope="col" key={place}>{parts
                  ? <span className="ipa-place-break">{parts[0]}<br/>{parts[1]}</span>
                  : <span className="ipa-place">{place}</span>}</th>;
              })}</tr></thead>
              <tbody>{fullConsonants.map(([manner, ...cells]) =>
                <tr key={manner} data-row={manner.toLowerCase().replaceAll(' ', '-')}>
                  <th scope="row">{linesAfterSpaces(manner)}</th>
                  {cells.map((cell, index) => <td key={index} data-column={fullPlaces[index].toLowerCase()}>
                    <div className="ipa-cell-pair">{[cell[0], cell[1]].map((symbol, slot) => symbol === '—'
                      ? <span className="ipa-impossible" aria-label="Articulation judged impossible" key={slot}/>
                      : symbol ? renderEntry(symbol) : <span key={slot}/>)}</div>
                  </td>)}
                </tr>)}</tbody>
            </table>
          </div>
          {classifiedRows('consonant')}
        </ChartGroup>
        <div className="ipa-band">
          <ChartGroup title="Consonants (non-pulmonic)">
            <p className="muted">ʼ marks an ejective.</p>
            <div className="ipa-airstreams">{nonPulmonic.map(([title, rows]) => <section className="ipa-airstream" key={title}><h3>{title}</h3>{title === 'Ejectives' && <p className="ipa-examples-label">Examples</p>}{rows.map(([symbol, place]) => <div className="ipa-airstream-row" key={symbol}>{renderEntry(symbol)}<span>{place}</span></div>)}</section>)}</div>
          </ChartGroup>
          <ChartGroup title="Other symbols">
            <div className="ipa-symbol-list ipa-cols-other">{otherSymbolRows.map(([symbols, label]) => <div className="ipa-symbol-item" key={label}><span className="ipa-symbol-cluster">{symbols.map(symbol => renderEntry(symbol))}</span><span>{label}</span></div>)}</div>
            <p className="muted">Affricates and double articulations can be represented by two symbols joined by a tie bar if necessary.</p>
            {reference && symbolList(tieBarExamples, renderEntry, 'ipa-cols-examples')}
          </ChartGroup>
        </div>
        {!reference && <ChartGroup title="Affricates (examples)">
          {symbolList(affricates, renderEntry, 'ipa-cols-examples')}
        </ChartGroup>}
        <div className="ipa-band">
          <ChartGroup title="Diacritics">
            <p className="muted">{inlineDiacritics('Some diacritics may be placed above a symbol with a descender, e.g. ŋ̊.')}</p>
            {symbolList(diacritics, referenceSymbol, 'ipa-cols-3')}
          </ChartGroup>
          <div className="ipa-band-side">
            <ChartGroup title="Suprasegmentals">{symbolList(suprasegmentals)}</ChartGroup>
            <ChartGroup title="Tones and word accents">
              <div className="ipa-tone-columns">{toneGroups.map(([title, rows]) =>
                <div key={title}><p className="ipa-tone-head">{title}</p>{symbolList(rows)}</div>)}
              </div>
              {classifiedRows('tone')}
            </ChartGroup>
          </div>
        </div>
      </div>
      <p className="muted ipa-attribution" lang="en">IPA classification: <a href="https://www.internationalphoneticassociation.org/content/ipa-chart" target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">International Phonetic Association</a> (2026), adapted by Lingfern · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">CC BY-SA 4.0</a>.</p>
    </>}</div>}
    {selected && mainDemo && <aside id="ipa-detail" className="ipa-detail" aria-label={t.details} ref={detailPanel} data-symbol={selected} inert={!open} aria-hidden={!open}>
      <div className="ipa-detail-head">
        <strong key={selected} lang="und-fonipa" dir="ltr">{soundText(selected, selected)}</strong>
        {!compareAudio && !mainDemo.src && <span className="muted">{t.noDemo}</span>}
        <button type="button" className="button ipa-close" aria-label={messages('taskDetail')[locale].close} onClick={() => closeDetail()}>×</button>
      </div>
      <div className="ipa-detail-body" aria-live="polite" aria-atomic="true">
        {profiles.every(profile => !profile.index.has(selected))
          ? <div className="muted" key={selected}>{languageNames} · {t.outside}</div>
          : profiles.map(({ language, index, variants, contrasts }) => {
          const item = index.get(selected), word = item && wordButton(item, language, 'detail');
          const source = item && sourceNotation(item);
          const demo = language === comparison && otherDemo ? otherDemo : mainDemo;
          return <div key={language + ':' + selected} data-language={language}>
            <strong>{t.varieties[language]}</strong>
            {item ? <>
              <div>{classification(item)} · <bdi dir="ltr" lang="und-fonipa">{source && `${source} → `}{detailSound(selected, notation(item), demo, language)}</bdi>
                {compareAudio && !demo.src && <span className="muted"> · {t.noDemo}</span>}
              </div>
              <div className="ipa-detail-example">
                <span className="ipa-example-label">{t.exampleLabel}</span>
                {word ?? <bdi lang={language}>{item.example}</bdi>}
                {item.english && <bdi dir="ltr" lang="und-fonipa">{item.english.transcription}</bdi>}
                {!word && <span className="muted">{t.noExampleAudio}</span>}
              </div>
              {relatedExamples(t.kinds.allophone, language, variants.get(selected))}
              {relatedExamples(t.phonemeContrast, language, contrasts.get(selected))}
              {detailed && item.english && item.category === 'rhotic-vowel' && <div className="muted">{t.rhoticNote}</div>}
              {item.kind === 'realization' && language === 'ja' && <div className="muted">{t.moraNote}</div>}
              {item.kind === 'realization' && language === 'pt' && <div className="muted">{t.nasalNote}</div>}
            </> : <div className="muted">{t.outside}</div>}
          </div>;
        })}
      </div>
    </aside>}
  </section>;
}
