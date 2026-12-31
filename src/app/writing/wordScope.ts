import { arabicEndnotes, currentEastAsianDocument, uploadedDocument, expandPartNumbers, limitedPartReading, listsWordBody, localComments, maskQuotedText, namesOnly, omitWordBody, partIndex, partName, partOrdinals, partReading, storyNames, withoutPartConditions, withoutPartLimit, withoutPartRemainder, wordBodyName, wordPartLocal, wordPartRestricted } from '../../shared/wordAssistant';

export const stories = ['header','footer','footnote','endnote','comment'] as const;
export type Story = typeof stories[number];
const ordinalWords = ['first','second','third','fourth','fifth','sixth','seventh','eighth','ninth','tenth','eleventh','twelfth',
  'thirteenth','fourteenth','fifteenth','sixteenth','seventeenth','eighteenth','nineteenth'];
const tensWords = ['twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety'];

// "Comment on this essay" asks for feedback. Require a document reference,
// a reading/editing instruction or a list of parts for ambiguous words.
const commentReferences = [
  /(?:^|[,、和及与與]|\b(?:and|or)\b)\s*(?:comments|[评評][论論])\s*(?=$|[,、和及与與]|\b(?:and|or)\b)/iu,
  /\b(?:read|check|review|inspect|include|show|list|summari[sz]e|translate|edit|revise|resolve|reply to)(?:\s+(?:all|any|a))?\s+comments?\b/iu,
  new RegExp('\\b(?:'+ordinalWords.join('|')+')\\s+comments?\\b','iu'),
  /(?:[#№]\d+|\b(?:the|this|that|these|those|my|each|last|final|\d+(?:st|nd|rd|th)|penultimate|word|reviewer|existing|saved|(?:un)?resolved))\s+comments?\b|\bcomments?\s*(?:[#№]?\d|(?:text|thread|by|from|number|are (?:un)?resolved)\b)/iu,
  /(?:[读讀]取?|[檢检]查|查[看阅閱]|翻[译譯]|整理|修改|回复|回覆)(?:一下)?\s*[评評][论論]|[评評][论論](?:[内內]容|[区區])/u,
  /(?:我的|(?:已有|[现現]有|所有|全部|[中里裡]|文[档檔]|Word)的?|第[一二三四五六七八九十\d]+[条條])\s*[评評][论論]/iu,
  /(?:^|\s)(?:le|les|mes|ces|au|aux|el|los|mis|estos|die|den|meine|diese|os|meus|esses|il|i|miei|questi|мои|эти|существующие)\s+comments\b/iu,
  /(?:^|\s)(?:lis|lire|vérifi\p{L}*|lee|leer|revisa|lies|prüf\p{L}*|(?:leia|edite)(?:\s+o)?|leggi|baca|ubah|periksa|tampilkan|ringkas|прочита\p{L}*|проверь\p{L}*|покажи|измени|اقرأ|عدّل|راجع|اعرض|لخص)\s+(?:(?:alle|tous|все|semua|كل|جميع)\s+)?comments\b/iu,
  /comments\s*(?:を?(?:読|確認|表示|要約|編集)|の内容|를?\s*(?:읽|확인|표시|요약|수정)|(?:को\s+)?(?:पढ़|देख|जाँच|दिखा|संपादित)|(?:prüfen|lesen|anzeigen|bearbeiten))/iu,
  /(?:文書の|既存の|문서의\s*|दस्तावेज़ की\s+)comments|comments\s+(?:du document|del documento|do documento|im Dokument|в документе|في المستند|dalam dokumen)/iu,
];

// Longer names can contain the name of a different part.
function mentionedStories(text: string, requireReference = false) {
  const withoutEndnotes = text.replace(arabicEndnotes, '');
  const footnotes = withoutEndnotes.replace(/文末[脚腳][注註]|концев\p{L}* сноск/giu, '');
  const footers = text.replace(/notas? de rodapé|not[ae] a piè di pagina/giu, '');
  // Apply the same reference checks to requests for feedback in every language.
  const normalized = withoutEndnotes.replace(localComments, 'comments');
  const comments = requireReference ? commentReferences.some(rule => rule.test(normalized))
    : normalized !== withoutEndnotes || /\bcomments?\b|[评評][论論]/iu.test(normalized);
  return stories.filter(kind => kind === 'comment' && comments || kind === 'endnote' && withoutEndnotes !== text
    || storyNames[kind].test(kind === 'footnote' ? footnotes : kind === 'footer' ? footers : text));
}

// Apply body restrictions only to the outgoing scope. They cannot authorize another part.
const withholdBody = [
  /(?:正文|本文)[请請]?(?:[严嚴]格)?(?:保密|(?:不要|[别別勿]|不(?:需要|用)?|禁止)(?:[发發]送?|上?[传傳]|分享|提供))/u,
  /(?:不要|[别別勿]|不(?:需要|用)?|禁止)(?:(?:把|[将將])(?:正文|本文)(?:[发發]送?|上?[传傳]|分享|提供)|(?:上[传傳]|提供)(?:正文|本文))/u,
  /\b(?:keep|leave) (?:the |my )?(?:main body|body(?: text)?|main text) (?:private|confidential|local)\b/iu,
  /\b(?:do not|don['’]t|never) (?:send|share|upload|include|read)(?: any(?:thing)? (?:of|from))? (?:the |my )?(?:main body|body|main text)\b/iu,
];
const sending = /[发發]送?|[传傳]|分享|提供|透露|披露|[泄洩]露|保密|[隐隱]私|\b(?:send|sent|shar(?:e|ed|ing)|upload\w*|reveal\w*|disclos\w*|private|sensitive|confidential|off[ -]limits)\b|送ら|보내|partag|transmet|envoi|envoy|env[íi]|\b(?:sende?|schick|invia|kirim)|отправ|ترسل|भेज/iu;

// Keeping a part intact does not request its contents.
const preserve = /保留|保持|[维維]持|原[样樣]|照[旧舊]|\b(?:stay|remain) as (?:it is|they are)\b|그대로|كما ه(?:ما|[يو])|वैसे ही|seperti semula|\b(?:keep|preserve|intact\p{L}*|intatt\p{L}*|unverändert)\b/iu;
const explicitRequest = /[读讀]|查[看阅閱]|[檢检]查|列出|摘[录錄]|[总總][结結]|修改|替[换換]|[删刪]除|\b(?:read|check|review|inspect|show|list|summari[sz]e|edit|replace|remove|delete)\b/iu;
const transfer = /(?:[发發]送|共享|分享|外[发發]|上[传傳])[之以]?前|(?:再|后|後)(?:[发發]送|共享|分享|外[发發]|上[传傳])|\bbefore\s+(?:sending|sharing|uploading)\b/iu;
const removal = /[删刪][除掉]|移除|去掉|去除|遮[盖蓋]|[隐隱]去|[脱脫]敏|[过過][滤濾]|\b(?:redact|mask|remove|strip|filter)\w*\b/iu;

function excluded(clause: string) {
  if (wordPartRestricted(clause) || wordPartLocal(clause)) return true;
  // Removing a name from a header is an edit. Stripping it from the
  // information being sent is a restriction on the request itself.
  if (transfer.test(clause) && removal.test(clause)) return true;
  if (removal.test(clause) && /\bfrom (?:your |the )?(?:input|prompt|request|context)\b/iu.test(clause)) return true;
  return /\bkeep\b/iu.test(clause) && /\b(?:out|off|local|to yourself)\b/iu.test(clause);
}

const listMarker = /(?<=^|[\s:,;.。、\p{Script=Han}])(?<!第)(?:#?\(?[\p{Nd}一二三四五六七八九十]{1,3}[.)、]|(?:\(?[a-z][.)]|[-*•–—])(?=\s))/giu;
const inlineMarker = new RegExp(listMarker.source + '(?=\\s*\\S)', 'giu');
const listBreak = new RegExp('(' + listMarker.source + '|[\\n;؛])', 'iu');

const numberedName = new RegExp(partName.source + '|[评評][论論]', 'giu');
const numberedSuffix = new RegExp('(' + numberedName.source + ') *(?:(#|number|no\\.?) *)?(?:\\( *)?(\\p{Nd}+)', 'giu');
const itemStart = new RegExp(listMarker.source + ' *$', 'iu');
const trailingBodyExclusion = new RegExp('(?:,|\\band\\b)\\s*(?=(?:'+omitWordBody.source+')\\s*(?:[;!?.。！？।؛؟]|$))','giu');

function storyClauses(text: string) {
  return expandPartNumbers(text)
    .replace(trailingBodyExclusion,';')
    .replace(/\b(?:e\.\s*g|i\.\s*e)\./giu, ' ')
    .replace(/\betc\.(?=\s+(?:or|and)\b)/giu, ' ')
    .replace(/\bvs\./giu, 'vs')
    .replace(numberedSuffix, (match, name, marker, number, offset, source) => {
      // Preserve the next item in "1. Footnotes 2. Endnotes".
      if (!marker && itemStart.test(source.slice(Math.max(0,offset-32),offset)) &&
        /^[.)、]\s*\S/u.test(source.slice(offset+match.length))) return match;
      return name + '№' + number;
    })
    .replace(inlineMarker, (marker, offset, source) => {
      const previous = source.slice(Math.max(0,offset-32),offset);
      return /第\s*$/u.test(previous) || /\d\s*(?:,|and|through|to|[-–—])?\s*$/iu.test(previous) ? marker : ';';
    })
    .replace(/\b(?:all|everything|anything)\s+but\b/giu, 'except')
    .replace(/((?:[发發]送|共享|分享|外[发發]|上[传傳])[之以]?前),/gu, '$1')
    .split(/[;!?.。！？।؛؟]+|但(?:是)?|\bbut\b|,(?=\s*(?:请|請|只|处理|處理|[读讀]|查看|不要|[别別]|不改正文|忽略|排除|保持|保留|[维維]持|(?:please |only )?(?:read|include|check|review|keep|skip|ignore|disregard|refrain|do not|not|without)\b))/iu);
}

function bodyOnly(text: string) {
  return /[只仅僅](?:需要|需|要)?(?:[处處]理|[读讀]取?|[查改看]|[检檢审審]查|[润潤]色|校[对對]|[审審][阅閱]|修改|[发發]送)?(?:文[档檔]的?)?正文/u.test(text)
    || /\b(?:only (?:(?:read|review|check|edit|proofread|send|summari[sz]e) )?(?:the )?(?:(?:document|main) )?(?:body|main text)|(?:body|main text) only)\b/iu.test(text);
}

const newRequest = /\b(?:include|translate|use|access)\b|翻[译譯]|[处處]理|[参參]考/iu;

// A definition or comparison need not refer to the open document.
const concepts = [
  /\b(?:what(?:['’]s| is| are)? (?:an?|headers?|footers?|footnotes?|endnotes?|comments?|meant by|the (?:purpose|meaning|benefits?|uses?|following terms|comments? for))|what (?:do|does) .{0,80}(?:mean|do)|explain(?:ing)?|define|definition|introduction (?:to|about)|(?:difference|distinction) between|differ from|compare|vs)\b/iu,
  /什[么麼]叫|[是指]什[么麼]|什[么麼](?:意思|用|作用)|有(?:何|什[么麼])不同|[区區][别別]|差[异異]|解[释釋]|[讲講]解|定[义義]|含[义義]|概念|介[绍紹]|的作用|是[干幹]什[么麼]/u,
  /とは|って何|違い|意味|用語|何ですか|について教え|무엇|뭐예요|뭔가요|차이|뜻|용어|에 대해 설명/u,
  /qu['’]est-ce|que signifie|c['’]est quoi|différence entre|explique|qué (?:es|son|significa)|diferencia entre|expl[ií]ca|was (?:ist|sind|bedeutet)|unterschied zwischen|erkläre/iu,
  /o que (?:é|são|significa)|diferença entre|cos['’]è|cosa (?:sono|significa)|differenza (?:tra|fra)|spiega|что такое|разница между|объясни|apa (?:itu|arti|perbedaan)|jelaskan/iu,
  /ما (?:هي|هو|معنى|الفرق)|اشرح|क्या (?:है|हैं|अंतर)|का अर्थ|शब्दों को/u,
];
const howTo = [
  /快捷[键鍵]|快速[键鍵]|按什[么麼][键鍵]|ショートカット|단축키|shortcut|raccourci|atajo de teclado|Tastenkombination|atalho de teclado|scorciatoia|комбинация клавиш|اختصار لوحة المفاتيح|शॉर्टकट|pintasan/iu,
  /\b(?:how (?:(?:do|can|should|would) (?:I|we|you)|to)|why use|I use|is it possible to|instructions (?:for|to)|(?:where )?(?:can|do|should|could) (?:I|we)|(?:can|does|will) (?:Microsoft )?Word)\b/iu,
  /一[词詞]|[这這][个個][词詞]|\bthe (?:term|phrase)\b|\bthe word\b.{0,64}\b(?:occur|appear|in the body)|\b(?:occurrences?|instances?|frequency) of the word\b/iu,
  /(?:Word.{0,18}(?:可以|[能可]否|能)|(?:可以|[能可]否|能).{0,14}Word).{0,32}(?:[吗嗎]|[显顯]示|[删刪]除|[隐隱]藏)/iu,
  /(?:如何|怎[么麼样樣]|在哪[里裡])[^,;。!?！？\n]{0,20}(?:[显顯]示|[隐隱]藏|加|插入|新[增建]|使用|[删刪]除|[设設]置|修改|[编編][辑輯]|居中)|(?:表示|挿入|設定|編集|追加)(?:方法|するには)|(?:추가|편집|설정)하는 방법|어떻게 (?:표시|숨기|추가|편집|설정)/u,
  /comment (?:afficher|masquer|insérer|ajouter|modifier|changer|supprimer)|cómo (?:se )?(?:muestra|ocult|inserta|añad|edit|modific|cambi)|wie (?:ich |kann ich |füge|bearbeite|ändere)/iu,
  /como (?:mostrar|ocultar|inserir|adicionar|editar|alterar)|come (?:si )?(?:visualizz|nascond|inser|modific|aggiung)|как (?:показать|скрыть|вставить|изменить|удалить)/iu,
  /كيف (?:أعرض|أخفي|أضيف|أعدّل|أعدل|أغير)|कैसे (?:दिखा|छिपा|जोड़|बदल|संपादित)|bagaimana (?:cara|mengedit|menambahkan|mengubah)/iu,
];

// Only numbers and qualifiers attached to a part identify it.
const specificPart = [
  /\b(?:my|our|this|these|current|first|second|third|last|existing|in the|(?:text|content|contents|wording) of the) §|§\s*[#№]?\d+|§ (?:in|of|from) (?:this|the|my) (?:document|file|draft|paper)\b/iu,
  /(?:第[一二三四五六七八九十\d]+[条條个個則则]?|[本该該这這此](?:篇|份|个|個)?文[档檔件章]|我的|本文|本文件|文[档檔]的|[当當]前)(?:[里裡中]的?|的)?§|§的[内內]容/u,
  ...partOrdinals.map(([pattern]) => pattern),
  /この文書の§|이 문서의\s*§/iu,
];

function asksForAdvice(text: string) {
  return howTo.some(rule => rule.test(text)) || /\b(?:define the (?:word|term)|difference between an? |to (?:the |a )?glossary)|什[么麼]是/iu.test(text);
}

const partActions = [
  /\b(?:lis|lisez|lire|lee|leer|lies|lesen|leia|leggi|baca|modifie|edita|bearbeite|edite|modifica|ubah)\b|прочита|измени|اقرأ|عدّل|पढ़|संपादित|読ん|読み|編集|읽어|수정/iu,
  /^\s*(?:[请請]你?)?(?:[帮幫](?:忙|我))?(?:把|[将將])(?:倒[数數])?第\s*[一二三四五六七八九十百千零〇两兩\d]+\s*[条條个個则則]?\s*(?:[页頁][眉首脚腳尾]|[脚腳尾批][注註]|註腳)改一下\s*$/u,
  /^\s*(?:[请請]你?|再)?(?:[帮幫](?:忙|我)|[给給]我)?[只仅僅]?(?:看看|看一下|看|改(?:一下)?)(?=\s*(?:倒[数數])?(?:第|最[后後]|[这這那该該此页頁脚腳尾批章]|註腳|正文))/u,
  /^\s*(?:(?:could|can|would) you )?(?:please )?(?:(?:only|just) )?polish\b/iu,
  new RegExp('\\bwhat (?:does|do) (?:the |my |our )?(?:(?:'+ordinalWords.join('|')+'|last|final|penultimate|\\d+(?:st|nd|rd|th)) )?(?:headers?|footers?|(?:foot|end)notes?|comments?)(?:№\\d+)? say\\s*$','iu'),
  /校[对對]|核[对對]|比[对對]|[润潤]色|[审審][阅閱核]|[纠糾][错錯]|[编編][辑輯]|[显顯]示|提取|整理|[统統][计計]|[查寻尋]找|回[复覆]|有哪些|有多少|[写寫]了什[么麼]|[内內]容|找出|概括|改[为為成]|改[写寫]|加粗|[对對][齐齊]|居中|比[较較]|[说說]了什[么麼]|在哪[里裡](?:提|[写寫]|[说說])|[帮幫]我看|[请請]看/u,
  /\b(?:proofread|correct|fix|revise|rewrite|update|extract|copy|quote|scan|count|find|align|bold|display|reply to|resolve|highlight|format|change|compare|describe|what(?:['’]s| is| are) (?:in|inside|written)|how many|what (?:do(?:es)? )?(?:the )?(?:headers?|footers?|(?:foot|end)notes?|comments?) says?|(?:un)?resolved comments|which comments are (?:un)?resolved)\b/iu,
  /確認|表示|要約|翻訳|修正|확인|표시|요약|번역|검토|\b(?:vérifi|affich|résum|corrig|revis[ae]|comprueb|muestra|prüf|anzeig|confir|verifi|mostr|controll)/iu,
  /проверь|покажи|переведи|исправ|راجع|اعرض|لخص|ترجم|تحقق|देख|जाँच|दिखा|सुधार|अनुवाद|periksa|tampilkan|ringkas|terjemahkan/iu,
];

function directRequest(text: string) {
  return explicitRequest.test(text) || newRequest.test(text) || partActions.some(rule => rule.test(text));
}

const intentBreak = /\n|,(?=[^,]{1,12}(?:什[么麼]|[区區][别別]))|(?:,|和|[并並](?:且)?|然后|然後|\b(?:and|after|then)\b)(?=\s*(?:[请請再]?(?:解[释釋]|[讲講]解|介[绍紹]|[说說]明|告[诉訴]我|[阅閱]?[读讀]|[检檢]查|修改|改(?:[写寫]|(?=正文))|[润潤]色|校[对對]|核[对對]|查看|列出)|(?:please )?(?:explain(?:ing)?|what|how|tell me|define|read|review|check|edit|rewrite|revise|polish|correct|fix|translate|list|show)\b))/iu;

function requestParts(text: string) {
  // Keep a shared object in "read and explain the header".
  return text.replace(/([读讀]取?|\bread)\s*(?:[并並]解[释釋]|and explain)/giu, '$1').split(intentBreak);
}

// An exclusion covers the list, including unnumbered lines ending in full stops.
function denyListedStories(text: string, denied: Set<Story>) {
  const items = text.split(listBreak);
  let blocked = false;
  for (let i = 0; i < items.length; i += 2) {
    const clauses = storyClauses(items[i]).filter(clause => clause.trim());
    const numbered = i > 0 && !/^[\n;؛]$/u.test(items[i - 1]);
    for (const [index, clause] of clauses.entries()) {
      const restricted = excluded(clause);
      if (blocked && (index || !numbered) && !restricted && directRequest(clause)) blocked = false;
      if (!blocked && !restricted) continue;
      const parts = mentionedStories(clause);
      if (blocked) for (const kind of parts) denied.add(kind);
      if (restricted && (!parts.length || clause.includes(':') || index === clauses.length - 1 && /[;؛]/u.test(items[i + 1]))) blocked = true;
    }
  }
}

// Remove unrelated labels only when granting access. Keep exclusions and history conservative.
const qualifiedPart = new RegExp([
  /\b(?:http[ -]+(?:request|response)|e-?mail[ -]+(?:message|subject))(?:['’]s)?[ -]+(?:headers?(?: and footers?)?|footers?)\b/,
  /\b(?:(?<!\b(?:page|document|word) )headers? and footers?|headers?|footers?)[ -]+(?:(?:row|column|cell)s?|(?:of|in|for|to|on) (?:(?:the|a|this|these|my|each(?: of the)?|both|all) )?(?:(?:first|second|third|fourth|fifth|last|next|previous|\d+(?:st|nd|rd|th)|one|two|data) )?(?:table|column|row|spreadsheet)s?)\b/,
].map(rule => rule.source).join('|'), 'giu');
const nonPagePart = new RegExp([
  /\b(?:table|column|row|csv|http|e-?mail)(?:['’]s)?[ -]+(?:headers?(?: and footers?)?|footers?)\b/,
  /\b(?:headers?|footers?)[ -]+(?:(?:row|column|cell)s?|(?:of|in|for|to|on) (?:(?:the|a|this|my|each) )?(?:table|column|row)s?)\b/,
  /(?:表|テーブル|列|行)の?ヘッダー|(?:표|열|행)의?\s*머리글|머리글\s*행/,
  /en-têtes? (?:du |des? |de la |d['’])(?:tableau|colonne|ligne)|encabezados? de (?:la |una |las )?(?:tabla|columna|fila)|fila de encabezado/,
  /(?:tabellen|spalten)kopfzeile|kopfzeile der tabelle|cabeçalhos? (?:da|de|das) (?:tabela|coluna|linha)|intestazion[ei] (?:della|delle|di) (?:tabell|colonn|righ)/,
  /(?:तालिका|कॉलम) (?:का |के )?(?:शीर्षलेख|हेडर)|\b(?:header|footer) (?:tabel|kolom|baris)\b/,
].map(rule => rule.source).join('|'), 'giu');

// A request about an attachment does not authorize parts of the open file.
const attachment = [
  uploadedDocument,
  /附件|添付|アップロードした|첨부|업로드한|अनुलग्नक|संलग्न|अपलोड की गई|مرفق|الملف المرفوع/iu,
  // The file reference can precede the verb, as in "the file I uploaded".
  /\b(?:uploaded|(?:the|my|this|your) uploads?|(?:di)?unggah)\b|téléversé|(?:archivo|documento) (?:que subí|subido)|hochgeladen|arquivo enviado|file caricato|загруженн\p{L}* файл/iu,
  /\b(?:attach(?:ed|ments?)|adjunt[ao]s?|anex[oa]s?|allegat[ieoa]|lampiran|pièces? jointes?|fichier joint|document joint)\b/iu,
  /anhang|anhäng|angehängt|beigefügt|вложени|прикрепл[её]н/iu,
];

const openDocument = [
  currentEastAsianDocument,
  /\b(?:current|active|open) (?:word )?(?:document|file|draft|paper)\b|\b(?:document|documento|fichier|archivo|arquivo|file|dokumen) (?:actu[ae]l|actif|activ[oa]|atual|corrente|aperto|abierto|ouvert|(?:yang sedang )?terbuka|aktif)\b/iu,
  /(?:aktuelle|geöffnete|aktive)[nsrm]? (?:Dokument|Datei)|(?:текущ|открыт)\p{L}* документ|المستند (?:الحالي|المفتوح)|(?:वर्तमान|खुले) दस्तावेज़/iu,
];

// A filename may contain full stops, quotes or a part name. Replace it
// before splitting clauses, only in the instruction used to decide access.
const currentTitle = new RegExp('(?:'+openDocument.map(rule=>rule.source).join('|')+')\\s*(?:named |called )?[《(]?\\s*$', 'iu');
export function scopeWordInstruction(instruction:string, files:readonly {name:string}[]) {
  if (!files.length) return instruction;
  const names = files.map(file=>file.name.normalize('NFKC').trim()).filter(Boolean)
    .sort((a,b)=>b.length-a.length).map(name=>name.replace(/[.*+?^$(){}|[\]\\]/g,'\\$&'));
  if (!names.length) return instruction;
  const pattern = new RegExp("([\"“„‘'«「『`]\\s*)?(?:"+names.join('|')+")(\\s*[\"”“’'»」』`])?", 'giu');
  return instruction.normalize('NFKC').replace(pattern,(match,left,right,offset,text)=>{
    const label = currentTitle.test(text.slice(Math.max(0,offset-100),offset)) ? ' ' : ' attachment ';
    return left && right && maskQuotedText(match)==='…' ? label : (left ?? '')+label+(right ?? '');
  });
}

// Zero means the position is ambiguous. Never fall back to the whole category.
const fromLast = /[ -]to[ -]last\s*$/iu;
function ordinal(before:string, after:string) {
  if (!fromLast.test(before)) return directOrdinal(before,after);
  const prefix = before.replace(fromLast,'');
  const index = /\bnext$/iu.test(prefix) ? 2 : directOrdinal(prefix,'');
  return index && index>1 ? -index : 0;
}

function directOrdinal(before:string, after:string) {
  const chinese = /(倒[数數])?第\s*([一二三四五六七八九十百千零〇两兩\d]+)\s*[条條个個則则]?\s*$/u.exec(before);
  if (chinese) return (chinese[1] ? -1 : 1)*partIndex(chinese[2]);
  const number = /(?:^|\s)(\d+)(?:st|nd|rd|th)\s*$/iu.exec(before)
    ?? /(\d+)\s*(?:番目の|つ目の|번째)\s*$/u.exec(before)
    ?? /#\s*(\p{Nd}+)\s*$/u.exec(before)
    ?? /^\s*[#№(]?\s*(\p{Nd}+)/u.exec(after);
  if (number) return Number(number[1]) || 0;
  const named = /^\s*(?:#|number\s+|no\.?\s+)\s*([a-z]+)\b/iu.exec(after)?.[1].toLowerCase();
  if (named) return partIndex(named);
  const words = /\b(?:([a-z]+)[ -])?([a-z]+)\s*$/iu.exec(before);
  const word = words?.[2].toLowerCase();
  if (word==='penultimate') return -2;
  if (word==='last' || word==='final' || /最[后後]一[条條个個則则]?\s*$/u.test(before)) return -1;
  if (word && ordinalWords.includes(word)) {
    const units = ordinalWords.indexOf(word)+1;
    const tens = tensWords.indexOf(words?.[1]?.toLowerCase() ?? '');
    return tens<0 ? units : units<10 ? (tens+2)*10+units : 0;
  }
  if (word && !/^[ivxlcdm]+$/iu.test(word) && (partIndex(word)>0 || word==='zero') ||
    /(?:\b(?:first|last) (?:\d+|[a-z]+)|\b(?:\w+teenth|\w+tieth|few|several)|(?:^|\s)\d+|[前后後]?[一二三四五六七八九十百千零〇两兩几幾\d]+[条條个個則则]?)\s*$/iu.test(before)) return 0;
  return partOrdinals.find(([rule]) => rule.test(before + '§' + after))?.[1];
}

function partRange(from:number,to:number) {
  // Bound expansion even when the prompt gives an impossible end position.
  if (!Number.isSafeInteger(to) || from < 1 || to < from || to-from >= 1000) return [0];
  return Array.from({length:to-from+1},(_,i)=>from+i);
}

const startsWithPart = new RegExp('^\\s*(?:'+numberedName.source+')','iu');
function partPositions(before:string, after:string, tail:string) {
  if (/…\s*(?:的|の|의)?\s*$/u.test(before) && !openDocument.some(rule=>rule.test(before))) return [0];
  const reference = before+'§'+after;
  if (withoutPartConditions(reference)!==reference) return [0];
  const locator = after.replace(/^\s*:?\s*(?:[中里裡]的?|的)?\s*/u,'');
  const chinese = /^(?:(?:倒[数數])?第|最[后後]一)[一二三四五六七八九十百千零〇两兩\d\s条條个個則则和及与與、,第至到倒数數最后後]*[条條个個則则]/u.exec(locator)
    ?? /^(?:倒[数數])?第\s*[一二三四五六七八九十百千零〇两兩\d]+\s*$/u.exec(locator);
  if (chinese) {
    if (ordinal(before,'')!==undefined) return [0];
    before = chinese[0];
  } else if (/^(?:最?[前后後]|末)[一二三四五六七八九十百千零〇两兩几幾\d]*[条條个個則则]|^(?:倒[数數])?第\s*[一二三四五六七八九十百千零〇两兩\d]/u.test(locator)) return [0];
  const first = ordinal(before,after);
  if (/^\s*(?:№\d+\s+)?from (?:the )?end\b/iu.test(after)) return first && first > 0 ? [-first] : [0];
  if (first === undefined) return [];
  const suffix = /^№(\d+)/u.exec(after);
  if (suffix) {
    const prefix=ordinal(before,'');
    if (prefix!==undefined && prefix!==Number(suffix[1])) return [0];
    let rest = tail.slice(suffix[0].length);
    const numbers = [first];
    for (;;) {
      const next = /^\s*(?:,\s*(?:and\b)?|and\b|[、和及与與]|([-–—至到]|to|through))\s*#?(\d+)(?!\w)/iu.exec(rest);
      if (!next) break;
      rest = rest.slice(next[0].length);
      if (startsWithPart.test(rest)) break;
      const index = Number(next[2]);
      if (next[1]) {
        const range = partRange(numbers.pop()!,index);
        if (!range[0]) return [0];
        numbers.push(...range);
      } else numbers.push(index);
    }
    return numbers;
  }
  const range = !fromLast.test(before) && /[至到]\s*第[^第]+$|\b(?:to|through)\s+\w+\s*$/iu.exec(before);
  if (range) return partRange(ordinal(before.slice(0,range.index),'') ?? 0,first);
  const numbers = [first];
  const items = before.trimEnd().split(/\s*(?:,\s*(?:and\b)?|\band\b|[、和及与與])\s*/iu);
  for (let i=items.length-2;i>=0;i--) {
    if (mentionedStories(items[i]).length) break;
    const n = ordinal(items[i],'');
    if (n === undefined) break;
    numbers.unshift(n);
  }
  return numbers;
}

function collectPositions(text:string, kinds:Story[], positions:Map<Story,Set<number>>) {
  text = text.replaceAll('§',' ');
  for (const match of text.matchAll(numberedName)) {
    const start = match.index;
    const end = start+match[0].length;
    // Never cut a numbered list in the middle of an item, e.g. 30 into 3.
    const locator = /[#№\d,、和及与與至到–—第倒数數一二三四五六七八九十百千零〇两兩条條个個則则\s-]/u;
    let left=Math.max(0,start-64), right=Math.min(text.length,end+64);
    while (left && locator.test(text[left-1])) left--;
    while (right<text.length && locator.test(text[right])) right++;
    // A previous part's suffix is never this part's prefix.
    const before = text.slice(left,start).replace(/№\d+(?:[,-]\d+)*/gu,'№');
    const numbers = partPositions(before,text.slice(end,right),text.slice(end));
    // "A footnote" does not identify one reference. Keep articles in other languages intact.
    if (!numbers.length && /\ban?\s+$/iu.test(before) && stories.some(kind=>kind===match[0].toLowerCase())) numbers.push(0);
    if (!numbers.length) continue;
    for (const kind of mentionedStories(match[0])) {
      if (!kinds.includes(kind)) continue;
      if (!positions.has(kind)) positions.set(kind,new Set());
      for (const n of numbers) positions.get(kind)!.add(n);
    }
  }
}

export function requestedStoryScope(instruction: string) {
  const normalized = instruction.normalize('NFKC');
  const prompt = withoutPartRemainder(normalized);
  // Quoted names cannot grant access. Keep them when applying exclusions.
  const unquoted = maskQuotedText(prompt);
  const limited = bodyOnly(unquoted);
  const allowed = new Set<Story>(), denied = new Set<Story>();
  const positions = new Map<Story,Set<number>>();
  let separateBodyTask = false;
  let bodyWithheld = withholdBody.some(rule => rule.test(unquoted));
  let exclusive = prompt!==normalized;
  for (const text of unquoted === prompt ? [prompt] : [prompt, unquoted]) {
    denyListedStories(text, denied);
    let list: 'terms' | 'read' | 'attachment' | undefined;
    let limitedList = false;
    for (const clause of storyClauses(text)) {
      if (excluded(clause)) {
        if (attachment.some(rule => rule.test(clause))) list = 'attachment';
        const blocked = mentionedStories(clause);
        if (text===unquoted) {
          const restrictions = blocked.length ? clause.split(/[,،、]|\band\b/iu) : [clause];
          if (restrictions.some(part=>wordBodyName.test(part) && !mentionedStories(part).length
            && (wordPartLocal(part) || wordPartRestricted(part) && sending.test(part)))) bodyWithheld=true;
        }
        // A restriction on an unsplit request must not silently restore the body.
        if (text===unquoted && list!=='attachment' && blocked.length && !bodyOnly(clause)) {
          const lead = clause.split(/[,、،并並—\n]|\band\b/iu,1)[0].trim();
          const reading = !excluded(lead) && !wordBodyName.test(lead) && !!partReading(lead);
          if (reading || limitedPartReading(clause) || wordBodyName.test(clause) && withoutPartLimit(clause)!==clause) exclusive=true;
        }
        for (const kind of blocked) denied.add(kind);
        continue;
      }
      const keeping = preserve.test(clause);
      const parts = keeping
        ? clause.split(/,|[并並](?=保持|保留|[维維]持)|\band\b(?=\s*(?:keep|preserve|read|review|check|edit|remove|delete)\b)/iu)
        : [clause];
      for (const part of parts.flatMap(requestParts)) {
        if (keeping && !explicitRequest.test(part)) {
          for (const kind of mentionedStories(part)) denied.add(kind);
        } else if (text === unquoted) {
          // A comma, a list marker or a second verb does not switch files.
          if (attachment.some(rule => rule.test(part))) {
            list = 'attachment';
            continue;
          }
          if (list === 'attachment') {
            if (!openDocument.some(rule => rule.test(part))) continue;
            list = undefined;
          }
          const direct = directRequest(part);
          if (direct && (wordBodyName.test(part) || /文[稿章]|段落|第[一二三四五六七八九十\d]+段|\b(?:paragraph|draft|introduction|conclusion)\b/iu.test(part))
            && !mentionedStories(part).length) separateBodyTask=true;
          const names = part.replaceAll('§', ' ').replace(partName, '§');
          const concept = concepts.some(rule => rule.test(part));
          const specific = concept && specificPart.some(rule => rule.test(names));
          if (direct) {
            list = part.includes(':') ? 'read' : undefined;
            limitedList = list==='read' && withoutPartLimit(part)!==part;
          }
          if (asksForAdvice(part) || concept && !specific) {
            list = part.includes(':') || !mentionedStories(part).length ? 'terms' : undefined;
            continue;
          }
          const request = part.replace(qualifiedPart,' ').replace(nonPagePart, ' ').trim();
          const source = withoutPartLimit(request);
          // Removing a table label must not turn a limited request into access to the body.
          const filtered = request!==part.trim();
          if (filtered && !wordBodyName.test(part)) {
            const locations = new Map<Story,Set<number>>();
            const numbered = part.replace(nonPagePart,' ').replace(qualifiedPart, label=>label.replace(/\s+(?:of|in|for|to|on) .+$/iu,''));
            collectPositions(numbered,mentionedStories(part,true),locations);
            if (locations.size || source!==request || list==='read' && limitedList) exclusive=true;
          }
          const bare = !direct && source!==request ? partReading(request) : undefined;
          const withBody = (direct || bare==='plain') && listsWordBody(names);
          if (list === 'terms' || limited && !withBody && (bodyOnly(part) || !explicitRequest.test(part) && !newRequest.test(part))) continue;
          if (list==='read' && wordBodyName.test(part) && namesOnly(part.replace(wordBodyName,''))) separateBodyTask=true;
          if (!direct && bare!=='plain' && !specific && list !== 'read' && !namesOnly(names)) {
            if (bare==='qualified') {
              for (const kind of mentionedStories(source,true)) {
                exclusive=true;
                denied.add(kind);
              }
            }
            continue;
          }
          const kinds = mentionedStories(source,true);
          if (list === 'read' && /^comment$/iu.test(part.trim())) kinds.push('comment');
          if (withBody && kinds.length) separateBodyTask=true;
          const only = kinds.length && (source!==request || list==='read' && limitedList);
          if (only) exclusive=true;
          // Do not turn an unrecognized restriction into access to all entries.
          if ((kinds.length>1 || filtered && only) && withoutPartConditions(names)!==names ||
            only && !withBody && (partReading(source)==='qualified' ||
            filtered && partReading(part)==='qualified')) {
            for (const kind of kinds) positions.set(kind,new Set([0]));
          } else collectPositions(source,kinds,positions);
          for (const kind of kinds) allowed.add(kind);
        }
      }
    }
  }
  const kinds = stories.filter(kind => allowed.has(kind) && !denied.has(kind));
  return {kinds,positions,partsOnly:bodyWithheld || omitWordBody.test(unquoted) || (positions.size>0 || exclusive) && !separateBodyTask};
}

export function requestedStories(instruction: string) {
  return requestedStoryScope(instruction).kinds;
}

// Older replies may quote any part named in the prompt, even a declined one.
export function wordHistory<T extends {role: string; content: string}>(messages: T[], instruction: string) {
  const {kinds,positions} = requestedStoryScope(instruction);
  // A previous answer can quote other items of the same kind.
  const allowed = kinds.filter(kind=>!positions.has(kind));
  let include = false;
  return messages.filter(row => {
    if (row.role === 'user') {
      const prompt = row.content.normalize('NFKC');
      const mentioned = mentionedStories(prompt);
      const otherFile = mentioned.length && (attachment.some(rule=>rule.test(prompt)) || /\.doc(?:x|m)?\b/iu.test(prompt))
        && !openDocument.some(rule=>rule.test(prompt));
      include = !otherFile && mentioned.every(kind => allowed.includes(kind));
    }
    return include;
  });
}
