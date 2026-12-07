import { execFileSync } from 'node:child_process';
import { copyFileSync, lstatSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';

const sourceFormats = { '.md': 'markdown', '.html': 'html', '.docx': 'docx', '.odt': 'odt', '.rtf': 'rtf' };
const officeOutput = {
  '.doc': 'doc:MS Word 97', '.pdf': 'pdf:writer_pdf_Export',
};
const limit = 24 * 1024 * 1024;

function convert(inputPath, outputPath) {
  const original = realpathSync(inputPath);
  const output = resolve(outputPath);
  const source = extname(original).toLowerCase(), target = extname(output).toLowerCase();
  if (![...Object.keys(sourceFormats), '.doc', '.pdf', '.txt'].includes(source) || ![...Object.keys(sourceFormats), '.doc', '.pdf', '.txt'].includes(target) || source === target) {
    throw Error('Choose two distinct supported file formats.');
  }
  if (!lstatSync(original).isFile() || lstatSync(original).size > limit) throw Error('Input must be a regular file no larger than 24 MiB.');
  const work = realpathSync(mkdtempSync(join(tmpdir(), 'lingfern-convert-')));
  try {
    const settings = join(work, 'profile');
    const sandbox = ['-p', '(version 1) (allow default) (deny network*)'];
    const invoke = (command, args) => {
      if (process.platform !== 'darwin') throw Error('This adapter requires macOS sandbox-exec.');
      execFileSync('/usr/bin/sandbox-exec', [...sandbox, command, ...args], { cwd: work, timeout: 40_000, maxBuffer: 2_000_000, stdio: 'pipe' });
    };
    const input = join(work, 'source' + source);
    copyFileSync(original, input);
    let path = input, format = sourceFormats[source];
    const runOffice = (path, filter) => invoke('soffice', ['-env:UserInstallation=' + pathToFileURL(settings).href, '--headless', '--nologo', '--norestore', '--convert-to', filter, '--outdir', work, path]);
    if (source === '.doc') {
      runOffice(path, 'docx:Office Open XML Text');
      path = join(work, 'source.docx'); format = 'docx';
    }
    if (source === '.pdf' || source === '.txt') {
      if (source === '.pdf') {
        const pdfText = join(work, 'source.txt');
        invoke('pdftotext', ['-enc', 'UTF-8', '-layout', path, pdfText]);
        path = pdfText;
      }
      const text = readFileSync(path, 'utf8').replace(/\f/g, '\n\n');
      if (!text.trim() && source === '.pdf') throw Error('PDF contains no extractable text. OCR is required.');
      const markdown = join(work, 'plain.md');
      writeFileSync(markdown, text.replace(/[\\`*_{}\[\]()#+\-.!|<>~$]/g, '\\$&'));
      path = markdown; format = 'markdown';
    }
    const result = join(work, 'converted' + target);
    if (source === '.docx' && target === '.doc') {
      const intermediate = join(work, 'converted.docx');
      copyFileSync(path, intermediate);
      runOffice(intermediate, officeOutput[target]);
    } else if (officeOutput[target]) {
      const intermediate = join(work, target === '.doc' ? 'converted.html' : 'converted.docx');
      const writer = target === '.doc' ? ['--to', 'html', '--standalone', '--embed-resources', '--mathml'] : ['--to', 'docx'];
      invoke('pandoc', ['--from', format, ...writer, '--output', intermediate, '--sandbox', path]);
      runOffice(intermediate, officeOutput[target]);
    } else {
      const writer = target === '.txt' ? 'plain' : target === '.md' ? 'gfm+tex_math_dollars' : sourceFormats[target];
      const optional = target === '.html' ? ['--standalone', '--embed-resources', '--mathml'] : target === '.rtf' ? ['--standalone'] : [];
      invoke('pandoc', ['--from', format, '--to', writer, '--output', result, '--sandbox', ...optional, path]);
      if (target === '.md' && (format === 'docx' || format === 'odt' || format === 'rtf')) {
        // The HTML export embeds transferable raster images.
        const html = join(work, 'converted.html');
        invoke('pandoc', ['--from', format, '--to', 'html', '--output', html, '--standalone', '--embed-resources', '--sandbox', path]);
        const body = readFileSync(html, 'utf8');
        if (/<img\b/i.test(body)) throw Error('Document contains images. Convert to .html and import that file to retain embedded images.');
      }
    }
    const info = lstatSync(result);
    if (!info.isFile() || !info.size || info.size > limit) throw Error('Converted document exceeds the output limit.');
    if (dirname(output) === work || !basename(output)) throw Error('Choose an output outside the working directory.');
    writeFileSync(output, readFileSync(result), { flag: 'wx' });
  } finally { rmSync(work, { recursive: true, force: true }); }
}

try {
  const [input, output, extra] = process.argv.slice(2);
  if (!input || !output || extra) throw Error('Usage: node scripts/writing-convert.mjs <input-file> <new-output-file>');
  convert(input, output);
} catch (error) {
  process.stderr.write('Conversion failed. ' + (error.status === undefined ? error.message : 'Check installed converters and input format.') + '\n');
  process.exitCode = 1;
}
