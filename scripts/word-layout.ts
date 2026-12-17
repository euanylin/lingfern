import { createHash } from 'node:crypto';
import { dirname, relative } from 'node:path';

// @docx-editor.dev/core 2.43.0 has no public hook for continuation breaks
// or line painting. Adapt only the exact audited ESM files. Other versions
// keep the upstream implementation until their contracts are checked.
const layout = 'chunk-XCLPLPK6.js';
const paint = 'chunk-HDBTLV75.js';
export const wordEngineFile = /\/node_modules\/@docx-editor\.dev\/core\/dist\/(chunk-(?:XCLPLPK6|HDBTLV75)\.js)$/;

export function wordEngineSource(id: string, source: string) {
  const file = wordEngineFile.exec(id)?.[1];
  if (!file) return source;
  const digest = createHash('sha256').update(source).digest('hex');
  const local = (name: string) => JSON.stringify(relative(dirname(id), 'src/app/writing/' + name + '.ts').replaceAll('\\', '/'));
  if (file === layout && digest === 'e283f149a231d25f16615278d1f57c377e1d3ec1002f1673ea869fb1c41422f8') {
    return `/*! Lingfern modified @docx-editor.dev/core to reuse unchanged paragraph lines. */
import { breakWordParagraph } from ${local('wordReflow')};
` + source.replace('function OTe(e){', 'function OTe(e){return breakWordParagraph(e,fullBreak)}function fullBreak(e){');
  }
  if (file === paint && digest === '289186fde984b2cdcb4533d43aede4d115922158a05d05d83fcd4101b51b5abc') {
    return `/*! Lingfern modified @docx-editor.dev/core to repaint changed text lines. */
import { repaintWordLines } from ${local('wordRepaint')};
` + source.replace('Hi(a,f,d)', 'Hi(a,f,d,block=>ie(t,block,s))')
      .replace('function Hi(t,e,n){', 'function Hi(t,e,n,paint){')
      .replace('return mn(o,e,{left:2e4})?i:void 0', 'return mn(o,e,{left:2e4})?i:repaintWordLines(o,e,i,mn,paint)');
  }
  return source;
}
