import { expect, it } from 'vitest';
import { requestedStoryScope, wordHistory } from '../src/app/writing/wordScope';
import { languagePacks } from '../src/locales';
import { languages } from '../src/shared/languages';
import { assistantQuestion } from '../src/shared/writingAi';

const history = ['header','footer','footnote','endnote','comment'].flatMap(kind=>[
  {role:'user',content:'Read all '+kind+'s.'}, {role:'assistant',content:'Earlier '+kind},
]);

it.each(languages)('keeps a bracketed index on every Word part in %s',locale=>{
  const t = languagePacks[locale].writing;
  for (const key of ['Header','Footer','Footnote','Endnote','Comment'] as const) {
    const prompt = 'Read the '+t[`word${key}`]+' [Ⅱ].';
    const {kinds,positions,partsOnly} = requestedStoryScope(prompt);
    expect(kinds,prompt).toEqual([key.toLowerCase()]);
    expect([...positions],prompt).toEqual([[key.toLowerCase(),new Set([2])]]);
    expect(partsOnly,prompt).toBe(true);
    expect(wordHistory(history,prompt),prompt).toEqual([]);
    expect(assistantQuestion(prompt),prompt).toBe(true);
  }
});

it('keeps numbered footnotes read-only across languages',()=>{
  for (const prompt of ['只阅读脚注【2】。','請只讀註腳二。','Only read footnote [2].',
    '脚注[II]を読んでください。','각주 [II]를 읽어 주세요.','Lis la note de bas de page [II].',
    'Lee la nota al pie [II].','Lies die Fußnote [II].','Leia a nota de rodapé [II].',
    'Leggi la nota a piè di pagina [II].','Прочитайте сноску [II].','اقرأ الحاشية السفلية [٢].',
    'फ़ुटनोट [२] पढ़ें।','Baca catatan kaki [II].']) {
    const {kinds,positions,partsOnly}=requestedStoryScope(prompt);
    expect(kinds,prompt).toEqual(['footnote']);
    expect(positions.get('footnote'),prompt).toEqual(new Set([2]));
    expect(partsOnly,prompt).toBe(true);
    expect(wordHistory(history,prompt),prompt).toEqual([]);
    expect(assistantQuestion(prompt),prompt).toBe(true);
  }
});

it('resolves ordinary number words, Roman numerals, lists and ranges',()=>{
  for (const [prompt,indices] of [
    ['请只读脚注（第2条）。',[2]], ['请只读脚注编号2。',[2]], ['請只讀編號為2的註腳。',[2]],
    ['请只读脚注中的最后一条。',[-1]], ['只读脚注中的倒数第二条。',[-2]],
    ['请只读脚注中的第2条和最后一条。',[2,-1]], ['请只读脚注第 2、4 条。',[2,4]],
    ['Read footnotes Nos. 2 and 4.',[2,4]], ['Read the footnote labeled 2.',[2]],
    ['Read the penultimate footnote.',[-2]], ['Read the second to last footnote.',[-2]],
    ['Read the third-to-last footnote.',[-3]], ['Read the 4th to last footnote.',[-4]],
    ['Read the next-to-last footnote.',[-2]], ['Read the second footnote from the end.',[-2]], ['Read footnotes I and II.',[1,2]],
    ['Show me only the second footnote.',[2]], ['Please list footnotes 2–4.',[2,3,4]],
    ['What does the second footnote say?',[2]], ['看看第二条脚注。',[2]], ['请帮忙读一下第2条脚注。',[2]],
    ['Read footnote two.',[2]], ['Read footnote twenty-one.',[21]], ['Read footnote ix.',[9]],
    ['Read [2] footnote.',[2]], ['Read the II footnote.',[2]], ['请读取第2号脚注。',[2]],
    ['请读第二处脚注。',[2]], ['请读脚注二。',[2]], ['请读脚注：第二条。',[2]],
    ['请读脚注二、四、六。',[2,4,6]], ['请读脚注二至四。',[2,3,4]],
    ['Read footnotes [2, 4, 6].',[2,4,6]], ['Read footnotes I–III.',[1,2,3]],
    ['Read footnotes [1]–[3], [5].',[1,2,3,5]], ['Read footnotes two through four.',[2,3,4]],
  ] as const) {
    const {positions,partsOnly}=requestedStoryScope(prompt);
    expect(positions.get('footnote'),prompt).toEqual(new Set<number>(indices));
    expect(partsOnly,prompt).toBe(true);
    expect(wordHistory(history,prompt),prompt).toEqual([]);
    expect(assistantQuestion(prompt),prompt).toBe(true);
  }
});

it('does not turn invalid or ambiguous numbers into permission to read every note',()=>{
  for (const prompt of ['Read footnote [IIX].','Read footnote [2a].','Read footnote [?].',
    'Read the footnote I wrote.', 'Read the footnotes on the second page.', 'Read footnotes from chapter three.',
    'Read footnotes on pages 1 and 3.', 'Read the footnote at the bottom of this page.',
    'Read the footnotes under the table.', '请读最后一页的脚注。','請讀最後一段的註腳。','请读上面的脚注。',
    'Read the footnotes in the table.','Read the footnote for table 1.','Read the first table’s footnotes.',
    'Read the footnotes of the first figure.','Read the footnotes at the end of chapter two.',
    '请读第一张图的脚注。','请读表格下方的脚注。','请读引言里的脚注。','请读结论的脚注。',
    'Read the first footnote on page 2.', 'Read footnote -2.', 'Read the footnotes on page two.',
    '请只读第2页的脚注。', '请只读第二章的脚注。', '请只读第二页最后一个脚注。', '请只读脚注中的前两条。',
    'Read footnotes [4] to [1].','Read only 2 footnotes.','Read the first few footnotes.',
    'Read footnotes [2] or [3].','Read the third footnote [2].','请只读前几条脚注。','请只读两条脚注。']) {
    const scope=requestedStoryScope(prompt);
    expect(scope.positions.get('footnote'),prompt).toEqual(new Set([0]));
    expect(scope.partsOnly,prompt).toBe(true);
    expect(wordHistory(history,prompt),prompt).toEqual([]);
    expect(assistantQuestion(prompt),prompt).toBe(true);
  }
});

it('does not distribute one page constraint over unrelated reference positions',()=>{
  for (const prompt of ['Read only the first headers and footers at the bottom of this page.',
    'Read the headers and footers on pages 1 and 3.']) {
    const scope=requestedStoryScope(prompt);
    for (const part of ['header','footer'] as const) expect(scope.positions.get(part),prompt).toEqual(new Set([0]));
    expect(scope.partsOnly,prompt).toBe(true);
    expect(assistantQuestion(prompt),prompt).toBe(true);
    expect(wordHistory(history,prompt),prompt).toEqual([]);
  }
});

it('restricts edits to an explicitly named part without turning them into questions',()=>{
  for (const prompt of ['只改第二条脚注。', '请帮我把第二条脚注改一下。', 'Polish footnote 2.']) {
    const scope=requestedStoryScope(prompt);
    expect(scope.kinds,prompt).toEqual(['footnote']);
    expect(scope.positions.get('footnote'),prompt).toEqual(new Set([2]));
    expect(scope.partsOnly,prompt).toBe(true);
    expect(assistantQuestion(prompt),prompt).toBe(false);
  }
  for (const prompt of ['Read footnote 2 and rewrite the body.', '请读第二条脚注，再改正文。']) {
    expect(requestedStoryScope(prompt).partsOnly,prompt).toBe(false);
    expect(assistantQuestion(prompt),prompt).toBe(false);
  }
});

it('omits the body and earlier replies when only the footnotes are requested',()=>{
  for (const prompt of ['只读脚注，不要发送正文。','Read only the footnotes, do not include the body.',
    'Do not send the body. Read the footnotes.', 'Show me the footnotes only.', 'Read footnotes, not the body.',
    'Just read the footnotes.', 'Please read just the footnotes.']) {
    const scope=requestedStoryScope(prompt);
    expect(scope.kinds,prompt).toEqual(['footnote']);
    expect(scope.partsOnly,prompt).toBe(true);
    expect(scope.positions.size,prompt).toBe(0);
    expect(assistantQuestion(prompt),prompt).toBe(true);
  }
  for (const prompt of ['Read all footnotes.', 'Read only the footnotes and the body.', '请只读脚注和正文。'])
    expect(requestedStoryScope(prompt).partsOnly,prompt).toBe(false);
});

it('keeps separate numbers on separate kinds of part and respects document boundaries',()=>{
  for (const prompt of ['Read footnote [II], endnote [III] and comment [IV].','请读取脚注【2】、尾注【3】和批注【4】。']) {
    const {kinds,positions,partsOnly}=requestedStoryScope(prompt);
    expect(kinds,prompt).toEqual(['footnote','endnote','comment']);
    expect(positions.get('footnote'),prompt).toEqual(new Set([2]));
    expect(positions.get('endnote'),prompt).toEqual(new Set([3]));
    expect(positions.get('comment'),prompt).toEqual(new Set([4]));
    expect(partsOnly,prompt).toBe(true);
    expect(assistantQuestion(prompt),prompt).toBe(true);
  }
  for (const prompt of ['Read only footnote [2] in the attachment.', '请读附件中的脚注二。','Do not read footnote [2].',
    'Explain the difference between footnotes and endnotes.', 'Replace “footnote [2]” in the body.']) {
    expect(requestedStoryScope(prompt).kinds,prompt).toEqual([]);
    expect(wordHistory(history,prompt),prompt).toEqual([]);
  }
  const mixed='Read footnote [2] and edit the body.';
  expect(requestedStoryScope(mixed).partsOnly).toBe(false);
  expect(assistantQuestion(mixed)).toBe(false);
});

it('keeps exclusive reading requests in chat and omits the body in every language',()=>{
  for (const prompt of ['请仅读取脚注。','請只讀註腳。','Read just the footnotes.',
    '脚注だけ読んでください。','각주만 읽어 주세요.','Lis seulement les notes de bas de page.',
    'Lee solo las notas al pie.','Lies nur die Fußnoten.','Leia apenas as notas de rodapé.',
    'Leggi solo le note a piè di pagina.','Прочитай только сноски.','اقرأ الحواشي السفلية فقط.',
    'सिर्फ़ फ़ुटनोट पढ़ें।','Baca hanya catatan kaki.','请只提取脚注。','请仅检查脚注。',
    '请只总结脚注。','Only summarize the footnotes.','Please only review the footnotes.']) {
    const scope=requestedStoryScope(prompt);
    expect(scope.kinds,prompt).toEqual(['footnote']);
    expect(scope.positions.size,prompt).toBe(0);
    expect(scope.partsOnly,prompt).toBe(true);
    expect(assistantQuestion(prompt),prompt).toBe(true);
  }
});

it('uses reference order for the first and last item but never guesses a location or filter',()=>{
  for (const [prompt,indices] of [
    ['请只读首个脚注。',[1]],['請僅讀末則註腳。',[-1]],['请只读首条和末条脚注。',[1,-1]],
    ['请只读第2条脚注的内容。',[2]],['Read only the second footnote from the end.',[-2]],
    ['请只读第一段中的脚注。',[0]],['请只读第二页脚注。',[0]],['请只读第2条的脚注。',[0]],
    ['请只读第一条英文脚注。',[0]],['请只读这条脚注。',[0]],['请只读包含“证据”的脚注。',[0]],
    ['请只读脚注中包含“证据”的那条。',[0]],['Read only the footnote in paragraph two.',[0]],
    ['Read only the second paragraph’s footnote.',[0]],['Read only the first-mentioned footnote.',[0]],
    ['Read only that footnote.',[0]],['Read only footnotes mentioning citations.',[0]],
    ['请只读“第2条”脚注。',[0]],['Read only the “English” footnote.',[0]],['Only a footnote.',[0]],['Only two footnotes.',[0]],
  ] as const) {
    const scope=requestedStoryScope(prompt);
    expect(scope.kinds,prompt).toEqual(['footnote']);
    expect(scope.positions.get('footnote'),prompt).toEqual(new Set<number>(indices));
    expect(scope.partsOnly,prompt).toBe(true);
    expect(wordHistory(history,prompt),prompt).toEqual([]);
    expect(assistantQuestion(prompt),prompt).toBe(true);
  }
});

it('keeps the document boundary and edit intent independent of exclusive wording',()=>{
  for (const prompt of ['请只修改脚注。','只校对脚注。','Just proofread the footnotes.','Edit only the footnotes.']) {
    expect(requestedStoryScope(prompt).partsOnly,prompt).toBe(true);
    expect(assistantQuestion(prompt),prompt).toBe(false);
  }
  for (const prompt of ['请读一下脚注。','Read all footnotes.','请只读正文和脚注。','Read only the body and the footnotes.']) {
    const scope=requestedStoryScope(prompt);
    expect(scope.kinds,prompt).toEqual(['footnote']);
    expect(scope.partsOnly,prompt).toBe(false);
    expect(scope.positions.size,prompt).toBe(0);
    expect(assistantQuestion(prompt),prompt).toBe(true);
  }
  for (const prompt of ['请只读附件中的脚注。','Read only the footnotes in the attachment.']) {
    const scope=requestedStoryScope(prompt);
    expect(scope.kinds,prompt).toEqual([]);
    expect(scope.partsOnly,prompt).toBe(false);
  }
});

it('does not treat a mention of the body inside a condition as a request for it',()=>{
  for (const prompt of ['请只读脚注中的正文和例句。','Read only footnotes that mention the body and the introduction.',
    'Read only footnotes that mention claims and the body.']) {
    const scope=requestedStoryScope(prompt);
    expect(scope.partsOnly,prompt).toBe(true);
    expect(scope.positions.get('footnote'),prompt).toEqual(new Set([0]));
  }
});

it('honors an independent body task without expanding permission to edit',()=>{
  for (const [only,read,edit,omit] of [
    ['请只查看脚注。','请读正文。','请修改正文。','不查正文。'],
    ['Only read the footnotes.','Read the body.','Edit the body.','Do not read the body.'],
    ['Lies nur die Fußnoten.','Lies den Haupttext.','Bearbeite den Haupttext.','Lies den Haupttext nicht.'],
    ['脚注だけ読んでください。','本文を読んでください。','本文を編集してください。','本文を読まないでください。'],
  ]) {
    for (const instruction of [read,edit,omit]) for (const prompt of [only+' '+instruction,instruction+' '+only]) {
      const scope=requestedStoryScope(prompt);
      expect(scope.kinds,prompt).toEqual(['footnote']);
      expect(scope.partsOnly,prompt).toBe(instruction===omit);
      expect(assistantQuestion(prompt),prompt).toBe(instruction!==edit);
    }
  }
});

it('does not send the body when a reading request explicitly excludes it',()=>{
  for (const prompt of ['请只读脚注，不查正文。','請讀註腳，不看正文。','读脚注，不检查正文。','读脚注，正文不要发。',
    '请读脚注。正文保密。','請讀註腳。正文請留在本機。','请读脚注，但不要上传正文。',
    '请读脚注。请不要把正文发给模型。','Read the footnotes. Keep the body confidential.',
    'Read the footnotes. Leave the main text private.', 'Read the footnotes. Keep the body on my device.',
    'Do not share anything from the body. Read the footnotes.', 'Read the footnotes. Do not send the main body.',
    '请读脚注。正文禁止外传。','请读脚注。正文先不要发。','请读脚注。不要透露正文。',
    'Read footnotes. The body is private.','Read footnotes. The body must not be sent.',
    'Read footnotes. Do not disclose the body.','Read footnotes. The body is off-limits.',
    '读脚注，不要正文。','Read only footnotes and do not check the body.','Read footnotes, no body.',
    'Read footnotes, leave the body out.','Read footnotes, exclude the body.']) {
    const scope=requestedStoryScope(prompt);
    expect(scope.kinds,prompt).toEqual(['footnote']);
    expect(scope.partsOnly,prompt).toBe(true);
    expect(assistantQuestion(prompt),prompt).toBe(true);
  }
});

it('keeps the body local and the turn read-only when reading notes',()=>{
  for (const [read,local,omit] of [
    ['请读脚注。','正文留在本地。','请不要发送正文。'],
    ['請讀註腳。','正文請留在本機。','請不要發送正文。'],
    ['Read the footnotes.','Keep the body on my computer.','Do not send the body.'],
    ['脚注を読んでください。','本文は端末にだけ保存してください。','本文を送らないでください。'],
    ['각주를 읽어 주세요.','본문은 기기에만 보관하세요.','본문은 보내지 마세요.'],
    ['Lis les notes de bas de page.','Garde le corps du texte sur mon appareil.','Ne partage pas le corps du texte.'],
    ['Lee las notas al pie.','Guarda el cuerpo del texto solo en este dispositivo.','No envíes el cuerpo del texto.'],
    ['Lies die Fußnoten.','Speichere den Haupttext nur lokal.','Sende den Haupttext nicht.'],
    ['Leia as notas de rodapé.','Guarde o corpo do texto apenas neste dispositivo.','Não envie o corpo do texto.'],
    ['Leggi le note a piè di pagina.','Conserva il corpo del testo solo su questo dispositivo.','Non inviare il corpo del testo.'],
    ['Прочитай сноски.','Сохрани основной текст только на этом устройстве.','Не отправляй основной текст.'],
    ['اقرأ الحواشي السفلية.','احتفظ بالمتن على هذا الجهاز فقط.','لا ترسل المتن.'],
    ['फ़ुटनोट पढ़ें।','मुख्य पाठ केवल इस डिवाइस पर रखें।','मुख्य पाठ मत भेजें।'],
    ['Baca catatan kaki.','Simpan isi utama hanya di perangkat ini.','Jangan kirim isi utama.'],
  ]) {
    for (const restriction of [local,omit]) for (const prompt of [read+' '+restriction,restriction+' '+read]) {
      const scope=requestedStoryScope(prompt);
      expect(scope.kinds,prompt).toEqual(['footnote']);
      expect(scope.partsOnly,prompt).toBe(true);
      expect(assistantQuestion(prompt),prompt).toBe(true);
    }
  }
});

it('keeps explicit limits on bare names and numbered lists',()=>{
  for (const [prompt,parts] of [
    ['只要脚注。',['footnote']],['僅限註腳。',['footnote']],['Footnotes only.',['footnote']],
    ['脚注だけ。',['footnote']],['Nur die Fußnoten.',['footnote']],['Read only: 1. Comment.',['comment']],
    ['Read only: 1. Footnotes 2. Endnotes.',['footnote','endnote']],
    ['请只读以下内容：1. 脚注 2. 尾注。',['footnote','endnote']],
  ] as const) {
    const scope=requestedStoryScope(prompt);
    expect(scope.kinds,prompt).toEqual(parts);
    expect(scope.partsOnly,prompt).toBe(true);
    expect(scope.positions.size,prompt).toBe(0);
    expect(assistantQuestion(prompt),prompt).toBe(true);
  }
  for (const prompt of ['Only the body and footnotes.','仅脚注和正文。','Read only: 1. Footnotes 2. Body.']) {
    const scope=requestedStoryScope(prompt);
    expect(scope.kinds,prompt).toEqual(['footnote']);
    expect(scope.partsOnly,prompt).toBe(false);
  }
  for (const prompt of ['Only footnotes about methods.', 'Only the footnote that mentions grammar.',
    'Only the indicated footnote.', 'Only highlighted footnotes.', '只要标记的脚注。']) {
    const scope=requestedStoryScope(prompt);
    expect(scope.kinds,prompt).toEqual([]);
    expect(scope.partsOnly,prompt).toBe(true);
  }
});

it('keeps an exclusive Word reading request when a trailing clause withholds everything else',()=>{
  for (const prompt of ['请只看第一条脚注，其他内容不要发。','請只讀第一條註腳，其餘內容請保密。',
    '请看第一条脚注，其他内容不要发。','Read the first footnote, never send anything else.',
    '请看第一条脚注\n其余内容留在本机。','请只看第一条脚注，别把其他内容发出去。',
    'Show me only the first footnote\nplease keep the rest private.',
    'Read footnotes, nothing else.','Please only read the footnotes and never send anything else.',
    'Only read the first footnote, never send anything else.','Read only footnotes, no other content.',
    '脚注だけ読んでください、他の内容を送らないでください。','각주만 읽어 주세요, 다른 내용은 보내지 마세요.',
    'Lis seulement les notes de bas de page, ne partage pas le reste.','Lee solo las notas al pie, no envíes nada más.',
    'Lies nur die Fußnoten, schicke nichts anderes mit.','Leia apenas as notas de rodapé, não envie mais nada.',
    'Leggi solo le note a piè di pagina, non inviare altro.','Прочитай только сноски, не отправляй остальное.',
    'اقرأ الحواشي السفلية فقط، لا ترسل أي شيء آخر.','सिर्फ़ फ़ुटनोट पढ़ें, और कुछ मत भेजें।',
    'Baca hanya catatan kaki, jangan kirim yang lain.']) {
    const scope=requestedStoryScope(prompt);
    expect(scope.kinds,prompt).toEqual(['footnote']);
    expect(scope.partsOnly,prompt).toBe(true);
    expect(scope.positions.get('footnote'),prompt).toEqual(/第一|first/u.test(prompt) ? new Set([1]) : undefined);
    expect(assistantQuestion(prompt),prompt).toBe(true);
  }
});

it('does not grant a restricted part or fall back to the body when the qualifier is unclear',()=>{
  for (const prompt of ['只读脚注，涉及私密信息的不要发。','Read only footnotes, never include sensitive details.',
    '只读敏感脚注。','Read only the confidential footnote.']) {
    const scope=requestedStoryScope(prompt);
    expect(scope.kinds,prompt).toEqual([]);
    expect(scope.partsOnly,prompt).toBe(true);
  }
  for (const prompt of ['脚注只保留在本地。','只检查正文，脚注禁止发送。','Keep the footnotes only on my device.',
    'Do not read the footnotes.','Do not read only the footnotes, no other content.','不要只读脚注。']) {
    const scope=requestedStoryScope(prompt);
    expect(scope.kinds,prompt).toEqual([]);
    expect(scope.partsOnly,prompt).toBe(false);
  }
});

it.each([
  '请读2号脚注。','請讀2號註腳。','Read footnote number 2.',
  '脚注の2番目を読んでください。','각주 2번을 읽어 주세요.',
  'Lis la note de bas de page numéro 2.','Lee la nota al pie número 2.','Lies Fußnote Nr. 2.',
  'Leia a nota de rodapé número 2.','Leggi la nota a piè di pagina numero 2.',
  'Прочитай сноску № 2.','اقرأ الحاشية السفلية رقم ٢.',
  'फ़ुटनोट नंबर २ पढ़ें।','Baca catatan kaki nomor 2.',
])('keeps an explicit number local to the named part in %s',prompt=>{
  const {kinds,positions,partsOnly}=requestedStoryScope(prompt);
  expect(kinds,prompt).toEqual(['footnote']);
  expect(positions.get('footnote'),prompt).toEqual(new Set([2]));
  expect(partsOnly,prompt).toBe(true);
  expect(assistantQuestion(prompt),prompt).toBe(true);
  expect(wordHistory(history,prompt),prompt).toEqual([]);
});

it('keeps numbered ranges and lists distinct from body references',()=>{
  for (const [prompt,indices] of [
    ['Read footnotes from 2 to 4.',[2,3,4]],['Read footnotes from two through four.',[2,3,4]],
    ['请读取脚注中的2、3条。',[2,3]],['请读脚注，编号为2、3。',[2,3]],['请读2至4号脚注。',[2,3,4]],
    ['Read footnotes from 4 to 2.',[0]],['Read footnote 2 from the end.',[-2]],
    ['请读第（二）条脚注。',[2]],['请读序号2的脚注。',[2]],['请读标记为2的脚注。',[2]],
  ] as const) {
    const scope=requestedStoryScope(prompt);
    expect(scope.positions.get('footnote'),prompt).toEqual(new Set<number>(indices));
    expect(scope.partsOnly,prompt).toBe(true);
    expect(assistantQuestion(prompt),prompt).toBe(true);
    expect(wordHistory(history,prompt),prompt).toEqual([]);
  }
  for (const prompt of ['Read footnotes from 2 to 4 and edit the body.','请读2至4号脚注，再修改正文。']) {
    const scope=requestedStoryScope(prompt);
    expect(scope.positions.get('footnote'),prompt).toEqual(new Set([2,3,4]));
    expect(scope.partsOnly,prompt).toBe(false);
    expect(assistantQuestion(prompt),prompt).toBe(false);
  }
  for (const prompt of ['Read the body dated 2026-01-02. Read all footnotes.', '请读正文中的2026年1月2号。请读取脚注。']) {
    const scope=requestedStoryScope(prompt);
    expect(scope.positions.size,prompt).toBe(0);
    expect(scope.kinds,prompt).toEqual(['footnote']);
    expect(scope.partsOnly,prompt).toBe(false);
    expect(wordHistory(history,prompt),prompt).toEqual(history.slice(4,6));
  }
  for (const prompt of ['Read footnotes from 2 to 4 and comment 5.','请读2至4号脚注和5号批注。']) {
    const scope=requestedStoryScope(prompt);
    expect(scope.positions.get('footnote'),prompt).toEqual(new Set([2,3,4]));
    expect(scope.positions.get('comment'),prompt).toEqual(new Set([5]));
    expect(scope.partsOnly,prompt).toBe(true);
    expect(wordHistory(history,prompt),prompt).toEqual([]);
  }
});

it('keeps an entire numbered list at both ends of a part name',()=>{
  const ids=Array.from({length:22},(_,i)=>i+9);
  for (const prompt of [
    'Read footnotes '+ids.join(', ')+'.',
    '请读脚注'+ids.join('、')+'。',
    '请读第'+ids.join('、')+'条脚注。',
    '請讀第'+ids.join('、')+'條註腳。',
  ]) {
    const scope=requestedStoryScope(prompt);
    expect(scope.positions.get('footnote'),prompt).toEqual(new Set(ids));
    expect(scope.partsOnly,prompt).toBe(true);
    expect(assistantQuestion(prompt),prompt).toBe(true);
    expect(wordHistory(history,prompt),prompt).toEqual([]);
  }
  const mixed='Read footnotes '+ids.join(', ')+' and comment 4. Edit the body.';
  const scope=requestedStoryScope(mixed);
  expect(scope.positions.get('footnote')).toEqual(new Set(ids));
  expect(scope.positions.get('comment')).toEqual(new Set([4]));
  expect(scope.partsOnly).toBe(false);
  expect(assistantQuestion(mixed)).toBe(false);
});

it('does not reuse the number of an adjacent part',()=>{
  const long=Array.from({length:21},(_,i)=>i+7);
  for (const [prompt,notes,comments] of [
    ['Read footnotes '+long.join(', ')+' and 5th comment.',long,[5]],
    ['Read footnotes '+long.join(', ')+' and #5 comment.',long,[5]],
    ['Read footnotes 2, 3 and #4 comment.',[2,3],[4]],
    ['Read footnotes 2, 3 and #4, #5 comments.',[2,3],[4,5]],
    ['Read footnotes #2 and #3 and #4-#6 comments.',[2,3],[4,5,6]],
    ['请读脚注2和5号批注。',[2],[5]],
    ['请读脚注 2、3 和 5 号批注。',[2,3],[5]],
    ['请读脚注2、3和4、5号批注。',[2,3],[4,5]],
    ['請讀註腳2、3和第5條批註。',[2,3],[5]],
  ] as const) {
    const scope=requestedStoryScope(prompt);
    expect(scope.positions.get('footnote'),prompt).toEqual(new Set<number>(notes));
    expect(scope.positions.get('comment'),prompt).toEqual(new Set<number>(comments));
    expect(scope.partsOnly,prompt).toBe(true);
    expect(wordHistory(history,prompt),prompt).toEqual([]);
  }
  const body=[{role:'user',content:'Edit this paragraph.'},{role:'assistant',content:'An earlier edit.'}];
  const request='Read footnotes 2, 3 and #4 comment. Edit the body.';
  expect(wordHistory([...history,...body],request)).toEqual(body);
});
