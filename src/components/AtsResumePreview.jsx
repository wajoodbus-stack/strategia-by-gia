import React, { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, GripVertical, Plus, Trash2 } from 'lucide-react';
import { buildExportData } from '../exporters.js';

function moveArrayItem(arr, fromIdx, toIdx) {
  const list = Array.isArray(arr) ? [...arr] : [];
  if (fromIdx < 0 || toIdx < 0 || fromIdx >= list.length || toIdx >= list.length || fromIdx === toIdx) {
    return list;
  }
  const [moved] = list.splice(fromIdx, 1);
  list.splice(toIdx, 0, moved);
  return list;
}

function parseListField(raw) {
  return String(raw || '')
    .split(/\s*[|;\n]\s*|\s*,\s*/)
    .map((s) => s.trim())
    .filter(Boolean);
}

// Smooth, cursor-safe real-time inline text editor directly on the formatted resume paper
function EditableText({
  value,
  onChange,
  editable,
  as: Tag = 'span',
  singleLine = false,
  placeholder = '',
  ariaLabel = '',
  style = {},
  className = '',
}) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (document.activeElement !== el) {
      const next = String(value ?? '');
      if (el.textContent !== next) {
        el.textContent = next;
      }
    }
  }, [value, editable]);

  if (!editable) {
    return (
      <Tag className={className} style={style}>
        {value}
      </Tag>
    );
  }

  return (
    <Tag
      ref={ref}
      contentEditable
      suppressContentEditableWarning
      spellCheck
      role="textbox"
      aria-label={ariaLabel || placeholder || 'Editable resume text'}
      aria-multiline={!singleLine}
      data-placeholder={placeholder}
      className={`ats-editable ${className}`.trim()}
      style={style}
      onInput={(e) => {
        const raw = e.currentTarget.textContent || '';
        const cleaned = singleLine ? raw.replace(/[\r\n]+/g, ' ') : raw;
        onChange?.(cleaned);
      }}
      onBlur={(e) => {
        const raw = e.currentTarget.textContent || '';
        const cleaned = (singleLine ? raw.replace(/[\r\n]+/g, ' ') : raw).trim();
        if (cleaned !== value) onChange?.(cleaned);
      }}
      onKeyDown={(e) => {
        if (singleLine && e.key === 'Enter') {
          e.preventDefault();
          e.currentTarget.blur();
        }
      }}
      onPaste={(e) => {
        e.preventDefault();
        const plain = (e.clipboardData?.getData('text/plain') || '').replace(singleLine ? /[\r\n]+/g : /\r/g, singleLine ? ' ' : '');
        if (typeof document.execCommand === 'function') {
          document.execCommand('insertText', false, plain);
        } else {
          const sel = window.getSelection();
          if (sel?.rangeCount) {
            sel.deleteFromDocument();
            sel.getRangeAt(0).insertNode(document.createTextNode(plain));
            sel.collapseToEnd();
          }
          const raw = e.currentTarget.textContent || '';
          onChange?.(singleLine ? raw.replace(/[\r\n]+/g, ' ') : raw);
        }
      }}
    />
  );
}

export default function AtsResumePreview({
  resume,
  packet,
  layoutOverride = null,
  editable = false,
  onUpdatePacket = null,
}) {
  const canEdit = Boolean(editable && typeof onUpdatePacket === 'function');
  const [dragState, setDragState] = useState(null); // { scope: 'role-0' | 'highlights', fromIdx: number }
  const [dropTarget, setDropTarget] = useState(null); // { scope: string, idx: number }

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

  // buildExportData already deduplicates & promotes highlights cleanly for showHighlights templates
  const shouldShowHighlights = Boolean(spec.showHighlights && d.keyHighlights.length > 0);

  // Real-time packet mutators (all mirror FinalResumeTextEditor so exports & preview stay 100% synced!)
  const setOverride = (key, val) => {
    if (!canEdit) return;
    onUpdatePacket((p) => ({
      ...p,
      textOverrides: { ...(p.textOverrides || {}), [key]: val },
    }));
  };

  const updateSummary = (val) => {
    if (!canEdit) return;
    onUpdatePacket((p) => ({ ...p, tailoredSummary: val }));
  };

  const updateRoleField = (roleIdx, field, val) => {
    if (!canEdit) return;
    onUpdatePacket((p) => ({
      ...p,
      tailoredRoles: (p.tailoredRoles || []).map((r, i) => (i === roleIdx ? { ...r, [field]: val } : r)),
    }));
  };

  const updateRoleCompanyLocation = (roleIdx, rawVal) => {
    if (!canEdit) return;
    const parts = String(rawVal || '').split(',');
    const company = (parts[0] || '').trim();
    const location = parts.slice(1).join(',').trim();
    onUpdatePacket((p) => ({
      ...p,
      tailoredRoles: (p.tailoredRoles || []).map((r, i) =>
        i === roleIdx ? { ...r, company, location } : r
      ),
    }));
  };

  const updateBulletText = (roleIdx, bulletIdx, val) => {
    if (!canEdit) return;
    onUpdatePacket((p) => ({
      ...p,
      tailoredRoles: (p.tailoredRoles || []).map((r, i) =>
        i === roleIdx
          ? {
              ...r,
              bullets: (r.bullets || []).map((b, bi) =>
                bi === bulletIdx ? { ...b, tailored: val, useTailored: true } : b
              ),
            }
          : r
      ),
    }));
  };

  const reorderRoleBullet = (roleIdx, fromIdx, toIdx) => {
    if (!canEdit || fromIdx === toIdx) return;
    onUpdatePacket((p) => ({
      ...p,
      tailoredRoles: (p.tailoredRoles || []).map((r, i) =>
        i === roleIdx ? { ...r, bullets: moveArrayItem(r.bullets || [], fromIdx, toIdx) } : r
      ),
    }));
  };

  const removeRoleBullet = (roleIdx, bulletIdx) => {
    if (!canEdit) return;
    onUpdatePacket((p) => ({
      ...p,
      tailoredRoles: (p.tailoredRoles || []).map((r, i) =>
        i === roleIdx ? { ...r, bullets: (r.bullets || []).filter((_, bi) => bi !== bulletIdx) } : r
      ),
    }));
  };

  const addRoleBullet = (roleIdx) => {
    if (!canEdit) return;
    onUpdatePacket((p) => ({
      ...p,
      tailoredRoles: (p.tailoredRoles || []).map((r, i) =>
        i === roleIdx
          ? {
              ...r,
              bullets: [
                ...(r.bullets || []),
                {
                  factId: `EDIT-${Date.now().toString().slice(-4)}`,
                  original: 'Click to type your accomplishment.',
                  tailored: 'Delivered measurable cross-functional results aligned with team priorities.',
                  useTailored: true,
                  source: 'direct_edit',
                  reason: 'Added directly on Step 5 before export.',
                  keywordHits: [],
                  relevance: 2,
                },
              ],
            }
          : r
      ),
    }));
  };

  const updateHighlight = (idx, val) => {
    if (!canEdit) return;
    onUpdatePacket((p) => ({
      ...p,
      keyHighlights: (p.keyHighlights || []).map((h, i) => (i === idx ? { ...h, text: val } : h)),
    }));
  };

  const reorderHighlight = (fromIdx, toIdx) => {
    if (!canEdit || fromIdx === toIdx) return;
    onUpdatePacket((p) => ({
      ...p,
      keyHighlights: moveArrayItem(p.keyHighlights || [], fromIdx, toIdx),
    }));
  };

  const removeHighlight = (idx) => {
    if (!canEdit) return;
    onUpdatePacket((p) => ({
      ...p,
      keyHighlights: (p.keyHighlights || []).filter((_, i) => i !== idx),
    }));
  };

  const addHighlight = () => {
    if (!canEdit) return;
    onUpdatePacket((p) => ({
      ...p,
      keyHighlights: [
        ...(p.keyHighlights || []),
        { factId: `HL-${Date.now().toString().slice(-4)}`, text: 'Delivered key business outcome aligned with role goals.', relevance: 3 },
      ],
    }));
  };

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
        <EditableText
          as="p"
          editable={canEdit}
          singleLine
          ariaLabel="Education"
          value={d.education}
          onChange={(val) => setOverride('education', val)}
          style={{ margin: '0 0 4px' }}
        />
      </section>
    ) : null;

  const renderSkills = () => (
    <>
      {d.coreCompetencies.length > 0 && (
        <section>
          <h3 style={secStyle}>Core Competencies</h3>
          <EditableText
            as="p"
            editable={canEdit}
            ariaLabel="Core Competencies"
            value={d.coreCompetencies.join('  |  ')}
            onChange={(val) => setOverride('coreCompetencies', parseListField(val))}
            style={{ margin: '0 0 4px' }}
          />
        </section>
      )}
      {d.technicalProficiencies.length > 0 && (
        <section>
          <h3 style={secStyle}>Technical Proficiencies</h3>
          <EditableText
            as="p"
            editable={canEdit}
            ariaLabel="Technical Proficiencies"
            value={d.technicalProficiencies.join(' | ')}
            onChange={(val) => setOverride('technicalProficiencies', parseListField(val))}
            style={{ margin: '0 0 4px' }}
          />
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
      className={`ats-paper ${canEdit ? 'ats-paper-editable' : ''}`.trim()}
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
        <EditableText
          as="h2"
          editable={canEdit}
          singleLine
          ariaLabel="Full Name"
          value={d.fullName}
          onChange={(val) => setOverride('fullName', val)}
          style={{
            fontFamily: headingFont,
            fontSize: compact ? '16.5pt' : '18.5pt',
            fontWeight: 700,
            color: accent,
            textTransform: headerStyle === 'uppercaseTrack' ? 'uppercase' : 'none',
            letterSpacing: headerStyle === 'uppercaseTrack' ? '0.07em' : '0.01em',
            margin: '0 0 3px',
          }}
        />
        {(d.headline || canEdit) && (
          <EditableText
            as="div"
            editable={canEdit}
            singleLine
            ariaLabel="Resume Headline"
            placeholder="Add optional headline..."
            value={d.headline}
            onChange={(val) => setOverride('headline', val)}
            style={{ fontSize: compact ? '9.3pt' : '9.9pt', color: '#374151', fontWeight: 500, marginBottom: 4 }}
          />
        )}
        <EditableText
          as="div"
          editable={canEdit}
          singleLine
          ariaLabel="Contact Line"
          value={d.contactLine}
          onChange={(val) => setOverride('contactLine', val)}
          style={{
            fontFamily: metaFont,
            fontSize: isMonoAccent ? (compact ? '7.8pt' : '8.2pt') : compact ? '8.3pt' : '8.8pt',
            color: '#4b5563',
          }}
        />
      </header>

      {(d.summary || canEdit) && (
        <section>
          <h3 style={secStyle}>{spec.summaryTitle || 'Professional Summary'}</h3>
          <EditableText
            as="p"
            editable={canEdit}
            ariaLabel="Professional Summary"
            placeholder="Click to write your professional summary..."
            value={d.summary}
            onChange={updateSummary}
            style={{ margin: '0 0 4px' }}
          />
        </section>
      )}

      {shouldShowHighlights && (
        <section>
          <h3 style={secStyle}>Selected Impact Highlights</h3>
          <ul style={{ margin: 0, paddingLeft: canEdit ? 4 : 18, listStyleType: canEdit ? 'none' : bulletListType }}>
            {d.keyHighlights.map((h, i) => {
              const isDrop = dropTarget?.scope === 'highlights' && dropTarget?.idx === i;
              return (
                <li
                  key={packet?.keyHighlights?.[i]?.factId || i}
                  className={`${canEdit ? 'ats-bullet-row' : ''} ${isDrop ? 'reorder-drop-target' : ''}`.trim()}
                  style={{ marginBottom: compact ? 2 : 3 }}
                  draggable={canEdit}
                  onDragStart={(e) => {
                    if (!canEdit) return;
                    setDragState({ scope: 'highlights', fromIdx: i });
                    e.dataTransfer.effectAllowed = 'move';
                  }}
                  onDragOver={(e) => {
                    if (!canEdit || dragState?.scope !== 'highlights') return;
                    e.preventDefault();
                    setDropTarget({ scope: 'highlights', idx: i });
                  }}
                  onDrop={(e) => {
                    if (!canEdit || dragState?.scope !== 'highlights') return;
                    e.preventDefault();
                    reorderHighlight(dragState.fromIdx, i);
                    setDragState(null);
                    setDropTarget(null);
                  }}
                  onDragEnd={() => {
                    setDragState(null);
                    setDropTarget(null);
                  }}
                >
                  {canEdit ? (
                    <>
                      <span className="ats-drag-handle no-print" title="Drag to reorder highlight" aria-hidden="true">
                        <GripVertical size={12} />
                      </span>
                      <span className="ats-bullet-dot" aria-hidden="true">{spec.bulletStyle === 'square' ? '▪' : '•'}</span>
                      <EditableText
                        as="span"
                        editable
                        ariaLabel={`Impact highlight ${i + 1}`}
                        value={h}
                        onChange={(val) => updateHighlight(i, val)}
                        style={{ flex: 1, minWidth: 0 }}
                      />
                      <span className="ats-bullet-tools no-print">
                        <button
                          type="button"
                          className="ats-mini-btn"
                          title="Move highlight up"
                          aria-label={`Move highlight ${i + 1} up`}
                          disabled={i === 0}
                          onClick={() => reorderHighlight(i, i - 1)}
                        >
                          <ArrowUp size={11} />
                        </button>
                        <button
                          type="button"
                          className="ats-mini-btn"
                          title="Move highlight down"
                          aria-label={`Move highlight ${i + 1} down`}
                          disabled={i === d.keyHighlights.length - 1}
                          onClick={() => reorderHighlight(i, i + 1)}
                        >
                          <ArrowDown size={11} />
                        </button>
                        <button
                          type="button"
                          className="ats-mini-btn ats-mini-del"
                          title="Delete highlight"
                          aria-label={`Delete highlight ${i + 1}`}
                          onClick={() => removeHighlight(i)}
                        >
                          <Trash2 size={11} />
                        </button>
                      </span>
                    </>
                  ) : (
                    h
                  )}
                </li>
              );
            })}
          </ul>
          {canEdit && (
            <button type="button" className="ats-add-inline no-print" onClick={addHighlight}>
              <Plus size={11} /> Add highlight
            </button>
          )}
        </section>
      )}

      {spec.educationTop && renderEducation()}

      {d.certifications.length > 0 && (
        <section>
          <h3 style={secStyle}>Certifications &amp; Credentials</h3>
          <p style={{ margin: '0 0 4px' }}>
            <EditableText
              as="strong"
              editable={canEdit}
              singleLine
              ariaLabel="Certifications and Credentials"
              value={d.certifications.join('   |   ')}
              onChange={(val) => setOverride('certifications', parseListField(val))}
            />
          </p>
        </section>
      )}

      {spec.skillsTop && renderSkills()}

      <section>
        <h3 style={secStyle}>{spec.experienceTitle || 'Work Experience'}</h3>
        {d.roles.map((r, i) => {
          const scopeKey = `role-${i}`;
          const rawRole = packet?.tailoredRoles?.[i];
          return (
            <div key={rawRole?.roleId || i} style={{ marginBottom: compact ? 8 : 11 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
                <EditableText
                  as="strong"
                  editable={canEdit}
                  singleLine
                  ariaLabel={`Role ${i + 1} title`}
                  value={r.role}
                  onChange={(val) => updateRoleField(i, 'role', val)}
                  style={{ color: '#111827' }}
                />
                <EditableText
                  as="span"
                  editable={canEdit}
                  singleLine
                  ariaLabel={`Role ${i + 1} dates`}
                  value={r.dates}
                  onChange={(val) => updateRoleField(i, 'dates', val)}
                  style={{
                    fontFamily: metaFont,
                    fontSize: isMonoAccent ? (compact ? '7.8pt' : '8.2pt') : compact ? '8.4pt' : '8.9pt',
                    color: '#4b5563',
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                  }}
                />
              </div>
              <EditableText
                as="div"
                editable={canEdit}
                singleLine
                ariaLabel={`Role ${i + 1} company and location`}
                value={[r.company, r.location].filter(Boolean).join(', ')}
                onChange={(val) => updateRoleCompanyLocation(i, val)}
                style={{
                  fontSize: compact ? '8.9pt' : '9.3pt',
                  color: accent,
                  fontStyle: isSerif ? 'italic' : 'normal',
                  fontWeight: isSerif ? 400 : 600,
                  marginBottom: compact ? 2.5 : 4,
                }}
              />
              <ul style={{ margin: 0, paddingLeft: canEdit ? 4 : 18, listStyleType: canEdit ? 'none' : bulletListType }}>
                {(() => {
                  const usedRawIdx = new Set();
                  const mappedBullets = r.bullets.map((b, bi) => {
                    const normB = b.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
                    let rawIdx = -1;
                    if (rawRole?.bullets) {
                      rawIdx = rawRole.bullets.findIndex((rb, rbi) => {
                        if (usedRawIdx.has(rbi)) return false;
                        const txt = String(rb.useTailored ? rb.tailored : rb.original || '')
                          .toLowerCase()
                          .replace(/[^a-z0-9]+/g, ' ')
                          .trim();
                        return txt === normB;
                      });
                    }
                    if (rawIdx === -1) rawIdx = bi;
                    usedRawIdx.add(rawIdx);
                    return { text: b, bi, rawIdx, key: rawRole?.bullets?.[rawIdx]?.factId || `${i}-${rawIdx}` };
                  });

                  return mappedBullets.map((item, visiblePos) => {
                    const isDrop = dropTarget?.scope === scopeKey && dropTarget?.idx === item.rawIdx;
                    const prevRawIdx = visiblePos > 0 ? mappedBullets[visiblePos - 1].rawIdx : item.rawIdx;
                    const nextRawIdx = visiblePos < mappedBullets.length - 1 ? mappedBullets[visiblePos + 1].rawIdx : item.rawIdx;
                    return (
                      <li
                        key={item.key}
                        className={`${canEdit ? 'ats-bullet-row' : ''} ${isDrop ? 'reorder-drop-target' : ''}`.trim()}
                        style={{ marginBottom: compact ? 1.8 : 2.8 }}
                        draggable={canEdit}
                        onDragStart={(e) => {
                          if (!canEdit) return;
                          setDragState({ scope: scopeKey, fromIdx: item.rawIdx });
                          e.dataTransfer.effectAllowed = 'move';
                        }}
                        onDragOver={(e) => {
                          if (!canEdit || dragState?.scope !== scopeKey) return;
                          e.preventDefault();
                          setDropTarget({ scope: scopeKey, idx: item.rawIdx });
                        }}
                        onDrop={(e) => {
                          if (!canEdit || dragState?.scope !== scopeKey) return;
                          e.preventDefault();
                          reorderRoleBullet(i, dragState.fromIdx, item.rawIdx);
                          setDragState(null);
                          setDropTarget(null);
                        }}
                        onDragEnd={() => {
                          setDragState(null);
                          setDropTarget(null);
                        }}
                      >
                        {canEdit ? (
                          <>
                            <span className="ats-drag-handle no-print" title="Drag bullet to reorder" aria-hidden="true">
                              <GripVertical size={12} />
                            </span>
                            <span className="ats-bullet-dot" aria-hidden="true">{spec.bulletStyle === 'square' ? '▪' : '•'}</span>
                            <EditableText
                              as="span"
                              editable
                              ariaLabel={`Role ${i + 1} bullet ${visiblePos + 1}`}
                              value={item.text}
                              onChange={(val) => updateBulletText(i, item.rawIdx, val)}
                              style={{ flex: 1, minWidth: 0 }}
                            />
                            <span className="ats-bullet-tools no-print">
                              <button
                                type="button"
                                className="ats-mini-btn"
                                title="Move bullet up"
                                aria-label={`Move role ${i + 1} bullet ${visiblePos + 1} up`}
                                disabled={visiblePos === 0}
                                onClick={() => reorderRoleBullet(i, item.rawIdx, prevRawIdx)}
                              >
                                <ArrowUp size={11} />
                              </button>
                              <button
                                type="button"
                                className="ats-mini-btn"
                                title="Move bullet down"
                                aria-label={`Move role ${i + 1} bullet ${visiblePos + 1} down`}
                                disabled={visiblePos === mappedBullets.length - 1}
                                onClick={() => reorderRoleBullet(i, item.rawIdx, nextRawIdx)}
                              >
                                <ArrowDown size={11} />
                              </button>
                              {r.bullets.length > 1 && (
                                <button
                                  type="button"
                                  className="ats-mini-btn ats-mini-del"
                                  title="Delete bullet"
                                  aria-label={`Delete role ${i + 1} bullet ${visiblePos + 1}`}
                                  onClick={() => removeRoleBullet(i, item.rawIdx)}
                                >
                                  <Trash2 size={11} />
                                </button>
                              )}
                            </span>
                          </>
                        ) : (
                          item.text
                        )}
                      </li>
                    );
                  });
                })()}
              </ul>
              {canEdit && (
                <button type="button" className="ats-add-inline no-print" onClick={() => addRoleBullet(i)}>
                  <Plus size={11} /> Add bullet to {r.company || `Role ${i + 1}`}
                </button>
              )}
            </div>
          );
        })}
      </section>

      {!spec.skillsTop && renderSkills()}
      {!spec.educationTop && renderEducation()}
    </article>
  );
}
