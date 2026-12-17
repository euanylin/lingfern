import { createHash } from 'node:crypto';
import { dirname, relative } from 'node:path';

// @docx-editor.dev/core 2.43.0 has no public hook for continuation breaks,
// font checks, line painting or zoom-only updates. Adapt only the audited ESM files. Other versions
// keep the upstream implementation until their contracts are checked.
const layout = 'chunk-XCLPLPK6.js';
const paint = 'chunk-HDBTLV75.js';
export const wordEngineFile = /\/node_modules\/@docx-editor\.dev\/core\/dist\/(chunk-(?:XCLPLPK6|HDBTLV75|HSWLIMRB|THE3WMTI|4PPGG5YY)\.js)$/;

export function wordEngineSource(id: string, source: string) {
  const file = wordEngineFile.exec(id)?.[1];
  if (!file) return source;
  const digest = createHash('sha256').update(source).digest('hex');
  const local = (name: string) => JSON.stringify(relative(dirname(id), 'src/app/writing/' + name + '.ts').replaceAll('\\', '/'));
  if (file === 'chunk-THE3WMTI.js' && digest === 'b63f9b1af8b960c300e575c7d53d33308c597840b9f412a94d40fe5314818e21') {
    // The notice and export share a collector. Keep the full export profile,
    // but don't warn about implicit engine defaults or unused Latin slots.
    return '/*! Lingfern modified document font notices. */\n' + source
      .replace('function Tn(n){let e=false', 'function Tn(n){let onlyEastAsian=true,e=false')
      .replace('let r=i.codePointAt(0);if', 'let r=i.codePointAt(0);if(onlyEastAsian&&!Ke(r))onlyEastAsian=false;if')
      .replace('return {eastAsian:e,hAnsi:l}}function jn', 'return {eastAsian:e,hAnsi:l,onlyEastAsian:e&&onlyEastAsian}}function jn')
      .replace('hasEastAsian:o,hint:', 'hasEastAsian:o,onlyEastAsian:r.onlyEastAsian,hint:')
      .replace('n.latin,n.eastAsia,n.hasEastAsian,', 'n.latin,n.eastAsia,n.hasEastAsian,n.onlyEastAsian,')
      .replace('function zn(n,e,l,a){', 'function zn(n,e,l,a,exporting){')
      .replace('n.latin!==null?f(l,n.latin)', 'if(exporting||!n.onlyEastAsian){n.latin!==null?f(l,n.latin)')
      .replace('of r.conditional)f(a,s);n.hasHAnsi', 'of r.conditional)f(a,s);}n.hasHAnsi')
      .replace('zn(g,i,r,o),a&&Un', 'zn(g,i,r,o,a),a&&Un')
      .replace('let i=wn(e,l),r=new Map', 'let i=wn(e,l);if(!a)i={...i,docDefaultLatin:i.docDefaultsNameLatin?i.docDefaultLatin:null,hAnsiSlotDefault:null,fallbackEastAsia:null};let r=new Map');
  }
  if (file === 'chunk-4PPGG5YY.js' && digest === '0f74529ea81378f6f2f27cc0976e205c10506970f4bbff0ef706e8463717822b') {
    // Both the canvas measurer and page painter call Ko. Embedded fonts and
    // the authored family stay first. The stored document is never renamed.
    return `/*! Lingfern modified the Word font stack to include localized names. */
import { wordFontFallback } from ${local('commonFonts')};
` + source.replace('function Ko(e,t,n,o){', 'function Ko(e,t,n,o){o=wordFontFallback(n,o);');
  }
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
  if (file === 'chunk-HSWLIMRB.js' && digest === '8dbbfc2e856143c49ced1c65c1ef6e910e437200ff22dbef3c372d7b11462467') {
    // p is the display scale. R holds the pages, K the independent overlays.
    // Only a settled, current layout may bypass the engine's full zoom pass.
    const fastZoom = `if($t&&Re===Ue&&!Be&&ft===null&&Ee===null&&!tt&&!co.pending()&&!yt.pending()&&!Ci$1.parked()&&reuseWordPages(R,Re,p,v)){
      p=v;
      I3(R,Re,$t,p);
      projectWordPages(R,Re,p);
      gK([e,R,...K],$t.width*p+"px",$t.height*p+"px");
      Ma=null;cl.update();hd();Pf();sl(true);of.paint(_P(E));If();q.update();
      cd?.schedule();
      return true;
    }`;
    return `/*! Lingfern modified @docx-editor.dev/core for font detection and gesture zoom. */
import { distinctWordFonts, wordFontAvailable } from ${local('commonFonts')};
import { projectWordPages, reuseWordPages, positionWordCaret, wordPaintScale, zoomViewportCovered } from ${local('wordPageScale')};
` + source.replace('Rt=LU(d?As(d.ownerDocument):null)', 'Rt=wordFontAvailable(d?As(d.ownerDocument):null)')
      .replace('NU(pV(E.session),Ra,ka,io).filter(D=>!_e.loading(D))', match => 'distinctWordFonts(' + match + ')')
      .replace('let P={scale:p,defaults:b,measurer:S,producer:T,furnitureSource:mn}', match => fastZoom + match)
      // While the preview is transformed, the normal scroll calculation uses
      // the old zoom. Keep the current pages until the final scale is installed.
      .replace('function bf(){Je();let v=Aa(),P=Dy(Re,v);',
        'function bf(){if(e.parentElement?.hasAttribute("data-writing-zoom-preview"))return;Je();let v=Aa(),P=Dy(Re,v);if(zoomViewportCovered(R,v,Mn))return;')
      .replace('A(R,Re,{scale:p,readOnlyParagraphIds:', 'A(R,Re,{scale:wordPaintScale(R,p),readOnlyParagraphIds:')
      .replace('I3(R,Re,$t,p),R.style.width=', 'I3(R,Re,$t,p),projectWordPages(R,Re,p),R.style.width=')
      // The caret lives inside a scaled page but clientRect and selection use display pixels.
      .replace('r.style.left=`${A.left}px`,r.style.top=`${A.top}px`,r.style.height=`${A.height}px`',
        'positionWordCaret(e,r,A)');
  }
  return source;
}
