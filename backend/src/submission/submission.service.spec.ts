import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { deflateRawSync } from 'node:zlib';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { SubmissionService } from './submission.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  buildSubmissionPreviewPayload,
  convertDocBufferToHtml,
  convertDocxBufferToHtml,
  countPdfPages,
} from './document-preview.util.js';

function buildTestZip(entries: Array<{ name: string; data: Buffer }>): Buffer {
  const localParts: Buffer[] = [];
  const cdParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, 'utf8');
    const compressed = deflateRawSync(entry.data);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0, 6);
    localHeader.writeUInt16LE(8, 8); // deflate
    localHeader.writeUInt32LE(0, 14); // crc32 (unused by reader)
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(entry.data.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    const cdHeader = Buffer.alloc(46);
    cdHeader.writeUInt32LE(0x02014b50, 0);
    cdHeader.writeUInt16LE(20, 4);
    cdHeader.writeUInt16LE(20, 6);
    cdHeader.writeUInt16LE(0, 8);
    cdHeader.writeUInt16LE(8, 10);
    cdHeader.writeUInt32LE(0, 16);
    cdHeader.writeUInt32LE(compressed.length, 20);
    cdHeader.writeUInt32LE(entry.data.length, 24);
    cdHeader.writeUInt16LE(nameBuf.length, 28);
    cdHeader.writeUInt16LE(0, 30);
    cdHeader.writeUInt16LE(0, 32);
    cdHeader.writeUInt32LE(offset, 42);

    localParts.push(localHeader, nameBuf, compressed);
    cdParts.push(cdHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const cdBuffer = Buffer.concat(cdParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cdBuffer.length, 12);
  eocd.writeUInt32LE(offset, 16);

  return Buffer.concat([...localParts, cdBuffer, eocd]);
}

function buildSampleDocxBuffer(): Buffer {
  const onePixelPng = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    'base64',
  );

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
            xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
            xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
  <w:body>
    <w:p>
      <w:pPr><w:pStyle w:val="Heading1"/></w:pPr>
      <w:r><w:t>Database Normalization Report</w:t></w:r>
    </w:p>
    <w:p>
      <w:r><w:rPr><w:b/></w:rPr><w:t>Third Normal Form</w:t></w:r>
      <w:r><w:t xml:space="preserve"> eliminates transitive dependencies &amp; &lt;script&gt;alert(1)&lt;/script&gt;.</w:t></w:r>
    </w:p>
    <w:p>
      <w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr></w:pPr>
      <w:r><w:t>Primary keys uniquely identify rows</w:t></w:r>
    </w:p>
    <w:tbl>
      <w:tr>
        <w:trPr><w:tblHeader/></w:trPr>
        <w:tc><w:p><w:r><w:t>Entity</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>Normal Form</w:t></w:r></w:p></w:tc>
      </w:tr>
      <w:tr>
        <w:tc><w:p><w:r><w:t>Submission</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>3NF</w:t></w:r></w:p></w:tc>
      </w:tr>
    </w:tbl>
    <w:p>
      <w:r>
        <w:drawing>
          <a:blip r:embed="rIdImg1"/>
        </w:drawing>
      </w:r>
    </w:p>
  </w:body>
</w:document>`;

  const stylesXml = `<?xml version="1.0" encoding="UTF-8"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:style w:type="paragraph" w:styleId="Heading1">
    <w:name w:val="heading 1"/>
  </w:style>
</w:styles>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rIdImg1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/diagram.png"/>
</Relationships>`;

  const appXml = `<?xml version="1.0" encoding="UTF-8"?>
<Properties><Pages>3</Pages></Properties>`;

  return buildTestZip([
    { name: 'word/document.xml', data: Buffer.from(documentXml, 'utf8') },
    { name: 'word/styles.xml', data: Buffer.from(stylesXml, 'utf8') },
    { name: 'word/_rels/document.xml.rels', data: Buffer.from(relsXml, 'utf8') },
    { name: 'docProps/app.xml', data: Buffer.from(appXml, 'utf8') },
    { name: 'word/media/diagram.png', data: onePixelPng },
  ]);
}

describe('SubmissionService & Document Preview Engine', () => {
  let service: SubmissionService;
  let tempDir: string;

  const prismaMock = {
    assignment: { findUnique: vi.fn() },
    student: { findUnique: vi.fn() },
    faculty: { findUnique: vi.fn() },
    enrollment: { findFirst: vi.fn() },
    submission: {
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      findMany: vi.fn(),
    },
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    tempDir = await mkdtemp(path.join(tmpdir(), 'turnly-sub-spec-'));

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SubmissionService,
        { provide: PrismaService, useValue: prismaMock },
      ],
    }).compile();

    service = module.get<SubmissionService>(SubmissionService);
  });

  afterEach(async () => {
    await rm(tempDir, { recursive: true, force: true });
  });

  describe('document-preview.util (.docx, .doc, and .pdf)', () => {
    it('converts a zipped .docx buffer into sanitized semantic HTML with headings, lists, tables, images, and page count', () => {
      const docxBuf = buildSampleDocxBuffer();
      const parsed = convertDocxBufferToHtml(docxBuf);

      expect(parsed.pages).toBe(3);
      expect(parsed.html).toContain('<h1 class="doc-h1">Database Normalization Report</h1>');
      expect(parsed.html).toContain('<strong>Third Normal Form</strong>');
      expect(parsed.html).toContain('<ul class="doc-list"><li>Primary keys uniquely identify rows</li></ul>');
      expect(parsed.html).toContain('<table class="doc-table">');
      expect(parsed.html).toContain('<th><p class="doc-p">Entity</p></th>');
      expect(parsed.html).toContain('data:image/png;base64,');
      // Escapes raw script tags inside Word text runs
      expect(parsed.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
      expect(parsed.html).not.toContain('<script>');
    });

    it('converts RTF-formatted and HTML-formatted .doc buffers into clean escaped paragraphs', () => {
      const rtfDoc = Buffer.from(
        '{\\rtf1\\ansi{\\fonttbl{\\f0 Arial;}}\\f0\\pard Student Essay Title\\par This is the actual .doc body content.\\par}',
        'latin1',
      );
      const rtfParsed = convertDocBufferToHtml(rtfDoc);
      expect(rtfParsed.html).toContain('Student Essay Title');
      expect(rtfParsed.html).toContain('This is the actual .doc body content.');

      const htmlDoc = Buffer.from(
        '<html><body><h1>Lab Findings</h1><p>Query latency dropped by 45%.</p><script>evil()</script></body></html>',
        'utf8',
      );
      const htmlParsed = convertDocBufferToHtml(htmlDoc);
      expect(htmlParsed.html).toContain('Lab Findings');
      expect(htmlParsed.html).toContain('Query latency dropped by 45%.');
      expect(htmlParsed.html).not.toContain('<script>');
      expect(htmlParsed.html).not.toContain('evil()');
    });

    it('counts PDF pages and builds preview payloads for real .pdf and .docx files on disk', async () => {
      const pdfBytes = Buffer.from(
        '%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Count 2 >> endobj\n3 0 obj << /Type /Page >> endobj\n4 0 obj << /Type /Page >> endobj\n%%EOF',
        'latin1',
      );
      expect(countPdfPages(pdfBytes)).toBe(2);

      const pdfPath = path.join(tempDir, 'report.pdf');
      await writeFile(pdfPath, pdfBytes);
      const pdfPreview = await buildSubmissionPreviewPayload(pdfPath, 'report.pdf');
      expect(pdfPreview).toMatchObject({
        kind: 'pdf',
        fileName: 'report.pdf',
        mimeType: 'application/pdf',
        pages: 2,
      });

      const docxPath = path.join(tempDir, 'essay.docx');
      await writeFile(docxPath, buildSampleDocxBuffer());
      const docxPreview = await buildSubmissionPreviewPayload(docxPath, 'essay.docx');
      expect(docxPreview.kind).toBe('docx');
      expect(docxPreview.pages).toBe(3);
      expect(docxPreview.html).toContain('Database Normalization Report');
    });
  });

  describe('SubmissionService.submit', () => {
    it('persists physical filePath, formatted fileSize, extracted page count, and trimmed note for a .docx upload', async () => {
      const docxBuf = buildSampleDocxBuffer();
      const uploadedPath = path.join(tempDir, 'uuid-essay.docx');
      await writeFile(uploadedPath, docxBuf);

      prismaMock.assignment.findUnique.mockResolvedValue({
        assignmentId: 7,
        courseId: 3,
        status: 'published',
        dueDate: new Date('2099-12-31T23:59:00Z'),
        course: { courseId: 3, archived: false, facultyId: 2 },
      });
      prismaMock.student.findUnique.mockResolvedValue({ studentId: 11 });
      prismaMock.enrollment.findFirst.mockResolvedValue({ enrollmentId: 1, status: 'Active' });
      prismaMock.submission.findFirst.mockResolvedValue(null);
      prismaMock.submission.create.mockImplementation(async ({ data }) => ({
        submissionId: 99,
        ...data,
      }));

      const multerFile = {
        originalname: 'Final_Analysis.docx',
        filename: 'uuid-essay.docx',
        path: uploadedPath,
        size: docxBuf.length,
      } as Express.Multer.File;

      const result = await service.submit(42, 7, multerFile, '  Submitted final Word document  ');

      expect(prismaMock.submission.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          assignmentId: 7,
          studentId: 11,
          fileName: 'Final_Analysis.docx',
          filePath: 'uploads/submissions/uuid-essay.docx',
          pages: 3,
          note: 'Submitted final Word document',
          status: 'Submitted',
        }),
      });
      expect(result).toMatchObject({
        id: 99,
        fileName: 'Final_Analysis.docx',
        filePath: 'uploads/submissions/uuid-essay.docx',
        pages: 3,
        note: 'Submitted final Word document',
        status: 'submitted',
      });
    });

    it('rejects replacing an already-Graded submission and blocks unpublished assignments', async () => {
      const uploadedPath = path.join(tempDir, 'attempt.pdf');
      await writeFile(uploadedPath, Buffer.from('%PDF-1.4\n%%EOF'));
      const multerFile = {
        originalname: 'attempt.pdf',
        filename: 'attempt.pdf',
        path: uploadedPath,
        size: 16,
      } as Express.Multer.File;

      prismaMock.assignment.findUnique.mockResolvedValueOnce({
        assignmentId: 7,
        courseId: 3,
        status: 'draft',
        dueDate: new Date('2099-12-31T23:59:00Z'),
        course: { courseId: 3, archived: false },
      });

      await expect(service.submit(42, 7, multerFile)).rejects.toThrow(NotFoundException);

      await writeFile(uploadedPath, Buffer.from('%PDF-1.4\n%%EOF'));
      prismaMock.assignment.findUnique.mockResolvedValueOnce({
        assignmentId: 7,
        courseId: 3,
        status: 'published',
        dueDate: new Date('2099-12-31T23:59:00Z'),
        course: { courseId: 3, archived: false },
      });
      prismaMock.student.findUnique.mockResolvedValueOnce({ studentId: 11 });
      prismaMock.enrollment.findFirst.mockResolvedValueOnce({ enrollmentId: 1, status: 'Active' });
      prismaMock.submission.findFirst.mockResolvedValueOnce({
        submissionId: 50,
        status: 'Graded',
      });

      await expect(service.submit(42, 7, multerFile)).rejects.toThrow(BadRequestException);
    });
  });
});
