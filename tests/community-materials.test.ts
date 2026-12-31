import { zipSync } from 'fflate';
import { expect, it, vi } from 'vitest';
import { prepareCorpusPractice, practiceMaterials } from '../src/app/prepareCorpusPractice';
import { materialChoices } from '../src/app/practiceMaterials';
import { organizePractice } from '../src/core/practiceOrganization';
import { inspectCommunityPack } from '../src/data/communityPack';
import { communityPacks } from '../src/data/db';
import { corpusQuestionKindSchema, topicSchema } from '../src/shared/content';
import { sha256Hex } from '../src/shared/digest';
import { automaticPractice, practiceSelectionFits, readPracticeSelection } from '../src/shared/practiceSelection';
import { syncSettingSchema } from '../src/shared/sync';

vi.mock('../src/data/communityInstall', () => ({ communityPackageReady: vi.fn(async () => true) }));
vi.mock('../src/data/readingIndex', () => ({
  readingIndex: async () => ({ rows: [['book', 'Built-in book', 'general', 0, 180]], files: [] }),
  selectedReadingFiles: async () => undefined,
}));
vi.mock('../src/data/corpus', () => ({ loadReadingCorpus: async () => ({ records: [], failures: [], version: 1 }) }));

const label = { en: 'Read.', 'zh-Hans': '阅读。', 'zh-Hant': '閱讀。' };
const encode = (value: unknown) => new TextEncoder().encode(JSON.stringify(value));
function course(en: string, count: number, prefix: string) {
  return { id: en, sourceId: 'source', goalId: 'goal', targetLevel: 'A1', title: { ...label, en },
    goal: label, teaching: label, workedExample: label, skill: 'reading',
    materials: Array.from({ length: count }, (_, i) => ({
      id: 'm' + i, rootId: prefix + i.toString(36), title: 'Text ' + i,
      blocks: [{ id: 'text', text: 'We walk to the school.' }],
      questions: [{ id: 'q' + i, blockId: 'text', prompt: 'Check ' + en, options: ['walk', 'drive'], answer: 0,
        explanations: [label, label], hints: [label, label, label], evidence: { start: 3, end: 7 } }],
    })) };
}

it('lists each selectable community root once with all eligible titles in both pickers', async () => {
  const escaped = '\u0001'.repeat(84), profileId = 'custom-materials';
  const lessons = [course('Long', 33, 'p'), course('First', 2, 'p'), course('Second', 2, 'p'), course('Extended', 3, 'p'),
    course('Full', 32, 'x'.repeat(84)), course('Escaped', 11, escaped), course('Short', 2, escaped)];
  const data = { 'lessons.json': encode(lessons), 'sources.json': encode([
    { id: 'source', title: 'Sample', author: 'Author', license: 'Original', attribution: 'Author' },
  ]) };
  const files = Object.fromEntries(await Promise.all(Object.entries(data).map(async ([name, bytes]) =>
    [name, { bytes: bytes.length, sha256: await sha256Hex(bytes) }])));
  const manifest = { format: 'lingfern-community-content', version: 1, id: 'sample', language: 'en', levels: ['A1'],
    materialCount: lessons.reduce((total, lesson) => total + lesson.materials.length, 0), files };
  const pack = await inspectCommunityPack(zipSync({ ...data, 'manifest.json': encode(manifest) }));
  const [long, first, , extended, full, , short] = pack.lessons;
  vi.stubGlobal('navigator', { onLine: true });
  try {
    await communityPacks.put({ ...pack, profileId, state: 'ready', installedAt: new Date().toISOString() });
    const options = await materialChoices(profileId, 'reading', undefined, [], []);
    expect(options).toContainEqual({ value: 'book', label: 'Built-in book', group: 'general' });
    const choices = options.filter(item => item.group === 'community');
    expect(choices).toEqual(await practiceMaterials(profileId, 'reading'));
    expect(choices.map(item => item.value).sort()).toEqual([extended, full, short].flatMap(l => l.materials.map(m => m.rootId)).sort());
    for (const material of first.materials) {
      const title = choices.find(item => item.value === material.rootId)?.label;
      expect(title).toContain('First');
      expect(title).toContain('Second');
      expect(title).toContain('Extended');
      expect(title).not.toContain('Long');
    }
    expect(choices.some(item => item.label.includes('Escaped'))).toBe(false);
    for (const lesson of [first, extended, full, short]) {
      const selection = readPracticeSelection(JSON.stringify({ kind: 'choice', materials: lesson.materials.map(m => m.rootId) }));
      const drawn = await prepareCorpusPractice({ profileId, locale: 'en', skill: 'reading', history: [], records: [], online: false, selection });
      expect(drawn.lesson?.id).toBe(lesson.id);
    }
    expect(organizePractice(long).id).toBe(long.id);
  } finally {
    vi.unstubAllGlobals();
    await communityPacks.delete([profileId, pack.hash]);
  }
});

it('keeps the original setting format and applies its limit to the escaped JSON', () => {
  const root = 'community:' + 'a'.repeat(64) + ':';
  const full = { topics: [...topicSchema.options], kinds: [...corpusQuestionKindSchema.options],
    materials: Array.from({ length: 32 }, (_, i) => root + 'x'.repeat(84) + i.toString(36)) };
  expect(practiceSelectionFits(full)).toBe(true);
  const materials = Array.from({ length: 10 }, (_, i) => root + '\u0001'.repeat(84) + i);
  const selection = { ...automaticPractice, materials: [...materials, root] };
  selection.materials[10] += 'a'.repeat(6000 - JSON.stringify(selection).length);
  for (const valid of [true, false]) {
    const value = JSON.stringify(selection);
    expect(value.length).toBe(valid ? 6000 : 6001);
    expect(practiceSelectionFits(selection)).toBe(valid);
    expect(syncSettingSchema.safeParse({ key: 'readingPractice', value }).success).toBe(valid);
    selection.materials[10] += 'b';
  }
});
