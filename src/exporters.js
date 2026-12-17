import { jsPDF } from 'jspdf';
import { RESUME_LAYOUTS, TEMPLATE_CATEGORIES, getTemplateSpec } from './resumeTemplates.js';

export { RESUME_LAYOUTS, TEMPLATE_CATEGORIES, getTemplateSpec };

export function buildExportData(resume, packet, layoutOverride = null) {
  const c = resume.contact || {};
  const spec = getTemplateSpec(layoutOverride || packet?.template || 'executive');

  const fullName = (c.fullName || 'Candidate').trim();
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

  const verifiedHeadline =
    (c.headline || '').trim() ||
    (resume.experience?.[0]?.role || '').trim() ||
    '';

  return {
    fullName,
    headline: verifiedHeadline,
    contactLine: [c.phone, c.email, c.location, c.linkedin].filter(Boolean).join('  |  '),
    summary: hidden.summary ? '' : (packet?.tailoredSummary ?? resume.summary ?? ''),
    certifications: hidden.certifications ? [] : (resume.certifications || []),
    coreCompetencies: hidden.coreCompetencies ? [] : (packet?.trimmedCoreCompetencies || resume.coreCompetencies || []),
    technicalProficiencies: hidden.technicalProficiencies ? [] : (resume.technicalProficiencies || []),
    keyHighlights: (packet?.keyHighlights || []).map((h) => h.text),
    roles,
    education: hidden.education ? '' : (resume.education || '').trim(),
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

export function exportResumePdf(resume, packet, layoutOverride = null) {
  const d = buildExportData(resume, packet, layoutOverride);
  const spec = d.templateSpec;
  const font = spec.pdfFont || 'helvetica';
  const isCentered = spec.headerAlign === 'center';
  const [ar, ag, ab] = spec.accentRgb || [26, 31, 44];
  const compact = Boolean(spec.compact);

  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'letter', compress: true });
  doc.setProperties({ title: d.documentTitle, author: d.fullName });

  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const mX = compact ? 36 : 44;
  const maxW = pageW - mX * 2;
  const lineH = compact ? 11.1 : 12.2;
  let y = compact ? 36 : 46;

  const ensure = (h) => {
    if (y + h > pageH - (compact ? 34 : 44)) {
      doc.addPage();
      y = compact ? 36 : 46;
    }
  };

  // Optional clean top architectural band for executive/modern boardroom templates
  if (spec.ruleStyle === 'topBand') {
    doc.setFillColor(ar, ag, ab);
    doc.rect(0, 0, pageW, 7, 'F');
  }

  // Header
  doc.setFont(font, 'bold');
  doc.setFontSize(compact ? 18 : 20);
  doc.setTextColor(ar, ag, ab);
  if (isCentered) doc.text(pdfSafe(d.fullName), pageW / 2, y, { align: 'center' });
  else doc.text(pdfSafe(d.fullName), mX, y);
  y += compact ? 13 : 15;

  if (d.headline) {
    doc.setFont(font, 'normal');
    doc.setFontSize(compact ? 9.4 : 10);
    doc.setTextColor(62, 68, 78);
    if (isCentered) doc.text(pdfSafe(d.headline), pageW / 2, y, { align: 'center' });
    else doc.text(pdfSafe(d.headline), mX, y);
    y += compact ? 11.5 : 13;
  }

  doc.setFont(font, 'normal');
  doc.setFontSize(compact ? 8.3 : 8.8);
  doc.setTextColor(75, 82, 92);
  if (isCentered) doc.text(pdfSafe(d.contactLine), pageW / 2, y, { align: 'center' });
  else doc.text(pdfSafe(d.contactLine), mX, y);
  y += compact ? 8 : 10;

  doc.setDrawColor(ar, ag, ab);
  doc.setLineWidth(spec.ruleStyle === 'double' ? 1.4 : spec.ruleStyle === 'subtle' ? 0.6 : 1.0);
  doc.line(mX, y, pageW - mX, y);
  if (spec.ruleStyle === 'double') {
    doc.setLineWidth(0.5);
    doc.line(mX, y + 2.5, pageW - mX, y + 2.5);
  }
  y += compact ? 13 : 16;

  const drawSection = (title) => {
    ensure(36);
    doc.setFont(font, 'bold');
    doc.setFontSize(compact ? 8.9 : 9.4);
    doc.setTextColor(ar, ag, ab);
    if (spec.ruleStyle === 'leftBar') {
      doc.setFillColor(ar, ag, ab);
      doc.rect(mX, y - 8, 2.8, 10, 'F');
      doc.text(title.toUpperCase(), mX + 7, y);
      doc.setDrawColor(210, 214, 220);
      doc.setLineWidth(0.5);
      doc.line(mX, y + 3.5, pageW - mX, y + 3.5);
    } else {
      doc.text(title.toUpperCase(), mX, y);
      doc.setDrawColor(spec.ruleStyle === 'subtle' ? 195 : ar, spec.ruleStyle === 'subtle' ? 195 : ag, spec.ruleStyle === 'subtle' ? 195 : ab);
      doc.setLineWidth(spec.ruleStyle === 'subtle' ? 0.55 : 0.85);
      doc.line(mX, y + 3.5, pageW - mX, y + 3.5);
    }
    y += compact ? 13 : 15;
  };

  const renderEducation = () => {
    if (!d.education) return;
    drawSection('Education');
    doc.setFont(font, 'normal');
    doc.setFontSize(compact ? 8.7 : 9.1);
    doc.setTextColor(32, 36, 44);
    const lines = doc.splitTextToSize(pdfSafe(d.education), maxW);
    ensure(lines.length * lineH + 6);
    doc.text(lines, mX, y);
    y += lines.length * lineH + (compact ? 6 : 9);
  };

  const renderSkills = () => {
    if (d.coreCompetencies.length) {
      drawSection('Core Competencies');
      doc.setFont(font, 'normal');
      doc.setFontSize(compact ? 8.6 : 9.1);
      doc.setTextColor(32, 36, 44);
      const lines = doc.splitTextToSize(pdfSafe(d.coreCompetencies.join('  |  ')), maxW);
      ensure(lines.length * lineH + 6);
      doc.text(lines, mX, y);
      y += lines.length * lineH + (compact ? 6 : 9);
    }
    if (d.technicalProficiencies.length) {
      drawSection('Technical Proficiencies');
      doc.setFont(font, 'normal');
      doc.setFontSize(compact ? 8.6 : 9);
      doc.setTextColor(32, 36, 44);
      const lines = doc.splitTextToSize(pdfSafe(d.technicalProficiencies.join(' | ')), maxW);
      ensure(lines.length * lineH + 6);
      doc.text(lines, mX, y);
      y += lines.length * lineH + (compact ? 6 : 9);
    }
  };

  if (d.summary) {
    drawSection(spec.summaryTitle || 'Professional Summary');
    doc.setFont(font, 'normal');
    doc.setFontSize(compact ? 8.8 : 9.3);
    doc.setTextColor(32, 36, 44);
    const lines = doc.splitTextToSize(pdfSafe(d.summary), maxW);
    doc.text(lines, mX, y);
    y += lines.length * lineH + (compact ? 7 : 10);
  }

  if (spec.showHighlights && d.keyHighlights.length) {
    drawSection('Selected Impact Highlights');
    doc.setFont(font, 'normal');
    doc.setFontSize(compact ? 8.6 : 9.1);
    doc.setTextColor(30, 34, 42);
    for (const h of d.keyHighlights) {
      const ls = doc.splitTextToSize(pdfSafe(h), maxW - 12);
      ensure(ls.length * lineH + 4);
      doc.text('-', mX + 1, y);
      doc.text(ls, mX + 11, y);
      y += ls.length * lineH + 2.5;
    }
    y += compact ? 4 : 7;
  }

  if (spec.educationTop) renderEducation();

  if (d.certifications.length) {
    drawSection('Certifications & Credentials');
    doc.setFont(font, 'bold');
    doc.setFontSize(compact ? 8.7 : 9.1);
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
      doc.setFont(font, 'bold');
      doc.setFontSize(compact ? 9.5 : 10);
      doc.setTextColor(18, 22, 29);
      doc.text(pdfSafe(r.role), mX, y);
      if (r.dates) {
        doc.setFont(font, 'normal');
        doc.setFontSize(compact ? 8.4 : 8.9);
        doc.setTextColor(72, 78, 88);
        doc.text(pdfSafe(r.dates), pageW - mX, y, { align: 'right' });
      }
      y += compact ? 11 : 12.5;

      doc.setFont(font, spec.fontFamily === 'serif' ? 'italic' : 'bold');
      doc.setFontSize(compact ? 8.8 : 9.2);
      doc.setTextColor(ar, ag, ab);
      doc.text(pdfSafe([r.company, r.location].filter(Boolean).join(', ')), mX, y);
      y += compact ? 11 : 12.5;

      doc.setFont(font, 'normal');
      doc.setFontSize(compact ? 8.5 : 9);
      doc.setTextColor(30, 34, 42);
      for (const b of r.bullets || []) {
        const ls = doc.splitTextToSize(pdfSafe(b), maxW - 12);
        ensure(ls.length * lineH + 3);
        doc.text('-', mX + 1, y);
        doc.text(ls, mX + 11, y);
        y += ls.length * lineH + (compact ? 2 : 3);
      }
      y += compact ? 5 : 7;
    }
  }

  if (!spec.skillsTop) renderSkills();
  if (!spec.educationTop) renderEducation();

  triggerBlobDownload(doc.output('blob'), d.pdfFileName);
  return d.pdfFileName;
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

function buildZipStore(files) {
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
  return new Blob([...local, ...central, eocd], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
}

function xmlEsc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function exportResumeDocx(resume, packet, layoutOverride = null) {
  const d = buildExportData(resume, packet, layoutOverride);
  const spec = d.templateSpec;
  const isSerif = spec.fontFamily === 'serif';
  const font = isSerif ? 'Georgia' : 'Calibri';
  const accentClean = String(spec.accentHex || '#1A1F2C').replace('#', '').toUpperCase();
  const bodySize = spec.compact ? 18 : 19;

  const run = (text, { bold = false, italic = false, size = bodySize, color = '1F242D' } = {}) =>
    `<w:r><w:rPr><w:rFonts w:ascii="${font}" w:hAnsi="${font}"/><w:sz w:val="${size}"/><w:color w:val="${color}"/>${bold ? '<w:b/>' : ''}${italic ? '<w:i/>' : ''}</w:rPr><w:t xml:space="preserve">${xmlEsc(text)}</w:t></w:r>`;

  const para = (inner, { align = 'left', before = 0, after = spec.compact ? 55 : 75, borderBottom = false, indent = false } = {}) =>
    `<w:p><w:pPr>${align !== 'left' ? `<w:jc w:val="${align}"/>` : ''}<w:spacing w:before="${before}" w:after="${after}" w:line="${spec.compact ? 232 : 250}" w:lineRule="auto"/>${indent ? '<w:ind w:left="300" w:hanging="160"/>' : ''}${borderBottom ? `<w:pBdr><w:bottom w:val="${spec.ruleStyle === 'double' ? 'double' : 'single'}" w:sz="6" w:space="3" w:color="${accentClean}"/></w:pBdr>` : ''}</w:pPr>${inner}</w:p>`;

  const sec = (t) => para(run(t.toUpperCase(), { bold: true, size: spec.compact ? 19 : 20, color: accentClean }), { before: spec.compact ? 140 : 180, after: 65, borderBottom: true });

  const parts = [];
  const ha = spec.headerAlign === 'center' ? 'center' : 'left';
  parts.push(para(run(d.fullName, { bold: true, size: spec.compact ? 33 : 36, color: accentClean }), { align: ha, after: 35 }));
  if (d.headline) parts.push(para(run(d.headline, { size: 20, color: '4A5260' }), { align: ha, after: 35 }));
  parts.push(para(run(d.contactLine, { size: 17, color: '555D6B' }), { align: ha, after: 110, borderBottom: true }));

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
      parts.push(para(run(d.technicalProficiencies.join(' | '), { size: bodySize - 1 })));
    }
  };

  if (d.summary) {
    parts.push(sec(spec.summaryTitle || 'Professional Summary'));
    parts.push(para(run(d.summary, { size: bodySize })));
  }
  if (spec.showHighlights && d.keyHighlights.length) {
    parts.push(sec('Selected Impact Highlights'));
    for (const h of d.keyHighlights) parts.push(para(run('•  ' + h, { size: bodySize }), { indent: true, after: 40 }));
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
      parts.push(para(run(r.role, { bold: true, size: bodySize + 1, color: '14181F' }) + run(`   |   ${r.dates || ''}`, { size: bodySize - 1, color: '555D6B' }), { before: 95, after: 18 }));
      parts.push(para(run([r.company, r.location].filter(Boolean).join(', '), { italic: isSerif, bold: !isSerif, size: bodySize, color: accentClean }), { after: 45 }));
      for (const b of r.bullets || []) parts.push(para(run('•  ' + b, { size: bodySize - 1 }), { indent: true, after: 36 }));
    }
  }
  if (!spec.skillsTop) pushSkills();
  if (!spec.educationTop) pushEdu();

  const mar = spec.compact ? 620 : 760;
  const docXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${parts.join('')}<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="${mar}" w:right="${mar + 80}" w:bottom="${mar}" w:left="${mar + 80}"/></w:sectPr></w:body></w:document>`;
  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`;
  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`;
  const coreXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${xmlEsc(d.documentTitle)}</dc:title><dc:creator>${xmlEsc(d.fullName)}</dc:creator></cp:coreProperties>`;

  const blob = buildZipStore([
    { name: '[Content_Types].xml', content: contentTypes },
    { name: '_rels/.rels', content: rels },
    { name: 'docProps/core.xml', content: coreXml },
    { name: 'word/document.xml', content: docXml },
  ]);

  triggerBlobDownload(blob, d.docxFileName);
  return d.docxFileName;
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
  if (d.roles.length) {
    lines.push((spec.experienceTitle || 'WORK EXPERIENCE').toUpperCase());
    for (const r of d.roles) {
      lines.push(`${r.role} | ${[r.company, r.location].filter(Boolean).join(', ')} | ${r.dates || ''}`);
      for (const b of r.bullets || []) lines.push(`- ${b}`);
      lines.push('');
    }
  }
  if (!spec.skillsTop) {
    if (d.coreCompetencies.length) lines.push('CORE COMPETENCIES', d.coreCompetencies.join(' | '), '');
    if (d.technicalProficiencies.length) lines.push('TECHNICAL PROFICIENCIES', d.technicalProficiencies.join(' | '), '');
  }
  if (!spec.educationTop && d.education) lines.push('EDUCATION', d.education);
  return lines.join('\n').trim();
}
