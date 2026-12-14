import { readFile } from 'node:fs/promises';
import { extname, posix as posixPath } from 'node:path';
import { inflateRawSync } from 'node:zlib';

export type SubmissionPreviewKind =
  | 'pdf'
  | 'docx'
  | 'doc'
  | 'image'
  | 'unsupported';

export interface SubmissionPreviewPayload {
  kind: SubmissionPreviewKind;
  fileName: string;
  extension: string;
  mimeType: string;
  fileSize: string;
  pages: number | null;
  html?: string;
  warnings?: string[];
}

interface XmlElement {
  type: 'element';
  name: string;
  localName: string;
  attrs: Record<string, string>;
  children: XmlNode[];
}

interface XmlText {
  type: 'text';
  value: string;
}

type XmlNode = XmlElement | XmlText;

const MAX_ZIP_ENTRY_BYTES = 25 * 1024 * 1024;
const MAX_EMBEDDED_IMAGE_BYTES = 6 * 1024 * 1024;

const CP1252_EXTRA: Record<number, string> = {
  0x80: '\u20AC',
  0x82: '\u201A',
  0x83: '\u0192',
  0x84: '\u201E',
  0x85: '\u2026',
  0x86: '\u2020',
  0x87: '\u2021',
  0x88: '\u02C6',
  0x89: '\u2030',
  0x8a: '\u0160',
  0x8b: '\u2039',
  0x8c: '\u0152',
  0x8e: '\u017D',
  0x91: '\u2018',
  0x92: '\u2019',
  0x93: '\u201C',
  0x94: '\u201D',
  0x95: '\u2022',
  0x96: '\u2013',
  0x97: '\u2014',
  0x98: '\u02DC',
  0x99: '\u2122',
  0x9a: '\u0161',
  0x9b: '\u203A',
  0x9c: '\u0153',
  0x9e: '\u017E',
  0x9f: '\u0178',
};

export function formatByteSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function extractNormalizedExtension(fileName: string): string {
  return extname(String(fileName || '').trim())
    .replace(/^\./, '')
    .toLowerCase();
}

export function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function decodeXmlEntities(raw: string): string {
  return raw.replace(
    /&(#x[0-9a-fA-F]+|#\d+|lt|gt|quot|apos|amp);/g,
    (full, entity: string) => {
      if (entity === 'lt') return '<';
      if (entity === 'gt') return '>';
      if (entity === 'quot') return '"';
      if (entity === 'apos') return "'";
      if (entity === 'amp') return '&';
      if (entity.startsWith('#x') || entity.startsWith('#X')) {
        const code = Number.parseInt(entity.slice(2), 16);
        return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : full;
      }
      if (entity.startsWith('#')) {
        const code = Number.parseInt(entity.slice(1), 10);
        return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : full;
      }
      return full;
    },
  );
}

function decodeCp1252Byte(byte: number): string {
  if (byte >= 0x80 && byte <= 0x9f) {
    return CP1252_EXTRA[byte] ?? '';
  }
  return String.fromCharCode(byte);
}

function decodeCp1252Buffer(buf: Buffer): string {
  let out = '';
  for (let i = 0; i < buf.length; i += 1) {
    out += decodeCp1252Byte(buf[i]);
  }
  return out;
}

function isPdfBuffer(buffer: Buffer): boolean {
  return (
    buffer.length >= 5 &&
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46 &&
    buffer[4] === 0x2d
  );
}

function isZipBuffer(buffer: Buffer): boolean {
  return (
    buffer.length >= 4 &&
    buffer[0] === 0x50 &&
    buffer[1] === 0x4b &&
    (buffer[2] === 0x03 || buffer[2] === 0x05) &&
    (buffer[3] === 0x04 || buffer[3] === 0x06)
  );
}

function isOle2Buffer(buffer: Buffer): boolean {
  return (
    buffer.length >= 8 &&
    buffer[0] === 0xd0 &&
    buffer[1] === 0xcf &&
    buffer[2] === 0x11 &&
    buffer[3] === 0xe0 &&
    buffer[4] === 0xa1 &&
    buffer[5] === 0xb1 &&
    buffer[6] === 0x1a &&
    buffer[7] === 0xe1
  );
}

function isPngBuffer(buffer: Buffer): boolean {
  return (
    buffer.length >= 4 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  );
}

function isJpegBuffer(buffer: Buffer): boolean {
  return (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  );
}

export function resolveSubmissionMimeType(
  fileName: string,
  buffer?: Buffer,
): string {
  if (buffer) {
    if (isPdfBuffer(buffer)) return 'application/pdf';
    if (isPngBuffer(buffer)) return 'image/png';
    if (isJpegBuffer(buffer)) return 'image/jpeg';
  }

  const ext = extractNormalizedExtension(fileName);
  switch (ext) {
    case 'pdf':
      return 'application/pdf';
    case 'docx':
      return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    case 'doc':
      return 'application/msword';
    case 'png':
      return 'image/png';
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg';
    case 'ppt':
      return 'application/vnd.ms-powerpoint';
    case 'pptx':
      return 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
    case 'zip':
      return 'application/zip';
    default:
      return 'application/octet-stream';
  }
}

export function countPdfPages(buffer: Buffer): number {
  const latin1 = buffer.toString('latin1');
  const matches = latin1.match(/\/Type\s*\/Page\b(?!s)/g);
  if (matches && matches.length > 0) {
    return matches.length;
  }
  const countMatch = latin1.match(/\/Count\s+(\d+)\b/);
  if (countMatch) {
    const parsed = Number.parseInt(countMatch[1], 10);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return 1;
}

export function readZipEntries(buffer: Buffer): Map<string, Buffer> {
  const entries = new Map<string, Buffer>();
  if (!isZipBuffer(buffer) || buffer.length < 22) return entries;

  const minEocdOffset = Math.max(0, buffer.length - 65557);
  let eocdOffset = -1;
  for (let i = buffer.length - 22; i >= minEocdOffset; i -= 1) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }

  if (eocdOffset === -1) return entries;

  const totalEntries = buffer.readUInt16LE(eocdOffset + 10);
  const cdOffset = buffer.readUInt32LE(eocdOffset + 16);
  let cursor = cdOffset;

  for (let idx = 0; idx < totalEntries; idx += 1) {
    if (cursor + 46 > buffer.length) break;
    if (buffer.readUInt32LE(cursor) !== 0x02014b50) break;

    const compressionMethod = buffer.readUInt16LE(cursor + 10);
    const compressedSize = buffer.readUInt32LE(cursor + 20);
    const uncompressedSize = buffer.readUInt32LE(cursor + 24);
    const fileNameLen = buffer.readUInt16LE(cursor + 28);
    const extraLen = buffer.readUInt16LE(cursor + 30);
    const commentLen = buffer.readUInt16LE(cursor + 32);
    const localHeaderOffset = buffer.readUInt32LE(cursor + 42);

    const nameEnd = cursor + 46 + fileNameLen;
    if (nameEnd > buffer.length) break;

    const rawName = buffer.subarray(cursor + 46, nameEnd).toString('utf8');
    const normalizedName = rawName.replace(/\\/g, '/').replace(/^\/+/, '');
    cursor = nameEnd + extraLen + commentLen;

    if (
      !normalizedName ||
      normalizedName.endsWith('/') ||
      uncompressedSize > MAX_ZIP_ENTRY_BYTES ||
      localHeaderOffset + 30 > buffer.length
    ) {
      continue;
    }

    if (buffer.readUInt32LE(localHeaderOffset) !== 0x04034b50) continue;

    const localNameLen = buffer.readUInt16LE(localHeaderOffset + 26);
    const localExtraLen = buffer.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const dataEnd = dataStart + compressedSize;
    if (dataEnd > buffer.length) continue;

    const rawSlice = buffer.subarray(dataStart, dataEnd);
    try {
      if (compressionMethod === 0) {
        entries.set(normalizedName, Buffer.from(rawSlice));
      } else if (compressionMethod === 8) {
        const inflated = inflateRawSync(rawSlice, {
          maxOutputLength: MAX_ZIP_ENTRY_BYTES,
        });
        entries.set(normalizedName, inflated);
      }
    } catch {
      // Skip malformed entry while keeping rest of document readable
    }
  }

  return entries;
}

function parseXmlAttributes(attrSource: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRegex = /([A-Za-z_][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let match: RegExpExecArray | null;
  while ((match = attrRegex.exec(attrSource)) !== null) {
    const key = match[1];
    const val = decodeXmlEntities(match[2] ?? match[3] ?? '');
    attrs[key] = val;
  }
  return attrs;
}

function localTagName(name: string): string {
  const colon = name.indexOf(':');
  return colon === -1 ? name : name.slice(colon + 1);
}

function parseXml(xml: string): XmlElement {
  const root: XmlElement = {
    type: 'element',
    name: '__root__',
    localName: '__root__',
    attrs: {},
    children: [],
  };
  const stack: XmlElement[] = [root];

  const tokenRegex =
    /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[([\s\S]*?)\]\]>|<!DOCTYPE[^>]*>|<\/([A-Za-z_][\w:.-]*)\s*>|<([A-Za-z_][\w:.-]*)([^>]*?)(\/?)>|([^<]+)/g;

  let match: RegExpExecArray | null;
  while ((match = tokenRegex.exec(xml)) !== null) {
    const cdataText = match[1];
    const closingTag = match[2];
    const openingTag = match[3];
    const attrChunk = match[4] ?? '';
    const selfClosing = match[5] === '/';
    const plainText = match[6];

    const current = stack[stack.length - 1];

    if (cdataText !== undefined) {
      current.children.push({ type: 'text', value: cdataText });
    } else if (closingTag !== undefined) {
      for (let i = stack.length - 1; i > 0; i -= 1) {
        if (stack[i].name === closingTag) {
          stack.length = i;
          break;
        }
      }
    } else if (openingTag !== undefined) {
      const el: XmlElement = {
        type: 'element',
        name: openingTag,
        localName: localTagName(openingTag),
        attrs: parseXmlAttributes(attrChunk),
        children: [],
      };
      current.children.push(el);
      if (!selfClosing) {
        stack.push(el);
      }
    } else if (plainText !== undefined) {
      current.children.push({
        type: 'text',
        value: decodeXmlEntities(plainText),
      });
    }
  }

  return root;
}

function findFirstChild(
  parent: XmlElement | undefined,
  localName: string,
): XmlElement | undefined {
  if (!parent) return undefined;
  for (const child of parent.children) {
    if (child.type === 'element' && child.localName === localName) {
      return child;
    }
  }
  return undefined;
}

function findAllDescendants(
  parent: XmlElement | undefined,
  localName: string,
  acc: XmlElement[] = [],
): XmlElement[] {
  if (!parent) return acc;
  for (const child of parent.children) {
    if (child.type === 'element') {
      if (child.localName === localName) acc.push(child);
      findAllDescendants(child, localName, acc);
    }
  }
  return acc;
}

function getAttr(el: XmlElement | undefined, ...names: string[]): string | undefined {
  if (!el) return undefined;
  for (const candidate of names) {
    if (candidate in el.attrs) return el.attrs[candidate];
    const targetLocal = localTagName(candidate);
    for (const [k, v] of Object.entries(el.attrs)) {
      if (localTagName(k) === targetLocal) return v;
    }
  }
  return undefined;
}

function collectText(node: XmlNode): string {
  if (node.type === 'text') return node.value;
  let out = '';
  for (const child of node.children) {
    out += collectText(child);
  }
  return out;
}

function isOnFlag(el: XmlElement | undefined): boolean {
  if (!el) return false;
  const val = (getAttr(el, 'w:val', 'val') ?? 'true').toLowerCase();
  return val !== 'false' && val !== '0' && val !== 'none' && val !== 'off';
}

interface StyleMeta {
  headingLevel?: 1 | 2 | 3 | 4;
  kind?: 'title' | 'subtitle' | 'quote' | 'list';
}

function parseDocxStyles(stylesXml: string | undefined): Map<string, StyleMeta> {
  const map = new Map<string, StyleMeta>();
  if (!stylesXml) return map;

  const ast = parseXml(stylesXml);
  const styleNodes = findAllDescendants(ast, 'style');
  for (const st of styleNodes) {
    const styleId = getAttr(st, 'w:styleId', 'styleId');
    if (!styleId) continue;

    const nameEl = findFirstChild(st, 'name');
    const styleName = (getAttr(nameEl, 'w:val', 'val') ?? styleId).toLowerCase();
    const pPr = findFirstChild(st, 'pPr');
    const outlineEl = findFirstChild(pPr, 'outlineLvl');
    const outlineVal = Number.parseInt(getAttr(outlineEl, 'w:val', 'val') ?? '', 10);

    const headingMatch =
      styleName.match(/^heading\s*([1-6])/) ||
      styleId.toLowerCase().match(/^heading([1-6])/);

    if (styleName === 'title' || styleId.toLowerCase() === 'title') {
      map.set(styleId, { kind: 'title', headingLevel: 1 });
    } else if (styleName === 'subtitle' || styleId.toLowerCase() === 'subtitle') {
      map.set(styleId, { kind: 'subtitle' });
    } else if (styleName.includes('quote') || styleId.toLowerCase().includes('quote')) {
      map.set(styleId, { kind: 'quote' });
    } else if (headingMatch) {
      const lvl = Math.min(4, Math.max(1, Number.parseInt(headingMatch[1], 10))) as
        | 1
        | 2
        | 3
        | 4;
      map.set(styleId, { headingLevel: lvl });
    } else if (Number.isFinite(outlineVal) && outlineVal >= 0 && outlineVal <= 5) {
      const lvl = Math.min(4, Math.max(1, outlineVal + 1)) as 1 | 2 | 3 | 4;
      map.set(styleId, { headingLevel: lvl });
    } else if (styleName.includes('list')) {
      map.set(styleId, { kind: 'list' });
    }
  }

  return map;
}

function parseDocxNumbering(
  numberingXml: string | undefined,
): Map<string, Map<string, 'ul' | 'ol'>> {
  const numFormats = new Map<string, Map<string, 'ul' | 'ol'>>();
  if (!numberingXml) return numFormats;

  const ast = parseXml(numberingXml);
  const abstractFormats = new Map<string, Map<string, 'ul' | 'ol'>>();

  for (const abs of findAllDescendants(ast, 'abstractNum')) {
    const absId = getAttr(abs, 'w:abstractNumId', 'abstractNumId');
    if (!absId) continue;
    const lvlMap = new Map<string, 'ul' | 'ol'>();
    for (const child of abs.children) {
      if (child.type === 'element' && child.localName === 'lvl') {
        const ilvl = getAttr(child, 'w:ilvl', 'ilvl') ?? '0';
        const fmtEl = findFirstChild(child, 'numFmt');
        const fmt = (getAttr(fmtEl, 'w:val', 'val') ?? 'bullet').toLowerCase();
        lvlMap.set(ilvl, fmt === 'bullet' || fmt === 'none' ? 'ul' : 'ol');
      }
    }
    abstractFormats.set(absId, lvlMap);
  }

  for (const num of findAllDescendants(ast, 'num')) {
    const numId = getAttr(num, 'w:numId', 'numId');
    const absEl = findFirstChild(num, 'abstractNumId');
    const absId = getAttr(absEl, 'w:val', 'val');
    if (numId && absId && abstractFormats.has(absId)) {
      numFormats.set(numId, abstractFormats.get(absId)!);
    }
  }

  return numFormats;
}

interface DocxRelationships {
  images: Map<string, string>;
  links: Map<string, string>;
}

function imageMimeFromPath(target: string): string | null {
  const ext = extractNormalizedExtension(target);
  switch (ext) {
    case 'png':
      return 'image/png';
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg';
    case 'gif':
      return 'image/gif';
    case 'webp':
      return 'image/webp';
    case 'bmp':
      return 'image/bmp';
    default:
      return null;
  }
}

function parseDocxRelationships(
  relsXml: string | undefined,
  entries: Map<string, Buffer>,
): DocxRelationships {
  const images = new Map<string, string>();
  const links = new Map<string, string>();
  if (!relsXml) return { images, links };

  const ast = parseXml(relsXml);
  for (const rel of findAllDescendants(ast, 'Relationship')) {
    const id = getAttr(rel, 'Id');
    const target = getAttr(rel, 'Target');
    const type = (getAttr(rel, 'Type') ?? '').toLowerCase();
    const targetMode = (getAttr(rel, 'TargetMode') ?? '').toLowerCase();
    if (!id || !target) continue;

    if (type.endsWith('/hyperlink') && targetMode === 'external') {
      if (/^(https?:|mailto:)/i.test(target.trim())) {
        links.set(id, target.trim());
      }
    } else if (type.endsWith('/image')) {
      const cleanTarget = target.replace(/\\/g, '/').replace(/^\/+/, '');
      const candidatePath = cleanTarget.startsWith('word/')
        ? posixPath.normalize(cleanTarget)
        : posixPath.normalize(`word/${cleanTarget}`);
      const imgBuf = entries.get(candidatePath) ?? entries.get(cleanTarget);
      const mime = imageMimeFromPath(candidatePath);
      if (imgBuf && mime && imgBuf.length <= MAX_EMBEDDED_IMAGE_BYTES) {
        images.set(id, `data:${mime};base64,${imgBuf.toString('base64')}`);
      }
    }
  }

  return { images, links };
}

export function convertDocxBufferToHtml(buffer: Buffer): {
  html: string;
  pages: number;
  plainText: string;
} {
  const entries = readZipEntries(buffer);
  const docEntry = entries.get('word/document.xml');
  if (!docEntry) {
    throw new Error('Invalid DOCX file: missing word/document.xml.');
  }

  const stylesMap = parseDocxStyles(
    entries.get('word/styles.xml')?.toString('utf8'),
  );
  const numberingMap = parseDocxNumbering(
    entries.get('word/numbering.xml')?.toString('utf8'),
  );
  const rels = parseDocxRelationships(
    entries.get('word/_rels/document.xml.rels')?.toString('utf8'),
    entries,
  );

  let declaredPages = 0;
  const appPropsXml = entries.get('docProps/app.xml')?.toString('utf8');
  if (appPropsXml) {
    const pageMatch = appPropsXml.match(/<Pages>(\d+)<\/Pages>/i);
    if (pageMatch) {
      declaredPages = Number.parseInt(pageMatch[1], 10) || 0;
    }
  }

  const ast = parseXml(docEntry.toString('utf8'));
  const body =
    findAllDescendants(ast, 'body')[0] ??
    findAllDescendants(ast, 'document')[0] ??
    ast;

  const plainChunks: string[] = [];
  let explicitPageBreaks = 0;

  function renderRun(run: XmlElement): string {
    const rPr = findFirstChild(run, 'rPr');
    const bold = isOnFlag(findFirstChild(rPr, 'b'));
    const italic = isOnFlag(findFirstChild(rPr, 'i'));
    const underline = isOnFlag(findFirstChild(rPr, 'u'));
    const strike =
      isOnFlag(findFirstChild(rPr, 'strike')) ||
      isOnFlag(findFirstChild(rPr, 'dstrike'));
    const vertAlign = (
      getAttr(findFirstChild(rPr, 'vertAlign'), 'w:val', 'val') ?? ''
    ).toLowerCase();
    const fontEl = findFirstChild(rPr, 'rFonts');
    const fontName = (
      getAttr(fontEl, 'w:ascii', 'w:hAnsi', 'ascii') ?? ''
    ).toLowerCase();
    const isCode =
      fontName.includes('consolas') ||
      fontName.includes('courier') ||
      fontName.includes('mono');

    let inner = '';
    for (const child of run.children) {
      if (child.type !== 'element') continue;
      if (child.localName === 't') {
        const txt = collectText(child);
        if (txt) {
          plainChunks.push(txt);
          inner += escapeHtml(txt);
        }
      } else if (child.localName === 'tab') {
        inner += '&emsp;';
      } else if (child.localName === 'br' || child.localName === 'cr') {
        const brType = (getAttr(child, 'w:type', 'type') ?? '').toLowerCase();
        if (brType === 'page') {
          explicitPageBreaks += 1;
          inner += '<hr class="doc-page-break" />';
        } else {
          inner += '<br />';
        }
      } else if (child.localName === 'drawing' || child.localName === 'pict') {
        const blips = [
          ...findAllDescendants(child, 'blip'),
          ...findAllDescendants(child, 'imagedata'),
        ];
        for (const blip of blips) {
          const rId = getAttr(blip, 'r:embed', 'r:id', 'embed', 'id');
          const dataUri = rId ? rels.images.get(rId) : undefined;
          if (dataUri) {
            inner += `<span class="doc-inline-figure"><img src="${dataUri}" alt="Embedded document figure" /></span>`;
          }
        }
      }
    }

    if (!inner) return '';

    let formatted = inner;
    if (isCode) formatted = `<code>${formatted}</code>`;
    if (underline) formatted = `<u>${formatted}</u>`;
    if (strike) formatted = `<s>${formatted}</s>`;
    if (italic) formatted = `<em>${formatted}</em>`;
    if (bold) formatted = `<strong>${formatted}</strong>`;
    if (vertAlign === 'superscript') formatted = `<sup>${formatted}</sup>`;
    else if (vertAlign === 'subscript') formatted = `<sub>${formatted}</sub>`;
    return formatted;
  }

  function renderInlineNodes(nodes: XmlNode[]): string {
    let out = '';
    for (const node of nodes) {
      if (node.type !== 'element') continue;
      if (node.localName === 'r') {
        out += renderRun(node);
      } else if (node.localName === 'hyperlink') {
        const rId = getAttr(node, 'r:id', 'id');
        const href = rId ? rels.links.get(rId) : undefined;
        const linkInner = renderInlineNodes(node.children);
        if (href && linkInner) {
          out += `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${linkInner}</a>`;
        } else {
          out += linkInner;
        }
      } else if (
        node.localName === 'ins' ||
        node.localName === 'smartTag' ||
        node.localName === 'sdt' ||
        node.localName === 'sdtContent' ||
        node.localName === 'fldSimple'
      ) {
        out += renderInlineNodes(node.children);
      }
    }
    return out;
  }

  interface RenderedParagraph {
    kind: 'block' | 'list-item' | 'empty';
    listTag?: 'ul' | 'ol';
    html: string;
  }

  function renderParagraph(p: XmlElement): RenderedParagraph {
    const pPr = findFirstChild(p, 'pPr');
    const styleId = getAttr(findFirstChild(pPr, 'pStyle'), 'w:val', 'val');
    const styleMeta = styleId ? stylesMap.get(styleId) : undefined;

    const outlineEl = findFirstChild(pPr, 'outlineLvl');
    const outlineVal = Number.parseInt(
      getAttr(outlineEl, 'w:val', 'val') ?? '',
      10,
    );
    const headingLevel =
      styleMeta?.headingLevel ??
      (Number.isFinite(outlineVal) && outlineVal >= 0 && outlineVal <= 3
        ? ((outlineVal + 1) as 1 | 2 | 3 | 4)
        : undefined);

    const jcVal = (
      getAttr(findFirstChild(pPr, 'jc'), 'w:val', 'val') ?? ''
    ).toLowerCase();
    const alignClass =
      jcVal === 'center'
        ? ' doc-align-center'
        : jcVal === 'right' || jcVal === 'end'
          ? ' doc-align-right'
          : jcVal === 'both' || jcVal === 'justify'
            ? ' doc-align-justify'
            : '';

    const numPr = findFirstChild(pPr, 'numPr');
    const numId = getAttr(findFirstChild(numPr, 'numId'), 'w:val', 'val');
    const ilvl = getAttr(findFirstChild(numPr, 'ilvl'), 'w:val', 'val') ?? '0';

    const innerHtml = renderInlineNodes(p.children).trim();
    plainChunks.push('\n');

    if (!innerHtml) {
      return { kind: 'empty', html: '' };
    }

    if (numPr && numId && numId !== '0' && !headingLevel) {
      const listTag = numberingMap.get(numId)?.get(ilvl) ?? 'ul';
      const depth = Math.min(3, Math.max(0, Number.parseInt(ilvl, 10) || 0));
      const depthClass = depth > 0 ? ` class="doc-li-depth-${depth}"` : '';
      return {
        kind: 'list-item',
        listTag,
        html: `<li${depthClass}>${innerHtml}</li>`,
      };
    }

    if (styleMeta?.kind === 'title') {
      return {
        kind: 'block',
        html: `<h1 class="doc-title${alignClass}">${innerHtml}</h1>`,
      };
    }
    if (styleMeta?.kind === 'subtitle') {
      return {
        kind: 'block',
        html: `<p class="doc-subtitle${alignClass}">${innerHtml}</p>`,
      };
    }
    if (styleMeta?.kind === 'quote') {
      return {
        kind: 'block',
        html: `<blockquote class="doc-quote${alignClass}">${innerHtml}</blockquote>`,
      };
    }
    if (headingLevel) {
      return {
        kind: 'block',
        html: `<h${headingLevel} class="doc-h${headingLevel}${alignClass}">${innerHtml}</h${headingLevel}>`,
      };
    }

    return {
      kind: 'block',
      html: `<p class="doc-p${alignClass}">${innerHtml}</p>`,
    };
  }

  function renderBlocks(nodes: XmlNode[]): string {
    const out: string[] = [];
    let activeListTag: 'ul' | 'ol' | null = null;
    let listItems: string[] = [];
    let consecutiveEmpty = 0;

    function flushList() {
      if (activeListTag && listItems.length > 0) {
        out.push(
          `<${activeListTag} class="doc-list">${listItems.join('')}</${activeListTag}>`,
        );
      }
      activeListTag = null;
      listItems = [];
    }

    for (const node of nodes) {
      if (node.type !== 'element') continue;

      if (node.localName === 'p') {
        const rendered = renderParagraph(node);
        if (rendered.kind === 'empty') {
          flushList();
          consecutiveEmpty += 1;
          if (consecutiveEmpty === 1 && out.length > 0) {
            out.push('<div class="doc-spacer" aria-hidden="true"></div>');
          }
          continue;
        }
        consecutiveEmpty = 0;

        if (rendered.kind === 'list-item' && rendered.listTag) {
          if (activeListTag && activeListTag !== rendered.listTag) {
            flushList();
          }
          activeListTag = rendered.listTag;
          listItems.push(rendered.html);
        } else {
          flushList();
          out.push(rendered.html);
        }
      } else if (node.localName === 'tbl') {
        flushList();
        consecutiveEmpty = 0;
        out.push(renderTable(node));
      } else if (node.localName === 'sdt' || node.localName === 'sdtContent') {
        flushList();
        out.push(renderBlocks(node.children));
      }
    }

    flushList();
    return out.join('\n');
  }

  function renderTable(tbl: XmlElement): string {
    const rowsHtml: string[] = [];
    for (const child of tbl.children) {
      if (child.type !== 'element' || child.localName !== 'tr') continue;
      const trPr = findFirstChild(child, 'trPr');
      const isHeader = Boolean(findFirstChild(trPr, 'tblHeader'));
      const cellTag = isHeader ? 'th' : 'td';
      const cellsHtml: string[] = [];

      for (const tc of child.children) {
        if (tc.type !== 'element' || tc.localName !== 'tc') continue;
        const tcPr = findFirstChild(tc, 'tcPr');
        const gridSpanEl = findFirstChild(tcPr, 'gridSpan');
        const span = Number.parseInt(
          getAttr(gridSpanEl, 'w:val', 'val') ?? '1',
          10,
        );
        const spanAttr =
          Number.isFinite(span) && span > 1 ? ` colspan="${Math.min(20, span)}"` : '';
        const cellInner = renderBlocks(tc.children).trim() || '&nbsp;';
        cellsHtml.push(`<${cellTag}${spanAttr}>${cellInner}</${cellTag}>`);
      }

      if (cellsHtml.length > 0) {
        rowsHtml.push(`<tr>${cellsHtml.join('')}</tr>`);
      }
    }

    if (!rowsHtml.length) return '';
    return `<div class="doc-table-wrap"><table class="doc-table">${rowsHtml.join('')}</table></div>`;
  }

  const html = renderBlocks(body.children).trim();
  const plainText = plainChunks.join('').trim();
  const wordCount = plainText ? plainText.split(/\s+/).filter(Boolean).length : 0;
  const estimatedPages = Math.max(
    1,
    explicitPageBreaks + 1,
    Math.ceil(wordCount / 350),
  );
  const pages = declaredPages > 0 ? declaredPages : estimatedPages;

  return {
    html:
      html ||
      '<p class="doc-empty-notice">This Word document contains no extractable text.</p>',
    pages,
    plainText,
  };
}

function parseRtfToText(rtf: string): string {
  const skippedDestinations = new Set([
    'fonttbl',
    'colortbl',
    'stylesheet',
    'info',
    'pict',
    'object',
    'fldinst',
    'header',
    'footer',
  ]);

  let out = '';
  let depth = 0;
  let skipAtDepth: number | null = null;
  let ucSkip = 1;
  let i = 0;

  while (i < rtf.length) {
    const ch = rtf[i];
    if (ch === '{') {
      depth += 1;
      if (rtf[i + 1] === '\\' && rtf[i + 2] === '*') {
        if (skipAtDepth === null) skipAtDepth = depth;
        i += 3;
        continue;
      }
      i += 1;
      continue;
    }
    if (ch === '}') {
      if (skipAtDepth !== null && depth <= skipAtDepth) {
        skipAtDepth = null;
      }
      depth = Math.max(0, depth - 1);
      i += 1;
      continue;
    }

    if (ch === '\\') {
      i += 1;
      if (i >= rtf.length) break;
      const next = rtf[i];
      if (next === '\\' || next === '{' || next === '}') {
        if (skipAtDepth === null) out += next;
        i += 1;
        continue;
      }
      if (next === '\n' || next === '\r') {
        if (skipAtDepth === null) out += '\n';
        i += 1;
        continue;
      }
      if (next === '~') {
        if (skipAtDepth === null) out += ' ';
        i += 1;
        continue;
      }
      if (next === "'") {
        const hex = rtf.slice(i + 1, i + 3);
        const byte = Number.parseInt(hex, 16);
        if (skipAtDepth === null && Number.isFinite(byte)) {
          out += decodeCp1252Byte(byte);
        }
        i += 3;
        continue;
      }

      const wordMatch = rtf.slice(i).match(/^([a-zA-Z]+)(-?\d+)? ?/);
      if (wordMatch) {
        const word = wordMatch[1];
        const param = wordMatch[2] ? Number.parseInt(wordMatch[2], 10) : null;
        i += wordMatch[0].length;

        if (skippedDestinations.has(word)) {
          if (skipAtDepth === null) skipAtDepth = depth;
          continue;
        }
        if (skipAtDepth !== null) continue;

        if (word === 'par' || word === 'line' || word === 'row') {
          out += '\n';
        } else if (word === 'tab' || word === 'cell') {
          out += '\t';
        } else if (word === 'uc' && param !== null && param >= 0) {
          ucSkip = param;
        } else if (word === 'u' && param !== null) {
          const code = param < 0 ? param + 65536 : param;
          out += String.fromCodePoint(code);
          i += ucSkip;
        }
        continue;
      }
      i += 1;
      continue;
    }

    if (ch !== '\r' && ch !== '\n' && skipAtDepth === null) {
      out += ch;
    }
    i += 1;
  }

  return out;
}

function extractOle2Streams(buffer: Buffer): Map<string, Buffer> {
  const streams = new Map<string, Buffer>();
  if (!isOle2Buffer(buffer) || buffer.length < 512) return streams;

  const sectorShift = buffer.readUInt16LE(30);
  const miniSectorShift = buffer.readUInt16LE(32);
  if (sectorShift < 7 || sectorShift > 16) return streams;

  const sectorSize = 1 << sectorShift;
  const miniSectorSize = 1 << miniSectorShift;
  const firstDirSector = buffer.readInt32LE(48);
  const miniCutoff = buffer.readUInt32LE(56) || 4096;
  const firstMiniFatSector = buffer.readInt32LE(60);
  const numDifatSectors = buffer.readUInt32LE(72);
  let difatSector = buffer.readInt32LE(68);

  const ENDOFCHAIN = -2; // 0xFFFFFFFE
  const FREESECT = -1; // 0xFFFFFFFF

  function readSector(secId: number): Buffer | null {
    if (secId < 0) return null;
    const start = (secId + 1) * sectorSize;
    if (start + sectorSize > buffer.length) return null;
    return buffer.subarray(start, start + sectorSize);
  }

  const fatSectors: number[] = [];
  for (let i = 0; i < 109; i += 1) {
    const sid = buffer.readInt32LE(76 + i * 4);
    if (sid >= 0) fatSectors.push(sid);
  }

  let difatCount = 0;
  while (difatSector >= 0 && difatCount < numDifatSectors && difatCount < 1024) {
    const sec = readSector(difatSector);
    if (!sec) break;
    const entriesPerSec = sectorSize / 4 - 1;
    for (let i = 0; i < entriesPerSec; i += 1) {
      const sid = sec.readInt32LE(i * 4);
      if (sid >= 0) fatSectors.push(sid);
    }
    difatSector = sec.readInt32LE(entriesPerSec * 4);
    difatCount += 1;
  }

  const fat: number[] = [];
  for (const sid of fatSectors) {
    const sec = readSector(sid);
    if (!sec) continue;
    for (let i = 0; i < sectorSize; i += 4) {
      fat.push(sec.readInt32LE(i));
    }
  }

  function readStreamByFat(startSec: number, maxBytes?: number): Buffer {
    const chunks: Buffer[] = [];
    let total = 0;
    let cur = startSec;
    let guard = 0;
    while (
      cur >= 0 &&
      cur !== ENDOFCHAIN &&
      cur !== FREESECT &&
      cur < fat.length &&
      guard < 65536
    ) {
      const sec = readSector(cur);
      if (!sec) break;
      chunks.push(sec);
      total += sec.length;
      if (maxBytes && total >= maxBytes) break;
      cur = fat[cur];
      guard += 1;
    }
    const combined = Buffer.concat(chunks);
    return maxBytes !== undefined ? combined.subarray(0, maxBytes) : combined;
  }

  const dirStream = readStreamByFat(firstDirSector);
  if (dirStream.length < 128) return streams;

  const miniFat: number[] = [];
  if (firstMiniFatSector >= 0) {
    const miniFatBuf = readStreamByFat(firstMiniFatSector);
    for (let i = 0; i + 4 <= miniFatBuf.length; i += 4) {
      miniFat.push(miniFatBuf.readInt32LE(i));
    }
  }

  const rootStartSec = dirStream.readInt32LE(116);
  const rootSize = dirStream.readUInt32LE(120);
  const miniStream =
    rootStartSec >= 0 && rootSize > 0
      ? readStreamByFat(rootStartSec, rootSize)
      : Buffer.alloc(0);

  function readMiniStream(startMiniSec: number, size: number): Buffer {
    const chunks: Buffer[] = [];
    let cur = startMiniSec;
    let total = 0;
    let guard = 0;
    while (cur >= 0 && cur < miniFat.length && total < size && guard < 65536) {
      const offset = cur * miniSectorSize;
      if (offset + miniSectorSize > miniStream.length) break;
      chunks.push(miniStream.subarray(offset, offset + miniSectorSize));
      total += miniSectorSize;
      cur = miniFat[cur];
      guard += 1;
    }
    return Buffer.concat(chunks).subarray(0, size);
  }

  for (let offset = 128; offset + 128 <= dirStream.length; offset += 128) {
    const nameByteLen = dirStream.readUInt16LE(offset + 64);
    const objType = dirStream[offset + 66];
    if (objType !== 2 || nameByteLen < 2 || nameByteLen > 64) continue;

    const entryName = dirStream
      .subarray(offset, offset + nameByteLen - 2)
      .toString('utf16le');
    const startSec = dirStream.readInt32LE(offset + 116);
    const size = dirStream.readUInt32LE(offset + 120);
    if (!entryName || size === 0 || size > MAX_ZIP_ENTRY_BYTES) continue;

    const data =
      size < miniCutoff && miniStream.length > 0
        ? readMiniStream(startSec, size)
        : readStreamByFat(startSec, size);
    streams.set(entryName, data);
  }

  return streams;
}

function extractWord97TextFromOle2(streams: Map<string, Buffer>): string | null {
  const wordDoc = streams.get('WordDocument');
  if (!wordDoc || wordDoc.length < 0x0200) return null;

  const flags = wordDoc.readUInt16LE(0x000a);
  const tableName = (flags & 0x0200) !== 0 ? '1Table' : '0Table';
  const tableStream = streams.get(tableName);
  const ccpText = wordDoc.readInt32LE(0x004c);

  if (
    tableStream &&
    wordDoc.length >= 0x01aa &&
    ccpText > 0 &&
    ccpText < 5_000_000
  ) {
    const fcClx = wordDoc.readUInt32LE(0x01a2);
    const lcbClx = wordDoc.readUInt32LE(0x01a6);
    if (lcbClx > 0 && fcClx + lcbClx <= tableStream.length) {
      let pos = fcClx;
      const clxEnd = fcClx + lcbClx;
      while (pos < clxEnd && tableStream[pos] === 0x01) {
        if (pos + 3 > clxEnd) break;
        const cbGrpprl = tableStream.readUInt16LE(pos + 1);
        pos += 3 + cbGrpprl;
      }

      if (pos + 5 <= clxEnd && tableStream[pos] === 0x02) {
        const plcSize = tableStream.readUInt32LE(pos + 1);
        const plcStart = pos + 5;
        if (
          plcSize >= 16 &&
          (plcSize - 4) % 12 === 0 &&
          plcStart + plcSize <= clxEnd
        ) {
          const pieceCount = (plcSize - 4) / 12;
          const cps: number[] = [];
          for (let i = 0; i <= pieceCount; i += 1) {
            cps.push(tableStream.readInt32LE(plcStart + i * 4));
          }

          const pcdBase = plcStart + (pieceCount + 1) * 4;
          let text = '';
          for (let i = 0; i < pieceCount; i += 1) {
            const cpStart = cps[i];
            const cpEnd = Math.min(cps[i + 1], ccpText);
            const charCount = cpEnd - cpStart;
            if (charCount <= 0) continue;

            const pcdOffset = pcdBase + i * 8;
            const fcRaw = tableStream.readUInt32LE(pcdOffset + 2);
            const isCompressed = (fcRaw & 0x40000000) !== 0;

            if (isCompressed) {
              const byteStart = (fcRaw & ~0x40000000) >>> 1;
              const byteEnd = Math.min(wordDoc.length, byteStart + charCount);
              if (byteStart < byteEnd) {
                text += decodeCp1252Buffer(
                  wordDoc.subarray(byteStart, byteEnd),
                );
              }
            } else {
              const byteStart = fcRaw & ~0x40000000;
              const byteEnd = Math.min(
                wordDoc.length,
                byteStart + charCount * 2,
              );
              if (byteStart + 1 < byteEnd) {
                text += wordDoc.subarray(byteStart, byteEnd).toString('utf16le');
              }
            }

            if (cpEnd >= ccpText) break;
          }

          if (text.trim()) return text;
        }
      }
    }
  }

  // Fallback: extract fcMin..fcMac or clean printable text runs from WordDocument
  const fcMin = wordDoc.readUInt32LE(0x0018);
  const fcMac = wordDoc.readUInt32LE(0x001c);
  if (fcMin >= 0x0100 && fcMac > fcMin && fcMac <= wordDoc.length) {
    const slice = wordDoc.subarray(fcMin, fcMac);
    let zeroCount = 0;
    for (let i = 1; i < Math.min(slice.length, 512); i += 2) {
      if (slice[i] === 0) zeroCount += 1;
    }
    const candidate =
      zeroCount > 64 ? slice.toString('utf16le') : decodeCp1252Buffer(slice);
    if (candidate.trim()) return candidate;
  }

  return extractPrintableRunsFromBuffer(wordDoc.subarray(0x0200));
}

function extractPrintableRunsFromBuffer(buffer: Buffer): string {
  const runs: string[] = [];

  // 1. Scan for UTF-16LE printable sequences (>= 6 chars)
  let u16Current = '';
  for (let i = 0; i + 1 < buffer.length; i += 2) {
    const code = buffer.readUInt16LE(i);
    if (
      code === 0x09 ||
      code === 0x0a ||
      code === 0x0d ||
      (code >= 0x20 && code <= 0x7e) ||
      (code >= 0xa0 && code <= 0x024f)
    ) {
      u16Current += String.fromCharCode(code);
    } else {
      if (u16Current.trim().length >= 8) runs.push(u16Current.trim());
      u16Current = '';
    }
  }
  if (u16Current.trim().length >= 8) runs.push(u16Current.trim());

  if (runs.join(' ').length >= 40) {
    return runs.join('\n');
  }

  // 2. Scan for ASCII/CP1252 printable sequences (>= 8 chars)
  const asciiRuns: string[] = [];
  let ascCurrent = '';
  for (let i = 0; i < buffer.length; i += 1) {
    const b = buffer[i];
    if (b === 0x09 || b === 0x0a || b === 0x0d || (b >= 0x20 && b <= 0x7e)) {
      ascCurrent += String.fromCharCode(b);
    } else {
      if (ascCurrent.trim().length >= 8) asciiRuns.push(ascCurrent.trim());
      ascCurrent = '';
    }
  }
  if (ascCurrent.trim().length >= 8) asciiRuns.push(ascCurrent.trim());
  return asciiRuns.join('\n');
}

function formatPlainWordTextToHtml(rawText: string): {
  html: string;
  pages: number;
  plainText: string;
} {
  // Strip Word field codes (\x13 ... \x14 visible \x15) keeping visible result
  const withoutFields = rawText
    .replace(/\x13[^\x14\x15]*\x14([^\x15]*)\x15/g, '$1')
    .replace(/[\x13\x14\x15]/g, '')
    .replace(/[\x00-\x06\x08\x0e-\x1f]/g, '');

  const normalized = withoutFields
    .replace(/\r\n/g, '\n')
    .replace(/[\r\x0b]/g, '\n');

  const lines = normalized.split('\n');
  const htmlBlocks: string[] = [];
  const plainLines: string[] = [];
  let tableRows: string[][] = [];
  let currentCells: string[] = [];
  let explicitPages = 0;

  function flushTable() {
    if (tableRows.length > 0) {
      const trs = tableRows
        .map(
          (row) =>
            `<tr>${row.map((c) => `<td>${escapeHtml(c) || '&nbsp;'}</td>`).join('')}</tr>`,
        )
        .join('');
      htmlBlocks.push(
        `<div class="doc-table-wrap"><table class="doc-table">${trs}</table></div>`,
      );
      tableRows = [];
    }
  }

  for (const rawLine of lines) {
    if (rawLine.includes('\x0c')) {
      explicitPages += 1;
    }
    const line = rawLine.replace(/\x0c/g, '').trimEnd();

    if (line.includes('\x07')) {
      const parts = line.split('\x07');
      for (let idx = 0; idx < parts.length - 1; idx += 1) {
        currentCells.push(parts[idx].trim());
      }
      if (line.endsWith('\x07\x07') || currentCells.length > 0) {
        const cleaned = currentCells.filter(
          (cell, i) => !(i === currentCells.length - 1 && cell === ''),
        );
        if (cleaned.length > 0) {
          tableRows.push(cleaned);
          plainLines.push(cleaned.join(' | '));
        }
        currentCells = [];
      }
      continue;
    }

    flushTable();
    const trimmed = line.trim();
    if (!trimmed) continue;

    plainLines.push(trimmed);
    htmlBlocks.push(`<p class="doc-p">${escapeHtml(trimmed)}</p>`);
  }

  flushTable();

  const plainText = plainLines.join('\n').trim();
  const wordCount = plainText ? plainText.split(/\s+/).filter(Boolean).length : 0;
  const pages = Math.max(1, explicitPages + 1, Math.ceil(wordCount / 350));

  return {
    html:
      htmlBlocks.join('\n') ||
      '<p class="doc-empty-notice">This Word (.doc) file contains no extractable text. Use the Download button to open it in Microsoft Word.</p>',
    pages,
    plainText,
  };
}

export function convertDocBufferToHtml(buffer: Buffer): {
  html: string;
  pages: number;
  plainText: string;
} {
  if (isZipBuffer(buffer)) {
    return convertDocxBufferToHtml(buffer);
  }

  const headAscii = buffer.subarray(0, Math.min(512, buffer.length)).toString('latin1').trimStart();

  if (headAscii.startsWith('{\\rtf')) {
    const rtfText = parseRtfToText(buffer.toString('latin1'));
    return formatPlainWordTextToHtml(rtfText);
  }

  if (
    headAscii.startsWith('<?xml') ||
    headAscii.toLowerCase().startsWith('<html') ||
    headAscii.toLowerCase().startsWith('<!doctype html')
  ) {
    const xmlStr = buffer.toString('utf8');
    const textWithBreaks = xmlStr
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<\/(p|div|h[1-6]|li|tr|w:p)>/gi, '\n')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, '');
    return formatPlainWordTextToHtml(decodeXmlEntities(textWithBreaks));
  }

  if (isOle2Buffer(buffer)) {
    const streams = extractOle2Streams(buffer);
    const extracted =
      extractWord97TextFromOle2(streams) ??
      extractPrintableRunsFromBuffer(buffer);
    return formatPlainWordTextToHtml(extracted);
  }

  return formatPlainWordTextToHtml(buffer.toString('utf8'));
}

export async function inspectUploadedDocument(
  filePath: string,
  originalName: string,
  byteSize: number,
): Promise<{ fileSize: string; pages: number | null }> {
  const fileSize = formatByteSize(byteSize);
  const ext = extractNormalizedExtension(originalName);

  try {
    const buffer = await readFile(filePath);
    if (ext === 'pdf' || isPdfBuffer(buffer)) {
      return { fileSize, pages: countPdfPages(buffer) };
    }
    if (ext === 'docx' || (ext === 'doc' && isZipBuffer(buffer))) {
      const { pages } = convertDocxBufferToHtml(buffer);
      return { fileSize, pages };
    }
    if (ext === 'doc') {
      const { pages } = convertDocBufferToHtml(buffer);
      return { fileSize, pages };
    }
  } catch {
    // Non-fatal: still persist upload even if page inspection cannot parse file
  }

  return { fileSize, pages: null };
}

export async function buildSubmissionPreviewPayload(
  resolvedPath: string,
  fileName: string,
  storedFileSize?: string | null,
  storedPages?: number | null,
): Promise<SubmissionPreviewPayload> {
  const buffer = await readFile(resolvedPath);
  const ext = extractNormalizedExtension(fileName);
  const mimeType = resolveSubmissionMimeType(fileName, buffer);
  const fileSize = storedFileSize || formatByteSize(buffer.length);

  if (ext === 'pdf' || isPdfBuffer(buffer)) {
    return {
      kind: 'pdf',
      fileName,
      extension: ext || 'pdf',
      mimeType: 'application/pdf',
      fileSize,
      pages: storedPages ?? countPdfPages(buffer),
    };
  }

  if (
    ['png', 'jpg', 'jpeg'].includes(ext) ||
    isPngBuffer(buffer) ||
    isJpegBuffer(buffer)
  ) {
    return {
      kind: 'image',
      fileName,
      extension: ext || 'png',
      mimeType,
      fileSize,
      pages: 1,
    };
  }

  if (ext === 'docx') {
    const parsed = convertDocxBufferToHtml(buffer);
    return {
      kind: 'docx',
      fileName,
      extension: 'docx',
      mimeType,
      fileSize,
      pages: storedPages ?? parsed.pages,
      html: parsed.html,
    };
  }

  if (ext === 'doc') {
    const parsed = convertDocBufferToHtml(buffer);
    return {
      kind: 'doc',
      fileName,
      extension: 'doc',
      mimeType,
      fileSize,
      pages: storedPages ?? parsed.pages,
      html: parsed.html,
    };
  }

  return {
    kind: 'unsupported',
    fileName,
    extension: ext,
    mimeType,
    fileSize,
    pages: storedPages ?? null,
  };
}
