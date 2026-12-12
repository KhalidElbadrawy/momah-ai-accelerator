// Reading office files without a spreadsheet or word-processing library. An .xlsx, .docx or .pptx
// file is a zip of XML; only the text is taken out. Used in the browser (Excel, read locally) and
// on the server (Word and PowerPoint, before the text goes to Rafeeq).
import { unzipSync, strFromU8 } from 'fflate';

const MAX_UNZIPPED = 40 * 1024 * 1024;
const decode = (s: string) => s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, e: string) => {
  const k = e.toLowerCase();
  if (k[0] === '#') { const n = k[1] === 'x' ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10); return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ''; }
  return ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" } as Record<string, string>)[k];
});
// Only the parts that are asked for are unpacked, and never more than a fixed total.
function unzip(bytes: Uint8Array, want: (name: string) => boolean): Record<string, string> {
  let total = 0;
  const files = unzipSync(bytes, { filter: f => { if (!want(f.name)) return false; total += f.originalSize; if (total > MAX_UNZIPPED) throw new Error('too_large'); return true; } });
  return Object.fromEntries(Object.entries(files).map(([n, d]) => [n, strFromU8(d)]));
}
const texts = (xml: string, tag: string) => [...xml.matchAll(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'g'))].map(m => decode(m[1]));
const byNumber = (a: string, b: string) => Number(/(\d+)\.xml$/.exec(a)?.[1] ?? 0) - Number(/(\d+)\.xml$/.exec(b)?.[1] ?? 0);

// The first worksheet as rows of text. Dates stored as serial numbers come out as numbers.
export function xlsxTable(bytes: Uint8Array): string[][] {
  const f = unzip(bytes, n => n === 'xl/sharedStrings.xml' || /^xl\/worksheets\/sheet\d+\.xml$/.test(n));
  const sheet = Object.keys(f).filter(n => n.startsWith('xl/worksheets/')).sort(byNumber)[0];
  if (!sheet) throw new Error('not_xlsx');
  const shared = [...(f['xl/sharedStrings.xml'] ?? '').matchAll(/<si(?:\s[^>]*)?>([\s\S]*?)<\/si>/g)].map(m => texts(m[1], 't').join(''));
  const rows: string[][] = [];
  for (const r of f[sheet].matchAll(/<row(?:\s[^>]*)?>([\s\S]*?)<\/row>/g)) {
    const row: string[] = [];
    let next = 0;
    for (const c of r[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const ref = /\br="([A-Z]+)\d+"/.exec(c[1])?.[1];
      const col = ref ? [...ref].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1 : next;
      const type = /\bt="(\w+)"/.exec(c[1])?.[1], body = c[2] ?? '';
      const v = texts(body, 'v')[0] ?? '';
      const value = type === 's' ? shared[Number(v)] ?? '' : type === 'inlineStr' ? texts(body, 't').join('') : type === 'b' ? (v === '1' ? 'TRUE' : 'FALSE') : v;
      if (col < 200) { while (row.length < col) row.push(''); row[col] = value; }
      next = col + 1;
    }
    rows.push(row);
  }
  return rows.filter(r => r.some(c => c.trim() !== ''));
}

// A Word document as text, one line per paragraph. Word files carry no fixed page numbers.
export function docxText(bytes: Uint8Array): string {
  const xml = unzip(bytes, n => n === 'word/document.xml')['word/document.xml'];
  if (!xml) throw new Error('not_docx');
  return [...xml.matchAll(/<w:p(?:\s[^>]*)?>([\s\S]*?)<\/w:p>/g)]
    .map(p => p[1].replace(/<w:tab\/>/g, '\t').replace(/<w:br\/>/g, '\n')).map(p => [...p.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|(\t|\n)/g)].map(m => m[1] !== undefined ? decode(m[1]) : m[2]).join(''))
    .filter(l => l.trim()).join('\n');
}
// A presentation as text, slide by slide, with each slide numbered so findings can say where.
export function pptxText(bytes: Uint8Array): string {
  const f = unzip(bytes, n => /^ppt\/slides\/slide\d+\.xml$/.test(n));
  const names = Object.keys(f).sort(byNumber);
  if (names.length === 0) throw new Error('not_pptx');
  return names.map((n, i) => `[Slide ${i + 1}]\n${[...f[n].matchAll(/<a:p(?:\s[^>]*)?>([\s\S]*?)<\/a:p>/g)].map(p => texts(p[1], 'a:t').join('')).filter(l => l.trim()).join('\n')}`).join('\n\n');
}

// What kind of file this is, from its first bytes and its name. The name alone is never trusted.
export type FileKind = 'csv' | 'xlsx' | 'json' | 'pdf' | 'docx' | 'pptx' | 'png' | 'jpeg' | 'webp';
export function fileKind(name: string, bytes: Uint8Array): FileKind | null {
  const ext = /\.([a-z0-9]+)$/i.exec(name)?.[1].toLowerCase() ?? '';
  const starts = (...b: number[]) => b.every((x, i) => bytes[i] === x);
  if (starts(0x25, 0x50, 0x44, 0x46)) return 'pdf';
  if (starts(0x89, 0x50, 0x4e, 0x47)) return 'png';
  if (starts(0xff, 0xd8, 0xff)) return 'jpeg';
  if (starts(0x52, 0x49, 0x46, 0x46) && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) return 'webp';
  if (starts(0x50, 0x4b, 0x03, 0x04)) return ext === 'xlsx' ? 'xlsx' : ext === 'docx' ? 'docx' : ext === 'pptx' ? 'pptx' : null;
  if (ext === 'csv' || ext === 'tsv' || ext === 'txt') return 'csv';
  if (ext === 'json') return 'json';
  return null;
}
export const READ_BY_RAFEEQ: readonly FileKind[] = ['pdf', 'docx', 'pptx', 'png', 'jpeg', 'webp'];
export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;
export const MAX_PDF_PAGES = 50;
// A rough page count: page objects in the file. Good enough to refuse a very long document early.
export const pdfPages = (bytes: Uint8Array): number => (new TextDecoder('latin1').decode(bytes).match(/\/Type\s*\/Page(?![a-zA-Z])/g) ?? []).length;
