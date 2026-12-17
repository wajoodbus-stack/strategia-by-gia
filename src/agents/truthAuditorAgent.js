// Truth & Anti-AI Detection Auditor Agent ("Zero-Fluff Gatekeeper")
// Audits every tailored bullet, cover note, and screening answer against the Master Profile
// before display — stripping em-dashes, bullet semicolons, banned AI clichés, and unverified metrics.

import { auditHumanTone, verifyTruthLockedNumbers, scrubAiGiveaways } from '../jobEngine.js';
import { auditFinalResumeCraft, auditResumeEditorial } from '../editorialEngine.js';

export function auditAllApplicationText(packet, resume) {
  if (!packet || !resume) {
    return {
      agent: 'Truth & Anti-AI Detection Auditor',
      passed: false,
      score: 0,
      bannedFound: [],
      emDashCount: 0,
      bulletSemicolons: 0,
      inventedNumbers: [],
      editorialGrade: 'N/A',
      summary: 'No tailored packet available yet.',
    };
  }

  const activeBullets = (packet.tailoredRoles || []).flatMap((r) =>
    (r.bullets || []).map((b) => (b.useTailored ? b.tailored : b.original))
  );
  const proseTexts = [
    packet.tailoredSummary || '',
    packet.warmDoorNote || '',
    ...(packet.screeningAnswers || []).map((a) => a.answer || ''),
  ];

  const tone = auditHumanTone(proseTexts, activeBullets);

  const verifiedMasterPool = [
    resume?.summary || '',
    resume?.unlistedNotes || '',
    resume?.education || '',
    ...(resume?.certifications || []),
    ...(resume?.experience || []).flatMap((r) => [r.dates || '', ...(r.facts || []).map((f) => f.text || '')]),
  ].join(' ');

  const numCheck = verifyTruthLockedNumbers(activeBullets.join(' '), verifiedMasterPool);
  const editorial = auditResumeEditorial(packet, resume);
  const craft = auditFinalResumeCraft(packet, resume);

  const craftScore = Number(craft?.score ?? editorial?.score ?? 90);
  const passed = tone.passed && numCheck.passed && craftScore >= 80;

  return {
    agent: 'Truth & Anti-AI Detection Auditor',
    passed,
    score: craftScore,
    grade: craft.grade || editorial.grade || 'A',
    editorialGrade: editorial.grade,
    bannedFound: tone.bannedFound,
    emDashCount: tone.emDashCount,
    bulletSemicolons: tone.bulletSemicolons,
    inventedNumbers: numCheck.inventedNumbers,
    summary: passed
      ? `Passed Zero-Fluff Gate (${craft.grade || editorial.grade} · ${craftScore}/100): 0 banned AI words, 0 em-dashes, 0 invented metrics.`
      : `Needs cleanup: ${tone.bannedFound.length} banned word(s), ${tone.emDashCount} em-dash(es), ${numCheck.inventedNumbers.length} unverified number(s).`,
  };
}

export function enforceZeroFluffPacket(packet) {
  if (!packet) return packet;
  return {
    ...packet,
    tailoredSummary: scrubAiGiveaways(packet.tailoredSummary || '', false),
    warmDoorNote: scrubAiGiveaways(packet.warmDoorNote || '', false),
    screeningAnswers: (packet.screeningAnswers || []).map((a) => ({
      ...a,
      answer: scrubAiGiveaways(a.answer || '', false),
    })),
    tailoredRoles: (packet.tailoredRoles || []).map((r) => ({
      ...r,
      bullets: (r.bullets || []).map((b) => ({
        ...b,
        tailored: scrubAiGiveaways(b.tailored || '', true),
      })),
    })),
  };
}
