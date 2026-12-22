import type { Language } from '../shared/languages.ts';

// These few labels are shared with the app. The rest only ship inside the relevant document.
export const docsLabels: Record<Language, { title: string; automatic: string }> = {
  'zh-Hans': { title: '说明文档', automatic: '跟随浏览器' },
  'zh-Hant': { title: '說明文件', automatic: '跟隨瀏覽器' },
  en: { title: 'Docs', automatic: 'Use browser language' },
  ja: { title: 'ドキュメント', automatic: 'ブラウザの言語に合わせる' },
  ko: { title: '문서', automatic: '브라우저 언어 사용' },
  fr: { title: 'Documentation', automatic: 'Langue du navigateur' },
  es: { title: 'Documentación', automatic: 'Idioma del navegador' },
  de: { title: 'Dokumentation', automatic: 'Browsersprache verwenden' },
  pt: { title: 'Documentação', automatic: 'Usar o idioma do navegador' },
  it: { title: 'Documentazione', automatic: 'Usa la lingua del browser' },
  ru: { title: 'Документация', automatic: 'Язык браузера' },
  ar: { title: 'الوثائق', automatic: 'استخدام لغة المتصفح' },
  hi: { title: 'दस्तावेज़', automatic: 'ब्राउज़र की भाषा अपनाएँ' },
  id: { title: 'Dokumentasi', automatic: 'Gunakan bahasa peramban' },
};
