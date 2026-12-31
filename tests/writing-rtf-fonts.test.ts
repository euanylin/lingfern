import { expect, it } from 'vitest';
import { importDocument } from '../src/app/writing/formats';
import { addAttachments } from '../src/app/writing/attachments';

it('decodes RTF escapes using the selected font and restores the enclosing run', async () => {
  const file = new File([String.raw`{\rtf1\ansi\ansicpg1252\deff0
{\fonttbl{\f0\fnil\fcharset0 Arial;}{\f1\fnil\fcharset134 SimSun;}{\f2\fnil\fcharset204 Arial;}{\f3\fnil\fcharset128 MS Mincho;}}
\f0 caf\'e9 {\f1 \'c4\'e3{\f2 \'cf\'f0\'e8\'e2\'e5\'f2}\'ba\'c3} {\f3 \'93\'fa\'96\'7b} caf\'e9}`], 'multilingual.rtf');
  const expected = 'café 你Привет好 日本 café';
  expect(await importDocument(file)).toBe(expected);
  const result = await addAttachments([], [file]);
  expect(result.items).toMatchObject([{ kind: 'text', text: expected }]);
});

it('honours explicit font code pages, default fonts, plain resets and Unicode fallbacks', async () => {
  const file = new File([String.raw`{\rtf1\ansi\ansicpg1252\deff2
{\fonttbl{\f1\fnil\fcharset204 Arial;}{\f2\fnil\cpg936\fcharset128 Other;}}
\'c4\'e3 \f1 \'cf\'f0\'e8\'e2\'e5\'f2 \plain\uc2\u20320\'c4\'e3\'ba\'c3}`], 'defaults.rtf');
  expect(await importDocument(file)).toBe('你 Привет 你好');
});

it('keeps font changes across visibility controls without exposing hidden text', async () => {
  const file = new File([String.raw`{\rtf1\ansi\ansicpg1252\deff0
{\fonttbl{\f0\fcharset0 Latin;}{\f1\fcharset134 Chinese;}{\f2\fcharset204 Russian;}}
\f0 Start \v\f1 Hidden\v0 \'c4\'e3\'ba\'c3 \deleted\f2 Deleted\deleted0 \'cf\'f0\'e8\'e2\'e5\'f2 \plain caf\'e9}`], 'hidden.rtf');
  const expected = 'Start 你好 Привет café';
  expect(await importDocument(file)).toBe(expected);
  expect((await addAttachments([], [file])).items).toMatchObject([{ kind: 'text', text: expected }]);
});

it.each(['v', 'deleted'])('retains Unicode fallback length after %s text', async control => {
  const file = new File([
    '{\\rtf1\\ansi\\ansicpg936 Start \\' + control + '\\uc0 Hidden\\' + control + '0 ',
    String.raw`\u20320\u22909 / `, '\\' + control + '\\uc2 Hidden\\' + control + '0 ',
    String.raw`\u20320\'c4\'e3\u22909\'ba\'c3}`,
  ], 'unicode.rtf');
  const expected = 'Start 你好/ 你好';
  expect(await importDocument(file)).toBe(expected);
  expect((await addAttachments([], [file])).items).toMatchObject([{ kind: 'text', text: expected }]);
});
