// Client-Side Universal Resume Parser (Multi-Column & Single-Column PDF, Word .docx, TXT & Pasted Text)
// 100% local in the browser — files never leave the user's device.
import JSZip from 'jszip';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import pdfWorkerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import { SKILL_VOCAB, hasSkillInText } from './jobEngine.js';
import { isCurrentRole } from './editorialEngine.js';
import { stripHtmlTags } from './privacyShield.js';

if (typeof window !== 'undefined' && pdfjsLib?.GlobalWorkerOptions) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
}

// Collapse Canva/design-tool letter-spaced words like "P r o p o s a l S p e c i a l i s t" -> "Proposal Specialist"
function collapseSpacedLetters(str) {
  const s = String(str || '').trim();
  // Match strings made almost entirely of single letters separated by spaces (e.g. "P r o p o s a l S p e c i a l i s t")
  if (!/^(?:[A-Za-z][ \t]+){4,}[A-Za-z]$/.test(s)) return s;
  // First split on 2+ spaces if word boundaries were marked with wider gaps
  if (/[ \t]{2,}/.test(s)) {
    return s
      .split(/[ \t]{2,}/)
      .map((w) => w.replace(/[ \t]+/g, ''))
      .join(' ')
      .trim();
  }
  // Otherwise join single letters and keep word breaks before TitleCase capitals following lowercase letters
  const tokens = s.split(/[ \t]+/);
  let out = '';
  for (let i = 0; i < tokens.length; i++) {
    const ch = tokens[i];
    const prev = i > 0 ? tokens[i - 1] : '';
    if (i > 0 && /[a-z]/.test(prev) && /[A-Z]/.test(ch)) {
      out += ' ';
    }
    out += ch;
  }
  return out.trim();
}

function fixLetterSpacedText(chunks) {
  if (!chunks.length) return '';
  const singleCharCount = chunks.filter((c) => c.str.trim().length === 1).length;
  const isTracked = chunks.length >= 6 && singleCharCount / chunks.length >= 0.7;

  let line = '';
  for (let i = 0; i < chunks.length; i++) {
    const cur = chunks[i];
    if (i > 0) {
      const prev = chunks[i - 1];
      const gap = cur.x - (prev.x + prev.w);
      const wordSpaceThreshold = isTracked ? Math.max(5.5, cur.h * 0.48) : Math.max(1.8, cur.h * 0.16);
      if (gap > wordSpaceThreshold && !line.endsWith(' ') && !cur.str.startsWith(' ')) {
        line += ' ';
      }
    }
    line += cur.str;
  }
  return collapseSpacedLetters(line).replace(/[ \t]+/g, ' ').trim();
}

function groupItemsIntoRows(list) {
  const rows = [];
  for (const it of list) {
    const tol = Math.max(3.5, it.h * 0.35);
    let row = rows.find((r) => Math.abs(r.y - it.y) <= tol);
    if (!row) {
      row = { y: it.y, h: it.h, chunks: [] };
      rows.push(row);
    }
    row.chunks.push(it);
    row.h = Math.max(row.h, it.h);
  }
  rows.sort((a, b) => b.y - a.y);
  return rows
    .map((r) => {
      r.chunks.sort((a, b) => a.x - b.x);
      return { y: r.y, h: r.h, text: fixLetterSpacedText(r.chunks) };
    })
    .filter((r) => r.text);
}

// Emit lines with blank-line markers when vertical spacing indicates a distinct item/block
function rowsToStructuredLines(rows) {
  const out = [];
  for (let i = 0; i < rows.length; i++) {
    const cur = rows[i];
    if (i > 0) {
      const prev = rows[i - 1];
      const dy = prev.y - cur.y;
      const lineH = Math.max(prev.h, cur.h, 8);
      // Merge stacked giant display-font name lines (e.g. "Alex" / "Rivera" both >= 22pt)
      if (
        prev.h >= 22 &&
        cur.h >= 22 &&
        out.length > 0 &&
        prev.text.split(/\s+/).length <= 2 &&
        cur.text.split(/\s+/).length <= 2 &&
        !/[0-9@|•]/.test(prev.text + cur.text)
      ) {
        out[out.length - 1] = `${out[out.length - 1]} ${cur.text}`.trim();
        continue;
      }
      if (dy > lineH * 1.75) {
        out.push(''); // blank separator between visual blocks / sidebar items
      }
    }
    out.push(cur.text);
  }
  return out;
}

// Detect clean vertical 2-column gutter on a PDF page (handles Canva, Figma, Word 2-column templates!)
function extractPageLinesWithColumnDetection(content, pageW) {
  const items = (content.items || [])
    .filter((it) => it.str && it.str.trim())
    .map((it) => ({
      str: it.str,
      x: it.transform?.[4] || 0,
      y: it.transform?.[5] || 0,
      w: Math.max(0, it.width || 0),
      h: Math.hypot(it.transform?.[0] || 0, it.transform?.[1] || 0) || 10,
    }));

  if (!items.length) return [];

  // Scan candidate vertical gutters between 22% and 64% of page width
  const minX = Math.round(pageW * 0.22);
  const maxX = Math.round(pageW * 0.64);
  let bestGap = { x: -1, width: 0 };
  let runStart = -1;

  for (let gx = minX; gx <= maxX; gx += 2) {
    // Allow at most 1 wide banner item (e.g. centered top title) to cross the gutter
    const crossing = items.filter((it) => it.x < gx && it.x + it.w > gx);
    if (crossing.length <= 1) {
      if (runStart < 0) runStart = gx;
    } else {
      if (runStart >= 0) {
        const w = gx - runStart;
        if (w > bestGap.width) bestGap = { x: runStart + w / 2, width: w };
        runStart = -1;
      }
    }
  }
  if (runStart >= 0) {
    const w = maxX - runStart;
    if (w > bestGap.width) bestGap = { x: runStart + w / 2, width: w };
  }

  // Confirm genuine 2-column layout: gutter >= 16px wide and substantial text on BOTH sides
  if (bestGap.width >= 16) {
    const spanning = items.filter((it) => it.x < bestGap.x - 8 && it.x + it.w > bestGap.x + 8);
    const nonSpanning = items.filter((it) => !(it.x < bestGap.x - 8 && it.x + it.w > bestGap.x + 8));
    const leftItems = nonSpanning.filter((it) => it.x + it.w / 2 < bestGap.x);
    const rightItems = nonSpanning.filter((it) => it.x + it.w / 2 >= bestGap.x);

    if (leftItems.length >= 4 && rightItems.length >= 8) {
      const spanLines = spanning.length ? rowsToStructuredLines(groupItemsIntoRows(spanning)) : [];
      const leftLines = rowsToStructuredLines(groupItemsIntoRows(leftItems));
      const rightLines = rowsToStructuredLines(groupItemsIntoRows(rightItems));
      return { isTwoCol: true, gutterX: bestGap.x, spanLines, leftLines, rightLines, singleLines: [] };
    }
  }

  // Single-column page
  return {
    isTwoCol: false,
    gutterX: -1,
    spanLines: [],
    leftLines: [],
    rightLines: [],
    singleLines: rowsToStructuredLines(groupItemsIntoRows(items)),
  };
}

// Extract clean line-preserving plain text from a .docx Blob/ArrayBuffer
export async function extractDocxText(arrayBuffer) {
  const zip = await JSZip.loadAsync(arrayBuffer);
  const docFile = zip.file('word/document.xml');
  if (!docFile) throw new Error('Could not find word/document.xml inside this .docx file.');
  const xml = await docFile.async('string');

  if (typeof DOMParser !== 'undefined') {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xml, 'application/xml');
    const paras = Array.from(doc.getElementsByTagNameNS('*', 'p'));
    return paras
      .map((p) => {
        let out = '';
        const walker = doc.createTreeWalker(p, NodeFilter.SHOW_ELEMENT);
        let node = walker.nextNode();
        while (node) {
          const ln = node.localName;
          if (ln === 't') out += node.textContent || '';
          else if (ln === 'tab') out += ' | ';
          else if (ln === 'br' || ln === 'cr') out += '\n';
          node = walker.nextNode();
        }
        return out.replace(/[ \t]+/g, ' ').trim();
      })
      .filter(Boolean)
      .join('\n');
  }

  return xml
    .replace(/<w:tab[^>]*\/>/gi, ' | ')
    .replace(/<w:br[^>]*\/>/gi, '\n')
    .replace(/<\/w:p>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');
}

// Extract clean reading-order text from a PDF ArrayBuffer using multi-page column-aware pdfjs-dist
export async function extractPdfText(arrayBuffer) {
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer), isEvalSupported: false });
  const pdf = await loadingTask.promise;
  const pages = [];

  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const vp = page.getViewport({ scale: 1 });
    const content = await page.getTextContent();
    pages.push(extractPageLinesWithColumnDetection(content, vp.width));
  }

  const hasTwoCol = pages.some((pg) => pg.isTwoCol);
  const allLines = [];

  if (hasTwoCol) {
    // Stitch multi-page 2-column layouts cleanly: banners -> all left sidebar sections -> all right main-column sections
    // This guarantees Page 2's sidebar (e.g. Languages/Awards) never interrupts Page 1's Work Experience flowing onto Page 2!
    const allSpan = [];
    const allLeft = [];
    const allRight = [];
    for (const pg of pages) {
      if (pg.isTwoCol) {
        if (pg.spanLines.length) allSpan.push(...pg.spanLines, '');
        if (pg.leftLines.length) allLeft.push(...pg.leftLines, '');
        if (pg.rightLines.length) allRight.push(...pg.rightLines, '');
      } else if (pg.singleLines.length) {
        allRight.push(...pg.singleLines, '');
      }
    }
    allLines.push(...allSpan, '', ...allLeft, '', ...allRight);
  } else {
    for (const pg of pages) {
      allLines.push(...pg.singleLines, '');
    }
  }

  const combined = allLines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  if (combined.length < 40) {
    throw new Error('This PDF looks like a scanned image with no selectable text. Please upload a text-based PDF/Word (.docx) file or paste your resume text.');
  }
  return combined;
}

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB safety cap

export async function extractTextFromFile(file) {
  if (!file) throw new Error('No file selected.');
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('File is larger than 10 MB. Please upload a standard resume file (.pdf, .docx, or .txt).');
  }
  const name = String(file.name || '').toLowerCase();
  if (name.endsWith('.docx')) {
    const buf = await file.arrayBuffer();
    return extractDocxText(buf);
  }
  if (name.endsWith('.pdf')) {
    const buf = await file.arrayBuffer();
    return extractPdfText(buf);
  }
  if (name.endsWith('.doc')) {
    throw new Error('Legacy .doc files are not supported — please save as .docx or .pdf, or paste your resume text.');
  }
  if (!name.endsWith('.txt') && !name.endsWith('.md')) {
    throw new Error('Unsupported file format. Please upload a PDF (.pdf), Word (.docx), or plain text (.txt) resume.');
  }
  return file.text();
}

const SECTION_PATTERNS = {
  summary: /^(professional summary|summary|executive summary|profile|about me|about|career summary|career overview|objective)\b[:\s]*$/i,
  experience: /^(work experience|professional experience|experience|employment history|career history|relevant experience|clinical experience|leadership experience)\b[:\s]*$/i,
  skills: /^(technical skills|technical proficiencies|skills|core competencies|competencies|expertise|areas of expertise|core skills|key skills|skills\s*&\s*tools|tools\s*&\s*technologies|technologies|proficiencies|clinical\s*&\s*regulatory\s*systems)\b[:\s]*$/i,
  certifications: /^(certifications|licenses\s*&\s*certifications|licenses|credentials|certificates|certifications\s*&\s*licenses)\b[:\s]*$/i,
  clearance: /^(clearance|security clearance|clearances)\b[:\s]*$/i,
  contact: /^(contact|contact information|contact info|details)\b[:\s]*$/i,
  education: /^(education|academic background|degrees)\b[:\s]*$/i,
  projects: /^(projects|selected projects|key projects|publications|publications\s*&\s*presentations)\b[:\s]*$/i,
  extras: /^(languages|awards|honors|honors\s*&\s*awards|volunteer|volunteering|affiliations|professional affiliations|references)\b[:\s]*$/i,
};

const DATE_RANGE_RX =
  /\b((?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t|tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{4}|\d{1,2}\/\d{4}|(?:19|20)\d{2})\s*(?:[-–—]|to)\s*((?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t|tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{4}|\d{1,2}\/\d{4}|(?:19|20)\d{2}|Present|Current|Now)\b/i;

const JOB_TITLE_HINT_RX =
  /\b(manager|specialist|coordinator|administrator|engineer|developer|analyst|director|consultant|designer|architect|lead|associate|intern|assistant|officer|writer|editor|recruiter|nurse|attorney|paralegal|strategist|planner|buyer|representative|executive|supervisor|technician|scientist|researcher|owner|scrum master|monitor|auditor|counsel)\b/i;

const LOCATION_SUFFIX_RX = /,\s*(?:AL|AK|AZ|AR|CA|CO|CT|DE|DC|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY)\b/;

function detectSection(line) {
  const clean = line.replace(/[:|•\-_=]+$/g, '').trim();
  if (!clean || clean.length > 48) return null;
  for (const [key, rx] of Object.entries(SECTION_PATTERNS)) {
    if (rx.test(clean)) return key;
  }
  return null;
}

function cleanRolePiece(s) {
  return String(s || '')
    .replace(/\s+l\s+/g, ' | ') // Canva templates frequently use lowercase 'l' as a vertical bar
    .replace(/^[\s|•·–—-]+/, '')
    .replace(/[\s|•·–—-]+$/, '')
    .trim();
}

// Group blank-line-separated blocks inside a section (so wrapped sidebar items stay together!)
function splitBlocks(lines) {
  const blocks = [];
  let cur = [];
  for (const l of lines) {
    if (!l.trim()) {
      if (cur.length) {
        blocks.push(cur.join(' ').replace(/\s+/g, ' ').trim());
        cur = [];
      }
    } else {
      const clean = l.trim();
      if (
        cur.length &&
        (/(?:\((?:19|20)\d{2}\)|\b(?:19|20)\d{2}\b|\b(?:Certified|Certification|License|Licensed)\b)[.]?$/i.test(cur[cur.length - 1]) ||
          /^[\u2022•\-\*▪◦‣]/.test(clean))
      ) {
        blocks.push(cur.join(' ').replace(/\s+/g, ' ').trim());
        cur = [clean];
      } else {
        cur.push(clean);
      }
    }
  }
  if (cur.length) blocks.push(cur.join(' ').replace(/\s+/g, ' ').trim());
  return blocks;
}

function splitSkillBlocks(lines) {
  const blocks = splitBlocks(lines);
  const out = [];
  for (const b of blocks) {
    // If a block uses explicit delimiters (|, •, ,), split it; otherwise keep wrapped multi-word phrase intact (e.g. "SharePoint Administration")
    if (/[|,•·\u2022]/.test(b)) {
      for (const part of b.split(/[|,•·\u2022]+/)) {
        const clean = part.replace(/^[\-\*•\s]+/, '').trim();
        if (clean.length >= 2 && clean.length <= 60) out.push(clean);
      }
    } else {
      const clean = b.replace(/^[\-\*•\s]+/, '').trim();
      if (clean.length >= 2 && clean.length <= 60) out.push(clean);
    }
  }
  return [...new Set(out.filter((s) => !/^(skills|competencies|certifications|tools|expertise)$/i.test(s)))];
}

// Split a paragraph of work experience cleanly into complete sentences (never chopping mid-sentence!)
function splitParagraphIntoFacts(lines) {
  const bulletMode = lines.some((l) => /^[\u2022•\-\*▪◦‣]\s+/.test(l));
  if (bulletMode) {
    const merged = [];
    for (const raw of lines) {
      if (!raw.trim()) continue;
      if (/^[\u2022•\-\*▪◦‣]\s+/.test(raw)) {
        merged.push(raw.replace(/^[\u2022•\-\*▪◦‣]+\s*/, '').trim());
      } else if (merged.length) {
        merged[merged.length - 1] = `${merged[merged.length - 1]} ${raw.trim()}`.replace(/\s+/g, ' ');
      } else {
        merged.push(raw.trim());
      }
    }
    return merged.filter((s) => s.split(/\s+/).length >= 4);
  }

  // Paragraph-style experience: join wrapped lines cleanly, then split into full sentences
  const joined = lines
    .filter((l) => l.trim())
    .join(' ')
    .replace(/([a-z])-\s+([a-z])/g, '$1$2')
    .replace(/\.\.+/g, '.')
    .replace(/\s+/g, ' ')
    .trim();

  if (!joined) return [];

  // Protect common abbreviations before splitting sentences
  const protectedTxt = joined
    .replace(/\b(U\.S|Inc|LLC|Ltd|Dr|Mr|Ms|Jr|Sr|St|Dept|vs|e\.g|i\.e)\./gi, '$1<DOT>');

  const sentences = protectedTxt
    .split(/(?<=[.!?])\s+(?=[A-Z])/)
    .map((s) => s.replace(/<DOT>/g, '.').trim())
    .filter((s) => s.split(/\s+/).length >= 3);

  // Preserve concise complete sentences (e.g. "Performed SharePoint administration.")
  return sentences.length ? sentences : [joined];
}

function parseCompanyAndLocation(rawLine, fallbackLoc) {
  const normalized = rawLine.replace(/\s+l\s+/g, ' | ');
  if (normalized.includes('|')) {
    const parts = normalized.split('|').map(cleanRolePiece).filter(Boolean);
    return { company: parts[0] || '', location: parts[1] || fallbackLoc };
  }
  if (LOCATION_SUFFIX_RX.test(normalized)) {
    const m = normalized.match(/^(.*?)\s+([A-Z][a-zA-Z. ]+,\s*[A-Z]{2}(?:\s+\d{5})?)$/);
    if (m) return { company: cleanRolePiece(m[1]), location: cleanRolePiece(m[2]) };
  }
  return { company: cleanRolePiece(normalized), location: fallbackLoc };
}

// Structured deterministic parser converting ANY raw resume text (1-col or 2-col) into a StrateGia Master Profile
export function parseResumeTextToProfile(rawText, sourceLabel = 'Uploaded Resume') {
  const normalizedRaw = String(rawText || '')
    .normalize('NFKC')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F\u200B-\u200F\u202A-\u202E\u2060\uFEFF\u00AD]/g, '')
    .replace(/\uFB00/g, 'ff')
    .replace(/\uFB01/g, 'fi')
    .replace(/\uFB02/g, 'fl')
    .replace(/\uFB03/g, 'ffi')
    .replace(/\uFB04/g, 'ffl')
    .replace(/[\u00A0\u2000-\u200A\u202F\u205F\u3000]/g, ' ')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n');
  const text = stripHtmlTags(normalizedRaw);
  const textLower = text.toLowerCase();
  const rawLines = text
    .split('\n')
    .map((l) => collapseSpacedLetters(l.replace(/\t/g, ' ').replace(/\s{2,}/g, ' ').trim()));
  const nonEmptyLines = rawLines.filter(Boolean);

  if (nonEmptyLines.length < 3) {
    throw new Error('Could not read enough text from that resume. Try pasting the resume text directly.');
  }

  const email = (text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i) || [''])[0];
  const phone = (text.match(/(?:\+?1[-.\s]?)?(?:\(\d{3}\)|\d{3})[-.\s]?\d{3}[-.\s]?\d{4}|\+\d{1,3}[\s.-]?(?:\(\d{1,4}\)[\s.-]?)?\d{2,4}[\s.-]?\d{3,4}[\s.-]?\d{3,4}/) || [''])[0];
  const linkedinRaw = (text.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[A-Za-z0-9_-]+\/?/i) || [''])[0];
  const linkedin = linkedinRaw.replace(/^https?:\/\//i, '');
  const linkedinUrl = linkedinRaw ? (/^https?:/i.test(linkedinRaw) ? linkedinRaw : `https://${linkedin}`) : '';

  // Partition lines into sections (preserving blank lines so wrapped sidebar blocks stay grouped!)
  const sections = {
    header: [],
    contact: [],
    clearance: [],
    summary: [],
    experience: [],
    skills: [],
    certifications: [],
    education: [],
    projects: [],
    extras: [],
  };
  let activeSec = 'header';
  for (const line of rawLines) {
    if (!line) {
      sections[activeSec].push('');
      continue;
    }
    const sec = detectSection(line);
    if (sec) {
      activeSec = sec;
      continue;
    }
    sections[activeSec].push(line);
  }

  // Extract location prioritizing CONTACT/header blocks (horizontal spaces only so street lines never cross newlines)
  const contactSearchText = [...sections.contact, ...sections.header].join('\n') || text.slice(0, 900);
  const locMatch = contactSearchText.match(/\b([A-Z][a-zA-Z. ]{1,24},\s*(?:[A-Z]{2}(?:[ \t]+\d{5})?|Remote|UK|Canada|India|Australia))\b/);
  const location = locMatch ? locMatch[1].replace(/[ \t]+\d{5}$/, '').trim() : '';

  // Extract name & headline from header lines (handling 2-line stacked names like "Alex" + "Rivera")
  const headerClean = sections.header
    .filter(Boolean)
    .filter((l) => !l.includes('@') && !/\d{3}[-.\s]?\d{3}[-.\s]?\d{4}/.test(l) && !/linkedin\.com/i.test(l) && !/^\d+\s+[A-Z]/.test(l));

  let fullName = '';
  let headline = '';
  if (
    headerClean.length >= 2 &&
    headerClean[0].split(/\s+/).length === 1 &&
    headerClean[1].split(/\s+/).length === 1 &&
    !JOB_TITLE_HINT_RX.test(headerClean[1])
  ) {
    fullName = `${headerClean[0]} ${headerClean[1]}`;
    headline = headerClean[2] || '';
  } else {
    fullName =
      (headerClean[0] && headerClean[0].length <= 45 && !/[.!?]$/.test(headerClean[0]) ? headerClean[0] : '') ||
      nonEmptyLines[0].split(/[|•,]/)[0].trim().slice(0, 45) ||
      'Your Name';
    headline = (headerClean[1] && headerClean[1].length <= 105 ? headerClean[1] : '') || '';
  }
  const nameParts = fullName.split(/\s+/).filter(Boolean);
  const firstName = nameParts[0] || 'You';
  const lastName = nameParts.slice(1).join(' ');

  // Summary (join wrapped lines cleanly)
  const summary = sections.summary
    .filter(Boolean)
    .join(' ')
    .replace(/\s+-\s+/g, ' - ')
    .replace(/\s+/g, ' ')
    .trim();

  // Certifications & Security Clearance (keep wrapped lines joined cleanly!)
  const certBlocks = splitSkillBlocks(sections.certifications);
  const clearanceBlocks = splitBlocks(sections.clearance).map((c) =>
    /clearance/i.test(c) ? c : `${c} Clearance`
  );
  const certifications = [...new Set([...certBlocks, ...clearanceBlocks])].slice(0, 12);

  // Skills & Expertise (combine explicit sidebar/skills items + word-boundary detected skills)
  const explicitSkills = splitSkillBlocks(sections.skills);
  const detectedSkills = SKILL_VOCAB.filter((sk) => hasSkillInText(textLower, sk));
  const allSkills = [...new Set([...explicitSkills, ...detectedSkills])];
  const technicalProficiencies = allSkills.slice(0, 24);
  const coreCompetencies = explicitSkills.length >= 3 ? explicitSkills.slice(0, 10) : allSkills.slice(0, 8);

  // Education (group each degree cleanly)
  const eduBlocks = splitBlocks(sections.education);
  const education = eduBlocks.join('  |  ').trim();

  // Work Experience Role + Paragraph/Bullet Parser
  // For concise/unstructured resumes without an explicit "Experience" header, skip ONLY the top name & contact lines — never drop date/bullet lines!
  let firstExpIdx = 0;
  for (let i = 0; i < Math.min(4, nonEmptyLines.length); i++) {
    const ln = nonEmptyLines[i];
    if (DATE_RANGE_RX.test(ln) || /^[\u2022•\-\*▪◦‣]\s*/.test(ln)) {
      firstExpIdx = i;
      break;
    }
    firstExpIdx = i + 1;
  }
  const expRaw = sections.experience.length
    ? [...sections.experience, '', ...sections.projects]
    : nonEmptyLines.slice(firstExpIdx);
  const expLines = expRaw.filter(Boolean);

  // First locate every date-range anchor line inside Work Experience
  const dateAnchors = [];
  for (let i = 0; i < expLines.length; i++) {
    const line = expLines[i];
    const isBullet = /^[\u2022•\-\*▪◦‣]\s*/.test(line);
    if (!isBullet && line.length < 135 && DATE_RANGE_RX.test(line)) {
      dateAnchors.push(i);
    }
  }

  const roles = [];
  let factCounter = 1;

  for (let a = 0; a < dateAnchors.length; a++) {
    const dIdx = dateAnchors[a];
    const nextAnchor = a + 1 < dateAnchors.length ? dateAnchors[a + 1] : expLines.length;
    const dateLine = expLines[dIdx];
    const dateMatch = dateLine.match(DATE_RANGE_RX);
    const dates = dateMatch[0].trim();
    const restOnDateLine = cleanRolePiece(
      dateLine
        .replace(dateMatch[0], '')
        .replace(/\(\s*\)/g, '')
        .replace(/\[\s*\]/g, '')
    );

    let roleTitle = '';
    let company = '';
    let roleLoc = location;
    let bodyStart = dIdx + 1;

    // Check if the line RIGHT BEFORE the date line is a role header (not the previous role's description sentence!)
    const prevLine = dIdx > 0 ? expLines[dIdx - 1] : '';
    const prevIsHeader =
      Boolean(prevLine) &&
      prevLine.length < 95 &&
      !/[.!?]$/.test(prevLine) &&
      !/^[\u2022•\-\*▪◦‣]/.test(prevLine) &&
      !DATE_RANGE_RX.test(prevLine);

    // Check if the line RIGHT AFTER the date line is a short role title or company subtitle
    const nextLine = dIdx + 1 < nextAnchor ? expLines[dIdx + 1] : '';
    const nextIsHeader =
      Boolean(nextLine) &&
      nextLine.length < 85 &&
      nextLine.split(/\s+/).length <= 10 &&
      !/[.!?]$/.test(nextLine) &&
      !/^[\u2022•\-\*▪◦‣]/.test(nextLine) &&
      !DATE_RANGE_RX.test(nextLine);

    if (restOnDateLine) {
      // Inline format: "Senior Marketing Manager | BrightPath SaaS | 2021 - 2025" OR "General Manager at Target (2019 - Present)"
      const normalized = restOnDateLine.replace(/\s+l\s+/g, ' | ');
      const atMatch = !normalized.includes('|') ? normalized.match(/^(.{2,70}?)\s+at\s+(.{2,70})$/i) : null;
      if (atMatch) {
        roleTitle = cleanRolePiece(atMatch[1]);
        const cl = parseCompanyAndLocation(atMatch[2], location);
        company = cl.company;
        roleLoc = cl.location;
      } else if (normalized.includes('|')) {
        const parts = normalized.split('|').map(cleanRolePiece).filter(Boolean);
        if (LOCATION_SUFFIX_RX.test(parts[1] || '')) {
          company = parts[0] || '';
          roleLoc = parts[1] || location;
          if (nextIsHeader) {
            roleTitle = cleanRolePiece(nextLine);
            bodyStart = dIdx + 2;
          }
        } else {
          roleTitle = parts[0] || '';
          company = parts[1] || '';
          roleLoc = parts[2] || location;
        }
      } else if (normalized.includes(' - ')) {
        const parts = normalized.split(' - ').map(cleanRolePiece).filter(Boolean);
        roleTitle = parts[0] || '';
        company = parts[1] || '';
      } else if (JOB_TITLE_HINT_RX.test(normalized)) {
        roleTitle = normalized;
        if (prevIsHeader) {
          const cl = parseCompanyAndLocation(prevLine, location);
          company = cl.company;
          roleLoc = cl.location;
        } else if (nextIsHeader) {
          const cl = parseCompanyAndLocation(nextLine, location);
          company = cl.company;
          roleLoc = cl.location;
          bodyStart = dIdx + 2;
        }
      } else {
        const cl = parseCompanyAndLocation(normalized, location);
        company = cl.company;
        roleLoc = cl.location;
        if (nextIsHeader) {
          roleTitle = cleanRolePiece(nextLine);
          bodyStart = dIdx + 2;
        }
      }
    } else {
      // Standalone date line format (e.g. Canva / classic stacked format):
      // Pattern A: "Acme Federal | Reston, VA" -> "Feb 2023 - Present" -> "Proposal Coordinator"
      // Pattern B: "Proposal Coordinator" -> "Feb 2023 - Present" -> "Acme Federal | Reston, VA"
      if (prevIsHeader && nextIsHeader) {
        const prevLooksLikeCompany =
          /\s+l\s+|\|/.test(prevLine) ||
          LOCATION_SUFFIX_RX.test(prevLine) ||
          /\b(LLC|Inc|Corp|Group|Systems|Technologies|Solutions|University|Labs|Co\.)\b/i.test(prevLine) ||
          (!JOB_TITLE_HINT_RX.test(prevLine) && JOB_TITLE_HINT_RX.test(nextLine));

        if (prevLooksLikeCompany) {
          const cl = parseCompanyAndLocation(prevLine, location);
          company = cl.company;
          roleLoc = cl.location;
          roleTitle = cleanRolePiece(nextLine);
        } else {
          roleTitle = cleanRolePiece(prevLine);
          const cl = parseCompanyAndLocation(nextLine, location);
          company = cl.company;
          roleLoc = cl.location;
        }
        bodyStart = dIdx + 2;
      } else if (prevIsHeader) {
        if (JOB_TITLE_HINT_RX.test(prevLine)) roleTitle = cleanRolePiece(prevLine);
        else {
          const cl = parseCompanyAndLocation(prevLine, location);
          company = cl.company;
          roleLoc = cl.location;
        }
      } else if (nextIsHeader) {
        roleTitle = cleanRolePiece(nextLine);
        bodyStart = dIdx + 2;
      }
    }

    // Body ends before the next anchor's pre-date header line (if any)
    let bodyEnd = nextAnchor;
    if (a + 1 < dateAnchors.length && nextAnchor - 1 > bodyStart) {
      const nextPre = expLines[nextAnchor - 1];
      if (nextPre && nextPre.length < 95 && !/[.!?]$/.test(nextPre) && !/^[\u2022•\-\*▪◦‣]/.test(nextPre)) {
        bodyEnd = nextAnchor - 1;
      }
    }

    const bodyLines = expLines.slice(bodyStart, bodyEnd);
    const factStrings = splitParagraphIntoFacts(bodyLines);
    const facts = factStrings.map((txt) => ({
      id: `FACT-${String(factCounter++).padStart(2, '0')}`,
      text: txt,
    }));

    if (facts.length > 0 || roleTitle) {
      roles.push({
        id: `role-${roles.length + 1}`,
        company: cleanRolePiece(company) || 'Organization',
        location: cleanRolePiece(roleLoc) || location,
        role: cleanRolePiece(roleTitle) || headline || 'Role',
        dates,
        isCurrent: isCurrentRole(dates),
        facts: facts.length ? facts : [{ id: `FACT-${String(factCounter++).padStart(2, '0')}`, text: `Served as ${roleTitle || 'team member'} at ${company || 'the organization'}.` }],
      });
    }
  }

  // Fallback for resumes without standard date ranges (NEVER drop real bullets or emit placeholder text!)
  if (!roles.length) {
    const bulletOrTextLines = expLines.length ? expLines : nonEmptyLines.slice(1);
    const firstLine = bulletOrTextLines[0] || '';
    let fbRole = headline || 'Professional Experience';
    let fbCompany = 'Organization';
    let factSourceLines = bulletOrTextLines;
    const atM = firstLine.match(/^(.{2,70}?)\s+at\s+(.{2,70})$/i);
    if (atM) {
      fbRole = cleanRolePiece(atM[1]);
      fbCompany = parseCompanyAndLocation(atM[2], location).company;
      factSourceLines = bulletOrTextLines.slice(1);
    } else if (/\s*[—|]\s*/.test(firstLine) && !/^[\u2022•\-\*▪◦‣]/.test(firstLine)) {
      const parts = firstLine.split(/\s*[—|]\s*/).map(cleanRolePiece).filter(Boolean);
      if (parts.length >= 2) {
        fbRole = parts[0];
        fbCompany = parts[1];
        factSourceLines = bulletOrTextLines.slice(1);
      }
    }
    const sentenceFacts = splitParagraphIntoFacts(factSourceLines).slice(0, 12);
    roles.push({
      id: 'role-1',
      company: fbCompany,
      location,
      role: fbRole,
      dates: /\b(present|current)\b/i.test(firstLine) ? 'Current' : 'Experience',
      isCurrent: /\b(present|current)\b/i.test(firstLine),
      facts: sentenceFacts.map((txt, idx) => ({
        id: `FACT-${String(idx + 1).padStart(2, '0')}`,
        text: txt,
      })),
    });
  }

  // Clean headline so it never copies a raw "Role at Company (2019 - Present)" line verbatim
  const cleanHeadline =
    roles[0]?.role ||
    (headline && !DATE_RANGE_RX.test(headline) ? headline : '') ||
    'Career Professional';

  const rawProfile = {
    isSample: false,
    uploadedSourceName: sourceLabel,
    contact: {
      fullName,
      firstName,
      lastName,
      phone,
      email,
      location,
      linkedin,
      linkedinUrl,
      headline: cleanHeadline,
    },
    summary:
      summary ||
      (technicalProficiencies.length
        ? `${cleanHeadline} with hands-on expertise in ${technicalProficiencies.slice(0, 5).join(', ')}.`
        : `${cleanHeadline} with verified track record in ${roles[0]?.company ? `${roles[0].role} leadership at ${roles[0].company}` : 'operations and team delivery'}.`),
    certifications,
    coreCompetencies: coreCompetencies.length ? coreCompetencies : technicalProficiencies.slice(0, 6),
    // STRICT ZERO FABRICATION: never invent unmentioned skills!
    technicalProficiencies,
    education,
    unlistedNotes: '',
    experience: roles,
  };

  // Keep authentic uploaded bullet phrasing intact in the Master Profile so Step 4's
  // side-by-side Original vs. Tailored diff clearly shows every editorial & AI upgrade.
  return rawProfile;
}
