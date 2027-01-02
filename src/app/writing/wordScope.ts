import { arabicEndnotes, currentEastAsianDocument, uploadedDocument, expandPartNumbers, limitedPartReading, listsWordBody, localComments, maskQuotedText, namesOnly, omitWordBody, partIndex, partName, partOrdinals, partReading, storyNames, withoutPartConditions, withoutPartLimit, withoutPartRemainder, wordBodyName, wordPartLocal, wordPartRestricted } from '../../shared/wordAssistant';
import { attachmentFormats, type AttachedSource } from './attachmentFormats';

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
  /(?:我的|(?:已有|[现現]有|所有|全部|[中里裡]|文[档檔]|Word)的?|(?:第\s*[一二三四五六七八九十百千零〇两兩\d]+|最[后後]一)\s*[条條個个則则])\s*[评評][论論]/iu,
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

const readingVerb = /read(?: through)?|access|see|refer to|reference|look at|process/;
const accessVerb = new RegExp(readingVerb.source + '|send|give|share|upload|attach|submit|include|use|transmit|forward|disclose|reveal');
const accessGerund = /reading(?: through)?|accessing|seeing|referring to|referencing|looking at|processing|sending|giving|sharing|uploading|attaching|submitting|including|using|transmitting|forwarding|disclosing|revealing/;
const readingVerbZh = /[访訪][问問]|[阅閱]?[读讀]取?|查?看(?:到)?|[参參]考|引用|[处處]理/;
const sharingVerbZh = /[发發传傳](?:送|出|[输輸])?|上[传傳]|附上(?!的)|[分共]享|提[供交]|[透披泄洩]露/;
const requestZh = /(?:本次|[这這]次)?(?:[请請]求|提示[词詞]|上下文)/;
const sendToRequestZh = new RegExp(sharingVerbZh.source + '|(?:(?:包含|放|附加?)[在到]|加入|作[为為])' + requestZh.source);
const accessVerbZh = new RegExp(readingVerbZh.source + '|' + sharingVerbZh.source + '|使用|包含');
const negativeZh = /不(?:能|得|可以|[应應][该該]?|[准準]|允[许許]|同意|授[权權]|希望|想要?|[愿願]意)(?:你|您)?/gu;
const negativeEn = /\b(?:(?:do|can|must|should|may|could|will|would) not|(?:do|ca|must|should|could|wo|would)n['’]t|cannot|never|under no circumstances)/;
const recipient = /(?:you|(?:the |this |my )?(?:model|assistant|ai|provider))/;
// Keep the work and its container together in both source limits and refusals.
const writingObject = /essays?|articles?|papers?|reports?|drafts?|manuscripts?|assignments?|answers?|notes?|letters?|poems?|stor(?:y|ies)|tables?|figures?|examples?|responses?|materials?|documents?|questions?|passages?|ideas?|arguments?|abstracts?|instructions?|exercises?|results?|(?:personal|private|sensitive|contact) (?:information|details|data)|names?|(?:email )?address(?:es)?|phone numbers?/;
const writingObjectZh = /作文|文章|[论論]文|[报報]告|稿件|文稿|[草初手原定]稿|作[业業]|[问問][题題]|[题題]目|答案|[笔筆][记記]|信件|故事|表格|[图圖]表|材料|文[档檔]|摘要|[说說]明|[练練][习習]|[结結]果|(?:[个個]人|私人|敏感)(?:信息|[资資]料)|姓名|名字|[邮郵]箱|[电電][话話]|地址/;
const contained = /(?:(?:that|which) (?:is|are|was|were) )?(?:(?:included|contained) )?/;
const contentPrefix = new RegExp('(?:any(?:thing)?|(?:any |the |my |all (?:the )?)?(?:(?:full|complete|original|entire|whole|selected|first|last) )?(?:titles?|contents?|(?:body )?text|(?:main )?body|wording|parts?|information|data|excerpts?|paragraphs?|sentences?|pages?|sections?|' +
  writingObject.source + ')) ' + contained.source + '(?:of|from|in|inside|within|about) ');
const contentZh = new RegExp('(?:[中内內里裡裏](?:面|部)?)?的?(?:我的)?(?:任何|任意|所有|全部)?(?:(?:[标標][题題]|[内內]容|正文|文本|全文)(?:和|或|、))?' +
  '(?:[标標][题題]|[内內]容|原文|全文|正文|文字|文本|信息|[资資](?:料|[讯訊])|一?部分|' + writingObjectZh.source + ')');
const contentSuffixZh = new RegExp('(§|正文|本文)' + contentZh.source + '(?=' + sendToRequestZh.source + ')', 'gu');
function verbList(verbs: RegExp) {
  const verb = '(?:' + verbs.source + ')';
  return verb + '(?:(?:, ?(?:(?:and|or|nor) )?| (?:and|or|nor) | ?/ ?)' + verb + ')*';
}
const refusal = new RegExp(
  '(?:' + negativeEn.source + ' (?:(?:want|wish|allow|permit|authori[sz]e)(?: ' + recipient.source + ')? to |let ' + recipient.source + ' )?' +
  verbList(accessVerb) + '|\\bwithout ' + verbList(accessGerund) + ') (?:' + contentPrefix.source + '){0,2}', 'giu');
// An output destination qualifies an attachment, never a separate refusal to read.
const replyDestination = /(?:in|to|with) (?:your|the|this) (?:reply|response|answer|output)\b/;
const outputAttachment = new RegExp('(?:' + negativeEn.source + ' (?:attach|include)|\\bwithout (?:attaching|including))' +
  '(?= (?:' + contentPrefix.source + '){0,2}(?:(?:the|my|our|this) )?(?:[§¤]|(?:main )?body|main text) ' + replyDestination.source + ')', 'giu');
const passiveTransfer = new RegExp('\\b(be|being) (?:uploaded|attached)\\b(?! ' + replyDestination.source + ')', 'giu');
const refuseZh = new RegExp('(?:' + negativeZh.source + '|不要|[别別勿]|禁止|不(?:需要|用)?)');
const refusalZh = new RegExp(
  refuseZh.source + '(?:[向给給让讓与與] *(?:大?模型|ai(?: ?助手)?|助手|服[务務]商|提供商) *|在' + requestZh.source + '[中里裡])?(?:' + accessVerbZh.source +
  ')(?:(?:和|或[者是]?| ?[、,/] ?|以?及|也不要?|[并並](?:且)?)(?:' + accessVerbZh.source + '))*', 'giu');
function withheldObjectZh(object: RegExp) {
  return new RegExp(refuseZh.source + '[把将將]?(?:我的?)?(?:' + object.source + ')(?:' + sendToRequestZh.source + ')', 'u');
}

const passiveAccess = /(?:to be |being |be )?(?:sent|shared|uploaded|submitted|included|read|used|accessed|seen|transmitted|forwarded|disclosed|revealed)\b/;
const passiveObject = /(?:the |my |our |this )?(§|(?:main )?body|main text)/;
const withheldObject = new RegExp(negativeEn.source + ' (?:want|wish|allow|permit) ' + passiveObject.source + ' ' + passiveAccess.source, 'giu');
const keepPrivate = /\b(?:keep|leave) (?:the |my |our |this )?§ (?:private|local|confidential|out)\b/iu;
const withheldSubject = new RegExp(passiveObject.source + ' ' + negativeEn.source + ' ' + passiveAccess.source, 'giu');

// Only use these rewrites for exclusions. A restriction never grants access.
function normalizeRefusals(text: string) {
  return text.replace(/[ \t]+/gu, ' ').replace(/(?<=\p{Script=Han}) (?=[\p{Script=Han}§])|(?<=§) (?=\p{Script=Han})/gu, '')
    .replace(negativeZh, '不要').replace(/外[发發传傳]/gu, '发送')
    .replace(/\bgive (?:the |your )?(?:ai|model|assistant|provider) /giu, 'give ')
    .replace(/\beither (?=(?:the |my |our |this )?§)/giu, '')
    .replace(withheldSubject, 'do not send $1').replace(withheldObject, 'do not send $1')
    .replace(outputAttachment, '…').replace(refusal, 'do not send ')
    .replace(refusalZh, '不要发送').replace(contentSuffixZh, '$1');
}

const bodyReference = /(?:(?:the|my|our|this) )?(?:(?:main )?body(?: text)?|main text)\b/;
const withholdBody = [
  /(?:正文|本文)[请請]?(?:[严嚴]格)?(?:保密|不要发送)|不要发送(?:正文|本文)/u,
  withheldObjectZh(/正文|本文/),
  new RegExp('\\b(?:keep|leave) ' + bodyReference.source + ' (?:private|confidential|local)\\b', 'iu'),
  new RegExp('\\b(?:do not send|without) ' + bodyReference.source, 'iu'),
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
const withoutBody = new RegExp('\\s(?=without (?:' + verbList(accessGerund) + ' )?' + bodyReference.source + '\\s*(?:[;!?.。！？।؛؟]|$))', 'giu');

function storyClauses(text: string) {
  return expandPartNumbers(text)
    .replace(trailingBodyExclusion,';').replace(withoutBody, ';')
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
  /(?:[随隨]附的?|附上的?|我提供的)\s*(?:文[档檔件稿]|檔案|PDF|DOCX?)|\b(?:provided|supplied) (?:file|document)s?\b/iu,
  /上[传傳]的(?:\s*(?:PDF|DOCX?))?|\b(?:(?:the|a|my|this) )?(?:document|file|paper|draft|essay|pdf|docx?)s? (?:that )?(?:i|we) (?:(?:have|just) )?(?:uploaded|attached)\b/iu,
  /附件|添付|アップロードした|첨부|업로드한|अनुलग्नक|संलग्न|अपलोड की गई|مرفق|الملف المرفوع/iu,
  // The file reference can precede the verb, as in "the file I uploaded".
  /\b(?:uploaded|(?:the|my|this|your) uploads?|(?:di)?unggah)\b|téléversé|(?:archivo|documento) (?:que subí|subido)|hochgeladen|arquivo enviado|file caricato|загруженн\p{L}* файл/iu,
  /\b(?:attach(?:ed|ments?)|adjunt[ao]s?|anex[oa]s?|allegat[ieoa]|lampiran|pièces? jointes?|fichier joint|document joint)\b/iu,
  /anhang|anhäng|angehängt|beigefügt|вложени|прикрепл[её]н/iu,
];

const openDocument = [
  currentEastAsianDocument,
  /\b(?:current|active|(?:currently )?open) (?:word )?(?:doc(?:ument)?|file|draft|paper)\b|\b(?:document|documento|fichier|archivo|arquivo|file|dokumen) (?:actu[ae]l|actif|activ[oa]|atual|corrente|aperto|abierto|aberto|ouvert|(?:yang (?:sedang )?)?terbuka|aktif)\b/iu,
  /(?:aktuelle|geöffnete|aktive)[nsrm]? (?:Dokument|Datei)|(?:текущ|открыт)\p{L}* документ|المستند (?:الحالي|المفتوح)|(?:वर्तमान|खुल[ेा]) दस्तावेज़/iu,
];

// A filename may contain full stops, quotes or a part name. Replace it
// before splitting clauses, only in the instruction used to decide access.
const currentFile = new RegExp(openDocument.map(rule=>rule.source).join('|'), 'giu');
const currentTitle = new RegExp('(?:'+currentFile.source+')\\s*(?:named |called )?[《(]?\\s*$', 'iu');
// A bare filename can be a letter within a word, or the verb/limit in
// "only read the file". A quoted name or a name in object position still counts.
const insideWord = /[\p{Script=Latin}\p{N}_]{2}/u;
const fileBoundary = /^(?:$|[,;!?.。！？、]|[的中内內里裡和与與及或]|(?:only|alone|exclusively)(?=\s*(?:$|[,;!?.。！？]))|(?:and|or|with|to|for|from)\b)/iu;
function instructionWord(name: string, tail: string) {
  if (name.includes('.') || fileBoundary.test(tail)) return false;
  return sourceLimited(name) || wordPartRestricted(name) || inputAction.test(normalizeRefusals(name))
    || /^(?:the|my|our|this|these|those|any|all)$/iu.test(name)
    || negativeEn.exec((name + ' ' + tail).toLowerCase())?.index === 0;
}

function markFiles(instruction: string, files: readonly { name: string }[], label: (name: string, quoted: boolean) => string) {
  if (!files.length) return instruction;
  const names = files.map(file=>file.name.normalize('NFKC').trim()).filter(Boolean)
    .sort((a,b)=>b.length-a.length).map(name=>name.replace(/[.*+?^$(){}|[\]\\]/g,'\\$&'));
  if (!names.length) return instruction;
  const options = names.join('|');
  // A bare match must not consume the opening quote of a following filename.
  const pattern = new RegExp("([\"“„‘'«「『`]\\s*)("+options+")(\\s*[\"”“’'»」』`])|("+options+")", 'giu');
  const normalized = instruction.normalize('NFKC');
  // A bare file named "nothing" must not consume part of "and nothing else".
  const outsideLimits = uploadLimits(normalized, true);
  const marked = normalized.replace(pattern,(match, left, wrapped, right, bare, offset, text) => {
    const name = wrapped ?? bare;
    const quoted = !!wrapped && maskQuotedText(match) === '…';
    if (!quoted) {
      const end = offset + match.length;
      if (!name.includes('.') && outsideLimits.slice(offset, end) !== match) return match;
      if (insideWord.test(text.slice(Math.max(0, offset - 1), offset + 1)) || insideWord.test(text.slice(end - 1, end + 1))) return match;
      if (instructionWord(name, text.slice(end, end + 80).trimStart())) return match;
    }
    const value = currentTitle.test(text.slice(Math.max(0, offset - 100), offset)) ? ' ' : label(name, quoted);
    return quoted ? value : (left ?? '') + value + (right ?? '');
  });
  return markInputFormats(fileActions(marked));
}

const attachmentFormat = /\b(?:pdfs?|doc[xm]?|word|markdown|md|txt|rtf|odt|json|csv|tsv|xlsx?|xlsm|excel|pptx?|pptm|powerpoint|png|jpe?g|webp|gif|svg|bmp|avif|ico|tiff?|heic|heif|html?|spreadsheets?|presentations?)\b/giu;
function listedFormats(label: RegExp) {
  return label.source + '(?:\\s*(?:[和与與及或、/]|(?:and|or)(?:\\s+the)?)\\s*' + label.source + '){0,4}';
}
const formatList = listedFormats(attachmentFormat);
// A table or image may belong to the draft. Require a file reference for these categories.
const fileCategory = /[图圖][片像]|照片|表格|工作簿|\b(?:images?|pictures?|photos?|tables?|workbooks?)\b/;
const fileLabel = new RegExp('(?:' + attachmentFormat.source + '|' + fileCategory.source + ')', 'giu');
const fileLabels = listedFormats(fileLabel);
// Preserve explicit open-file references such as "the current Word file".
const formatFile = new RegExp(currentFile.source + '|(' + formatList + ')\\s*(?:格式的?\\s*)?(?:files?\\b|文件(?!名)|檔案(?!名))', 'giu');

// Treat "only read the PDF" like "only read the PDF file". Keep the
// format until checkFormats compares it with the actual attachment types.
const inputQualifier = /(?:所附|[随隨]附|附[加带帶上])的?|(?:我[们們]?|我提供|(?:我(?:[刚剛][刚剛]?)?)?上[传傳])的|(?:[这這那]份|此|[该該])|\b(?:attached|uploaded|supplied|provided|selected)\b/;
const selectionZh = /(?:我|本人)?(?:[刚剛][刚剛才]?|[当當]前|目前)?(?:所[选選]|[选選][中取择擇])的?/;
const formatSource = new RegExp(currentFile.source + '|(?:(?:' + inputQualifier.source + '|' + selectionZh.source + ')\\s*)?(' + formatList +
  ')(?:\\s*(?:文[档檔]|表格|工作[表簿]|幻[灯燈]片|文件(?!名)|檔案(?!名)|(?:file|document|spreadsheet|workbook|presentation)s?\\b))?' +
  '(?:\\s*(?:附件|attachments?\\b))?', 'giu');
const soleSource = /^(?:as (?:the |your |my )?only (?:source|reference)\b|作?[为為]唯一)/iu;
const contentBeforeFormat = new RegExp('(?:\\b' + contentPrefix.source + '){1,2}(?:(?:the|my|our|this) )?$', 'iu');
const sourceNoun = new RegExp('(?:contents?|(?:body )?text|body|data|information|' + writingObject.source + ')\\b');
const contentAfterFormat = new RegExp("^(?:['’]s?\\s*)?" + sourceNoun.source + '|^' + contentZh.source, 'iu');
const outputWork = new RegExp('\\b' + sourceNoun.source + ' in$', 'iu');
const chinesePosition = /第\s*[\d一二三四五两兩]+\s*(?:[份个個項项]|(?=§))|(?:最[后後]|[前后後])一[个個份]/;
const englishPosition = /\b(?:first|last|final|second|third|fourth|fifth|one|\d+(?:st|nd|rd|th))/;
const positionBeforeFormat = new RegExp('(?:' + chinesePosition.source + '|' + englishPosition.source + ')$', 'iu');
const attachmentPosition = new RegExp(chinesePosition.source + '|' + englishPosition.source + ' (?=§)|' +
  /§\s*(?:#?\d+|[一二三四五](?!\p{Script=Han})|\b(?:one|two|three|four|five)\b)/u.source, 'giu');
const determiner = /(?: (?:the|my|our|this|these))?/;
// A reading action takes the file as input even if a manner or a next step follows.
// Ambiguous actions such as "use" still need a complete file reference.
const readingAction = new RegExp('(?:' + readingVerbZh.source + '|[根依][据據]|基[于於]|[检檢]查|[总總][结結]|分析' +
  '|\\b(?:' + readingVerb.source + '|review|inspect|analy[sz]e|summari[sz]e|rely on|base (?:your |the )?(?:answer|reply|response) on|(?:answer|reply|respond) based on)' +
  determiner.source + ')$', 'iu');
const inputAction = new RegExp(readingAction.source + '|(?:' + accessVerbZh.source + '|回答|解答|忽略|排除|跳[过過]' +
  '|\\b(?:' + accessVerb.source + '|answer|ignore|exclude|omit|skip|not)(?: either)?' + determiner.source + ')$', 'iu');

const outputAction = /(?:[输輸]出|[导導]出|生成|保存[为為]|[转轉](?:成|[为為])|\b(?:output|export|generate|produce|write|return|save as|convert to)(?: an?)?)$/iu;
const formatDescription = /^(?:formats?\b(?!\s+(?:files?|documents?|attachments?)\b)|格式(?!的?\s*(?:文[档檔件]|附件|檔案)))/iu;

function markInputFormats(text: string) {
  return text.replace(formatSource, (match, formats, offset, source) => {
    if (!formats || match === 'word') return match;
    const before = uploadLimits(source.slice(Math.max(0, offset - 160), offset).split(/[,;!?.。！？\n]/u).at(-1)!);
    const after = uploadLimits(source.slice(offset + match.length, offset + match.length + 120)).trimStart();
    // Preserve positions like "first" for the attachment count check.
    const restricted = wordPartRestricted(before);
    const tail = after.replace(contentAfterFormat, '').trimStart();
    const sole = soleSource.test(tail);
    const lead = withoutPartLimit(before).trim();
    const positioned = lead.replace(positionBeforeFormat, '').trimEnd();
    const action = (positioned + ' ').replace(contentBeforeFormat, '').trimEnd();
    // Hide output destinations from later file checks.
    if (outputAction.test(action) && !restricted) return ' … ';
    if (match === formats && (formatDescription.test(after) || /^word$/iu.test(match) && /^["“‘«「『'\x60]/u.test(after) && !/^'s\b/iu.test(after))) return match;
    const object = action + ' § ' + tail;
    if (('§ ' + tail).search(withheldSubject) === 0 || object.search(withheldObject) >= 0 || keepPrivate.test(object)) return formats + ' file';
    if (!sourceLimited(before) && !restricted && !sole && !/^(?:only|alone|exclusively)\b/iu.test(tail)) return match;
    if (match === formats && outputWork.test(lead) && !restricted &&
      /\b(?:give|send|share|submit|upload|include|answer|summari[sz]e)$/iu.test(action)) return match;
    if (/(?:\buse|用)$/iu.test(action) && /^(?:md|markdown|html?)\s*(?:tables?\b|表格)(?=\s*(?:$|[,;!?.。！？]))/iu.test(match + ' ' + after)) return match;
    if (sole && /[以把将將]$/u.test(action)) return formats + ' file';
    if (/[把将將]$/u.test(action) && tail.replace(/^外[发發传傳]/u, '发送').search(sendToRequestZh) === 0) return formats + ' file';
    const reference = /^(?:作?[为為]|as (?:the |an? |your )?(?:source|reference|input)\b)/iu.test(tail);
    const uploaded = /^(?:that )?(?:i|we) (?:(?:have|just) )?(?:uploaded|attached)\b/iu.test(tail);
    if (!readingAction.test(action) && !sole && !uploaded && !reference && !fileBoundary.test(tail) && !/^(?:回答|作答|[总總][结結]|[给給])/u.test(tail)) return match;
    const normalized = normalizeRefusals(action);
    const verb = normalized.search(inputAction);
    // Ignore reported habits such as "I only read PDFs".
    if (verb >= 0 && /\b(?:i|we|they) $|^[我他她它][们們]?$/iu.test(normalized.slice(0, verb))) return match;
    const explicit = action !== lead || match !== formats || tail !== after || sole || uploaded || reference;
    if (verb < 0 && !(explicit && action.endsWith('用'))) return match;
    if (!explicit && /(?:\buse|使用)$/iu.test(action)) return match;
    return formats + ' file';
  });
}

export function scopeWordInstruction(instruction: string, files: readonly { name: string }[]) {
  if (!files.length) return instruction;
  return markFiles(instruction, files, () => ' attachment ')
    .replace(formatFile, (label, format) => format ? ' attachment ' : label);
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
  const restrictions = normalizeRefusals(unquoted);
  let bodyWithheld = withholdBody.some(rule => rule.test(restrictions));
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
          // A limited read still excludes the body when the comment reference is ambiguous.
          if (!kinds.length && limitedPartReading(request) && mentionedStories(source).length) exclusive=true;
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

const withheldFile = [
  /§(?:を|は)(?:(?:送信|共有|アップロード)し|読ん|送っ)てほしく(?:ない|ありません)|§[을를은는]?\s*(?:보내|읽|공유하|전송하)지\s*않/u,
  /\bne (?:veux|voulons) pas que (?:tu|vous) (?:envoies|envoyiez|partages|partagiez|lises|lisiez) (?:le )?§/iu,
  /\bno (?:quiero|deseo) que (?:usted )?(?:envíes?|compartas?|leas?) (?:el )?§/iu,
  /\b(?:não quero que (?:você )?(?:envie|compartilhe|leia) (?:o )?|non voglio che (?:tu )?(?:invii|condivida|legga) (?:il )?)§/iu,
  /\bnicht,? dass (?:du|Sie) (?:das |die )?§ (?:sende|schick|teil|lies|les)\p{L}*|не хочу,? чтобы (?:ты|вы) (?:отправ|чита|переда)\p{L}* §/iu,
  /لا أريدك? أن (?:ترسل|تشارك|تقرأ) §|नहीं चाह[\p{L}\p{M}]* कि (?:आप|तुम) § (?:को )?(?:भेज|पढ़)|\btidak ingin (?:anda )?(?:mengirim|membagikan|membaca) §/iu,
  withheldObjectZh(/§(?:[和或、][§¤])*/),
  /§[请請]?(?:保密|不要发送)/u,
  /不要发送(?:我的?)?§(?!的?(?:[页頁][眉首脚腳尾]|[脚腳尾批][注註]|註腳))/u,
  /\bdo not send (?:(?:the )?body (?:of|from) )?(?:(?:the|my|our|this) )?(?:(?:entire|whole) )?§(?:['’]s? (?:title|contents?|text|body)\b|(?!['’]s))/iu,
  keepPrivate,
  /(?:^|[,。;!?.:、—]|[请請或]|[并並](?:且)?)(?:(?:忽略|排除)(?:我的?)?§|[把将將]§排除在(?:本次|[这這]次)?(?:[请請]求|上下文|提示[词詞])之外)(?=$|[,。;!?.:、—]|[并並](?:且)?|然[后後]|再)/u,
  /(?:^|[,;!?.:。—]\s*|\b(?:and|then)\s+)(?:please )?(?:ignore|disregard|exclude|omit|leave out) (?:(?:the|my|our|this) )?§(?: from (?:(?:the|this|your|my) )?(?:prompt|request|context|input))?(?=\s*(?:$|[,;!?.:。—])| (?:and|then)\b)/iu,
  /§(?:を|は)(?:(?:送信|共有|アップロード)し|読ま|送ら)ない|§[을를은는]?\s*(?:보내|읽|공유하|전송하)지\s*(?:말|마)/u,
  /(?:n['’](?:envoie|envoyez) pas|ne (?:partage[zr]?|lis(?:ez)?) pas|no (?:envíes|compartas|leas)|não (?:envie|compartilhe|leia)|non (?:inviare|condividere|leggere)) (?:le |el |o |il )?§/iu,
  /(?:sende?|teile?|lies) (?:das |die )?§ nicht|не (?:отправляй|читай|передавай) §|لا (?:ترسل|تشارك|تقرأ) §|§ (?:को )?(?:न|मत) (?:भेज|पढ़)|jangan (?:kirim|bagikan|baca) §/iu,
];
const attachedFile = new RegExp(attachment.map(rule=>rule.source).join('|'), 'giu');
const draftReference = /(?:我的|[这這][份篇个個]|本|此)(?:文[档檔稿章件]|[论論]文|稿件|檔案|[草初手原定]稿)|[草初手原定]稿|[选選][区區]|[选選]中的(?:文字|文本|[内內]容)|\b(?:(?:my|this) (?:document|draft|paper)|selection(?! tool\b)|selected (?:passage|text))\b/giu;
// Ambiguous references can restrict access, but never override an attachment-only request.
const restrictedReference = /(?:我|本人)?正在(?:撰|[书書])?[写寫]的?(?:文[档檔稿件章]|稿件|檔案)|(?:文[档檔稿件]|稿件)(?!名)|(?:所[选選]|[选選](?:中|[择擇]))的?(?:任何|全部)?(?:文字|文本|[内內]容|部分|原文|全文)|\bselected contents?\b|\b(?:(?:the|my|our|this) (?:(?:entire|whole) )?(?:doc(?:ument)?|draft|paper|file)(?! (?:names?|formats?|templates?)\b)|(?:my|our|this) text)\b/giu;
// Match whole objects, excluding qualifiers such as "file names" or "documents in the attachment".
const generalSourceZh = /(?:(?:任何|任意|所有|全部)(?:一[份篇个個])?|整[份篇个個段]|完整|原始|[该該]|(?:[当當]前|目前)(?:打[开開])?的?|[这這本][份篇个個])(?:\s*Word\s*)?(?:§|文字|文本|[内內]容|稿件|檔案|文章|原文|全文|正文)(?=$|[\s,。;!?.:、—给給和或并並]|[发發传傳]|上[传傳]|[分共]享|提[供交]|透露|披露|[泄洩]露|(?:[中内內里裡]面?)?的?(?:任何|任意|所有|全部)?(?:[标標][题題]|[内內]容|文字|文本|全文|信息))/giu;
const generalSourceEn = /\b(?:(?:any|all)(?: of)? |a single )?(?:(?:the|my|our|this|these|your) )?(?:(?:current|active|full|complete|original|entire|whole|(?:currently )?open(?:ed)?) ){0,2}(?:§|(?:(?:word|docx?) )?(?:doc(?:ument|x)?s?|files?|drafts?|papers?|essays?|text(?: (?:that )?I (?:have )?selected)?))(?=['’]s? (?:contents?|text|body)\b|\s*(?:$|[,;!?:。—]|\.(?!\w))| (?:to|with|and|or|then|at all|whatsoever|here|contents?|text|body)\b)/giu;
// Check an upload refusal before the file is marked as an attachment.
const refusedUpload = new RegExp(refusalZh.source + ' *(?:Word *)?(?:文[档檔稿件]|檔案|稿件|[草初手原定]稿|[论論]文)(?=$|[ ,。;!?.:、—给給和或并並]|的?(?:原文|全文|[内內]容|正文|文字|文本))', 'iu');
const otherSource = /§|[选選]中|原文|\b(?:the|my|this) (?:draft|paper|essay|document)\b/iu;
const soleUpload = /[¤§]\s*作?[为為]唯一(?:依[据據]|(?:信息|[资資][料讯訊])?[来來]源)/u;
const referenceOnly = /\b(?:i|we) (?:only|just) ¤|¤[^¤]{0,40} (?:only|just) (?:for|as) (?:a )?(?:reference|background|context|example)\b|¤[只仅僅](?:供|作[为為]?)|¤は参考/u;

const uploadContents = /¤\s*(?:\d+\s*)?(?:(?:[中内內里裡裏]面?|所含|提供|所附)?的?(?:我的|[这這那][份篇个個]|本|此)?(?:文[档檔稿章件]|[草初手原定]稿|[论論]文|(?:[英中]文)?原文|正文|[选選](?:[区區]|中)))+/gu;
const contentInUpload = new RegExp('(?:\\b(?:(?:the|my|our|this) )?(?:draft|paper|essay|document|file|pdf|selection|selected (?:text|passage)) ' +
  '(?:' + contained.source + '(?:in|of|inside|within|from) (?:(?:the|my|our|this|an|your) )?(?:' + englishPosition.source + ' )?)?){1,2}¤', 'giu');

const otherText = new RegExp(otherSource.source + '|正文|\\b(?:body|main text|original text)\\b', 'giu');

// Treat "and nothing else" as a trailing "only" in upload checks. Require
// the whole exclusion, so "ignore spelling" or "everything else in X" stays local.
const otherInputs = /other (?:text|content|sources?|context|information|materials?|documents?)/;
const otherInputsZh = /(?:其[他它余餘]|剩[余餘])(?:所有|全部|任何)?(?:[内內]容|[资資]料|信息|[资資][讯訊]|上下文|文本|文字|[来來]源)/;
const endOfExclusion = /(?=\s*(?:$|[,;!?.。！？]))/;
const excludeRest = new RegExp(
  '(?:(?:[,;!?.。！？]\\s*(?:(?:and|but|then) )?|\\b(?:and|but|then) )(?:please )?' +
  '(?:nothing else(?: as (?:the |your )?source)?|no ' + otherInputs.source +
  '|(?:ignore|disregard|exclude|skip) (?:(?:every|any)thing else|(?:(?:all|any) )?' + otherInputs.source + ')' +
  "|(?:do not|don['’]t) (?:include|use|read|consider) (?:anything else|any " + otherInputs.source + '))' +
  '|\\bwithout (?:(?:using|consulting|reading|including|considering) )?any ' + otherInputs.source + ')' +
  endOfExclusion.source, 'giu');
const excludeRestZh = new RegExp(
  '(?:[,;!?.。！？]\\s*(?:[并並]且?|且|但(?:是)?)?|[并並]且?|且|但(?:是)?)[请請]?' +
  '(?:(?:忽略|排除|跳[过過]|(?:不要|[别別勿])(?:使用|包含|[阅閱]?[读讀]取?|[参參]考))(?:所有|全部|任何)?' +
  otherInputsZh.source + '|' + otherInputsZh.source + '(?:全部|都)(?:忽略|排除|跳[过過]))' + endOfExclusion.source, 'gu');
function uploadLimits(text: string, keepOffsets = false) {
  const limit = (phrase: string) => keepOffsets ? ' '.repeat(phrase.length) : ' only';
  return text.replace(excludeRest, limit).replace(excludeRestZh, limit)
    .replace(/\bnothing but\b|\b(?:sole|one and only)(?= (?:source|reference)\b)/giu,
      phrase => keepOffsets ? ' '.repeat(phrase.length) : 'only');
}

// A negative can qualify the requested text or start a separate instruction.
// Only narrow access here. Keep comparisons and edits to another text intact.
function affirmativeUploadLimit(request: string) {
  const sources = request
    .replace(/¤\s*[中内內里裡裏]面?的?不[^§¤和与與及]{1,24}的(?:原文|正文)/gu, '¤')
    .replace(/\b(?:body|main text|original text) (?:of|in|inside|within|from) (?:the |my |this )?¤/gu, '¤')
    .replace(otherText, '§').replace(/\b(?:the|my|this) §/gu, '§')
    .replace(/(?:不要|[别別勿]|不(?:得|用)?)(?:修改|改[动動]?|[编編][辑輯])§|(?:保[留持]|[维維]持)§不[变變]/gu, '')
    .replace(/\b(?:(?:do not|don['’]t) (?:change|edit|modify|touch)|without (?:changing|editing|modifying|touching)) (?:anything in )?§/gu, '')
    .replace(/\b(?:leave|keep) § (?:alone|unchanged|untouched)\b/gu, '');
  if (sources.includes('§')) return false;
  // Check the limit through the upload itself, keeping "do not only read" negated.
  const index = request.indexOf('¤');
  let lead = request.slice(0, index);
  if (wordPartRestricted(lead)) {
    lead = lead.split(/(?:[并並]且?|且|但(?:是)?|\b(?:and|but|then)\s+)/u).at(-1)!
      .replace(/\b(?:with|without|that|which|what)\b.{0,80}\b(?:in|inside|within|from) (?:the |my |this )?$|不.{1,24}的\s*$/u, '');
  }
  return !wordPartRestricted(lead) && (sourceLimited(lead) || soleUpload.test(request) || soleSource.test(request.slice(index + 1).trimStart()) || /\bonly\s*$/u.test(request) ||
    /^(?: (?:files?|documents?))? (?:only|alone|exclusively)\b/u.test(request.slice(index + 1)));
}

function attachmentOnly(marked: string) {
  if (!marked.includes('¤')) return false;
  const limits = uploadLimits(marked);
  const sole = soleUpload.test(limits);
  const sources = limits
    .replace(draftReference, '§')
    .replace(/§(?:[中内內里裡]的?|的)¤|§['’]s ¤|¤ (?:of|in|from|for|containing) (?:(?:the|my|our|this) )?§/giu, '¤');
  let only = false;
  for (const clause of sources.toLowerCase().split(/[,;!?.。！？।؛؟]+/u)) {
    const editsBody = sole && /(?:修改|改[写寫]?|修[订訂正]|[润潤]色|校[对對])(?:正文|文章|[这這]段文字|文[档檔])/u.test(clause);
    if ((editsBody || otherSource.test(clause)) && !wordPartRestricted(clause) && !preserve.test(clause)) return false;
    if (!clause.includes('¤') || referenceOnly.test(clause)) continue;
    const request = clause.replace(/\b(?:private|sensitive|confidential) ¤/gu, '¤')
      .replace(/\bnot (?:the |my )?§/gu, '');
    // A source limit applies equally to "only look at" and "look only at".
    if (!sourceLimited(request)) continue;
    if (limits === marked && !wordPartRestricted(request) || affirmativeUploadLimit(request)) only = true;
  }
  return only;
}

const selectedUpload = new RegExp(selectionZh.source + '\\s*(?=(?:' + fileLabels + '\\s*)?(?:附件|§|\\battachment\\b))', 'giu');
const selectedText = new RegExp(selectionZh.source + '(?:任何|全部)?(?:文字|文本|[内內]容|段落|句子|[这這那]一?[段句](?:文字|文本|[话話])?)', 'gu');
function draftTerms(text: string) {
  return text.replace(/\bmanuscript(s?)\b/giu, 'draft$1')
    .replace(/\b(?:currently |just )?selected (?:text|contents?|passages?|paragraphs?|sentences?)\b/giu, 'selected text')
    .replace(/\b(?:text|contents?|passages?|paragraphs?|sentences?) (?:that )?I (?:have )?(?:just )?selected\b/giu, 'selected text')
    .replace(selectedText, '选中的文字').replace(selectedUpload, '')
    .replace(/(?:我|本人)(?:正在|在)?(?:撰|[书書])?[写寫]的(?=文[档檔稿件章]|[草初手原定]稿|[论論]文|稿件|檔案)/gu, '我的');
}

// Keep transfer verbs distinct from references to an uploaded or attached file.
function fileActions(text: string) {
  return text.replace(passiveTransfer, '$1 sent')
    .replace(refusalZh, verb => verb.endsWith('附上') ? '不要发送' : verb);
}

function excludesDocument(instruction: string) {
  const text = maskQuotedText(instruction.normalize('NFKC')).trim().replace(/[§¤\s]+/gu, ' ')
    .replace(/(?<=\p{Script=Han}) (?=\p{Script=Han})/gu, '');
  // Mark uploads (¤) before the open draft (§), including "the document I uploaded".
  const marked = fileActions(draftTerms(text)).replace(attachedFile, '¤').replace(currentFile, '§')
    .replace(uploadContents, '¤').replace(contentInUpload, '¤');
  const reference = normalizeRefusals(marked.replace(draftReference, '§').replace(restrictedReference, '§'))
    .replace(generalSourceZh, '§').replace(generalSourceEn, '§')
    .replace(/(?:原文|全文|原稿)(?:[内內]容)?/gu, '§')
    .replace(/¤[和或、](?=§)|¤ (?:and|or) (?=§)/giu, '');
  return refusedUpload.test(text.replace(negativeZh, '不要')) || withheldFile.some(rule => rule.test(reference)) || attachmentOnly(marked);
}

const formatAttachment = new RegExp('(' + fileLabels + ')\\s*(?:格式的?\\s*)?§|§\\s*(?:[中内內里裡]的?\\s*(?=' +
  attachmentFormat.source + '))?(' + fileLabels + ')(?:\\s*(?:§|文[档檔]|documents?\\b))?', 'giu');
const imageFormats = ['image'];
const excelFormats = ['xls', 'xlsm', 'xlsx'];
const tableFormats = [...excelFormats, 'csv', 'tsv'];
const formatAliases: Record<string, string[]> = {
  word: ['doc', 'docm', 'docx'], excel: excelFormats, powerpoint: ['ppt', 'pptm', 'pptx'],
  spreadsheet: excelFormats, spreadsheets: excelFormats, workbook: excelFormats, workbooks: excelFormats, 工作簿: excelFormats,
  table: tableFormats, tables: tableFormats, 表格: tableFormats,
  image: imageFormats, images: imageFormats, picture: imageFormats, pictures: imageFormats, photo: imageFormats, photos: imageFormats,
  图片: imageFormats, 圖片: imageFormats, 图像: imageFormats, 圖像: imageFormats, 照片: imageFormats,
  presentation: ['ppt', 'pptm', 'pptx'], presentations: ['ppt', 'pptm', 'pptx'],
  tif: ['tif', 'tiff'], tiff: ['tif', 'tiff'], html: ['html', 'htm'], htm: ['html', 'htm'],
  markdown: ['md', 'markdown'], jpg: ['jpg', 'jpeg'], jpeg: ['jpg', 'jpeg'], pdfs: ['pdf'],
};

// Output formats do not select inputs.
function checkFormats(text: string, files: readonly AttachedSource[]) {
  if (text.search(formatAttachment) < 0) return { marked: text, conflict: false };
  const allowed = new Set<string>();
  const types = files.map(attachmentFormats);
  const marked = text.replace(/[^,;!?.。！？]+/gu, clause => {
    const limited = sourceLimited(clause);
    return clause.replace(formatAttachment, (_, before, after) => {
      const labels: string = before || after;
      const extensions = labels.toLowerCase().match(fileLabel)!.flatMap(format => formatAliases[format] ?? [format]);
      if (limited) for (const ext of extensions) allowed.add(ext);
      return types.some(formats => formats.some(type => extensions.includes(type))) ? '§' : '…';
    });
  });
  return { marked, conflict: allowed.size > 0 && types.some(formats => !formats.some(type => allowed.has(type))) };
}

function sourceLimited(request: string) {
  if (withoutPartLimit(request) !== request || /\b(?:solely|exclusively|alone|limit\b.+\bto)\b/iu.test(request)) return true;
  // A negative in a separate task can describe the text to check.
  const at = request.search(soleUpload);
  return at >= 0 && !wordPartRestricted(request.slice(0, at).split(/[,;!?.。！？]+/u).at(-1)!);
}

const possessedObject = new RegExp("§['’]s? " + sourceNoun.source, 'giu');
const containedObject = new RegExp('(?:\\b' + contentPrefix.source +
  '){1,2}(?=(?:(?:the|my|our|this) )?§)', 'giu');
const draftAlone = /[只仅僅](?:需|需要|想)?(?:查看|看|用|使用|[阅閱]?[读讀]取?|[处處]理|根[据據]|[参參]考|考[虑慮])\s*¤|\b(?:(?:only|just) (?:want (?:you )?to )?(?:use|read|review|consider|look at)|(?:use|read|review|consider|look at) only) (?:the |my |this )?¤/iu;

// A selected attachment is sent in full. Stop before sending a conflicting request.
export function attachmentConflict(instruction: string, files: readonly AttachedSource[]) {
  if (!files.length) return false;
  const named = new Map<string,number>();
  const text = markFiles(instruction.replace(/[§¤]/gu, ' '), files, (name, quoted) => {
    if (!quoted && /^(?:正文|本文|본문|body|main text)$/iu.test(name)) return name;
    const key = name.toLowerCase();
    if (!named.has(key)) named.set(key,named.size+1);
    return ' §' + named.get(key) + '§ ';
  });
  const unquoted = uploadLimits(maskQuotedText(text).replace(/\b(?:not|don['’]t)\s+(?:only|just)\s+|(?:不要|[别別勿])只/giu, ''));
  // An inventory in another clause does not expand a request for a named file.
  if (files.length > 1 && named.size === files.length) {
    const lists = unquoted.replace(/(§\d+§)\s*[,、]\s*(?=(?:and\s+)?§\d+§)/giu, '$1 ');
    for (const clause of lists.split(/[,;:!?.。！？।؛؟\r\n]+|\b(?:but|however)\b|但是?|不[过過]/iu)) {
      if (!sourceLimited(clause)) continue;
      const selected = new Set<string>();
      let end = 0;
      for (const {0:label,index} of clause.matchAll(/§\d+§/gu)) {
        const between = clause.slice(end,index);
        if (end && (sourceLimited(between) || selected.has(label) && inputAction.test(between.trim()))) selected.clear();
        selected.add(label);
        end = index + label.length;
      }
      if (selected.size && selected.size < files.length) return true;
    }
  }
  const references = draftTerms(unquoted.replace(/§\d+§/gu, '§')).replace(/\s+/gu, ' ')
    .replace(attachedFile, '§').replace(currentFile, '¤').replace(draftReference, '¤')
    .replace(/《\s*§\s*》|§ (?:files?|documents?)\b|\bfiles?\b|文件(?!名)|檔案(?!名)|(?:任何|任意|所有|全部)文[档檔]|\b(?:any|all) documents?\b/giu, '§');
  const { marked: typed, conflict } = checkFormats(references, files);
  const marked = typed.replace(/(?<=\p{Script=Han}) (?=§)|(?<=§) (?=\p{Script=Han})/gu, '');
  if (conflict) return true;
  if (marked.split(/[,;!?.。！？।؛؟]+/u).some(clause=>!clause.includes('§') &&
    (draftAlone.test(clause) || /¤ only\s*$/iu.test(clause) && !wordPartRestricted(clause)))) return true;
  if (!marked.includes('§')) return false;

  const general = marked.replace(attachmentPosition, match => match.startsWith('§') ? '§' : '')
    .replace(/(?<=\p{Script=Han}) (?=§)/gu, '')
    .replace(/(?:[这這那](?:一?[份个個]|些)?|此|[该該])(?=§)/gu, '')
    .replace(/\b(?:that (?:selected )?|(?:currently )?selected )(?=§)/giu, '')
    .replace(/(?:其他|其它|其[余餘]|剩[余餘])的?\s*§|\b(?:any |all )?other §/giu, '§')
    .replace(/(?:任何|任意|所有|全部)(?:的)?\s*§|ال§(?:ات)?|§(?:я|е|й|и|а|ов)/giu, '§')
    .replace(/\b(?:these|those) (?=two |three |four |five )/giu, '')
    .replace(/\b(?:any|all|both|either|these|those|two|three|four|five|les|la|los|las|den|des|os|gli|le) (?:(?:of )?(?:my |the |our )?|archivos )§/giu, '§');
  // Attachments travel in full. Withholding a selection inside one excludes that file.
  const refusal = normalizeRefusals(general
    .replace(containedObject, '').replace(possessedObject, '§')
    .replace(/(?:\b(?:the|my|our|this) )?¤ (?:of|from|in|inside|within) (?:(?:the|my|our|this) )?§/giu, '§')
    .replace(/§\s*(?:[中内內里裡裏]面?)?的?¤/gu, '§'))
    .replace(/¤[和或、](?=§)|(?:(?:the|my|our|this) )?¤ (?:and|or) (?=(?:the )?§)/giu, '');
  if (withheldFile.some(rule => rule.test(refusal)) ||
    /(?:忽略|排除|跳[过過]|不含|不要|不包括|[别別勿])§|\b(?:without|ignore|exclude|omit|skip|except|not|no) (?:(?:the|my|our|this) )?§/iu.test(refusal)) return true;
  return files.length > 1 && sourceLimited(marked) &&
    (named.size > 0 && named.size < files.length || marked.search(attachmentPosition) !== -1 ||
      /\b(?:first|last|final|second|third|fourth|fifth)(?: one)?\s*(?=[,;!?.]|$)/iu.test(marked));
}

// Attachment-only requests also exclude selections, document metadata and earlier replies.
export function writingDocumentScope(instruction: string, allowParts: boolean, original = instruction) {
  // A short filename can mask a refusal or turn a limited request into a body request.
  const masked = original !== instruction;
  if (excludesDocument(instruction) || masked && excludesDocument(original)) return 'none';
  const { partsOnly, kinds } = requestedStoryScope(instruction);
  if (partsOnly) return allowParts && kinds.length ? 'parts' : 'none';
  return masked && requestedStoryScope(original).partsOnly ? 'none' : 'body';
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
