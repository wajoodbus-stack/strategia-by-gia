// Client-Side Universal Resume Parser (PDF, Word .docx, TXT & Pasted Text)
// 100% local in the browser — files never leave the user's device.
import JSZip from 'jszip';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { SKILL_VOCAB, hasSkillInText } from './jobEngine.js';
import { isCurrentRole, normalizeResumeRolesTense } from './editorialEngine.js';

if (typeof window !== 'undefined' && pdfjsLib?.GlobalWorkerOptions) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
}

// Extract clean line-preserving plain text from a .docx Blob/ArrayBuffer
export async function extractDocxText(arrayBuffer) {
  const zip = await JSZip.loadAsync(arrayBuffer);
  const docFile = zip.file('word/document.xml');
  if (!docFile) throw new Error('Could not find word/document.xml inside this .docx file.');
  const xml = await docFile.async('string');

  // Parse paragraphs preserving tabs and line breaks (works in browser DOMParser and Node fallback)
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

// Extract clean reading-order text from a PDF ArrayBuffer using pdfjs-dist
export async function extractPdfText(arrayBuffer) {
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) });
  const pdf = await loadingTask.promise;
  const pageLines = [];

  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    const rows = [];
    for (const item of content.items || []) {
      const str = String(item.str || '');
      if (!str.trim()) continue;
      const y = Math.round((item.transform?.[5] || 0) / 3) * 3;
      const x = item.transform?.[4] || 0;
      let row = rows.find((r) => Math.abs(r.y - y) <= 4);
      if (!row) {
        row = { y, chunks: [] };
        rows.push(row);
      }
      row.chunks.push({ x, str });
    }
    rows.sort((a, b) => b.y - a.y);
    for (const row of rows) {
      row.chunks.sort((a, b) => a.x - b.x);
      const line = row.chunks.map((c) => c.str).join(' ').replace(/\s+/g, ' ').trim();
      if (line) pageLines.push(line);
    }
  }
  const combined = pageLines.join('\n').trim();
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
  summary: /^(professional summary|summary|executive summary|profile|about me|career summary|objective)\b[:\s]*$/i,
  experience: /^(work experience|professional experience|experience|employment history|career history|relevant experience)\b[:\s]*$/i,
  skills: /^(technical skills|technical proficiencies|skills|core competencies|competencies|skills\s*&\s*tools|tools\s*&\s*technologies|technologies|areas of expertise)\b[:\s]*$/i,
  certifications: /^(certifications|licenses\s*&\s*certifications|credentials|certificates)\b[:\s]*$/i,
  education: /^(education|academic background|degrees)\b[:\s]*$/i,
  projects: /^(projects|selected projects|key projects)\b[:\s]*$/i,
};

const DATE_RANGE_RX =
  /\b((?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t|tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{4}|\d{1,2}\/\d{4}|\b(?:19|20)\d{2})\s*(?:[-–—]|to)\s*((?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t|tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{4}|\d{1,2}\/\d{4}|(?:19|20)\d{2}|Present|Current|Now)\b/i;

function detectSection(line) {
  const clean = line.replace(/[:|•\-_=]+$/g, '').trim();
  if (clean.length > 48) return null;
  for (const [key, rx] of Object.entries(SECTION_PATTERNS)) {
    if (rx.test(clean)) return key;
  }
  return null;
}

function splitTokens(lines) {
  return [...new Set(
    lines
      .join(' | ')
      .split(/[|,•·\u2022\n]+/)
      .map((s) => s.replace(/^[\-\*•\s]+/, '').trim())
      .filter((s) => s.length >= 2 && s.length <= 55 && !/^(skills|competencies|certifications|tools)$/i.test(s))
  )];
}

function cleanRolePiece(s) {
  return String(s || '').replace(/^[\s|•·–—-]+/, '').replace(/[\s|•·–—-]+$/, '').trim();
}

// Structured deterministic parser converting ANY raw resume text into a StrateGia Master Profile
export function parseResumeTextToProfile(rawText, sourceLabel = 'Uploaded Resume') {
  const text = String(rawText || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const textLower = text.toLowerCase();
  const lines = text
    .split('\n')
    .map((l) => l.replace(/\t/g, ' ').replace(/\s{2,}/g, ' ').trim())
    .filter(Boolean);

  if (lines.length < 3) {
    throw new Error('Could not read enough text from that resume. Try pasting the resume text directly.');
  }

  const email = (text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i) || [''])[0];
  const phone = (text.match(/(?:\+?1[-.\s]?)?(?:\(\d{3}\)|\d{3})[-.\s]?\d{3}[-.\s]?\d{4}/) || [''])[0];
  const linkedinRaw = (text.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[A-Za-z0-9_-]+\/?/i) || [''])[0];
  const linkedin = linkedinRaw.replace(/^https?:\/\//i, '');
  const linkedinUrl = linkedinRaw ? (/^https?:/i.test(linkedinRaw) ? linkedinRaw : `https://${linkedin}`) : '';
  const locMatch = text.slice(0, 700).match(/\b([A-Z][a-zA-Z.\s]{2,22},\s*(?:[A-Z]{2}|Remote|UK|Canada|India|Australia))\b/);
  const location = locMatch ? locMatch[1].trim() : '';

  // Partition lines into sections
  const sections = { header: [], summary: [], experience: [], skills: [], certifications: [], education: [], projects: [] };
  let activeSec = 'header';
  for (const line of lines) {
    const sec = detectSection(line);
    if (sec) {
      activeSec = sec;
      continue;
    }
    sections[activeSec].push(line);
  }

  // Extract name & headline from header lines
  const headerClean = sections.header.filter(
    (l) => !l.includes('@') && !/\d{3}[-.\s]?\d{3}[-.\s]?\d{4}/.test(l) && !/linkedin\.com/i.test(l)
  );
  const fullName =
    (headerClean[0] && headerClean[0].length <= 45 && !/[.!?]$/.test(headerClean[0]) ? headerClean[0] : '') ||
    (lines[0].split(/[|•,]/)[0].trim().slice(0, 45)) ||
    'Your Name';
  const nameParts = fullName.split(/\s+/).filter(Boolean);
  const firstName = nameParts[0] || 'You';
  const lastName = nameParts.slice(1).join(' ');
  const headline = (headerClean[1] && headerClean[1].length <= 105 ? headerClean[1] : '') || '';

  // Summary
  const summary = sections.summary.join(' ').trim();

  // Certifications & Skills (word-boundary matched — zero substring false positives like "Go" in "Google")
  const certifications = splitTokens(sections.certifications).slice(0, 12);
  const explicitSkills = splitTokens(sections.skills);
  const detectedSkills = SKILL_VOCAB.filter((sk) => hasSkillInText(textLower, sk));
  const allSkills = [...new Set([...explicitSkills, ...detectedSkills])];

  const technicalProficiencies = allSkills.filter((s) => s.split(/\s+/).length <= 3).slice(0, 24);
  const coreCompetencies = allSkills.filter((s) => s.split(/\s+/).length > 2).slice(0, 10);

  // Education
  const education = sections.education.join(' · ').trim();

  // Work Experience Role + Bullet Parser
  const expLines = sections.experience.length ? [...sections.experience, ...sections.projects] : lines.slice(Math.min(4, lines.length));
  const roles = [];
  let curRole = null;
  let factCounter = 1;

  const pushRole = () => {
    if (curRole && (curRole.facts.length > 0 || curRole.role)) {
      roles.push(curRole);
    }
  };

  for (let i = 0; i < expLines.length; i++) {
    const line = expLines[i];
    const isBulletLine = /^[\u2022•\-\*▪◦‣]\s*/.test(line);
    const dateMatch = !isBulletLine ? line.match(DATE_RANGE_RX) : null;

    if (dateMatch && line.length < 135) {
      pushRole();
      const dates = dateMatch[0].trim();
      const stripped = cleanRolePiece(line.replace(dateMatch[0], ''));

      let roleTitle = stripped;
      let company = '';
      let roleLoc = '';

      if (stripped.includes('|')) {
        const parts = stripped.split('|').map(cleanRolePiece).filter(Boolean);
        roleTitle = parts[0] || '';
        company = parts[1] || '';
        roleLoc = parts[2] || '';
      } else if (stripped.includes(' - ')) {
        const parts = stripped.split(' - ').map(cleanRolePiece).filter(Boolean);
        roleTitle = parts[0] || '';
        company = parts[1] || '';
      } else if (stripped.includes(',')) {
        const parts = stripped.split(',').map(cleanRolePiece).filter(Boolean);
        if (parts.length >= 2 && /^[A-Z]{2}$/.test(parts[parts.length - 1])) {
          roleLoc = `${parts[parts.length - 2]}, ${parts[parts.length - 1]}`;
          company = parts.slice(0, -2).join(', ');
        } else {
          company = parts[0] || '';
          roleTitle = parts.slice(1).join(', ');
        }
      }

      if ((!roleTitle || !company) && i > 0) {
        const prev = expLines[i - 1];
        if (prev && !/^[\u2022•\-\*▪◦‣]/.test(prev) && !DATE_RANGE_RX.test(prev) && prev.length < 95) {
          if (!company && roleTitle) company = cleanRolePiece(prev);
          else if (!roleTitle) roleTitle = cleanRolePiece(prev);
        }
      }
      if (!company && i + 1 < expLines.length) {
        const next = expLines[i + 1];
        if (next && !/^[\u2022•\-\*▪◦‣]/.test(next) && !DATE_RANGE_RX.test(next) && next.length < 75 && next.split(/\s+/).length <= 10) {
          company = cleanRolePiece(next);
          i += 1;
        }
      }

      curRole = {
        id: `role-${roles.length + 1}`,
        company: cleanRolePiece(company) || 'Organization',
        location: cleanRolePiece(roleLoc) || location,
        role: cleanRolePiece(roleTitle) || 'Role',
        dates,
        isCurrent: isCurrentRole(dates),
        facts: [],
      };
      continue;
    }

    const cleanBullet = line.replace(/^[\u2022•\-\*▪◦‣]+\s*/, '').trim();
    if (!cleanBullet) continue;

    // Skip short company/role header lines that belong to the upcoming date line
    const nextHasDate = i + 1 < expLines.length && DATE_RANGE_RX.test(expLines[i + 1]) && expLines[i + 1].length < 135;
    if (!isBulletLine && nextHasDate && cleanBullet.length < 95) {
      continue;
    }

    if (!curRole) {
      curRole = {
        id: `role-${roles.length + 1}`,
        company: 'Work History',
        location,
        role: headline || 'Professional Experience',
        dates: 'Recent Experience',
        isCurrent: false,
        facts: [],
      };
    }

    // Only treat meaningful sentences/bullets (>= 4 words) as verified facts
    if (cleanBullet.split(/\s+/).length >= 4) {
      curRole.facts.push({
        id: `FACT-${String(factCounter).padStart(2, '0')}`,
        text: cleanBullet,
      });
      factCounter += 1;
    }
  }
  pushRole();

  // Guarantee at least one role with facts even for unusual layouts
  const finalRoles = roles.filter((r) => r.facts.length > 0);
  if (!finalRoles.length) {
    const sentenceFacts = lines
      .filter((l) => l.split(/\s+/).length >= 5 && !l.includes('@'))
      .slice(0, 12)
      .map((l, idx) => ({
        id: `FACT-${String(idx + 1).padStart(2, '0')}`,
        text: l.replace(/^[\u2022•\-\*▪◦‣]+\s*/, '').trim(),
      }));
    finalRoles.push({
      id: 'role-1',
      company: 'Previous Organization',
      location,
      role: headline || 'Experience',
      dates: 'Recent',
      isCurrent: false,
      facts: sentenceFacts.length
        ? sentenceFacts
        : [{ id: 'FACT-01', text: 'Uploaded resume content ready for inline editing.' }],
    });
  }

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
      headline: headline || finalRoles[0]?.role || 'Career Professional',
    },
    summary:
      summary ||
      `${finalRoles[0]?.role || 'Experienced professional'} with hands-on expertise in ${technicalProficiencies.slice(0, 5).join(', ') || 'cross-functional execution and delivery'}.`,
    certifications,
    coreCompetencies: coreCompetencies.length ? coreCompetencies : technicalProficiencies.slice(0, 6),
    technicalProficiencies: technicalProficiencies.length ? technicalProficiencies : ['Project Management', 'Stakeholder Alignment', 'Analytics'],
    education,
    unlistedNotes: '',
    experience: finalRoles,
  };

  return normalizeResumeRolesTense(rawProfile);
}
