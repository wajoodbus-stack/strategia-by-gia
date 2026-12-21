import { jsPDF } from 'jspdf';
import { RESUME_LAYOUTS, TEMPLATE_CATEGORIES, getTemplateSpec } from './resumeTemplates.js';

export { RESUME_LAYOUTS, TEMPLATE_CATEGORIES, getTemplateSpec };

export function sanitizeResumeText(s) {
  return String(s ?? '')
    .normalize('NFKC')
    // Strip illegal XML 1.0 control chars, zero-width spaces, directional marks, soft hyphens
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F\u200B-\u200F\u202A-\u202E\u2060\uFEFF\u00AD\uFFFE\uFFFF]/g, '')
    // Explicit ligature fallback
    .replace(/\uFB00/g, 'ff')
    .replace(/\uFB01/g, 'fi')
    .replace(/\uFB02/g, 'fl')
    .replace(/\uFB03/g, 'ffi')
    .replace(/\uFB04/g, 'ffl')
    .replace(/[\uFB05\uFB06]/g, 'st')
    // Normalize exotic spaces
    .replace(/[\u00A0\u2000-\u200A\u202F\u205F\u3000]/g, ' ')
    // Normalize smart quotes and dashes
    .replace(/[\u2018\u2019\u201A\u2032]/g, "'")
    .replace(/[\u201C\u201D\u201E\u2033]/g, '"')
    .replace(/[\u2010\u2011\u2012\u2013\u2212]/g, '-')
    .replace(/\s*[\u2014\u2015]\s*/g, ', ')
    // Replace inline arrows cleanly with comma separator (never "to", which produces "to reduced")
    .replace(/\s*[\u2192\u2794\u279C\u27A4\u21D2]\s*/g, ', ')
    // Strip stray decorative symbols / emojis / checkmarks that corrupt PDF standard fonts
    .replace(/[\u2713\u2714\u2715\u2716\u2717\u2718\u2705\u274C\u25AA\u25AB\u25CF\u25CB\u25A0\u25A1\u25B8\u25BA\u2022\u2023\u2043\u2605\u2606]/g, '')
    // Clean punctuation glitches
    .replace(/\s+,/g, ',')
    .replace(/,\s*,+/g, ',')
    .replace(/,\s*\./g, '.')
    .replace(/\.{2,}/g, '.')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function normBulletKey(text) {
  return sanitizeResumeText(text).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

export function buildExportData(resume, packet, layoutOverride = null) {
  const c = resume.contact || {};
  const spec = getTemplateSpec(layoutOverride || packet?.template || 'executive');

  const ov = packet?.textOverrides || {};
  const fullName = sanitizeResumeText(ov.fullName !== undefined ? ov.fullName : (c.fullName || 'Candidate')) || 'Candidate';
  const nameSlug = fullName.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'Candidate';
  const cleanComp = packet?.company ? packet.company.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '') : '';
  const compSlug = cleanComp ? '_' + cleanComp : '';

  const rawRoles = (packet?.tailoredRoles || []).length
    ? packet.tailoredRoles.map((r) => ({
        role: sanitizeResumeText(r.role),
        company: sanitizeResumeText(r.company),
        location: sanitizeResumeText(r.location),
        dates: sanitizeResumeText(r.dates),
        bullets: (r.bullets || [])
          .map((b) => sanitizeResumeText(b.useTailored ? b.tailored : b.original))
          .filter(Boolean),
      }))
    : (resume.experience || []).map((r) => ({
        role: sanitizeResumeText(r.role),
        company: sanitizeResumeText(r.company),
        location: sanitizeResumeText(r.location),
        dates: sanitizeResumeText(r.dates),
        bullets: (r.facts || []).map((f) => sanitizeResumeText(f.text)).filter(Boolean),
      }));

  const hidden = packet?.hiddenSections || {};

  const defaultHeadline =
    (c.headline || '').trim() ||
    (resume.experience?.[0]?.role || '').trim() ||
    '';
  const verifiedHeadline = sanitizeResumeText(ov.headline !== undefined ? ov.headline : defaultHeadline);

  const defaultContactLine = [c.phone, c.email, c.location, c.linkedin].filter(Boolean).join('  |  ');
  const contactLine = sanitizeResumeText(ov.contactLine !== undefined ? ov.contactLine : defaultContactLine);

  const baseCore = (ov.coreCompetencies !== undefined
    ? ov.coreCompetencies
    : (packet?.trimmedCoreCompetencies || resume.coreCompetencies || [])
  ).map(sanitizeResumeText).filter(Boolean);

  const baseTech = (ov.technicalProficiencies !== undefined
    ? ov.technicalProficiencies
    : (resume.technicalProficiencies || [])
  ).map(sanitizeResumeText).filter(Boolean);
  const addedSkills = ov.technicalProficiencies !== undefined ? [] : (packet?.addedSkills || []);
  const mergedTech = [...baseTech];
  for (const sk of addedSkills) {
    const cleanSk = sanitizeResumeText(sk);
    if (cleanSk && !mergedTech.some((x) => x.toLowerCase() === cleanSk.toLowerCase()) && !baseCore.some((x) => x.toLowerCase() === cleanSk.toLowerCase())) {
      mergedTech.unshift(cleanSk);
    }
  }

  const baseCerts = (ov.certifications !== undefined ? ov.certifications : (resume.certifications || []))
    .map(sanitizeResumeText)
    .filter(Boolean);
  const localVaultClearances = Array.isArray(resume.localClearanceVault) ? resume.localClearanceVault : [];
  const finalCerts =
    packet?.includeClearanceOnExport && localVaultClearances.length
      ? [...new Set([...baseCerts, ...localVaultClearances.map(sanitizeResumeText).filter(Boolean)])]
      : baseCerts;
  const finalEdu = sanitizeResumeText(ov.education !== undefined ? ov.education : (resume.education || ''));

  // Prevent verbatim bullet duplication between Selected Impact Highlights & Work Experience!
  // For showHighlights templates on rich resumes (>= 6 bullets), promote up to 3 top highlights from roles
  // that still retain >= 2 bullets below; any user-edited custom highlight that doesn't match a role bullet
  // is always preserved as-is.
  const totalRoleBullets = rawRoles.reduce((sum, r) => sum + r.bullets.length, 0);
  const rawHighlights = (packet?.keyHighlights || []).map((h) => sanitizeResumeText(h.text)).filter(Boolean);

  let finalHighlights = [];
  const promotedKeys = new Set();
  const roles = rawRoles.map((r) => ({ ...r, bullets: [...r.bullets] }));

  if (spec.showHighlights && rawHighlights.length > 0 && totalRoleBullets >= 5) {
    const roleBulletCounts = roles.map((r) => r.bullets.length);
    for (const hl of rawHighlights) {
      if (finalHighlights.length >= 3) break;
      const key = normBulletKey(hl);
      if (!key || promotedKeys.has(key)) continue;
      // Check if this highlight is a verbatim match to a role bullet
      let matchRoleIdx = -1;
      let matchBulletIdx = -1;
      for (let ri = 0; ri < roles.length; ri++) {
        const bi = roles[ri].bullets.findIndex((b) => normBulletKey(b) === key);
        if (bi !== -1) {
          matchRoleIdx = ri;
          matchBulletIdx = bi;
          break;
        }
      }
      if (matchRoleIdx === -1) {
        // Distinct custom highlight — keep without touching role bullets
        finalHighlights.push(hl);
        promotedKeys.add(key);
      } else if (roleBulletCounts[matchRoleIdx] >= 3) {
        // Promote out of the role so it appears ONCE (in Selected Impact Highlights), never duplicated verbatim!
        finalHighlights.push(hl);
        promotedKeys.add(key);
        roles[matchRoleIdx].bullets.splice(matchBulletIdx, 1);
        roleBulletCounts[matchRoleIdx] -= 1;
      }
    }
  }

  return {
    fullName,
    headline: verifiedHeadline,
    contactLine,
    summary: hidden.summary ? '' : sanitizeResumeText(packet?.tailoredSummary ?? resume.summary ?? ''),
    certifications: hidden.certifications ? [] : finalCerts,
    coreCompetencies: hidden.coreCompetencies ? [] : baseCore,
    technicalProficiencies: hidden.technicalProficiencies ? [] : mergedTech,
    keyHighlights: finalHighlights,
    roles,
    rawRoles,
    education: hidden.education ? '' : finalEdu,
    layout: spec.id,
    templateSpec: spec,
    documentTitle: `${fullName} - Resume`,
    pdfFileName: `${nameSlug}_Resume${compSlug}.pdf`,
    docxFileName: `${nameSlug}_Resume${compSlug}.docx`,
  };
}

// Strict WinAnsi-safe sanitizer for jsPDF built-in Helvetica / Times / Courier fonts.
// Guarantees jsPDF NEVER drops into broken UTF-16BE mojibake rendering!
function pdfSafe(s) {
  return sanitizeResumeText(s)
    // Strip any character outside WinAnsi / ISO-8859-1 printable range (0x20-0x7E, 0xA1-0xFF)
    // and transliterate remaining accented glyphs cleanly if needed while keeping standard Latin-1 accents
    .replace(/[^\x20-\x7E\xA1-\xFF]/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

// Wraps a pipe-delimited line (such as Contact Info or Skills) cleanly at segment boundaries
// so a line NEVER ends with a dangling "|" character!
function splitPipeLines(doc, text, maxW) {
  const clean = pdfSafe(text);
  if (!clean) return [];
  if (doc.getTextWidth(clean) <= maxW) return [clean];
  if (!clean.includes('|')) return doc.splitTextToSize(clean, maxW);

  const segs = clean.split(/\s*\|\s*/).map((p) => p.trim()).filter(Boolean);
  const sep = '  |  ';
  const lines = [];
  let cur = '';
  for (const seg of segs) {
    const candidate = cur ? `${cur}${sep}${seg}` : seg;
    if (doc.getTextWidth(candidate) <= maxW) {
      cur = candidate;
    } else {
      if (cur) lines.push(cur);
      if (doc.getTextWidth(seg) <= maxW) {
        cur = seg;
      } else {
        const wrapped = doc.splitTextToSize(seg, maxW);
        lines.push(...wrapped.slice(0, -1));
        cur = wrapped[wrapped.length - 1] || '';
      }
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

export function buildResumePdfDoc(resume, packet, layoutOverride = null) {
  const d = buildExportData(resume, packet, layoutOverride);
  const spec = d.templateSpec;

  const headingFont = spec.fontFamily === 'serif' || spec.fontFamily === 'mixed' ? 'times' : 'helvetica';
  const bodyFont = spec.fontFamily === 'serif' ? 'times' : 'helvetica';
  const metaFont = spec.fontFamily === 'monoAccent' ? 'courier' : bodyFont;
  const isCentered = spec.headerAlign === 'center';
  const [ar, ag, ab] = spec.accentRgb || [26, 31, 44];
  const [tr, tg, tb] = spec.tintRgb || [243, 244, 246];
  const compact = Boolean(spec.compact);

  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'letter', compress: true });
  // Metadata-scrubbed properties: never embed hidden author/creator PII inside PDF metadata
  doc.setProperties({ title: 'Resume', author: '', creator: '' });
  const lhFactor = 1.28;
  doc.setLineHeightFactor(lhFactor);

  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const mX = compact ? 38 : 46;
  const maxW = pageW - mX * 2;
  const lineH = (compact ? 8.6 : 9.2) * lhFactor;
  const bottomMargin = compact ? 42 : 48;
  let y = compact ? 38 : 46;

  const ensure = (h) => {
    if (y + h > pageH - bottomMargin) {
      doc.addPage();
      y = compact ? 38 : 46;
    }
  };

  // Top full-bleed architectural stripe for topBand templates
  if (spec.ruleStyle === 'topBand') {
    doc.setFillColor(ar, ag, ab);
    doc.rect(0, 0, pageW, 7, 'F');
    y += 5;
  }

  // Pre-measure ALL header text using the EXACT font and size that will be rendered (fixes 16pt mismeasurement!)
  const headerInnerW = maxW - (spec.ruleStyle === 'headerTint' ? 16 : 0);
  const nameSize = compact ? 17.5 : 19.5;
  const nameLineH = compact ? 19 : 21.5;
  const headlineSize = compact ? 9.4 : 10.1;
  const headlineLineH = compact ? 11.5 : 13;
  const contactSize = compact ? 8.1 : 8.6;
  const contactLineH = compact ? 10 : 11;

  const nameText = spec.headerStyle === 'uppercaseTrack' ? pdfSafe(d.fullName).toUpperCase() : pdfSafe(d.fullName);
  doc.setFont(headingFont, 'bold');
  doc.setFontSize(nameSize);
  const nameLines = doc.splitTextToSize(nameText, headerInnerW);

  doc.setFont(bodyFont, 'normal');
  doc.setFontSize(headlineSize);
  const headlineLines = d.headline ? doc.splitTextToSize(pdfSafe(d.headline), headerInnerW) : [];

  doc.setFont(metaFont, 'normal');
  doc.setFontSize(contactSize);
  const contactLines = splitPipeLines(doc, d.contactLine, headerInnerW);

  const headerStartY = y;
  const headerContentH =
    nameLines.length * nameLineH +
    (headlineLines.length ? headlineLines.length * headlineLineH + 2 : 0) +
    contactLines.length * contactLineH +
    8;

  if (spec.ruleStyle === 'headerTint') {
    const boxTop = headerStartY - 18;
    const boxH = headerContentH + 10;
    doc.setFillColor(tr, tg, tb);
    doc.roundedRect(mX - 10, boxTop, maxW + 20, boxH, 4, 4, 'F');
    doc.setDrawColor(ar, ag, ab);
    doc.setLineWidth(1.2);
    doc.line(mX - 10, boxTop + boxH, pageW - mX + 10, boxTop + boxH);
    y += 2;
  } else if (spec.headerStyle === 'framed') {
    doc.setDrawColor(ar, ag, ab);
    doc.setLineWidth(0.9);
    doc.line(mX, headerStartY - 16, pageW - mX, headerStartY - 16);
    y += 2;
  }

  // Candidate Name (zero charSpace so PDF text extractors NEVER split letters!)
  doc.setFont(headingFont, 'bold');
  doc.setFontSize(nameSize);
  doc.setTextColor(ar, ag, ab);
  doc.text(nameLines, isCentered ? pageW / 2 : mX, y, isCentered ? { align: 'center' } : undefined);
  y += (nameLines.length - 1) * nameLineH + (compact ? 14 : 16);

  // Verified Headline (properly wrapped inside margins!)
  if (headlineLines.length) {
    doc.setFont(bodyFont, 'normal');
    doc.setFontSize(headlineSize);
    doc.setTextColor(58, 65, 76);
    doc.text(headlineLines, isCentered ? pageW / 2 : mX, y, isCentered ? { align: 'center' } : undefined);
    y += headlineLines.length * headlineLineH + 1;
  }

  // Contact Info Line(s) (measured at exact metaFont/contactSize, wrapped cleanly at pipe boundaries!)
  if (contactLines.length) {
    doc.setFont(metaFont, 'normal');
    doc.setFontSize(contactSize);
    doc.setTextColor(76, 84, 96);
    doc.text(contactLines, isCentered ? pageW / 2 : mX, y, isCentered ? { align: 'center' } : undefined);
    y += contactLines.length * contactLineH + (compact ? 4 : 6);
  }

  // Header bottom rule (when not headerTint)
  if (spec.ruleStyle !== 'headerTint' && spec.ruleStyle !== 'minimalNoRule') {
    doc.setDrawColor(ar, ag, ab);
    doc.setLineWidth(spec.ruleStyle === 'double' ? 1.35 : spec.ruleStyle === 'subtle' ? 0.55 : 1.0);
    doc.line(mX, y, pageW - mX, y);
    if (spec.ruleStyle === 'double') {
      doc.setLineWidth(0.5);
      doc.line(mX, y + 2.6, pageW - mX, y + 2.6);
      y += 2.6;
    }
  } else if (spec.ruleStyle === 'headerTint') {
    y = Math.max(y + 4, headerStartY - 18 + headerContentH + 14);
  }
  y += compact ? 13 : 16;

  // Section heading renderer supporting all layout styles + strong orphan protection
  // Zero charSpace so Gemini & ATS parsers extract intact words (never "S U M M A R Y")!
  const drawSection = (title) => {
    ensure(68);
    const label = pdfSafe(title).toUpperCase();
    doc.setFont(headingFont, 'bold');
    doc.setFontSize(compact ? 8.9 : 9.5);
    doc.setTextColor(ar, ag, ab);

    if (spec.ruleStyle === 'shadedBand') {
      doc.setFillColor(tr, tg, tb);
      doc.rect(mX, y - 10, maxW, 14.5, 'F');
      doc.setFillColor(ar, ag, ab);
      doc.rect(mX, y - 10, 2.8, 14.5, 'F');
      doc.text(label, mX + 7, y);
      y += compact ? 15 : 17;
    } else if (spec.ruleStyle === 'leftBar') {
      doc.setFillColor(ar, ag, ab);
      doc.rect(mX, y - 8.2, 2.8, 10.2, 'F');
      doc.text(label, mX + 7.5, y);
      doc.setDrawColor(214, 218, 224);
      doc.setLineWidth(0.5);
      doc.line(mX, y + 3.8, pageW - mX, y + 3.8);
      y += compact ? 13.5 : 15.5;
    } else if (spec.ruleStyle === 'minimalNoRule') {
      doc.text(label, mX, y);
      y += compact ? 12.5 : 14.5;
    } else {
      doc.text(label, mX, y);
      doc.setDrawColor(
        spec.ruleStyle === 'subtle' ? 196 : ar,
        spec.ruleStyle === 'subtle' ? 200 : ag,
        spec.ruleStyle === 'subtle' ? 206 : ab
      );
      doc.setLineWidth(spec.ruleStyle === 'double' ? 1.15 : spec.ruleStyle === 'subtle' ? 0.55 : 0.85);
      doc.line(mX, y + 3.5, pageW - mX, y + 3.5);
      if (spec.ruleStyle === 'double') {
        doc.setLineWidth(0.45);
        doc.line(mX, y + 5.7, pageW - mX, y + 5.7);
      }
      y += compact ? 13.5 : 15.5;
    }
  };

  // Vector bullet helper (clean round dot or modern square dot — zero crude ASCII dashes!)
  const drawBulletLine = (text) => {
    const clean = pdfSafe(text);
    if (!clean) return;
    doc.setFont(bodyFont, 'normal');
    doc.setFontSize(compact ? 8.5 : 9.1);
    doc.setTextColor(30, 34, 42);
    const ls = doc.splitTextToSize(clean, maxW - 13);
    ensure(ls.length * lineH + 3.5);
    doc.setFillColor(ar, ag, ab);
    if (spec.bulletStyle === 'square') {
      doc.rect(mX + 2, y - 4.4, 2.7, 2.7, 'F');
    } else {
      doc.circle(mX + 3.2, y - 3.0, 1.45, 'F');
    }
    doc.text(ls, mX + 12, y);
    y += ls.length * lineH + (compact ? 2.2 : 3.2);
  };

  const renderEducation = () => {
    if (!d.education) return;
    drawSection('Education');
    doc.setFont(bodyFont, 'normal');
    doc.setFontSize(compact ? 8.7 : 9.2);
    doc.setTextColor(32, 36, 44);
    const lines = doc.splitTextToSize(pdfSafe(d.education), maxW);
    ensure(lines.length * lineH + 6);
    doc.text(lines, mX, y);
    y += lines.length * lineH + (compact ? 6 : 9);
  };

  const renderSkills = () => {
    if (d.coreCompetencies.length) {
      drawSection('Core Competencies');
      doc.setFont(bodyFont, 'normal');
      doc.setFontSize(compact ? 8.6 : 9.1);
      doc.setTextColor(32, 36, 44);
      const lines = splitPipeLines(doc, d.coreCompetencies.join('  |  '), maxW);
      ensure(lines.length * lineH + 6);
      doc.text(lines, mX, y);
      y += lines.length * lineH + (compact ? 6 : 9);
    }
    if (d.technicalProficiencies.length) {
      drawSection('Technical Proficiencies');
      doc.setFont(bodyFont, 'normal');
      doc.setFontSize(compact ? 8.5 : 9.0);
      doc.setTextColor(32, 36, 44);
      const lines = splitPipeLines(doc, d.technicalProficiencies.join('  |  '), maxW);
      ensure(lines.length * lineH + 6);
      doc.text(lines, mX, y);
      y += lines.length * lineH + (compact ? 6 : 9);
    }
  };

  if (d.summary) {
    drawSection(spec.summaryTitle || 'Professional Summary');
    doc.setFont(bodyFont, 'normal');
    doc.setFontSize(compact ? 8.8 : 9.3);
    doc.setTextColor(32, 36, 44);
    const lines = doc.splitTextToSize(pdfSafe(d.summary), maxW);
    ensure(lines.length * lineH + 6);
    doc.text(lines, mX, y);
    y += lines.length * lineH + (compact ? 7 : 10);
  }

  if (spec.showHighlights && d.keyHighlights.length) {
    drawSection('Selected Impact Highlights');
    for (const h of d.keyHighlights) drawBulletLine(h);
    y += compact ? 4 : 7;
  }

  if (spec.educationTop) renderEducation();

  if (d.certifications.length) {
    drawSection('Certifications & Credentials');
    doc.setFont(bodyFont, 'bold');
    doc.setFontSize(compact ? 8.6 : 9.1);
    doc.setTextColor(32, 36, 44);
    const lines = splitPipeLines(doc, d.certifications.join('   |   '), maxW);
    ensure(lines.length * lineH + 6);
    doc.text(lines, mX, y);
    y += lines.length * lineH + (compact ? 6 : 9);
  }

  if (spec.skillsTop) renderSkills();

  if (d.roles.length) {
    drawSection(spec.experienceTitle || 'Work Experience');
    for (const r of d.roles) {
      // Strong orphan guard: keep role title + company/location + at least 1 bullet together on the same page
      ensure(62);

      // Measure dates width so a long job title NEVER collides with right-aligned dates
      const cleanDates = pdfSafe(r.dates || '');
      doc.setFont(metaFont, 'normal');
      doc.setFontSize(compact ? 8.2 : 8.7);
      const dateW = cleanDates ? doc.getTextWidth(cleanDates) + 14 : 0;

      doc.setFont(bodyFont, 'bold');
      doc.setFontSize(compact ? 9.5 : 10.1);
      doc.setTextColor(18, 22, 29);
      const roleLines = doc.splitTextToSize(pdfSafe(r.role), Math.max(180, maxW - dateW));
      doc.text(roleLines, mX, y);

      if (cleanDates) {
        doc.setFont(metaFont, 'normal');
        doc.setFontSize(compact ? 8.2 : 8.7);
        doc.setTextColor(76, 84, 96);
        doc.text(cleanDates, pageW - mX, y, { align: 'right' });
      }
      y += roleLines.length * (compact ? 11.2 : 12.6);

      // Wrap company + location so long organization names NEVER overflow the right margin
      const companyLoc = pdfSafe([r.company, r.location].filter(Boolean).join(', '));
      if (companyLoc) {
        doc.setFont(bodyFont, spec.fontFamily === 'serif' ? 'italic' : 'bold');
        doc.setFontSize(compact ? 8.8 : 9.2);
        doc.setTextColor(ar, ag, ab);
        const compLines = doc.splitTextToSize(companyLoc, maxW);
        doc.text(compLines, mX, y);
        y += compLines.length * (compact ? 11.2 : 12.6);
      }

      for (const b of r.bullets || []) drawBulletLine(b);
      y += compact ? 5 : 7.5;
    }
  }

  if (!spec.skillsTop) renderSkills();
  if (!spec.educationTop) renderEducation();

  // Add subtle, polished page numbering ONLY if the resume spans 2+ pages
  const totalPages = doc.getNumberOfPages();
  if (totalPages > 1) {
    for (let p = 1; p <= totalPages; p++) {
      doc.setPage(p);
      doc.setFont(metaFont, 'normal');
      doc.setFontSize(7.8);
      doc.setTextColor(125, 132, 142);
      doc.text(`${pdfSafe(d.fullName)}  |  Page ${p} of ${totalPages}`, pageW - mX, pageH - 22, { align: 'right' });
    }
  }

  return { doc, exportData: d };
}

export function exportResumePdf(resume, packet, layoutOverride = null) {
  const { doc, exportData } = buildResumePdfDoc(resume, packet, layoutOverride);
  triggerBlobDownload(doc.output('blob'), exportData.pdfFileName);
  return exportData.pdfFileName;
}

export function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    try {
      document.body.removeChild(a);
    } catch {}
  }, 500);
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

// Pure-JS Standards-Compliant Uncompressed ZIP builder for Editable Word (.docx)
// Sets UTF-8 general-purpose bit flag (0x0800) and valid DOS timestamp for strict Word/Docs/Gemini parsers.
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[i] = c >>> 0;
  }
  return t;
})();

function crc32(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function buildZipBytes(files) {
  const enc = new TextEncoder();
  const local = [];
  const central = [];
  let off = 0;
  const dosTime = 0x0000;
  const dosDate = 0x5995; // 2024-12-21 valid DOS date
  const utf8Flag = 0x0800;

  for (const f of files) {
    const nb = enc.encode(f.name);
    const db = enc.encode(f.content);
    const crc = crc32(db);
    const lh = new Uint8Array(30 + nb.length);
    const lv = new DataView(lh.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, utf8Flag, true);
    lv.setUint16(10, dosTime, true);
    lv.setUint16(12, dosDate, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, db.length, true);
    lv.setUint32(22, db.length, true);
    lv.setUint16(26, nb.length, true);
    lh.set(nb, 30);
    local.push(lh, db);

    const ch = new Uint8Array(46 + nb.length);
    const cv = new DataView(ch.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, utf8Flag, true);
    cv.setUint16(12, dosTime, true);
    cv.setUint16(14, dosDate, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, db.length, true);
    cv.setUint32(24, db.length, true);
    cv.setUint16(28, nb.length, true);
    cv.setUint32(42, off, true);
    ch.set(nb, 46);
    central.push(ch);
    off += lh.length + db.length;
  }
  const csz = central.reduce((a, b) => a + b.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, csz, true);
  ev.setUint32(16, off, true);

  const chunks = [...local, ...central, eocd];
  const totalLen = chunks.reduce((sum, u) => sum + u.length, 0);
  const out = new Uint8Array(totalLen);
  let cursor = 0;
  for (const ch of chunks) {
    out.set(ch, cursor);
    cursor += ch.length;
  }
  return out;
}

function xmlEsc(s) {
  return String(s ?? '')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F\uFFFE\uFFFF]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildResumeDocxPackage(resume, packet, layoutOverride = null) {
  const d = buildExportData(resume, packet, layoutOverride);
  const spec = d.templateSpec;

  const isSerif = spec.fontFamily === 'serif';
  const isMixed = spec.fontFamily === 'mixed';
  const isMonoAccent = spec.fontFamily === 'monoAccent';

  const headingFont = isSerif || isMixed ? 'Georgia' : 'Calibri';
  const bodyFont = isSerif ? 'Georgia' : 'Calibri';
  const metaFont = isMonoAccent ? 'Consolas' : bodyFont;

  const accentClean = String(spec.accentHex || '#1A1F2C').replace('#', '').toUpperCase();
  const tintClean = String(spec.tintHex || '#F3F4F6').replace('#', '').toUpperCase();
  const bodySize = spec.compact ? 18 : 20; // half-points (18 = 9pt, 20 = 10pt)
  const bulletGlyph = spec.bulletStyle === 'square' ? '▪' : '•';

  // US Letter width = 12240 twips; margins left/right = marX -> exact right tab-stop position!
  const marTop = spec.compact ? 640 : 780;
  const marX = spec.compact ? 720 : 860;
  const usableWidthTwips = 12240 - marX * 2;

  const run = (text, { bold = false, italic = false, size = bodySize, color = '1F242D', fontName = bodyFont, spacing = 0 } = {}) =>
    `<w:r><w:rPr><w:rFonts w:ascii="${fontName}" w:hAnsi="${fontName}" w:cs="${fontName}"/><w:sz w:val="${size}"/><w:szCs w:val="${size}"/><w:color w:val="${color}"/>${bold ? '<w:b/>' : ''}${italic ? '<w:i/>' : ''}${spacing ? `<w:spacing w:val="${spacing}"/>` : ''}</w:rPr><w:t xml:space="preserve">${xmlEsc(text)}</w:t></w:r>`;

  const para = (
    inner,
    {
      align = 'left',
      before = 0,
      after = spec.compact ? 50 : 72,
      borderBottom = null,
      borderTop = null,
      borderLeft = null,
      shading = null,
      indent = false,
      keepNext = false,
      rightTab = false,
    } = {}
  ) => {
    const bdrParts = [];
    if (borderTop) bdrParts.push(`<w:top w:val="${borderTop.val || 'single'}" w:sz="${borderTop.sz || 8}" w:space="${borderTop.space || 4}" w:color="${borderTop.color || accentClean}"/>`);
    if (borderBottom) bdrParts.push(`<w:bottom w:val="${borderBottom.val || 'single'}" w:sz="${borderBottom.sz || 6}" w:space="${borderBottom.space || 3}" w:color="${borderBottom.color || accentClean}"/>`);
    if (borderLeft) bdrParts.push(`<w:left w:val="single" w:sz="${borderLeft.sz || 18}" w:space="${borderLeft.space || 6}" w:color="${borderLeft.color || accentClean}"/>`);
    const pBdr = bdrParts.length ? `<w:pBdr>${bdrParts.join('')}</w:pBdr>` : '';
    const shd = shading ? `<w:shd w:val="clear" w:color="auto" w:fill="${shading}"/>` : '';
    const tabs = rightTab ? `<w:tabs><w:tab w:val="right" w:pos="${usableWidthTwips}"/></w:tabs>` : '';
    return `<w:p><w:pPr>${keepNext ? '<w:keepNext/><w:keepLines/>' : ''}${align !== 'left' ? `<w:jc w:val="${align}"/>` : ''}${tabs}${pBdr}${shd}<w:spacing w:before="${before}" w:after="${after}" w:line="${spec.compact ? 236 : 254}" w:lineRule="auto"/>${indent ? '<w:ind w:left="280" w:hanging="160"/>' : ''}</w:pPr>${inner}</w:p>`;
  };

  const sec = (t) => {
    const label = t.toUpperCase();
    if (spec.ruleStyle === 'shadedBand') {
      return para(run(` ${label}`, { bold: true, size: spec.compact ? 19 : 20, color: accentClean, fontName: headingFont, spacing: 14 }), {
        before: spec.compact ? 145 : 185,
        after: 70,
        shading: tintClean,
        borderLeft: { sz: 18, space: 6, color: accentClean },
        keepNext: true,
      });
    }
    if (spec.ruleStyle === 'leftBar') {
      return para(run(label, { bold: true, size: spec.compact ? 19 : 20, color: accentClean, fontName: headingFont, spacing: 12 }), {
        before: spec.compact ? 145 : 185,
        after: 70,
        borderLeft: { sz: 18, space: 6, color: accentClean },
        borderBottom: { val: 'single', sz: 4, space: 3, color: 'D1D5DB' },
        keepNext: true,
      });
    }
    if (spec.ruleStyle === 'minimalNoRule') {
      return para(run(label, { bold: true, size: spec.compact ? 18 : 19, color: accentClean, fontName: headingFont, spacing: 20 }), {
        before: spec.compact ? 150 : 195,
        after: 60,
        keepNext: true,
      });
    }
    return para(run(label, { bold: true, size: spec.compact ? 19 : 20, color: accentClean, fontName: headingFont, spacing: 14 }), {
      before: spec.compact ? 145 : 185,
      after: 65,
      borderBottom: {
        val: spec.ruleStyle === 'double' ? 'double' : 'single',
        sz: spec.ruleStyle === 'subtle' ? 4 : 6,
        space: 3,
        color: spec.ruleStyle === 'subtle' ? 'CBD5E1' : accentClean,
      },
      keepNext: true,
    });
  };

  const parts = [];
  const ha = spec.headerAlign === 'center' ? 'center' : 'left';
  const hdrShade = spec.ruleStyle === 'headerTint' ? tintClean : null;
  const displayName = spec.headerStyle === 'uppercaseTrack' ? d.fullName.toUpperCase() : d.fullName;

  parts.push(
    para(
      run(displayName, {
        bold: true,
        size: spec.compact ? 34 : 38,
        color: accentClean,
        fontName: headingFont,
        spacing: spec.headerStyle === 'uppercaseTrack' ? 28 : 0,
      }),
      {
        align: ha,
        after: 30,
        shading: hdrShade,
        borderTop:
          spec.ruleStyle === 'topBand'
            ? { val: 'single', sz: 24, space: 6, color: accentClean }
            : spec.headerStyle === 'framed'
              ? { val: 'single', sz: 6, space: 6, color: accentClean }
              : null,
        keepNext: true,
      }
    )
  );
  if (d.headline) {
    parts.push(
      para(run(d.headline, { size: 20, color: '4A5260', fontName: bodyFont }), {
        align: ha,
        after: 30,
        shading: hdrShade,
        keepNext: true,
      })
    );
  }
  parts.push(
    para(run(d.contactLine, { size: 17, color: '555D6B', fontName: metaFont }), {
      align: ha,
      after: 105,
      shading: hdrShade,
      borderBottom:
        spec.ruleStyle === 'minimalNoRule'
          ? null
          : {
              val: spec.ruleStyle === 'double' ? 'double' : 'single',
              sz: spec.ruleStyle === 'subtle' ? 4 : 8,
              space: 5,
              color: spec.ruleStyle === 'subtle' ? 'CBD5E1' : accentClean,
            },
    })
  );

  const pushEdu = () => {
    if (!d.education) return;
    parts.push(sec('Education'));
    parts.push(para(run(d.education, { size: bodySize })));
  };
  const pushSkills = () => {
    if (d.coreCompetencies.length) {
      parts.push(sec('Core Competencies'));
      parts.push(para(run(d.coreCompetencies.join('  |  '), { size: bodySize })));
    }
    if (d.technicalProficiencies.length) {
      parts.push(sec('Technical Proficiencies'));
      parts.push(para(run(d.technicalProficiencies.join('  |  '), { size: bodySize - 1 })));
    }
  };

  if (d.summary) {
    parts.push(sec(spec.summaryTitle || 'Professional Summary'));
    parts.push(para(run(d.summary, { size: bodySize })));
  }
  if (spec.showHighlights && d.keyHighlights.length) {
    parts.push(sec('Selected Impact Highlights'));
    for (const h of d.keyHighlights) {
      parts.push(
        para(run(`${bulletGlyph}  `, { bold: true, size: bodySize - 1, color: accentClean }) + run(h, { size: bodySize }), {
          indent: true,
          after: 40,
        })
      );
    }
  }
  if (spec.educationTop) pushEdu();
  if (d.certifications.length) {
    parts.push(sec('Certifications & Credentials'));
    parts.push(para(run(d.certifications.join('   |   '), { bold: true, size: bodySize })));
  }
  if (spec.skillsTop) pushSkills();

  if (d.roles.length) {
    parts.push(sec(spec.experienceTitle || 'Work Experience'));
    for (const r of d.roles) {
      // True flush-right tab stop puts Job Title on left and Dates flush-right on the exact same line!
      const titleAndDates =
        run(r.role, { bold: true, size: bodySize + 1, color: '14181F', fontName: bodyFont }) +
        (r.dates
          ? `<w:r><w:tab/></w:r>` + run(r.dates, { size: bodySize - 2, color: '555D6B', fontName: metaFont })
          : '');
      parts.push(para(titleAndDates, { before: 100, after: 18, rightTab: true, keepNext: true }));
      parts.push(
        para(
          run([r.company, r.location].filter(Boolean).join(', '), {
            italic: isSerif,
            bold: !isSerif,
            size: bodySize - 1,
            color: accentClean,
            fontName: bodyFont,
          }),
          { after: 45, keepNext: true }
        )
      );
      for (const b of r.bullets || []) {
        parts.push(
          para(run(`${bulletGlyph}  `, { bold: true, size: bodySize - 2, color: accentClean }) + run(b, { size: bodySize - 1 }), {
            indent: true,
            after: 38,
          })
        );
      }
    }
  }
  if (!spec.skillsTop) pushSkills();
  if (!spec.educationTop) pushEdu();

  const docXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${parts.join('')}<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="${marTop}" w:right="${marX}" w:bottom="${marTop}" w:left="${marX}"/></w:sectPr></w:body></w:document>`;
  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="${bodyFont}" w:hAnsi="${bodyFont}" w:cs="${bodyFont}"/><w:sz w:val="${bodySize}"/><w:szCs w:val="${bodySize}"/><w:color w:val="1F242D"/></w:rPr></w:rPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>`;
  const docRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`;
  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`;
  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`;
  const coreXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Resume</dc:title></cp:coreProperties>`;

  const bytes = buildZipBytes([
    { name: '[Content_Types].xml', content: contentTypes },
    { name: '_rels/.rels', content: rels },
    { name: 'docProps/core.xml', content: coreXml },
    { name: 'word/document.xml', content: docXml },
    { name: 'word/styles.xml', content: stylesXml },
    { name: 'word/_rels/document.xml.rels', content: docRelsXml },
  ]);

  return {
    bytes,
    blob: new Blob([bytes], {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    }),
    exportData: d,
    docXml,
  };
}

export function exportResumeDocx(resume, packet, layoutOverride = null) {
  const { blob, exportData } = buildResumeDocxPackage(resume, packet, layoutOverride);
  triggerBlobDownload(blob, exportData.docxFileName);
  return exportData.docxFileName;
}

export function buildPlainAtsText(resume, packet, layoutOverride = null) {
  const d = buildExportData(resume, packet, layoutOverride);
  const spec = d.templateSpec;
  const lines = [d.fullName.toUpperCase(), d.headline, d.contactLine, ''];
  if (d.summary) lines.push((spec.summaryTitle || 'PROFESSIONAL SUMMARY').toUpperCase(), d.summary, '');
  if (spec.showHighlights && d.keyHighlights.length) {
    lines.push('SELECTED IMPACT HIGHLIGHTS');
    d.keyHighlights.forEach((h) => lines.push(`- ${h}`));
    lines.push('');
  }
  if (spec.educationTop && d.education) lines.push('EDUCATION', d.education, '');
  if (d.certifications.length) lines.push('CERTIFICATIONS & CREDENTIALS', d.certifications.join(' | '), '');
  if (spec.skillsTop) {
    if (d.coreCompetencies.length) lines.push('CORE COMPETENCIES', d.coreCompetencies.join(' | '), '');
    if (d.technicalProficiencies.length) lines.push('TECHNICAL PROFICIENCIES', d.technicalProficiencies.join(' | '), '');
  }
  lines.push((spec.experienceTitle || 'WORK EXPERIENCE').toUpperCase());
  d.roles.forEach((r) => {
    lines.push(`${r.role} | ${[r.company, r.location].filter(Boolean).join(', ')} | ${r.dates}`);
    (r.bullets || []).forEach((b) => lines.push(`- ${b}`));
    lines.push('');
  });
  if (!spec.skillsTop) {
    if (d.coreCompetencies.length) lines.push('CORE COMPETENCIES', d.coreCompetencies.join(' | '), '');
    if (d.technicalProficiencies.length) lines.push('TECHNICAL PROFICIENCIES', d.technicalProficiencies.join(' | '), '');
  }
  if (!spec.educationTop && d.education) lines.push('EDUCATION', d.education, '');
  return lines.filter((x) => x !== undefined && x !== null).join('\n').trim();
}
