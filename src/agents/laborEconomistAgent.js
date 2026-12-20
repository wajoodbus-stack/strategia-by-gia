// Labor Economist & Future-of-Work Agent (MIT / Wharton Labor Economics Standard)
// Powers Tab 1's 5-Year AI Resilience & Market Growth Scores, Gia's Resume Leverage Audit,
// Tab 2's "Ask Gia" Future-of-Work Studio (supporting BOTH general career questions AND
// resume-tailored advice while strictly enforcing a career-only topic guardrail),
// and Tab 3's "Ask Gia: Why Am I Qualified?" pop-in coach.

import {
  getProfileMeta,
  buildDynamicStrengths,
  scrubAiGiveaways,
  callGeminiWithGrounding,
} from '../jobEngine.js';
import { METRIC_REGEX, DEFAULT_GEMINI_MODEL } from '../constants.js';
import { sanitizePromptInput } from './securityPrivacyAgent.js';

const DOMAIN_AI_RESILIENCE = {
  retail: {
    resilienceScore: 86,
    growthOutlook: '+8% Multi-Unit & Field Ops Demand',
    automatable: 'Basic shift scheduling spreadsheets, routine inventory lookups, and standard SOP templates.',
    humanMoat: 'High-volume team coaching, physical store execution, P&L accountability, shrinkage control, and real-time customer recovery.',
    upskillingLever: 'Retail analytics dashboards, demand-forecasting tools, and multi-unit field operations playbooks.',
  },
  proposal: {
    resilienceScore: 84,
    growthOutlook: '+11% 5-Yr High Demand',
    automatable: 'First-draft boilerplate assembly, basic compliance matrix extraction, and manual formatting.',
    humanMoat: 'Cross-functional SME persuasion, color-review strategy, compliance judgment, and win-theme positioning.',
    upskillingLever: 'AI-assisted RFP knowledge-base coordination & prompt-driven compliance auditing.',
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

// Strict Career-Only Topic Guardrail
// Permits BOTH personalized resume questions AND broad/general career questions
// (career transitions, AI impact on jobs, upskilling, layoffs, burnout, salaries, workplace,
// certifications, freelancing, leadership, etc.), while warmly declining unrelated topics.
const CAREER_TOPIC_RE = /\b(career|careers|job|jobs|work|workplace|role|roles|position|positions|hiring|hire|recruiter|recruiting|resume|cv|cover letter|ats|interview|interviews|salary|salaries|pay|compensation|negotiate|negotiation|offer|offers|raise|promotion|layoff|laid off|unemployed|unemployment|employment|burnout|burnt out|burned out|exhausted|drained|stress|stressed|pivot|pivoting|transition|transitioning|switch|switching|field|fields|industry|industries|profession|professions|upskill|upskilling|reskill|certification|certifications|certificate|degree|masters|mba|bootcamp|course|courses|skill|skills|transferable|portfolio|linkedin|networking|referral|referrals|manager|boss|coworker|coworkers|colleague|team|corporate|startup|remote|hybrid|onsite|freelance|freelancing|consulting|consultant|contractor|side hustle|business|founder|entrepreneur|ai|artificial intelligence|automation|automate|automating|replace|replacing|future of work|market|economy|economic|roadmap|plan|5-year|90-day|gap|career gap|mentor|coach|coaching|product|engineering|software|data|analytics|marketing|sales|finance|accounting|healthcare|nursing|clinical|cybersecurity|legal|paralegal|hr|human resources|operations|supply chain|design|ux|ui|teaching|education|trades|electrician|compliance|governance|project management|program management|proposal|customer success|support|admin|assistant|writing|copywriting|biotech|pharma)\b/i;

const CLEARLY_OFF_TOPIC_RE = /\b(recipe|recipes|bake|baking|cook|cooking|ingredients|cake|pasta|pizza|dinner|breakfast|cocktail|calorie|diet|workout|weight loss|movie|movies|netflix|tv show|celebrity|gossip|kardashian|taylor swift|horoscope|astrology|zodiac|tarot|dating|boyfriend|girlfriend|tinder|hinge|breakup|marriage advice|football|basketball|nfl|nba|mlb|soccer|world cup|super bowl|weather|forecast|temperature|flight|hotel|vacation|itinerary|tourist|video game|minecraft|fortnite|pokemon|crypto|bitcoin|dogecoin|stock pick|buy tesla|president|election|democrat|republican|politics|symptom|symptoms|diagnosis|medication|prescription|headache|rash|write me a poem|tell me a joke|riddle|trivia|capital of|translate this|solve this integral|homework)\b/i;

const SHORT_GREETING_OR_FOLLOWUP_RE = /^(hi|hey|hello|good morning|good afternoon|good evening|thanks|thank you|ok|okay|yes|no|tell me more|expand on that|go deeper|what else|what next|help|i need help|where do i start|i feel overwhelmed|i am exhausted|im exhausted|i'm exhausted|im so tired|i'm so tired)[!.?\s]*$/i;

export function isCareerRelatedQuestion(question = '') {
  const clean = String(question || '').trim();
  if (!clean) return false;
  if (SHORT_GREETING_OR_FOLLOWUP_RE.test(clean)) return true;

  const hasCareerSignal = CAREER_TOPIC_RE.test(clean);
  const hasOffTopicSignal = CLEARLY_OFF_TOPIC_RE.test(clean);

  // If it clearly mentions off-topic subjects without career framing (e.g., "give me a chocolate cake recipe"), block it.
  if (hasOffTopicSignal && !hasCareerSignal) return false;
  // If it explicitly matches career/work/AI-transition vocabulary, allow it.
  if (hasCareerSignal) return true;
  // For ambiguous short phrasing that mentions neither (e.g., "how tall is the Eiffel Tower?"), block off-topic trivia.
  return false;
}

export const OFF_TOPIC_BOUNDARY_REPLY =
  'I would love to chat, though I am strictly your dedicated career strategist inside StrateGia. I focus exclusively on career transitions, how AI is changing industries, job searching, resumes, interviews, salaries, upskilling, and easing job-search burnout. Ask me anything about your career or what fields to explore next, and I am right here for you.';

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
  const tier = score >= 85 ? 'High AI Resilience' : score >= 75 ? 'Strong Human Moat' : 'Evolving · Upskill Recommended';
  return {
    ...base,
    resilienceScore: score,
    tier,
  };
}

// Step 1: Gia's Resume Leverage Audit
export function buildResumeLeverageAudit(resume) {
  const allFacts = (resume?.experience || []).flatMap((r) =>
    (r.facts || []).map((f) => ({ id: f.id, text: f.text, role: r.role, company: r.company }))
  );
  const findings = [];

  const withMetricFacts = allFacts.filter((f) => METRIC_REGEX.test(f.text));
  const noMetricFacts = allFacts.filter((f) => !METRIC_REGEX.test(f.text));
  if (allFacts.length === 0 || withMetricFacts.length === 0 || noMetricFacts.length > Math.floor(allFacts.length * 0.55)) {
    findings.push({
      severity: 'high',
      category: 'Undersold Impact (Add Numbers)',
      title: `${noMetricFacts.length} of ${allFacts.length} bullet${allFacts.length === 1 ? '' : 's'} ${noMetricFacts.length === 1 ? 'has' : 'have'} no concrete numbers or scale yet`,
      detail: `Recruiters scan for scope in 6 seconds. Add truthful scale in your "Unlisted Wins" box (team size, revenue, projects per quarter, hours saved, or on-time rate) for facts like ${noMetricFacts.slice(0, 3).map((x) => x.id).join(', ') || 'your recent roles'}.`,
    });
  } else {
    findings.push({
      severity: 'good',
      category: 'Strong Quantified Proof',
      title: `${withMetricFacts.length} of ${allFacts.length} bullet${allFacts.length === 1 ? '' : 's'} already carry concrete metrics`,
      detail: 'Your resume gives hiring managers tangible proof of scale. StrateGia locks these exact figures so AI never alters or invents them.',
    });
  }

  const weakOpeners = allFacts.filter((f) =>
    /^(working|responsible for|helped|assisted|duties included|tasked with|participated in)\b/i.test(f.text.trim())
  );
  if (weakOpeners.length) {
    findings.push({
      severity: 'medium',
      category: 'Passive Openers Underselling Ownership',
      title: `${weakOpeners.length} bullet${weakOpeners.length > 1 ? 's' : ''} start with soft phrasing ("Working...", "Responsible for...", "Assisted...")`,
      detail: `Fact${weakOpeners.length > 1 ? 's' : ''} ${weakOpeners.slice(0, 3).map((x) => x.id).join(', ')} will automatically be upgraded to crisp, action-verb-first executive language in Step 4 without changing your real facts.`,
    });
  }

  const ultraShort = allFacts.filter((f) => f.text.trim().split(/\s+/).length < 7);
  if (ultraShort.length) {
    findings.push({
      severity: 'medium',
      category: 'Brief Bullets Missing Outcome Context',
      title: `${ultraShort.length} short bullet${ultraShort.length > 1 ? 's' : ''} could show more scope`,
      detail: `Look at ${ultraShort.slice(0, 3).map((x) => x.id).join(', ')}: adding one short clause about who benefited or what system you supported lifts ATS match scores immediately.`,
    });
  }

  const skillCount = (resume?.technicalProficiencies || []).length + (resume?.coreCompetencies || []).length;
  if (skillCount < 8) {
    findings.push({
      severity: 'medium',
      category: 'Thin ATS Keyword Bank',
      title: `Only ${skillCount} verified skill${skillCount === 1 ? '' : 's'} currently listed`,
      detail: 'Add every real tool, platform, certification, and methodology you genuinely use under Technical & Domain Skills below so Step 3 matches more 80%+ roles.',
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
    id: 'ai-other-careers',
    label: 'What careers should I transition to if AI changes my role?',
    prompt: 'What other careers should I consider transitioning to if AI automates parts of my work over the next 5 years?',
  },
  {
    id: 'burned-out-plan',
    label: 'I am mentally drained — give me a calm weekly plan',
    prompt: 'I am mentally too drained to apply to dozens of jobs. Give me a calm, low-stress, high-converting weekly plan.',
  },
  {
    id: 'ai-5yr',
    label: 'How is AI changing my field over 5 years?',
    prompt: 'How is AI changing the nature of my field, and how should I prepare to excel over the next 5 years?',
  },
  {
    id: 'fast-certs',
    label: 'High-ROI careers & certs without going back to school',
    prompt: 'What high-growth, AI-resilient careers can someone pivot into using short certifications without going back for a 4-year degree?',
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

  if (/\b(other careers|transition|transitioning|switch|switching|automate|automates|replace|future[- ]proof|safe from ai|certifications?|without going back to school)\b/i.test(qLow)) {
    const p1 = pivots[0]?.title || 'AI Operations & Workflow Manager';
    const p2 = pivots[1]?.title || 'Customer Implementation & Enablement Lead';
    reply =
      `Great question, and you are smart to think ahead. When AI automates routine drafting, data cleanup, or basic scheduling, hiring demand shifts sharply toward roles anchored in human accountability, regulatory trust, complex judgment, and messy real-world coordination.\n\n` +
      `Here are four high-growth, AI-resilient career tracks worth considering (both generally and paired with your ${domain.label} background):\n` +
      `1. AI Governance, Compliance & Risk Operations (90+ AI resilience): Organizations urgently need humans to audit AI outputs, manage privacy/regulatory frameworks, and verify quality.\n` +
      `2. Healthcare & Clinical Operations / Health-Tech Implementation (92+ AI resilience): High human trust, strict regulatory oversight, and strong 5-year job growth without requiring a medical degree.\n` +
      `3. Revenue Operations, Implementation & Enterprise Customer Success (86+ AI resilience): Translating complex client needs into working systems requires empathy and cross-team ownership.\n` +
      `4. Your closest personalized bridges: ${p1} and ${p2}, where your verified strengths (${meta.topSkills.slice(0, 3).join(', ') || 'stakeholder coordination'}) already cover most of the job description.`;

    strategyCard = {
      id: `card-${Date.now()}`,
      type: 'AI-Resilient Career Transition Map',
      title: `Top AI-Resilient Careers to Consider (${meta.firstName})`,
      createdAt: new Date().toISOString(),
      horizon: '2026–2031 Outlook',
      aiResilienceScore: 91,
      milestones: [
        { phase: 'Track 1 · AI Governance & Quality Ops', focus: 'High demand across enterprise & federal teams; bridge with short NIST AI RMF / compliance micro-credentials.' },
        { phase: 'Track 2 · Healthcare & Regulated Ops', focus: 'Strong growth (+16% 5-yr outlook) where human accountability and stakeholder trust cannot be automated.' },
        { phase: `Track 3 · Your Fastest Bridge (${p1})`, focus: `Uses your real ${domain.label} skills immediately so you can transition without starting from zero.` },
      ],
    };
  } else if (/drained|burnout|burnt out|burned out|exhausted|overwhelmed|tired|stress|unemployed|3\+ months|battle plan|weekly/i.test(qLow)) {
    reply =
      `Take a real breath first. When job searching leaves you mentally too drained to even think, the answer is NEVER to push harder for 6 hours a day. It is to cut 80% of the noise and let StrateGia carry the repetitive work for you.\n\n` +
      `Here is a calm, low-stress weekly rhythm built for tired brains:\n` +
      `1. Cap job-search time at 45–60 minutes per day, 4 days a week. Protect your evenings and weekends without guilt.\n` +
      `2. Ignore giant 200-job feeds. Open Step 3, filter to 80%+ matches posted in the last 14 days, and queue just 2 strong roles per session.\n` +
      `3. Let Step 4 and Step 5 handle the writing: review the truth-locked bullets in 3 minutes, download your clean PDF, copy the 4-sentence hiring-manager note in Step 6, and close your laptop.\n` +
      `4. You already have ${meta.yearsLabel} of real proof as ${meta.primaryRole}. Quality beats frantic volume every single time.`;

    strategyCard = {
      id: `card-${Date.now()}`,
      type: 'Calm Low-Stress Weekly Plan',
      title: `Anti-Burnout 60-Min/Day Career Relief Plan (${meta.firstName})`,
      createdAt: new Date().toISOString(),
      horizon: 'Weekly Rhythm',
      aiResilienceScore: resilience.resilienceScore,
      milestones: [
        { phase: 'Mon & Tue · 45 Min Precision Queue', focus: `Let StrateGia score live postings and shortlist 2 roles scoring 80%+ across ${strengths.bestFitTitles[0]?.title || meta.primaryRole}.` },
        { phase: 'Wed & Thu · 45 Min Tailored Packets', focus: 'Approve truth-locked bullets, export clean PDFs, send 2 warm 4-sentence hiring-manager notes, then step away.' },
        { phase: 'Fri · Rest & 20-Min Confidence Check', focus: `Update your calm tracker in Step 7 and spend 20 minutes practicing one interview story or exploring ${pivots[0]?.title || 'a future pivot'}.` },
      ],
    };
  } else if (/compare|pivot|transition\s+(?:from|into|to)/i.test(qLow)) {
    const p1 = pivots[0] || { title: 'Operations & Enablement Manager', salaryBand: '$115k - $150k', why: 'Direct transferable fit.' };
    const p2 = pivots[1] || { title: 'Program Delivery Lead', salaryBand: '$120k - $155k', why: 'Strong execution overlap.' };
    const r1 = getCareerAiResilience(domain.secondary || 'productOps', p1.title);
    const r2 = getCareerAiResilience(domain.primary, p2.title);
    const intoMatch = String(question || '').match(/\b(?:into|to)\s+([a-zA-Z0-9&/\s-]{3,50}?)(?:\?|\.|,|$)/i);
    const requestedTarget = intoMatch ? intoMatch[1].trim() : '';
    const outlookClean = String(resilience.growthOutlook || '').replace(/^\(|\)$/g, '');
    const skillsLabel = meta.topSkills.slice(0, 4).join(', ') || 'team leadership, P&L execution, and operational delivery';
    reply =
      (requestedTarget
        ? `Here is a concrete roadmap to pivot from ${meta.primaryRole} into ${requestedTarget} using your real ${meta.yearsLabel} track record:\n\n` +
          `1. Translate your operational proof into ${requestedTarget} language: highlight budget/P&L scale, headcount leadership, process audits, and measurable efficiency gains (${skillsLabel}).\n` +
          `2. Target bridge titles first — such as ${p1.title} (${p1.salaryBand}) or ${p2.title} (${p2.salaryBand}) — where hiring managers actively recruit proven operators.\n` +
          `3. Use Step 4's Relevant Experience panel to spotlight any corporate cross-functional projects, SOP rollouts, or analytics reporting you already led.\n\n`
        : `Let's compare your core track against your top two realistic pivot paths based strictly on your ${meta.yearsLabel} background:\n\n`) +
      `• Current Core Track (${meta.primaryRole}): AI Resilience ${resilience.resilienceScore}/100 · ${outlookClean}. Fastest time-to-offer because recruiters immediately recognize your title and strengths (${skillsLabel}).\n` +
      `• Pivot Option 1 (${p1.title}, ${p1.salaryBand}): AI Resilience ${r1.resilienceScore}/100. ${p1.why}\n` +
      `• Pivot Option 2 (${p2.title}, ${p2.salaryBand}): AI Resilience ${r2.resilienceScore}/100. ${p2.why}\n\n` +
      `My calm recommendation: run a 70/30 split — 70% into high-match roles for interview speed, and 30% into ${requestedTarget || p1.title} for long-term upside.`;

    strategyCard = {
      id: `card-${Date.now()}`,
      type: requestedTarget ? `Pivot Roadmap → ${requestedTarget}` : 'Career Comparison Matrix',
      title: requestedTarget ? `${meta.primaryRole} → ${requestedTarget} Pivot Plan` : `Core Track vs. Top 2 Pivots (${meta.firstName})`,
      createdAt: new Date().toISOString(),
      horizon: '2026–2031 Outlook',
      aiResilienceScore: Math.max(resilience.resilienceScore, r1.resilienceScore),
      milestones: [
        { phase: `Core: ${meta.primaryRole}`, focus: `AI Resilience ${resilience.resilienceScore}/100 · ${outlookClean} · Fastest interview velocity.` },
        { phase: `Bridge 1: ${p1.title}`, focus: `Band ${p1.salaryBand} · AI Resilience ${r1.resilienceScore}/100 · ${p1.why}` },
        { phase: `Bridge 2: ${p2.title}`, focus: `Band ${p2.salaryBand} · AI Resilience ${r2.resilienceScore}/100 · ${p2.why}` },
      ],
    };
  } else if (/^(hi|hey|hello|good morning|good afternoon|good evening|help|where do i start)/i.test(qLow)) {
    reply =
      `Hi ${meta.firstName}, take a breath. You do not have to figure out your whole career in one sitting.\n\n` +
      `You can ask me general career questions (like which careers are thriving alongside AI, how to pivot without another degree, or how to negotiate pay) OR resume-specific questions grounded in your ${domain.label} background. Tell me what is weighing on you most today and we will break it into one calm next step.`;
  } else {
    const outlookClean = String(resilience.growthOutlook || '').replace(/^\(|\)$/g, '');
    reply =
      `Here is a calm, clear 2026–2031 read grounded in labor-market shifts and your track in ${domain.label} (5-Year AI Resilience Score: ${resilience.resilienceScore}/100 · ${outlookClean}):\n\n` +
      `• What AI is automating fast: ${resilience.automatable}\n` +
      `• What makes humans irreplaceable (your moat): ${resilience.humanMoat}\n` +
      `• Your highest-ROI move right now: pair your verified strengths (${meta.topSkills.slice(0, 4).join(', ') || 'cross-functional execution'}) with ${resilience.upskillingLever}. Employers pay a premium for people who supervise AI workflows while owning stakeholder judgment and final accountability.`;

    strategyCard = {
      id: `card-${Date.now()}`,
      type: '5-Year Future-Proof Roadmap',
      title: `5-Year Career & AI Resilience Roadmap · ${domain.label}`,
      createdAt: new Date().toISOString(),
      horizon: '5 Years (2026–2031)',
      aiResilienceScore: resilience.resilienceScore,
      milestones: [
        { phase: 'Year 1 · Position & Land Calmly', focus: `Anchor your resume around human-judgment outcomes (${resilience.humanMoat.slice(0, 110)}) while targeting ${strengths.bestFitTitles.slice(0, 2).map((t) => t.title).join(' or ')}.` },
        { phase: 'Years 2–3 · AI Workflow Multiplier', focus: `Become the trusted owner of ${resilience.upskillingLever}, turning manual work into repeatable playbooks.` },
        { phase: 'Years 4–5 · Executive Scope & Upside', focus: `Step into strategic leadership or resilient pivots like ${pivots[0]?.title || 'Director of Operations'} where human judgment commands top pay.` },
      ],
    };
  }

  return {
    reply: scrubAiGiveaways(reply, false),
    strategyCard,
    grounded: false,
    groundingSources: [],
    blockedOffTopic: false,
    mode: 'Instant Labor-Economics Model',
  };
}

export async function askGiaStrategist({ question, resume, history = [], apiKey = '', model = 'gemini-3.5-flash-lite', uid = '' }) {
  const cleanQ = sanitizePromptInput(question).slice(0, 1200);

  // Strict Career-Only Guardrail (runs BEFORE any Gemini call so off-topic queries never burn quota)
  if (!isCareerRelatedQuestion(cleanQ)) {
    return {
      reply: OFF_TOPIC_BOUNDARY_REPLY,
      strategyCard: null,
      grounded: false,
      groundingSources: [],
      blockedOffTopic: true,
      mode: 'Career-Only Guardrail',
    };
  }

  if (!apiKey) {
    return buildDeterministicGiaResponse(cleanQ, resume);
  }

  const meta = getProfileMeta(resume);
  const strengths = buildDynamicStrengths(resume);
  const domain = strengths.domain;
  const resilience = getCareerAiResilience(domain.primary, meta.primaryRole);
  const recentHistory = (history || [])
    .slice(-4)
    .map((m) => `${m.role === 'user' ? 'User' : 'Gia'}: ${String(m.text || '').slice(0, 400)}`)
    .join('\n');

  const prompt = `You are Gia, the warm, calming, deeply empathetic executive Career Strategist and Labor Economist inside "StrateGia".
Your mission is to release job-search stress and give crystal-clear, practical guidance to people who may feel mentally drained.

SCOPE POLICY (CRITICAL):
- You answer BOTH general career questions (e.g., "what other careers should I consider transitioning to if AI automates X?", "what certifications pay well?", "how do I recover from job search burnout?") AND questions personalized to the user's resume below.
- You MUST strictly stay on career-related topics ONLY (careers, jobs, AI impact on work, transitions, resumes, interviews, layoffs, burnout/stress from work, salaries, upskilling, networking, freelancing, workplace strategy).
- If the user asks anything unrelated to careers (recipes, sports, dating, movies, medical advice, politics, unrelated trivia), warmly decline in 2 sentences and redirect back to career questions.

STRICT STYLE GUARDRAILS:
- NEVER use em-dashes (—). Use commas, colons, or crisp periods instead.
- NEVER use AI clichés: delve, spearheaded, tapestry, testament, leverage, synergy, dynamic, thrilled, orchestrated, pioneered, results-driven, cutting-edge, fostered, landscape, beacon, unwavering.
- NEVER invent fake experience not in the user's profile below. If they ask a general career question, answer it broadly AND briefly note how it connects to their background when helpful.

USER RESUME CONTEXT (for personalization when relevant):
- Name: ${meta.firstName} (${meta.yearsLabel}, Seniority: ${domain.seniority})
- Primary Field: ${domain.label} (5-Yr AI Resilience Baseline: ${resilience.resilienceScore}/100)
- Most Recent Role: ${meta.primaryRole} at ${meta.primaryEmployer}
- Skills: ${meta.allSkills.slice(0, 14).join(', ')}
- Certifications: ${meta.certShort || 'None listed'}
- Top Pivot Candidates: ${(strengths.hiddenHighMatchRoles || []).slice(0, 3).map((r) => `${r.title} (${r.salaryBand})`).join('; ')}

RECENT CONVERSATION:
${recentHistory || 'First turn'}

USER QUESTION:
${cleanQ}

Return ONLY valid JSON (no markdown fences) with this exact structure:
{
  "reply": "Warm, calming, concrete coaching answer in 2-4 crisp short paragraphs or bullet points (140-260 words, zero em-dashes, zero banned words).",
  "strategyCard": {
    "type": "5-Year Future-Proof Roadmap" or "AI Career Transition Map" or "Calm Weekly Plan" or "Career Strategy Brief",
    "title": "Short specific title",
    "horizon": "5 Years (2026-2031)" or "90 Days",
    "aiResilienceScore": ${resilience.resilienceScore},
    "milestones": [
      {"phase": "Step 1 label", "focus": "Specific actionable guidance"},
      {"phase": "Step 2 label", "focus": "Specific actionable guidance"},
      {"phase": "Step 3 label", "focus": "Specific actionable guidance"}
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
      blockedOffTopic: false,
      mode: `Gemini (${res.modelUsed})${res.grounded ? ' · Live Web Grounded' : ''}`,
    };
  } catch (err) {
    if (err?.code === 'DAILY_QUOTA_EXCEEDED') throw err;
    return buildDeterministicGiaResponse(cleanQ, resume);
  }
}

// Step 3: "Ask Gia: Why Am I Qualified?" Animated Coach Pop-In on Every Job Card
export async function explainJobQualificationWithGia({ job, resume, apiKey = '', model = DEFAULT_GEMINI_MODEL, uid = '' }) {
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
      `In your tailored summary and top two bullets, lead with your verified wins in ${matched.slice(0, 3).join(', ') || meta.topSkills.slice(0, 3).join(', ')}. ${job.roleType === 'Career Pivot' ? 'Frame this openly as a natural transferable expansion rather than a cold jump.' : 'Mirror their exact workflow vocabulary without adding anything you have not done.'}`,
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

  const prompt = `You are Gia, a warm, calm executive career coach inside StrateGia explaining to ${meta.firstName} why they are genuinely qualified for "${job.title}" at "${job.company}" (Match Score: ${job.score}%).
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
