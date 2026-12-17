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

// Applies an instant deterministic tailoring-mode reframe (zero fabrication, zero AI trace)
export function applyTailoringModeToPacket(packet, job, resume, modeId = 'balanced') {
  if (!packet || !job) return packet;
  const matched = (job.matchedSkills || []).slice(0, 5);
  const topRole = resume?.experience?.[0]?.role || 'Professional';
  let nextSummary = packet.tailoredSummary || resume?.summary || '';

  if (modeId === 'metrics') {
    const metricFacts = (resume?.experience || [])
      .flatMap((r) => r.facts || [])
      .filter((f) => /\d+%|\$\d|\b\d{2,}\b|\b\d+\+/.test(f.text));
    if (metricFacts.length && !/\d/.test(nextSummary)) {
      const snippet = metricFacts[0].text.replace(/\.$/, '');
      nextSummary = scrubAiGiveaways(
        `${nextSummary.replace(/\.$/, '')}. Proven track record of measurable delivery, including: ${snippet.charAt(0).toLowerCase() + snippet.slice(1)}.`,
        false
      );
    }
  } else if (modeId === 'pivot') {
    const bridge = matched.length ? matched.slice(0, 4).join(', ') : 'cross-functional execution and operational governance';
    nextSummary = scrubAiGiveaways(
      `Adaptable ${topRole} transitioning verified strengths in ${bridge} directly into ${job.title} at ${job.company}. Known for structured execution, stakeholder clarity, and measurable quality ownership without hand-holding.`,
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
      const hasMetric = /\d+%|\$\d|\b\d{2,}\b|\b\d+\+/.test(txt);
      const kwHits = [...jdWords].filter((w) => txt.toLowerCase().includes(w)).length;
      const priority = (modeId === 'metrics' ? (hasMetric ? 20 : 0) : hasMetric ? 10 : 0) + kwHits * 5;
      const normObj = normalizeBulletEditorial(scrubAiGiveaways(b.tailored, true), role.dates, isCurr);
      const cleaned = typeof normObj === 'string' ? normObj : normObj?.text || b.tailored;
      return {
        ...b,
        tailored: cleaned,
        _priority: priority,
        _idx: idx,
        reason:
          modeId === 'metrics' && hasMetric
            ? `Prioritized for XYZ Impact mode (carries verified metric + ${kwHits} JD keyword match${kwHits === 1 ? '' : 'es'}).`
            : modeId === 'pivot' && kwHits > 0
              ? `Highlighted for Career Pivot framing (${kwHits} transferable keyword match${kwHits === 1 ? '' : 'es'} for ${job.title}).`
              : b.reason,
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
    .replace(/\bsuccessfully\s+/gi, '')
    .replace(/\beffectively\s+/gi, '')
    .replace(/\bwith a focus on\b/gi, 'focusing on')
    .replace(/\ba wide range of\b/gi, 'diverse')
    .replace(/\s+/g, ' ')
    .trim();

  if (s.length > 130) {
    const parts = s.split(/,\s+/);
    if (parts.length >= 3 && !/\d+%|\$\d|\b\d{2,}\b/.test(parts[parts.length - 1])) {
      s = parts.slice(0, -1).join(', ').replace(/[,;:\s]+$/, '') + '.';
    }
  }
  const normObj = normalizeBulletEditorial(scrubAiGiveaways(s, true), roleDates, isCurr);
  return typeof normObj === 'string' ? normObj : normObj?.text || s;
}

// Automatic Gia Quality Grade + Friendly, Supportive, Honest "Real Talk" Critique
export function buildGiaHonestResumeCritique(packet, resume, job = null) {
  if (!packet || !resume) return null;

  const editorial = packet.editorialAudit;
  const craftScore = Number(packet.finalCraftReport?.afterScore ?? editorial?.score ?? 88);
  const pageEst = estimateResumePageCount(resume, packet);
  const activeBullets = (packet.tailoredRoles || []).flatMap((r) =>
    (r.bullets || []).map((b) => ({
      id: b.factId,
      text: b.useTailored ? b.tailored : b.original,
      role: r.role,
    }))
  );

  const metricBullets = activeBullets.filter((b) => /\d+%|\$\d|\b\d{2,}\b|\b\d+\+/.test(b.text));
  const metricRatio = activeBullets.length ? Math.round((metricBullets.length / activeBullets.length) * 100) : 0;
  const atsPct = Number(packet.atsCoveragePct || 0);
  const bannedCount = (packet.toneAudit?.bannedFound || []).length;
  const tenseErrors = Number(editorial?.tenseErrors || 0);

  // Weighted composite Gia Executive Score (0–100)
  const impactBonus = metricRatio >= 45 ? 100 : metricRatio >= 25 ? 86 : 72;
  const atsBonus = atsPct >= 75 ? 100 : atsPct >= 55 ? 88 : 74;
  const lengthBonus = pageEst.estimatedPages <= 1.08 || (pageEst.estimatedPages >= 1.75 && pageEst.estimatedPages <= 2.08) ? 100 : 84;
  const compositeScore = Math.max(
    60,
    Math.min(
      100,
      Math.round(craftScore * 0.55 + impactBonus * 0.18 + atsBonus * 0.17 + lengthBonus * 0.10) -
        (bannedCount > 0 ? 10 : 0) -
        (tenseErrors > 0 ? 8 : 0)
    )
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

  // Genuine warm encouragement grounded in real proof
  if (bannedCount === 0 && tenseErrors === 0) {
    wins.push('Zero robotic AI buzzwords, zero em-dashes, and clean past/present verb tense — reads like a sharp human executive.');
  }
  if (metricRatio >= 35) {
    wins.push(`${metricBullets.length} of ${activeBullets.length} bullets (${metricRatio}%) carry concrete numbers or scale that catch a recruiter's eye in seconds.`);
  }
  if (atsPct >= 70) {
    wins.push(`Strong ${atsPct}% ATS keyword coverage aligned cleanly to ${job?.title || 'your target role'}.`);
  }
  if (!wins.length) {
    wins.push('Your resume is 100% truth-locked to your real background with clean ATS formatting.');
  }

  // Honest, caring, direct "Real Talk" — Gia never fears telling the user what they actually need!
  if (metricRatio < 35 && activeBullets.length > 0) {
    realTalk.push(
      `I am rooting for you 100%, so I am going to be honest: only ${metricBullets.length} of your ${activeBullets.length} bullets show concrete numbers (${metricRatio}%). Hiring managers scan for scale. Even adding truthful approximations like "supported 15+ stakeholders" or "managed 8 recurring deliverables/month" in Tab 1 will lift your callback odds right away.`
    );
  }
  if (pageEst.estimatedPages > 1.08 && pageEst.estimatedPages < 1.65) {
    realTalk.push(
      `Your resume is currently sitting at an awkward ~${pageEst.displayPages}. Spillover onto a half-empty second page makes a resume look less intentional. Ask me in Tab 1 to "Cut my resume down to 1 page" or switch to our "One-Page Power Dense" template in Tab 5.`
    );
  }
  if (job?.missingSkills?.length > 0 && atsPct < 75) {
    realTalk.push(
      `Truthful gap check for ${job.company}: their posting asks for ${job.missingSkills.slice(0, 3).join(', ')}. Never fake a skill you do not have—instead, if you have real adjacent experience with any of these, add it to your Master Profile in Tab 1 so I can weave it in honestly.`
    );
  }
  if (tenseErrors > 0) {
    realTalk.push(
      `I spotted ${tenseErrors} verb-tense slip(s) across past/current roles. Hit "Let Gia Auto-Polish & Re-Grade" below and I will clean every single one in 1 second.`
    );
  }
  if (!realTalk.length) {
    realTalk.push(
      `Honestly? This resume is genuinely interview-ready (${grade}, ${compositeScore}/100). Don't over-tweak it tonight—pick your favorite template in Tab 5, download the clean PDF, send the 4-sentence Warm Door note, and go rest.`
    );
  }

  const openingLine =
    compositeScore >= 90
      ? `You are in great shape here! I ran your full resume through my executive quality grader and scored it ${grade} (${compositeScore}/100).`
      : compositeScore >= 82
        ? `Solid foundation (${grade}, ${compositeScore}/100) — and because I want you landing interviews faster, here is both what is already shining and the exact 1–2 tweaks that will make recruiters pause.`
        : `You have real experience here, and I am going to give you loving, straight-up resume-writer honesty (${grade}, ${compositeScore}/100): a couple quick upgrades below will dramatically improve how recruiters read this.`;

  return {
    score: compositeScore,
    grade,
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
