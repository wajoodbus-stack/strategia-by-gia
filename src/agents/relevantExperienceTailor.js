// Step 4 — Truth-Locked Relevant Experience Weaver
// Lets candidates communicate real, relevant experience they have that is NOT yet emphasized
// on their resume (e.g., "I incorporated AI into my daily workflow at work" when applying to OpenAI),
// crafts tense-verified, zero-AI-cliché resume bullets + summary updates + verified skills,
// and weaves them cleanly into that job's tailored packet (with optional Master Profile save & 1-click Undo).

import {
  scrubAiGiveaways,
  verifyTruthLockedNumbers,
  callGeminiWithGrounding,
  hasSkillInText,
} from '../jobEngine.js';
import { isCurrentRole, normalizeBulletEditorial } from '../editorialEngine.js';
import { sanitizePromptInput } from './securityPrivacyAgent.js';

const FABRICATION_RX =
  /\b(make up|fabricate|lie and say|lie that i|fake that i|pretend i (?:worked|have|was|managed|led|built|graduated|earned|hold)|invent (?:that i|a metric|numbers|experience)|exaggerate my|say i worked at [a-z0-9 ]+ even though|claim i have a (?:phd|degree|license|certification) i don'?t)\b/i;

// Curated skill/tool matcher — ONLY tags a skill if the candidate explicitly mentioned it
const VERIFIED_SKILL_PATTERNS = [
  { label: 'AI Workflow Integration', rx: /\b(incorporat\w*\s+ai|ai\s+(?:workflow|tool|integration|adoption|into\s+my\s+job|at\s+work|in\s+my\s+role)|generative\s+ai|gen\s*ai|using\s+ai|used\s+ai|ai\s+assist)\b/i },
  { label: 'Prompt Engineering', rx: /\b(prompt\s*(?:engineering|design|library|templates?|writing)|system\s+prompts?|custom\s+gpts?)\b/i },
  { label: 'LLM & ChatGPT Tooling', rx: /\b(chatgpt|openai|claude|gemini|copilot|llm|large\s+language\s+model|perplexity)\b/i },
  { label: 'Workflow Automation', rx: /\b(automat\w+\s+(?:report|workflow|task|process|email|pipeline|tracking)|zapier|make\.com|n8n|power\s+automate|macros?|rpa)\b/i },
  { label: 'AI Enablement & Training', rx: /\b(train\w*\s+(?:team|coworker|staff|colleague|user).*ai|ai\s+(?:training|enablement|playbook|guidelines|onboarding)|workshop)\b/i },
  { label: 'AI Evaluation & QA', rx: /\b(eval(?:uation)?s?|red\s*team|hallucination|accuracy\s+check|human[- ]in[- ]the[- ]loop|rlhf|model\s+testing|benchmark)\b/i },
  { label: 'Python', rx: /\bpython\b/i },
  { label: 'SQL', rx: /\bsql\b/i },
  { label: 'Snowflake', rx: /\bsnowflake\b/i },
  { label: 'Tableau', rx: /\btableau\b/i },
  { label: 'Power BI', rx: /\bpower\s*bi\b/i },
  { label: 'Looker', rx: /\blooker\b/i },
  { label: 'Excel Modeling', rx: /\b(excel|vlookup|pivot\s+table|financial\s+model)\b/i },
  { label: 'Salesforce', rx: /\bsalesforce\b/i },
  { label: 'HubSpot', rx: /\bhubspot\b/i },
  { label: 'Jira', rx: /\bjira\b/i },
  { label: 'Figma', rx: /\bfigma\b/i },
  { label: 'Notion', rx: /\bnotion\b/i },
  { label: 'SharePoint', rx: /\bsharepoint\b/i },
  { label: 'HIPAA Compliance', rx: /\bhipaa\b/i },
  { label: 'SOC 2 / Compliance', rx: /\b(soc\s*2|fedramp|gdpr|iso\s*27001|compliance\s+audit|regulatory\s+audit)\b/i },
  { label: 'FDA / Clinical Ops', rx: /\b(fda|gcp|ctms|etmf|clinical\s+trial|irb)\b/i },
  { label: 'API Integration', rx: /\b(api\s+integration|rest\s+api|webhooks?|json\s+api)\b/i },
  { label: 'AWS / Cloud', rx: /\b(aws|azure|gcp|google\s+cloud|cloud\s+infrastructure)\b/i },
  { label: 'Executive Reporting', rx: /\b(executive\s+(?:briefing|report|dashboard|deck)|board\s+(?:deck|presentation)|c-suite|leadership\s+review)\b/i },
  { label: 'Vendor Management', rx: /\b(vendor\s+management|managed\s+\d+\+?\s+vendors?|procurement|rfp|contract\s+negotiation)\b/i },
  { label: 'Change Management', rx: /\b(change\s+management|rollout|adoption\s+program|enablement\s+program)\b/i },
  { label: 'Cross-Functional Leadership', rx: /\b(cross[- ]functional|aligned\s+(?:engineering|product|legal|sales|ops)|stakeholder\s+alignment)\b/i },
];

export function detectFabricationAttempt(rawText = '') {
  return FABRICATION_RX.test(String(rawText || ''));
}

export function detectBestTargetRole(userInput = '', packet = null) {
  const roles = packet?.tailoredRoles || [];
  if (!roles.length) return null;
  const low = String(userInput || '').toLowerCase();

  // 1. Check if the user explicitly referenced one of their past/current company names
  for (const r of roles) {
    const co = String(r.company || '').toLowerCase().trim();
    if (co.length >= 3) {
      const firstWord = co.split(/\s+/)[0];
      if (low.includes(co) || (firstWord.length >= 5 && new RegExp(`\\b(?:at|with|for|during)\\s+${firstWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(low))) {
        return r;
      }
    }
  }

  // 2. Check if user referenced their current role explicitly
  const current = roles.find((r) => isCurrentRole(r.dates, r.isCurrent));
  if (current) return current;

  // 3. Default to most recent role
  return roles[0];
}

export function extractVerifiedSkillsFromNote(userInput = '', job = null) {
  const txt = String(userInput || '');
  const low = txt.toLowerCase();
  const found = [];

  for (const item of VERIFIED_SKILL_PATTERNS) {
    if (item.rx.test(txt) && !found.includes(item.label)) {
      found.push(item.label);
    }
  }

  // Also check if the user explicitly mentioned any exact skill from the job's missing/jd skills!
  const jdSkills = [...(job?.missingSkills || []), ...(job?.jdSkills || [])];
  for (const sk of jdSkills) {
    if (sk && hasSkillInText(low, sk) && !found.some((f) => f.toLowerCase() === sk.toLowerCase())) {
      found.push(sk);
    }
  }

  return found.slice(0, 6);
}

function normalizeClauseToBullet(rawClause, targetRole, job) {
  const isCurr = isCurrentRole(targetRole?.dates, targetRole?.isCurrent);
  let text = String(rawClause || '')
    .replace(/\[filtered\]/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/^[-•*–—\d.)\s]+/, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  if (!text || text.length < 10) return null;

  // Strip conversational framing prefixes ("I want to highlight that I...", "For OpenAI I want to show...")
  text = text.replace(
    /^(?:for\s+this\s+(?:role|job|position)\s*,?\s*|when\s+applying\s+(?:to|for)\s+[^,.]+,?\s*|i\s+(?:want|would\s+like)\s+to\s+(?:highlight|communicate|emphasize|show|mention|add)\s+(?:that\s+)?)/i,
    ''
  );

  // Strip explicit target company prefix regardless of word count (e.g. "At Cascade FinTech Group, I ...")
  if (targetRole?.company) {
    const escapedCo = String(targetRole.company)
      .trim()
      .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (escapedCo.length >= 2) {
      text = text.replace(
        new RegExp(`^(?:at|with|for|during(?:\\s+my\\s+time\\s+at)?)\\s+${escapedCo}\\s*,?\\s*`, 'i'),
        ''
      );
    }
  }

  // Strip generic leading company/role phrase + first-person pronouns
  text = text
    .replace(/^(?:at\s+[A-Z][A-Za-z0-9&.'-]{1,28}(?:\s+[A-Z][A-Za-z0-9&.'-]{1,24}){0,3}\s*,?\s*)/, '')
    .replace(
      /^(?:i\s+(?:have\s+)?worked\s+to\s+|i\s+(?:have\s+)?helped\s+(?:to\s+)?|i\s+(?:have\s+)?been\s+working\s+(?:on|to)\s+|i\s+currently\s+|i\s+also\s+|i\s+have\s+|i\s+was\s+responsible\s+for\s+|i\s+am\s+responsible\s+for\s+|my\s+team\s+and\s+i\s+|we\s+also\s+|also\s*,?\s*|and\s+i\s+|i\s+)/i,
      ''
    )
    .trim();

  if (!text || text.length < 10) return null;

  // Convert weak casual openings into crisp human executive verbs (never banned clichés)
  text = text
    .replace(/^incorporat(?:e|ed|ing)\s+ai\s+into\s+(?:my\s+job|my\s+work|our\s+work|daily\s+work)\b/i, isCurr ? 'Integrate practical AI tools into daily team workflows' : 'Integrated practical AI tools into daily team workflows')
    .replace(/^us(?:e|ed|ing)\s+ai\s+(?:tools?\s+)?(?:at\s+work|in\s+my\s+job|to)\b/i, (m) =>
      m.toLowerCase().endsWith('to')
        ? isCurr ? 'Apply AI tools to' : 'Applied AI tools to'
        : isCurr ? 'Adopt AI tools across daily operations' : 'Adopted AI tools across daily operations'
    )
    .replace(/^helped\s+([a-z]+)/i, (_, v) => `${v}`)
    .replace(/^working\s+on\s+/i, isCurr ? 'Build and refine ' : 'Built and refined ')
    .replace(/^putting\s+together\s+/i, isCurr ? 'Develop ' : 'Developed ')
    .replace(/^setting\s+up\s+/i, isCurr ? 'Establish ' : 'Established ')
    .replace(/^running\s+/i, isCurr ? 'Run ' : 'Ran ')
    .replace(/^training\s+/i, isCurr ? 'Train ' : 'Trained ')
    .replace(/^building\s+/i, isCurr ? 'Build ' : 'Built ')
    .replace(/^automating\s+/i, isCurr ? 'Automate ' : 'Automated ')
    .replace(/^creating\s+/i, isCurr ? 'Create ' : 'Created ')
    .replace(/^managing\s+/i, isCurr ? 'Manage ' : 'Managed ')
    .replace(/^leading\s+/i, isCurr ? 'Lead ' : 'Led ')
    .replace(/\bmy\s+(?:job|role|work)\b/gi, 'daily workflows')
    .replace(/\bmy\s+team\b/gi, 'the team')
    .replace(/\bmy\s+coworkers\b/gi, 'colleagues')
    .replace(/\bhrs\b/gi, 'hours')
    .trim();

  // Ensure crisp capitalization and zero banned AI clichés / em-dashes / semicolons
  text = scrubAiGiveaways(text, true);
  if (!text || text.length < 10) return null;
  text = text.charAt(0).toUpperCase() + text.slice(1);
  if (!/[.!?]$/.test(text)) text += '.';

  // Run exact role tense normalization (Present for current role, Past for prior roles)
  const norm = normalizeBulletEditorial(text, targetRole?.dates || '2024', isCurr);
  const finalText = typeof norm === 'string' ? norm : norm?.text || text;

  const jdSkills = [...(job?.jdSkills || []), ...(job?.missingSkills || [])];
  const low = finalText.toLowerCase();
  const keywordHits = [...new Set(jdSkills.filter((k) => k && hasSkillInText(low, k)))];

  return {
    text: finalText,
    keywordHits,
  };
}

function buildDeterministicBullets(userInput, targetRole, job) {
  // Strip sanitized injection placeholders and HTML tags first so they never become stray bullets
  const stripped = String(userInput || '')
    .replace(/\[filtered\]/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\r\n?/g, '\n')
    .replace(/\s*[—–]\s*/g, '. ')
    .replace(/\s{2,}/g, ' ')
    .trim();

  // Split by newlines, bullet symbols, semicolons, or sentence boundaries
  const initialChunks = stripped
    .split(/(?:\n+|;\s*|\.\s+|\s+•\s+)/)
    .map((s) => s.replace(/^\.+|\.+$/g, '').trim())
    .filter((s) => s.length >= 12);

  // Split any long run-on clause (>100 chars) on comma + concrete action verb into separate crisp bullets
  let rawChunks = [];
  for (const ch of initialChunks) {
    if (ch.length > 100) {
      const subParts = ch
        .split(/,\s+(?=(?:and\s+)?(?:i\s+)?(?:built|build|created|create|automated|automate|ran|run|led|lead|trained|train|designed|design|developed|develop|managed|manage|reduced|reduce|saved|save|cut|launched|launch|standardized|standardize|evaluated|evaluate|streamlined|streamline|integrated|integrate|adopted|adopt|implemented|implement)\b)/i)
        .map((s) => s.replace(/^and\s+/i, '').trim())
        .filter((s) => s.length >= 14);
      if (subParts.length >= 2) {
        rawChunks.push(...subParts);
        continue;
      }
    }
    rawChunks.push(ch);
  }

  // If the user gave a short high-level statement ("I have worked to incorporate AI into my job"),
  // keep it cleanly as 1 concrete bullet without inventing ANY fake numbers or tools!
  if (!rawChunks.length && stripped.length >= 6) {
    rawChunks = [stripped];
  }

  // If user wrote a broad intro ("I worked to incorporate AI into my job") followed by 2+ specific concrete sub-bullets,
  // prioritize the concrete proof bullets first so every bullet is punchy and non-redundant!
  if (rawChunks.length >= 3 && /^i\s+(?:have\s+)?worked\s+to\s+incorporat/i.test(rawChunks[0])) {
    rawChunks = rawChunks.slice(1);
  }

  const results = [];
  const seen = new Set();
  for (const chunk of rawChunks.slice(0, 5)) {
    const built = normalizeClauseToBullet(chunk, targetRole, job);
    if (!built) continue;
    const dedupKey = built.text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    if (!seen.has(dedupKey) && built.text.length >= 18) {
      seen.add(dedupKey);
      results.push(built);
    }
    if (results.length >= 3) break;
  }

  return results;
}

function weaveClauseIntoSummary(currentSummary, bullets, addedSkills, job) {
  const base = String(currentSummary || '').trim();
  const topBullet = bullets[0]?.text || '';
  if (!topBullet && !addedSkills.length) return base;

  const skillHighlight = addedSkills.slice(0, 3).join(', ');
  const company = job?.company || 'this team';
  let addition = '';

  if (skillHighlight) {
    // Ground the summary addition directly in what the user just communicated
    const cleanLead = topBullet
      .replace(/\.$/, '')
      .replace(/^[A-Z][a-z]+(?:ed|s|ing)?\s+/, (m) => m.toLowerCase());
    addition =
      topBullet.length <= 125
        ? `Additional directly relevant experience includes ${skillHighlight} (${cleanLead}).`
        : `Hands-on experience also spans ${skillHighlight}, directly aligned with ${company}'s priorities.`;
  } else if (topBullet) {
    const cleanLead = topBullet.replace(/\.$/, '');
    addition = `Directly relevant experience includes: ${cleanLead.charAt(0).toLowerCase() + cleanLead.slice(1)}.`;
  }

  addition = scrubAiGiveaways(addition, false);
  if (!addition) return base;

  // Avoid duplicating if the exact skills/clause are already present
  if (base.toLowerCase().includes(addition.toLowerCase().slice(0, 42))) {
    return base;
  }

  // Keep summary tight (3–4 sentences max): if base already has 4+ sentences, replace its trailing filler sentence
  const sentences = base.split(/(?<=[.!?])\s+/).filter(Boolean);
  if (sentences.length >= 4) {
    return scrubAiGiveaways([...sentences.slice(0, 3), addition].join(' '), false);
  }
  return scrubAiGiveaways(base ? `${base} ${addition}` : addition, false);
}

export function buildSuggestedExperiencePrompts(job = null) {
  const company = job?.company || 'this company';
  const titleAndCo = `${job?.title || ''} ${job?.company || ''} ${job?.description || ''}`.toLowerCase();
  const isAiTarget = /\b(openai|anthropic|scale ai|ai|artificial intelligence|llm|machine learning|automation|copilot)\b/i.test(titleAndCo);
  const topMissing = (job?.missingSkills || []).slice(0, 2);

  const chips = [];
  if (isAiTarget) {
    chips.push({
      label: 'Used AI in my job',
      text: `I have worked to incorporate AI into my daily job — I built reusable prompt templates for the team, automated weekly status reporting, and showed teammates how to use AI tools safely and accurately.`,
    });
  } else {
    chips.push({
      label: 'Used AI tools at work',
      text: `I incorporated AI tools into my daily workflow to draft first-pass documents faster, organize research notes, and cut manual busywork while double-checking every output for accuracy.`,
    });
  }

  if (topMissing[0]) {
    chips.push({
      label: `Highlight ${topMissing[0]}`,
      text: `I actually have hands-on experience with ${topMissing[0]} from my recent work that is not highlighted on my resume yet, and I used it to keep cross-functional deliverables on schedule.`,
    });
  } else {
    chips.push({
      label: 'Process improvement win',
      text: `I redesigned a messy recurring team workflow, documented a clear step-by-step playbook, and trained colleagues so handoffs ran smoothly without bottlenecks.`,
    });
  }

  chips.push({
    label: `Stakeholder & ${company} fit`,
    text: `I partnered directly with leadership and cross-functional stakeholders to translate complex requirements into clear plans and reliable execution.`,
  });

  return chips.slice(0, 3);
}

import { sanitizeUserNoteForOpsec } from '../privacyShield.js';

export async function craftRelevantExperienceDraft({
  userInput = '',
  targetRoleId = 'auto', // 'auto' | 'summary_only' | specific roleId
  job = null,
  packet = null,
  resume = null,
  apiKey = '',
  model = 'gemini-2.5-flash-lite',
  uid = '',
}) {
  const opsec = sanitizeUserNoteForOpsec(sanitizePromptInput(userInput).slice(0, 1500));
  const cleanInput = opsec.cleaned.trim();
  if (cleanInput.length < 6) {
    return {
      status: 'needs_detail',
      privacyNotice: opsec.privacyNotice || '',
      coachNote: opsec.privacyNotice
        ? `${opsec.privacyNotice} Please share a quick sentence about your non-sensitive hands-on work or tools so I can craft a crisp bullet.`
        : 'Share a quick sentence or two about real experience you want to highlight (for example: "I built ChatGPT prompt templates for my team and automated weekly reporting").',
    };
  }

  // Ironclad Zero-Fabrication Guardrail
  if (detectFabricationAttempt(cleanInput)) {
    return {
      status: 'refused_fabrication',
      coachNote:
        'StrateGia is strictly truth-locked and will never fabricate employers, degrees, metrics, or credentials. Tell me any REAL hands-on work, side projects, tools, or transferable wins you have actually done, and I will frame them sharply for this role.',
    };
  }

  const roles = packet?.tailoredRoles || [];
  const summaryOnly = targetRoleId === 'summary_only' || !roles.length;
  const targetRole = summaryOnly
    ? null
    : targetRoleId && targetRoleId !== 'auto'
      ? roles.find((r) => r.roleId === targetRoleId) || detectBestTargetRole(cleanInput, packet)
      : detectBestTargetRole(cleanInput, packet);

  const isCurr = targetRole ? isCurrentRole(targetRole.dates, targetRole.isCurrent) : false;
  const extractedSkills = extractVerifiedSkillsFromNote(cleanInput, job);
  const company = job?.company || 'this company';
  const roleTitle = job?.title || 'this role';

  // Deterministic baseline (always computed so AI failures or hallucinated numbers fall back cleanly)
  const detBullets = summaryOnly ? [] : buildDeterministicBullets(cleanInput, targetRole, job);
  const detSummary = weaveClauseIntoSummary(packet?.tailoredSummary || resume?.summary || '', detBullets, extractedSkills, job);

  const buildFinalResponse = (bulletsRaw, summaryRaw, skillsRaw, coachNote, modeLabel) => {
    const verifiedSourceText = `${cleanInput} ${resume?.summary || ''} ${(resume?.experience || [])
      .flatMap((r) => (r.facts || []).map((f) => f.text))
      .join(' ')}`;

    const cleanBullets = (bulletsRaw || [])
      .map((b, idx) => {
        const rawTxt = typeof b === 'string' ? b : b?.text || '';
        const scrubbed = scrubAiGiveaways(rawTxt, true);
        if (!scrubbed || scrubbed.length < 14) return null;
        // Strict Zero Metric Invention check against userInput + Master Profile!
        const truthSafe = verifyTruthLockedNumbers(scrubbed, verifiedSourceText).passed
          ? scrubbed
          : detBullets[idx]?.text || detBullets[0]?.text || scrubbed.replace(/\b\d+(?:\.\d+)?%|\$[\d,.]+[KMB]?/gi, '').replace(/\s{2,}/g, ' ').trim();
        const norm = targetRole ? normalizeBulletEditorial(truthSafe, targetRole.dates, isCurr) : { text: truthSafe };
        const finalText = typeof norm === 'string' ? norm : norm?.text || truthSafe;
        const jdSkills = [...(job?.jdSkills || []), ...(job?.missingSkills || [])];
        const low = finalText.toLowerCase();
        const keywordHits = [...new Set(jdSkills.filter((k) => k && hasSkillInText(low, k)))];
        return {
          id: `CTX-${Date.now()}-${idx + 1}`,
          text: finalText.endsWith('.') ? finalText : `${finalText}.`,
          keywordHits,
          reason: `Added from your verified relevant experience for ${company} (${isCurr ? 'present' : 'past'} tense, zero AI clichés).`,
        };
      })
      .filter(Boolean)
      .slice(0, 3);

    const safeSummary =
      summaryRaw && verifyTruthLockedNumbers(summaryRaw, `${verifiedSourceText} ${packet?.tailoredSummary || ''}`).passed
        ? scrubAiGiveaways(summaryRaw, false)
        : detSummary;

    const mergedSkills = [...new Set([...(skillsRaw || []), ...extractedSkills])].slice(0, 6);
    const jdMissing = job?.missingSkills || [];
    const combinedLower = `${safeSummary} ${cleanBullets.map((b) => b.text).join(' ')} ${mergedSkills.join(' ')}`.toLowerCase();
    const newlyCoveredKeywords = jdMissing.filter((k) => hasSkillInText(combinedLower, k));

    const baseNote = scrubAiGiveaways(coachNote, false);
    const finalCoachNote = opsec.triggered
      ? `${baseNote} Privacy Shield: ${opsec.privacyNotice}`
      : baseNote;

    return {
      status: 'ready',
      coachNote: finalCoachNote,
      privacyNotice: opsec.privacyNotice || '',
      targetRoleId: summaryOnly ? 'summary_only' : targetRole?.roleId || 'summary_only',
      targetRoleLabel: summaryOnly
        ? 'Tailored Summary & Skills Only'
        : `${targetRole.role} · ${targetRole.company} (${isCurr ? 'Present Tense' : 'Past Tense'})`,
      isCurrentRole: isCurr,
      bullets: summaryOnly ? [] : cleanBullets.length ? cleanBullets : detBullets.map((b, i) => ({
        id: `CTX-${Date.now()}-${i + 1}`,
        text: b.text,
        keywordHits: b.keywordHits,
        reason: `Added from your verified relevant experience for ${company}.`,
      })),
      proposedSummary: safeSummary,
      addedSkills: mergedSkills,
      newlyCoveredKeywords,
      mode: modeLabel,
    };
  };

  if (!apiKey) {
    return buildFinalResponse(
      detBullets,
      detSummary,
      extractedSkills,
      summaryOnly
        ? `Wove your relevant experience cleanly into your Tailored Summary and verified skills for ${company} without fabricating any metrics or tools.`
        : `Turned your real experience into ${detBullets.length} crisp, ${isCurr ? 'present' : 'past'}-tense resume bullet${detBullets.length === 1 ? '' : 's'} for ${targetRole.company} and updated your Tailored Summary for ${company}. Review or edit below, then click Apply.`,
      'Smart Truth-Locked Tailor'
    );
  }

  const prompt = `You are an elite, truth-locked Executive Resume Writer.
A candidate is tailoring their resume for "${roleTitle}" at "${company}".
They just shared REAL, relevant experience they have that is NOT yet highlighted strongly enough on their resume:

CANDIDATE'S REAL EXPERIENCE NOTE:
"${cleanInput}"

TARGET SECTION: ${summaryOnly ? 'Tailored Summary & Skills ONLY (return empty bullets array [])' : `${targetRole.role} at ${targetRole.company} (${targetRole.dates} — MUST use strict ${isCurr ? 'PRESENT tense' : 'PAST tense'} verbs!)`}

CURRENT TAILORED SUMMARY:
${packet?.tailoredSummary || resume?.summary || ''}

JOB KEYWORDS TO ALIGN WITH (ONLY if genuinely supported by what the candidate wrote):
${[...(job?.missingSkills || []), ...(job?.jdSkills || [])].slice(0, 14).join(', ')}

IRONCLAD RULES:
1. ZERO FABRICATION: NEVER invent numbers, percentages, dollar amounts, tools, certifications, or scope that the candidate did not state.
2. STRICT VERB TENSE: Every bullet MUST start with a concrete, natural ${isCurr ? 'PRESENT-tense' : 'PAST-tense'} action verb (no "I", no "Responsible for").
3. ZERO AI TRACE: Strictly ban em-dashes (—), semicolons in bullets, and ALL AI buzzwords (delve, spearheaded, tapestry, testament, leverage, synergy, dynamic, thrilled, orchestrated, pioneered, results-driven, cutting-edge, fostered, landscape, beacon, unwavering).
4. Keep bullets tight (1–2 lines, <= 24 words each). Produce 1 to 3 distinct bullets depending on how much detail the user gave.
5. Update the Tailored Summary naturally by weaving in one concise clause reflecting this experience (keep total summary to 3–4 crisp sentences).

Return ONLY valid JSON:
{
  "coachNote": "1-2 friendly, direct sentences explaining how this strengthens their application for ${company}",
  "bullets": ["Bullet 1", "Bullet 2"],
  "proposedSummary": "Updated 3-4 sentence tailored summary",
  "addedSkills": ["Only concrete skills/tools explicitly supported by their note"]
}`;

  try {
    const res = await callGeminiWithGrounding(prompt, apiKey, {
      preferredModel: model,
      useGoogleSearch: false,
      expectJson: true,
      uid,
    });
    const p = res.parsed;
    if (!p || (!Array.isArray(p.bullets) && !p.proposedSummary)) {
      return buildFinalResponse(
        detBullets,
        detSummary,
        extractedSkills,
        `Crafted your verified experience cleanly for ${company}. Review below and click Apply.`,
        'Smart Truth-Locked Tailor'
      );
    }
    // Filter AI-suggested skills so ONLY skills supported by user input or deterministic skill match survive
    const safeAiSkills = (Array.isArray(p.addedSkills) ? p.addedSkills : [])
      .map((s) => String(s || '').trim())
      .filter((s) => s.length >= 2 && s.length <= 36 && (cleanInput.toLowerCase().includes(s.toLowerCase().split(/\s+/)[0]) || extractedSkills.some((e) => e.toLowerCase() === s.toLowerCase())));

    return buildFinalResponse(
      summaryOnly ? [] : p.bullets?.length ? p.bullets : detBullets,
      p.proposedSummary || detSummary,
      safeAiSkills,
      p.coachNote || `Wove your relevant experience cleanly into your tailored resume for ${company}.`,
      `Gemini AI (${res.modelUsed})`
    );
  } catch (err) {
    if (err?.code === 'DAILY_QUOTA_EXCEEDED') throw err;
    return buildFinalResponse(
      detBullets,
      detSummary,
      extractedSkills,
      `Crafted your verified experience cleanly for ${company}. Review below and click Apply.`,
      'Smart Truth-Locked Tailor'
    );
  }
}

export function applyRelevantExperienceToPacket({
  packet,
  draft,
  originalNote = '',
  includeSummaryUpdate = true,
}) {
  if (!packet || !draft || draft.status !== 'ready') return packet;

  const entryId = `ctx-entry-${Date.now()}`;
  const addedBulletIds = [];
  const nextRoles = (packet.tailoredRoles || []).map((r) => {
    if (draft.targetRoleId === 'summary_only' || r.roleId !== draft.targetRoleId) return r;

    const existingKeys = new Set(
      (r.bullets || []).map((b) =>
        String(b.useTailored ? b.tailored : b.original)
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, ' ')
          .trim()
      )
    );

    const newBullets = [];
    for (const b of draft.bullets || []) {
      const txt = scrubAiGiveaways(b.text || '', true);
      if (!txt) continue;
      const key = txt.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
      if (existingKeys.has(key)) continue;
      existingKeys.add(key);
      const fid = b.id || `CTX-${Date.now()}-${newBullets.length + 1}`;
      addedBulletIds.push(fid);
      newBullets.push({
        factId: fid,
        original: originalNote.trim() || txt,
        tailored: txt,
        useTailored: true,
        source: 'user_context',
        contextEntryId: entryId,
        reason: b.reason || 'Added from your communicated relevant experience for this role.',
        keywordHits: b.keywordHits || [],
        relevance: (b.keywordHits?.length || 0) + 3,
      });
    }

    return {
      ...r,
      bullets: [...newBullets, ...(r.bullets || [])],
    };
  });

  const prevSummary = packet.tailoredSummary || '';
  const nextSummary =
    includeSummaryUpdate && draft.proposedSummary ? scrubAiGiveaways(draft.proposedSummary, false) : prevSummary;

  const prevAddedSkills = packet.addedSkills || [];
  const nextAddedSkills = [...new Set([...prevAddedSkills, ...(draft.addedSkills || [])])];
  const nextPrioritizedSkills = [...new Set([...(draft.addedSkills || []), ...(packet.prioritizedSkills || [])])];

  // Put top new bullet into keyHighlights so executive highlight templates showcase it immediately
  const topNewBullets = (draft.bullets || [])
    .filter((b) => addedBulletIds.includes(b.id))
    .map((b) => ({ factId: b.id, text: scrubAiGiveaways(b.text, true), relevance: 5 }));
  const nextKeyHighlights = [...topNewBullets, ...(packet.keyHighlights || [])].slice(0, 4);

  const historyEntry = {
    id: entryId,
    note: String(originalNote || '').trim(),
    targetRoleId: draft.targetRoleId,
    targetRoleLabel: draft.targetRoleLabel,
    addedBulletIds,
    addedSkills: draft.addedSkills || [],
    previousSummary: prevSummary,
    summaryUpdated: includeSummaryUpdate && nextSummary !== prevSummary,
    createdAt: new Date().toISOString(),
  };

  return {
    ...packet,
    tailoredSummary: nextSummary,
    tailoredRoles: nextRoles,
    addedSkills: nextAddedSkills,
    prioritizedSkills: nextPrioritizedSkills,
    keyHighlights: nextKeyHighlights,
    addedContextHistory: [historyEntry, ...(packet.addedContextHistory || [])],
  };
}

export function removeRelevantExperienceFromPacket(packet, contextEntryId) {
  if (!packet || !contextEntryId) return packet;
  const history = packet.addedContextHistory || [];
  const target = history.find((h) => h.id === contextEntryId);
  if (!target) return packet;

  const removeIds = new Set(target.addedBulletIds || []);
  const nextRoles = (packet.tailoredRoles || []).map((r) => ({
    ...r,
    bullets: (r.bullets || []).filter((b) => !removeIds.has(b.factId) && b.contextEntryId !== contextEntryId),
  }));

  const remainingHistory = history.filter((h) => h.id !== contextEntryId);
  const remainingSkills = [...new Set(remainingHistory.flatMap((h) => h.addedSkills || []))];
  const nextHighlights = (packet.keyHighlights || []).filter((h) => !removeIds.has(h.factId));

  // If removing the latest entry that modified the summary, restore its previous summary cleanly
  const isLatest = history[0]?.id === contextEntryId;
  const nextSummary = isLatest && target.summaryUpdated ? target.previousSummary : packet.tailoredSummary;

  return {
    ...packet,
    tailoredSummary: nextSummary,
    tailoredRoles: nextRoles,
    addedSkills: remainingSkills,
    keyHighlights: nextHighlights,
    addedContextHistory: remainingHistory,
  };
}
