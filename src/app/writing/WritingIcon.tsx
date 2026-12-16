const paths = {
  image: 'M4.6 4.6h14.8v14.8H4.6Zm1.2 11 4-4 3.6 3.6M12.8 14.6l2.4-2.4 3 3M9.2 8.9h.01',
  chart: 'M4 4v16h16M8 16v-5m5 5V5m5 11V8',
  alignment: 'M4 5h16M4 10h10M4 15h16M4 20h10',
  alignCenter: 'M4 5h16M7 10h10M4 15h16M7 20h10',
  alignRight: 'M4 5h16M10 10h10M4 15h16M10 20h10',
  justify: 'M4 5h16M4 10h16M4 15h16M4 20h16',
  portrait: 'M5.5 3.5h13v17h-13zM9 8h6M9 12h6M9 16h4',
  landscape: 'M3.5 5.5h17v13h-17zM7 10h10M7 14h7',
  leftIndent: 'M3 5h18M3 19h18M12 10h9m-9 4h9M3 9l4 3-4 3',
  rightIndent: 'M3 5h18M3 19h18M3 10h9m-9 4h9m9-5-4 3 4 3',
  firstIndent: 'M3 6h6M6 3l3 3-3 3m7-3h8M3 13h18M3 19h18',
  lineSpacing: 'M5 4v16m-3-13 3-3 3 3M2 17l3 3 3-3M12 5h9m-9 7h9m-9 7h9',
  lineRule: 'M3 5h18M3 19h18M12 8v8m-3-5 3-3 3 3m-6 2 3 3 3-3',
  attach: 'M20.5 11.5 12 20a6 6 0 0 1-8.5-8.5l9-9a4 4 0 0 1 5.66 5.66l-9 9a2 2 0 0 1-2.83-2.83l8.5-8.5',
  archive: 'M4 8h16v11H4Zm0 0 1.5-4h13L20 8M10 12h4',
  back: 'm15 6-6 6 6 6',
  chevron: 'm9 6 6 6-6 6',
  notice: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 7.5v5M12 16h.01',
  check: 'm5 13 4 4 10-10',
  copy: 'M9 9h11v12H9zM15 6V3H4v12h2',
  down: 'M12 5v14m-6-6 6 6 6-6',
  close: 'm6 6 12 12M18 6 6 18',
  document: 'M8 3h7l4 4v14H5V3h3m6 0v5h5M8 12h8m-8 4h8',
  download: 'M12.06 4.5v10m-5-5 5 5 5-5M5.06 19.5h14',
  upload: 'M12 14.5v-10m-5 5 5-5 5 5M5 19.5h14',
  filter: 'M4 7h16M7 12h10m-7 5h4',
  folder: 'M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z',
  forward: 'm9 6 6 6-6 6',
  more: 'M5 12h.01M12 12h.01m7 0h.01',
  outline: 'M4 5h1m4 0h11M4 12h1m4 0h8M4 19h1m4 0h5',

  home: 'M3 10 12 3l9 7v9a2 2 0 0 1-2 2h-4v-8H9v8H5a2 2 0 0 1-2-2Z',
  history: 'M12 3.8a8.2 8.2 0 1 1-6.2 2.6L3.8 8.4M3.8 3.8v4.6h4.6M12 7.6v4.6l3.4 2',
  plus: 'M12 5v14M5 12h14',
  puzzle: 'M5 5h4a3 3 0 0 1 6 0h4v4a3 3 0 0 1 0 6v4h-4a3 3 0 0 0-6 0H5v-4a3 3 0 0 0 0-6Z',
  rename: 'M4.45 19.15h4L18.95 8.65a2.12 2.12 0 0 0-3-3L5.45 16.15v3Z',
  restore: 'M4 12a8 8 0 1 0 3-6.2M4 4v4h4',
  send: 'M12 19V5m-6 6 6-6 6 6',
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM15.5 15.5 20 20',
  sliders: 'M4 8h4m6 0h6M4 16h9m6 0h1M8 8a3 3 0 1 0 6 0 3 3 0 1 0-6 0Zm5 8a3 3 0 1 0 6 0 3 3 0 1 0-6 0Z',
  stop: 'M8 8h8v8H8Z',
  trash: 'M5 7h14M10 7V4h4v3m-8 0 .9 13h10.2L18 7M10 11v6m4-6v6',
  fontSmaller: 'M3 19 8.5 5 14 19M5 14h7M15 8h6',
  fontLarger: 'M3 19 8.5 5 14 19M5 14h7M15 8h6M18 5v6',
  subscript: 'M3.5 7l9 10m0-10-9 10M16 15a2.3 2.3 0 0 1 4.5.6c0 1.5-1.8 2.7-4.5 5.4h5',
  superscript: 'M3.5 7l9 10m0-10-9 10M16 5a2.3 2.3 0 0 1 4.5.6c0 1.5-1.8 2.7-4.5 5.4h5',
  undo: 'M10.1 4.2 4.9 9.4l5.2 5.2M4.9 9.4h9a5.2 5.2 0 0 1 0 10.4H11.5',
  redo: 'M13.95 4.2 19.15 9.4l-5.2 5.2M19.15 9.4h-9a5.2 5.2 0 0 0 0 10.4H12.55',
} as const;

export function WritingIcon({ name }: { name: keyof typeof paths | 'assistant' }) {
  if (name === 'assistant') return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12.5 4H7a4 4 0 0 0-4 4v6a4 4 0 0 0 3 3.87V21l4.5-3H16a4 4 0 0 0 4-4v-3M7.5 10h5m-5 3.5h8"/>
    <path d="M18 1c.6 3.4 1.6 4.4 5 5-3.4.6-4.4 1.6-5 5-.6-3.4-1.6-4.4-5-5 3.4-.6 4.4-1.6 5-5Z" fill="currentColor" stroke="none"/>
  </svg>;
  return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth={name === 'more' ? 2.8 : 1.65} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]}/></svg>;
}
