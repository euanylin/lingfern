import { appearanceMode, applyAppearance, paletteId } from './shared/palettes';
import './validationConfig';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { App, prepareEntrySections } from './app/App';
import './app/style.css';
import { loadUiLocale } from './locales';
import { initialLocale } from './app/i18n';
import { db } from './data/db';
import { publicPageStateSchema } from './shared/prerender';
import { isPublicDocument } from './shared/seo';
import { prepareDailyQuote } from './app/DailyQuote';
import { applyInterfaceDisplay, defaultInterface, readInitialInterface } from './app/initialInterface';
import { localeDirection } from './shared/locale';

// Open local storage while the required interface language is downloading.
void db.open().catch(() => { /* App.load reports storage failures with its normal retry. */ });

// Route chunks import this shell; finish module evaluation before awaiting them.
async function boot() {
  const sections = prepareEntrySections(location.pathname);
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
      const state = publicPageStateSchema.parse(JSON.parse(initial));
      if (state.path !== location.pathname || !isPublicDocument(state.path, location.search)) throw new Error('PUBLIC_PAGE_MISMATCH');
      await Promise.all([sections, loadUiLocale(state.locale ?? 'en')]);
      for (const element of root.querySelectorAll<HTMLElement>('[data-public-style]')) {
        element.style.cssText = element.dataset.publicStyle!;
        delete element.dataset.publicStyle;
        for (const name of [...element.classList]) if (name.startsWith('public-style-')) element.classList.remove(name);
        if (!element.classList.length) element.removeAttribute('class');
      }
      hydrateRoot(root, <App initialPage={state} initialInterface={initialInterface}/>);
      return;
    } catch { /* Ordinary rendering retains the existing load error and retry UI. */ }
  }
  delete root.dataset.publicPage;
  createRoot(root).render(<App initialInterface={initialInterface}/>);
}
void boot();
