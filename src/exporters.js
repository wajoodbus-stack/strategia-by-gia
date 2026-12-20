import { jsPDF } from 'jspdf';
import { RESUME_LAYOUTS, TEMPLATE_CATEGORIES, getTemplateSpec } from './resumeTemplates.js';

export { RESUME_LAYOUTS, TEMPLATE_CATEGORIES, getTemplateSpec };

export function buildExportData(resume, packet, layoutOverride = null) {
  const c = resume.contact || {};
  const spec = getTemplateSpec(layoutOverride || packet?.template || 'executive');

  const ov = packet?.textOverrides || {};
  const fullName = String(ov.fullName !== undefined ? ov.fullName : (c.fullName || 'Candidate')).trim() || 'Candidate';
  const nameSlug = fullName.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'Candidate';
  const cleanComp = packet?.company ? packet.company.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '') : '';
  const compSlug = cleanComp ? '_' + cleanComp : '';

  const roles = (packet?.tailoredRoles || []).length
    ? packet.tailoredRoles.map((r) => ({
        role: r.role,
        company: r.company,
        location: r.location,
        dates: r.dates,
        bullets: r.bullets.map((b) => (b.useTailored ? b.tailored : b.original)),
      }))
    : (resume.experience || []).map((r) => ({
        role: r.role,
        company: r.company,
        location: r.location,
        dates: r.dates,
        bullets: (r.facts || []).map((f) => f.text),
      }));

  const hidden = packet?.hiddenSections || {};

  const defaultHeadline =
    (c.headline || '').trim() ||
    (resume.experience?.[0]?.role || '').trim() ||
    '';
  const verifiedHeadline = ov.headline !== undefined ? String(ov.headline).trim() : defaultHeadline;

  const defaultContactLine = [c.phone, c.email, c.location, c.linkedin].filter(Boolean).join('  |  ');
  const contactLine = ov.contactLine !== undefined ? String(ov.contactLine).trim() : defaultContactLine;

  const baseCore = ov.coreCompetencies !== undefined
    ? ov.coreCompetencies
    : (packet?.trimmedCoreCompetencies || resume.coreCompetencies || []);

  const baseTech = ov.technicalProficiencies !== undefined
    ? ov.technicalProficiencies
    : (resume.technicalProficiencies || []);
  const addedSkills = ov.technicalProficiencies !== undefined ? [] : (packet?.addedSkills || []);
  const mergedTech = [...baseTech];
  for (const sk of addedSkills) {
    if (sk && !mergedTech.some((x) => x.toLowerCase() === sk.toLowerCase()) && !baseCore.some((x) => x.toLowerCase() === sk.toLowerCase())) {
      mergedTech.unshift(sk);
    }
  }

  const baseCerts = ov.certifications !== undefined ? ov.certifications : (resume.certifications || []);
  const localVaultClearances = Array.isArray(resume.localClearanceVault) ? resume.localClearanceVault : [];
  const finalCerts =
    packet?.includeClearanceOnExport && localVaultClearances.length
      ? [...new Set([...baseCerts, ...localVaultClearances])]
      : baseCerts;
  const finalEdu = ov.education !== undefined ? String(ov.education).trim() : (resume.education || '').trim();

  return {
    fullName,
    headline: verifiedHeadline,
    contactLine,
    summary: hidden.summary ? '' : (packet?.tailoredSummary ?? resume.summary ?? ''),
    certifications: hidden.certifications ? [] : finalCerts,
    coreCompetencies: hidden.coreCompetencies ? [] : baseCore,
    technicalProficiencies: hidden.technicalProficiencies ? [] : mergedTech,
    keyHighlights: (packet?.keyHighlights || []).map((h) => h.text),
    roles,
    education: hidden.education ? '' : finalEdu,
    layout: spec.id,
    templateSpec: spec,
    documentTitle: `${fullName} - Resume`,
    pdfFileName: `${nameSlug}_Resume${compSlug}.pdf`,
    docxFileName: `${nameSlug}_Resume${compSlug}.docx`,
  };
}

function pdfSafe(s) {
  return String(s || '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2013/g, '-')
    .replace(/\u2192/g, 'to')
    .replace(/\s*\u2014\s*/g, ', ')
    .replace(/\u2022/g, '-')
    .replace(/\s+,/g, ',')
    .replace(/\s+/g, ' ')
    .trim();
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

  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const mX = compact ? 38 : 46;
  const maxW = pageW - mX * 2;
  const lineH = compact ? 11.2 : 12.4;
  const bottomMargin = compact ? 38 : 46;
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
    y += 4;
  }

  // Optional soft tinted header banner for headerTint templates
  const headerStartY = y;
  const nameText = spec.headerStyle === 'uppercaseTrack' ? pdfSafe(d.fullName).toUpperCase() : pdfSafe(d.fullName);
  const contactLines = doc.splitTextToSize(pdfSafe(d.contactLine), maxW - (spec.ruleStyle === 'headerTint' ? 20 : 0));
  const headerEstH =
    (compact ? 16 : 19) +
    (d.headline ? (compact ? 13 : 14) : 0) +
    contactLines.length * (compact ? 10 : 11) +
    14;

  if (spec.ruleStyle === 'headerTint') {
    doc.setFillColor(tr, tg, tb);
    doc.roundedRect(mX - 10, headerStartY - 16, maxW + 20, headerEstH + 8, 4, 4, 'F');
    doc.setDrawColor(ar, ag, ab);
    doc.setLineWidth(1.2);
    doc.line(mX - 10, headerStartY - 16 + headerEstH + 8, pageW - mX + 10, headerStartY - 16 + headerEstH + 8);
    y += 2;
  } else if (spec.headerStyle === 'framed') {
    doc.setDrawColor(ar, ag, ab);
    doc.setLineWidth(0.9);
    doc.line(mX, headerStartY - 15, pageW - mX, headerStartY - 15);
    y += 2;
  }

  // Candidate Name
  doc.setFont(headingFont, 'bold');
  doc.setFontSize(compact ? 17.5 : 19.5);
  doc.setTextColor(ar, ag, ab);
  const nameOpts = {
    ...(isCentered ? { align: 'center' } : {}),
    ...(spec.headerStyle === 'uppercaseTrack' ? { charSpace: 1.1 } : {}),
  };
  doc.text(nameText, isCentered ? pageW / 2 : mX, y, nameOpts);
  y += compact ? 13.5 : 15.5;

  // Verified Headline
  if (d.headline) {
    doc.setFont(bodyFont, 'normal');
    doc.setFontSize(compact ? 9.4 : 10.1);
    doc.setTextColor(58, 65, 76);
    doc.text(pdfSafe(d.headline), isCentered ? pageW / 2 : mX, y, isCentered ? { align: 'center' } : undefined);
    y += compact ? 11.5 : 13;
  }

  // Contact Info Line(s)
  doc.setFont(metaFont, 'normal');
  doc.setFontSize(compact ? 8.1 : 8.6);
  doc.setTextColor(76, 84, 96);
  doc.text(contactLines, isCentered ? pageW / 2 : mX, y, isCentered ? { align: 'center' } : undefined);
  y += contactLines.length * (compact ? 9.8 : 10.8) + (compact ? 4 : 6);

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
    y += 4;
  }
  y += compact ? 13 : 16;

  // Section heading renderer supporting all 8 layout styles + orphan protection
  const drawSection = (title) => {
    ensure(54);
    const label = pdfSafe(title).toUpperCase();
    doc.setFont(headingFont, 'bold');
    doc.setFontSize(compact ? 8.8 : 9.4);
    doc.setTextColor(ar, ag, ab);

    if (spec.ruleStyle === 'shadedBand') {
      doc.setFillColor(tr, tg, tb);
      doc.rect(mX, y - 10, maxW, 14.5, 'F');
      doc.setFillColor(ar, ag, ab);
      doc.rect(mX, y - 10, 2.8, 14.5, 'F');
      doc.text(label, mX + 7, y, { charSpace: 0.5 });
      y += compact ? 15 : 17;
    } else if (spec.ruleStyle === 'leftBar') {
      doc.setFillColor(ar, ag, ab);
      doc.rect(mX, y - 8.2, 2.8, 10.2, 'F');
      doc.text(label, mX + 7.5, y, { charSpace: 0.4 });
      doc.setDrawColor(214, 218, 224);
      doc.setLineWidth(0.5);
      doc.line(mX, y + 3.8, pageW - mX, y + 3.8);
      y += compact ? 13.5 : 15.5;
    } else if (spec.ruleStyle === 'minimalNoRule') {
      doc.text(label, mX, y, { charSpace: 0.9 });
      y += compact ? 12 : 14;
    } else {
      doc.text(label, mX, y, { charSpace: 0.5 });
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
    doc.setFont(bodyFont, 'normal');
    doc.setFontSize(compact ? 8.5 : 9.1);
    doc.setTextColor(30, 34, 42);
    const ls = doc.splitTextToSize(pdfSafe(text), maxW - 13);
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
      const lines = doc.splitTextToSize(pdfSafe(d.coreCompetencies.join('  |  ')), maxW);
      ensure(lines.length * lineH + 6);
      doc.text(lines, mX, y);
      y += lines.length * lineH + (compact ? 6 : 9);
    }
    if (d.technicalProficiencies.length) {
      drawSection('Technical Proficiencies');
      doc.setFont(bodyFont, 'normal');
      doc.setFontSize(compact ? 8.5 : 9.0);
      doc.setTextColor(32, 36, 44);
      const lines = doc.splitTextToSize(pdfSafe(d.technicalProficiencies.join('  |  ')), maxW);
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
    const lines = doc.splitTextToSize(pdfSafe(d.certifications.join('   |   ')), maxW);
    ensure(lines.length * lineH + 6);
    doc.text(lines, mX, y);
    y += lines.length * lineH + (compact ? 6 : 9);
  }

  if (spec.skillsTop) renderSkills();

  if (d.roles.length) {
    drawSection(spec.experienceTitle || 'Work Experience');
    for (const r of d.roles) {
      ensure(48);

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
      y += roleLines.length * (compact ? 11 : 12.4);

      doc.setFont(bodyFont, spec.fontFamily === 'serif' ? 'italic' : 'bold');
      doc.setFontSize(compact ? 8.8 : 9.2);
      doc.setTextColor(ar, ag, ab);
      doc.text(pdfSafe([r.company, r.location].filter(Boolean).join(', ')), mX, y);
      y += compact ? 11.2 : 12.6;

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
      doc.text(`${pdfSafe(d.fullName)}  |  Page ${p} of ${totalPages}`, pageW - mX, pageH - 20, { align: 'right' });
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

// Pure-JS Uncompressed ZIP builder for Editable Word (.docx)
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
  for (const f of files) {
    const nb = enc.encode(f.name);
    const db = enc.encode(f.content);
    const crc = crc32(db);
    const lh = new Uint8Array(30 + nb.length);
    const lv = new DataView(lh.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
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
