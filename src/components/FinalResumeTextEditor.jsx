import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Download,
  FileText,
  GripVertical,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { buildExportData } from '../exporters.js';

function moveArrayItem(arr, fromIdx, toIdx) {
  const list = Array.isArray(arr) ? [...arr] : [];
  if (fromIdx < 0 || toIdx < 0 || fromIdx >= list.length || toIdx >= list.length || fromIdx === toIdx) return list;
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

export default function FinalResumeTextEditor({
  resume,
  packet,
  job,
  canReset = false,
  onUpdatePacket,
  onResetDirectEdits,
  onExportPdf,
  onExportDocx,
  onClose,
}) {
  const [sectionTab, setSectionTab] = useState('experience'); // 'header' | 'experience' | 'skills'
  const [dragState, setDragState] = useState(null);
  const [dropTarget, setDropTarget] = useState(null);
  const d = buildExportData(resume, packet);

  // Local text inputs for pipe/comma lists so typing separators feels smooth without cursor jumps
  const [coreText, setCoreText] = useState((d.coreCompetencies || []).join(' | '));
  const [techText, setTechText] = useState((d.technicalProficiencies || []).join(' | '));
  const [certText, setCertText] = useState((d.certifications || []).join(' | '));

  // Sync local list strings only when switching jobs or resetting
  useEffect(() => {
    const fresh = buildExportData(resume, packet);
    setCoreText((fresh.coreCompetencies || []).join(' | '));
    setTechText((fresh.technicalProficiencies || []).join(' | '));
    setCertText((fresh.certifications || []).join(' | '));
  }, [job?.id, packet?.textOverrides?._resetStamp]);

  const setOverride = (key, value) => {
    onUpdatePacket((p) => ({
      ...p,
      textOverrides: {
        ...(p.textOverrides || {}),
        [key]: value,
      },
    }));
  };

  const updateRoleField = (roleIdx, field, value) => {
    onUpdatePacket((p) => ({
      ...p,
      tailoredRoles: (p.tailoredRoles || []).map((r, i) =>
        i === roleIdx ? { ...r, [field]: value } : r
      ),
    }));
  };

  const updateBulletText = (roleIdx, bulletIdx, value) => {
    onUpdatePacket((p) => ({
      ...p,
      tailoredRoles: (p.tailoredRoles || []).map((r, i) =>
        i === roleIdx
          ? {
              ...r,
              bullets: (r.bullets || []).map((b, bi) =>
                bi === bulletIdx ? { ...b, tailored: value, useTailored: true } : b
              ),
            }
          : r
      ),
    }));
  };

  const reorderBulletInRole = (roleIdx, fromIdx, toIdx) => {
    if (fromIdx === toIdx) return;
    onUpdatePacket((p) => ({
      ...p,
      tailoredRoles: (p.tailoredRoles || []).map((r, i) =>
        i === roleIdx ? { ...r, bullets: moveArrayItem(r.bullets || [], fromIdx, toIdx) } : r
      ),
    }));
  };

  const addBulletToRole = (roleIdx) => {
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
                  original: 'Added final resume bullet.',
                  tailored: 'Delivered measurable cross-functional results aligned with team priorities.',
                  useTailored: true,
                  source: 'direct_edit',
                  reason: 'Edited directly on Step 5 before export.',
                  keywordHits: [],
                  relevance: 2,
                },
              ],
            }
          : r
      ),
    }));
  };

  const removeBulletFromRole = (roleIdx, bulletIdx) => {
    onUpdatePacket((p) => ({
      ...p,
      tailoredRoles: (p.tailoredRoles || []).map((r, i) =>
        i === roleIdx
          ? { ...r, bullets: (r.bullets || []).filter((_, bi) => bi !== bulletIdx) }
          : r
      ),
    }));
  };

  const updateHighlight = (idx, value) => {
    onUpdatePacket((p) => ({
      ...p,
      keyHighlights: (p.keyHighlights || []).map((h, i) =>
        i === idx ? { ...h, text: value } : h
      ),
    }));
  };

  const reorderHighlight = (fromIdx, toIdx) => {
    if (fromIdx === toIdx) return;
    onUpdatePacket((p) => ({
      ...p,
      keyHighlights: moveArrayItem(p.keyHighlights || [], fromIdx, toIdx),
    }));
  };

  const removeHighlight = (idx) => {
    onUpdatePacket((p) => ({
      ...p,
      keyHighlights: (p.keyHighlights || []).filter((_, i) => i !== idx),
    }));
  };

  const addHighlight = () => {
    onUpdatePacket((p) => ({
      ...p,
      keyHighlights: [
        ...(p.keyHighlights || []),
        { factId: `HL-${Date.now().toString().slice(-4)}`, text: 'Delivered key business outcome aligned with role goals.', relevance: 3 },
      ],
    }));
  };

  return (
    <aside
      id="final-resume-text-editor"
      aria-label="Live Final Text Editor"
      className="card stack final-editor-panel"
      style={{
        gap: 12,
        background: 'linear-gradient(160deg, #FFFFFF 0%, #FAF6F2 100%)',
        borderColor: 'var(--accent)',
        boxShadow: '0 8px 28px rgba(143, 61, 86, 0.12)',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, flexWrap: 'wrap' }}>
        <div>
          <span className="badge badge-rose">
            <Pencil size={11} /> Live Final Text Editor
          </span>
          <h3 style={{ fontSize: '1.02rem', marginTop: 5 }}>
            Edit Resume Text Before Export
          </h3>
          <p style={{ fontSize: '0.75rem', color: 'var(--ink-2)', marginTop: 2, lineHeight: 1.45 }}>
            Every keystroke updates the live preview, PDF, and Word (.docx) instantly. Your Step 1 Master Profile stays untouched.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {canReset && (
            <button type="button" className="btn btn-outline btn-sm" onClick={onResetDirectEdits}>
              <RotateCcw size={12} /> Reset Edits
            </button>
          )}
          <button type="button" className="btn btn-soft btn-sm" onClick={onClose}>
            <Check size={12} /> Done
          </button>
        </div>
      </div>

      {(onExportPdf || onExportDocx) && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', paddingBottom: 8, borderBottom: '1px solid var(--border)' }}>
          {onExportPdf && (
            <button type="button" className="btn btn-primary btn-sm" onClick={onExportPdf}>
              <Download size={12} /> Download PDF Now
            </button>
          )}
          {onExportDocx && (
            <button type="button" className="btn btn-outline btn-sm" onClick={onExportDocx}>
              <FileText size={12} /> Word (.docx)
            </button>
          )}
        </div>
      )}

      {/* Section Switcher Tabs */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {[
          ['header', 'Header & Summary'],
          ['experience', `Experience (${(packet.tailoredRoles || []).length})`],
          ['skills', 'Skills, Certs & Edu'],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`btn btn-sm ${sectionTab === id ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setSectionTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TAB A: HEADER, HEADLINE, CONTACT, SUMMARY & HIGHLIGHTS */}
      {sectionTab === 'header' && (
        <div className="stack" style={{ gap: 10 }}>
          <div>
            <label className="label" htmlFor="final-edit-name">Full Name</label>
            <input
              id="final-edit-name"
              className="input"
              value={d.fullName}
              onChange={(e) => setOverride('fullName', e.target.value)}
            />
          </div>

          <div>
            <label className="label" htmlFor="final-edit-headline">Headline / Title Bar (leave blank to hide)</label>
            <input
              id="final-edit-headline"
              className="input"
              value={d.headline}
              placeholder="e.g. Senior Product Operations Manager"
              onChange={(e) => setOverride('headline', e.target.value)}
            />
          </div>

          <div>
            <label className="label" htmlFor="final-edit-contact">Contact Line</label>
            <input
              id="final-edit-contact"
              className="input"
              value={d.contactLine}
              onChange={(e) => setOverride('contactLine', e.target.value)}
            />
          </div>

          <div>
            <label className="label" htmlFor="final-edit-summary">
              {d.templateSpec?.summaryTitle || 'Professional Summary'}
            </label>
            <textarea
              id="final-edit-summary"
              className="textarea"
              rows={5}
              value={packet.tailoredSummary ?? resume.summary ?? ''}
              onChange={(e) => onUpdatePacket((p) => ({ ...p, tailoredSummary: e.target.value }))}
            />
          </div>

          {d.templateSpec?.showHighlights && (
            <div className="stack" style={{ gap: 7, paddingTop: 6, borderTop: '1px solid var(--border)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label className="label" style={{ margin: 0 }}>Selected Impact Highlights</label>
                <button type="button" className="btn btn-outline btn-sm" onClick={addHighlight}>
                  <Plus size={11} /> Add
                </button>
              </div>
              {(packet.keyHighlights || []).map((h, i) => {
                const isDrop = dropTarget?.scope === 'ed-hl' && dropTarget?.idx === i;
                return (
                  <div
                    key={h.factId || i}
                    className={isDrop ? 'reorder-drop-target' : ''}
                    style={{ display: 'flex', gap: 6, alignItems: 'flex-start', borderRadius: 8, padding: 2 }}
                    draggable
                    onDragStart={(e) => {
                      setDragState({ scope: 'ed-hl', fromIdx: i });
                      e.dataTransfer.effectAllowed = 'move';
                    }}
                    onDragOver={(e) => {
                      if (dragState?.scope !== 'ed-hl') return;
                      e.preventDefault();
                      setDropTarget({ scope: 'ed-hl', idx: i });
                    }}
                    onDrop={(e) => {
                      if (dragState?.scope !== 'ed-hl') return;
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
                    <div className="bullet-reorder-stack" title="Drag or use arrows to reorder">
                      <span style={{ color: 'var(--ink-muted)', cursor: 'grab', lineHeight: 0 }} aria-hidden="true">
                        <GripVertical size={13} />
                      </span>
                      <button
                        type="button"
                        className="bullet-reorder-btn"
                        aria-label={`Move highlight ${i + 1} up`}
                        disabled={i === 0}
                        onClick={() => reorderHighlight(i, i - 1)}
                      >
                        <ArrowUp size={11} />
                      </button>
                      <button
                        type="button"
                        className="bullet-reorder-btn"
                        aria-label={`Move highlight ${i + 1} down`}
                        disabled={i === (packet.keyHighlights || []).length - 1}
                        onClick={() => reorderHighlight(i, i + 1)}
                      >
                        <ArrowDown size={11} />
                      </button>
                    </div>
                    <textarea
                      className="textarea"
                      rows={2}
                      style={{ flex: 1, fontSize: '0.8rem' }}
                      value={h.text}
                      onChange={(e) => updateHighlight(i, e.target.value)}
                    />
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      aria-label={`Delete highlight ${i + 1}`}
                      onClick={() => removeHighlight(i)}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB B: WORK EXPERIENCE ROLES & BULLETS */}
      {sectionTab === 'experience' && (
        <div className="stack" style={{ gap: 12 }}>
          {(packet.tailoredRoles || []).map((role, ri) => (
            <div
              key={role.roleId || ri}
              className="stack"
              style={{
                gap: 8,
                padding: 12,
                borderRadius: 12,
                background: '#FFFFFF',
                border: '1px solid var(--border)',
              }}
            >
              <div style={{ fontSize: '0.73rem', fontWeight: 700, color: 'var(--accent)', textTransform: 'uppercase' }}>
                Role #{ri + 1}
              </div>
              <div className="grid-2" style={{ gap: 8 }}>
                <div>
                  <label className="label">Job Title</label>
                  <input
                    className="input"
                    style={{ fontSize: '0.82rem', padding: '6px 9px' }}
                    value={role.role || ''}
                    onChange={(e) => updateRoleField(ri, 'role', e.target.value)}
                  />
                </div>
                <div>
                  <label className="label">Dates</label>
                  <input
                    className="input"
                    style={{ fontSize: '0.82rem', padding: '6px 9px' }}
                    value={role.dates || ''}
                    onChange={(e) => updateRoleField(ri, 'dates', e.target.value)}
                  />
                </div>
                <div>
                  <label className="label">Company</label>
                  <input
                    className="input"
                    style={{ fontSize: '0.82rem', padding: '6px 9px' }}
                    value={role.company || ''}
                    onChange={(e) => updateRoleField(ri, 'company', e.target.value)}
                  />
                </div>
                <div>
                  <label className="label">Location</label>
                  <input
                    className="input"
                    style={{ fontSize: '0.82rem', padding: '6px 9px' }}
                    value={role.location || ''}
                    onChange={(e) => updateRoleField(ri, 'location', e.target.value)}
                  />
                </div>
              </div>

              <div className="stack" style={{ gap: 6, marginTop: 2 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="label" style={{ margin: 0 }}>Bullets ({(role.bullets || []).length} · drag or ↑↓ to reorder)</span>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => addBulletToRole(ri)}>
                    <Plus size={11} /> Add Bullet
                  </button>
                </div>
                {(role.bullets || []).map((b, bi) => {
                  const scope = `ed-role-${ri}`;
                  const isDrop = dropTarget?.scope === scope && dropTarget?.idx === bi;
                  return (
                    <div
                      key={b.factId || bi}
                      className={isDrop ? 'reorder-drop-target' : ''}
                      style={{ display: 'flex', gap: 6, alignItems: 'flex-start', borderRadius: 8, padding: 2 }}
                      draggable
                      onDragStart={(e) => {
                        setDragState({ scope, fromIdx: bi });
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      onDragOver={(e) => {
                        if (dragState?.scope !== scope) return;
                        e.preventDefault();
                        setDropTarget({ scope, idx: bi });
                      }}
                      onDrop={(e) => {
                        if (dragState?.scope !== scope) return;
                        e.preventDefault();
                        reorderBulletInRole(ri, dragState.fromIdx, bi);
                        setDragState(null);
                        setDropTarget(null);
                      }}
                      onDragEnd={() => {
                        setDragState(null);
                        setDropTarget(null);
                      }}
                    >
                      <div className="bullet-reorder-stack" title="Drag or use arrows to reorder bullet">
                        <span style={{ color: 'var(--ink-muted)', cursor: 'grab', lineHeight: 0 }} aria-hidden="true">
                          <GripVertical size={13} />
                        </span>
                        <button
                          type="button"
                          className="bullet-reorder-btn"
                          aria-label={`Move role ${ri + 1} bullet ${bi + 1} up`}
                          disabled={bi === 0}
                          onClick={() => reorderBulletInRole(ri, bi, bi - 1)}
                        >
                          <ArrowUp size={11} />
                        </button>
                        <button
                          type="button"
                          className="bullet-reorder-btn"
                          aria-label={`Move role ${ri + 1} bullet ${bi + 1} down`}
                          disabled={bi === (role.bullets || []).length - 1}
                          onClick={() => reorderBulletInRole(ri, bi, bi + 1)}
                        >
                          <ArrowDown size={11} />
                        </button>
                      </div>
                      <textarea
                        className="textarea"
                        rows={2}
                        style={{ flex: 1, fontSize: '0.8rem' }}
                        aria-label={`Role ${ri + 1} bullet ${bi + 1}`}
                        value={b.useTailored ? b.tailored : b.original}
                        onChange={(e) => updateBulletText(ri, bi, e.target.value)}
                      />
                      {(role.bullets || []).length > 1 && (
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          aria-label={`Delete role ${ri + 1} bullet ${bi + 1}`}
                          onClick={() => removeBulletFromRole(ri, bi)}
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB C: SKILLS, CERTIFICATIONS & EDUCATION */}
      {sectionTab === 'skills' && (
        <div className="stack" style={{ gap: 10 }}>
          <div>
            <label className="label" htmlFor="final-edit-core">
              Core Competencies (separate with | or comma)
            </label>
            <textarea
              id="final-edit-core"
              className="textarea"
              rows={3}
              value={coreText}
              onChange={(e) => {
                setCoreText(e.target.value);
                setOverride('coreCompetencies', parseListField(e.target.value));
              }}
            />
          </div>

          <div>
            <label className="label" htmlFor="final-edit-tech">
              Technical Proficiencies (separate with | or comma)
            </label>
            <textarea
              id="final-edit-tech"
              className="textarea"
              rows={3}
              value={techText}
              onChange={(e) => {
                setTechText(e.target.value);
                setOverride('technicalProficiencies', parseListField(e.target.value));
              }}
            />
          </div>

          <div>
            <label className="label" htmlFor="final-edit-certs">
              Certifications &amp; Credentials (separate with | or comma)
            </label>
            <input
              id="final-edit-certs"
              className="input"
              value={certText}
              placeholder="Leave blank to hide section"
              onChange={(e) => {
                setCertText(e.target.value);
                setOverride('certifications', parseListField(e.target.value));
              }}
            />
          </div>

          <div>
            <label className="label" htmlFor="final-edit-edu">
              Education (leave blank to hide)
            </label>
            <input
              id="final-edit-edu"
              className="input"
              value={d.education}
              onChange={(e) => setOverride('education', e.target.value)}
            />
          </div>
        </div>
      )}

      {/* Clean Done Editing Footer (PDF/Word export lives in the Step 5 toolbar above) */}
      <div
        style={{
          display: 'flex',
          gap: 8,
          justifyContent: 'flex-end',
          flexWrap: 'wrap',
          paddingTop: 10,
          borderTop: '1px solid var(--border)',
        }}
      >
        <button type="button" className="btn btn-primary btn-sm" onClick={onClose}>
          <Check size={13} /> Done Editing
        </button>
      </div>
    </aside>
  );
}
