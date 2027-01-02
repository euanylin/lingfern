import { expect, it } from 'vitest';
import { attachmentConflict, requestedStoryScope, scopeWordInstruction, writingDocumentScope } from '../src/app/writing/wordScope';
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

it('withholds the open document for attachment-only requests and explicit refusals', () => {
  for (const prompt of [
    '只看附件并忽略当前文档。', 'Only read the attachment and ignore the open document.',
    '请不要发送此文档。', '请不要发送这篇文档。', '请勿向服务商发送当前文档。',
    '不要把当前文档的标题或内容发给 AI。', 'Do not send any information about the open document.',
    '不要把此文档的内容和标题发给模型。', '请只看这篇文档里的附件。', '请只读当前文档的附件。',
    'Please do not share the title of my open document.', 'Do not send my draft’s title.',
    'Read only the attachment from my draft.', 'Only read the open document’s attachment.',
    '只读附件，不要发送当前文档。', '請只閱讀附件中的註腳。', '不要把打开的文稿发给模型。',
    'Only read the attachment.', 'Do not share any part of my current draft.',
    '只使用附件。', '仅基于附件回答。', '只读附件，不要改当前文稿。', '不要发送我的文档。',
    '请只根据附件回答。', '只参考附件。', '僅依據附件回答。', '不要发送 当前文档。',
    '请勿发送当前打开的文档。', '不要将当前文档的内容发给 AI。', '請勿將目前開啟的文件傳給模型。',
    '请不要将当前文档的任何内容发送给 AI。', '请不要把当前文档中的内容发给模型。',
    '請勿將目前文件的任何內容傳給模型。', '不要把选区里的任何文字分享出去。', '请勿透露当前文档的内容。',
    'Do not send any content from the current document.', 'Never share any information in my draft.',
    'Do not read or disclose any of the text in the open file.', 'Do not use excerpts from the selected text.',
    'Do not send the currently open document.', 'Never share the contents of the open document.',
    'Do not send the full document.', 'Do not send the original text of the current draft.',
    'Do not share my complete file.', 'Never disclose the full text.', 'Do not include the original text.',
    '请勿将当前文档的原文发给模型。', '別把整份文件的原文傳給模型。', '别发送全文。',
    '不要发送原文。', '请勿上传完整文档。', '请勿将选中的原文发送给 AI。',
    'Do not send the current file’s contents.', 'Please don’t send the current doc.', 'Only consider the attachment.',
    'Answer only from the attachment.', 'Use the attached file only.', 'Answer based solely on the attachment.',
    'Read only the private attachment.', 'Please use only the attachment. Leave the current document unchanged.',
    'Answer using only the attachment.', 'Do not send my document.', 'Only look at the attachment.',
    '不要发送附件或当前文档。', '不要在请求中发送任何文档。', '请不要发送选中的任何文字。',
    'Do not send the attachment or the open document.', 'Do not send my documents’ contents.',
    'Under no circumstances send any documents.', 'Do not share any text I have selected.',
    '请勿发送选区。', 'Do not share the selected text.',
    '不要发送任何文档，解释一下 APA 格式。', '请不要把任何文档发给模型。', '請勿傳送任何檔案。',
    '请不要向 AI 发送任何文件。', '不要上传文档。', '不要读取、上传或分享任何一份文档。',
    '请不要发送当前选区。', '请不要发送选中文字。', '不要把选中内容发给模型。', '别发送任何文字。',
    '请不要发出任何文本。', '请勿把所有文档和附件发送给模型。', '不要使用当前所选内容。', '请勿发送我的稿件。',
    'Do not send text or documents.', 'Do not share the text I selected.', 'Never share my current essay.',
    '请忽略当前文档并解释 APA 格式。', '忽略当前文档然后回答。', '请不要发送当前打开的这份文档。',
    'Do not send any documents. Explain APA style.', 'Do not send any part of any document.',
    'Do not upload or share any files.', 'Never share any of my drafts.', 'Please don’t send any text.',
    'Do not send the current selection.', 'Do not share any selected text.', 'Do not send the currently opened document.',
    'Ignore the open document and tell me what APA means.', '  Please ignore the current draft — explain APA.  ',
    '请不要把我正在编辑的文档发给模型。', '请勿将当前编辑的文档发送给模型。', '不要向模型发送当前文档。',
    '不要读取或发送当前文档。', '不要上传或分享当前文档。', '不要让 AI 看到我的文档。', '请仅根据随附文件作答。',
    '不要读取及共享当前文档。', '請勿讀取或是傳送選區。', '禁止使用 / 发送当前文稿。',
    'Do not read or send the open document.', 'Never use or share the open document.',
    'Do not read, upload, or forward my draft.', 'Please do not send the entire document.',
    'Use only the provided file.', 'Do not send the text of my open document.',
    'Do not refer to my open document.', 'Do not use my text.', 'Please leave the current document out of this request.',
    'Please do not send my file.', 'Never share our current document.', 'Do not use this file.',
    'Read only the attachment containing my text.', 'Check only the attachment for this text.',
    '请只读我正在编辑的文档的附件。', '请只参考我提供的文件。',
    'Read only the footnotes in the attached document.', 'Read only “Reference file.docx”.',
    '添付ファイルだけを読んでください。', '첨부 파일만 읽어 주세요.', 'Lis uniquement la pièce jointe.',
    'Lee solo el archivo adjunto.', 'Lies nur den Anhang.', 'Leia apenas o anexo.',
    'Leggi solo l’allegato.', 'Прочитай только вложение.', 'اقرأ المرفق فقط.',
    'केवल संलग्न फ़ाइल पढ़ें।', 'Baca lampiran saja.',
    '不要傳送目前的文件。', 'Do not send the open document.', 'Only read the attachment, not the open document.',
    '開いている文書を送らないでください。', '현재 문서를 보내지 마세요.', 'N’envoie pas le document ouvert.',
    'No envíes el documento abierto.', 'Sende das geöffnete Dokument nicht.', 'Não envie o documento aberto.',
    'Non inviare il documento aperto.', 'Не отправляй открытый документ.', 'لا ترسل المستند المفتوح.',
    'खुला दस्तावेज़ न भेजें।', 'Jangan kirim dokumen yang terbuka.',
  ]) {
    const instruction = scopeWordInstruction(prompt, [{ name: 'Reference file.docx' }]);
    expect(writingDocumentScope(instruction, true), prompt).toBe('none');
    expect(writingDocumentScope(instruction, false), prompt).toBe('none');
  }
});

it('withholds selected sentences and paragraphs without treating edit limits or quotations as access limits', () => {
  for (const prompt of [
    'Do not send the selected paragraph.', 'Never upload the selected sentences.', 'Keep my selected sentence private.',
    '请不要发送选中的段落。', '请勿分享选中的句子。', '不要把选中段落发送给 AI。', '請勿外傳目前所選句子。',
    '请不要分享选中的这段文字。', 'Only read the selected paragraph inside the attachment.',
  ]) {
    for (const parts of [false, true]) expect(writingDocumentScope(prompt, parts), prompt).toBe('none');
  }
  for (const prompt of [
    'Do not edit the selected sentence.', 'Translate “Do not send the selected paragraphs.”',
    'Do not upload the selected paragraph from the attachment. Review my draft.',
    '请不要修改选中的段落。', '请翻译“不要发送选中的段落”。', '仅对比选中段落和附件。',
  ]) expect(writingDocumentScope(prompt, true), prompt).toBe('body');
});

it('distinguishes a recent text selection from an edit limit or a selection in an attachment', () => {
  const files = [{ name: 'Report.pdf' }];
  for (const prompt of [
    'Do not send the currently selected text.', 'Do not share my currently selected text with the model.',
    'Do not send the text I just selected.', 'Never upload the paragraph that I have just selected.',
    '不要发送我刚选中的文字。', '請勿把我剛剛選取的文字傳給模型。', '不要分享我刚才选中的段落。',
  ]) {
    expect.soft(attachmentConflict(prompt, files), prompt).toBe(false);
    for (const parts of [false, true]) expect.soft(writingDocumentScope(prompt, parts), prompt).toBe('none');
  }
  for (const prompt of [
    'Do not share the currently selected text in the attachment. Review my draft.',
    '不要发送附件中我刚选中的文字。检查当前文档。',
  ]) {
    expect.soft(attachmentConflict(prompt, files), prompt).toBe(true);
    expect.soft(writingDocumentScope(prompt, true), prompt).toBe('body');
  }
  for (const prompt of [
    'Do not change the text I just selected.', 'Translate “Do not send the currently selected text.”',
    '不要改我刚选中的文字。', '请翻译“不要发送我刚选中的文字”。',
  ]) expect.soft(writingDocumentScope(prompt, true), prompt).toBe('body');
});

it('honours access limits in requests, permissions and passive sentences', () => {
  for (const instruction of [
    '不能发送当前文档。', '不允许分享当前文档。', '不能 发送 当前文档。', '我不希望你发送当前选区。',
    '請解釋引用格式。我不希望將目前的文件傳給模型。', '不准上传当前文档。', '当前文档不能发送。',
    '不可以讀取目前的文件。', '请不要让模型访问当前文档。', '不得向 AI 提供我正在写的文稿。',
    '不要提交当前文档给模型。', '我不想把当前文档发送给模型。', '请不要上传任何文件。',
    'I do not want you to share my current document.', 'I don’t want to read or upload this file.',
    'I do not want my current draft to be shared.', 'I don’t want the open document sent to the AI.',
    'The current document must not be sent.', 'Do not let the model see the open document.',
    'You must not share any of the selected text.', 'I do not want you to include the title of my current document.',
  ]) {
    for (const parts of [true, false]) expect(writingDocumentScope(instruction, parts), instruction).toBe('none');
  }
  for (const instruction of [
    '请检查当前文档，不允许修改。', '不可以修改当前文稿，请解释最后一句。', '我不想上传附件，只检查当前文档。',
    '请翻译“不能发送当前文档”。', '不允许分享当前文档的页眉。', '我不想让你忽略当前文档。',
    'I do not want you to edit my current document.', 'Explain “The current document must not be sent.”',
    'I do not want the open document changed.', 'Do not let the model change the current document.',
    'I don’t want you to send the open document’s comments.', 'Do not send the attached file. Review my draft.',
  ]) expect(writingDocumentScope(instruction, true), instruction).toBe('body');
});

it('distinguishes withholding a draft from requesting a read-only review in each language', () => {
  for (const [withhold, review] of [
    ['我不希望你把打开的文档发送给模型。', '我不希望你修改打开的文档，请检查用词。'],
    ['我不希望你傳送目前的文件。', '我不希望你修改目前的文件，請檢查用詞。'],
    ['I do not want you to send the open document.', 'I do not want you to edit the open document. Please review it.'],
    ['開いている文書を送信してほしくありません。', '開いている文書を編集してほしくありません。内容を確認してください。'],
    ['현재 문서를 전송하지 않았으면 합니다.', '현재 문서를 수정하지 않았으면 합니다. 내용만 검토해 주세요.'],
    ['Je ne veux pas que tu envoies le document ouvert.', 'Je ne veux pas que tu modifies le document ouvert. Vérifie le contenu.'],
    ['No quiero que envíes el documento abierto.', 'No quiero que modifiques el documento abierto. Revísalo.'],
    ['Ich möchte nicht, dass du das geöffnete Dokument sendest.', 'Ich möchte nicht, dass du das geöffnete Dokument änderst. Prüfe den Inhalt.'],
    ['Não quero que envie o documento aberto.', 'Não quero que edite o documento aberto. Verifique o conteúdo.'],
    ['Non voglio che tu invii il documento aperto.', 'Non voglio che tu modifichi il documento aperto. Controlla il contenuto.'],
    ['Я не хочу, чтобы ты отправлял открытый документ.', 'Я не хочу, чтобы ты редактировал открытый документ. Проверь содержание.'],
    ['لا أريدك أن ترسل المستند المفتوح.', 'لا أريدك أن تعدل المستند المفتوح. راجع محتواه.'],
    ['मैं नहीं चाहता कि आप खुला दस्तावेज़ भेजें।', 'मैं नहीं चाहता कि आप खुला दस्तावेज़ बदलें। इसकी सामग्री जाँचें।'],
    ['Saya tidak ingin Anda mengirim dokumen yang terbuka.', 'Saya tidak ingin Anda mengedit dokumen yang terbuka. Periksa isinya.'],
    ['Je ne veux pas que vous envoyiez le document ouvert.', 'Je ne veux pas que vous modifiiez le document ouvert.'],
    ['No quiero que usted lea el documento abierto.', 'No quiero que usted edite el documento abierto.'],
    ['Não quero que você leia o documento aberto.', 'Não quero que você edite o documento aberto.'],
  ]) {
    expect(writingDocumentScope(withhold, true), withhold).toBe('none');
    expect(writingDocumentScope(review, true), review).toBe('body');
  }
});

it('keeps document exclusions when an attachment name overlaps the instruction', () => {
  for (const [prompt, name] of [
    ['不要发送当前文档。', '文档'], ['請勿發送目前的文件。', '目前'],
    ['Do not send the open document.', 'document'], ['Do not share my selection.', 'selection'],
    ['Do not send any content from the current document.', 'content'], ['请勿把当前文档中的内容发给模型。', '内容'],
    ['不要发送任何文档。', '任何'], ['Do not send any documents.', 'documents'],
    ['Only read the attachment.', 'only'], ['仅根据附件回答。', '仅'],
    ['Do not send the body.', 'body'], ['正文保密。', '正文'], ['请勿发送正文。', '正文'],
    ['Read only the header of the active document.', 'header'],
  ]) {
    const instruction = scopeWordInstruction(prompt, [{ name }]);
    expect(writingDocumentScope(instruction, true, prompt), prompt).toBe('none');
    expect(writingDocumentScope(instruction, false, prompt), prompt).toBe('none');
  }
});

it('recognises a source limit independently of the verb or the position of “only”', () => {
  for (const prompt of [
    'Please look only at the attachment.', 'Please reference the attached file only.',
    'Limit your analysis to the attached file.', 'Summarize the attached file exclusively.',
    'Use just the document I uploaded.', 'Read only the document that I attached.',
    'Focus solely on the file I uploaded.', 'Please rely on the attachment alone.',
    'Please look only at “Example.txt”.', 'Only read the attachment and not the current draft.',
    'Leave the active document private. Summarize the attachment.', 'Do not read the document.',
    '请只读附件中的原文。', '只看附件里的正文。', '請僅翻譯附件裡的原文。', '只读附件中的文档。',
    '只看附件里这篇文章的原文。', '请只概括所附文件的原文。', '只翻译“Example.txt”中的原文。',
    'Use only the document in the attachment.', 'Read only the essay from the file I uploaded.',
    'Consider only my paper in the attached file.', 'Only summarize the draft inside “Example.txt”.',
    'Use only the original text of the attached file.', 'Read only the original text of the paper in the attachment.',
    '只看附件 1 中选中的文字。', '请只翻译我附上的文件里的英文原文。', '只看上传的 PDF 中的选区。',
    'Only read the selected passage inside the attachment.', 'Use only the selection from the PDF I attached.',
    'Read only the selected text in the document in the attachment.',
    '不要读文档。', '请仅分析我上传的论文。', '請僅參考我上傳的資料。', '只用附件中的信息。',
    '请只处理我上传的文章。', '请仅依据附件作答，不要打开当前文稿。', '只需核实附件中的数据。',
  ]) {
    const scoped = scopeWordInstruction(prompt, [{ name: 'Example.txt' }]);
    for (const allowParts of [true, false]) expect(writingDocumentScope(scoped, allowParts, prompt), prompt).toBe('none');
  }
});

it('keeps attachment-only requests private when the object or another instruction contains a negative', () => {
  const files = [{ name: 'Example.txt' }];
  for (const prompt of [
    '请只看附件并忽略其他内容。', '只读附件且不得读取其他任何内容。', '僅依據附件回答並且不要使用其他資料。',
    '只读附件中的不定式。', '仅检查附件中不自然的用词。', '只在附件中替换不正确的用词。',
    '只看“Example.txt”并忽略其余内容。', '只读附件并且不要修改当前文档。',
    '只读附件中不完整的原文。', '僅檢查附件裡不通順的原文。', '只阅读不含图片的附件。',
    '只看附件并保持当前文档不变。', '仅使用附件并保留当前文档不变。',
    'Use the attachment alone and keep my draft unchanged.', 'Only look at the attachment and don’t edit anything in the current document.',
    'Only read the attachment and ignore everything else.', 'Read only the attachment and do not include anything else.',
    'Use the attached file only and skip all other sources.', 'Read only Example.txt without using outside information.',
    'Only check sentences with no verb in the attachment.', 'Only replace “not” in the attachment and leave everything else alone.',
    'Only read the body of the attachment and ignore typos.', 'Only use the attachment without editing the body.',
    'Use only the file I uploaded and don’t change the open document.', 'Only read the attachment and no other text.',
    'Ignore all other sources and use only the attachment.', '请忽略其他内容并且只读附件。',
  ]) {
    expect(attachmentConflict(prompt, files), prompt).toBe(false);
    const scoped = scopeWordInstruction(prompt, files);
    for (const parts of [true, false]) expect(writingDocumentScope(scoped, parts, prompt), prompt).toBe('none');
  }
  for (const prompt of [
    '不要只阅读附件中不正确的内容。', '只比较附件和原文中的不定式。', '只在原文中替换附件列出的不规范用法。',
    '请不要只阅读不完整的附件。', '只根据附件内容修正正文中的不规范用词。', '只检查附件和正文里的不定式。',
    '请翻译“只看附件并忽略其他内容”。', '请只看附件中不自然的用词，然后订正当前文档。',
    'Do not only read the attachment and ignore everything else.', 'Do not limit the review to Example.txt.',
    'Only compare the attachment with my draft and ignore typos.', 'Only edit my draft using the attachment as a reference.',
    'Only compare the attachment and the body and ignore punctuation.', 'Only compare the attachment with the original text and skip typos.',
    'Only read the attachment and then edit the open document without changing its style.',
    'Translate “Only read the attachment and ignore everything else.”', 'Use the attachment only as a reference.',
  ]) expect(writingDocumentScope(scopeWordInstruction(prompt, files), true, prompt), prompt).toBe('body');
  expect(attachmentConflict('Only read Example.txt and ignore everything else.', [...files, { name: 'More.txt' }])).toBe(true);
});

it('honours explicit exclusions of all other content when the request omits “only”', () => {
  const files = [{ name: 'Notes.pdf' }];
  for (const prompt of [
    '请阅读附件并忽略其他所有内容。', '使用附件，忽略其余内容。', '請參考附件並排除其他資料。',
    '请阅读附件，请忽略其他信息。', 'Read the attachment. Please ignore everything else.',
    '请阅读附件并忽略所有其他内容。', '請閱讀附件，其他資料全部忽略。',
    '请根据附件回答，不要使用其他信息。', '请阅读“Notes.pdf”并忽略其余全部内容。', '请读 PDF 并忽略其余内容。',
    'Read the attachment and ignore everything else.', 'Use the attachment and nothing else.',
    'Read the attachment, and no other text.', 'Review the attached file. Ignore all other sources.',
    'Check the attachment but disregard all other content.', 'Read Notes.pdf and nothing else.',
    'Use the attachment and do not include anything else.', 'Read the PDF and nothing else.',
    'Use the attachment and nothing else as your source.', 'Review the attachment and ignore any other content.',
    'Read the attachment and no other documents.', 'Read the attachment without any other context.',
  ]) {
    expect(attachmentConflict(prompt, files), prompt).toBe(false);
    const scoped = scopeWordInstruction(prompt, files);
    for (const parts of [true, false]) expect(writingDocumentScope(scoped, parts, prompt), prompt).toBe('none');
  }
  for (const prompt of [
    '请阅读附件并忽略其他拼写错误。', '请参考附件，别忽略其他内容。', '请比较附件和当前文档并忽略其他内容。',
    'Use the attachment for context and ignore spelling errors.', 'Read the attachment and do not ignore everything else.',
    'Review the attachment and ignore everything else in that paragraph.', 'Use the attachment as context for the current draft.',
    'Read the attachment without changing the context.', 'Read the attachment and explain it without any other context from that chapter.',
    'Compare the attachment with my draft and nothing else.', 'Translate “Read the attachment and ignore everything else.”',
    'Compare the attachment with the body and ignore everything else.', '请比较附件和正文并忽略其他内容。',
  ]) expect(writingDocumentScope(scopeWordInstruction(prompt, files), true, prompt), prompt).toBe('body');

  const both = [...files, { name: 'More.docx' }];
  for (const prompt of [
    'Read Notes.pdf and nothing else.', 'Read the first attachment and ignore everything else.',
    '请读 Notes.pdf，请忽略其他信息。', 'Read the first attachment; please ignore everything else.',
    '请阅读 Notes.pdf 并忽略所有其他内容。', '请读 Notes.pdf，其他资料都忽略。',
    'Read Notes.pdf and no other documents.', 'Read Notes.pdf without consulting any other sources.',
    'Read the PDF attachment, and nothing else.', 'Read the PDF and nothing else.',
    'I attached Notes.pdf and More.docx. Read Notes.pdf but ignore everything else.',
    'I attached Notes.pdf and More.docx and want you to read Notes.pdf and nothing else.',
    '请阅读“Notes.pdf”并忽略其余内容。', '请参考第一个附件，排除其他所有内容。',
    '请读 PDF 并忽略其他所有内容。', 'Read the open document and nothing else.', '阅读当前文档并忽略其余内容。',
  ]) expect(attachmentConflict(prompt, both), prompt).toBe(true);
  for (const prompt of [
    'Read Notes.pdf and More.docx and nothing else.', 'Read the attachments and ignore everything else.',
    '请阅读全部附件并忽略其他内容。', 'Use Notes.pdf for context and ignore spelling mistakes.',
  ]) expect(attachmentConflict(prompt, both), prompt).toBe(false);
  const list = 'Read Notes.pdf and More.docx and nothing else.';
  expect(writingDocumentScope(scopeWordInstruction(list, both), true, list)).toBe('none');
  for (const [name, prompt] of [
    ['nothing', 'Read Notes.pdf and nothing else.'], ['else', 'Read Notes.pdf and nothing else.'],
    ['nothing else', 'Read Notes.pdf and nothing else.'], ['内容', '请阅读 Notes.pdf 并忽略其他所有内容。'],
  ]) {
    const overlap = [...files, { name }];
    expect(attachmentConflict(prompt, overlap), name).toBe(true);
    expect(writingDocumentScope(scopeWordInstruction(prompt, overlap), true, prompt), name).toBe('none');
    const explicit = 'Read only Notes.pdf and “' + name + '”.';
    expect(attachmentConflict(explicit, overlap), name).toBe(false);
    expect(writingDocumentScope(scopeWordInstruction(explicit, overlap), true, explicit), name).toBe('none');
  }
});

it('keeps excluded documents and attachments out of the request', () => {
  const files = [{ name: 'Notes.pdf' }], both = [...files, { name: 'More.docx' }];
  for (const prompt of [
    'Please leave out the open document.', 'Please leave my current document out.',
    'Please exclude the open document from your prompt.', 'Omit the open document from this request.',
    '请排除当前文档。', '請將當前文檔排除在本次請求之外。',
    '请以附件为唯一依据。', '請將附件作為唯一資訊來源。', '请以 Notes.pdf 为唯一依据。',
    '请以 Notes.pdf 为唯一依据，指出不正确的地方。', '請以 Notes.pdf 為唯一依據找出不正確的地方。',
  ]) {
    expect(attachmentConflict(prompt, files), prompt).toBe(false);
    const scoped = scopeWordInstruction(prompt, files);
    for (const parts of [true, false]) expect(writingDocumentScope(scoped, parts, prompt), prompt).toBe('none');
  }
  for (const prompt of [
    'Please leave out the attachment.', 'Please leave out “Notes.pdf”.', '请将附件排除在本次请求之外。',
    '请以 Notes.pdf 为唯一依据。', '請以 Notes.pdf 為唯一來源。',
    '请以 Notes.pdf 为唯一依据，指出不正确的地方。', '检查不规范的表达，以 Notes.pdf 为唯一依据。',
  ]) expect(attachmentConflict(prompt, both), prompt).toBe(true);
  expect(attachmentConflict('请不要将 Notes.pdf 作为唯一来源。', both)).toBe(false);
  for (const prompt of [
    'Do not leave out the attachment.', 'Please leave out the open document’s footnotes.',
    'Do not exclude the open document.', 'Translate “Please leave out Notes.pdf.”',
    '请勿以附件为唯一依据。', '请翻译“请排除当前文档”。', '请以附件为唯一依据，改写正文。',
    '请将附件作为唯一来源，润色当前文档。', '请以附件和当前文档为唯一依据。',
  ]) {
    expect(attachmentConflict(prompt, files), prompt).toBe(false);
    expect(writingDocumentScope(scopeWordInstruction(prompt, files), true, prompt), prompt).toBe('body');
  }
});

it('withholds a draft excluded from a request while keeping the selected uploads', () => {
  const files = [{ name: 'Report.pdf' }, { name: 'Notes.docx' }];
  for (const prompt of [
    '请不要附上当前文档。', '請勿在本次請求中附上目前的文件。', '不要把当前文档作为上下文。',
    '请不要将当前文档包含在本次请求中。', '請勿把當前文檔的內容加入提示詞。', '不要把当前文档附到请求中。',
    'Do not attach the current document.', 'The open document must not be attached.',
    'Only read the attachment without including the open document.',
    'Read the attachments without reading or sharing the open document.',
    'Do not read or attach the current document to your reply.',
  ]) {
    expect(attachmentConflict(prompt, files), prompt).toBe(false);
    const scoped = scopeWordInstruction(prompt, files);
    for (const parts of [true, false]) expect(writingDocumentScope(scoped, parts, prompt), prompt).toBe('none');
  }
  for (const prompt of [
    'Read the footnotes without including the body.', 'Read the footnotes without the main body.',
    'Read the footnotes without sharing my body text.', '请读脚注，不要把正文包含在请求中。',
  ]) {
    expect(writingDocumentScope(prompt, true), prompt).toBe('parts');
    expect(writingDocumentScope(prompt, false), prompt).toBe('none');
  }
});

it('stops when a selected upload is excluded from the request', () => {
  const pdf = { name: 'Report.pdf' }, other = { name: 'Notes.docx' };
  for (const prompt of [
    '不要附上任何附件。', '请勿附上 Report.pdf。', '請勿將「Report.pdf」包含在本次請求中。',
    'Do not attach Report.pdf.', 'Review my draft without sending “Report.pdf”.',
    'Do not read or attach Report.pdf to your answer.', '不要附上附件或当前文档。',
    'The attachment must not be attached.', 'Read my draft without using the attachment.',
  ]) expect(attachmentConflict(prompt, [pdf, other]), prompt).toBe(true);
  for (const prompt of ['请勿附上 PDF。', '不能在本次请求中附上 PDF。', '不要把 PDF 放在提示词里。', 'Do not attach the PDF.']) {
    expect(attachmentConflict(prompt, [pdf, other]), prompt).toBe(true);
    expect(attachmentConflict(prompt, [other]), prompt).toBe(false);
  }
});

it('keeps examples, output and preservation instructions separate from input refusals', () => {
  const files = [{ name: 'Report.pdf' }];
  for (const prompt of [
    '请翻译“请不要附上当前文档”。', 'Translate “Do not attach Report.pdf.”',
    '不要在回复中附上当前文档。', '请不要把 Report.pdf 包含在回答里。',
    'Do not attach the open document to your reply.', 'Do not attach Report.pdf to your response.',
    'The open document must not be attached to your reply.', 'Respond without including Report.pdf in your answer.',
    'Do not attach the open document’s footnotes.', '请勿附上当前文档的脚注。',
    '保持当前文档不变，对比附件。', 'Compare the attachment with the open document without editing either.',
    'Use the attachment as a reference without changing the current document.',
  ]) {
    expect(attachmentConflict(prompt, files), prompt).toBe(false);
    expect(writingDocumentScope(scopeWordInstruction(prompt, files), true, prompt), prompt).toBe('body');
  }
});

it('applies a refusal to reference a source to that source alone', () => {
  const files = [{ name: 'Notes.txt' }];
  expect(writingDocumentScope('Do not reference the open document.', true)).toBe('none');
  expect(attachmentConflict('Do not reference the open document.', files)).toBe(false);
  expect(attachmentConflict('Never reference the attachment.', files)).toBe(true);
  expect(writingDocumentScope('Never reference the attachment. Review my draft.', true)).toBe('body');
  expect(writingDocumentScope('Do not reference the open document’s comments.', true)).toBe('body');
});

it('preserves comparisons and distinguishes sharing a draft from editing or quoting it', () => {
  for (const prompt of [
    '不要忽略当前文档。', 'Do not ignore the open document.', 'Ignore the open document’s footnotes.',
    '不要忽略本文档。', '请只根据附件和此文档回答。', '请只根据附件和正在编辑的文稿回答。',
    '请翻译“只看附件并忽略当前文档”。', 'Translate “Only read the attachment and ignore the open document.”',
    '对比附件和当前文档。', '不要改当前文档，检查是否有错字。', '请翻译“只读附件，不要发送当前文档”。',
    'Compare the attachment with the open document.', 'Do not edit the current document.',
    'Only review my draft using the attachment as reference.', 'Please only compare the attachment with my draft.',
    '只对比附件和原文。', '只比较附件里的原文与选区。', '请只根据附件中的文档和当前文档回答。',
    '请只读附件里的原文，再修改这篇文章。', '只对比选中的文字和附件中的文档。',
    'Only compare the selection with the paper in the attachment.',
    'Compare only my selected text with the draft in the PDF I attached.', '只对比附件1中的原文和选中的文字。',
    'Use only the original text of the attached file and the open document.',
    'Review only the essay in the attachment. Then edit my draft.',
    'Only compare the selection with the attachment.', '只对比选区和附件。', 'Do not only read the attachment.',
    'I just attached the file for review.', 'Only compare the attachment with this document.',
    'Review only the attachment. Then edit my draft.', '只检查附件，再修改当前文稿。',
    '请只根据附件和当前打开的文档回答。', '不要修改当前打开的文件。', 'Compare the attachment with the currently open document.',
    'Translate “Do not send the currently open document.”', 'Do not send the current document’s footnotes.',
    'Do not read or send the open document’s footnotes.', 'Do not edit or delete the open document. Explain it.',
    'Translate “Do not read or send the open document.”', '请不要读取或分享当前文档的页眉。',
    '不要修改任何文档。', '请勿发送任何附件，检查当前文档。', '不要发送任何文档的页眉。',
    '不要发送任何文件名。', '不要使用任何文本框。', '请翻译“不要发送任何文档”。', '只比较选中内容和附件。',
    'Do not edit any documents.', 'Do not use any document templates.', 'Do not send any file names.',
    'Do not share any documents in the attachment. Review my draft.', 'Do not send any files I uploaded.',
    'Do not send the selected text in the attachment. Edit my draft.', 'Do not send the file format.',
    '不要发送附件中选中的文字。检查当前文档。', '不要发送文件名。检查当前文档。',
    'Do not send any text from the attachment. Edit my draft.', 'Translate “Do not send any documents.”',
    'Do not ignore the open document and its notes.', 'Compare the current selection with the attachment.',
    'Do not edit any content from the current document.', 'Do not send any text from the open document’s footer.',
    '请翻译“请不要把当前文档中的任何内容发给模型”。', '请不要从当前文档中删除任何文字。',
    'Use the provided file only as a reference. Edit my draft.',
    'Review the draft. I only attached the notes for reference.', 'Translate “Only read the attachment”.',
    'Do not limit your review to the attachment.', 'Don’t just look at the attachment.',
    'Use the attachment only for background, then edit my draft.', 'The attachment is just for reference.',
    'Review my essay. I just uploaded the file.', '只修改摘要，附件仅供参考。', '请不要只看附件。',
    'Compare the document I uploaded with the open document.', '对照我上传的论文检查当前文稿。',
    'Read only the footnotes in the attachment, then correct the current document.',
  ]) expect(writingDocumentScope(prompt, true), prompt).toBe('body');
  expect(writingDocumentScope('Read the footnotes. Do not send the body.', true)).toBe('parts');
  expect(writingDocumentScope('Read the footnotes. Do not send the body.', false)).toBe('none');
  expect(writingDocumentScope('Read the footnotes. Do not read or share the body.', true)).toBe('parts');
  expect(writingDocumentScope('请读取脚注。不要读取或发送正文。', true)).toBe('parts');
  expect(writingDocumentScope('请读取脚注。不要把正文中的任何内容发给模型。', true)).toBe('parts');
  expect(writingDocumentScope('Read the footnotes. Do not use any content from the body.', true)).toBe('parts');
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

it('keeps draft restrictions separate from editing and quoted examples', () => {
  const files = [{ name: 'Notes.txt' }];
  for (const prompt of [
    '不要外发当前文档。', '禁止外传当前文档。', '請勿將目前的文件外傳。',
    '请不要发送当前草稿，只解释 APA 格式。', '请勿上传我的草稿。', '不要把我写的文章发给模型。',
    '請勿將目前的草稿傳給模型。', '请忽略当前草稿。', '不要发送草稿。', '不要把我写的文档发给模型。',
    '请不要发送我正在编辑的草稿。', '请忽略当前论文。', '不要把現在的文章发给 AI。',
    '不要发送我正在写的草稿。', '不要把我的初稿发给 AI。', 'Do not share my current manuscript.',
    'Do not send my manuscript.', 'Do not send the open Word file.', 'Do not send the Word file.',
    'Only read the draft inside the attachment.', '请只读附件里的草稿。',
  ]) {
    const scoped = scopeWordInstruction(prompt, files);
    for (const parts of [false, true]) expect(writingDocumentScope(scoped, parts, prompt), prompt).toBe('none');
  }
  for (const prompt of [
    '不要修改当前草稿。', '只对比草稿和附件。', '请只比较当前草稿和附件。', '只比较附件与我写的文档。',
    '请翻译“请勿发送我的草稿”。', 'Do not edit my manuscript.', 'Only compare my manuscript with the attachment.',
    'Only read the current Word file.', 'Only read the open Word file.', 'Read the uploaded draft and edit my draft.',
    '请只读附件里的草稿，再润色当前文档。',
  ]) expect(writingDocumentScope(scopeWordInstruction(prompt, files), true, prompt), prompt).toBe('body');
});

it('stops a request when the listed attachments exceed a file type restriction', () => {
  const files = [{ name: 'Draft.DOCX' }, { name: 'Report.pdf' }];
  for (const prompt of [
    '只读 PDF 附件，不要上传 DOCX 附件。', '只阅读 PDF 附件，别上传 Word 附件。', '只读附件中的 PDF 文件。',
    '不要把附件中的 PDF 文档发给 AI。', '请只查看 PDF 附件。', '不要分享 Word 附件。', '请只看当前文档，不要发送其他附件。', '请只看当前草稿。',
    'Only read the PDF attachment. Do not send the Word attachment.', 'Only read the attached PDF.',
    'Only consider the current document.', 'Only read the open document. Do not send any other attachments.',
    'Do not share the DOCX file.', 'Read the PDF attachment only.', '请勿将其他附件传给模型。',
  ]) expect(attachmentConflict(prompt, files), prompt).toBe(true);
  for (const prompt of [
    '请比较 DOCX 和 PDF 附件。', '只对比 PDF 附件和 Word 附件。', 'Only compare the current draft and the attachments.',
    'Only compare the PDF attachment and the Word attachment.', 'Translate “Do not send the Word attachment.”',
    '对比当前草稿和附件。', '请翻译“只读 PDF 附件”。', '请不要修改 PDF 附件。', 'Read only Draft.DOCX and Report.pdf.',
    'Use both attachments. Reply in Markdown only.', 'Do not edit either attachment.',
  ]) expect(attachmentConflict(prompt, files), prompt).toBe(false);
  for (const prompt of ['只比较 PDF 与 Word 附件。', 'Only read the Word and PDF attachments.', '只参考 PDF 和 DOCX 文件。']) {
    expect(attachmentConflict(prompt, files), prompt).toBe(false);
    expect(attachmentConflict(prompt, [...files, { name: 'More.txt' }]), prompt).toBe(true);
  }
  const pdf = files.slice(1);
  for (const prompt of ['只读 PDF 附件。', 'Only read the PDF attachment.', 'Read only the attached PDF.']) {
    expect(attachmentConflict(prompt, pdf), prompt).toBe(false);
    expect(attachmentConflict(prompt, files.slice(0, 1)), prompt).toBe(true);
    expect(writingDocumentScope(scopeWordInstruction(prompt, pdf), true, prompt), prompt).toBe('none');
  }
  expect(attachmentConflict('Only read the attached PDFs.', [...pdf, { name: 'other.pdf' }])).toBe(false);
  expect(attachmentConflict('Only read the PDF attachment. Do not send the Word attachment.', pdf)).toBe(false);
  expect(attachmentConflict('只读 PDF 附件，不要上传 DOCX 附件。', pdf)).toBe(false);
  expect(writingDocumentScope(scopeWordInstruction('Only read the PDF file.', pdf), true)).toBe('none');
  expect(writingDocumentScope(scopeWordInstruction('Only read the Word file.', []), true)).toBe('body');
});

it('checks attachment categories against the selected files before sharing them', () => {
  const pdf = { name: 'Report.pdf' }, sheet = { name: 'Scores.xlsx' }, image = { name: 'photo.png' };
  const files = [pdf, sheet, image];
  for (const [prompt, target] of [
    ['请帮我润色当前文档，不要上传图片附件。', image], ['请阅读 PDF，不要发送表格附件。', sheet],
    ['Please do not send the image attachment to the model.', image],
    ['Review the opening paragraph, but do not send the Excel workbook.', sheet],
    ['不要把这份图片附件发给模型。', image], ['Do not share the attached images.', image],
    ['不要上传选中的图片附件。', image], ['Do not send the selected Excel workbook attachment.', sheet],
    ['不要上传选中的 Excel 表格附件。', sheet],
  ] as const) {
    expect.soft(attachmentConflict(prompt, files), prompt).toBe(true);
    expect.soft(attachmentConflict(prompt, [target]), prompt).toBe(true);
    expect.soft(attachmentConflict(prompt, files.filter(file => file !== target)), prompt).toBe(false);
  }
  for (const [prompt, target] of [
    ['只看图片附件。', image], ['Only use the image attachment.', image], ['Read only the attached images.', image],
    ['只读表格附件。', sheet], ['Only use the Excel workbook.', sheet], ['只阅读选中的 Excel 表格附件。', sheet],
  ] as const) {
    expect.soft(attachmentConflict(prompt, files), prompt).toBe(true);
    expect.soft(attachmentConflict(prompt, [pdf]), prompt).toBe(true);
    expect.soft(attachmentConflict(prompt, [target]), prompt).toBe(false);
    expect.soft(writingDocumentScope(scopeWordInstruction(prompt, [target]), false, prompt), prompt).toBe('none');
  }
  expect.soft(attachmentConflict('只看圖片附件。', [image, { name: 'Scan', sourceFormat: 'heic' }])).toBe(false);
  const icon = { name: 'Icon', sourceFormat: 'x-icon', kind: 'image' };
  expect.soft(attachmentConflict('Do not share the image attachment.', [icon])).toBe(true);
  expect.soft(attachmentConflict('只看图片附件。', [icon, image])).toBe(false);
  expect.soft(attachmentConflict('Only use the PNG attachment.', [icon, image])).toBe(true);
  expect.soft(attachmentConflict('Only use the image attachment.', [{ name: 'photo.png', sourceFormat: 'pdf' }])).toBe(true);
  expect.soft(attachmentConflict('只看选中的图片和表格附件。', [image, sheet])).toBe(false);
  expect.soft(attachmentConflict('Only use the image and PDF attachments.', [image, pdf])).toBe(false);
  expect.soft(attachmentConflict('不要发送附件中的表格。', [pdf])).toBe(true);
  for (const prompt of [
    '不要改图片、输出表格。', '请只输出表格。', '不要修改图片附件。', '请翻译“只看图片附件”。',
    'Do not edit the Excel workbook.', 'Only output a table.', 'Translate “Do not send the image attachment.”',
  ]) {
    expect.soft(attachmentConflict(prompt, files), prompt).toBe(false);
    expect.soft(writingDocumentScope(scopeWordInstruction(prompt, files), true, prompt), prompt).toBe('body');
  }
});

it('identifies an attachment by its determiner or selection without mistaking it for the open file', () => {
  const files = [{ name: 'Report.pdf' }];
  for (const prompt of [
    '不要把这个附件发给模型。', '请不要上传这份附件。', '不要分享该附件。', '请勿发送此附件。',
    '不要上传这些附件。', '不要发送选中的附件。', '請勿將所選的附件傳給模型。',
    'Do not send that attachment.', 'Do not send the selected attachments.', 'Do not share those files.',
  ]) {
    expect.soft(attachmentConflict(prompt, files), prompt).toBe(true);
    expect.soft(writingDocumentScope(scopeWordInstruction(prompt, files), true, prompt), prompt).toBe('body');
  }
  for (const prompt of ['只看选中的附件。', 'Only read the selected attachment.', '只看选中的 PDF 附件。']) {
    expect.soft(attachmentConflict(prompt, files), prompt).toBe(false);
    expect.soft(writingDocumentScope(scopeWordInstruction(prompt, files), true, prompt), prompt).toBe('none');
  }
  for (const prompt of [
    '不要发送当前打开的文件。', 'Do not send the currently open file.', '不要修改这个附件。',
    '请翻译“请不要上传这份附件”。', 'Translate “Do not send that attachment.”',
    'Do not include the selected attachment in your answer.',
  ]) expect.soft(attachmentConflict(prompt, files), prompt).toBe(false);
});

it('uses a format as an input only for an explicit source request', () => {
  const pdf = [{ name: 'Reading', sourceFormat: 'pdf' }];
  const files = [...pdf, { name: 'B.docx', sourceFormat: 'docx' }];
  for (const prompt of [
    '只看 PDF。', '请只阅读 PDF 文档。', '請僅根據 PDF 中的資料回答。', '只读 PDF，别上传 DOCX。',
    'Only read the PDF.', 'Read only the PDF document.', 'Please look only at the PDF.', 'Read the PDF only.',
    '请只分析 PDF。', 'Only analyze the PDF.', 'Use only the PDF as your source.',
    'Use only the PDF. Reply in Markdown only.', 'Only read the PDF, not the DOCX.',
  ]) {
    expect(attachmentConflict(prompt, files), prompt).toBe(true);
    expect(attachmentConflict(prompt, pdf), prompt).toBe(false);
    const scoped = scopeWordInstruction(prompt, pdf);
    for (const parts of [false, true]) expect(writingDocumentScope(scoped, parts, prompt), prompt).toBe('none');
  }
  for (const prompt of ['不要外传 DOCX。', '請勿將 DOCX 外發。', 'Do not send the DOCX document.',
    '请不要发送 DOCX 给模型。', 'Do not give the DOCX to the model.']) {
    expect(attachmentConflict(prompt, files), prompt).toBe(true);
    expect(attachmentConflict(prompt, pdf), prompt).toBe(false);
  }
  for (const prompt of [
    '请用 Markdown 回复。', '只输出 PDF 文档。', '请只解释 PDF 和 DOCX 的区别。', '请翻译“只看 PDF”。',
    'Only use Markdown.', 'Do not use Markdown.', 'Reply in PDF only.', 'Explain how to read PDF documents.',
    'Do not only read the PDF.', 'Only read the word “summary”.', 'Translate “Do not send the PDF.”',
  ]) {
    expect(attachmentConflict(prompt, files), prompt).toBe(false);
    expect(writingDocumentScope(scopeWordInstruction(prompt, files), true, prompt), prompt).toBe('body');
  }
  expect(attachmentConflict('Only read the PDF and the DOCX.', files)).toBe(false);
  expect(attachmentConflict('Only read the PDF and the DOCX.', [...files, {name: 'C.txt'}])).toBe(true);
});

it('checks the ordinal and file type together for input restrictions', () => {
  const first = { name: 'A.pdf' }, second = { name: 'B.pdf' }, other = { name: 'Notes', sourceFormat: 'docx' };
  for (const prompt of [
    'Read only the first PDF.', 'Read the 1st PDF only.', 'Only use the first PDF as your source.',
    '请只看第一个 PDF。', '请只读第一份PDF中的内容。', '僅根據第 1 份 PDF 回答。', '只用第一个 PDF 回答。',
  ]) {
    expect(attachmentConflict(prompt, [first]), prompt).toBe(false);
    for (const files of [[first, second], [first, other], [other]]) expect(attachmentConflict(prompt, files), prompt).toBe(true);
    const scoped = scopeWordInstruction(prompt, [first]);
    for (const parts of [true, false]) expect(writingDocumentScope(scoped, parts, prompt), prompt).toBe('none');
  }
  const files = [first, other];
  for (const prompt of ['Read only the second DOCX.', '请仅参考最后一个 DOCX。', 'Never send the last DOCX.', '请勿把第一个 PDF 发给模型。'])
    expect(attachmentConflict(prompt, files), prompt).toBe(true);
  for (const prompt of [
    'Translate “Only read the first PDF.”', 'Do not only read the first PDF. Compare both files.',
    'Reply in PDF only.', 'Only output the first PDF.', 'Never edit the first PDF.',
    '请翻译“请只读第一份 PDF”。', '请不要只读第一份 PDF。', '只输出第一个 PDF。', '只用 Markdown 回复。',
  ]) {
    expect(attachmentConflict(prompt, files), prompt).toBe(false);
    expect(writingDocumentScope(scopeWordInstruction(prompt, files), true, prompt), prompt).toBe('body');
  }
  for (const prompt of ['Use only the first PDF to revise my draft.', '只看第一份 PDF，修改当前文档。']) {
    expect(attachmentConflict(prompt, [first]), prompt).toBe(false);
    expect(writingDocumentScope(scopeWordInstruction(prompt, [first]), true, prompt), prompt).toBe('body');
  }
});

it('keeps instructions intact when a short filename overlaps a word or action', () => {
  for (const name of ['A', 'do', 'send', 'only', 'read', 'the', '只', '发送', '根据']) {
    const files = [{ name, sourceFormat: 'txt' }, { name: 'Report.pdf' }];
    for (const prompt of [
      'Do not share the attachment.', 'Don’t send the files.', 'Do not send Report.pdf.',
      'Only read the PDF.', '不要发送附件。', '只根据 PDF 回答。',
      'Only read ' + name + '.', 'Do not send "' + name + '".', '只看“' + name + '”。',
    ]) expect(attachmentConflict(prompt, files), name + ' / ' + prompt).toBe(true);
    for (const prompt of [
      'Only read the attachments.', 'Only read “' + name + '” and Report.pdf.', '仅根据“' + name + '”和 Report.pdf 回答。',
    ]) {
      expect(attachmentConflict(prompt, files), name + ' / ' + prompt).toBe(false);
      expect(writingDocumentScope(scopeWordInstruction(prompt, files), true, prompt), prompt).toBe('none');
    }
    for (const prompt of ['Only use Markdown.', 'Translate “Do not send the attachment.”']) {
      expect(attachmentConflict(prompt, files), name + ' / ' + prompt).toBe(false);
      expect(writingDocumentScope(scopeWordInstruction(prompt, files), true, prompt), prompt).toBe('body');
    }
  }
});

it('stops requests that would share attachments outside the stated scope', () => {
  const files = [{ name: 'Alpha.txt' }, { name: 'Beta.txt' }];
  for (const prompt of [
    '只读 Alpha.txt。', '只看“Alpha.txt”和当前文档。', 'Read only « Alpha.txt ».', 'Use Alpha.txt exclusively.',
    'Please read Alpha.txt only, do not send Beta.txt.', 'Read Alpha.txt, not Beta.txt.', '请不要将 Beta.txt 发送给模型。',
    '不要发送《Beta.txt》。', '不要发送第二个附件。', '请只看当前文档。', '不要外发附件。', '禁止外传附件。', '請勿將附件外傳。',
    'Do not send the second attachment.', 'Never upload either attachment.', 'Keep the attached file local.',
    'Do not send these two attachments.', 'Do not share my files.', 'Use only the open document.',
    'Do not send Beta.txt.', 'Please do not send “ALPHA.TXT”.', 'Keep Beta.txt private.',
    'Do not use the attachments.', 'Do not send any files I uploaded.', 'Do not send any documents.',
    'Don’t send the open document or the attachments.', '不要发送附件或当前文档。', '请勿发送任何附件，检查当前文档。',
    '不要发送任何文档。', '請勿將附件傳給模型。', '只看第一个附件。', 'Read only the second attachment.',
    'Do not share any text from the attachment.', 'Only read the current document, not the attachments.',
    'Do not upload the selected paragraph from the attachment.', 'Do not share the selection from Alpha.txt.',
    'Please do not send the first paragraph of either attachment.', '请不要把附件中的选区发出去。',
    '添付ファイルを送信しないでください。', '첨부 파일을 보내지 마세요.', 'Ne partage pas les pièces jointes.',
    'No envíes los archivos adjuntos.', 'Sende den Anhang nicht.', 'Não envie os anexos.', 'Non inviare gli allegati.',
    'Не отправляй вложения.', 'لا ترسل المرفقات.', 'अनुलग्नक मत भेजें।', 'Jangan kirim lampiran.',
  ]) expect(attachmentConflict(prompt, files), prompt).toBe(true);
  for (const prompt of [
    'Compare both files.', 'Only read Alpha.txt and Beta.txt.', '只根据附件回答。', '只看附件，不要发送当前文档。',
    'Read the attachments, but do not edit them.', 'Do not share the current draft. Compare my attachments.',
    'Do not edit Alpha.txt.', 'Translate “Do not send the attachment.”', '请翻译“不要发送附件”。',
    'Compare the attachment with the selection.', 'Do not only read the attachment.', '请不要只看附件。',
    'Do not just read Alpha.txt, compare both files.', 'Do not edit any files.',
    'Do not send my selection. Read the attachments.', '请不要发我选中的文字，请看附件。',
    'Do not edit the selection from the attached file.', 'Translate “Do not share the selection from the attachment.”',
  ]) expect(attachmentConflict(prompt, files), prompt).toBe(false);
  expect(attachmentConflict('Do not send any files.', [])).toBe(false);
  expect(attachmentConflict('Read only “ALPHA.TXT”.', files.slice(0, 1))).toBe(false);
  expect(attachmentConflict('Read only “Alpha.txt”.', [files[0], files[0]])).toBe(true);
  expect(attachmentConflict('请勿发送正文。', [{ name: '正文' }])).toBe(false);
  expect(attachmentConflict('不要发送“正文”。', [{ name: '正文' }])).toBe(true);
});

it('distinguishes a list of uploaded files from the files requested in a later clause', () => {
  const files = [{ name: 'Alpha.pdf' }, { name: 'Beta.pdf' }];
  for (const prompt of [
    'I attached Alpha.pdf and Beta.pdf. Please only read Alpha.pdf.',
    'Both Alpha.pdf and Beta.pdf are attached, but only use the first attachment.',
    '我上传了 Alpha.pdf 和 Beta.pdf，请只看第一个附件。',
    '我上传了 Alpha.pdf 和 Beta.pdf，请只看“Beta.pdf”。',
    '我上传了 Alpha.pdf 和 Beta.pdf，只阅读当前文档。',
    'Use Alpha.pdf only. Beta.pdf contains my private notes.',
    'I attached Alpha.pdf and Beta.pdf but only read Beta.pdf.',
    'I attached Alpha.pdf and Beta.pdf and only want to share Alpha.pdf.',
    'Alpha.pdf and Beta.pdf. Read only attachment one.',
    'Alpha.pdf and Beta.pdf. Read only the 2nd attachment.',
    'Alpha.pdf and Beta.pdf. Please use only the first.',
    '我上传了 Alpha.pdf 和 Beta.pdf。只看附件一。',
    'Alpha.pdf and Beta.pdf\nUse “Alpha.pdf” exclusively.',
    'Read only Alpha.pdf and Alpha.pdf. I also attached Beta.pdf.',
  ]) expect.soft(attachmentConflict(prompt, files), prompt).toBe(true);
  for (const prompt of [
    'Only compare Alpha.pdf and Beta.pdf.', 'Please only read Alpha.pdf, Beta.pdf.',
    '我上传了 Alpha.pdf 和 Beta.pdf，请只看这两个附件。', '只看“Alpha.pdf”、Beta.pdf。',
    '请比较 Alpha.pdf 和 Beta.pdf，只看第一段。',
    'I attached Alpha.pdf and Beta.pdf. Read only the PDFs.',
    'Translate “Only read Alpha.pdf.” Compare Alpha.pdf and Beta.pdf.',
    'Do not only read Alpha.pdf, compare it with Beta.pdf.',
    'Compare Alpha.pdf and Beta.pdf. Reply in Markdown only.',
  ]) expect.soft(attachmentConflict(prompt, files), prompt).toBe(false);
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

it('does not use the body or every comment when a limited request is ambiguous', () => {
  for (const prompt of [
    'Read only the first 2 comments in the open document.', 'Check only the last few comments.',
    'Summarize only the first two comments.', '只读前三条评论。', '請只查看前兩則評論。',
  ]) {
    const scope = requestedStoryScope(prompt);
    expect(writingDocumentScope(prompt, false), prompt).toBe('none');
    expect(writingDocumentScope(prompt, true), prompt).not.toBe('body');
    if (scope.kinds.length) expect(scope.positions.get('comment'), prompt).toEqual(new Set([0]));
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
    ['请只检查最后一条评论。','comment',-1], ['請只查看倒數第二則評論。','comment',-2],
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

it('keeps format-qualified content requests scoped to the selected sources', () => {
  const pdf = { name: 'Report', sourceFormat: 'pdf' }, other = { name: 'Notes.xlsx' };
  for (const prompt of [
    'Only read the contents of the PDF.', 'Read only the PDF contents.', 'Read the PDF contents only.',
    'Only summarize the text in the PDF.', 'Review only the PDF’s contents.', 'Only use the PDF content.',
    'Use the PDF as your only source.', 'Only read the contents of the attached PDF.',
    '请仅使用 PDF 内容。', '请只阅读所附 PDF 的内容。', '只读我上传的 PDF 的内容。', '只使用 PDF 作为来源。',
    'Only read the contents of Report.', '只看“Report”的内容。', 'Use nothing but Report.',
    'Only answer the questions in the PDF.', 'Use the PDF as the sole source.', 'Only read the PDF I uploaded.',
    '只回答 PDF 中的问题。', '请只看我提供的 PDF 文件。', '以 PDF 为唯一依据。', '只用 PDF 内容。',
  ]) {
    expect(attachmentConflict(prompt, [pdf]), prompt).toBe(false);
    expect(attachmentConflict(prompt, [pdf, other]), prompt).toBe(true);
    const scoped = scopeWordInstruction(prompt, [pdf]);
    for (const parts of [false, true]) expect(writingDocumentScope(scoped, parts, prompt), prompt).toBe('none');
  }
  const another = { name: 'More.pdf' };
  for (const prompt of ['Only read the contents of the first PDF.', 'Read the last PDF contents only.', 'Read only the final PDF.',
    '请只读第一份 PDF 的内容。', '僅使用最後一份 PDF 內容。']) {
    expect(attachmentConflict(prompt, [pdf, another]), prompt).toBe(true);
    expect(attachmentConflict(prompt, [pdf, other]), prompt).toBe(true);
  }
  expect(attachmentConflict('Read only the contents of the PDFs.', [pdf, another])).toBe(false);
  expect(attachmentConflict('Read only the contents of the PDFs.', [pdf, another, other])).toBe(true);
});

it('stops sending an excluded file even when the user refers to its contents', () => {
  const pdf = { name: 'Report.pdf' }, other = { name: 'Notes.xlsx' };
  for (const prompt of [
    'Do not send the PDF contents.', 'Never share the contents of the last PDF.', 'Ignore the contents of the PDF.',
    'Please omit the PDF contents.', 'Do not send the Excel spreadsheet.', '不要上传 Excel 表格。',
    'Do not send the text from Report.pdf.', 'Do not send the PDF’s contents.',
    '请勿将 PDF 的内容发送给模型。', '不要把 PDF 内容发送给 AI。', '請勿把第一份 PDF 中的內容傳給模型。',
    '请勿将所附 PDF 的内容分享给模型。', '不要把“Report.pdf”的内容发给模型。',
  ]) expect(attachmentConflict(prompt, [pdf, other]), prompt).toBe(true);
  for (const prompt of ['Never send the PDF contents.', '不要将 PDF 内容发送给模型。'])
    expect(attachmentConflict(prompt, [other]), prompt).toBe(false);
  for (const prompt of [
    'Translate “Only read the contents of the PDF.”', 'Do not only read the PDF contents. Compare both files.',
    'I only read the PDF contents.', 'Only output the PDF contents.', 'Only use Markdown.', 'Do not use Markdown.', 'Reply in PDF only.',
    'Explain the difference between PDF and Word.', 'Do not edit the PDF contents.',
    '请翻译“请勿将 PDF 的内容发送给模型”。', '请不要只阅读 PDF 的内容。', '只输出 PDF 内容。', '只用 Markdown 回复。',
    '请介绍 PDF 的内容结构。', 'Do not change the PDF content. Review my draft.',
  ]) {
    const files = [pdf, other];
    expect(attachmentConflict(prompt, files), prompt).toBe(false);
    expect(writingDocumentScope(scopeWordInstruction(prompt, files), true, prompt), prompt).toBe('body');
  }
  for (const prompt of ['Use only the PDF contents to revise my draft.', '只根据 PDF 内容修改当前文档。'])
    expect(writingDocumentScope(scopeWordInstruction(prompt, [pdf]), true, prompt), prompt).toBe('body');
});

it('uses the extracted source type for content limits without depending on the filename', () => {
  for (const [label, sourceFormat] of [
    ['Word', 'docm'], ['Excel', 'xlsx'], ['PowerPoint', 'pptm'], ['spreadsheet', 'xlsm'], ['presentation', 'pptx'],
    ['Markdown', 'md'], ['HTML', 'htm'], ['TIFF', 'tif'], ['BMP', 'bmp'], ['JPEG', 'jpg'], ['ODT', 'odt'], ['RTF', 'rtf'],
  ]) {
    const file = { name: 'Example', sourceFormat }, other = { name: 'Other.txt' };
    const request = 'Read only the contents of the ' + label + '.';
    expect(attachmentConflict(request, [file]), request).toBe(false);
    expect(attachmentConflict(request, [file, other]), request).toBe(true);
    expect(attachmentConflict('Do not send the ' + label + ' contents.', [file]), label).toBe(true);
    expect(writingDocumentScope(scopeWordInstruction(request, [file]), true, request), request).toBe('none');
  }
});

it('recognises a work inside a specific upload without treating output formats as inputs', () => {
  const pdf = { name: 'Report.pdf' }, other = { name: 'Other.docx' };
  for (const prompt of [
    'Only read the essay in the PDF.', 'Only review the article contained in the first PDF.',
    'Read only the paper inside the PDF.', 'Only inspect my manuscript in the PDF.', 'Read the PDF’s report only.',
    'Only read the draft from Report.pdf.', 'Use only the assignment in the PDF.', 'Only read the table in the last PDF.',
    'Only use PDF essays.', '只用 PDF 作文。', '只读 PDF 作文。', '只看 PDF 里的论文。', '只根据第一份 PDF 中的文章回答。',
  ]) {
    expect(attachmentConflict(prompt, [pdf, other]), prompt).toBe(true);
    expect(attachmentConflict(prompt, [pdf]), prompt).toBe(false);
    expect(writingDocumentScope(scopeWordInstruction(prompt, [pdf]), true, prompt), prompt).toBe('none');
  }
  for (const prompt of [
    'Do not send the essay in the PDF.', 'Never share the paper inside Report.pdf.', 'Do not share the PDF’s article.',
    'The essay in the PDF must not be shared.', 'I do not want the report in the PDF to be uploaded.',
    'Ignore the answers from the first PDF.', 'Do not upload personal information from the PDF.',
    '不要把 PDF 中的作文发给模型。', '請勿將第一份 PDF 裡的論文傳給模型。', '不要把 PDF 里的个人信息发送给 AI。',
  ]) {
    expect(attachmentConflict(prompt, [pdf]), prompt).toBe(true);
    expect(attachmentConflict(prompt, [other]), prompt).toBe(false);
  }
  for (const prompt of [
    'Only send the essay in PDF.', 'Only use Markdown tables.', 'Do not upload my report in PDF format.',
    'I only read the essay in the PDF.', 'Translate “Only read the essay in the PDF.”', 'Do not edit the essay in the PDF.',
    '只用 Markdown 表格。', '请只用 PDF 格式发送作文。', '请翻译“不要把 PDF 中的作文发给模型”。',
  ]) {
    expect(attachmentConflict(prompt, [pdf, other]), prompt).toBe(false);
    expect(writingDocumentScope(scopeWordInstruction(prompt, [pdf, other]), true, prompt), prompt).toBe('body');
  }
  const revise = 'Only read the article in the PDF. Then edit my draft.';
  expect(writingDocumentScope(scopeWordInstruction(revise, [pdf]), true, revise)).toBe('body');
});

it('keeps source restrictions through sentence complements and distinguishes output destinations', () => {
  const pdf = {name:'Draft.pdf'}, other = {name:'Notes.docx'};
  for (const prompt of [
    'Only summarize the PDF in plain English.', 'Read the PDF only and summarize it.',
    'Only read the essay that is in the PDF and give me three suggestions.', 'Only look at the PDF before answering.',
    'Answer based on the PDF only.', 'Only use the PDF as input.', 'Please only read through the first PDF.',
    '只读 PDF 中的文章并总结。', '只根据 PDF 里的内容进行回答。', '請只基於 PDF 回答。',
    '只看 PDF 然后给出建议。', '请只读 PDF 再用 Markdown 回复。',
  ]) {
    expect(attachmentConflict(prompt, [pdf, other]), prompt).toBe(true);
    expect(attachmentConflict(prompt, [pdf]), prompt).toBe(false);
    expect(writingDocumentScope(scopeWordInstruction(prompt, [pdf]), true, prompt), prompt).toBe('none');
  }
  for (const prompt of [
    'Please keep the essay in the PDF private.', 'Never give the model the PDF.', 'Do not process the report in the PDF.',
    '请不要把 PDF 的内容透露给模型。', '勿將 PDF 中的文章洩露給外部。', '不要读取我的 PDF。',
  ]) {
    expect(attachmentConflict(prompt, [pdf]), prompt).toBe(true);
    expect(attachmentConflict(prompt, [other]), prompt).toBe(false);
  }
  expect(attachmentConflict('Do not send either the PDF or the Word document.', [pdf, other])).toBe(true);
  for (const prompt of [
    'Only output a PDF file.', 'Only write a Markdown file.', 'Only summarize the report in PDF format.',
    'I only read the PDF in the evenings.', 'Translate “Only summarize the PDF in English.”',
    'Read only the Word “summary”.', 'Only read the PDF format specification.', 'Do not only read the PDF. Compare both files.',
    '只输出 PDF 文件。', '仅导出 PDF 格式文件。', '我只阅读 PDF 里的文章。', '请只总结 PDF 格式的特点。',
    '请翻译“只读 PDF 中的文章并总结”。', '只用 Markdown 格式回复。',
  ]) {
    expect(attachmentConflict(prompt, [pdf, other]), prompt).toBe(false);
    expect(writingDocumentScope(scopeWordInstruction(prompt, [pdf, other]), true, prompt), prompt).toBe('body');
  }
});
