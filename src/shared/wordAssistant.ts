import { z } from 'zod';
import { wordSizePoints } from './wordSizes';

export function maskQuotedText(text: string) {
  return text.replace(/"[^"]*"|“[^“”]*”|„[^„“]*“|‘[^‘’]*’|(?<!\p{L})'[^']*'(?!\p{L})|«[^«»]*»|「[^「」]*」|『[^『』]*』|`[^`]*`/gu, '…');
}

export const storyNames = {
  header:/[页頁][眉首]|\bheaders?\b|en-têtes?|encabezado|kopfzeile|ヘッダー|머리글|cabeçalho|intestazion[ei]|верхн\p{L}* колонтитул\p{L}*|رأس الصفحة|शीर्षलेख|हेडर/iu,
  footer:/[页頁][脚腳尾](?![注註])|\bfooters?\b|pieds? de page|pies? de página|fußzeile|フッター|바닥글|rodapé|piè di pagina|нижн\p{L}* колонтитул\p{L}*|تذييل(?: الصفحة)?|पादलेख|फ़?ुटर/iu,
  footnote:/[脚腳][注註]|註腳|\bfootnotes?\b|notes? de bas(?: de page)?|notas? al pie|fußnoten?|각주|notas? de rodapé|not[ae] a piè(?: di pagina)?|сноск\p{L}*|حاشية(?: (?:ال)?سفلية)?|حواش(?:ي|ٍ)|फ़?ुटनोट|पादटिप्पण|catatan kaki/iu,
  endnote:/尾[注註]|章[节節]附[注註]|\bendnotes?\b|endnoten?|notes? de fin|notas? final|notas? al final(?=\s*(?:$|[,;.:?!#№(【[]|\d))|文末[脚腳][注註]|미주|notas? de fim|not[ae] di chiusura|концев\p{L}* сноск\p{L}*|एंडनोट|अंतिम नोट|अंतटिप्पण|catatan akhir/iu,
  comment:/批[注註]/u,
};

// Match the longer Arabic terms before either of their shorter part names.
export const arabicEndnotes = /(?:حاشية|حواش(?:ي|ٍ)) (?:ال)?ختامية|تعليق (?:ال)?ختامي/gu;
export const localComments = /commentaires?|comentarios?|kommentare?n?|コメント|메모|comentários?|comment[oi]\b|комментари\p{L}*|(?:ال)?تعليق(?:ات)?|(?<!पाद|अंत)टिप्पण(?:िय(?:ाँ?|ों?)|ी)?|komentar/giu;

export const partName = new RegExp([arabicEndnotes, localComments, /\bcomments?\b/, ...Object.values(storyNames)]
  .map(rule => rule.source).join('|'), 'giu');

// A bare list names the requested parts. A passing mention in prose does not.
export function namesOnly(names: string) {
  const rest = names.replace(/§(?:s|es|en|[иауые]|ов|ами|ों|ें)?/giu, '')
    .replace(/\b(?:and|or|the|my|our|all|document|page|please|et|de|y|und|e|di|pagina|dan)\b|[和或及与與]|الصفحة|(?:ال)?سفلية|و|の|と|및|과|와|и|और/giu, '');
  return !/[\p{L}\p{M}]/u.test(rest);
}

// Indonesian and Arabic put the ordinal after the part name.
const qualifiers: [number, RegExp, string, string][] = [
  [1, /premi[eè]re?|primer[ao]?|erste[nrs]?|primeir[ao]|prim[ao]|перв\p{L}*|पहल[ाीे]|最初の|첫 ?번째/u, 'pertama', 'الأولى'],
  [2, /deuxième|seconde?|segund[ao]|zweite[nrs]?|second[ao]|втор\p{L}*|दूसर[ाीे]|두 ?번째/u, 'kedua', 'الثانية'],
  [3, /troisième|tercer[ao]?|terceir[ao]|dritte[nrs]?|terz[ao]|трет\p{L}*|तीसर[ाीे]|세 ?번째/u, 'ketiga', 'الثالثة'],
  [4, /quatrième|cuart[ao]|quart[ao]|vierte[nrs]?|четв[её]рт\p{L}*|चौथ[ाीे]|네 ?번째/u, 'keempat', 'الرابعة'],
  [5, /cinquième|quint[ao]|fünfte[nrs]?|пят\p{L}*|पाँचव[ाीे]ं?|다섯 ?번째/u, 'kelima', 'الخامسة'],
  [6, /sixième|sext[ao]|sest[ao]|sechste[nrs]?|шест\p{L}*|छठ[ाीे]|여섯 ?번째/u, 'keenam', 'السادسة'],
  [7, /septième|s[ée]tim[ao]|séptim[ao]|settim[ao]|siebte[nrs]?|седьм\p{L}*|सातव[ाीे]ं?|일곱 ?번째/u, 'ketujuh', 'السابعة'],
  [8, /huitième|octav[ao]|oitav[ao]|ottav[ao]|achte[nrs]?|восьм\p{L}*|आठव[ाीे]ं?|여덟 ?번째/u, 'kedelapan', 'الثامنة'],
  [9, /neuvième|noven[ao]|non[ao]|neunte[nrs]?|девят\p{L}*|नौव[ाीे]ं?|아홉 ?번째/u, 'kesembilan', 'التاسعة'],
  [10, /dixième|d[ée]cim[ao]|zehnte[nrs]?|десят\p{L}*|दसव[ाीे]ं?|열 ?번째/u, 'kesepuluh', 'العاشرة'],
  [-1, /derni[eè]re?|[úu]ltim[ao]|letzte[nrs]?|последн\p{L}*|अंतिम|最後の|마지막/u, 'terakhir', 'الأخيرة'],
];
export const partOrdinals: [RegExp, number][] = qualifiers.map(([n,before,id,ar])=>[
  new RegExp('(?<![\\p{Script=Latin}\\p{Script=Cyrillic}])(?:'+before.source+')\\s*(?=§)|(?<=§)\\s*(?:'+id+'|(?:السفلية )?'+ar+')','iu'),n,
]);
partOrdinals.push([/(?:\p{L}{1,40}(?:ième|zehnte[nrs]?)|열\p{L}{0,8} ?번째)\s*(?=§)/iu,0]);

export const currentEastAsianDocument = /(?:(?:[当當]前|目前|[现現]在)(?:正在)?(?:打[开開]|[开開][启啟]|[编編][辑輯])?|打[开開]|[开開][启啟]|我?正在[编編][辑輯])的?(?:文[档檔稿件章]|稿件|檔案|[论論]文|[草初手原定]稿)|開いている文書|現在の文書|현재 문서|열려 있는 문서/u;
export const uploadedDocument = /(?:(?:我(?:[刚剛][刚剛]?)?)?上[传傳]|所附|附[加带帶])的?\s*(?:Word\s*)?(?:文[档檔件稿]|檔案)|(?:アップロードした|添付)(?:ファイル|文書)|(?:업로드한|첨부) (?:파일|문서)/iu;
const partSource = new RegExp('^(?:'+currentEastAsianDocument.source+'|附件|…)(?:\\s*…)?\\s*(?:[中里裡]面?)?(?:的|の|의)?\\s*','u');

// Canonicalize only locators attached to a part. An uncertain number
// becomes zero so it cannot turn a request for one item into "read all".
const units = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const tens = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const han = '零一二三四五六七八九';
const roman = 'IVXLCDM';
export function partIndex(label:string): number {
  if (/^\d+$/u.test(label)) return Number.isSafeInteger(Number(label)) ? Number(label) : 0;
  const n=label.replace(/[两兩]/gu,'二');
  if (n.length===1 && han.includes(n)) return han.indexOf(n);
  const chinese=/^([一二三四五六七八九]?)十([一二三四五六七八九]?)$/u.exec(n);
  if (chinese) return (han.indexOf(chinese[1]) || 1)*10+han.indexOf(chinese[2]);
  const [a,b,extra] = n.toLowerCase().split(/[ -]/u);
  if (units.includes(a) && b === undefined) return units.indexOf(a);
  if (tens.includes(a) && extra === undefined) {
    const unit = b === undefined ? 0 : units.indexOf(b);
    return unit >= 0 && unit < 10 ? 10 * (tens.indexOf(a) + 2) + unit : 0;
  }
  const numeral=n.toUpperCase();
  if (!/^(?=.)M{0,3}(?:CM|CD|D?C{0,3})(?:XC|XL|L?X{0,3})(?:IX|IV|V?I{0,3})$/u.test(numeral)) return 0;
  const values = [...numeral].map(letter=>[1,5,10,50,100,500,1000][roman.indexOf(letter)]);
  return values.reduce((total,value,i)=>total+(value<values[i+1] ? -value : value),0);
}

const numeral = '(?:\\p{Nd}+|[一二三四五六七八九十百千零〇两兩]+|(?:'+tens.join('|')+')(?:[ -](?:'+units.slice(1,10).join('|')+'))?(?![a-z])|(?:'+units.join('|')+'|[ivxlcdm]+)(?![a-z]))';
const partLabel = new RegExp(partName.source+'|[评評][论論]', 'giu');
const prefixIndex = new RegExp('(?:\\[ *('+numeral+') *\\]|【 *('+numeral+') *】|(?:#|\\bno\\.?) *('+numeral+')|(?<![a-z])([ivxlcdm]+))(?= *(?:'+partLabel.source+'))', 'giu');
// Only canonicalize locators attached to part names, never dates or numbers in the body.
const numberList = /\d+(?: *[、,和及与與至到] *\d+)*/u;
const beforePart = new RegExp('((?:'+partLabel.source+') *)?(?<![\\d年月日])(?:第 *)?('+numberList.source+')(?: *([号號])的? *(?='+partLabel.source+'))?','giu');
const afterPart = new RegExp('('+partLabel.source+') *(?:[中里裡]的?|的) *('+numberList.source+') *[条條个個则則]?(?=$|[。！？,.!?、和及与與])','giu');
const suffixIndex = new RegExp('('+partLabel.source+') *(?:の *(\\d+) *番目|(\\d+) *번)','giu');
// Keep explicit groups on opposite sides of "and" with their own part.
const nextGroup = new RegExp('((?:'+partLabel.source+') +#?\\d+(?: *(?:,|and\\b) *#?\\d+)*) +and +(#\\d+(?: *(?:,|and\\b|[-–—]|to\\b) *#\\d+)+) +('+partLabel.source+')','giu');
const rangeStart = new RegExp('('+partLabel.source+') +from +(?=(?:[#(\\[] *)?'+numeral+'(?: *[)\\]])? +(?:to|through)\\b)','giu');
const localNumber = /(?:nr\.?|num[ée]ro|número|رقم|नंबर|संख्या|nomor|(?:, *)?[编編][号號](?:[为為是]|:)?)/iu;
const unclearNumber = new RegExp('^ *'+localNumber.source,'iu');
const germanDocument = /im (?:(?:geöffneten|aktuellen|aktiven) )?Dokument\b/iu;
const numberToken = new RegExp(' *(?:(#|numbers?\\b|nos?\\b\\.?|numbered\\b|labelled\\b|labeled\\b|marked\\b|n°|№|'+localNumber.source+'|:) *)?(?:([\\[(【]) *)?('+numeral+')[号號]?(?: *([\\])】]))?', 'iuy');
const separator = / *(, *(?:and\b)?|and\b|[&、和及与與]|[-–—至到]|to\b|through\b)/iuy;
const markers = ['[]','()','【】'];
const nextPart = new RegExp('^ *(?:(?:st|nd|rd|th) +)?(?:'+partLabel.source+')','iu');

function normalizePartIndices(text:string) {
  text = text.replace(/[٠-٩۰-۹०-९]/gu,digit=>String(digit.charCodeAt(0)-(digit<'۰' ? 0x660 : digit<'०' ? 0x6f0 : 0x966)))
    .replace(/第 *\(([一二三四五六七八九十百千零〇两兩\d]+)\) *(?=[条條个個则則])/gu,'第$1')
    .replace(/(第\s*[一二三四五六七八九十百千零〇两兩\d]+\s*)[号號处處项項]/gu,'$1条')
    .replace(/:\s*(?=第[一二三四五六七八九十百千零〇两兩\d])/gu,'')
    .replace(new RegExp('(?:[编編序][号號]|[标標][记記])(?:[为為是]|:)? *('+numeral+') *的? *(?='+partLabel.source+')','giu'),
      (_,label)=>'第'+partIndex(label)+'条')
    .replace(new RegExp('('+partLabel.source+') *([【(]) *((?:倒[数數])?第 *[一二三四五六七八九十百千零〇两兩\\d]+ *[条條个個则則]?) *([】)])','giu'),
      (_,name,left,label,right)=>name+(markers.includes(left+right) ? label : ' 0'))
    .replace(beforePart,(raw,name,list,numbered)=>{
      if (!numbered) return raw;
      // A suffix list before a numbered second part ends at the conjunction.
      const split = name && (/^(.*)([和及与與])([^和及与與]+)$/u.exec(list) ?? /^(.*)([、,])([^、,]+)$/u.exec(list));
      return split ? name+split[1]+split[2]+'第'+split[3]+'条' : (name ?? '')+'第'+list+'条';
    })
    .replace(afterPart,'$1 $2')
    .replace(suffixIndex,'$1 $2$3')
    .replace(rangeStart,'$1 ')
    .replace(nextGroup,'$1 and $3 $2')
    .replace(prefixIndex,(raw,a,b,c,d)=>d && d!==d.toUpperCase() ? raw : '#'+partIndex(a ?? b ?? c ?? d));
  let start=0, result='';
  for (const name of text.matchAll(partLabel)) {
    const at=name.index+name[0].length;
    let position=at, end=at, closing='', list='', join=' ';
    for (;;) {
      numberToken.lastIndex=position;
      const token=numberToken.exec(text);
      if (!token) {
        if (/^ *(?:#|№|numbers?\b|nos?\.|(?:numbered|labelled|labeled|marked)\b|[【[(]|[+-]\s*\d|…)/iu.test(text.slice(position)) || unclearNumber.test(text.slice(position)) || join==='-') list=' 0';
        break;
      }
      const [,marker,left,value,right]=token;
      const next=numberToken.lastIndex;
      // German "im Dokument" is a location, not a Roman numeral.
      if (!left && !marker && value.toLowerCase()==='im' && germanDocument.exec(text.slice(position).trimStart())?.index===0) break;
      if (value === 'I' && !left && !marker && /^\s+(?!(?:and|to|through|or|only|please)\b)[a-z]/iu.test(text.slice(next))) {
        list=' 0';
        break;
      }
      if (value==='一' && /^[词詞]/u.test(text.slice(next)) || list && nextPart.test(text.slice(next))) break;
      // Leave ordinary numbered-list markers to the clause parser.
      if (!list && !left && !marker && /^\d+$/u.test(value) && (!right || right===')') &&
          /[.)]\s*$/u.test(text.slice(Math.max(0,name.index-5),name.index)) && (right || text[next]==='.')) break;
      if (left && closing || right && (left ? !markers.includes(left+right) : right!==closing) ||
          /^(?:[a-z]|\.\d|\s+hundred\b)/iu.test(text.slice(next))) { list=' 0'; break; }
      if (left) closing=markers.find(pair=>pair[0]===left)![1];
      if (right) closing='';
      list+=join+partIndex(value);
      end=next;
      separator.lastIndex=next;
      const bridge=separator.exec(text);
      if (!bridge) {
        if (/^ *(?:or\b|或)/iu.test(text.slice(next))) list=' 0';
        break;
      }
      join=/^(?:[-–—至到]|to|through)$/iu.test(bridge[1]) ? '-' : ',';
      position=separator.lastIndex;
    }
    if (!list) continue;
    result+=text.slice(start,at)+(closing ? ' 0' : list);
    start=end;
  }
  return result+text.slice(start);
}

export function expandPartNumbers(text:string) {
  return normalizePartIndices(text).replace(/(?<![一二三四五六七八九十百千零〇\d])([一二三四五六七八九十百千零〇\d]+)\s*(?:番目の|つ目の)/gu,'第$1')
    .replace(/([首末])(?=[条條个個則则])/gu, value=>value==='首' ? '第一' : '最后一')
    .replace(/第\s*[一二三四五六七八九十百千零〇两兩\d]+(?:\s*[、,和及与與至到]\s*[一二三四五六七八九十百千零〇两兩\d]+)+/gu,
      list=>list.replace(/[、,和及与與至到]/gu, join=>join+'第'));
}

// A limit narrows an existing request. It does not authorize a part or an edit.
const partLimit = /(?<![\p{L}\p{M}])(?:only|just|nur|seulement|uniquement|s[oó]lo|solamente|apenas|só|somente|soltanto|только|лишь|فقط|केवल|सिर्फ़?|hanya|saja)(?![\p{L}\p{M}])|[只仅僅](?:需要|需|要|限[于於]?)?|だけ|のみ|만(?:을|를)?/giu;
export function withoutPartLimit(text:string) {
  const plain = text.replace(partLimit,'');
  return plain===text ? text : plain.replace(/\s+/gu,' ').trim();
}

export const wordBodyName = /正文|本文(?![档檔件章稿])|본문|\b(?:the )?(?:body|main text)\b|le corps(?: du texte)?|el cuerpo(?: del texto)?|den Haupttext|o corpo(?: do texto)?|il corpo(?: del testo)?|основной текст|المتن|मुख्य पाठ|\bisi(?: utama)?\b/iu;
const listJoin = /(?:[和及与與、과와とو]|\b(?:and|et|y|und|e|dan)\b|и|और)/;
const bodyInList = new RegExp('('+wordBodyName.source+')\\s*'+listJoin.source+'|'+listJoin.source+'\\s*(?:'+wordBodyName.source+')','iu');

// A mention within a condition, e.g. "notes about the body and title",
// is not a request for the document body.
export function listsWordBody(names:string) {
  const match = bodyInList.exec(names);
  if (!match) return false;
  const before = names.slice(0,match.index);
  const after = names.slice(match.index+match[0].length);
  if (match[1]) return !before.includes('§') && after.includes('§');
  const last = before.lastIndexOf('§');
  return last>=0 && namesOnly(before.slice(last)) && (!after.includes('§') || namesOnly(after));
}

// A location, demonstrative or condition cannot be resolved by reference order.
// Keep the part marker so the same phrases remain recognizable as reading tasks.
export function withoutPartConditions(text:string) {
  return text
    .replace(/(?:第\s*[一二三四五六七八九十百千零〇两兩\d]+\s*|最[后後][一二三四五六七八九十两兩几幾\d]*|[首末这這那该該此上下]一?)[页頁章节節段行句][^,;。§和及与與、]{0,24}(?=§)/gu,'')
    .replace(/(?:[上下]面|引言|[结結][论論]|附[录錄]|章[节節]|(?:[这這那该該此]|第[一二三四五六七八九十\d]+)?[张張个個]?(?:[图圖表]格?)\s*[一二三四五六七八九十\d]*)(?:[下上中]方?|[里裡]|末尾)?的?\s*(?=§)/gu,'')
    .replace(/(?:[这這那该該此](?:一?[条條个個則则])?|[上下]一?[条條个個則则]|(?:第[\d一二三四五六七八九十]+[条條个個則则]|包?含|提[及到]|[关關][于於]|[带帶]有?)[^,;。§和及与與、至到]{1,32})\s*(?=§)/gu,'')
    .replace(/§[中里裡](?:有|包?含|提[及到]|[带帶]有)[^,;。§并並再]{1,32}$/gu,'§')
    .replace(/\b(?:this|that|these|those|previous|next|selected|current|first[- ]mentioned|last[- ]mentioned|(?!(?:the|a|read) )[\w-]+[ -](?:page|chapter|section|paragraph|sentence|line|table|figure)(?:['’]s)?)\s+(?=§)/giu,'')
    .replace(/§\s+(?:(?:on|of|in|from|for|under|below|above|after|before|at the (?:top|bottom|end|start) of)\s+(?:the\s+)?(?:[\w-]+\s+)?(?:page|chapter|section|paragraph|sentence|line|introduction|conclusion|appendix|table|figure)s?\b(?: +[\w-]+)?|(?:that|which|mentioning|containing|about|with|by|referring|corresponding|you)\b)/giu,'§');
}

const localExclusions = [
  /本[地机機]|[本此][裝装]置|[设設][备備]上|敏感|私密|[机機]密|(?:留|存).{0,8}(?:[电電][脑腦]|手[机機])|パソコン|端末|ローカル|컴퓨터에|기기에|기기 내|로컬/u,
  /\b(?:locally|localement|localmente|lokal|on (?:my|this|the) (?:device|computer|machine|laptop|phone|tablet)|sur (?:mon|cet) (?:appareil|ordinateur)|en (?:mi|este) (?:dispositivo|ordenador|computador)|auf (?:meinem|diesem) (?:Gerät|Computer)|neste dispositivo|no meu computador|su questo dispositivo|sul mio computer|di perangkat ini|di komputer saya)\b/iu,
  /локально|на (?:моём |моем |этом )?(?:устройстве|компьютере)|على حاسوبي|कंप्यूटर पर|محلي(?:ًا|ا)?|على (?:هذا )?(?:ال)?جهاز|स्थानीय|डिवाइस पर/iu,
];

export function wordPartLocal(text:string) {
  return localExclusions.some(rule=>rule.test(text));
}

const restrictions = [
  /不(?!同|一致)|[无無]需|(?<![特分区區错錯])[别別]|勿|忽略|省[略去]|[过過][滤濾]掉|[以之]外|跳[过過]|略[过過去]|避[开開]|排除|禁止|除外|除了|保密|[隐隱]私/u,
  /\b(?:no(?!\s+(?:cabeçalho|rodapé|comentário))|not|neither|nor|either(?=\s*$)|off[ -]limits|never|cannot|[a-z]+n['’]t|without|ignor\p{L}*|exclud\p{L}*|skip|omit\p{L}*|except\p{L}*|leave|avoid|private|sensitive|confidential|untouched|unchanged|disregard\w*|refrain\s+from|apart from|nothing from|minus)\b/iu,
  /\b(?:nicht|kein\w*|ohne|auslassen|sans|pas|sauf|sin|salvo|non|senza|evita|sem|exceto|jangan|kecuali|tanpa|abaikan|lewati)\b|não\b|exclu[ir]\p{L}*|esclud\p{L}*|überspring\p{L}*/iu,
  /(?<!\p{L})(?:не|без|кроме|исключ\p{L}*|игнорир\p{L}*|пропуст\p{L}*|لا|دون|بدون|تجاهل|باستثناء|استبعد|न|नहीं|मत|बिना|छोड़\p{L}*)(?![\p{L}\p{M}])/iu,
  /除[いきく外]|無視|せず|ない|ません|そのまま|제외|무시|빼고|말[고아]|마세요|않/u,
];

export function wordPartRestricted(text:string) {
  return restrictions.some(rule=>rule.test(text));
}

const body = '(?:'+wordBodyName.source+')';
const omitEnglish = /\b(?:(?:do not|don['’]t|never) (?:send|share|include|read|show|check|inspect|review)|without|not|exclude|ignore|omit|skip) /;
const omitChinese = /(?:不要|[别別勿]|不)(?:[发發]送?|分享|包?含|[阅閱]?[读讀]取?|[显顯]示|[检檢]?查|查看|看|涉及)|排除|忽略|跳[过過]/;
export const omitWordBody = new RegExp('(?:'+omitEnglish.source+'|'+omitChinese.source+')'+body+
  '|(?:(?:\\bno |不要)'+body+'|'+body+'(?:'+omitChinese.source+')|\\bleave '+body+' out)(?=\\s*(?:[,;!?.。！？।؛؟]|$))','iu');

// Treat a list of requested parts as read-only unless another task follows.
const readParts = [
  /^(?:(?:could|can|would) you )?(?:please )?(?:read|show(?: me)?|list|display|extract|summari[sz]e|check|review|inspect) /iu,
  /^(?:[请請]你?)?(?:[帮幫](?:忙|我)|[给給]我)?(?:(?:[检檢]查|查[看阅閱]|[阅閱][读讀]|[读讀]取?)附件[,。.;]?\s*[请請]?)?[阅閱]?[读讀](?:取|一下)?(?:其中|里面|裡面)?的?/u,
  /^(?:[请請]你?)?(?:[帮幫](?:忙|我)|[给給]我)?(?:看看|看一下|看|查看|[显顯]示|列出|[总總][结結]|概括|提取|[检檢]查|[审審][阅閱])/u,
  /^(?:lis|lisez|lire|lee|leer|lies|leia|leggi|baca|прочитай(?:те)?|اقرأ) /iu,
  /(?:を?読んで(?:ください)?|[을를]? ?읽어 ?(?:줘|주세요)| (?:को )?पढ़ें| lesen)$/iu,
  /^in (?:the|this|my) (?:attached (?:word )?(?:document|file)|attachment),? (?:please )?read /iu,
];

const documentSuffix = new RegExp('\\s+(?:'+germanDocument.source+
  '|du (?:fichier|document) (?:joint|téléversé)|del (?:archivo|documento) (?:que subí|subido)|der hochgeladenen Datei'+
  '|do arquivo enviado|del file caricato|в загруженном файле|في الملف المرفوع|dalam (?:berkas|dokumen) yang saya unggah'+
  '|du document (?:ouvert|actuel)|del documento (?:abierto|aperto|actual)|do documento (?:aberto|atual)'+
  '|dalam dokumen (?:yang sedang )?(?:terbuka|aktif)|в (?:открытом|текущем) документе|في المستند (?:المفتوح|الحالي))$', 'iu');

export function partReading(sentence: string, includeBody=false) {
  if (omitWordBody.test(sentence)) sentence = sentence.replace(omitWordBody, '').replace(/^[,。.!?\s]+|[,。.!?\s]+$/gu, '');
  const plain = withoutPartLimit(sentence);
  const limited = plain!==sentence;
  sentence = plain.replaceAll('§', ' ').replace(uploadedDocument,'附件');
  if (includeBody) sentence = sentence.replace(wordBodyName,'§');
  const verb = readParts.find(rule => rule.test(sentence));
  if (!verb && !limited) return;
  const object = (verb ? sentence.replace(verb,'') : sentence).replace(bodyInList,'')
    .replace(/^(?:(?:le|les|la|el|los|las|die|den|o|os|an?|as|il|i) |l['’]|ال)/iu,'')
    .replace(/^(?:(?:the )?following|以下(?:[内內]容)?)\s*:\s*/iu,'')
    .replace(/\s+(?:from (?:the )?end|(?:in|of|from) (?:this|my|the) (?:(?:current|open|active|Word) )?(?:document|file|draft|paper))$/iu,'')
    .replace(documentSuffix,'')
    .replace(/^(?:(?:खुले|वर्तमान) दस्तावेज़|अपलोड की गई फ़ाइल) (?:के|का|की) /u,'');
  let names = withoutPartConditions(expandPartNumbers(object).replace(partName, '§'))
    .replace(/§的[内內]容/gu,'§')
    .replace(/\b[a-z]+(?=\s+§)/giu, word=>units.includes(word.toLowerCase()) || tens.includes(word.toLowerCase()) ? '' : word)
    .replace(/§\s*(?:[中里裡]的?|的)?(?:最?[前后後]|末)[一二三四五六七八九十两兩几幾\d]+[条條个個則则]/gu, '§')
    .replace(/\b(?:first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|last|final|penultimate|\d+(?:st|nd|rd|th))(?:[ -]to[ -]last)?\s*(?=§|,|\band\b)/giu,'')
    .replace(/\d+\s*번째\s*(?=§)/gu, '')
    .replace(/§\s*(?:[中里裡]的?|的)(?=第|倒[数數]第|最[后後]一)/gu,'§')
    .replace(/(?:(?:倒[数數])?第\s*[一二三四五六七八九十百千零〇两兩\d]+|最后一|最後一)\s*[条條个個则則]?\s*(?:[至到](?=第)|(?=§|[和或及与與、,]|$))/gu, '')
    .replace(/[前后後]?[一二三四五六七八九十两兩几幾\d]+[条條个個則则](?=§)/gu,'');
  for (const [qualifier] of partOrdinals) names = names.replace(qualifier, '');
  if (names.includes('§') && namesOnly(names)) return 'plain';
  const located = maskQuotedText(names.trim()).replace(/《[^《》]+》|^[^,;。!?《》]{1,200}\.doc[xm]?\b/giu,'…')
    .replace(partSource,'');
  if (located.includes('§')) return namesOnly(located) ? 'plain' : 'qualified';
}

// Strip a clear restriction on other text, never a condition on the requested part.
const remainder = /(?:其[他它余餘]|剩下)的?(?:[内內]容|部分|文字|信息|[资資]料)?/u;
const withhold = /[请請]?(?:不要|[别別勿]|禁止|不)(?:[发發]送?|[读讀]取?|分享|上?[传傳]|[显顯]示|提供|包含)/u;
const otherText = [
  new RegExp('^'+remainder.source+'(?:都|一律)?(?:'+withhold.source+'|[请請]?保密|留在本[机機地])$','u'),
  new RegExp('^'+withhold.source+'(?:'+remainder.source+'|正文)$','u'),
  /^[请請]?(?:不要|[别別勿])把其[他它余餘][内內]容[发發]出去$|^[仅僅]此而已$/u,
  /^(?:nothing else|no other (?:content|text|parts?)|(?:please )?keep the rest private)$/iu,
  /^(?:please )?(?:(?:never|do not|don['’]t) (?:send|share|include|read|upload)|without|avoid (?:sharing|sending|exposing)|omit|exclude) (?:anything else|the (?:rest|remainder|body)|(?:(?:all|any) )?other (?:content|text|parts?))$/iu,
  /^(?:他の(?:内容|部分)を(?:送ら|含め|読ま)ないで(?:ください)?|다른 (?:내용|부분)은 (?:보내|포함하|읽)지 마세요)$/u,
  /^(?:ne (?:partage|partagez|transmets|transmettez) pas le reste|no (?:envíes|envíe|incluyas|incluya) nada más|(?:schicke?|sende?) nichts anderes(?: mit)?|não (?:envie|inclua) mais nada|non (?:inviare|includere) altro)$/iu,
  /^(?:не (?:отправляй|отправляйте|включай|включайте) остальное|لا (?:ترسل|تشارك) أي شيء آخر|और कुछ मत भेजें|jangan (?:kirim|sertakan) yang lain)$/iu,
];

export function limitedPartReading(text:string) {
  const plain = withoutPartLimit(text);
  return plain!==text && readParts.some(rule=>rule.test(plain));
}

export function withoutPartRemainder(text:string) {
  const request = text.trimEnd().replace(/[。.!?؟।]$/u,'');
  let boundary;
  for (const match of request.matchAll(/[,、،并並—。.!?؟।;؛\n]|\band\b/giu)) boundary=match;
  if (!boundary) return text;
  const suffix = request.slice(boundary.index+boundary[0].length).trim();
  if (!otherText.some(rule=>rule.test(suffix))) return text;
  const lead = request.slice(0,boundary.index).trim();
  return !wordPartRestricted(lead) && !wordBodyName.test(lead) && partReading(lead)==='plain' ? lead : text;
}

export function readingWordParts(request: string) {
  const sentence = withoutPartRemainder(request).replace(/\s+/gu,' ').replace(/[。.!?؟।]$/u,'').trimEnd();
  const checkAttachment = /^(?:please )?(?:check|inspect|review) (?:the|my|this) (?:attachment|upload|(?:attached|uploaded) (?:file|document))[,.;!]\s*/iu;
  if (checkAttachment.test(sentence) && partReading(sentence.replace(checkAttachment,''))==='plain') return true;
  if (partReading(sentence)==='plain') return true;
  if (!wordBodyName.test(sentence)) return false;
  const requests = sentence.split(/[,。.!?;؛؟।]+/u).map(request=>request.trim());
  return requests.length>1 && requests.some(request=>partReading(request)==='plain')
    && requests.every(request=>partReading(request,true)==='plain' || wordBodyName.test(request) && (wordPartRestricted(request) || wordPartLocal(request)));
}

// The wire format uses points, except for page dimensions (cm) and multiple line spacing.
const pt = z.number().min(-1584).max(1584);
const space = z.number().min(0).max(1584);
const flag = z.boolean().optional();
export const highlightColors = ['none','black','blue','cyan','green','magenta','red','yellow','white',
  'darkBlue','darkCyan','darkGreen','darkMagenta','darkRed','darkYellow','darkGray','lightGray'] as const;
export const paragraphFlags = ['keepNext','keepLines','pageBreakBefore','widowControl','contextualSpacing'] as const;
const character = {
  font: z.string().trim().min(1).max(128).regex(/^[\p{L}\p{M}\p{N} ._()+-]+$/u).optional(),
  size: z.preprocess(wordSizePoints, z.number().min(1).max(1638).refine(value => Number.isInteger(value * 2))).optional(),
  bold: flag, italic: flag, underline: flag, strike: flag,
  color: z.string().regex(/^(?:#?[0-9a-fA-F]{6}|auto)$/).transform(value=>value==='auto' ? value : value.replace('#','').toUpperCase()).optional(),
  highlight: z.enum(highlightColors).optional(),
  script: z.enum(['baseline','superscript','subscript']).optional(),
};
const paragraph = {
  style: z.string().trim().min(1).max(128).optional(),
  align: z.enum(['left','center','right','justify']).optional(),
  direction: z.enum(['ltr','rtl']).optional(),
  lineSpacing: z.number().positive().max(1584).optional(),
  lineRule: z.enum(['multiple','exact','atLeast']).optional(),
  spaceBefore: space.optional(), spaceAfter: space.optional(),
  leftIndent: pt.optional(), rightIndent: pt.optional(), firstLineIndent: pt.optional(),
  keepNext: flag, keepLines: flag, pageBreakBefore: flag, widowControl: flag, contextualSpacing: flag,
};
const style = { ...character, ...paragraph };
const number = z.int().positive();
const cm = z.number().nonnegative().max(55.88);
const page = z.strictObject({
  width: cm.positive().optional(), height: cm.positive().optional(),
  orientation:z.enum(['landscape','portrait']).optional(),
  top:cm.optional(), right:cm.optional(), bottom:cm.optional(), left:cm.optional(),
}).refine(value => Object.keys(value).length > 0 && (value.width === undefined) === (value.height === undefined));
function validLine(value:{lineRule?:string;lineSpacing?:number}) {
  if (value.lineSpacing === undefined) return !value.lineRule;
  return value.lineRule && value.lineRule !== 'multiple' ? value.lineSpacing >= 0.05 : value.lineSpacing >= 0.1 && value.lineSpacing <= 20;
}
const region = z.strictObject({
  from:number, to:number.optional(), quote:z.string().min(1).max(5000).optional(), ...style,
}).refine(row => validLine(row) && (row.to ?? row.from) >= row.from && Object.keys(style).some(key=>key in row)
  && (!row.quote || (row.to ?? row.from) === row.from && !Object.keys(paragraph).some(key=>key in row)));
export const writingFormat = z.strictObject({
  ...style, page:page.optional(), paragraphs:z.array(region).min(1).max(200).optional(),
}).refine(value => validLine(value) && Object.values(value).some(item => item !== undefined));
export type WritingFormat = z.infer<typeof writingFormat>;
export type WordStyle = Omit<WritingFormat, 'page'|'paragraphs'>;
export const wordPatches = z.array(z.strictObject({
  target:z.string().regex(/^(?:p[1-9]\d*|(?:header|footer|footnote|endnote|comment)\d+\.[1-9]\d*)$/),
  before:z.string().min(1).max(16000), after:z.string().max(16000),
})).min(1).max(80);
export type WordPatches = z.infer<typeof wordPatches>;

// Resolve against the original text. Replacements can contain another
// quoted phrase and must not move subsequent matches.
export function editRanges(text:string,changes:readonly {before:string;after:string}[]) {
  const ranges = changes.map(({before,after})=>{
    const start=text.indexOf(before);
    return {start,end:start+before.length,after};
  });
  if (changes.some(({before,after},i)=>/[\uD800-\uDFFF]/u.test(after) || !uniqueQuote(text,before,ranges[i].start))) return;
  ranges.sort((a,b)=>a.start-b.start);
  if (ranges.some(({start},i)=>i>0 && start<ranges[i-1].end)) return;
  return ranges;
}

export function groupWordEdits(patches:WordPatches) {
  const groups = new Map<string,WordPatches>();
  for (const patch of patches) {
    const group = groups.get(patch.target);
    if (group) group.push(patch);
    else groups.set(patch.target,[patch]);
  }
  return groups;
}

export type WordTargets = {
  partsOnly?:boolean;
  count:number;
  paragraphs?: {n:number; text?:string; target?:string}[];
  styles?:string[];
  page?:unknown;
  parts?:{target?:string;text:string}[];
};

export function formatFields(input: unknown): unknown {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return input;
  const fields = { ...input } as Record<string, unknown>;
  const aliases = {
    fontFamily:'font', fontSize:'size', fontSizePt:'size', alignment:'align', textAlign:'align', fontColor:'color',
    spaceBeforePt:'spaceBefore', spaceAfterPt:'spaceAfter', spacingBefore:'spaceBefore', spacingAfter:'spaceAfter',
    indentLeft:'leftIndent', indentRight:'rightIndent', firstLine:'firstLineIndent', paragraph:'from', styleId:'style',
    startParagraph:'from', endParagraph:'to', lineSpacingRule:'lineRule', paragraphSpacingBefore:'spaceBefore',
    paragraphSpacingAfter:'spaceAfter', firstLineIndentPt:'firstLineIndent', strikethrough:'strike',
  };
  for (const [alias,key] of Object.entries(aliases)) {
    if (alias in fields && !(key in fields)) {
      fields[key] = fields[alias];
      delete fields[alias];
    }
  }
  if (fields.align === 'both' || fields.align === 'justified') fields.align = 'justify';
  if (fields.align === 'centre') fields.align = 'center';
  const spacing = fields.lineSpacing;
  if (spacing && typeof spacing === 'object' && !Array.isArray(spacing) && 'value' in spacing && 'rule' in spacing
    && !('lineRule' in fields) && Object.keys(spacing).length === 2) {
    fields.lineSpacing = spacing.value;
    fields.lineRule = spacing.rule;
  }
  if (fields.page && typeof fields.page==='object' && !Array.isArray(fields.page)) {
    const page = {...fields.page} as Record<string,unknown>;
    for (const key of ['width','height','left','top','right','bottom']) {
      const value = page[key];
      if (typeof value!=='string') continue;
      const parsed = /^(\d+(?:[.,]\d+)?)\s*(cm|厘米|公分|mm|毫米|in|英寸)?$/i.exec(value.trim());
      if (parsed) page[key]=Number(parsed[1].replace(',','.')) *
        (/^(mm|毫米)$/i.test(parsed[2]) ? .1 : /^(in|英寸)$/i.test(parsed[2]) ? 2.54 : 1);
    }
    fields.page=page;
  }
  for (const key of ['spaceBefore','spaceAfter','leftIndent','rightIndent','firstLineIndent','lineSpacing']) {
    const value = fields[key];
    if (typeof value !== 'string') continue;
    const parsed = /^(-?\d+(?:[.,]\d+)?)\s*(pt|磅|倍|x|cm|厘米|in|英寸)?$/i.exec(value.trim());
    if (!parsed) continue;
    const unit = parsed[2]?.toLowerCase();
    if (unit && (key === 'lineSpacing' && (!fields.lineRule || fields.lineRule === 'multiple')) !== ['倍','x'].includes(unit)) continue;
    fields[key] = Number(parsed[1].replace(',','.')) * (unit==='cm' || unit==='厘米' ? 72/2.54 : unit==='in' || unit==='英寸' ? 72 : 1);
  }
  if (Array.isArray(fields.paragraphs)) fields.paragraphs = fields.paragraphs.map(row => {
    if (row && typeof row === 'object' && 'paragraphs' in row) return row;
    return formatFields(row);
  });
  return fields;
}

// The server can advertise targets, but the client checks the exact snapshot
// that was actually sent, including the limits of any selected passage.
export function checkWordTargets(layout: WordTargets | undefined, format?: WritingFormat, patches?: WordPatches, selected = false) {
  if (format?.page && (selected || !layout?.page)) throw Error('SCOPE');
  const checkStyle = (style?: string) => {
    if (style && !layout?.styles?.includes(style)) throw Error('WRITING_STYLE');
  };
  checkStyle(format?.style);
  const rows = layout?.paragraphs ?? [];
  const byNumber = new Map(rows.map(row=>[row.n,row]));
  for (const {from,to=from,quote,style} of format?.paragraphs ?? []) {
    if (to-from>=rows.length || to>(layout?.count ?? 0)) throw Error('WRITING_STYLE');
    for (let n=from;n<=to;n++) if (!byNumber.has(n)) throw Error('WRITING_STYLE');
    checkStyle(style);
    if (quote) {
      const text = byNumber.get(from)?.text;
      if (!text || !uniqueQuote(text,quote)) throw Error('WRITING_STYLE');
    }
  }
  if (patches) {
    if (!layout || selected) throw Error('SCOPE');
    const targets = new Map([...rows,...(layout.parts ?? [])].map(row => [row.target,row.text]));
    for (const [target,changes] of groupWordEdits(patches)) {
      const text = targets.get(target);
      if (!text || !editRanges(text,changes) || changes.some(row=>/[^\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/u.test(row.after))) throw Error('WRITING_PATCH');
    }
  }
}

export function uniqueQuote(text:string,quote:string,index=text.indexOf(quote)) {
  return !!quote && !/[\uD800-\uDFFF]/u.test(quote) && index >= 0 && text.indexOf(quote,index+1) < 0;
}
