// Restore presentation before styles and public prerendered content can paint.
(() => {
  let mode = 'system', palette = 'basic', cached = false, displayCached = false;
  const root = document.documentElement;
  const entry = document.currentScript?.dataset;
  let language = root.lang;
  try {
    const saved = JSON.parse(localStorage.getItem('lingfern-appearance-v1') || 'null');
    if (saved && ['system', 'light', 'dark'].includes(saved.mode)) { mode = saved.mode; cached = true; }
    if (saved && ["basic", "original", "ruby", "coral", "terracotta", "amber", "honey", "olive", "lime", "moss", "sage", "pine", "jade", "mint", "teal", "lagoon", "cyan", "ice", "sky", "ocean", "cobalt", "indigo", "iris", "violet", "lavender", "plum", "orchid", "magenta", "rose", "blush", "cocoa", "sand", "slate"].includes(saved.palette)) palette = saved.palette;
  } catch { /* Storage may be unavailable; the neutral default remains usable. */ }
  const treeEntry = typeof location !== 'undefined' && location.pathname === '/library/trees';
  try {
    const display = JSON.parse(localStorage.getItem('lingfern-interface-v1') || 'null');
    if (display && ['text', 'icon', 'both'].includes(display.desktop) && ['text', 'icon', 'both'].includes(display.mobile)) {
      root.dataset.desktopNav = display.desktop;
      root.dataset.mobileNav = display.mobile;
      displayCached = true;
      if (!display.followBrowser && typeof display.locale === 'string' && !display.locale.startsWith('/')) language = display.locale;
      if (display.locale !== root.lang) root.dataset.localePending = '';
    }
  } catch { /* The application will read the saved interface directly. */ }
  if (entry?.entryModules && (!location.search || treeEntry)) {
    try {
      const hints = JSON.parse(entry.entryModules);
      const preload = key => {
        if (!Object.hasOwn(hints, key) || !Array.isArray(hints[key])) return;
        for (const file of hints[key]) {
          if (!/^assets\/[\w.~@+-]+\.js$/.test(file)) continue;
          const link = document.createElement('link');
          link.rel = 'modulepreload';
          if (file.startsWith('assets/dailyQuoteOnDemand-')) link.fetchPriority = 'high';
          link.crossOrigin = 'anonymous';
          link.href = '/' + file;
          document.head.appendChild(link);
        }
      };
      preload(location.pathname);
      preload(language);
      // Only warm the introduction for a fresh root visit. The app still chooses the destination.
      if (location.pathname === '/' && !cached && !displayCached && localStorage.getItem('lingfern.onboarding.seen') !== '1') {
        indexedDB.databases?.().then(databases => {
          if (location.pathname === '/' && !databases.some(db => db.name === 'lingfern')) preload('/introduction');
        }).catch(() => {});
      }
    } catch { /* Normal dynamic imports still load the active page. */ }
  }
  if (typeof location !== 'undefined' && location.pathname === '/writing') {
    try {
      const rails = JSON.parse(sessionStorage.getItem('lingfern-writing-rails-v1') || 'null');
      if (Array.isArray(rails) && rails.length === 4 && rails[0] === window.innerWidth) {
        const [, documents, assistant, toolbarHidden] = rails;
        if (Number.isInteger(documents) && documents >= 0 && documents <= 380 &&
          Number.isInteger(assistant) && assistant >= 0 && assistant <= 520 &&
          documents + assistant <= window.innerWidth) {
          root.style.setProperty('--writing-entry-docs', documents + 'px');
          root.style.setProperty('--writing-entry-ai', assistant + 'px');
          if (assistant) root.dataset.writingEntryAssistant = '';
          if (toolbarHidden === true) root.dataset.writingEntryToolbarHidden = '';
        }
      }
    } catch { /* A fresh tab starts with the default layout. */ }
  }
  if (treeEntry && cached) document.documentElement.dataset.treeRestorePending = '';
  if (!cached || !displayCached || treeEntry || 'localePending' in root.dataset) {
    if (!cached || !displayCached) root.dataset.appearancePending = '';
    // New visitors can paint the public document as soon as styles arrive. Do not
    // reveal defaults over an existing profile whose localStorage cache was cleared.
    if (!cached && !displayCached && entry?.prerendered !== undefined) {
      try {
        indexedDB.databases?.().then(databases => {
          if (databases.some(db => db.name === 'lingfern') || !('appearancePending' in root.dataset)) return;
          if (typeof location !== 'undefined' && location.pathname === '/writing') root.dataset.writingEntryEmpty = '';
          delete root.dataset.appearancePending;
        }).catch(() => {});
      } catch { /* Leave the normal storage and timeout fallback in place. */ }
    }
    const reveal = () => { delete root.dataset.appearancePending; delete root.dataset.treeRestorePending; delete root.dataset.localePending; };
    window.addEventListener('error', reveal, { once: true });
    window.addEventListener('unhandledrejection', reveal, { once: true });
    setTimeout(reveal, 3000);
  }
  document.documentElement.dataset.theme = mode;
  document.documentElement.dataset.palette = palette;
})();

// Leave an inert copy of the Writing controls in place until the editor restores them.
(() => {
  if (typeof location === 'undefined') return;
  const key = 'lingfern-writing-refresh-v2';
  const bars = '.writing-editor-toolbar,.writing-word-menu,.writing-word-tools,.writing-word-command-row,.docx-ruler-frame,.writing-footer';
  const panels = '.writing-documents-header,.writing-documents-tools,.writing-documents-scroll,.writing-documents-footer,.writing-chat-header,.writing-chat-empty,.writing-compose-options,.writing-compose-actions > button';
  const privateFields = '.writing-documents-folder > span, .writing-documents-meta > bdi, .writing-documents-rename';
  const tags = new Set('section div ul li h2 p br details summary form span a button label input select option fieldset bdi strong small b i u s svg g path rect circle line polygon polyline ellipse text'.split(' '));
  const attributes = /^(?:class|dir|lang|role|type|value|disabled|selected|checked|hidden|placeholder|aria-(?:hidden|pressed|expanded|selected)|data-[\w-]+|viewBox|width|height|x|y|x[12]|y[12]|cx|cy|r|rx|ry|d|points|transform|fill|fill-rule|stroke|stroke-width|stroke-linecap|stroke-linejoin|stroke-dasharray)$/;
  const paintStyle = /^(?:--[\w-]+|color|background-color|display|font-family|font-weight|font-size)$/;
  const cssAsset = /^\/assets\/[\w.~@+-]+\.css$/;
  const styleSheets = () => [...document.querySelectorAll('head link[rel=stylesheet]')].map(link => new URL(link.href))
    .filter(url => url.origin === location.origin && cssAsset.test(url.pathname)).map(url => url.pathname);

  function capture(node, included = false, rail = false) {
    if (node.nodeType === 3) return included ? node.data : null;
    if (node.nodeType === 1 && node.hasAttribute('data-title-id')) {
      const title = node.defaultValue ?? node.textContent;
      const name = node.matches('.writing-filename') ? 'writing-refresh-filename' : node.className;
      // Keep only the translated placeholder and opaque references to other titles.
      const text = title === node.closest('.writing-page').dataset.untitled ? title : '';
      return ['span', { class: name, dir: 'auto', 'data-title-id': node.dataset.titleId }, [text], 0, {}];
    }
    if (rail && node.nodeType === 1 && node.matches('.writing-chat-compose > textarea')) {
      return ['span', { class: 'writing-compose-hint' }, [node.placeholder], 0, {}];
    }
    if (node.nodeType !== 1 || !tags.has(node.localName) || node.matches('.setting-menu,.writing-dropdown,[popover],input[type=file],[role=menu]')) return null;
    // Preserve the visible paper at its current zoom without copying any document content.
    if (node.matches('.writing-word-pages')) {
      const area = node.getBoundingClientRect();
      const sheets = [];
      for (const page of node.querySelectorAll('.writing-word-surface .docx-page')) {
        const box = page.getBoundingClientRect();
        if (box.top >= area.bottom) break;
        if (box.bottom <= area.top || !box.width || !box.height) continue;
        sheets.push(['div', { class: 'writing-refresh-sheet' }, [], 0, {
          '--sheet-x': (box.left - area.left) + 'px', '--sheet-y': (box.top - area.top) + 'px',
          '--sheet-width': box.width + 'px', '--sheet-height': box.height + 'px',
        }]);
      }
      return ['div', { class: 'writing-refresh-pages' }, sheets, 0, {
        '--pages-x': area.x + 'px', '--pages-y': area.y + 'px',
        '--pages-width': area.width + 'px', '--pages-height': area.height + 'px',
      }];
    }
    const controls = rail ? panels : bars;
    const copy = included || node.matches(controls);
    if (!copy && !node.querySelector(controls)) return null;
    if (rail && node.matches(privateFields)) return null;
    if (rail && node.matches('.writing-compose-options .setting-trigger bdi')) {
      return ['bdi', {}, [node.textContent.split(' · ')[0]], 0, {}];
    }
    const attrs = Object.fromEntries([...node.attributes].filter(attr => attributes.test(attr.name)).map(attr => [attr.name, attr.value]));
    if (rail) delete attrs['data-value'];
    if (node.localName === 'input') {
      if (rail) delete attrs.value;
      else {
        // Keep the applied formatting, never the text being typed into a picker.
        attrs.value = node.dataset.committed ?? node.value;
        delete attrs['data-committed'];
        if (node.matches('.writing-word-setting input')) attrs['aria-expanded'] = 'false';
      }
    }
    if (node.localName === 'option' && node.selected) attrs.selected = '';
    let nodes = [...node.childNodes];
    if (rail && node.matches('.writing-documents-scroll')) {
      const { top, bottom } = node.getBoundingClientRect();
      nodes = [...node.querySelectorAll('.writing-documents-row,.writing-documents-folder,.writing-documents-caption,.writing-documents-empty')];
      const visible = [];
      for (const child of nodes) {
        const box = child.getBoundingClientRect();
        if (box.top >= bottom) break;
        if (box.bottom <= top || !box.height) continue;
        const item = capture(child, true, true);
        item[4]['--row-top'] = (box.top - top) + 'px';
        visible.push(item);
      }
      return ['div', attrs, visible, 0, {}];
    }
    const children = nodes.map(child => capture(child, copy, rail)).filter(child => child !== null);
    const style = Object.fromEntries(Array.from(node.style ?? []).filter(name => paintStyle.test(name)).map(name => [name, node.style.getPropertyValue(name)]));
    return [node.localName, attrs, children, node.scrollLeft, style];
  }

  let leavingDuringRestore = false;
  window.addEventListener('pagehide', () => {
    if (location.pathname !== '/writing' || leavingDuringRestore || document.getElementById('writing-refresh-chrome')) return;
    const main = document.querySelector('#root .writing-main');
    try {
      if (!main || !main.querySelector('.writing-zoom, .writing-empty-create')) {
        sessionStorage.removeItem(key);
        return;
      }
      const { x, y, width, height } = main.getBoundingClientRect();
      const rails = [];
      for (const panel of main.parentElement.querySelectorAll('dialog.writing-panel[open]:not([hidden])')) {
        const { x, y, width } = panel.getBoundingClientRect();
        if (!width || width > innerWidth) continue;
        const children = [...panel.children].map(node => capture(node, false, true)).filter(Boolean);
        const composer = panel.querySelector('.writing-chat-compose');
        const selection = composer?.querySelector('.writing-selection');
        const composerHeight = composer && composer.getBoundingClientRect().height -
          (selection ? selection.getBoundingClientRect().height + (parseFloat(getComputedStyle(composer).rowGap) || 0) : 0);
        if (children.length) rails.push({ x, y, width, documents: panel.id === 'writing-documents', children, composerHeight });
      }
      const saved = JSON.stringify({
        time: Date.now(), viewport: [innerWidth, innerHeight], box: [x, y, width, height], dir: document.documentElement.dir,
        css: styleSheets(), tree: capture(main), rails,
      });
      if (saved.length <= 160_000) sessionStorage.setItem(key, saved);
    } catch { /* Reload still works without the saved controls. */ }
  });

  if (location.pathname !== '/writing' || performance.getEntriesByType('navigation')[0]?.type !== 'reload') return;
  let saved;
  try {
    const raw = sessionStorage.getItem(key);
    if (raw) sessionStorage.removeItem(key);
    if (raw && raw.length <= 160_000) saved = JSON.parse(raw);
    if (!saved || !Number.isFinite(saved.time) || Date.now() - saved.time > 30000) return;
    if (saved.box?.length !== 4 || !saved.box.every(Number.isFinite) || !Array.isArray(saved.css)) return;
  } catch { return; }

  function render(tree, svg = false) {
    if (typeof tree === 'string') return document.createTextNode(tree);
    const [tag, attrs, children, scroll, style] = tree;
    if (!tags.has(tag)) return document.createTextNode('');
    const inSvg = svg || tag === 'svg';
    const node = inSvg ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
    for (const [name, value] of Object.entries(attrs)) {
      if (attributes.test(name) && typeof value === 'string' && !/url\(/i.test(value)) node.setAttribute(name, value);
    }
    for (const [name, value] of Object.entries(style ?? {})) {
      if (paintStyle.test(name) && typeof value === 'string' && !/url\(/i.test(value)) node.style.setProperty(name, value);
    }
    node.append(...children.map(child => render(child, inSvg)));
    if (Number.isFinite(scroll) && scroll) requestAnimationFrame(() => { node.scrollLeft = scroll; });
    return node;
  }

  // Resolve only the visible names from the active local profile. Never create or upgrade a database here.
  function restoreTitles(chrome) {
    const labels = [...chrome.querySelectorAll('[data-title-id]')].filter(node => !node.textContent);
    if (!labels.length) return;
    const request = indexedDB.open('lingfern');
    request.onupgradeneeded = () => request.transaction.abort();
    request.onsuccess = () => {
      const db = request.result;
      try {
        if (!db.objectStoreNames.contains('writingDocuments') || !db.objectStoreNames.contains('settings')) return;
        const tx = db.transaction(['settings', 'writingDocuments']);
        const active = tx.objectStore('settings').get('activeProfile');
        active.onsuccess = () => {
          const profile = active.result?.value;
          if (!profile || !chrome.isConnected) return;
          for (const id of new Set(labels.map(node => node.dataset.titleId))) {
            const document = tx.objectStore('writingDocuments').get([profile, id]);
            document.onsuccess = () => {
              const row = document.result;
              if (!row || row.deleted || typeof row.title !== 'string') return;
              for (const label of labels) if (label.dataset.titleId === id) label.textContent = row.title;
            };
          }
        };
      } finally { db.close(); }
    };
  }

  const observer = new MutationObserver(() => {
    if (!document.body || !document.getElementById('root')) return;
    observer.disconnect();
    try {
      if (saved.viewport?.[0] !== innerWidth || saved.viewport?.[1] !== innerHeight) return;
      const css = styleSheets();
      if (!css.length || !css.every(asset => saved.css.includes(asset))) return;
      const chrome = document.createElement('div');
      chrome.id = 'writing-refresh-chrome';
      chrome.className = 'writing-page';
      chrome.dir = saved.dir === 'rtl' ? 'rtl' : 'ltr';
      chrome.inert = true;
      chrome.setAttribute('aria-hidden', 'true');
      for (const [index, name] of ['left', 'top', 'width', 'height'].entries()) chrome.style.setProperty(name, saved.box[index] + 'px');
      chrome.append(render(saved.tree));
      for (const rail of saved.rails ?? []) {
        if (!Number.isFinite(rail.x) || !Number.isFinite(rail.width)) continue;
        const panel = document.createElement('div');
        panel.className = 'writing-panel ' + (rail.documents ? 'writing-documents' : 'writing-assistant');
        panel.style.left = rail.x + 'px';
        panel.style.width = rail.width + 'px';
        if (Number.isFinite(rail.y)) panel.style.top = rail.y + 'px';
        if (Number.isFinite(rail.composerHeight)) panel.style.setProperty('--composer-height', rail.composerHeight + 'px');
        panel.append(...rail.children.map(child => render(child)));
        chrome.append(panel);
      }
      // Older snapshots can contain folder names or unfinished searches.
      if (chrome.querySelector(privateFields + ', .writing-word-setting input[aria-expanded=true]')) return;
      for (const asset of new Set(saved.css)) {
        if (!cssAsset.test(asset) || css.includes(asset)) continue;
        const link = document.createElement('link');
        // A pending stylesheet would make the module loader skip its own CSS readiness check.
        link.rel = 'preload';
        link.as = 'style';
        link.crossOrigin = '';
        link.href = asset;
        link.addEventListener('load', () => {
          if (styleSheets().includes(asset)) link.remove();
          else link.rel = 'stylesheet';
        }, { once: true });
        document.head.append(link);
      }
      // The temporary shell precedes the workspace so CSS can target its
      // sibling without watching every change under the document body.
      document.getElementById('root').before(chrome);
      setTimeout(() => chrome.remove(), 12000);
      restoreTitles(chrome);
      // Another reload can start before this page has a live editor to snapshot.
      sessionStorage.setItem(key, JSON.stringify({ ...saved, time: Date.now() }));
      // WebKit can cancel the editor import and remove the preview before pagehide.
      window.addEventListener('beforeunload', () => {
        leavingDuringRestore = !!document.getElementById('writing-refresh-chrome');
      });
    } catch { /* A malformed snapshot must not block the real workspace. */ }
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
})();
