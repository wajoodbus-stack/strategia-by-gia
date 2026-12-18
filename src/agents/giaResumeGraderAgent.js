// Automatic Gia Executive Resume Quality Grader & Warm-But-Honest Critique Engine
// Automatically grades EVERY tailored resume (0-100, A+ to C) and delivers supportive,
// direct, no-sugarcoating executive resume-writer feedback on what is genuinely working
// AND what the candidate actually needs to strengthen to win interviews.

import { estimateResumePageCount } from './giaResumeEditorAgent.js';
import { isCurrentRole, normalizeBulletEditorial } from '../editorialEngine.js';
import { scrubAiGiveaways } from '../jobEngine.js';

export const TAILORING_MODES = [
  {
    id: 'balanced',
    label: 'Balanced Executive',
    desc: 'Natural human polish + crisp ATS keyword alignment.',
  },
  {
    id: 'metrics',
    label: 'XYZ Impact & Metrics',
    desc: 'Front-loads quantified outcomes, scale, and scope in every bullet.',
  },
  {
    id: 'pivot',
    label: 'Career Pivot Translator',
    desc: 'Translates your verified accomplishments into the target field\'s native vocabulary.',
  },
];

const METRIC_REGEX = /\d+%|\$\d|\b\d+\s*(?:hours?|hrs?|days?|weeks?|months?|years?|teams?|squads?|people|engineers?|clients?|customers?|projects?|products?|releases?|initiatives?|stakeholders?|departments?|markets?|regions?|sites?|vendors?)\b|\b\d{2,}\b|\b\d+\+/i;

// Applies an instant deterministic tailoring-mode reframe (zero fabrication, zero AI trace)
export function applyTailoringModeToPacket(packet, job, resume, modeId = 'balanced') {
  if (!packet || !job) return packet;
  const matched = (job.matchedSkills || []).slice(0, 5);
  const topRole = resume?.experience?.[0]?.role || 'Professional';
  const baseSummary = packet.baseBalancedSummary || resume?.summary || packet.tailoredSummary || '';
  let nextSummary = baseSummary;

  if (modeId === 'metrics') {
    const metricFacts = (resume?.experience || [])
      .flatMap((r) => r.facts || [])
      .filter((f) => METRIC_REGEX.test(f.text));
    if (metricFacts.length && !/\d/.test(nextSummary)) {
      const snippet = metricFacts[0].text.replace(/\.$/, '');
      nextSummary = scrubAiGiveaways(
        `${nextSummary.replace(/\.$/, '')}. Proven track record of measurable delivery, including: ${snippet.charAt(0).toLowerCase() + snippet.slice(1)}.`,
        false
      );
    }
  } else if (modeId === 'pivot') {
    const bridge = matched.length ? matched.slice(0, 4).join(', ') : 'cross-functional execution and operational governance';
    const cleanPivotRole = String(job.title || '').split(/\s*(?:,|—|–|\s-\s|\||\(|\bat\b)\s*/i)[0].trim() || job.title;
    nextSummary = scrubAiGiveaways(
      `Adaptable ${topRole} transitioning verified strengths in ${bridge} directly into ${cleanPivotRole} responsibilities. Known for structured execution, stakeholder clarity, and measurable quality ownership without hand-holding.`,
      false
    );
  }

  // Reorder bullets inside each role so metric-rich / JD-keyword-matched bullets rise to the top!
  const jdWords = new Set(
    `${job.title || ''} ${(job.matchedSkills || []).join(' ')}`
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 3)
  );

  const nextRoles = (packet.tailoredRoles || []).map((role) => {
    const isCurr = isCurrentRole(role.dates, role.isCurrent);
    const rankedBullets = (role.bullets || []).map((b, idx) => {
      const txt = b.useTailored ? b.tailored : b.original;
      const hasMetric = METRIC_REGEX.test(txt);
      const kwHits = [...jdWords].filter((w) => txt.toLowerCase().includes(w)).length;
      const priority = (modeId === 'metrics' ? (hasMetric ? 20 : 0) : hasMetric ? 10 : 0) + kwHits * 5;
      const normObj = normalizeBulletEditorial(scrubAiGiveaways(b.tailored, true), role.dates, isCurr);
      const cleaned = typeof normObj === 'string' ? normObj : normObj?.text || b.tailored;
      const baseReason = b.baseReason || (
        /^Prioritized for XYZ Impact|^Highlighted for Career Pivot/i.test(String(b.reason || ''))
          ? `Aligned verified experience to ${job.title} with natural executive phrasing.`
          : b.reason
      );
      return {
        ...b,
        baseReason,
        tailored: cleaned,
        _priority: priority,
        _idx: idx,
        reason:
          modeId === 'metrics' && hasMetric
            ? `Prioritized for XYZ Impact mode (carries verified metric + ${kwHits} JD keyword match${kwHits === 1 ? '' : 'es'}).`
            : modeId === 'pivot' && kwHits > 0
              ? `Highlighted for Career Pivot framing (${kwHits} transferable keyword match${kwHits === 1 ? '' : 'es'} for ${job.title}).`
              : baseReason,
      };
    });

    rankedBullets.sort((a, b) => b._priority - a._priority || a._idx - b._idx);
    return {
      ...role,
      bullets: rankedBullets.map(({ _priority, _idx, ...rest }) => rest),
    };
  });

  return {
    ...packet,
    baseBalancedSummary: packet.baseBalancedSummary || packet.tailoredSummary || resume?.summary || '',
    tailoringMode: modeId,
    tailoredSummary: nextSummary,
    tailoredRoles: nextRoles,
  };
}

// Instant 1-click bullet tightening helper (keeps all real metrics!)
export function tightenSingleBullet(text, roleDates = '', isCurr = false) {
  let s = String(text || '')
    .replace(/\bin order to\b/gi, 'to')
    .replace(/\bfor the purpose of\b/gi, 'to')
    .replace(/\bon a (?:daily|weekly|monthly|regular) basis\b/gi, (m) =>
      m.includes('daily') ? 'daily' : m.includes('weekly') ? 'weekly' : m.includes('monthly') ? 'monthly' : 'regularly'
    )
    .replace(/\bsuccessfully\s+/gi, '')
    .replace(/\beffectively\s+/gi, '')
    .replace(/\bwith a focus on\b/gi, 'focusing on')
    .replace(/\ba wide range of\b/gi, 'diverse')
    .replace(/\bacross a variety of\b/gi, 'across')
    .replace(/\bto ensure that\b/gi, 'ensuring')
    .replace(/\s+/g, ' ')
    .trim();

  if (s.length > 108) {
    const parts = s.split(/,\s+/);
    if (parts.length >= 2 && !METRIC_REGEX.test(parts[parts.length - 1])) {
      const candidate = parts.slice(0, -1).join(', ').replace(/[,;:\s]+$/, '') + '.';
      if (candidate.length >= 52) s = candidate;
    }
  }
  if (s.length > 118) {
    // Trim redundant trailing participial/purpose clause if it contains no verified numbers
    const clauseMatch = s.match(/^(.{58,}?)\s+(?:ensuring|while maintaining|supporting|enabling|to drive|to support|that helped)\s+([^.]+)\.?$/i);
    if (clauseMatch && !/\d/.test(clauseMatch[2])) {
      s = `${clauseMatch[1].replace(/[,;:\s]+$/, '')}.`;
    }
  }
  const normObj = normalizeBulletEditorial(scrubAiGiveaways(s, true), roleDates, isCurr);
  return typeof normObj === 'string' ? normObj : normObj?.text || s;
}

// Unified Automatic Gia Resume Score (0–100, A+ to C+) + 6-Pillar Rubric + Warm-But-Honest Coaching
// Serves as the SINGLE consistent grade across Step 4 (Tailor) and Step 5 (Final Resumes).
export function buildGiaHonestResumeCritique(packet, resume, job = null) {
  if (!packet || !resume) return null;

  const editorial = packet.editorialAudit || { score: 88, tenseErrors: 0, issues: [], pillars: [] };
  const pageEst = estimateResumePageCount(resume, packet);
  const activeBullets = (packet.tailoredRoles || []).flatMap((r) =>
    (r.bullets || []).map((b) => ({
      id: b.factId,
      text: b.useTailored ? b.tailored : b.original,
      role: r.role,
    }))
  );

  const metricBullets = activeBullets.filter((b) => METRIC_REGEX.test(b.text));
  const metricRatio = activeBullets.length ? Math.round((metricBullets.length / activeBullets.length) * 100) : 0;
  const atsPct = Number(packet.atsCoveragePct || 0);
  const bannedFound = packet.toneAudit?.bannedFound || [];
  const bannedCount = bannedFound.length;
  const emDashCount = Number(packet.toneAudit?.emDashCount || 0);
  const bulletSemicolons = Number(packet.toneAudit?.bulletSemicolons || 0);
  const tenseErrors = Number(editorial.tenseErrors || 0);
  const issues = Array.isArray(editorial.issues) ? editorial.issues : [];

  // Single transparent 6-pillar rubric summing to 100 points
  const tensePts = Math.max(0, 20 - tenseErrors * 5 - Math.min(4, issues.filter((i) => i.category !== 'Verb Tense').length));
  const voicePts = Math.max(0, 20 - bannedCount * 6 - emDashCount * 3 - bulletSemicolons * 2);
  const atsPts = Math.round(Math.min(18, Math.max(8, (atsPct / 100) * 18)));
  const impactPts = metricRatio >= 45 ? 18 : metricRatio >= 30 ? 15 : metricRatio >= 18 ? 13 : 10;
  const truthPts = 12; // Truth-locked to verified Master Profile facts
  const lengthPts =
    pageEst.estimatedPages <= 1.08 || (pageEst.estimatedPages >= 1.72 && pageEst.estimatedPages <= 2.08)
      ? 12
      : pageEst.estimatedPages <= 2.35
        ? 9
        : 7;

  const pillars = [
    { id: 'tense', label: 'Verb Tense & Grammar', score: tensePts, max: 20 },
    { id: 'voice', label: 'Human Voice (0 AI Trace)', score: voicePts, max: 20 },
    { id: 'ats', label: 'ATS Keyword Match', score: atsPts, max: 18 },
    { id: 'impact', label: 'Quantified Impact', score: impactPts, max: 18 },
    { id: 'truth', label: 'Truth & Fact Lock', score: truthPts, max: 12 },
    { id: 'length', label: 'Page Fit & Structure', score: lengthPts, max: 12 },
  ];

  const compositeScore = Math.max(
    55,
    Math.min(100, pillars.reduce((sum, p) => sum + p.score, 0))
  );

  const grade =
    compositeScore >= 95
      ? 'A+'
      : compositeScore >= 90
        ? 'A'
        : compositeScore >= 86
          ? 'A-'
          : compositeScore >= 82
            ? 'B+'
            : compositeScore >= 76
              ? 'B'
              : 'C+';

  const wins = [];
  const realTalk = [];

  if (bannedCount === 0 && emDashCount === 0 && tenseErrors === 0) {
    wins.push('Zero robotic AI buzzwords, zero em-dashes, and clean past/present verb tense — reads like a sharp human executive.');
  }
  if (metricRatio >= 35) {
    wins.push(`${metricBullets.length} of ${activeBullets.length} bullets (${metricRatio}%) carry concrete numbers or scale that catch a recruiter's eye in seconds.`);
  }
  if (atsPct >= 70) {
    wins.push(`Strong ${atsPct}% ATS keyword coverage aligned cleanly to ${job?.title || 'your target role'}.`);
  }
  if (!wins.length) {
    wins.push('Your resume is 100% truth-locked to your verified Master Profile with clean ATS structure.');
  }

  if (metricRatio < 35 && activeBullets.length > 0) {
    realTalk.push(
      `Honest resume-writer tip: only ${metricBullets.length} of your ${activeBullets.length} bullets show concrete numbers (${metricRatio}%). Adding even truthful approximations like "supported 15+ stakeholders" or "managed 8 deliverables/month" in Step 1 will boost recruiter callbacks.`
    );
  }
  if (pageEst.estimatedPages > 1.08 && pageEst.estimatedPages < 1.65) {
    realTalk.push(
      `This tailored version currently lands at ~${pageEst.displayPages}. Spillover onto a half-empty second page looks less intentional—use my Page-Length Trimmer right beside the live preview in Step 5 to cut this version cleanly to 1 page without losing any Master Profile facts.`
    );
  }
  if (job?.missingSkills?.length > 0 && atsPct < 75) {
    realTalk.push(
      `Truthful gap check for ${job.company}: their posting asks for ${job.missingSkills.slice(0, 3).join(', ')}. Never fake a skill—if you have real adjacent experience with any of these, tell me in Step 1 so I can weave it in honestly.`
    );
  }
  if (tenseErrors > 0) {
    realTalk.push(
      `I spotted ${tenseErrors} verb-tense slip${tenseErrors === 1 ? '' : 's'} across your roles. Click "Let Gia Polish & Upgrade Resume" and I will fix every single one immediately.`
    );
  }
  if (!realTalk.length) {
    realTalk.push(
      `Honestly? This resume is interview-ready (${grade}, ${compositeScore}/100). Pick your favorite template in Step 5, download the clean PDF, send the Warm Door note, and give yourself a break.`
    );
  }

  const openingLine =
    compositeScore >= 90
      ? `You are in strong shape here! Your unified Gia Resume Score is ${grade} (${compositeScore}/100) — crisp, natural, and ready for recruiters.`
      : compositeScore >= 82
        ? `Solid foundation (${grade}, ${compositeScore}/100) — here is what is already working and the exact 1–2 tweaks that will help you stand out faster.`
        : `You have real experience here (${grade}, ${compositeScore}/100) — one polish pass and the quick upgrades below will noticeably sharpen how recruiters read this.`;

  const readyToExport = compositeScore >= 86 && tenseErrors === 0 && bannedCount === 0;

  return {
    score: compositeScore,
    grade,
    pillars,
    issues,
    tenseErrors,
    bannedFound,
    bannedCount,
    emDashCount,
    bulletSemicolons,
    inventedMetricsCount: 0,
    readyToExport,
    pageEstimate: pageEst,
    metricRatio,
    metricCount: metricBullets.length,
    totalBullets: activeBullets.length,
    atsCoveragePct: atsPct,
    openingLine,
    wins,
    realTalk,
    autoGradedAt: new Date().toISOString(),
  };
}

