import React from 'react';
import { buildExportData } from '../exporters.js';

export default function AtsResumePreview({ resume, packet, layoutOverride = null }) {
  const d = buildExportData(resume, packet, layoutOverride);
  const spec = d.templateSpec;
  const isSerif = spec.fontFamily === 'serif';
  const isMixed = spec.fontFamily === 'mixed';
  const isMonoAccent = spec.fontFamily === 'monoAccent';
  const bodyFont = isSerif
    ? "Georgia, 'Times New Roman', serif"
    : "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";
  const headingFont = isSerif || isMixed
    ? "Georgia, 'Times New Roman', serif"
    : "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";
  const metaFont = isMonoAccent
    ? "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
    : bodyFont;
  const accent = spec.accentHex || '#1A1F2C';
  const tint = spec.tintHex || '#F5F7FA';
  const compact = Boolean(spec.compact);
  const rule = spec.ruleStyle || 'solid';
  const headerStyle = spec.headerStyle || 'classic';
  const isHeaderTint = rule === 'headerTint';
  const isShadedBand = rule === 'shadedBand';
  const isMinimalNoRule = rule === 'minimalNoRule';
  const bulletListType = spec.bulletStyle === 'square' ? 'square' : 'disc';

  // Only show Selected Impact Highlights when the candidate has at least 4 bullets total (avoids duplicating a 1-bullet resume!)
  const totalRoleBullets = (d.roles || []).reduce((sum, r) => sum + (r.bullets?.length || 0), 0);
  const shouldShowHighlights = Boolean(spec.showHighlights && d.keyHighlights.length > 0 && totalRoleBullets >= 4);

  const secStyle = {
    fontFamily: headingFont,
    fontSize: compact ? '8.6pt' : '9.1pt',
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: isMinimalNoRule ? '0.12em' : '0.08em',
    color: accent,
    margin: compact ? '11px 0 5px' : '15px 0 7px',
    padding: isShadedBand ? '4px 9px' : rule === 'leftBar' ? '1px 0 3px 8px' : '0 0 3px 0',
    background: isShadedBand ? tint : 'transparent',
    borderRadius: isShadedBand ? 2 : 0,
    borderLeft: rule === 'leftBar' || isShadedBand ? `3px solid ${accent}` : 'none',
    borderBottom:
      isShadedBand || isMinimalNoRule
        ? 'none'
        : rule === 'double'
          ? `3px double ${accent}`
          : rule === 'subtle' || rule === 'headerTint'
            ? '1px solid #CBD5E1'
            : `1.25px solid ${accent}`,
  };

  const renderEducation = () =>
    d.education ? (
      <section>
        <h3 style={secStyle}>Education</h3>
        <p style={{ margin: '0 0 4px' }}>{d.education}</p>
      </section>
    ) : null;

  const renderSkills = () => (
    <>
      {d.coreCompetencies.length > 0 && (
        <section>
          <h3 style={secStyle}>Core Competencies</h3>
          <p style={{ margin: '0 0 4px' }}>{d.coreCompetencies.join('  |  ')}</p>
        </section>
      )}
      {d.technicalProficiencies.length > 0 && (
        <section>
          <h3 style={secStyle}>Technical Proficiencies</h3>
          <p style={{ margin: '0 0 4px' }}>{d.technicalProficiencies.join(' | ')}</p>
        </section>
      )}
    </>
  );

  const headerBorderBottom =
    isMinimalNoRule
      ? '1px solid #E2E8F0'
      : rule === 'double'
        ? `3px double ${accent}`
        : rule === 'subtle'
          ? '1px solid #CBD5E1'
          : headerStyle === 'framed'
            ? `1.25px solid ${accent}`
            : `1.6px solid ${accent}`;

  return (
    <article
      className="ats-paper"
      style={{
        fontFamily: bodyFont,
        fontSize: compact ? '9.1pt' : '9.75pt',
        lineHeight: compact ? 1.36 : 1.44,
        padding: compact ? '28px 34px' : '38px 44px',
        borderTop: rule === 'topBand' ? `8px solid ${accent}` : '1px solid #d7dce3',
        color: '#181C24',
      }}
    >
      <header
        style={{
          textAlign: spec.headerAlign === 'center' ? 'center' : 'left',
          background: isHeaderTint ? tint : 'transparent',
          margin: isHeaderTint
            ? compact
              ? '-28px -34px 12px'
              : '-38px -44px 14px'
            : compact
              ? '0 0 9px'
              : '0 0 12px',
          padding: isHeaderTint
            ? compact
              ? '22px 34px 14px'
              : '28px 44px 16px'
            : headerStyle === 'framed'
              ? compact
                ? '10px 0'
                : '12px 0'
              : compact
                ? '0 0 8px'
                : '0 0 10px',
          borderTop: headerStyle === 'framed' ? `1.25px solid ${accent}` : 'none',
          borderBottom: headerBorderBottom,
        }}
      >
        <h2
          style={{
            fontFamily: headingFont,
            fontSize: compact ? '16.5pt' : '18.5pt',
            fontWeight: 700,
            color: accent,
            textTransform: headerStyle === 'uppercaseTrack' ? 'uppercase' : 'none',
            letterSpacing: headerStyle === 'uppercaseTrack' ? '0.07em' : '0.01em',
            margin: '0 0 3px',
          }}
        >
          {d.fullName}
        </h2>
        {d.headline && (
          <div style={{ fontSize: compact ? '9.3pt' : '9.9pt', color: '#374151', fontWeight: 500, marginBottom: 4 }}>
            {d.headline}
          </div>
        )}
        <div
          style={{
            fontFamily: metaFont,
            fontSize: isMonoAccent ? (compact ? '7.8pt' : '8.2pt') : compact ? '8.3pt' : '8.8pt',
            color: '#4b5563',
          }}
        >
          {d.contactLine}
        </div>
      </header>

      {d.summary && (
        <section>
          <h3 style={secStyle}>{spec.summaryTitle || 'Professional Summary'}</h3>
          <p style={{ margin: '0 0 4px' }}>{d.summary}</p>
        </section>
      )}

      {shouldShowHighlights && (
        <section>
          <h3 style={secStyle}>Selected Impact Highlights</h3>
          <ul style={{ margin: 0, paddingLeft: 18, listStyleType: bulletListType }}>
            {d.keyHighlights.map((h, i) => (
              <li key={i} style={{ marginBottom: compact ? 2 : 3 }}>
                {h}
              </li>
            ))}
          </ul>
        </section>
      )}

      {spec.educationTop && renderEducation()}

      {d.certifications.length > 0 && (
        <section>
          <h3 style={secStyle}>Certifications &amp; Credentials</h3>
          <p style={{ margin: '0 0 4px' }}>
            <strong>{d.certifications.join('   |   ')}</strong>
          </p>
        </section>
      )}

      {spec.skillsTop && renderSkills()}

      <section>
        <h3 style={secStyle}>{spec.experienceTitle || 'Work Experience'}</h3>
        {d.roles.map((r, i) => (
          <div key={i} style={{ marginBottom: compact ? 8 : 11 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
              <strong style={{ color: '#111827' }}>{r.role}</strong>
              <span
                style={{
                  fontFamily: metaFont,
                  fontSize: isMonoAccent ? (compact ? '7.8pt' : '8.2pt') : compact ? '8.4pt' : '8.9pt',
                  color: '#4b5563',
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                }}
              >
                {r.dates}
              </span>
            </div>
            <div
              style={{
                fontSize: compact ? '8.9pt' : '9.3pt',
                color: accent,
                fontStyle: isSerif ? 'italic' : 'normal',
                fontWeight: isSerif ? 400 : 600,
                marginBottom: compact ? 2.5 : 4,
              }}
            >
              {[r.company, r.location].filter(Boolean).join(', ')}
            </div>
            <ul style={{ margin: 0, paddingLeft: 18, listStyleType: bulletListType }}>
              {r.bullets.map((b, bi) => (
                <li key={bi} style={{ marginBottom: compact ? 1.8 : 2.8 }}>
                  {b}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      {!spec.skillsTop && renderSkills()}
      {!spec.educationTop && renderEducation()}
    </article>
  );
}
