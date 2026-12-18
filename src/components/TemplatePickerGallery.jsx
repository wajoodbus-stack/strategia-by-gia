import React, { useMemo, useState } from 'react';
import { Check, LayoutTemplate, Search } from 'lucide-react';
import { RESUME_LAYOUTS, TEMPLATE_CATEGORIES } from '../resumeTemplates.js';

// 40 Industry-Approved ATS-Safe Resume Styles Gallery
// Displays category filters, instant search, architectural miniature previews reflecting each style's
// true layout primitives (topBand, headerTint, shadedBand, leftBar, double, framed, minimalNoRule), and 1-click switching.
export default function TemplatePickerGallery({ activeTemplateId = 'executive', onSelectTemplate }) {
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return RESUME_LAYOUTS.filter((t) => {
      if (category !== 'All' && t.category !== category) return false;
      if (!q) return true;
      return `${t.name} ${t.category} ${t.badge} ${t.desc} ${t.fontFamily} ${t.ruleStyle}`.toLowerCase().includes(q);
    });
  }, [category, query]);

  return (
    <div className="stack" style={{ gap: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
          <LayoutTemplate size={15} style={{ color: 'var(--accent)' }} />
          <strong style={{ fontSize: '0.92rem', color: 'var(--ink)' }}>
            Choose From {RESUME_LAYOUTS.length} Final-Grade ATS Resume Styles
          </strong>
          <span className="badge badge-green" style={{ fontSize: '0.67rem' }}>PDF + Word (.docx) Synced</span>
        </div>

        <div style={{ position: 'relative', minWidth: 220, flex: '0 1 260px' }}>
          <Search
            size={13}
            style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--ink-muted)' }}
          />
          <input
            aria-label="Filter 40 resume styles"
            className="input"
            style={{ padding: '6px 10px 6px 29px', fontSize: '0.78rem' }}
            placeholder="Search 40 styles (e.g. Navy, Swiss, Tech)..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
        {TEMPLATE_CATEGORIES.map((cat) => {
          const count = cat === 'All' ? RESUME_LAYOUTS.length : RESUME_LAYOUTS.filter((t) => t.category === cat).length;
          return (
            <button
              key={cat}
              type="button"
              className={`btn btn-sm ${category === cat ? 'btn-primary' : 'btn-outline'}`}
              style={{ padding: '4px 11px', minHeight: 30, fontSize: '0.73rem' }}
              onClick={() => setCategory(cat)}
            >
              {cat} ({count})
            </button>
          );
        })}
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(212px, 1fr))',
          gap: 10,
          maxHeight: 380,
          overflowY: 'auto',
          padding: '2px 4px 4px 2px',
        }}
      >
        {filtered.map((t) => {
          const isSelected = activeTemplateId === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onSelectTemplate?.(t.id)}
              style={{
                textAlign: 'left',
                padding: '11px 12px',
                borderRadius: 13,
                border: `1.5px solid ${isSelected ? 'var(--accent)' : 'var(--border)'}`,
                background: isSelected ? 'var(--surface-tint)' : '#FFFFFF',
                boxShadow: isSelected ? '0 4px 14px rgba(143, 61, 86, 0.14)' : 'none',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
                transition: 'all 150ms ease',
              }}
            >
              {/* Architectural Miniature Preview Reflecting True Layout Style */}
              <div
                aria-hidden="true"
                style={{
                  width: '100%',
                  height: 60,
                  borderRadius: 7,
                  background: '#FFFFFF',
                  border: '1px solid #E5DFD8',
                  padding: '6px 8px',
                  position: 'relative',
                  overflow: 'hidden',
                }}
              >
                {t.ruleStyle === 'topBand' && (
                  <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 4, background: t.accentHex }} />
                )}
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: t.headerAlign === 'center' ? 'center' : 'flex-start',
                    gap: 3,
                    marginTop: t.ruleStyle === 'topBand' ? 3 : 0,
                    padding: t.ruleStyle === 'headerTint' ? '3px 5px' : t.headerStyle === 'framed' ? '2px 0' : 0,
                    borderRadius: t.ruleStyle === 'headerTint' ? 3 : 0,
                    background: t.ruleStyle === 'headerTint' ? t.tintHex : 'transparent',
                    borderTop: t.headerStyle === 'framed' ? `1px solid ${t.accentHex}` : 'none',
                    borderBottom:
                      t.ruleStyle === 'double'
                        ? `2px double ${t.accentHex}`
                        : t.ruleStyle === 'minimalNoRule'
                          ? 'none'
                          : t.ruleStyle === 'subtle'
                            ? '1px solid #CBD5E1'
                            : `1px solid ${t.accentHex}`,
                    paddingBottom: 4,
                  }}
                >
                  <div style={{ width: t.headerStyle === 'uppercaseTrack' ? '58%' : '46%', height: 5, borderRadius: 1.5, background: t.accentHex }} />
                  <div style={{ width: '70%', height: 2.5, borderRadius: 2, background: '#C4BCB4' }} />
                </div>

                <div style={{ marginTop: 5, display: 'flex', flexDirection: 'column', gap: 3 }}>
                  <div
                    style={{
                      width: t.ruleStyle === 'shadedBand' ? '100%' : '34%',
                      height: t.ruleStyle === 'shadedBand' ? 6 : 3.2,
                      background: t.ruleStyle === 'shadedBand' ? t.tintHex : t.accentHex,
                      borderLeft: t.ruleStyle === 'leftBar' || t.ruleStyle === 'shadedBand' ? `2.5px solid ${t.accentHex}` : 'none',
                      borderRadius: 1,
                    }}
                  />
                  <div style={{ width: '92%', height: 2.5, background: '#DCD5CE', borderRadius: 1 }} />
                  <div style={{ width: '76%', height: 2.5, background: '#DCD5CE', borderRadius: 1 }} />
                </div>

                {isSelected && (
                  <span
                    style={{
                      position: 'absolute',
                      top: 4,
                      right: 4,
                      width: 18,
                      height: 18,
                      borderRadius: '50%',
                      background: 'var(--accent)',
                      color: '#FFF',
                      display: 'grid',
                      placeItems: 'center',
                    }}
                  >
                    <Check size={11} />
                  </span>
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                <strong style={{ fontSize: '0.82rem', color: isSelected ? 'var(--accent)' : 'var(--ink)' }}>
                  {t.name}
                </strong>
                <span className="badge badge-gold" style={{ fontSize: '0.63rem', padding: '1px 6px', whiteSpace: 'nowrap' }}>
                  {t.badge}
                </span>
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--ink-2)', lineHeight: 1.4 }}>
                {t.desc}
              </div>
            </button>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div style={{ textAlign: 'center', padding: 14, fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
          No styles matched "{query}". Try clearing the search box above.
        </div>
      )}
    </div>
  );
}
