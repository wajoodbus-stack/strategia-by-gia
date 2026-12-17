// Labor Economist & Future-of-Work Agent (MIT / Wharton Labor Economics Standard)
// Powers Tab 1's 5-Year AI Resilience & Market Growth Scores, Gia's Resume Leverage Audit,
// Tab 2's "Ask Gia" Future-of-Work Studio (with Google Search Grounding), and Tab 3's
// "Ask Gia: Why Am I Qualified?" pop-in coach.

import {
  getProfileMeta,
  detectPrimaryDomain,
  buildDynamicStrengths,
  scrubAiGiveaways,
  callGeminiWithGrounding,
} from '../jobEngine.js';
import { sanitizePromptInput } from './securityPrivacyAgent.js';

const DOMAIN_AI_RESILIENCE = {
  proposal: {
    resilienceScore: 84,
    growthOutlook: '+11% (5-Yr High Demand)',
    automatable: 'First-draft boilerplate assembly, basic compliance matrix extraction, and manual formatting.',
    humanMoat: 'Cross-functional SME persuasion, color-review strategy, compliance judgment, and win-theme positioning.',
    upskillingLever: 'AI-assisted RFP knowledge-base orchestration & prompt-driven compliance auditing.',
  },
  healthcare: {
    resilienceScore: 93,
    growthOutlook: '+16% (Top-Tier Growth)',
    automatable: 'Routine data entry, basic chart summarization, and templated site status emails.',
    humanMoat: 'FDA/ICH-GCP regulatory accountability, investigator relationships, patient safety judgment, and inspection readiness.',
    upskillingLever: 'AI-enabled trial recruitment analytics and automated eTMF/EDC quality monitoring.',
  },
  cybersecurity: {
    resilienceScore: 95,
    growthOutlook: '+28% (Surging Demand)',
    automatable: 'Tier-1 log triage, static alert enrichment, and boilerplate policy questionnaires.',
    humanMoat: 'AI-era threat architecture, executive risk governance, FedRAMP/SOC 2 judgment, and incident leadership.',
    upskillingLever: 'AI governance frameworks (NIST AI RMF) and automated cloud security posture management.',
  },
  productOps: {
    resilienceScore: 86,
    growthOutlook: '+14% (Strong Growth)',
    automatable: 'Manual sprint status decks, basic ticket hygiene, and routine release notes.',
    humanMoat: 'Cross-team prioritization trade-offs, launch readiness leadership, and translating messy customer signals into roadmap action.',
    upskillingLever: 'AI workflow automation (eval dashboards, automated VOC clustering, agentic ops playbooks).',
  },
  engineering: {
    resilienceScore: 88,
    growthOutlook: '+19% (High Demand)',
    automatable: 'Boilerplate CRUD code, unit test scaffolding, and routine syntax migrations.',
    humanMoat: 'Distributed systems architecture, security/reliability ownership, ambiguous product decomposition, and AI code review.',
    upskillingLever: 'AI systems integration, evaluation harnesses, and production reliability engineering.',
  },
  data: {
    resilienceScore: 85,
    growthOutlook: '+21% (High Demand)',
    automatable: 'Ad-hoc SQL queries, routine weekly chart refreshes, and basic descriptive summaries.',
    humanMoat: 'Causal inference, metric governance, executive decision framing, and messy upstream data modeling.',
    upskillingLever: 'Semantic data layers, AI-assisted BI enablement, and decision experimentation.',
  },
  legal: {
    resilienceScore: 87,
    growthOutlook: '+10% (Steady Growth)',
    automatable: 'Initial NDA redlines, clause lookup, and standard contract summaries.',
    humanMoat: 'Commercial risk negotiation, regulatory accountability, complex federal/enterprise terms, and executive counsel.',
    upskillingLever: 'AI contract lifecycle management (CLM) governance and AI privacy compliance.',
  },
  finance: {
    resilienceScore: 82,
    growthOutlook: '+9% (Steady Growth)',
    automatable: 'Manual invoice reconciliation, variance table assembly, and standard monthly close prep.',
    humanMoat: 'Strategic capital allocation, executive scenario modeling, audit judgment, and board storytelling.',
    upskillingLever: 'Automated FP&A forecasting pipelines and real-time SaaS/unit-economics modeling.',
  },
  marketing: {
    resilienceScore: 79,
    growthOutlook: '+10% (Transforming Fast)',
    automatable: 'Generic ad copy variations, basic SEO outlines, and repetitive social scheduling.',
    humanMoat: 'Distinctive brand taste, category positioning, community trust, and high-converting GTM experimentation.',
    upskillingLever: 'AI-powered lifecycle personalization, creative testing velocity, and attribution strategy.',
  },
  design: {
    resilienceScore: 85,
    growthOutlook: '+12% (Strong Growth)',
    automatable: 'Basic wireframe variants, asset resizing, and boilerplate UI templates.',
    humanMoat: 'Deep user empathy, taste, complex multi-step workflow architecture, and AI-native interaction patterns.',
    upskillingLever: 'Design systems governance, interactive prototyping with code, and human-AI UX design.',
  },
  hr: {
    resilienceScore: 84,
    growthOutlook: '+9% (Steady Growth)',
    automatable: 'Initial resume keyword sorting, interview scheduling, and standard policy FAQ replies.',
    humanMoat: 'Executive calibration, high-trust employee relations, organizational design, and culture stewardship.',
    upskillingLever: 'People analytics, AI workforce reskilling programs, and structured skills-based hiring.',
  },
  sales: {
    resilienceScore: 88,
    growthOutlook: '+12% (Strong Demand)',
    automatable: 'Cold list building, generic outreach templates, and CRM call note logging.',
    humanMoat: 'Multi-threaded enterprise trust, complex deal navigation, executive discovery, and commercial negotiation.',
    upskillingLever: 'AI-assisted account research and high-signal consultative deal execution.',
  },
  comms: {
    resilienceScore: 81,
    growthOutlook: '+8% (Selective Growth)',
    automatable: 'First-draft press summaries, routine internal notices, and basic proofreading.',
    humanMoat: 'Executive voice authenticity, crisis judgment, investigative SME interviewing, and narrative credibility.',
    upskillingLever: 'Editorial quality governance and multimedia executive thought-leadership systems.',
  },
  supplyChain: {
    resilienceScore: 87,
    growthOutlook: '+13% (Strong Growth)',
    automatable: 'Routine PO tracking, basic reorder alerts, and carrier status lookups.',
    humanMoat: 'Supplier negotiation, geopolitical disruption contingency planning, and cross-factory execution.',
    upskillingLever: 'Predictive demand planning and AI-assisted vendor risk scoring.',
  },
  education: {
    resilienceScore: 86,
    growthOutlook: '+10% (Steady Growth)',
    automatable: 'Standard quiz creation, grading rubrics, and administrative scheduling.',
    humanMoat: 'Human mentorship, adaptive facilitation, program evaluation, and community coalition building.',
    upskillingLever: 'AI-literate curriculum design and workforce enablement program strategy.',
  },
  client: {
    resilienceScore: 86,
    growthOutlook: '+15% (Strong Demand)',
    automatable: 'Tier-1 ticket deflection, basic onboarding reminders, and automated usage digests.',
    humanMoat: 'Executive QBR strategy, complex enterprise implementation, renewal saves, and human trust under escalation.',
    upskillingLever: 'Predictive churn analytics and scalable AI-assisted customer onboarding playbooks.',
  },
  general: {
    resilienceScore: 83,
    growthOutlook: '+11% (Solid Demand)',
    automatable: 'Manual spreadsheet consolidation, routine scheduling, and templated status recaps.',
    humanMoat: 'Cross-functional accountability, ambiguous problem framing, stakeholder trust, and quality ownership.',
    upskillingLever: 'Workflow automation, AI prompt playbooks, and measurable operations KPIs.',
  },
};

export function getCareerAiResilience(domainKey, roleTitle = '') {
  const base = DOMAIN_AI_RESILIENCE[domainKey] || DOMAIN_AI_RESILIENCE.general;
  const t = String(roleTitle || '').toLowerCase();
  let boost = 0;
  if (/\b(lead|director|manager|strategy|architect|principal|clinical|security|compliance|operations|program)\b/i.test(t)) {
    boost = 3;
  } else if (/\b(data entry|clerk|typist)\b/i.test(t)) {
    boost = -14;
  }
  const score = Math.max(45, Math.min(98, base.resilienceScore + boost));
  const tier = score >= 85 ? 'High AI Resilience' : score >= 75 ? 'Strong Human Moat' : 'Evolving — Upskill Recommended';
  return {
    ...base,
    resilienceScore: score,
    tier,
  };
}

// Tab 1: Gia's Resume Leverage Audit (identifies undersold wins, missing metrics, weak verbs, outdated phrasing)
export function buildResumeLeverageAudit(resume) {
  const allFacts = (resume?.experience || []).flatMap((r) =>
    (r.facts || []).map((f) => ({ id: f.id, text: f.text, role: r.role, company: r.company }))
  );
  const findings = [];

  // 1. Missing metrics check
  const noMetricFacts = allFacts.filter((f) => !/\d+%|\$\d|\b\d{2,}\b|\b\d+\+/.test(f.text));
  if (noMetricFacts.length > Math.max(2, Math.floor(allFacts.length * 0.55))) {
    findings.push({
      severity: 'high',
      category: 'Undersold Impact (Add Numbers)',
      title: `${noMetricFacts.length} of ${allFacts.length} bullets have no concrete numbers or scale yet`,
      detail: `Recruiters scan for scope in 6 seconds. Consider adding truthful scale in your "Unlisted Wins" box (team size, # of proposals/projects/sites per quarter, hours saved, or on-time rate) for facts like ${noMetricFacts.slice(0, 3).map((x) => x.id).join(', ')}.`,
    });
  } else {
    findings.push({
      severity: 'good',
      category: 'Strong Quantified Proof',
      title: `${allFacts.length - noMetricFacts.length} of ${allFacts.length} bullets already carry concrete metrics`,
      detail: 'Your resume gives hiring managers tangible proof of scale. StrateGia will lock these exact figures so AI never alters or fabricates them.',
    });
  }

  // 2. Weak passive/gerund openers
  const weakOpeners = allFacts.filter((f) =>
    /^(working|responsible for|helped|assisted|duties included|tasked with|participated in)\b/i.test(f.text.trim())
  );
  if (weakOpeners.length) {
    findings.push({
      severity: 'medium',
      category: 'Passive Openers Underselling Ownership',
      title: `${weakOpeners.length} bullet${weakOpeners.length > 1 ? 's' : ''} start with soft phrasing ("Working...", "Responsible for...", "Assisted...")`,
      detail: `Fact${weakOpeners.length > 1 ? 's' : ''} ${weakOpeners.slice(0, 3).map((x) => x.id).join(', ')} will automatically be upgraded to crisp, action-verb-first executive language in Tab 4 without changing your real facts.`,
    });
  }

  // 3. Short / sparse bullets
  const ultraShort = allFacts.filter((f) => f.text.trim().split(/\s+/).length < 7);
  if (ultraShort.length) {
    findings.push({
      severity: 'medium',
      category: 'Brief Bullets Missing Outcome Context',
      title: `${ultraShort.length} short bullet${ultraShort.length > 1 ? 's' : ''} could show more scope`,
      detail: `Look at ${ultraShort.slice(0, 3).map((x) => x.id).join(', ')} — adding one clause about who benefited or what system/process you supported lifts ATS match scores immediately.`,
    });
  }

  // 4. Summary & Skills readiness
  const skillCount = (resume?.technicalProficiencies || []).length + (resume?.coreCompetencies || []).length;
  if (skillCount < 8) {
    findings.push({
      severity: 'medium',
      category: 'Thin ATS Keyword Bank',
      title: `Only ${skillCount} skills currently listed`,
      detail: 'Add every real tool, platform, certification, and methodology you genuinely use under Technical & Domain Skills below so Tab 3 matches more 80%+ roles.',
    });
  } else {
    findings.push({
      severity: 'good',
      category: 'Rich ATS Keyword Coverage',
      title: `${skillCount} verified skills & competencies indexed`,
      detail: 'Your profile has strong keyword density for both direct roles and adjacent higher-paying pivots.',
    });
  }

  return findings.slice(0, 4);
}

export const ASK_GIA_PRESETS = [
  {
    id: 'ai-5yr',
    label: 'How is AI changing my field over 5 years?',
    prompt: 'How is AI changing the nature of my field, and how should I prepare to excel over the next 5 years?',
  },
  {
    id: 'roadmap-5yr',
    label: 'Build my 5-Year Future-Proof Roadmap',
    prompt: 'Build my personalized 5-Year Future-Proof Career & Upskilling Roadmap based on my real resume.',
  },
  {
    id: 'automate-vs-moat',
    label: 'What will AI automate vs. my human moat?',
    prompt: 'Which parts of my job will AI automate vs. which skills make me irreplaceable?',
  },
  {
    id: 'unemployed-battle-plan',
    label: '90-Day High-Converting Job Search Plan',
    prompt: "I've been unemployed for 3+ months—give me a high-converting weekly battle plan.",
  },
  {
    id: 'pivot-compare',
    label: 'Compare my field vs. top 2 pivot careers',
    prompt: 'Compare my current field vs. my top 2 transferable pivot careers (pay, AI risk, hiring demand).',
  },
];

function buildDeterministicGiaResponse(question, resume) {
  const meta = getProfileMeta(resume);
  const strengths = buildDynamicStrengths(resume);
  const domain = strengths.domain;
  const resilience = getCareerAiResilience(domain.primary, meta.primaryRole);
  const pivots = (strengths.hiddenHighMatchRoles || []).slice(0, 2);
  const qLow = String(question || '').toLowerCase();

  let reply = '';
  let strategyCard = null;

  if (/unemployed|3\+ months|battle plan|weekly/i.test(qLow)) {
    reply =
      `First, take a breath—a 3+ month search in today's market is about hiring friction, not your capability. With ${meta.yearsLabel} across ${domain.label} (most recently ${meta.primaryRole} at ${meta.primaryEmployer}), your goal is shifting from high-volume cold applying to high-precision 80%+ matches.\n\n` +
      `Here is the weekly rhythm that converts fastest right now:\n` +
      `1. Focus 70% of energy on roles posted in the past 7–14 days where you score 80%+ in Tab 3 (both ${strengths.bestFitTitles[0]?.title || meta.primaryRole} and adjacent roles like ${pivots[0]?.title || 'Operations Lead'}).\n` +
      `2. Send 8–10 tailored, human-toned resumes per week using Tab 4 + Tab 5's 4-sentence Warm Door note directly to the hiring manager or team lead—never generic templates.\n` +
      `3. Protect your energy: cap active job-board searching at 90 minutes/day, then spend 30 minutes sharpening one high-leverage AI workflow skill (${resilience.upskillingLever}).`;

    strategyCard = {
      id: `card-${Date.now()}`,
      type: '90-Day Action Plan',
      title: `90-Day High-Converting Battle Plan for ${meta.firstName}`,
      createdAt: new Date().toISOString(),
      horizon: '90 Days',
      aiResilienceScore: resilience.resilienceScore,
      milestones: [
        { phase: 'Days 1–14 · Calibration', focus: `Lock your truth-verified Master Profile, tailor 6–8 top-matched applications across ${strengths.bestFitTitles.slice(0, 2).map((t) => t.title).join(' & ')}, and send Warm Door notes.` },
        { phase: 'Days 15–45 · Pipeline Momentum', focus: `Expand into 1 high-upside pivot track (${pivots[0]?.title || 'Adjacent Operations Lead'}) while running 2 mock interview & gap-framing rehearsals/week in Tab 6.` },
        { phase: 'Days 46–90 · Closing & Leverage', focus: `Turn recruiter screens into final rounds with 1-page STAR cheat sheets and negotiate total compensation using Tab 6's Harvard PON scripts.` },
      ],
    };
  } else if (/compare|pivot/i.test(qLow)) {
    const p1 = pivots[0] || { title: 'Operations & Enablement Manager', salaryBand: '$115k - $150k', why: 'Direct transferable fit.' };
    const p2 = pivots[1] || { title: 'Program Delivery Lead', salaryBand: '$120k - $155k', why: 'Strong execution overlap.' };
    const r1 = getCareerAiResilience(domain.secondary || 'productOps', p1.title);
    const r2 = getCareerAiResilience(domain.primary, p2.title);
    reply =
      `Let's compare your core track against your top two realistic pivot paths based strictly on your ${meta.yearsLabel} background:\n\n` +
      `• Current Core Track — ${meta.primaryRole}: AI Resilience ${resilience.resilienceScore}/100 (${resilience.growthOutlook}). Fastest time-to-offer because recruiters immediately recognize your title and tools (${meta.topSkills.slice(0, 4).join(', ')}).\n` +
      `• Pivot Option 1 — ${p1.title} (${p1.salaryBand}): AI Resilience ${r1.resilienceScore}/100. ${p1.why}\n` +
      `• Pivot Option 2 — ${p2.title} (${p2.salaryBand}): AI Resilience ${r2.resilienceScore}/100. ${p2.why}\n\n` +
      `My strategist recommendation: run a 70/30 split—70% of applications in your core track for speed, and 30% targeting ${p1.title} for upside.`;

    strategyCard = {
      id: `card-${Date.now()}`,
      type: 'Career Comparison Matrix',
      title: `Core Track vs. Top 2 Pivots (${meta.firstName})`,
      createdAt: new Date().toISOString(),
      horizon: '2026–2031 Outlook',
      aiResilienceScore: Math.max(resilience.resilienceScore, r1.resilienceScore),
      milestones: [
        { phase: `Core: ${meta.primaryRole}`, focus: `AI Resilience ${resilience.resilienceScore}/100 · ${resilience.growthOutlook} · Fastest interview velocity.` },
        { phase: `Pivot 1: ${p1.title}`, focus: `Band ${p1.salaryBand} · AI Resilience ${r1.resilienceScore}/100 · ${p1.why}` },
        { phase: `Pivot 2: ${p2.title}`, focus: `Band ${p2.salaryBand} · AI Resilience ${r2.resilienceScore}/100 · ${p2.why}` },
      ],
    };
  } else {
    reply =
      `Here is the honest 2026–2031 labor-economics read for your exact track in ${domain.label} (5-Year AI Resilience Score: ${resilience.resilienceScore}/100 · ${resilience.growthOutlook}):\n\n` +
      `• What AI is automating fast: ${resilience.automatable}\n` +
      `• What makes YOU irreplaceable (your human moat): ${resilience.humanMoat}\n` +
      `• Your highest-ROI move right now: pair your verified strengths (${meta.topSkills.slice(0, 4).join(', ') || 'cross-functional execution'}) with ${resilience.upskillingLever}. Employers are paying a premium for people who can supervise AI workflows while owning stakeholder judgment and quality accountability.`;

    strategyCard = {
      id: `card-${Date.now()}`,
      type: '5-Year Future-Proof Roadmap',
      title: `5-Year Career & AI Resilience Roadmap · ${domain.label}`,
      createdAt: new Date().toISOString(),
      horizon: '5 Years (2026–2031)',
      aiResilienceScore: resilience.resilienceScore,
      milestones: [
        { phase: 'Year 1 · Position & Land Strong', focus: `Anchor your resume around human-judgment outcomes (${resilience.humanMoat.slice(0, 110)}) while targeting ${strengths.bestFitTitles.slice(0, 2).map((t) => t.title).join(' or ')}.` },
        { phase: 'Years 2–3 · AI Workflow Multiplier', focus: `Become the person on your team who owns ${resilience.upskillingLever}—turning 10 hours of manual coordination into repeatable playbooks.` },
        { phase: 'Years 4–5 · Executive Scope & Upside', focus: `Step into strategic leadership or cross-industry pivots like ${pivots[0]?.title || 'Director of Operations'} where accountability and stakeholder judgment command top-decile pay.` },
      ],
    };
  }

  return {
    reply: scrubAiGiveaways(reply, false),
    strategyCard,
    grounded: false,
    groundingSources: [],
    mode: 'Instant Labor-Economics Model',
  };
}

export async function askGiaStrategist({ question, resume, history = [], apiKey = '', model = 'gemini-3.5-flash-lite', uid = '' }) {
  const cleanQ = sanitizePromptInput(question).slice(0, 1200);
  if (!apiKey) {
    return buildDeterministicGiaResponse(cleanQ, resume);
  }

  const meta = getProfileMeta(resume);
  const strengths = buildDynamicStrengths(resume);
  const domain = strengths.domain;
  const resilience = getCareerAiResilience(domain.primary, meta.primaryRole);
  const recentHistory = (history || [])
    .slice(-4)
    .map((m) => `${m.role === 'user' ? 'Candidate' : 'Gia'}: ${String(m.text || '').slice(0, 400)}`)
    .join('\n');

  const prompt = `You are Gia, the warm, sharp, executive-founder AI Career Strategist and Labor Economist inside "StrateGia by Gia".
Speak directly to ${meta.firstName} in a warm, calm, encouraging, zero-fluff executive voice. Use real 2026+ labor-market realities (use Google Search grounding when available for current hiring trends, AI impact, and macro shifts).

STRICT STYLE GUARDRAILS:
- NEVER use em-dashes (—). Use commas, colons, or crisp periods instead.
- NEVER use AI clichés: delve, spearheaded, tapestry, testament, leverage, synergy, dynamic, thrilled, orchestrated, pioneered, results-driven, cutting-edge, fostered, landscape, beacon, unwavering.
- NEVER invent fake experience not in the candidate's profile below.

CANDIDATE PROFILE:
- Name: ${meta.firstName} (${meta.yearsLabel}, Seniority: ${domain.seniority})
- Primary Field: ${domain.label} (5-Yr AI Resilience Baseline: ${resilience.resilienceScore}/100)
- Most Recent Role: ${meta.primaryRole} at ${meta.primaryEmployer}
- Skills: ${meta.allSkills.slice(0, 14).join(', ')}
- Certifications: ${meta.certShort || 'None listed'}
- Top Pivot Candidates: ${(strengths.hiddenHighMatchRoles || []).slice(0, 3).map((r) => `${r.title} (${r.salaryBand})`).join('; ')}

RECENT CONVERSATION:
${recentHistory || 'First turn'}

CANDIDATE QUESTION:
${cleanQ}

Return ONLY valid JSON (no markdown fences) with this exact structure:
{
  "reply": "Warm, concrete, structured coaching answer in 2-4 crisp short paragraphs or bulleted points (140-260 words, zero em-dashes, zero banned words).",
  "strategyCard": {
    "type": "5-Year Future-Proof Roadmap" or "90-Day Action Plan" or "Career Strategy Brief",
    "title": "Short specific title tailored to ${meta.firstName}",
    "horizon": "5 Years (2026-2031)" or "90 Days",
    "aiResilienceScore": ${resilience.resilienceScore},
    "milestones": [
      {"phase": "Phase 1 label", "focus": "Specific actionable step grounded in their real skills"},
      {"phase": "Phase 2 label", "focus": "Specific actionable step"},
      {"phase": "Phase 3 label", "focus": "Specific actionable step"}
    ]
  }
}`;

  try {
    const res = await callGeminiWithGrounding(prompt, apiKey, {
      preferredModel: model,
      useGoogleSearch: true,
      expectJson: true,
      uid,
    });
    const parsed = res.parsed || {};
    const cleanReply = scrubAiGiveaways(parsed.reply || res.rawText || '', false);
    if (!cleanReply || cleanReply.length < 30) {
      return buildDeterministicGiaResponse(cleanQ, resume);
    }
    const card = parsed.strategyCard && Array.isArray(parsed.strategyCard.milestones)
      ? {
          id: `card-${Date.now()}`,
          createdAt: new Date().toISOString(),
          type: scrubAiGiveaways(parsed.strategyCard.type || 'Career Strategy Brief', false),
          title: scrubAiGiveaways(parsed.strategyCard.title || `Strategy Plan for ${meta.firstName}`, false),
          horizon: String(parsed.strategyCard.horizon || '2026–2031'),
          aiResilienceScore: Number(parsed.strategyCard.aiResilienceScore) || resilience.resilienceScore,
          milestones: parsed.strategyCard.milestones.slice(0, 4).map((m) => ({
            phase: scrubAiGiveaways(m.phase || 'Step', false),
            focus: scrubAiGiveaways(m.focus || '', false),
          })),
        }
      : null;

    return {
      reply: cleanReply,
      strategyCard: card,
      grounded: Boolean(res.grounded),
      groundingSources: res.groundingSources || [],
      mode: `Gemini (${res.modelUsed})${res.grounded ? ' · Live Web Grounded' : ''}`,
    };
  } catch (err) {
    if (err?.code === 'DAILY_QUOTA_EXCEEDED') throw err;
    return buildDeterministicGiaResponse(cleanQ, resume);
  }
}

// Tab 3: "Ask Gia: Why Am I Qualified?" Animated Coach Pop-In on Every Job Card
export async function explainJobQualificationWithGia({ job, resume, apiKey = '', model = 'gemini-3.5-flash-lite', uid = '' }) {
  const meta = getProfileMeta(resume);
  const matched = (job?.matchedSkills || []).slice(0, 6);
  const missing = (job?.missingSkills || []).slice(0, 4);

  const deterministic = {
    headline:
      job.score >= 80
        ? `You are strongly qualified for ${job.title} at ${job.company}.`
        : `You have a real transferable angle into ${job.title} at ${job.company}.`,
    whyQualified: scrubAiGiveaways(
      `Your ${meta.yearsLabel} track record as ${meta.primaryRole} at ${meta.primaryEmployer} already proves you can deliver ${matched.length ? matched.join(', ') : 'the core operational judgment this team needs'}. Hiring managers for this role care most about someone who keeps complex deliverables organized without hand-holding.`,
      false
    ),
    positioningTip: scrubAiGiveaways(
      `In your tailored summary and top two bullets, lead with your verified wins in ${matched.slice(0, 3).join(', ') || meta.topSkills.slice(0, 3).join(', ')}. ${job.roleType === 'Pivot' ? 'Frame this openly as a natural transferable expansion rather than a cold jump.' : 'Mirror their exact workflow vocabulary without adding anything you have not done.'}`,
      false
    ),
    honestGapNote: scrubAiGiveaways(
      missing.length
        ? `Watch out for: ${missing.join(', ')}. Do not fake these on your resume; instead, bridge them in the recruiter screen by pointing to the closest real tools you already run (${meta.topSkills.slice(0, 3).join(', ') || 'your core stack'}).`
        : 'No hard-skill red flags detected. Focus your prep on clarifying team priorities and compensation band early.',
      false
    ),
    mode: 'Instant Qualification Coach',
  };

  if (!apiKey) return deterministic;

  const prompt = `You are Gia, a warm, sharp executive career coach explaining to ${meta.firstName} why they are genuinely qualified for "${job.title}" at "${job.company}" (Match Score: ${job.score}%).
STRICT RULES: Zero fabrication, zero em-dashes, zero banned AI words (delve, spearheaded, leverage, synergy, dynamic, thrilled, orchestrated, pioneered, results-driven, cutting-edge, fostered, landscape, beacon, unwavering).
Candidate Real Role: ${meta.primaryRole} at ${meta.primaryEmployer} (${meta.yearsLabel}).
Matched Real Skills: ${matched.join(', ') || 'Cross-functional execution'}.
Missing Skills: ${missing.join(', ') || 'None'}.
Job Excerpt: ${sanitizePromptInput(job.description || '').slice(0, 900)}

Return ONLY valid JSON:
{
  "headline": "1 warm encouraging sentence",
  "whyQualified": "2 crisp sentences connecting their real experience to this specific role",
  "positioningTip": "1 concrete sentence on how to position transferable skills in the resume/screen",
  "honestGapNote": "1 candid, supportive sentence on any gap to address honestly"
}`;

  try {
    const res = await callGeminiWithGrounding(prompt, apiKey, {
      preferredModel: model,
      useGoogleSearch: false,
      expectJson: true,
      uid,
    });
    const p = res.parsed || {};
    if (!p.whyQualified) return deterministic;
    return {
      headline: scrubAiGiveaways(p.headline || deterministic.headline, false),
      whyQualified: scrubAiGiveaways(p.whyQualified, false),
      positioningTip: scrubAiGiveaways(p.positioningTip || deterministic.positioningTip, false),
      honestGapNote: scrubAiGiveaways(p.honestGapNote || deterministic.honestGapNote, false),
      mode: `Gia AI (${res.modelUsed})`,
    };
  } catch (err) {
    if (err?.code === 'DAILY_QUOTA_EXCEEDED') throw err;
    return deterministic;
  }
}
