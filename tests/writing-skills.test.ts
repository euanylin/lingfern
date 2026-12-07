import { expect, it } from 'vitest';
import { builtInSkills, selectBuiltInSkills } from '../src/app/writing/builtInSkills';
import { languagePacks } from '../src/locales';
import { writingExtension } from '../src/shared/writing';

it('loads six valid Agent Skills with stable distinct identities and localized names', () => {
  expect(builtInSkills.map(skill => skill.name)).toEqual([
    'english-proofreading', 'english-writing-suggestions', 'english-text-revision',
    'english-writing-guidance', 'english-writing-assessment', 'english-learning-feedback',
  ]);
  expect(new Set(builtInSkills.map(item => item.id)).size).toBe(6);
  for (const { purpose, ...skill } of builtInSkills) {
    expect(writingExtension.parse(skill)).toEqual(skill);
    expect(skill).toMatchObject({ kind: 'skill', enabled: true });
    expect(skill.content.length).toBeGreaterThan(100);
    for (const { writing: { builtInSkills: labels } } of Object.values(languagePacks)) {
      expect(labels[purpose]).toBeTruthy();
      expect(selectBuiltInSkills(labels[purpose], [], labels)).toContainEqual({ purpose, ...skill });
    }
  }
});

it.each([
  ['Check the punctuation', 'proofread'],
  ['Give me suggestions about coherence', 'suggestions'],
  ['请缩短这一段', 'revision'],
  ['幫我擬一份提綱', 'guidance'],
  ['Rate my essay using CEFR', 'assessment'],
  ['给我一些针对性练习', 'feedback'],
] as const)('picks the intended writing skill for %s', (prompt, purpose) => {
  expect(selectBuiltInSkills(prompt, [], languagePacks.en.writing.builtInSkills).map(item => item.purpose)).toEqual([purpose]);
});

it('leaves neutral messages alone and lets explicit choices override automatic matches', () => {
  const labels = languagePacks.en.writing.builtInSkills;
  expect(selectBuiltInSkills('Thanks for the help', [], labels)).toEqual([]);
  const explicit = builtInSkills.filter(item => item.purpose === 'feedback' || item.purpose === 'assessment');
  expect(selectBuiltInSkills('Rewrite my text', explicit.map(item => item.id), labels)).toEqual(explicit);
  expect(selectBuiltInSkills('Correct the spelling', ['some-user-skill'], labels).map(item => item.purpose)).toEqual(['proofread', 'revision']);
});
