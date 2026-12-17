import React, { useState } from 'react';
import { Check, LayoutTemplate } from 'lucide-react';
import { RESUME_LAYOUTS, TEMPLATE_CATEGORIES } from '../resumeTemplates.js';

// 20 Industry-Approved ATS-Safe Resume Template Gallery
// Displays category filters, miniature architectural layout previews, badges, and instant 1-click switching.
export default function TemplatePickerGallery({ activeTemplateId = 'executive', onSelectTemplate }) {
  const [category, setCategory] = useState('All');

  const filtered =
    category === 'All'
      ? RESUME_LAYOUTS
      : RESUME_LAYOUTS.filter((t) => t.category === category);

  return (
    <div className="stack" style={{ gap: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
          <LayoutTemplate size={15} style={{ color: 'var(--accent)' }} />
          <strong style={{ fontSize: '0.9rem', color: 'var(--ink)' }}>
            Choose From {RESUME_LAYOUTS.length} Industry-Approved ATS Templates
          </strong>
        </div>
        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
          {TEMPLATE_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`btn btn-sm ${category === cat ? 'btn-primary' : 'btn-outline'}`}
              style={{ padding: '4px 11px', minHeight: 30, fontSize: '0.73rem' }}
              onClick={() => setCategory(cat)}
            >
              {cat}{cat === 'All' ? ` (${RESUME_LAYOUTS.length})` : ''}
            </button>
          ))}
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))',
          gap: 10,
          maxHeight: 340,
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
              {/* Miniature Architectural Resume Preview Thumbnail */}
              <div
                aria-hidden="true"
                style={{
                  width: '100%',
                  height: 54,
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
                  }}
                >
                  <div style={{ width: '48%', height: 5, borderRadius: 2, background: t.accentHex }} />
                  <div style={{ width: '68%', height: 2.5, borderRadius: 2, background: '#C4BCB4' }} />
                </div>
                <div
                  style={{
                    marginTop: 5,
                    borderTop: t.ruleStyle === 'double' ? `2px double ${t.accentHex}` : `1px solid ${t.accentHex}`,
                    paddingTop: 4,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 3,
                  }}
                >
                  <div
                    style={{
                      width: '30%',
                      height: 3,
                      background: t.accentHex,
                      borderLeft: t.ruleStyle === 'leftBar' ? `3px solid ${t.accentHex}` : 'none',
                      paddingLeft: t.ruleStyle === 'leftBar' ? 3 : 0,
                    }}
                  />
                  <div style={{ width: '92%', height: 2.5, background: '#DCD5CE', borderRadius: 1 }} />
                  <div style={{ width: '78%', height: 2.5, background: '#DCD5CE', borderRadius: 1 }} />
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
                <span className="badge badge-gold" style={{ fontSize: '0.64rem', padding: '1px 6px' }}>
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
    </div>
  );
}
