// Family names for documents, not an inventory of the device. The first name
// is written to Word. Other names make the same family searchable locally.
type Family = string | [string, ...string[]];

const frequent = ['Arial', 'Times New Roman', 'Calibri', 'Aptos', 'Cambria', 'Georgia', 'Helvetica', 'Courier New'];
const simplified: Family[] = [
  ['SimSun', '宋体', '宋體'], ['Microsoft YaHei', '微软雅黑', '微軟雅黑'], ['SimHei', '黑体', '黑體'],
  ['KaiTi', '楷体', '楷體'], ['FangSong', '仿宋'], ['PingFang SC', '苹方', '苹方-简', '蘋方-簡'],
  ['Songti SC', '宋体-简', '宋體-簡'], ['Kaiti SC', '楷体-简', '楷體-簡'],
];
const traditional: Family[] = [
  ['Microsoft JhengHei', '微軟正黑體', '微软正黑体'], ['PMingLiU', '新細明體', '新细明体'],
  ['MingLiU', '細明體', '细明体'], ['DFKai-SB', '標楷體', '标楷体'],
  ['PingFang TC', '蘋方', '蘋方-繁', '苹方-繁'], ['PingFang HK', '蘋方-港', '苹方-港'],
  ['Songti TC', '宋體-繁', '宋体-繁'], ['Kaiti TC', '楷體-繁', '楷体-繁'],
];
const regional: Record<string, Family[]> = {
  zh: [
    ['Microsoft YaHei UI', '微软雅黑 UI'], ['Microsoft JhengHei UI', '微軟正黑體 UI'],
    ['NSimSun', '新宋体', '新宋體'], 'SimSun-ExtB', 'MingLiU-ExtB', 'MingLiU_HKSCS',
    ['DengXian', '等线', '等線'], ['YouYuan', '幼圆'], ['LiSu', '隶书'],
    ['KaiTi_GB2312', '楷体_GB2312'], ['FangSong_GB2312', '仿宋_GB2312'],
    ['STSong', '华文宋体'], ['STKaiti', '华文楷体'], ['STFangsong', '华文仿宋'],
    ['STHeiti', '华文黑体'], ['STXihei', '华文细黑'], ['STZhongsong', '华文中宋'],
    ['STHupo', '华文琥珀'], ['STLiti', '华文隶书'], ['STXingkai', '华文行楷'], ['STXinwei', '华文新魏'],
    ['FZShuTi', '方正舒体'], ['FZYaoti', '方正姚体'], ['Heiti SC', '黑体-简'], ['Heiti TC', '黑體-繁'],
    ['Hiragino Sans GB', '冬青黑体简体中文'], ['Yuanti SC', '圆体-简'], ['Yuanti TC', '圓體-繁'],
    ['Source Han Sans SC', '思源黑体'], ['Source Han Serif SC', '思源宋体'],
    ['Source Han Sans TC', '思源黑體'], ['Source Han Serif TC', '思源宋體'],
    'Noto Sans SC', 'Noto Serif SC', 'Noto Sans TC', 'Noto Serif TC', 'Noto Sans HK', 'Noto Serif HK',
    'Noto Sans CJK SC', 'Noto Serif CJK SC', 'Noto Sans CJK TC', 'Noto Serif CJK TC', 'Noto Sans CJK HK',
    'Noto Serif CJK HK', 'WenQuanYi Micro Hei', 'WenQuanYi Zen Hei',
  ],
  ja: [
    ['Yu Gothic', '游ゴシック'], 'Yu Gothic UI', ['Yu Mincho', '游明朝'], ['Meiryo', 'メイリオ'], 'Meiryo UI',
    ['MS Gothic', 'ＭＳ ゴシック'], ['MS PGothic', 'ＭＳ Ｐゴシック'], ['MS Mincho', 'ＭＳ 明朝'],
    ['MS PMincho', 'ＭＳ Ｐ明朝'], 'MS UI Gothic', ['Hiragino Sans', 'ヒラギノ角ゴシック'],
    ['Hiragino Kaku Gothic ProN', 'ヒラギノ角ゴ ProN'], ['Hiragino Mincho ProN', 'ヒラギノ明朝 ProN'],
    'Hiragino Maru Gothic ProN', 'Noto Sans JP', 'Noto Serif JP', 'Noto Sans CJK JP', 'Noto Serif CJK JP',
    'Source Han Sans', 'Source Han Serif', 'IPAexGothic', 'IPAexMincho',
  ],
  ko: [
    ['Malgun Gothic', '맑은 고딕'], ['Apple SD Gothic Neo', '애플 SD 산돌고딕 Neo'],
    ['Gulim', '굴림'], ['GulimChe', '굴림체'], ['Dotum', '돋움'], ['DotumChe', '돋움체'],
    ['Batang', '바탕'], ['BatangChe', '바탕체'], ['Gungsuh', '궁서'], ['GungsuhChe', '궁서체'],
    ['NanumGothic', '나눔고딕'], ['NanumMyeongjo', '나눔명조'], 'AppleGothic', 'AppleMyungjo',
    'Noto Sans KR', 'Noto Serif KR', 'Noto Sans CJK KR', 'Noto Serif CJK KR',
  ],
  ar: [
    'Geeza Pro', 'Traditional Arabic', 'Arabic Typesetting', 'Simplified Arabic', 'Simplified Arabic Fixed',
    'Sakkal Majalla', 'Al Nile', 'Baghdad', 'Damascus', 'DecoType Naskh', 'KufiStandardGK',
    'Noto Sans Arabic', 'Noto Naskh Arabic', 'Noto Kufi Arabic', 'Amiri',
  ],
  hi: [
    'Mangal', 'Nirmala UI', 'Kokila', 'Aparajita', 'Utsaah', 'Devanagari Sangam MN', 'Devanagari MT',
    'Kohinoor Devanagari', 'Noto Sans Devanagari', 'Noto Serif Devanagari',
  ],
};

const other = [
  // Office, Windows and cross-platform document fonts.
  'Aptos Display', 'Aptos Narrow', 'Aptos Mono', 'Arial Black', 'Arial Narrow', 'Arial Rounded MT Bold',
  'Arial Unicode MS', 'Bahnschrift', 'Book Antiqua', 'Bookman Old Style', 'Bradley Hand ITC',
  'Calibri Light', 'Calisto MT', 'Cambria Math', 'Candara', 'Cascadia Code', 'Cascadia Mono', 'Century',
  'Century Gothic', 'Century Schoolbook', 'Comic Sans MS', 'Consolas', 'Constantia', 'Corbel', 'Courier',
  'Franklin Gothic Medium', 'Gabriola', 'Garamond', 'Gill Sans MT', 'Impact', 'Lucida Console',
  'Lucida Sans Unicode', 'Microsoft Sans Serif', 'Palatino Linotype', 'Rockwell', 'Segoe Print',
  'Segoe Script', 'Segoe UI', 'Segoe UI Emoji', 'Segoe UI Symbol', 'Segoe UI Variable', 'Sitka Text', 'Sylfaen', 'Tahoma', 'Times',
  'Trebuchet MS', 'Verdana',
  // macOS and iOS.
  'American Typewriter', 'Andale Mono', 'Apple Chancery', 'Apple Color Emoji', 'Apple Symbols', 'Avenir', 'Avenir Next',
  'Avenir Next Condensed', 'Baskerville', 'Big Caslon', 'Bodoni 72', 'Bradley Hand', 'Chalkboard',
  'Chalkboard SE', 'Chalkduster', 'Charter', 'Cochin', 'Copperplate', 'Didot', 'Futura', 'Geneva',
  'Gill Sans', 'Helvetica Neue', 'Hoefler Text', 'Iowan Old Style', 'Lucida Grande', 'Marker Felt',
  'Menlo', 'Monaco', 'New York', 'Noteworthy', 'Optima', 'Palatino', 'Papyrus', 'SF Mono',
  'SF Pro Display', 'SF Pro Text', 'Savoye LET', 'Snell Roundhand', 'Zapfino',
  // Android, Linux and commonly shared open font families.
  'Arimo', 'Cantarell', 'Carlito', 'Caladea', 'Cousine', 'DejaVu Sans', 'DejaVu Sans Mono',
  'DejaVu Serif', 'Droid Sans', 'Droid Sans Mono', 'Droid Serif', 'Droid Sans Fallback', 'FreeMono',
  'FreeSans', 'FreeSerif', 'Google Sans', 'Inter', 'Lato', 'Liberation Mono', 'Liberation Sans',
  'Liberation Sans Narrow', 'Liberation Serif', 'Linux Libertine O', 'Montserrat', 'Noto Sans',
  'Noto Color Emoji', 'Noto Sans Math', 'Noto Sans Mono', 'Noto Sans Symbols', 'Noto Serif',
  'Open Sans', 'Roboto', 'Roboto Condensed', 'Roboto Mono',
  'Roboto Slab', 'Source Code Pro', 'Source Sans 3', 'Source Sans Pro', 'Source Serif 4',
  'Source Serif Pro', 'Tinos', 'Ubuntu', 'Ubuntu Mono',
];

function commonFonts(language: string) {
  const preferred = language.split('-')[0];
  const chinese = language === 'zh-Hant' ? [...traditional, ...simplified] : [...simplified, ...traditional];
  const groups: Record<string, Family[]> = { ...regional, zh: [...chinese, ...regional.zh] };
  const local = groups[preferred] ?? [];
  const rest = [...other, ...Object.entries(groups).flatMap(([lang, names]) => lang === preferred ? [] : names)];
  const name = (family: Family) => typeof family === 'string' ? family : family[0];
  rest.sort((a, b) => name(a).localeCompare(name(b), 'en'));
  // Keep both familiar Latin and local options within the first few rows.
  const ordered = [...frequent.slice(0, 2), ...local.slice(0, 3), ...frequent.slice(2), ...local.slice(3), ...rest];
  return ordered.map(family => {
    const [value, ...aliases] = typeof family === 'string' ? [family] : family;
    return { value, label: value, aliases, detail: local.includes(family) ? aliases[0] : undefined };
  });
}

// Use the same aliases when measuring, painting and checking a Word run.
// Only names from the catalogue may be added to a CSS font stack.
const aliases = new Map<string, { names: string[]; css: string }>();
for (const family of [...simplified, ...traditional, ...Object.values(regional).flat()]) {
  if (typeof family === 'string') continue;
  for (const name of family) {
    const names = family.filter(other => other !== name);
    // The measurer can request a font stack for every glyph in a paragraph.
    aliases.set(name.toLowerCase(), { names, css: names.map(other => JSON.stringify(other)).join(', ') + ', ' });
  }
}

export function wordFontFallback(family: string, fallback: string) {
  const match = aliases.get(family.toLowerCase());
  return match ? match.css + fallback : fallback;
}

export function distinctWordFonts(missing: string[]) {
  const seen = new Set<string>();
  return missing.filter(family => {
    const key = family.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    for (const name of aliases.get(key)?.names ?? []) seen.add(name.toLowerCase());
    return true;
  });
}

const han = '汉字繁體';
const samples = ['MWmwil10Q@&', han, 'かな한글', 'العربية हिन्दी', '∑⚙☺️', '\uF021\uF041\uF061\uF0A1\uF0E1\uE700\uE710'];
const metrics = ['width', 'actualBoundingBoxLeft', 'actualBoundingBoxRight', 'actualBoundingBoxAscent',
  'actualBoundingBoxDescent', 'fontBoundingBoxAscent', 'fontBoundingBoxDescent'] as const;

function fontProbe(canvas: CanvasRenderingContext2D | null) {
  if (!canvas) return;
  // A loaded subset may have no glyphs in the samples. This set contains
  // the page's own faces only, never the device's local font inventory.
  const loaded = new Set<string>();
  canvas.canvas?.ownerDocument?.fonts?.forEach?.(face => {
    if (face.status === 'loaded') loaded.add(face.family.replace(/^(['"])(.*)\1$/, '$2').toLowerCase());
  });
  // Mobile browsers can resolve all three generic families to the same Han
  // face. Compare Han glyphs alone against a different CJK stack as well.
  const baselines = ['monospace', 'serif', 'sans-serif'].map(fallback => {
    canvas.font = '48px ' + fallback;
    return { fallback, samples: samples.map(text => ({ text, base: canvas.measureText(text) })) };
  });
  const fallback = '"Songti SC", "Noto Serif CJK SC", "Noto Serif SC", "Hiragino Mincho ProN", serif';
  canvas.font = '48px ' + fallback;
  baselines.push({ fallback, samples: [{ text: han, base: canvas.measureText(han) }] });
  const renders = (name: string) => loaded.has(name.toLowerCase()) || baselines.some(({ fallback, samples }) => {
    canvas.font = '48px ' + JSON.stringify(name) + ', ' + fallback;
    return samples.some(({ text, base }) => {
      const measured = canvas.measureText(text);
      return metrics.some(key => Math.abs(measured[key] - base[key]) > .05);
    });
  });
  // Unstable or masked measurements must not turn every candidate into a match.
  if (renders('Lingfern Missing Font Probe')) return;
  const widths = new Set(baselines.flatMap(base => base.samples.map(sample => sample.base.width)));
  return { renders, canConfirmMissing: widths.size > 1 };
}

// Called once per editor. A blocked or unstable canvas cannot establish that
// a document font is missing. Never prompt for local font access on open.
export function wordFontAvailable(canvas: CanvasRenderingContext2D | null) {
  let probe: ReturnType<typeof fontProbe>;
  try { probe = fontProbe(canvas); } catch { /* Measurement is unavailable. */ }
  const results = new Map<string, boolean>();
  return (family: string) => {
    if (!probe?.canConfirmMissing) return true;
    const key = family.toLowerCase();
    const known = results.get(key);
    if (known !== undefined) return known;
    try {
      const found = probe.renders(family) || !!aliases.get(key)?.names.some(probe.renders);
      results.set(key, found);
      return found;
    } catch {
      probe = undefined;
      return true;
    }
  };
}

export async function detectCommonFonts(language: string, signal: AbortSignal) {
  const available: ReturnType<typeof commonFonts> = [];
  try {
    const renders = fontProbe(document.createElement('canvas').getContext('2d'))?.renders;
    if (!renders) return available;
    let start = performance.now();
    for (const font of commonFonts(language)) {
      if (signal.aborted) break;
      const names = [font.value, ...font.aliases];
      const match = names.find(renders);
      if (match) {
        // Apply the working family name even if only its localized name resolves.
        available.push(match === font.value ? font : {
          value: match, label: match, aliases: names.filter(name => name !== match), detail: font.value,
        });
      }
      if (performance.now() - start >= 8) {
        await new Promise<void>(resolve => setTimeout(resolve, 0));
        start = performance.now();
      }
    }
  } catch {
    // Browsers can refuse canvas measurements. Keep only confirmed matches.
  }
  return available;
}
