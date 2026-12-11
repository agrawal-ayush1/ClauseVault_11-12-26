import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import type { PageContent } from '../src/types.ts';

interface TextItemLike {
  str?: string;
  hasEOL?: boolean;
  transform?: number[];
}

export async function extractPdfPages(buffer: Buffer): Promise<PageContent[]> {
  if (buffer.length < 5) {
    throw new Error('Uploaded file is empty or too small to be a valid PDF.');
  }

  // Validate PDF magic bytes (%PDF-)
  const header = buffer.subarray(0, 1024).toString('latin1');
  if (!header.includes('%PDF-')) {
    throw new Error('Invalid file format. Please upload a valid PDF document.');
  }

  const uint8 = new Uint8Array(buffer);
  const loadingTask = pdfjsLib.getDocument({
    data: uint8,
    useSystemFonts: true,
    disableFontFace: true,
  });

  const pdfDoc = await loadingTask.promise;
  const numPages = pdfDoc.numPages;

  if (numPages === 0) {
    throw new Error('The uploaded PDF contains zero pages.');
  }

  const pages: PageContent[] = [];

  for (let pageNum = 1; pageNum <= numPages; pageNum++) {
    const page = await pdfDoc.getPage(pageNum);
    const textContent = await page.getTextContent();
    const items = textContent.items as TextItemLike[];

    const lines: string[] = [];
    let currentLine = '';
    let lastY: number | null = null;

    for (const item of items) {
      const str = item.str ?? '';
      const y = Array.isArray(item.transform) ? item.transform[5] : null;

      if (lastY !== null && y !== null && Math.abs(y - lastY) > 4) {
        if (currentLine.trim()) {
          lines.push(currentLine.trim());
        }
        // Large vertical gap indicates paragraph break
        if (Math.abs(y - lastY) > 16) {
          lines.push('');
        }
        currentLine = str;
      } else {
        if (currentLine && str && !currentLine.endsWith(' ') && !str.startsWith(' ')) {
          currentLine += ' ' + str;
        } else {
          currentLine += str;
        }
      }

      if (item.hasEOL) {
        if (currentLine.trim()) {
          lines.push(currentLine.trim());
        }
        currentLine = '';
      }

      if (y !== null) {
        lastY = y;
      }
    }

    if (currentLine.trim()) {
      lines.push(currentLine.trim());
    }

    const pageText = lines
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();

    pages.push({
      page: pageNum,
      text: pageText,
    });
  }

  await loadingTask.destroy();

  const nonEmptyPages = pages.filter((p) => p.text.length > 0);
  if (nonEmptyPages.length === 0) {
    throw new Error(
      'No extractable text was found in this PDF. It may be a scanned image-only PDF without an embedded text layer.',
    );
  }

  return pages;
}
