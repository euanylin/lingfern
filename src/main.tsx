import { appearanceMode, applyAppearance, paletteId } from './shared/palettes';
import './validationConfig';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { App, prepareEntrySections } from './app/App';
import './app/style.css';
import { loadUiLocale } from './locales';
import { copy, initialLocale } from './app/i18n';
import { db } from './data/db';
import { loadRuntimeResources } from './data/runtimeResources';
import { publicPageStateSchema } from './shared/prerender';
import { isPublicDocument } from './shared/seo';
import { prepareDailyQuote } from './app/prepareDailyQuote';
import { applyInterfaceDisplay, defaultInterface, readInitialInterface } from './app/initialInterface';
import { localeDirection, localeSchema } from './shared/locale';
import { restoreUpdateReload } from './app/serviceWorkerUpdate';

restoreUpdateReload();

async function openStorage() {
  let notice: HTMLParagraphElement | undefined;
  async function blocked() {
    if (notice) return;
    notice = document.createElement('p');
    let locale = initialLocale();
    try {
      const saved = JSON.parse(localStorage.getItem('lingfern-interface-v1') ?? 'null');
      const choice = localeSchema.safeParse(saved?.locale);
      if (choice.success && !saved.followBrowser) locale = choice.data;
    } catch { /* Use the browser language. */ }
    try { await loadUiLocale(locale); } catch { locale = 'en'; }
    // The other tab may have closed while the translation loaded.
    if (!notice) return;
    notice.className = 'storage-wait';
    notice.lang = locale;
    notice.dir = localeDirection(locale);
    notice.setAttribute('role', 'status');
    notice.textContent = copy[locale].storageBlocked;
    document.body.insertBefore(notice, document.getElementById('root'));
  }
  db.on('blocked', blocked);
  try { await db.open(); }
  catch { /* App.load handles storage errors and retry. */ }
  finally {
    db.on('blocked').unsubscribe(blocked);
    notice?.remove();
    notice = undefined;
  }
}
void openStorage();

// Route chunks import this shell; finish module evaluation before awaiting them.
async function boot() {
  const sections = prepareEntrySections(location.pathname);
  const initialLibraryCheck = location.pathname === '/library' ? loadRuntimeResources('verify') : undefined;
  void initialLibraryCheck?.catch(() => {}); // The resource list owns errors and retry.
  prepareDailyQuote();
  const locale = initialLocale();
  const treeEntry = location.pathname === '/library/trees';
  const initialInterface = await readInitialInterface(locale, treeEntry, location.pathname === '/writing').catch(() => {
    // The blocking appearance script has already restored the last local selection.
    const { theme, palette } = document.documentElement.dataset;
    return { ...defaultInterface(locale), theme: appearanceMode(theme), palette: paletteId(palette) };
  });
  if (treeEntry && (initialInterface.hasTreeDraft || new URLSearchParams(location.search).get('q'))) document.documentElement.dataset.treeRestorePending = '';
  else delete document.documentElement.dataset.treeRestorePending;
  const root = document.getElementById('root')!;
  const initial = root.dataset.publicPage;
  if (initial && document.documentElement.lang !== initialInterface.locale) document.documentElement.dataset.localePending = '';
  else delete document.documentElement.dataset.localePending;
  applyInterfaceDisplay(initialInterface.locale, initialInterface.desktopNavDisplay, initialInterface.mobileNavDisplay, initialInterface.followBrowser);
  applyAppearance(initialInterface.theme, initialInterface.palette);
  try { await loadUiLocale(initialInterface.locale); } catch { /* App.load offers retry. */ }
  document.documentElement.lang = initialInterface.locale;
  document.documentElement.dir = localeDirection(initialInterface.locale);
  if (initial) {
    try {
      const reference = document.querySelector<HTMLTemplateElement>('template[data-public-reference]');
      const state = publicPageStateSchema.parse({
        ...JSON.parse(initial),
        ...JSON.parse(reference?.dataset.publicReference ?? '{}'),
      });
      reference?.remove();
      if (state.path !== location.pathname || !isPublicDocument(state.path, location.search)) throw new Error('PUBLIC_PAGE_MISMATCH');
      await Promise.all([sections, loadUiLocale(state.locale ?? 'en')]);
      for (const element of root.querySelectorAll<HTMLElement>('[data-public-style]')) {
        element.style.cssText = element.dataset.publicStyle!;
        delete element.dataset.publicStyle;
        for (const name of [...element.classList]) if (name.startsWith('public-style-')) element.classList.remove(name);
        if (!element.classList.length) element.removeAttribute('class');
      }
      hydrateRoot(root, <App initialPage={state} initialInterface={initialInterface} initialLibraryCheck={initialLibraryCheck}/>);
      return;
    } catch { /* Ordinary rendering retains the existing load error and retry UI. */ }
  }
  delete root.dataset.publicPage;
  createRoot(root).render(<App initialInterface={initialInterface} initialLibraryCheck={initialLibraryCheck}/>);
}
void boot();
