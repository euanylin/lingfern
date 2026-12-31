import { expect, it } from 'vitest';
import { extractPublicStyles, preloadDependencies } from '../scripts/prerender';
import { publicPageStateSchema } from '../src/shared/prerender';
import { prerenderPath, publicPages } from '../src/shared/seo';
import { localeSchema } from '../src/shared/locale';

it('keeps route modules available for page retry without preloading an in-place retry twice', () => {
  const host = { hostType: 'js', hostId: 'assets/app-shell-test.js' } as const;
  const shared = 'assets/vendor-test.js';
  for (const name of ['Dictionary', 'GrammarLookup', 'IpaChart', 'Learning', 'Writing', 'Welcome']) {
    const asset = `assets/${name}-test.js`;
    expect(preloadDependencies(asset, [asset, shared], host)).toEqual([asset, shared]);
    expect(preloadDependencies(asset, [], host)).toEqual([asset]);
  }
  for (const name of ['AssistantReply', 'WritingDiff', 'mermaid.core', 'NativeWord', 'officeImport']) {
    const asset = `assets/${name}-test.js`;
    expect(preloadDependencies(asset, [asset, shared], host)).toEqual([shared]);
    expect(preloadDependencies(asset, [asset, shared], { hostType: 'html', hostId: 'index.html' })).toEqual([asset, shared]);
  }
  const editor = 'assets/NativeWord-test.js';
  const style = 'assets/NativeWord-test.css';
  expect(preloadDependencies(editor, [editor, 'assets/officeImport-a.js', shared, 'assets/wordRoundTrip-b.js', style,
    'assets/word-libs~NativeWord-abc.js', 'assets/word-tools-1~wordFormatActions~NativeWord~nativeWordPackage-test.js'], host))
    .toEqual([shared, style]);
});

it('keeps public hydration state scoped to known public routes and valid dates', () => {
  for (const path of Object.keys(publicPages)) {
    expect(publicPageStateSchema.parse({ path, day: '2026-10-26' }).path).toBe(path);
    expect(prerenderPath(path)).toBe(`/prerender${path}.html.txt`);
    for (const locale of localeSchema.options) {
      expect(publicPageStateSchema.parse({ path, day: '2026-10-26', locale }).locale).toBe(locale);
      expect(prerenderPath(path, locale)).toBe(`/prerender${locale === 'en' ? '' : '/' + locale}${path}.html.txt`);
    }
  }
  for (const path of ['/settings', '/learn/private-record', '/missing']) {
    expect(publicPageStateSchema.safeParse({ path, day: '2026-10-26' }).success).toBe(false);
    expect(prerenderPath(path)).toBeUndefined();
  }
  expect(publicPageStateSchema.safeParse({ path: '/introduction', day: '2026-02-30' }).success).toBe(false);
  expect(publicPageStateSchema.safeParse({ path: '/introduction', day: '2026-10-26', profileId: 'private' }).success).toBe(false);
  expect(publicPageStateSchema.safeParse({ path: '/introduction', day: '2026-10-26', locale: 'unknown' }).success).toBe(false);
});

it('extracts exact static style values without inline CSS, duplicate rules or malformed void elements', () => {
  const source = '<div class="existing" style="visibility:hidden"><input style="visibility:hidden"/><svg style="width:0.5em;--price:$$"></svg></div>';
  const { html, css } = extractPublicStyles(source);
  expect(html).not.toMatch(/\sstyle="/);
  expect(html).toContain(' existing');
  expect(html).toMatch(/<input data-public-style="visibility:hidden" class="public-style-[a-f0-9]+"\/>/);
  expect(html).toContain('data-public-style="width:0.5em;--price:$$"');
  expect(css.match(/visibility:hidden/g)).toHaveLength(1);
  expect(css).toContain('width:0.5em');
  expect(extractPublicStyles('<p>Plain body</p>')).toEqual({ html: '<p>Plain body</p>', css: '' });
  expect(() => extractPublicStyles('<p style="content:&quot;quoted&quot;">')).toThrow('PUBLIC_STYLE_ENCODING');
});
