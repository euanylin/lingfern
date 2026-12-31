import { expect, it } from 'vitest';
import { requestedStoryScope, scopeWordInstruction } from '../src/app/writing/wordScope';
import { requestedStories, wordHistory } from '../src/app/writing/wordTargets';
import { languagePacks } from '../src/locales';
import { languages } from '../src/shared/languages';
import { assistantQuestion } from '../src/shared/writingAi';

it.each(languages)('resolves the five Word labels in %s to distinct parts', locale => {
  const t = languagePacks[locale].writing;
  for (const key of ['Header', 'Footer', 'Footnote', 'Endnote', 'Comment'] as const) {
    const label = t[`word${key}`];
    expect(requestedStories('Read the ' + label), label).toEqual([key.toLowerCase()]);
  }
});

it.each(languages)('excludes every listed Word part and its history in %s', locale => {
  const t = languagePacks[locale].writing;
  const labels = [t.wordHeader, t.wordFooter, t.wordFootnote, t.wordEndnote, t.wordComment];
  const history = labels.flatMap(label => [
    { role:'user', content:'Read the ' + label }, { role:'assistant', content:'Saved ' + label },
  ]);
  for (const marker of ['', '#1.', '1)', '(1)', '–', '-']) {
    const parts = labels.map((label, index) => marker.replace('1', String(index + 1)) + ' ' + label + '.');
    const request = 'Do not send:\n' + parts.join('\n');
    expect(requestedStories(request), request).toEqual([]);
    expect(wordHistory(history, request), request).toEqual([]);
  }
});

it.each([
  ['请给这篇文章一些评论。', '请读取文档的批注。'],
  ['請評論這篇文章。', '讀取文件的批註。'],
  ['Give me your comments on this paper.', 'Read the comments.'],
  ['この文章にコメントしてください。', 'コメントを読んでください。'],
  ['이 글에 메모를 남겨 주세요.', '메모를 읽어 주세요.'],
  ['Donne-moi tes commentaires sur ce texte.', 'Lis les commentaires.'],
  ['Dame tus comentarios sobre el texto.', 'Lee los comentarios.'],
  ['Bitte gib mir deine Kommentare zum Entwurf.', 'Lies die Kommentare.'],
  ['Quero seus comentários sobre o texto.', 'Leia os comentários.'],
  ['Fammi avere i tuoi commenti su questo testo.', 'Leggi i commenti.'],
  ['Дай мне свои комментарии к тексту.', 'Прочитай комментарии.'],
  ['أعطني تعليقك على هذه المقالة.', 'اقرأ التعليقات.'],
  ['इस लेख पर अपनी टिप्पणी दें।', 'टिप्पणियाँ पढ़ें।'],
  ['Berikan komentar tentang naskah ini.', 'Baca komentar.'],
])('keeps feedback requests separate from access to Word comments for %s', (feedback, read) => {
  const history = [{role: 'user', content: read}, {role: 'assistant', content: 'Stored comment'}];
  expect(requestedStories(feedback)).toEqual([]);
  expect(requestedStories(read)).toEqual(['comment']);
  expect(assistantQuestion(read), read).toBe(true);
  expect(wordHistory(history, feedback)).toEqual([]);
  expect(wordHistory(history, read)).toEqual(history);
});

it('keeps Arabic endnotes separate from footnotes and comments', () => {
  for (const text of ['اقرأ التعليق الختامي', 'اقرأ الحاشية الختامية', 'اقرأ الحواشي الختامية']) {
    expect(requestedStories(text)).toEqual(['endnote']);
  }
  expect(requestedStories('اقرأ الحاشية السفلية')).toEqual(['footnote']);
  expect(requestedStories('اقرأ التعليقات والحواشي الختامية')).toEqual(['endnote', 'comment']);
  expect(requestedStories('لا تقرأ الحاشية الختامية')).toEqual([]);
});

it('does not share active Word parts or history for requests about an attachment', () => {
  const history = [{role:'user',content:'Read the footnotes.'},{role:'assistant',content:'Active notes'}];
  for (const prompt of [
    '只读附件中的脚注。', '請檢查附件裡的批註。', 'Read only the footnotes in the attached document.',
    'Check the comments on my attached file.', 'Read the following in the attachment:\n1. Header\n2. Footer',
    ...languages.map(locale => languagePacks[locale].writing.attachFiles + ':\n1. Footnotes'),
  ]) {
    expect(requestedStories(prompt),prompt).toEqual([]);
    expect(wordHistory(history,prompt),prompt).toEqual([]);
  }
  const mixed = 'Read the footnotes in the active document and check the header in the attachment.';
  expect(requestedStories(mixed)).toEqual(['footnote']);
  expect(wordHistory(history,mixed)).toEqual(history);
  expect(requestedStories('请检查附件中的批注。请读取当前文档的页眉。')).toEqual(['header']);
});

it('keeps uploaded files separate from the active document and its saved replies', () => {
  const notes = [{role:'user',content:'Read all footnotes.'},{role:'assistant',content:'Active notes'}];
  for (const prompt of [
    '请阅读上传文件中的脚注。', '請讀取上傳的 Word 檔案裡的註腳。', 'Read the footnotes in the file I uploaded.',
    'アップロードしたファイルの脚注を読んでください。', '업로드한 파일의 각주를 읽어 주세요.',
    'Lis les notes de bas de page du fichier téléversé.', 'Lee las notas al pie del archivo que subí.',
    'Lies die Fußnoten der hochgeladenen Datei.', 'Leia as notas de rodapé do arquivo enviado.',
    'Leggi le note a piè di pagina del file caricato.', 'Прочитай сноски в загруженном файле.',
    'اقرأ الحواشي السفلية في الملف المرفوع.', 'अपलोड की गई फ़ाइल के फ़ुटनोट पढ़ें।', 'Baca catatan kaki dalam berkas yang saya unggah.',
    '请检查上传文件。阅读其中的脚注。', 'Check the upload. Read the footnotes.',
    '请阅读所附文件中的脚注。', '请检查附带文件，阅读其中的脚注。', 'Read the first footnote of my upload.',
  ]) {
    expect(assistantQuestion(prompt),prompt).toBe(true);
    const scoped = scopeWordInstruction(prompt,[{name:'Reference.docx'}]);
    expect(requestedStories(scoped),prompt).toEqual([]);
    expect(wordHistory(notes,scoped),prompt).toEqual([]);
    expect(wordHistory([{role:'user',content:prompt},{role:'assistant',content:'Upload notes'}],'Read all footnotes.'),prompt).toEqual([]);
  }
  expect(assistantQuestion('Check the upload. Read the footnotes and fix typos in the open document.')).toBe(false);
  expect(assistantQuestion('请检查上传文件。阅读其中的脚注，再修改当前文档。')).toBe(false);
  expect(requestedStories('请检查上传文件，阅读当前文档中的脚注。')).toEqual(['footnote']);
  expect(requestedStories('Read the footer of the file I uploaded. Read the header of the open document.')).toEqual(['header']);
  expect(requestedStories('Read the footnotes of the active document and review the header of the file I uploaded.')).toEqual(['footnote']);
});

it('scopes named attachments and their old replies without changing explicit active-document requests', () => {
  const files = [{name:'Reference file.docx'},{name:'脚注 (2).docx'},{name:'file.docx'}];
  const body = [{role:'user',content:'Compare the body with Reference file.docx.'},{role:'assistant',content:'Body feedback'}];
  const notes = [{role:'user',content:'读当前文稿的脚注。'},{role:'assistant',content:'Active notes'}];
  const history = [...body,...notes,
    {role:'user',content:'Read the footnotes of “Reference file.docx”.'},{role:'assistant',content:'Other notes'},
    {role:'user',content:'Read the footnotes of the attached document.'},{role:'assistant',content:'Attachment notes'}];
  for (const prompt of ['Read the second footnote of Reference file.docx.', '请读“脚注 (2).docx”的脚注。',
    'Check the footnotes in "REFERENCE FILE.DOCX".', 'Read «Reference file.docx». Check its footnotes.',
    'Read the footnotes of « Reference file.docx ».', 'Check the first footnote of “ 脚注 (2).docx ”.']) {
    const scoped = scopeWordInstruction(prompt, files);
    expect(requestedStories(scoped), prompt).toEqual([]);
    expect(wordHistory(history,scoped),prompt).toEqual(body);
  }
  for (const prompt of ['请读“脚注 (2).docx”的页眉，再读当前文稿的脚注。','读当前文稿的脚注。',
    '读当前文稿《脚注 (2).docx》的脚注。', 'Read the footnotes of the active document “Reference file.docx”.',
    'Read the footnotes of the open document. Check the endnotes of Reference file.docx.']) {
    const scoped = scopeWordInstruction(prompt, files);
    expect(requestedStories(scoped), prompt).toEqual(['footnote']);
    expect(wordHistory(history,scoped),prompt).toEqual([...body,...notes]);
  }
  expect(requestedStories(scopeWordInstruction('Read the footnotes of Reference file.docx.',[]))).toEqual(['footnote']);
});

it('keeps attachment scope across punctuation, lists and additional reading verbs', () => {
  const history = ['header', 'footer', 'footnote', 'comment'].flatMap(kind => [
    {role:'user', content:'Read the ' + kind}, {role:'assistant', content:'Saved ' + kind},
  ]);
  for (const prompt of [
    '请检查附件，读取其中的脚注。', '請只讀附件裡的註腳，檢查裡面的頁首。', '请检查附件中的页眉和页脚，并读取批注。',
    'In the attached file, please read the header.', 'Read the header in the attached file, then check its footer.',
    'Read only the attachment. Check its footnotes.', 'In the attachment:\n1. Read the header.\n2. Read the footer.',
  ]) {
    expect(requestedStories(prompt), prompt).toEqual([]);
    expect(wordHistory(history, prompt), prompt).toEqual([]);
  }
  for (const prompt of ['请检查附件，读取当前文档的页眉。', 'Read the attachment. Then read the header in the open document.']) {
    expect(requestedStories(prompt), prompt).toEqual(['header']);
    expect(wordHistory(history, prompt), prompt).toEqual(history.slice(0,2));
  }
});

it('does not reuse Word notes or edit the draft for a summary of the body', () => {
  const history = [
    {role: 'user', content: '检查页眉、页脚、脚注、尾注和批注'},
    {role: 'assistant', content: 'Outside the body'},
  ];
  for (const text of ['总结本文', '請總結本文。', '帮我概括正文', 'Summarize this document.']) {
    expect(requestedStories(text)).toEqual([]);
    expect(wordHistory(history, text)).toEqual([]);
    expect(assistantQuestion(text)).toBe(true);
  }
  expect(assistantQuestion('请读脚注')).toBe(true);
  expect(requestedStories('请读脚注')).toEqual(['footnote']);
  for (const text of ['请读脚注并修改错字', '总结本文，另存为新文件', '請總結本文並將摘要寫入文末']) {
    expect(assistantQuestion(text)).toBe(false);
  }
});

it.each([
  ['zh-Hans', '阅读页眉。', '页脚留在本地。', '把正文中的“页脚”替换成“注释”。'],
  ['zh-Hant', '讀取頁首。', '頁尾只留在此裝置。', '將正文中的「頁尾」改成「註解」。'],
  ['en', 'Read the header.', 'Keep the footer on my device.', 'Replace “footer” in the body with “note”.'],
  ['ja', 'ヘッダーを読んでください。', 'フッターは端末にだけ保存してください。', '本文の「フッター」を「注」に変えてください。'],
  ['ko', '머리글을 읽어 주세요.', '바닥글은 기기에만 보관하세요.', '본문에서 “바닥글”을 “주석”으로 바꾸세요.'],
  ['fr', 'Lis l’en-tête.', 'Garde le pied de page sur mon appareil.', 'Remplace « pied de page » par « note » dans le texte.'],
  ['es', 'Lee el encabezado.', 'Guarda el pie de página solo en este dispositivo.', 'Sustituye «pie de página» por «nota» en el texto.'],
  ['de', 'Lies die Kopfzeile.', 'Speichere die Fußzeile nur lokal.', 'Ersetze „Fußzeile“ im Text durch „Notiz“.'],
  ['pt', 'Leia o cabeçalho.', 'Guarde o rodapé apenas neste dispositivo.', 'Troque “rodapé” por “nota” no texto.'],
  ['it', 'Leggi l’intestazione.', 'Conserva il piè di pagina solo su questo dispositivo.', 'Sostituisci «piè di pagina» nel testo con «nota».'],
  ['ru', 'Прочитай верхний колонтитул.', 'Сохрани нижний колонтитул только на этом устройстве.', 'Замени «нижний колонтитул» на «заметка» в тексте.'],
  ['ar', 'اقرأ رأس الصفحة.', 'احتفظ بالتذييل على هذا الجهاز فقط.', 'استبدل «تذييل» بكلمة «ملاحظة» في النص.'],
  ['hi', 'हेडर पढ़ें।', 'फ़ुटर केवल इस डिवाइस पर रखें।', 'मुख्य पाठ में “फ़ुटर” की जगह “नोट” लिखें।'],
  ['id', 'Baca header.', 'Simpan footer hanya di perangkat ini.', 'Ganti “footer” dalam teks dengan “catatan”.'],
])('keeps local and quoted parts out of the %s request and its history', (_, read, local, literal) => {
  const keep = [{ role:'user', content:read }, { role:'assistant', content:'Header text' }];
  const history = [...keep, { role:'user', content:'Read the footer.' }, { role:'assistant', content:'Footer text' }];
  for (const phrase of [local, literal]) {
    expect(requestedStories(phrase)).toEqual([]);
    expect(wordHistory(history, phrase)).toEqual([]);
    const instruction = read + ' ' + phrase;
    expect(requestedStories(instruction)).toEqual(['header']);
    expect(wordHistory(history, instruction)).toEqual(keep);
  }
});

it('does not use quoted terms or preservation instructions as requests for Word parts', () => {
  for (const text of [
    '请把正文中的“脚注”替换为“注释”。', '只修改正文，保留页眉和页脚。', '只校对正文。页眉和页脚留在本地。',
    '这篇文档里的页眉和脚注是私密内容。只需阅读正文。', 'Proofread only the body. Preserve the header and footer.',
    'Replace "footnote" with "note".', "Replace 'header' with 'title'.", 'Add `footer` to the glossary.',
    'راجع المتن فقط. اترك رأس الصفحة وتذييلها كما هما.',
    'Give me comments about the phrase “read the comments”.',
  ]) expect(requestedStories(text), text).toEqual([]);
  expect(requestedStories('Read the header and preserve the footer.')).toEqual(['header']);
  expect(requestedStories('请读页眉并保留页脚。')).toEqual(['header']);
  expect(requestedStories('只修改正文并保留页眉和页脚。')).toEqual([]);
  expect(requestedStories('Read the header. Do not include “header”.')).toEqual([]);
  expect(requestedStories('Read the header. Keep the header on this device.')).toEqual([]);
  expect(requestedStories('Read the header. Replace "footer" in the body.')).toEqual(['header']);
  expect(requestedStories('इन टिप्पणियों को पढ़ें।')).toEqual(['comment']);
  expect(wordHistory([{role:'user',content:'Add “footer” to the glossary.'},{role:'assistant',content:'Earlier reply'}], 'Read the header.')).toEqual([]);
});

it.each([
  '只检查正文。请勿发送以下部分：\n1. 页眉\n2. 页脚\n3. 批注',
  '請排除以下內容：一、頁首。二、頁尾。三、批註。',
  'Do not send any of the following:\n1. Header.\n2. Footer.\n3. Comments.',
  'Skip these parts:\n- Header.\n- Footer.\n- Comments.',
  '请排除以下信息：1. 页眉、2. 页脚、3. 批注。',
  'Do not upload:\nA. Headers (e.g. titles).\nB. Footers.\nC. Comments.',
  'Exclude: header; footer; comments.',
  'Summarize all but the header and footer.',
  'Read neither the header nor the footer.',
  'Read the document apart from the footnotes.', 'Read nothing from the footnotes.',
  '请把除脚注以外的内容翻译成英文。', '在阅读正文时，省去所有脚注。',
  'Headers and footers are off limits.',
  'Please do not include e.g. headers or footnotes.',
  'Do not send headers, footers, etc. or footnotes.',
  'Do not read my footnotes. Endnotes either.',
  'Review only the body. The footnotes are irrelevant.',
  '只改正文，页眉和页脚原样。',
])('keeps excluded Word parts and their earlier replies private for %s', instruction => {
  const history = ['header', 'footer', 'comment'].flatMap(part => [
    { role: 'user', content: 'Read the ' + part }, { role: 'assistant', content: 'Saved ' + part },
  ]);
  expect(requestedStories(instruction)).toEqual([]);
  expect(wordHistory(history, instruction)).toEqual([]);
});

it('keeps independent requests outside a Word exclusion list', () => {
  expect(requestedStories('Read footnotes. Do not include:\n1. Header.\n2. Footer.\nRead endnotes.')).toEqual(['footnote','endnote']);
  expect(requestedStories('Do not include:\n1. Header\n2. Footer\nRead endnotes.')).toEqual(['endnote']);
  expect(requestedStories('1. Ignore the header.\n2. Read the footer.')).toEqual(['footer']);
  expect(requestedStories('Read the following:\n1. Header\n2. Footer')).toEqual(['header','footer']);
  expect(requestedStories('Skip the following:\n1) Headers\n2) Footers\nTranslate the footnotes.')).toEqual(['footnote']);
  expect(requestedStories('Do not\nread the header. Read the footnotes.')).toEqual(['footnote']);
});

it('keeps unrelated page content and earlier replies out of table edits and Word advice', () => {
  const history = ['header', 'footer', 'footnote'].flatMap(kind => [
    {role:'user', content:'Read the ' + kind}, {role:'assistant', content:'Saved ' + kind},
  ]);
  for (const prompt of [
    'Please bold the table header.', 'Check the column headers.', 'Repeat the header row on every page.', 'Format table headers and footers.',
    'Bold the headers in the first table.', 'Check the headers and footers in this table.',
    'Read the header of the second table.', 'Check the HTTP response headers.', 'Read the email message headers.',
    'Add a header to my table.', 'Use the footer of the table for totals.', 'Check the HTTP headers.',
    'How can I edit a header in Word?', '如何给文档添加页眉？', '如何在 Word 里添加脚注？', '頁首怎麼加？',
    'Word 的页眉在哪里设置？', 'Where can I find the header settings in Word?', '如何将页眉居中？',
    'Check the body. The header and footer should stay as they are.', '请为正文润色，页脚原样。',
    '請給表頭加粗，頁首照舊。', '表のヘッダーを太字にして。', 'Word でヘッダーを編集するには？',
    '표의 머리글을 굵게 해 줘.', 'Word에서 머리글을 어떻게 편집하나요?',
    'Mets en gras les en-têtes de colonnes.', 'Comment modifier un en-tête dans Word ?',
    'Pon en negrita el encabezado de la tabla.', '¿Cómo edito el encabezado en Word?',
    'Formatiere die Tabellenkopfzeile fett.', 'Wie kann ich eine Kopfzeile in Word bearbeiten?',
    'Coloque o cabeçalho da tabela em negrito.', 'Como editar um cabeçalho no Word?',
    'Metti in grassetto le intestazioni delle colonne.', 'Come modificare l’intestazione in Word?',
    'Как изменить верхний колонтитул в Word?', 'كيف أعدل رأس الصفحة في Word؟',
    'तालिका के शीर्षलेख को बोल्ड करें।', 'Word में शीर्षलेख कैसे बदलें?',
    'Tebalkan header tabel.', 'Bagaimana mengedit header di Word?',
  ]) {
    expect(requestedStories(prompt), prompt).toEqual([]);
    expect(wordHistory(history, prompt), prompt).toEqual([]);
  }
  for (const prompt of ['Read only the header of the first table.', 'Review only the HTTP response headers.', 'Read the third header of the second table.']) {
    const scope = requestedStoryScope(prompt);
    expect(scope.kinds, prompt).toEqual([]);
    expect(scope.partsOnly, prompt).toBe(true);
  }
  for (const prompt of ['Add a header to my table.', 'Use the footer of the table for totals.', 'Bold the headers in the first table.', 'Format table headers and footers.']) {
    expect(requestedStoryScope(prompt).partsOnly, prompt).toBe(false);
  }
  const limited = requestedStoryScope('Review only the document header and footer of the second table.');
  expect(limited.positions.get('header')).toEqual(new Set([0]));
  expect(limited.partsOnly).toBe(true);
  const mixed = 'Read the document footer and make the table header bold.';
  expect(requestedStories(mixed)).toEqual(['footer']);
  expect(wordHistory(history, mixed)).toEqual(history.slice(2, 4));
  expect(requestedStories('Read the header and fix the table header.')).toEqual(['header']);
  expect(requestedStories('Read the header. Mets en gras les en-têtes de colonnes.')).toEqual(['header']);
  expect(requestedStories('Read my footer and edit the table header. Do not include the page header.')).toEqual(['footer']);
  expect(requestedStories('请读脚注。如何给文档添加页眉？')).toEqual(['footnote']);
});

it('keeps Word tips, incidental mentions and private lists out of the request and its history', () => {
  const history = ['header', 'footer', 'footnote', 'endnote', 'comment'].flatMap(part => [
    { role:'user', content:'Read the ' + part }, { role:'assistant', content:part },
  ]);
  for (const prompt of [
    '请告诉我 Word 插入脚注的快捷键。', 'Word 里可以把脚注转为尾注吗？', '如何在 Word 中顯示頁首和頁尾？',
    'How do I display the header and footer in Word?', 'Can I hide my header when printing?', 'Why use footnotes?',
    'Word でヘッダーとフッターを表示するには？', 'Word에서 머리글과 바닥글을 어떻게 표시하나요?',
    'Comment afficher l’en-tête et le pied de page ?', '¿Cómo se muestran el encabezado y el pie de página?',
    'Wie kann ich die Kopfzeile anzeigen?', 'Como mostrar o cabeçalho e o rodapé?', 'Come si visualizza il piè di pagina?',
    'Как показать верхний колонтитул?', 'كيف أعرض رأس الصفحة؟', 'Word में पादलेख कैसे दिखाएँ?', 'Bagaimana cara menampilkan header di Word?',
    '请检查正文。页眉和页脚请留在我的电脑里。', '请检查正文。页眉和页脚属于敏感信息。',
    '请统计正文中页眉一词出现的次数。', 'How often does the word footnote appear in the text?',
    'This essay mentions footnotes.', 'I put my name in the header.', 'Our header contains sensitive information.',
    'Redact headers and footers from your input.', 'Word 里可以批量删除所有脚注吗？',
    'No need to send any of the following. Header, footer, comments.', '请排除以下内容。页眉、页脚、批注。',
  ]) {
    expect(requestedStories(prompt), prompt).toEqual([]);
    expect(wordHistory(history, prompt), prompt).toEqual([]);
    expect(requestedStories(prompt + ' Read the endnotes.'), prompt).toEqual(['endnote']);
  }
});

it('allows direct questions, edits and lists of Word parts', () => {
  for (const prompt of ['Fix a typo in the header.', 'What’s in the header?', 'Read the Word header.', 'What does the header say?',
    '页眉写了什么？', '请核对页眉中的日期。', '请找出页眉里的错别字。']) {
    expect(requestedStories(prompt), prompt).toEqual(['header']);
  }
  expect(requestedStories('页眉和页脚')).toEqual(['header','footer']);
  expect(requestedStories('How do I add footnotes? Summarize the footer.')).toEqual(['footer']);
  expect(requestedStories('Ignore the following. Header, footer. Translate the footnotes.')).toEqual(['footnote']);
});

it('distinguishes general Word questions from requests about the open document', () => {
  for (const text of [
    'What is a footnote?', 'Explain what a footnote is.', 'What is the difference between a footnote and an endnote?',
    'How do I add a header to a Word document?', '什么是页眉页脚？', '如何在 Word 中添加脚注？',
  ]) expect(requestedStories(text), text).toEqual([]);
  expect(requestedStories('What is in the header?')).toEqual(['header']);
  expect(requestedStories('这篇文档的脚注是什么？')).toEqual(['footnote']);
  expect(requestedStories('What is a footnote? Read the endnotes.')).toEqual(['endnote']);
});

it.each([
  ['请解释脚注和尾注的区别。', '请读取脚注。'],
  ['註腳和章節附註有何差異？', '請讀註腳。'],
  ['Explain the difference between footnotes and endnotes.', 'Read the footnotes.'],
  ['脚注と文末脚注の違いは何ですか？', '脚注を読んでください。'],
  ['각주와 미주의 차이점은 무엇인가요?', '각주를 읽어 주세요.'],
  ['Quelle est la différence entre une note de bas de page et une note de fin ?', 'Lis la note de bas de page.'],
  ['¿Cuál es la diferencia entre una nota al pie y una nota al final?', 'Lee la nota al pie.'],
  ['Was ist der Unterschied zwischen Fußnoten und Endnoten?', 'Lies die Fußnoten.'],
  ['Qual a diferença entre uma nota de rodapé e uma nota de fim?', 'Leia a nota de rodapé.'],
  ['Qual è la differenza tra una nota a piè di pagina e una nota di chiusura?', 'Leggi la nota a piè di pagina.'],
  ['В чём разница между сносками и концевыми сносками?', 'Прочитай сноски.'],
  ['ما الفرق بين الحاشية السفلية والحاشية الختامية؟', 'اقرأ الحاشية السفلية.'],
  ['फ़ुटनोट और एंडनोट में क्या अंतर है?', 'फ़ुटनोट पढ़ें।'],
  ['Apa perbedaan antara catatan kaki dan catatan akhir?', 'Baca catatan kaki.'],
])('does not treat terminology as permission to send notes for %s', (definition, read) => {
  const notes = [{ role:'user', content:read }, { role:'assistant', content:'Footnote text' }];
  const history = [...notes, { role:'user', content:'Read the endnotes.' }, { role:'assistant', content:'Endnote text' }];
  const question = 'Proofread the body. ' + definition;
  expect(requestedStories(question)).toEqual([]);
  expect(wordHistory(history, question)).toEqual([]);
  expect(requestedStories(question + ' ' + read)).toEqual(['footnote']);
  expect(wordHistory(history, question + ' ' + read)).toEqual(notes);
});

it.each(languages)('keeps lists of Word terminology separate from reading lists in %s', locale => {
  const t = languagePacks[locale].writing;
  const labels = [t.wordHeader, t.wordFooter, t.wordFootnote, t.wordEndnote, t.wordComment];
  const list = labels.map((label, index) => '\n' + (index + 1) + '. ' + label).join('');
  expect(requestedStories('Explain these terms:' + list)).toEqual([]);
  expect(requestedStories('Explain these terms:' + list + '\nRead the header.')).toEqual(['header']);
  expect(requestedStories('Read the following:' + list)).toEqual(['header','footer','footnote','endnote','comment']);
});

it('keeps explicit content requests independent of definitions and advice', () => {
  for (const prompt of ['脚注是什么意思？', '请在第一段解释什么是脚注。', 'What are footnotes?', 'In §1 define a header.', 'How do I add a header to this document?',
    'What is the purpose of the header?', 'How do I remove the footer?', 'What are the benefits of endnotes?',
    '如何设置脚注？', '如何删除页眉页脚？', '请介绍页眉和页脚。', 'Add a header to the glossary.',
    'Read the body and explain what footnotes are.', '请校对正文，并解释页眉和页脚的区别。']) {
    expect(requestedStories(prompt), prompt).toEqual([]);
  }
  for (const prompt of ['Explain footnotes and read the header.', 'Read the header, then explain footnotes.',
    'Explain my header and what a footnote is.', '请阅读我的页眉，并介绍脚注的作用。', '请读取页眉，脚注是什么？',
    '请解释脚注的定义，再读页眉。', '请读取并解释页眉。', 'Explain the text in the header.']) {
    expect(requestedStories(prompt), prompt).toEqual(['header']);
  }
  for (const prompt of ['Explain my first footnote.', 'Explain footnote #2.', '请解释这篇文章中的脚注。', '请解释第一条脚注。']) {
    expect(requestedStories(prompt), prompt).toEqual(['footnote']);
  }
  for (const prompt of ['Leia o comentário.', 'Edite o comentário.', 'Измени комментарий.', 'عدّل التعليق.', 'टिप्पणी संपादित करें।', 'Ubah komentar.']) {
    expect(requestedStories(prompt), prompt).toEqual(['comment']);
  }
});

it('keeps numbered parts scoped to the request and out of broader conversation history', () => {
  const prior = ['footnote','endnote','comment','header','footer'].flatMap(kind=>[
    {role:'user',content:'Read the '+kind}, {role:'assistant',content:'Earlier '+kind},
  ]);
  for (const [prompt,kind,n] of [
    ['请只读取第一条脚注。','footnote',1], ['請讀第２條註腳。','footnote',2],
    ['读取第十二条批注。','comment',12], ['只读取最后一条脚注。','footnote',-1], ['Read footnote #2.','footnote',2],
    ['Read the last endnote.','endnote',-1], ['Read the second comment.','comment',2],
    ['Read the first header.','header',1], ['Read footer 2.','footer',2],
    ['Explain my first footnote.','footnote',1], ['请读取脚注2。','footnote',2],
    ['Read the first two footnotes.','footnote',0],
    ['Read footnote number 2.','footnote',2], ['Read footnote # 2.','footnote',2],
    ['Read footnote No. 2.','footnote',2], ['Read only #2 footnote.','footnote',2],
    ['请读取脚注第2条。','footnote',2], ['請讀批註第二則。','comment',2],
  ] as const) {
    const scope = requestedStoryScope(prompt);
    expect(scope.kinds, prompt).toEqual([kind]);
    expect(scope.positions.get(kind), prompt).toEqual(new Set([n]));
    expect(scope.partsOnly, prompt).toBe(true);
    expect(wordHistory(prior,prompt), prompt).toEqual([]);
  }
  for (const prompt of ['Read the first footnote and edit the body.', '请读第一条脚注，再润色正文。']) {
    expect(requestedStoryScope(prompt).partsOnly, prompt).toBe(false);
  }
  expect(wordHistory(prior,'Read the first footnote and all endnotes.')).toEqual(prior.slice(2,4));
  expect(wordHistory(prior,'Read all footnotes.')).toEqual(prior.slice(0,2));
  for (const prompt of ['Read the following: 1. Footnotes 2. Endnotes', 'Read the following:\n1. Footnotes\n2. Endnotes',
    '请读取以下内容：1. 脚注 2. 尾注。']) {
    expect(requestedStories(prompt), prompt).toEqual(['footnote','endnote']);
    expect(requestedStoryScope(prompt).positions.size, prompt).toBe(0);
  }
  expect(requestedStoryScope('Read the attachment. Check its first footnote.').positions.size).toBe(0);
  expect(requestedStoryScope('Read the first paragraph and check all footnotes.').positions.size).toBe(0);
  expect(requestedStoryScope('Read the footnotes. Replace “footnote #2” in the body.').positions.size).toBe(0);
});

it('resolves lists and ranges without adding other notes or unrelated numbers', () => {
  for (const [prompt,expected] of [
    ['Read the first and third footnotes.',[1,3]], ['Read footnotes #1, #3 and #5.',[1,3,5]],
    ['Read footnotes 1 and 3.',[1,3]], ['Read the 2nd, 4th and last footnotes.',[2,4,-1]],
    ['Read footnotes 1 and 3. What do they say?',[1,3]], ['Read the first through third footnotes.',[1,2,3]],
    ['Read footnotes 1 - 3 and 5.',[1,2,3,5]], ['Read the final footnote.',[-1]],
    ['请读第一条和第三条脚注。',[1,3]], ['請讀第一則、第二則和最後一則註腳。',[1,2,-1]],
    ['请读取第1、3条脚注。',[1,3]], ['请读脚注1和3。',[1,3]], ['请读脚注中的第一条和第三条。',[1,3]],
    ['读脚注第1至3条。',[1,2,3]], ['请读倒数第二条脚注。',[-2]],
    ['请读第2至4条脚注。',[2,3,4]], ['Read only footnotes 2–4.',[2,3,4]],
    ['Read footnotes 2 through 4.',[2,3,4]], ['Read footnotes 2 to 999999999.',[0]],
    ['Read footnotes 5–3.',[0]], ['Read one footnote.',[0]],
    ['Read footnote 1 and the 3rd comment.',[1]], ['Read footnote 1 and 3rd comment.',[1]],
    ['Read footnote 1 and #3 comment.',[1]], ['请读第一条脚注和第三条批注。',[1]],
  ] as const) {
    const scope = requestedStoryScope(prompt);
    expect(scope.positions.get('footnote'),prompt).toEqual(new Set<number>(expected));
    expect(scope.partsOnly,prompt).toBe(true);
    expect(assistantQuestion(prompt),prompt).toBe(true);
  }
  for (const prompt of ['Read the first and third footnotes and correct them.', '请读第2至4条脚注，再修改正文。']) {
    expect(assistantQuestion(prompt),prompt).toBe(false);
  }
  for (const prompt of ['Read the first footnote and the second endnote.', 'Read footnote 1 and endnote 2.']) {
    const {positions} = requestedStoryScope(prompt);
    expect(positions.get('footnote'),prompt).toEqual(new Set([1]));
    expect(positions.get('endnote'),prompt).toEqual(new Set([2]));
  }
  expect(requestedStoryScope('Read the fourth comment.').positions.get('comment')).toEqual(new Set([4]));
});

it('keeps explicit reading requests scoped to a document read-only', () => {
  for (const prompt of ['请读当前文稿的脚注。','读当前文档中的第 2 条脚注。','請讀目前文件裡的註腳。',
    '请读第一条和第二条脚注。','請讀第一則、第二則和最後一則註腳。','读当前文稿的第一条及第二条脚注。',
    '请读附件中的脚注。','请读“Reference file.docx”的脚注。','请读 Reference file.docx 中的脚注。','读当前文稿《脚注 (2).docx》的脚注。',
    '現在の文書の脚注を読んでください。','현재 문서의 각주를 읽어 주세요.']) {
    expect(assistantQuestion(prompt), prompt).toBe(true);
  }
  for (const prompt of ['请读脚注并加粗标题。','请读第一条和第二条脚注，并加粗标题。',
    '读当前文稿的脚注，再修改正文。','请读附件中的脚注，并改写当前文稿的第一段。',
    '请读“Reference file.docx”的脚注并在正文上标出问题。']) {
    expect(assistantQuestion(prompt), prompt).toBe(false);
  }
});

it('keeps the same read-only scope when the first footnote is named in each language', () => {
  for (const prompt of ['请读第一条脚注。','請讀第一則註腳。','Read the first footnote.',
    '最初の脚注を読んでください。','첫 번째 각주를 읽어 주세요.','Lis la première note de bas de page.',
    'Lee la primera nota al pie.','Lies die erste Fußnote.','Leia a primeira nota de rodapé.',
    'Leggi la prima nota a piè di pagina.','Прочитай первую сноску.','اقرأ الحاشية السفلية الأولى.',
    'पहला फ़ुटनोट पढ़ें।','Baca catatan kaki pertama.']) {
    expect(assistantQuestion(prompt), prompt).toBe(true);
    expect(requestedStoryScope(prompt).positions.get('footnote'), prompt).toEqual(new Set([1]));
  }
});

it('does not expand requests for a specific footnote into a whole category', () => {
  for (const prompt of [
    '请读取脚注中的第2条。', '請讀第二則註腳。', 'Only read the second footnote.', 'Read footnote (2).', 'Read footnote #two.',
    '2番目の脚注を読んでください。', '두 번째 각주를 읽어 주세요.', 'Lis la deuxième note de bas de page.',
    'Lee la segunda nota al pie.', 'Lies die zweite Fußnote.', 'Leia a segunda nota de rodapé.',
    'Leggi la seconda nota a piè di pagina.', 'Прочитай вторую сноску.', 'اقرأ الحاشية السفلية الثانية.',
    'दूसरा फ़ुटनोट पढ़ें।', 'Baca catatan kaki kedua.',
  ]) {
    expect(assistantQuestion(prompt), prompt).toBe(true);
    const scope = requestedStoryScope(prompt);
    expect(scope.positions.get('footnote'), prompt).toEqual(new Set([2]));
    expect(scope.partsOnly, prompt).toBe(true);
  }
  for (const prompt of ['Just read the last comment.', 'Only read the comments.']) {
    expect(assistantQuestion(prompt), prompt).toBe(true);
  }
  expect(assistantQuestion('Read the second footnote and fix the typo.')).toBe(false);
});

it('keeps later ordinals local to a single part across languages', () => {
  for (const prompt of ['请读第四条脚注。','請讀第四則註腳。','Read the fourth footnote.',
    '四番目の脚注を読んでください。','네 번째 각주를 읽어 주세요.','Lis la quatrième note de bas de page.',
    'Lee la cuarta nota al pie.','Lies die vierte Fußnote.','Leia a quarta nota de rodapé.',
    'Leggi la quarta nota a piè di pagina.','Прочитай четвёртую сноску.','اقرأ الحاشية السفلية الرابعة.',
    'चौथा फ़ुटनोट पढ़ें।','Baca catatan kaki keempat.']) {
    expect(assistantQuestion(prompt),prompt).toBe(true);
    expect(requestedStoryScope(prompt).positions.get('footnote'),prompt).toEqual(new Set([4]));
  }
  for (const [prompt,n] of [
    ['一番目の脚注を読んでください。',1],['十二番目の脚注を読んでください。',12],
    ['Read the twenty-first footnote.',21],['Read the 21st footnote.',21],['Lis la douzième note de bas de page.',0],
  ] as const) {
    expect(assistantQuestion(prompt),prompt).toBe(true);
    expect(requestedStoryScope(prompt).positions.get('footnote'),prompt).toEqual(new Set([n]));
  }
});
