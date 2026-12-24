import './reader.css';
import { dismissOnScroll } from '../app/dismissOnScroll';
import { closeModal, showModal } from '../app/modal';
import { watchNavigationHeight } from '../app/navigationHeight';
import { restoreReloadScroll } from '../app/pageHistory';
import { scrollbarVisibility } from '../app/scrollbarVisibility';
import { touchFeedback } from '../app/touchFeedback';
import { appearanceMode, paletteId } from '../shared/palettes';
import { docsPath, docsRoute, type SearchEntry } from '../shared/docs';
import { browserLocale, languages, type Language } from '../shared/languages';
import { offlineDocument, savedEdition } from '../shared/docCache';
import { saveOffline } from './offline';
import { waitForOfflineWorker } from '../data/workerReady';
import { makeSearch, markMatches } from './search';
import type labels from '../../docs/site/ui/en.json';

const root = document.documentElement;
const locale = root.lang as Language;
const page = root.dataset.docs ?? '';
const select = <T extends HTMLElement = HTMLElement>(s: string, el: Document | Element = document) => el.querySelector<T>(s)!;
const all = <T extends HTMLElement = HTMLElement>(s: string, el: Document | Element = document) => [...el.querySelectorAll<T>(s)];
const t: typeof labels = JSON.parse(select('#reader-labels').textContent!);
const notice = select('#notice');
const dismiss = (dialog: HTMLDialogElement) => closeModal(dialog, () => {});
let hideNotice: number;
function announce(text: string) {
  notice.textContent = text;
  notice.hidden = false;
  clearTimeout(hideNotice);
  hideNotice = window.setTimeout(() => { notice.hidden = true; }, 2600);
}

const storedKey = 'lingfern-interface-v1';
function setupAppearance() {
  const dark = matchMedia('(prefers-color-scheme: dark)');
  const nav = select('.desktop-nav');
  const display = () => {
    nav.dataset.display = root.dataset.desktopNav || 'text';
    delete nav.dataset.pending;
  };
  const sync = () => {
    const color = getComputedStyle(root);
    select<HTMLMetaElement>('meta[name=theme-color]').content = color.backgroundColor;
    select<HTMLMetaElement>('meta[name=color-scheme]').content = color.colorScheme;
    // The static picture follows the OS. A saved preference can override it.
    const useDark = color.colorScheme === 'dark';
    for (const source of all<HTMLSourceElement>('.screenshot source, .zoom source')) {
      source.media = useDark ? 'all' : 'not all';
      const link = source.closest('a');
      if (link) link.href = useDark ? source.srcset : select<HTMLImageElement>('img', link).src;
    }
  };
  window.addEventListener('storage', event => {
    if (!event.newValue || ![storedKey, 'lingfern-appearance-v1'].includes(event.key ?? '')) return;
    try {
      const data = JSON.parse(event.newValue);
      if (event.key === storedKey) {
        const valid = (value: string) => ['text', 'icon', 'both'].includes(value);
        if (valid(data.desktop)) root.dataset.desktopNav = data.desktop;
        display();
      } else {
        root.dataset.theme = appearanceMode(data.mode);
        root.dataset.palette = paletteId(data.palette);
        sync();
      }
    } catch { /* Keep the last usable appearance. */ }
  });
  display();
  sync();
  dark.addEventListener('change', sync);
  watchNavigationHeight();
  touchFeedback();
}

function setupPickers() {
  scrollbarVisibility('.setting-menu-scroll');
  for (const menu of all<HTMLDetailsElement>('.picker')) {
    const summary = select('summary', menu);
    const panel = select('.options', menu);
    const list = select('.setting-menu-scroll', panel);
    const choices = all<HTMLAnchorElement>('a', list);
    let stopWatching: (() => void) | undefined;
    const fit = () => {
      if (!menu.open) return;
      const { top, bottom } = summary.getBoundingClientRect();
      const above = top - select('.mast').offsetHeight - 16;
      const below = innerHeight - bottom - 16;
      const up = below < 240 && above > below;
      menu.toggleAttribute('data-above', up);
      panel.style.maxHeight = Math.min(460, Math.max(88, up ? above : below)) + 'px';
    };
    // The native toggle event can run after the first paint. Size the scroll
    // area and reveal the current choice before the opening frame instead.
    const syncOpen = () => {
      stopWatching?.();
      stopWatching = undefined;
      if (!menu.open) return;
      fit();
      const chosen = select(menu.dataset.auto === 'true' ? '[data-choice=browser]' : '[aria-current]', list);
      if (chosen && document.activeElement === summary) list.scrollTop = chosen.offsetTop - (list.clientHeight - chosen.offsetHeight) / 2;
      stopWatching = dismissOnScroll(panel, () => { menu.open = false; });
    };
    new MutationObserver(syncOpen).observe(menu, { attributes: true, attributeFilter: ['open'] });
    if (menu.open) syncOpen();
    menu.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        menu.open = false;
        summary.focus({ preventScroll: true });
        return;
      }
      if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      menu.open = true;
      fit();
      const i = choices.indexOf(document.activeElement as HTMLAnchorElement);
      const last = choices.length - 1;
      const up = event.key === 'ArrowUp';
      const next = i < 0 ? (up ? last : 0) : (i + (up ? -1 : 1) + choices.length) % choices.length;
      const option = choices[event.key === 'Home' ? 0 : event.key === 'End' ? last : next];
      option.focus({ preventScroll: true });
      if (option.offsetTop < list.scrollTop) list.scrollTop = option.offsetTop;
      else if (option.offsetTop + option.offsetHeight > list.scrollTop + list.clientHeight) {
        list.scrollTop = option.offsetTop + option.offsetHeight - list.clientHeight;
      }
    });
    window.addEventListener('resize', fit);
    document.addEventListener('pointerdown', ev => { if (menu.open && !menu.contains(ev.target as Node)) menu.open = false; });
    menu.addEventListener('focusout', ev => { if (ev.relatedTarget && !menu.contains(ev.relatedTarget as Node)) menu.open = false; });
    if (menu.matches('.topics')) list.addEventListener('click', event => {
      if (event.target instanceof Element && event.target.closest('a')) menu.open = false;
    });
  }
}

const detected = () => browserLocale(navigator.languages.length ? navigator.languages : [navigator.language]);
function savedChoice(): Language | 'browser' {
  try {
    const data = JSON.parse(localStorage.getItem(storedKey) ?? 'null');
    if (data && data.followBrowser !== true && languages.includes(data.locale)) return data.locale as Language;
  } catch { /* Storage can be disabled for public pages. */ }
  return 'browser';
}

function setupLanguage() {
  let preferred = savedChoice();
  const selected = preferred === 'browser' ? detected() : preferred;
  const fixed = docsRoute(location.pathname, locale)?.fixed;
  if (!fixed && selected !== locale) {
    const next = docsPath(selected, page);
    if (navigator.onLine) {
      location.replace(next + location.hash);
      return true;
    }
    void offlineDocument(next, selected).then(cached => { if (cached) location.replace(next + location.hash); }).catch(() => {});
  }
  const menu = select<HTMLDetailsElement>('.language');
  menu.dataset.auto = String(preferred === 'browser' && locale === selected);
  const summary = select('summary', menu);
  const choices = all<HTMLAnchorElement>('[data-choice]', menu);
  const reset = () => { menu.open = false; summary.focus({ preventScroll: true }); };
  let pending = false;
  for (const link of choices) link.addEventListener('click', event => {
    if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    if (pending) return;
    pending = true;
    const choice = link.dataset.choice as Language | 'browser';
    const lang = choice === 'browser' ? detected() : choice;
    const next = docsPath(lang, page);
    const switchLanguage = async () => {
      if (!navigator.onLine && lang !== locale && !await offlineDocument(next, lang)) {
        announce(t.needsNetwork);
        return;
      }
      menu.setAttribute('aria-busy', 'true');
      try {
        const { saveDocumentLanguage } = await import('../app/initialInterface');
        await saveDocumentLanguage(choice);
      } catch { /* The fixed link and local display cache also work without IndexedDB. */ }
      try {
        const saved = JSON.parse(localStorage.getItem(storedKey) ?? '{}');
        localStorage.setItem(storedKey, JSON.stringify({ desktop: saved?.desktop ?? 'text', mobile: saved?.mobile ?? 'both', locale: lang, followBrowser: choice === 'browser' }));
      } catch { /* Public, language-specific links work without local storage. */ }
      preferred = choice;
      menu.dataset.auto = String(choice === 'browser');
      reset();
      if (lang !== locale) location.assign(next + location.hash);
    };
    void switchLanguage().catch(() => announce(t.needsNetwork)).finally(() => { pending = false; menu.removeAttribute('aria-busy'); });
  });
  const follow = async (choice: Language | 'browser') => {
    const lang = choice === 'browser' ? detected() : choice;
    const next = docsPath(lang, page);
    if (lang !== locale && !navigator.onLine && !await offlineDocument(next, lang)) {
      announce(t.needsNetwork);
      return;
    }
    if (pending || choice !== preferred) return;
    menu.dataset.auto = String(choice === 'browser');
    if (lang !== locale) location.replace(next + location.hash);
  };
  window.addEventListener('storage', event => {
    if (event.key !== storedKey || pending || !event.newValue) return;
    const choice = savedChoice();
    // Changes to navigation layout use the same key. Leave an explicitly linked
    // edition alone unless the reader actually changed the language.
    if (preferred === choice) return;
    preferred = choice;
    void follow(choice).catch(() => announce(t.needsNetwork));
  });
  window.addEventListener('languagechange', () => {
    if (menu.dataset.auto === 'true' && preferred === 'browser') void follow('browser').catch(() => announce(t.needsNetwork));
  });
}

function setupSearch() {
  const panel = select('.search-panel');
  const modal = panel instanceof HTMLDialogElement ? panel : undefined;
  const content = select('#index-content');
  const query = select<HTMLInputElement>('input', panel);
  const list = select('ol', panel);
  const status = select('p', panel);
  let search: ReturnType<typeof makeSearch> | undefined;
  let loading: Promise<void> | undefined;
  let timer = 0;
  const show = () => {
    clearTimeout(timer);
    timer = 0;
    if (content) content.hidden = !!search && !!query.value.trim();
    if (!search && query.value.trim()) return;
    list.replaceChildren();
    status.textContent = '';
    if (!search || !query.value.trim()) return;
    const { hits, terms } = search(query.value);
    status.textContent = hits.length ? t.results + ' · ' + hits.length.toLocaleString(locale) : t.empty;
    for (const hit of hits) {
      const item = document.createElement('li');
      const a = document.createElement('a');
      a.href = docsPath(locale, hit.entry.slug) + (hit.id ? '#' + hit.id : '');
      const heading = document.createElement('strong');
      const fragment = document.createElement('span');
      const type = document.createElement('small');
      markMatches(heading, hit.entry.title, terms, locale);
      markMatches(fragment, hit.text, terms, locale);
      const detail = hit.heading || t.groups[hit.entry.group as keyof typeof t.groups];
      markMatches(type, detail, terms, locale);
      a.appendChild(heading);
      if (detail !== hit.entry.title) a.appendChild(type);
      if (hit.text && hit.text !== hit.entry.title && hit.text !== detail) a.appendChild(fragment);
      if (modal) a.addEventListener('click', () => modal.close());
      item.appendChild(a);
      list.appendChild(item);
    }
  };
  const load = async () => {
    status.textContent = '';
    query.setAttribute('aria-busy', 'true');
    try {
      const result = await fetch(docsPath(locale, 'search.json'), { credentials: 'omit' });
      if (!result.ok) throw Error('SEARCH');
      const index: SearchEntry[] = await result.json();
      search = makeSearch(index, locale, t.groups);
      show();
    } catch { status.textContent = t.unavailable; }
    finally { query.removeAttribute('aria-busy'); loading = undefined; }
  };
  const open = () => {
    if (modal) showModal(modal);
    query.focus();
    query.select();
    if (!search && !loading) loading = load();
  };
  for (const button of all('[data-search]')) button.addEventListener('click', () => {
    button.focus({ preventScroll: true });
    open();
  });
  if (!modal) {
    select('.find').addEventListener('click', () => query.focus());
    query.addEventListener('focus', () => { if (!search && !loading) loading = load(); });
  }
  if (!/Mac|iPhone|iPad/.test(navigator.platform)) for (const key of all('.find kbd')) key.textContent = 'Ctrl K';
  query.addEventListener('input', () => {
    clearTimeout(timer);
    // The initial fetch renders the latest query. A second, delayed render
    // would remove a result just as the reader moves keyboard focus to it.
    if (!search) loading ??= load();
    else timer = window.setTimeout(show, 85);
  });
  panel.addEventListener('keydown', event => {
    if (event.isComposing) return;
    if (event.key === 'Escape') {
      // A native search field would otherwise consume Escape to clear its value.
      event.preventDefault();
      if (modal) dismiss(modal);
      else { query.value = ''; show(); query.focus(); }
      return;
    }
    const enter = event.key === 'Enter' && event.target === query;
    if (!enter && event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    const from = document.activeElement as HTMLElement;
    if (from !== query && !list.contains(from)) return;
    event.preventDefault();
    const value = query.value;
    const navigate = () => {
      if (!search || document.activeElement !== from || query.value !== value || (modal && !modal.open)) return;
      if (timer) show();
      if (enter) return list.querySelector('a')?.click();
      const results = [query, ...all('a', list)];
      const index = results.indexOf(from);
      if (index >= 0) results[(index + (event.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length].focus();
    };
    if (search) navigate();
    else if (value.trim()) void (loading ??= load()).then(navigate);
  });
  // The closing dialog suppresses key events. Catch a new search shortcut
  // before that guard so Escape followed immediately by Ctrl/Command+K works.
  document.addEventListener('keydown', event => {
    const modifier = event.ctrlKey || event.metaKey;
    if (event.isComposing || event.altKey || !(modifier ? event.key.toLowerCase() === 'k' : event.key === '/')) return;
    const dialog = select<HTMLDialogElement>('dialog[open]');
    if (dialog && !dialog.dataset.closing) return;
    if (!dialog && event.target === query) return;
    event.preventDefault();
    if (dialog && dialog !== modal) dialog.close();
    open();
  }, true);
}

function copy(text: string) {
  if (!navigator.clipboard) { announce(t.copyError); return; }
  void navigator.clipboard.writeText(text).then(() => announce(t.copied), () => announce(t.copyError));
}

function setupScreenshots(zoom: HTMLDialogElement) {
  const frame = select('figure', zoom);
  const toggle = select('button', frame);
  for (const link of all<HTMLAnchorElement>('.screenshot')) link.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const picture = select('picture', link).cloneNode(true) as HTMLPictureElement;
    select<HTMLImageElement>('img', picture).loading = 'eager';
    toggle.replaceChildren(picture);
    toggle.setAttribute('aria-pressed', 'false');
    link.focus({ preventScroll: true });
    showModal(zoom);
  });
  toggle.addEventListener('click', event => {
    const bounds = toggle.getBoundingClientRect();
    const enlarge = toggle.getAttribute('aria-pressed') !== 'true';
    toggle.setAttribute('aria-pressed', String(enlarge));
    if (!enlarge) return;
    // Centre the point the reader tapped, or the image centre for the keyboard.
    const x = event.detail ? (event.clientX - bounds.left) / bounds.width : .5;
    const y = event.detail ? (event.clientY - bounds.top) / bounds.height : .5;
    const left = x * frame.scrollWidth - frame.clientWidth / 2;
    frame.scrollTo(left - (root.dir === 'rtl' ? frame.scrollWidth - frame.clientWidth : 0), y * frame.scrollHeight - frame.clientHeight / 2);
  });
}

// Scroll only the catalogue. Scrolling the link into view can move the article
// itself when the catalogue is reattached after a viewport change.
function revealCurrentArticle(sidebar: HTMLElement, drawer?: HTMLDialogElement) {
  const current = select('[aria-current="page"]', sidebar);
  if (!current?.offsetHeight) return;
  const nav = select('nav', sidebar);
  const pane = drawer ?? (nav.scrollHeight > nav.clientHeight ? nav : sidebar);
  const bounds = pane.getBoundingClientRect();
  const top = drawer ? select('form', drawer).getBoundingClientRect().bottom : bounds.top;
  const item = current.getBoundingClientRect();
  if (item.top < top || item.bottom > bounds.bottom) {
    pane.scrollTop += (item.top + item.bottom - top - bounds.bottom) / 2;
  }
}

const mobile = matchMedia('(max-width: 950px)');

function setupReading() {
  const zoom = select<HTMLDialogElement>('.zoom');
  if (zoom) setupScreenshots(zoom);
  const drawer = select<HTMLDialogElement>('#drawer');
  const sidebar = select('#catalogue');
  const trigger = select('[data-drawer]');
  if (mobile.matches) drawer.appendChild(sidebar);
  mobile.addEventListener('change', () => {
    if (mobile.matches) drawer.appendChild(sidebar);
    else {
      drawer.close();
      drawer.parentElement!.insertBefore(sidebar, drawer);
      revealCurrentArticle(sidebar);
    }
  });
  matchMedia('(min-height: 560px)').addEventListener('change', () => {
    if (!mobile.matches) revealCurrentArticle(sidebar);
  });
  trigger.addEventListener('click', () => {
    // WebKit does not focus a tapped button before opening its dialog.
    trigger.focus({ preventScroll: true });
    showModal(drawer);
    revealCurrentArticle(sidebar, drawer);
  });
  select('[data-copy-page]').addEventListener('click', () => copy(location.origin + docsPath(locale, page)));
  for (const link of all<HTMLAnchorElement>('.heading-link')) link.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    copy(location.origin + docsPath(locale, page) + link.hash);
  });
  for (const button of all('[data-copy-code]')) button.addEventListener('click', () => copy(select('code', button.closest('.code-block')!).textContent!));
  for (const button of all<HTMLButtonElement>('.diagram')) button.addEventListener('click', () => {
    const block = button.previousElementSibling as HTMLElement;
    if (!block?.matches('.code-block')) return;
    const target = block.cloneNode(true) as HTMLElement;
    button.replaceWith(target);
    void import('../app/writing/chatMarkdown').then(({ drawDiagrams }) => {
      drawDiagrams([target], new AbortController().signal);
    }).catch(() => target.replaceWith(button));
  });
}

// Only keep layout, scoped to the tab and article. Search terms, open dialogs
// and language popovers should never be persisted or replayed on refresh.
function restoreLayout() {
  const key = 'lingfern-reader-layout';
  const groups = all<HTMLDetailsElement>('#catalogue details,.inline-toc');
  const panes = all('.sidebar,.sidebar nav,.toc nav,.table-wrap,.code-block pre');
  let restored = false;
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) ?? 'null');
    sessionStorage.removeItem(key);
    const entry = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    if (entry?.type === 'reload' && saved?.path === location.pathname && saved.locale === locale) {
      if (Array.isArray(saved.open) && saved.open.length === groups.length) {
        groups.forEach((group, i) => { group.open = saved.open[i] === true; });
      }
      if (Array.isArray(saved.scroll)) {
        panes.forEach((pane, i) => {
          const pair = saved.scroll[i];
          if (Array.isArray(pair) && pair.length === 2 && pair.every(Number.isFinite)) pane.scrollTo(pair[0], pair[1]);
        });
        restored = true;
      }
    }
  } catch { /* Native restoration also works without session storage. */ }
  if (page && !restored) revealCurrentArticle(select('#catalogue'));
  window.addEventListener('pagehide', () => {
    try {
      if (select<HTMLInputElement>('.inline-search input')?.value) return;
      sessionStorage.setItem(key, JSON.stringify({
        path: location.pathname, locale, open: groups.map(group => group.open),
        scroll: panes.map(pane => [pane.scrollLeft, pane.scrollTop]),
      }));
    } catch { /* The reader remains available without storage. */ }
  });
  restoreReloadScroll({ keepFragmentPosition: true, onReady: () => { delete root.dataset.appearancePending; } });
}

function readingProgress(bar: HTMLButtonElement) {
  const prose = select('.reading .prose');
  const mast = select('.mast');
  const tools = select('.reader-tools');
  const fill = select('.reading-fill', bar);
  let previous = 0, completed = false, timer = 0;
  return (y: number) => {
    const rect = prose.getBoundingClientRect();
    const inset = mast.offsetHeight + (mobile.matches ? tools.offsetHeight : 0);
    // Finish at the last line, before related links. For a short article
    // measure just the scroll needed to bring the whole text into view.
    const end = y + rect.bottom - innerHeight;
    const start = rect.height > innerHeight - inset ? y + rect.top - inset : 0;
    const fraction = Math.min(1, Math.max(0, (y - start) / Math.max(1, end - start)));
    if (fraction === previous) return;
    previous = fraction;
    fill.style.transform = `scaleX(${fraction})`;
    if (fraction === 0) {
      bar.disabled = true;
      completed = false;
      clearTimeout(timer);
      delete bar.dataset.hint;
    } else if (bar.disabled || (!completed && fraction > .985)) {
      bar.disabled = false;
      completed = fraction > .985;
      bar.dataset.hint = '';
      clearTimeout(timer);
      timer = window.setTimeout(() => { delete bar.dataset.hint; }, 2000);
    }
  };
}

function setupScroll() {
  const top = select<HTMLButtonElement>(page ? '.reading-bar' : '.to-top');
  const progress = page ? readingProgress(top) : null;
  const links = all<HTMLAnchorElement>(page ? '.toc nav a' : '.topics nav a');
  const inline = all<HTMLAnchorElement>('.inline-toc nav a');
  const sections = links.map(a => document.getElementById(decodeURIComponent(a.hash.slice(1)))!);
  const scroll = select('.toc nav');
  top.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    select('#main').focus({ preventScroll: true });
  });
  let pending = false, current = -1;
  const update = () => {
    pending = false;
    const y = scrollY, height = root.scrollHeight - innerHeight;
    // Headings follow the document order. Avoid reading every layout box on
    // each frame of a scroll through a long reference page.
    let start = 0, end = sections.length;
    if (y >= height - 2) start = end;
    while (start < end) {
      const mid = (start + end) >>> 1;
      if (sections[mid].getBoundingClientRect().top <= 145) start = mid + 1;
      else end = mid;
    }
    const next = start - 1;
    if (progress) progress(y);
    else {
      const hidden = y < innerHeight * .7 || y > height - 84;
      if (top.hidden !== hidden) top.hidden = hidden;
    }
    if (current === next) return;
    links[current]?.removeAttribute('aria-current');
    inline[current]?.removeAttribute('aria-current');
    current = next;
    const active = links[current];
    if (!active) return;
    active.setAttribute('aria-current', 'location');
    inline[current]?.setAttribute('aria-current', 'location');
    if (scroll && scroll.clientHeight) {
      const rect = active.getBoundingClientRect(), box = scroll.getBoundingClientRect();
      if (rect.top < box.top || rect.bottom > box.bottom) scroll.scrollTop += rect.top - box.top - box.height * .35;
    }
  };
  const tick = () => { if (!pending) { pending = true; requestAnimationFrame(update); } };
  window.addEventListener('scroll', tick, { passive: true });
  window.addEventListener('resize', tick);
  new ResizeObserver(tick).observe(document.body);
  update();
}

function setupOffline() {
  const panel = select('.download');
  if (!import.meta.env.PROD || !('serviceWorker' in navigator) || !('caches' in window) || !window.isSecureContext) { panel.hidden = true; return; }
  const button = select<HTMLButtonElement>('button', panel);
  const label = select('span', button);
  const progress = select<HTMLProgressElement>('progress', panel);
  const status = select('small', panel);
  // Reuse the app worker if available. Register a new worker only on explicit save.
  if (!navigator.serviceWorker.controller) status.textContent = t.firstOffline;
  void savedEdition(locale).then(saved => { if (saved) label.textContent = t.update; }).catch(() => {});
  const install = async () => {
    button.disabled = true;
    const first = !navigator.serviceWorker.controller;
    const phase = (text: string) => {
      status.textContent = text;
      progress.setAttribute('aria-label', text);
    };
    progress.hidden = false;
    progress.removeAttribute('value');
    try {
      if (first) {
        phase(t.preparingOffline);
        await waitForOfflineWorker(undefined, value => { progress.value = value / 2; });
      }
      phase(t.downloading);
      progress.value = first ? .5 : 0;
      await saveOffline(locale, value => { progress.value = first ? (1 + value) / 2 : value; });
      status.textContent = t.saved;
      label.textContent = t.update;
    } catch { status.textContent = (await savedEdition(locale).catch(() => undefined)) ? t.keep : t.failed; }
    finally { progress.hidden = true; button.disabled = false; }
  };
  button.addEventListener('click', () => { void install(); });
}

setupAppearance();
const navigatingToLanguage = setupLanguage();
setupPickers();
setupSearch();
if (page) setupReading();
setupOffline();
root.dataset.enhanced = '';
delete root.dataset.readerStarting;
if (!navigatingToLanguage) restoreLayout();
setupScroll();
for (const dialog of all<HTMLDialogElement>('dialog')) {
  const requestClose = (event: Event) => {
    event.preventDefault();
    dismiss(dialog);
  };
  dialog.addEventListener('cancel', requestClose);
  dialog.addEventListener('submit', requestClose);
  let outside = false;
  const backdrop = (event: MouseEvent) => {
    const r = dialog.getBoundingClientRect();
    return event.target === dialog && (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom);
  };
  dialog.addEventListener('pointerdown', event => { outside = backdrop(event); });
  dialog.addEventListener('click', event => { if (outside && backdrop(event)) dismiss(dialog); outside = false; });
}
if (!navigatingToLanguage) delete root.dataset.localePending;
