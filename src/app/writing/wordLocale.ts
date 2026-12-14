import { locales, type Translations } from '@docx-editor.dev/i18n';
import type { Locale } from '../../shared/locale';
import type { WritingCopy } from './copy';

// Fill missing Korean and Traditional Chinese commands from the workspace.
export function wordLocale(locale: Locale, t: WritingCopy): Translations {
  if (locale !== 'ko' && locale !== 'zh-Hant') return locales[locale === 'pt' ? 'pt-BR' : locale === 'zh-Hans' ? 'zh-CN' : locale];
  const korean = locale === 'ko';
  const base = korean ? locales.en : locales['zh-CN'];
  return {
    ...base, _lang: locale,
    fontSize: { ...base.fontSize, increase: korean ? '글꼴 크기 늘리기' : '放大字型', decrease: korean ? '글꼴 크기 줄이기' : '縮小字型' },
    zoom: { ...base.zoom, zoomLevel: korean ? '확대/축소' : '縮放比例', automatic: korean ? '자동' : '自動' },
    navigation: {
      ...base.navigation, ariaLabel: korean ? '문서 탐색' : '文件導覽', title: korean ? '탐색' : '導覽',
      closeAriaLabel: t.close, closeTitle: t.close,
      tabs: { headings: korean ? '제목' : '標題', find: t.find, goto: korean ? '책갈피' : '書籤' },
    },
    ruler: { ...base.ruler, horizontal: korean ? '가로 눈금자' : '水平尺規' },
    toolbar: {
      ...base.toolbar, file: t.file, save: t.save, open: t.fileOpen, format: korean ? '서식' : '格式',
      insert: korean ? '삽입' : '插入', review: korean ? '검토' : '校閱', pageSetup: korean ? '페이지 설정' : '版面設定',
      image: korean ? '그림' : '圖片', table: korean ? '표' : '表格', break: korean ? '나누기' : '分隔符號',
      pageBreak: korean ? '페이지 나누기' : '分頁符號', insertFootnote: korean ? '각주 삽입' : '插入註腳',
      insertEndnote: korean ? '미주 삽입' : '插入章節附註', tableOfContents: korean ? '목차' : '目錄',
    },
    formattingBar: {
      ...base.formattingBar, bold: t.fmtBold, boldShortcut: t.fmtBold + ' (Ctrl+B)', italic: t.fmtItalic,
      italicShortcut: t.fmtItalic + ' (Ctrl+I)', underline: t.fmtUnderline, underlineShortcut: t.fmtUnderline + ' (Ctrl+U)',
      strikethrough: t.fmtStrike, fontColor: t.wordTextColor, highlightColor: t.wordHighlight,
      superscript: t.wordSuperscript, subscript: t.wordSubscript, insertLink: t.fmtLink, insertLinkShortcut: t.fmtLink + ' (Ctrl+K)',
      clearFormatting: korean ? '서식 지우기' : '清除格式', formatPainter: korean ? '서식 복사' : '複製格式',
    },
    lists: { ...base.lists, bulletList: t.fmtBullet, numberedList: t.fmtNumbered,
      decreaseIndent: korean ? '내어쓰기' : '減少縮排', increaseIndent: korean ? '들여쓰기' : '增加縮排' },
    alignment: { ...base.alignment, alignLeft: t.wordAlignLeft, center: t.wordAlignCenter, alignRight: t.wordAlignRight, justify: t.wordAlignJustify },
    styles: { ...base.styles, normalText: t.styleParagraph, heading1: t.styleHeading1, heading2: t.styleHeading2, quote: t.styleQuote },
    common: { ...base.common, cancel: t.cancel, close: t.close, apply: korean ? '적용' : '套用', dismiss: korean ? '닫기' : '關閉' },
  };
}
