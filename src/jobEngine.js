// Universal Truth-Locked Qualification Matcher, Dynamic Strengths Diagnosis,
// Anti-AI Scrubber, Live Job Fetcher & STAR Interview Cheat Sheet Engine.
// Works dynamically for ANY uploaded resume in ANY industry — zero hardcoded candidate data.
import { sanitizeUrl } from './urlUtils.js';
import {
  isCurrentRole,
  normalizeBulletEditorial,
  diversifyRoleOpeners,
  auditResumeEditorial,
} from './editorialEngine.js';

export const BANNED_AI_WORDS = [
  'delve',
  'spearheaded',
  'spearhead',
  'tapestry',
  'testament',
  'leverage',
  'leveraged',
  'leveraging',
  'synergy',
  'dynamic',
  'thrilled',
  'orchestrated',
  'orchestrate',
  'pioneered',
  'pioneer',
  'results-driven',
  'cutting-edge',
  'fostered',
  'foster',
  'landscape',
  'beacon',
  'unwavering',
];

const REPLACEMENT_RULES = [
  [/\bresults-driven\b/gi, 'experienced'],
  [/\bcutting-edge\b/gi, 'modern'],
  [/\bspearheaded\b/gi, 'led'],
  [/\bspearhead(?:s|ing)?\b/gi, 'lead'],
  [/\bleveraged\b/gi, 'used'],
  [/\bleveraging\b/gi, 'using'],
  [/\bleverage(?:s)?\b/gi, 'use'],
  [/\borchestrated\b/gi, 'coordinated'],
  [/\borchestrate(?:s|ing)?\b/gi, 'coordinate'],
  [/\bpioneered\b/gi, 'built'],
  [/\bpioneer(?:s|ing)?\b/gi, 'build'],
  [/\bfostered\b/gi, 'built'],
  [/\bfoster(?:s|ing)?\b/gi, 'build'],
  [/\bdelve(?:d|s|ing)?\b/gi, 'dig into'],
  [/\btapestry\b/gi, 'mix'],
  [/\btestament\b/gi, 'proof'],
  [/\bsynergy\b/gi, 'alignment'],
  [/\bdynamic\b/gi, 'evolving'],
  [/\bthrilled\b/gi, 'glad'],
  [/\blandscape\b/gi, 'environment'],
  [/\bbeacon\b/gi, 'example'],
  [/\bunwavering\b/gi, 'steady'],
];

const BANNED_REGEX = new RegExp(`\\b(${BANNED_AI_WORDS.join('|')})\\b`, 'gi');

export function scrubAiGiveaways(text, isBullet = false) {
  let out = String(text || '');
  for (const [rx, rep] of REPLACEMENT_RULES) {
    out = out.replace(rx, (m) => (m[0] === m[0].toUpperCase() ? rep[0].toUpperCase() + rep.slice(1) : rep));
  }
  out = out.replace(/\s*\u2014\s*/g, ', ');
  out = out.replace(/\s*--\s*/g, ', ');
  if (isBullet) {
    out = out.replace(/\s*;\s*/g, ', ');
  }
  return out
    .replace(/,\s*,/g, ',')
    .replace(/\s+,/g, ',')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function auditHumanTone(texts, bulletTexts = []) {
  const combined = [...texts, ...bulletTexts].filter(Boolean).join('\n');
  const bannedFound = [...new Set((combined.match(BANNED_REGEX) || []).map((w) => w.toLowerCase()))];
  const emDashCount = (combined.match(/\u2014/g) || []).length;
  const bulletSemicolons = bulletTexts.reduce((sum, b) => sum + ((String(b || '').match(/;/g) || []).length), 0);
  return {
    bannedFound,
    emDashCount,
    bulletSemicolons,
    passed: bannedFound.length === 0 && emDashCount === 0 && bulletSemicolons === 0,
  };
}

// Broad multi-industry skill vocabulary for transparent hard-skill extraction
export const SKILL_VOCAB = [
  // Product, Program, Agile & Operations
  'Product Operations', 'Program Management', 'Project Management', 'Product Management', 'Product Owner',
  'Launch Readiness', 'Roadmapping', 'Agile', 'Scrum', 'Kanban', 'Waterfall', 'Jira', 'Confluence',
  'Productboard', 'Asana', 'Linear', 'Notion', 'Smartsheet', 'RACI', 'UAT', 'QA', 'Change Management',
  'Stakeholder Management', 'Business Analysis', 'Requirements Gathering', 'Process Mapping',
  'Workflow Automation', 'User Adoption', 'Enablement', 'Training', 'Onboarding', 'Operations',
  'Vendor Management', 'Cross-Functional Leadership', 'PMP', 'CSM', 'CSPO', 'Six Sigma',
  // Data, Analytics & BI
  'SQL', 'Tableau', 'Power BI', 'Looker', 'Splunk', 'Excel', 'Google Analytics', 'A/B Testing',
  'KPI Dashboards', 'Reporting', 'Data Visualization', 'Data Analysis', 'Snowflake', 'dbt',
  'BigQuery', 'Redshift', 'Oracle', 'DB2', 'PostgreSQL', 'MySQL', 'MongoDB', 'ETL', 'Spark',
  // Software Engineering & Cloud
  'Python', 'JavaScript', 'TypeScript', 'React', 'Next.js', 'Vue', 'Angular', 'Node.js', 'Java',
  'C#', 'C++', 'Go', 'Rust', 'Ruby', 'Swift', 'Kotlin', 'HTML', 'CSS', 'REST API', 'GraphQL',
  'AWS', 'Azure', 'GCP', 'Docker', 'Kubernetes', 'Terraform', 'CI/CD', 'Git', 'Linux',
  'Machine Learning', 'AI', 'LLM', 'Microservices', 'System Design', 'API Integration', 'Cybersecurity',
  // CRM, GTM, Marketing, Sales & Customer Success
  'Salesforce', 'HubSpot', 'Marketo', 'Gainsight', 'Zendesk', 'ServiceNow', 'CRM', 'Customer Success',
  'Account Management', 'Client Implementation', 'Solutions Consulting', 'RevOps', 'CPQ', 'B2B SaaS',
  'Go-To-Market', 'SEO', 'Content Strategy', 'Demand Generation', 'Paid Media', 'Lifecycle Marketing',
  'Email Marketing', 'Social Media', 'Brand Strategy', 'Copywriting', 'Market Research',
  // Design & Research
  'Figma', 'Sketch', 'Adobe Creative Suite', 'UX Research', 'UI Design', 'Wireframing',
  'Prototyping', 'Design Systems', 'User Testing', 'Accessibility', 'Mural', 'Miro',
  // Finance, HR, Legal, Healthcare & Enterprise
  'Financial Modeling', 'FP&A', 'Budgeting', 'Forecasting', 'Accounting', 'GAAP', 'Audit',
  'Compliance', 'Risk Management', 'Financial Services', 'FinTech', 'Mortgage', 'Banking',
  'SAP', 'NetSuite', 'Workday', 'SharePoint', 'Microsoft Office', 'Supply Chain', 'Procurement',
  'Recruiting', 'Talent Acquisition', 'HRIS', 'People Operations', 'HIPAA', 'Healthcare', 'Epic', 'EHR',
  'Apex', 'Lightning Web Components', 'MuleSoft', 'Embedded Systems', 'RTOS',
];

function escapeRx(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function hasSkillInText(textLower, skill) {
  const k = skill.toLowerCase();
  if (k.length <= 3 || ['java', 'go', 'ai', 'qa', 'uat', 'sql', 'crm', 'seo', 'ehr', 'etl', 'gcp', 'aws', 'sap', 'cpq', 'pmp', 'csm', 'git', 'css', 'llm'].includes(k)) {
    if (k === 'java') return /\bjava\b(?!script)/i.test(textLower);
    if (k === 'go') return /\b(golang|go programming|go\/)\b/i.test(textLower);
    if (k === 'ai') return /\b(ai|artificial intelligence|generative ai)\b/i.test(textLower);
    if (k === 'qa') return /\b(qa|quality assurance)\b/i.test(textLower);
    if (k === 'uat') return /\b(uat|user acceptance testing)\b/i.test(textLower);
    if (k === 'c++') return /c\+\+/i.test(textLower);
    if (k === 'c#') return /c#/i.test(textLower);
    return new RegExp(`\\b${escapeRx(k)}\\b`, 'i').test(textLower);
  }
  return textLower.includes(k);
}

export function extractResumeSkillSet(resume) {
  const bag = [
    resume?.summary || '',
    resume?.contact?.headline || '',
    ...(resume?.certifications || []),
    ...(resume?.coreCompetencies || []),
    ...(resume?.technicalProficiencies || []),
    resume?.unlistedNotes || '',
    ...(resume?.experience || []).flatMap((r) => [r.role, r.company, ...(r.facts || []).map((f) => f.text)]),
  ]
    .join(' ')
    .toLowerCase();

  const matched = new Set();
  for (const sk of SKILL_VOCAB) {
    if (hasSkillInText(bag, sk)) matched.add(sk);
  }
  // Also include user's own explicit skills verbatim
  for (const raw of [...(resume?.technicalProficiencies || []), ...(resume?.coreCompetencies || [])]) {
    const clean = String(raw || '').trim();
    if (clean.length >= 2 && clean.length <= 40) matched.add(clean);
  }
  return matched;
}

export function getProfileMeta(resume) {
  const fullName = (resume?.contact?.fullName || 'Your Name').trim();
  const firstName = (resume?.contact?.firstName || fullName.split(/\s+/)[0] || 'You').trim();
  const primaryRole = resume?.experience?.[0]?.role || resume?.contact?.headline || 'Professional';
  const primaryEmployer = resume?.experience?.[0]?.company || 'previous organizations';
  const location = (resume?.contact?.location || '').trim();
  const certs = resume?.certifications || [];
  const certShort = certs.length ? certs.join(', ') : '';
  const locTokens = [location, resume?.experience?.[0]?.location || '']
    .join(' ')
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((w) => w.length >= 3);

  // Estimate years of experience from dates
  const years = (resume?.experience || [])
    .flatMap((r) => (String(r.dates || '').match(/\b(19|20)\d{2}\b/g) || []).map(Number));
  const minYr = years.length ? Math.min(...years) : null;
  const maxYr = years.length ? Math.max(...years, ...(resume?.experience || []).some((r) => /present|current/i.test(r.dates || '')) ? [new Date().getFullYear()] : []) : null;
  const yearsCount = minYr && maxYr && maxYr > minYr ? Math.min(30, maxYr - minYr) : Math.max(2, (resume?.experience || []).length * 2);
  const yearsLabel = `${yearsCount}+ years`;

  const allSkills = [...new Set([...(resume?.technicalProficiencies || []), ...(resume?.coreCompetencies || [])])];
  const topSkills = allSkills.slice(0, 6);

  return {
    fullName,
    firstName,
    primaryRole,
    primaryEmployer,
    location,
    certs,
    certShort,
    locTokens,
    yearsCount,
    yearsLabel,
    topSkills,
    allSkills,
  };
}

// Dynamic Strengths, Best-Fit Titles & Hidden High-Match Roles computed from ANY uploaded resume!
export function buildDynamicStrengths(resume) {
  const meta = getProfileMeta(resume);
  const allFacts = (resume?.experience || []).flatMap((r) =>
    (r.facts || []).map((f) => ({ id: f.id, text: f.text, role: r.role, company: r.company }))
  );
  const skills = extractResumeSkillSet(resume);
  const fullText = [
    resume?.summary || '',
    meta.primaryRole,
    ...meta.allSkills,
    ...allFacts.map((f) => f.text),
  ]
    .join(' ')
    .toLowerCase();

  const pickEvidence = (rx, fallbackStart = 0) => {
    const hits = allFacts.filter((f) => rx.test(f.text)).slice(0, 4).map((f) => f.id);
    if (hits.length) return hits;
    return allFacts.slice(fallbackStart, fallbackStart + 3).map((f) => f.id);
  };

  // Detect primary track dynamically
  const isEng = /(software engineer|developer|frontend|backend|full stack|devops|architect|react|typescript|kubernetes|microservices)/i.test(fullText);
  const isData = /(data scientist|data analyst|analytics|tableau|power bi|looker|snowflake|sql|machine learning|splunk)/i.test(fullText);
  const isProductOps = /(product operations|program manager|project manager|agile|scrum|jira|launch readiness|roadmap|product owner|raci)/i.test(fullText);
  const isMarketing = /(marketing|brand|seo|demand generation|content strategy|copywriting|campaigns|paid media|social media)/i.test(fullText);
  const isDesign = /(ux designer|product designer|figma|wirefram|prototyp|design system|user research)/i.test(fullText);
  const isFinance = /(financial modeling|fp&a|accounting|gaap|audit|budgeting|forecasting|fintech|banking|mortgage)/i.test(fullText);
  const isClient = /(salesforce|crm|customer success|client|implementation|account manager|onboarding|enablement|stakeholder|training)/i.test(fullText);

  const superpowers = [
    {
      title: isEng
        ? 'End-to-End Technical Delivery & Scalable Systems'
        : isMarketing
          ? 'Full-Funnel Campaign Execution & Brand Growth'
          : isDesign
            ? 'Human-Centered Product Design & Systems Thinking'
            : isFinance
              ? 'Structured Financial & Operational Decision Support'
              : 'Cross-Functional Execution & Structured Delivery',
      detail: `Across ${meta.yearsLabel} (including ${meta.primaryRole} at ${meta.primaryEmployer}), you turn complex priorities into repeatable execution plans and tangible outcomes.`,
      evidenceIds: pickEvidence(/led|managed|directed|built|delivered|launched|designed|owned/i, 0),
    },
    {
      title: isData
        ? 'Data-Driven Visibility, Dashboards & Root-Cause Insight'
        : 'Measurable Outcomes & Practical Problem Solving',
      detail: `You back decisions with real evidence${meta.topSkills.length ? ` using tools like ${meta.topSkills.slice(0, 4).join(', ')}` : ''}, helping teams spot bottlenecks early and improve reliability.`,
      evidenceIds: pickEvidence(/\d+%|sql|tableau|looker|power bi|splunk|dashboard|metric|kpi|analy|root-cause|reduc|cut|sav/i, 1),
    },
    {
      title: isClient
        ? 'Stakeholder Alignment, Client Trust & Smooth Adoption'
        : 'Clear Communication & Cross-Team Collaboration',
      detail: 'You bridge different teams smoothly—translating needs into clear requirements, documentation, workshops, or playbooks that people actually adopt.',
      evidenceIds: pickEvidence(/stakeholder|client|partner|collaborat|workshop|training|onboard|cross-functional|enablement|adopt/i, 2),
    },
    {
      title: meta.certs.length
        ? `Verified Credentials & Process Craft (${meta.certs.slice(0, 2).join(' · ')})`
        : 'Process Improvement & Operational Efficiency',
      detail: meta.certs.length
        ? `Backed by ${meta.certShort}, you bring disciplined methods and clean handoffs that reduce friction across teams.`
        : 'You simplify manual or messy workflows into clean, dependable processes that save teammates time every week.',
      evidenceIds: pickEvidence(/automat|streamlin|standardiz|process|workflow|raci|document|playbook|hygiene|govern/i, 3),
    },
  ];

  // Build Best-Fit Target Titles dynamically from their actual role + skills
  const recentRoles = [...new Set((resume?.experience || []).map((r) => r.role).filter(Boolean))];
  const bestFitTitles = [];
  if (recentRoles[0]) {
    bestFitTitles.push({
      title: recentRoles[0],
      salaryBand: 'Direct Seniority Match',
      why: `Directly mirrors your most recent scope at ${meta.primaryEmployer} (${meta.yearsLabel} overall track record).`,
    });
  }
  if (isProductOps) {
    bestFitTitles.push(
      { title: 'Senior Product Operations Manager', salaryBand: '$125k - $165k', why: 'Matches your cross-functional planning, launch readiness, Agile workflows, and KPI tracking.' },
      { title: 'Technical Program Manager / Agile Delivery Lead', salaryBand: '$130k - $170k', why: 'Aligns with your end-to-end release coordination, risk/RACI governance, and multi-team delivery.' }
    );
  }
  if (isEng) {
    bestFitTitles.push(
      { title: 'Senior Software Engineer / Full-Stack Engineer', salaryBand: '$140k - $185k', why: 'Direct match to your hands-on production engineering, system architecture, and code delivery.' },
      { title: 'Solutions Engineer / Forward-Deployed Engineer', salaryBand: '$135k - $175k', why: 'Combines your technical build skills with direct stakeholder and customer problem-solving.' }
    );
  }
  if (isData) {
    bestFitTitles.push(
      { title: 'Senior Business Intelligence / Analytics Manager', salaryBand: '$120k - $158k', why: 'Matches your SQL, executive dashboarding, KPI reporting, and insight-to-action track record.' }
    );
  }
  if (isMarketing) {
    bestFitTitles.push(
      { title: 'Senior Growth / Lifecycle Marketing Manager', salaryBand: '$115k - $155k', why: 'Aligns with your campaign execution, messaging clarity, and funnel performance ownership.' }
    );
  }
  if (isDesign) {
    bestFitTitles.push(
      { title: 'Senior Product Designer / UX Lead', salaryBand: '$130k - $170k', why: 'Matches your end-to-end UX discovery, prototyping, and cross-functional product partnership.' }
    );
  }
  if (isFinance) {
    bestFitTitles.push(
      { title: 'Senior Financial / Strategic Operations Manager', salaryBand: '$120k - $160k', why: 'Directly connects your analytical rigor, modeling/reporting, and executive communication.' }
    );
  }
  if (isClient) {
    bestFitTitles.push(
      { title: 'Enterprise Client Implementation / Solutions Consultant', salaryBand: '$120k - $158k', why: 'Leverages your stakeholder advising, CRM/workflow setup, and user enablement experience.' }
    );
  }
  // Ensure at least 4 distinct best-fit titles
  const fallbackBest = [
    { title: 'Business Operations & Strategy Manager', salaryBand: '$120k - $155k', why: `Your ${meta.yearsLabel} connecting operational metrics, process improvement, and leadership priorities fit BizOps directly.` },
    { title: 'Senior Business Systems Analyst', salaryBand: '$115k - $148k', why: 'Strong fit for translating business needs into scalable workflows, documentation, and adoption.' },
    { title: 'Cross-Functional Project / Delivery Lead', salaryBand: '$118k - $152k', why: 'Aligns with your proven ability to keep multi-team initiatives organized and on schedule.' },
  ];
  for (const fb of fallbackBest) {
    if (bestFitTitles.length >= 4) break;
    if (!bestFitTitles.some((x) => x.title.toLowerCase() === fb.title.toLowerCase())) bestFitTitles.push(fb);
  }

  // Build Hidden High-Match Roles (adjacent & higher-paying transferable paths)
  const hiddenHighMatchRoles = [];
  if (isProductOps || isClient || isData) {
    hiddenHighMatchRoles.push(
      { title: 'Chief of Staff (Product / Operations / GTM)', salaryBand: '$140k - $180k', why: 'Executives hire Chiefs of Staff who already run quarterly planning, KPI dashboards, cross-team alignment, and crisp operational cadence.' },
      { title: 'Revenue Operations (RevOps) / Business Systems Lead', salaryBand: '$130k - $168k', why: 'Companies pay a premium for builders who connect CRM data, reporting dashboards, and manual workflow automation.' },
      { title: 'Customer Solutions Architect / Enterprise Onboarding Lead', salaryBand: '$130k - $165k', why: 'SaaS teams need trusted advisors who can translate business pain into configured solutions and smooth customer rollout.' },
      { title: 'Digital Transformation & Change Enablement Lead', salaryBand: '$125k - $160k', why: 'Your documentation, office hours, and cross-team rollout work directly match high-impact transformation leadership.' }
    );
  }
  if (isEng) {
    hiddenHighMatchRoles.unshift(
      { title: 'Developer Advocate / Technical Product Manager', salaryBand: '$145k - $185k', why: 'Engineers who communicate clearly with stakeholders and understand user workflows command top offers in TPM and DevRel.' }
    );
  }
  if (isMarketing) {
    hiddenHighMatchRoles.unshift(
      { title: 'Product Marketing Manager (PMM)', salaryBand: '$130k - $170k', why: 'Bridges product launches, customer insights, and sales enablement—often 15–25% higher comp than generalist marketing.' }
    );
  }
  if (isDesign) {
    hiddenHighMatchRoles.unshift(
      { title: 'Design Operations (DesignOps) / Product Strategy Lead', salaryBand: '$135k - $175k', why: 'Combines your design craft with scalable systems, research cadence, and cross-functional planning.' }
    );
  }

  return {
    superpowers: superpowers.slice(0, 4),
    bestFitTitles: bestFitTitles.slice(0, 4),
    hiddenHighMatchRoles: hiddenHighMatchRoles.slice(0, 4),
  };
}

// Dynamic Boolean Search Launchers tailored to ANY uploaded resume's titles, skills & location
export function buildDynamicLaunchers(resume) {
  const meta = getProfileMeta(resume);
  const strengths = buildDynamicStrengths(resume);
  const titles = strengths.bestFitTitles
    .slice(0, 3)
    .map((t) => t.title.split('/')[0].trim())
    .filter(Boolean);
  const skills = meta.topSkills.slice(0, 3);
  const titleBool = `(${titles.map((t) => `"${t}"`).join(' OR ')})`;
  const skillBool = skills.length ? ` AND (${skills.map((s) => `"${s}"`).join(' OR ')})` : '';
  const loc = meta.location || 'United States';

  return [
    {
      platform: 'LinkedIn Jobs',
      description: `${loc} & Remote roles matching ${titles.slice(0, 2).join(' & ')}`,
      url: `https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(titleBool + skillBool)}&location=${encodeURIComponent(loc)}`,
    },
    {
      platform: 'Indeed',
      description: `Direct openings near ${loc} aligned with ${skills.slice(0, 3).join(', ') || 'your top skills'}`,
      url: `https://www.indeed.com/jobs?q=${encodeURIComponent(titleBool + ' ' + skills.join(' '))}&l=${encodeURIComponent(loc)}`,
    },
    {
      platform: 'Greenhouse Boards',
      description: 'Direct company ATS postings via Google boolean search',
      url: `https://www.google.com/search?q=${encodeURIComponent(`site:boards.greenhouse.io ${titleBool} ${skills.slice(0, 2).map((s) => `"${s}"`).join(' ')} ("Remote" OR "${loc.split(',')[0]}")`)}`,
    },
    {
      platform: 'Lever Boards',
      description: 'Direct Lever ATS postings tailored to your extracted skills',
      url: `https://www.google.com/search?q=${encodeURIComponent(`site:jobs.lever.co ${titleBool} ${skills.slice(0, 2).map((s) => `"${s}"`).join(' ')}`)}`,
    },
  ];
}

// Generate personalized benchmark starter jobs when a user uploads their own resume
export function buildDynamicStarterJobs(resume) {
  const meta = getProfileMeta(resume);
  const strengths = buildDynamicStrengths(resume);
  const primaryTitle = strengths.bestFitTitles[0]?.title || meta.primaryRole;
  const hiddenTitle = strengths.hiddenHighMatchRoles[0]?.title || 'Operations & Strategy Lead';
  const s1 = meta.topSkills.slice(0, 5);
  const s2 = meta.topSkills.slice(1, 6);
  const loc = meta.location ? `${meta.location} (Hybrid / Remote)` : 'Remote (US)';

  return [
    {
      id: `bench-1-${Date.now()}`,
      source: 'Profile Match Benchmark (Paste Real Jobs Anytime)',
      company: 'Target Enterprise Co.',
      title: primaryTitle,
      location: loc,
      salary: strengths.bestFitTitles[0]?.salaryBand || 'Competitive Senior Band',
      applyUrl: buildDynamicLaunchers(resume)[0].url,
      description: `We are hiring a ${primaryTitle} to lead high-impact initiatives across cross-functional teams.\n\nKey Responsibilities:\n- Own end-to-end planning, execution, stakeholder alignment, and process improvement.\n- Deliver measurable outcomes using ${s1.join(', ') || 'modern operational tools'}.\n- Partner with leadership on reporting, enablement, and scalable workflows.\n\nQualifications:\n- ${Math.max(3, meta.yearsCount - 1)}+ years of relevant experience.\n- Hands-on fluency with ${s1.join(', ') || 'core domain tools'}${meta.certs.length ? ` (${meta.certs[0]} preferred)` : ''}.`,
    },
    {
      id: `bench-2-${Date.now()}`,
      source: 'Hidden High-Match Benchmark',
      company: 'Growth SaaS Partner',
      title: hiddenTitle,
      location: 'Remote (US)',
      salary: strengths.hiddenHighMatchRoles[0]?.salaryBand || 'Competitive Senior Band',
      applyUrl: buildDynamicLaunchers(resume)[2].url,
      description: `Seeking a ${hiddenTitle} to connect strategy, cross-functional operations, and measurable adoption.\n\nWhat You Will Do:\n- Translate leadership priorities into clear execution playbooks and KPI dashboards.\n- Collaborate across Product, Engineering, Operations, and Client teams using ${s2.join(', ') || 'analytics and workflow tools'}.\n- Drive continuous improvement, change management, and documentation.`,
    },
    {
      id: `bench-low-${Date.now()}`,
      source: 'Low-Match Filter Example',
      company: 'Apex Robotics Lab',
      title: 'Staff Embedded C++ Firmware Architect',
      location: 'On-site',
      salary: '$195,000 - $230,000',
      applyUrl: 'https://www.linkedin.com/jobs/',
      description: 'Seeking a hands-on Staff Embedded Systems Engineer designing real-time RTOS firmware in C++, Rust, Kubernetes edge clusters, and custom PCB bring-up.',
    },
  ];
}

export function scoreJobAgainstResume(job, resume) {
  const meta = getProfileMeta(resume);
  const resumeSkills = extractResumeSkillSet(resume);
  const jdText = `${job.title || ''} ${job.company || ''} ${job.description || ''}`;
  const jdLower = jdText.toLowerCase();

  const jdSkills = [];
  for (const sk of SKILL_VOCAB) {
    if (hasSkillInText(jdLower, sk)) jdSkills.push(sk);
  }
  // Also match candidate's own unique custom skills if they appear in the JD
  for (const sk of resumeSkills) {
    if (!jdSkills.some((x) => x.toLowerCase() === sk.toLowerCase()) && hasSkillInText(jdLower, sk)) {
      jdSkills.push(sk);
    }
  }

  const matchedSkills = jdSkills.filter((s) =>
    [...resumeSkills].some((rs) => rs.toLowerCase() === s.toLowerCase())
  );
  const missingSkills = jdSkills.filter(
    (s) => ![...resumeSkills].some((rs) => rs.toLowerCase() === s.toLowerCase())
  );

  // Score components: Hard Skills (55 pts) + Role/Title Alignment (25 pts) + Industry/Location Alignment (20 pts)
  const skillRatio = jdSkills.length ? matchedSkills.length / jdSkills.length : 0.6;
  const skillPoints = Math.round(Math.min(55, skillRatio * 58));

  const titleLower = (job.title || '').toLowerCase();
  const candidateTitleTokens = [
    meta.primaryRole,
    ...(resume?.experience || []).map((r) => r.role),
    ...(buildDynamicStrengths(resume).bestFitTitles || []).map((t) => t.title),
  ]
    .join(' ')
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((w) => w.length >= 4 && !['senior', 'lead', 'staff', 'principal', 'manager', 'associate', 'specialist', 'director'].includes(w));
  const uniqueTitleTokens = [...new Set(candidateTitleTokens)];
  const titleHits = uniqueTitleTokens.filter((tok) => titleLower.includes(tok)).length;

  let rolePoints = 11;
  if (titleHits >= 2) rolePoints = 25;
  else if (titleHits === 1) rolePoints = 20;
  else if (/(operations|analyst|manager|consultant|lead|strategy|program|product|engineer|designer|marketing)/i.test(titleLower) && matchedSkills.length >= 3) {
    rolePoints = 18;
  }
  if (/(embedded|firmware|registered nurse|surgeon|truck driver)/i.test(titleLower) && !/(embedded|firmware|nurse|clinical)/i.test(meta.primaryRole.toLowerCase())) {
    rolePoints = 5;
  }

  let industryPoints = 12;
  if (matchedSkills.length >= 4) industryPoints = 19;
  else if (matchedSkills.length >= 2) industryPoints = 16;
  const jobLocLower = `${job.location || ''} ${jdLower}`;
  if (jobLocLower.includes('remote') || meta.locTokens.some((tok) => jobLocLower.includes(tok))) {
    industryPoints = Math.min(20, industryPoints + 1);
  }

  const totalScore = Math.max(20, Math.min(98, skillPoints + rolePoints + industryPoints));

  const experienceAlignment =
    rolePoints >= 23
      ? `Strong Role & Scope Fit (${meta.yearsLabel} across ${meta.primaryRole} track)`
      : rolePoints >= 17
        ? 'Solid Transferable Fit (core skills and cross-functional experience transfer well)'
        : 'Stretch / Different Specialization (review missing technical requirements before applying)';

  const whyStrong = matchedSkills.length
    ? `Your background directly covers ${matchedSkills.slice(0, 6).join(', ')}${matchedSkills.length > 6 ? `, and ${matchedSkills.length - 6} more skills` : ''} requested in this posting${meta.certShort ? `, reinforced by ${meta.certShort}` : ''}.`
    : `Your ${meta.yearsLabel} of structured execution, stakeholder collaboration, and measurable delivery align well with this team's scope.`;

  const honestGaps = missingSkills.length
    ? `Not explicitly listed on your current resume: ${missingSkills.slice(0, 4).join(', ')}. Address these honestly by emphasizing related tools you picked up quickly (${meta.topSkills.slice(0, 4).join(', ') || 'your core stack'}).`
    : 'No major hard-skill gaps detected. Confirm compensation band and hybrid/remote expectations during the recruiter screen.';

  return {
    ...job,
    applyUrl: sanitizeUrl(job.applyUrl),
    score: totalScore,
    isTopQualified: totalScore >= 80,
    matchedSkills,
    missingSkills,
    jdSkills,
    experienceAlignment,
    whyStrong,
    honestGaps,
  };
}

// Live Public Job Fetcher dynamically parameterized to the uploaded resume's role keywords!
export async function fetchLivePublicJobs(resume) {
  const meta = getProfileMeta(resume);
  const searchTerm = (meta.primaryRole || 'operations')
    .replace(/\b(senior|sr\.?|lead|principal|staff|ii|iii|iv|associate)\b/gi, '')
    .split(/[|,/]/)[0]
    .trim()
    .slice(0, 40) || 'operations';

  const fetched = [];
  const errors = [];

  const queries = [
    {
      name: 'Remotive',
      fn: async () => {
        const res = await fetch(`https://remotive.com/api/remote-jobs?search=${encodeURIComponent(searchTerm)}&limit=12`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        return (data.jobs || []).slice(0, 8).map((j) => ({
          id: `remotive-${j.id}`,
          source: 'Live · Remotive API',
          company: j.company_name || 'Company',
          title: j.title || 'Role',
          location: j.candidate_required_location || 'Remote',
          salary: j.salary || 'Listed on posting',
          applyUrl: sanitizeUrl(j.url, 'https://remotive.com'),
          hiringContact: `Hiring Team at ${j.company_name || 'Company'}`,
          description: String(j.description || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 2400),
        }));
      },
    },
    {
      name: 'Arbeitnow',
      fn: async () => {
        const res = await fetch('https://www.arbeitnow.com/api/job-board-api');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        const kw = searchTerm.toLowerCase().split(/\s+/).filter((w) => w.length >= 4);
        return (data.data || [])
          .filter((j) => {
            const hay = `${j.title} ${j.description}`.toLowerCase();
            return kw.length ? kw.some((w) => hay.includes(w)) : true;
          })
          .slice(0, 6)
          .map((j, idx) => ({
            id: `arbeitnow-${j.slug || idx}`,
            source: 'Live · Arbeitnow API',
            company: j.company_name || 'Company',
            title: j.title || 'Role',
            location: j.location || (j.remote ? 'Remote' : 'Check posting'),
            salary: 'Check posting',
            applyUrl: sanitizeUrl(j.url, 'https://www.arbeitnow.com'),
            hiringContact: `Hiring Team at ${j.company_name || 'Company'}`,
            description: String(j.description || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 2400),
          }));
      },
    },
    {
      name: 'The Muse',
      fn: async () => {
        const res = await fetch('https://www.themuse.com/api/public/jobs?page=1');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        return (data.results || []).slice(0, 6).map((j) => ({
          id: `muse-${j.id}`,
          source: 'Live · The Muse API',
          company: j.company?.name || 'Company',
          title: j.name || 'Role',
          location: (j.locations || []).map((l) => l.name).join(', ') || 'US / Remote',
          salary: 'Check posting',
          applyUrl: sanitizeUrl(j.refs?.landing_page, 'https://www.themuse.com/jobs'),
          hiringContact: `Recruiting Team at ${j.company?.name || 'Company'}`,
          description: String(j.contents || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 2400),
        }));
      },
    },
  ];

  const settled = await Promise.allSettled(queries.map((q) => q.fn()));
  settled.forEach((res, i) => {
    if (res.status === 'fulfilled') fetched.push(...res.value);
    else errors.push(`${queries[i].name}: ${res.reason?.message || 'unavailable'}`);
  });

  return {
    jobs: fetched.map((j) => scoreJobAgainstResume(j, resume)),
    errors,
  };
}

// Parse Bulk Pasted Job Descriptions (separated by ---)
export function parseBulkJobs(rawText, resume) {
  const chunks = String(rawText || '')
    .split(/\n\s*---+\s*\n/)
    .map((c) => c.trim())
    .filter((c) => c.length > 25);

  return chunks.map((chunk, idx) => {
    const lines = chunk.split('\n').map((l) => l.trim()).filter(Boolean);
    const urlMatch = chunk.match(/https?:\/\/[^\s)]+/i);
    const firstLine = lines[0] || `Custom Role ${idx + 1}`;
    let title = firstLine;
    let company = 'Target Company';
    if (firstLine.includes(' at ')) {
      const parts = firstLine.split(' at ');
      title = parts[0].trim();
      company = parts.slice(1).join(' at ').trim();
    } else if (firstLine.includes(' - ')) {
      const parts = firstLine.split(' - ');
      company = parts[0].trim();
      title = parts.slice(1).join(' - ').trim();
    } else if (lines[1] && lines[1].length < 60 && !/^http/i.test(lines[1])) {
      company = lines[1];
    }

    return scoreJobAgainstResume(
      {
        id: `pasted-${Date.now()}-${idx}`,
        source: 'Pasted Job Description',
        company,
        title,
        location: /remote/i.test(chunk) ? 'Remote' : /hybrid/i.test(chunk) ? 'Hybrid' : 'See posting',
        salary: (chunk.match(/\$[\d,]+k?\s*(?:-|to)\s*\$[\d,]+k?/i) || ['Not listed'])[0],
        applyUrl: sanitizeUrl(urlMatch ? urlMatch[0] : 'https://www.linkedin.com/jobs/'),
        hiringContact: `Hiring Manager at ${company}`,
        description: chunk,
      },
      resume
    );
  });
}

// Universal Truth-Locked Resume Tailorer (Zero Invention, Strict Tense, Zero Banned AI Words)
export function buildTailoredPacket(job, resume) {
  const meta = getProfileMeta(resume);
  const scored = job.matchedSkills ? job : scoreJobAgainstResume(job, resume);
  const topMatched = scored.matchedSkills.slice(0, 6);
  const toolPhrase = topMatched.length
    ? topMatched.join(', ')
    : meta.topSkills.join(', ') || 'cross-functional workflows and analytics';

  const certClause = meta.certShort ? ` Certified in ${meta.certShort}.` : '';
  const tailoredSummary = scrubAiGiveaways(
    `${meta.primaryRole} with ${meta.yearsLabel} of experience across organizations including ${meta.primaryEmployer}, delivering measurable outcomes aligned with ${scored.title} priorities.${certClause} Hands-on background in ${toolPhrase}, known for clear cross-functional alignment and practical execution.`,
    false
  );

  const tailoredRoles = (resume.experience || []).map((role) => {
    const scoredFacts = (role.facts || []).map((fact) => {
      const fLower = fact.text.toLowerCase();
      const keywordHits = (scored.jdSkills || []).filter((k) => hasSkillInText(fLower, k));
      const reasons = [];

      const origAudit = auditHumanTone([], [fact.text]);
      if (!origAudit.passed) {
        reasons.push(`Removed flagged AI buzzwords (${origAudit.bannedFound.join(', ')}) for a natural human tone.`);
      }

      const norm = normalizeBulletEditorial(fact.text, role.dates, role.isCurrent);
      if (norm.changes.length) {
        reasons.push(norm.changes.join(' '));
      }

      if (keywordHits.length) {
        reasons.push(`Directly supports posting keywords: ${keywordHits.slice(0, 4).join(', ')}.`);
      } else if (!reasons.length) {
        reasons.push(`Kept faithful to your verified ${role.company || 'work history'} record with clean recruiter phrasing.`);
      }

      return {
        factId: fact.id,
        original: fact.text,
        tailored: norm.text,
        useTailored: true,
        reason: reasons.join(' '),
        keywordHits,
        relevance: keywordHits.length + (/\d+%|\$\d|\d+\+/.test(fact.text) ? 0.5 : 0),
      };
    });

    scoredFacts.sort((a, b) => b.relevance - a.relevance);

    return {
      roleId: role.id,
      company: role.company,
      location: role.location,
      role: role.role,
      dates: role.dates,
      isCurrent: isCurrentRole(role.dates, role.isCurrent),
      bullets: diversifyRoleOpeners(scoredFacts, role.dates, role.isCurrent),
    };
  });

  const allSkills = [...new Set([...(resume.technicalProficiencies || []), ...(resume.coreCompetencies || [])])];
  const prioritizedSkills = [
    ...allSkills.filter((s) => scored.matchedSkills.some((m) => m.toLowerCase() === s.toLowerCase())),
    ...allSkills.filter((s) => !scored.matchedSkills.some((m) => m.toLowerCase() === s.toLowerCase())),
  ];

  // Dynamically pick top 4 highest-relevance verified bullets as Key Highlights
  const rankedHighlights = tailoredRoles
    .flatMap((r) => r.bullets.map((b) => ({ factId: b.factId, text: b.tailored, relevance: b.relevance })))
    .sort((a, b) => b.relevance - a.relevance)
    .slice(0, 4);

  const topProof = rankedHighlights[0]?.text
    ? rankedHighlights[0].text.replace(/\.$/, '').charAt(0).toLowerCase() + rankedHighlights[0].text.replace(/\.$/, '').slice(1)
    : `delivered high-impact cross-functional initiatives at ${meta.primaryEmployer}`;

  const warmDoorNote = scrubAiGiveaways(
    `Hi there,\n\nI just applied for the ${scored.title} opening at ${scored.company} and wanted to share a quick note. Over the past ${meta.yearsLabel}, most recently as ${meta.primaryRole} at ${meta.primaryEmployer}, I have focused on ${topMatched.slice(0, 3).join(', ') || 'cross-functional execution and measurable impact'} and ${topProof}. I enjoy stepping into complex teams, bringing clarity to priorities, and shipping work people genuinely value. I would welcome a brief 15-minute chat whenever your schedule opens up.\n\nWarm regards,\n${meta.fullName}`,
    false
  );

  const locLine = meta.location
    ? `I am based in ${meta.location} and open to remote or local hybrid roles.`
    : 'I am open to remote or local hybrid roles.';

  const screeningAnswers = [
    {
      id: 'q-why',
      question: `Why do you want to work at ${scored.company}?`,
      answer: scrubAiGiveaways(
        `After ${meta.yearsLabel} building experience in ${meta.primaryRole} at ${meta.primaryEmployer}, I am looking for a team where I can make an immediate, practical impact. ${scored.company}'s focus on ${scored.title.toLowerCase()} matches the work I do best: partnering closely across teams, bringing clean structure to execution, and delivering measurable results using ${topMatched.slice(0, 4).join(', ') || 'proven tools and workflows'}.`,
        false
      ),
    },
    {
      id: 'q-exp',
      question: 'Tell us about your most relevant experience for this role.',
      answer: scrubAiGiveaways(
        `Most recently at ${meta.primaryEmployer} as ${meta.primaryRole}, I ${topProof}.${rankedHighlights[1]?.text ? ' ' + rankedHighlights[1].text : ''} Across my career, I have combined hands-on fluency in ${toolPhrase} with clear cross-functional communication so projects launch smoothly and stick.`,
        false
      ),
    },
    {
      id: 'q-comp',
      question: 'What are your compensation and location expectations?',
      answer: scrubAiGiveaways(
        `${locLine} Based on my ${meta.yearsLabel} of relevant experience${meta.certShort ? ` and ${meta.certShort}` : ''}, I am targeting compensation aligned with the posted band (${scored.salary || 'competitive market range'}) and am glad to discuss total package once we confirm mutual fit.`,
        false
      ),
    },
  ];

  const activeBullets = tailoredRoles.flatMap((r) => r.bullets.map((b) => (b.useTailored ? b.tailored : b.original)));
  const resumeBodyLower = [tailoredSummary, ...prioritizedSkills, ...activeBullets].join(' ').toLowerCase();
  const coveredKeywords = (scored.jdSkills || []).filter((k) => hasSkillInText(resumeBodyLower, k));
  const atsCoveragePct = scored.jdSkills?.length ? Math.round((coveredKeywords.length / scored.jdSkills.length) * 100) : 88;
  const toneAudit = auditHumanTone([tailoredSummary, warmDoorNote, ...screeningAnswers.map((q) => q.answer)], activeBullets);

  const packet = {
    jobId: scored.id,
    company: scored.company,
    title: scored.title,
    location: scored.location,
    salary: scored.salary,
    applyUrl: sanitizeUrl(scored.applyUrl),
    score: scored.score,
    jdSkills: scored.jdSkills || [],
    template: 'executive',
    approved: false,
    tailoredSummary,
    tailoredRoles,
    prioritizedSkills,
    keyHighlights: rankedHighlights,
    warmDoorNote,
    screeningAnswers,
    atsCoveragePct,
    coveredKeywords,
    missingKeywords: scored.missingSkills || [],
    toneAudit,
  };
  return {
    ...packet,
    editorialAudit: auditResumeEditorial(packet, resume),
  };
}

// Dynamic 1-Page Printable STAR Interview Cheat Sheet grounded directly in ANY user's uploaded facts!
export function buildInterviewCheatSheet(job, packet, resume) {
  const meta = getProfileMeta(resume);
  const company = job?.company || packet?.company || 'Target Company';
  const title = job?.title || packet?.title || 'Target Role';

  const allFacts = (packet?.tailoredRoles || []).flatMap((r) =>
    (r.bullets || []).map((b) => ({
      factId: b.factId,
      role: r.role,
      company: r.company,
      dates: r.dates,
      text: b.useTailored ? b.tailored : b.original,
      relevance: b.relevance || 0,
    }))
  );
  const topFacts = [...allFacts].sort((a, b) => b.relevance - a.relevance).slice(0, 5);

  const prompts = [
    `Tell me about a high-impact initiative you led that directly prepares you for ${title}.`,
    'Walk me through a time you used data, tools, or process improvements to solve a recurring bottleneck.',
    'How do you align cross-functional partners when priorities or expectations compete?',
    'Describe a project where you turned an ambiguous need into a clear, shippable plan.',
    'Tell me about how you drive adoption, quality, or lasting results after launch.',
  ];

  const starStories = topFacts.map((f, idx) => ({
    question: prompts[idx] || `Tell me about your work as ${f.role} at ${f.company}.`,
    factIds: [f.factId],
    situation: `While serving as ${f.role} at ${f.company} (${f.dates}), the team needed dependable execution and clear alignment around key deliverables.`,
    task: `Take ownership of the initiative and deliver measurable progress without losing stakeholder alignment.`,
    action: f.text,
    result: `Delivered verified impact documented under ${f.factId}, directly demonstrating readiness for ${title} at ${company}.`,
  }));

  return {
    company,
    title,
    elevatorPitch: scrubAiGiveaways(
      `I bring ${meta.yearsLabel} of experience, most recently as ${meta.primaryRole} at ${meta.primaryEmployer}.${meta.certShort ? ` I also hold ${meta.certShort}.` : ''} My strength is combining hands-on execution in ${meta.topSkills.slice(0, 4).join(', ') || 'my core craft'} with calm, clear cross-functional partnership so complex projects stay on track and deliver real results. That is why the ${title} role at ${company} caught my attention.`,
      false
    ),
    starStories,
    smartQuestionsToAsk: [
      `What are the top one or two bottlenecks you hope the person in this ${title} role will untangle in the first 90 days?`,
      `How do stakeholders and partner teams currently collaborate on planning, handoffs, and measuring success at ${company}?`,
      `Looking ahead a year from now, what results would tell you this hire was an unmistakable win for the team?`,
    ],
  };
}

// Optional Live Gemini AI Refinement (strictly fact-locked + tense-validated + header auth)
export async function refinePacketWithGemini(packet, job, resume, apiKey, model = 'gemini-3.5-flash-lite') {
  const key = String(apiKey || '').trim();
  if (!key) throw new Error('No Gemini API key configured.');

  const meta = getProfileMeta(resume);
  const allFacts = (resume.experience || []).flatMap((r) =>
    (r.facts || []).map((f) => ({
      id: f.id,
      role: r.role,
      dates: r.dates,
      requiredTense: isCurrentRole(r.dates, r.isCurrent) ? 'present' : 'past',
      text: f.text,
    }))
  );

  const prompt = `You are a detail-oriented career writer tailoring ${meta.fullName}'s resume for ${job.title} at ${job.company}.
STRICT RULES:
1. ZERO INVENTION: Use ONLY verified facts from this JSON list. Never invent numbers, tools, companies, or degrees:
${JSON.stringify(allFacts)}
Extra verified context: ${resume.unlistedNotes || 'None'}
Certifications: ${(resume.certifications || []).join(', ')}
Technical tools: ${(resume.technicalProficiencies || []).join(', ')}
2. ZERO AI BUZZWORDS: NEVER use em-dashes (—), NEVER use semicolons in bullets, and NEVER use any of these words: ${BANNED_AI_WORDS.join(', ')}.
3. STRICT VERB TENSE BY ROLE DATES: Every bullet with requiredTense="past" MUST start with a strong PAST-TENSE verb (Led, Managed, Designed, Developed, Built, Delivered). Only roles with requiredTense="present" may use present tense. Vary opening verbs naturally.
4. RESUME VOICE: Never use first-person pronouns ("I", "my", "me") inside tailoredSummary or resume bullets. Keep calm, direct, natural human English.

Job Description:
${job.description}

Return ONLY valid JSON:
{
  "tailoredSummary": "2-3 sentence human summary with zero first-person pronouns",
  "warmDoorNote": "Natural 4-sentence LinkedIn/email note from ${meta.fullName}",
  "whyHereAnswer": "Natural 3-sentence answer to Why do you want to work here?",
  "bulletUpdates": [
    {"factId": "FACT-01", "tailored": "Reworded truthful bullet in exact requiredTense", "reason": "1 short plain-English sentence explaining why this phrasing fits the job"}
  ]
}`;

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': key,
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json' },
      }),
    }
  );
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message || `Gemini HTTP ${res.status}`);
  const parsed = JSON.parse(data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}');

  const updateMap = new Map((parsed.bulletUpdates || []).map((u) => [u.factId, u]));
  const nextRoles = packet.tailoredRoles.map((r) => {
    const updatedBullets = r.bullets.map((b) => {
      const upd = updateMap.get(b.factId);
      const rawTailored = upd?.tailored ? upd.tailored : b.tailored;
      const norm = normalizeBulletEditorial(rawTailored, r.dates, r.isCurrent);
      return {
        ...b,
        tailored: norm.text,
        reason: upd?.reason ? scrubAiGiveaways(upd.reason, false) : b.reason,
      };
    });
    return {
      ...r,
      bullets: diversifyRoleOpeners(updatedBullets, r.dates, r.isCurrent),
    };
  });

  const nextSummary = parsed.tailoredSummary ? scrubAiGiveaways(parsed.tailoredSummary, false) : packet.tailoredSummary;
  const nextNote = parsed.warmDoorNote ? scrubAiGiveaways(parsed.warmDoorNote, false) : packet.warmDoorNote;
  const nextAnswers = packet.screeningAnswers.map((q) =>
    q.id === 'q-why' && parsed.whyHereAnswer ? { ...q, answer: scrubAiGiveaways(parsed.whyHereAnswer, false) } : q
  );
  const activeBullets = nextRoles.flatMap((r) => r.bullets.map((b) => (b.useTailored ? b.tailored : b.original)));
  const toneAudit = auditHumanTone([nextSummary, nextNote, ...nextAnswers.map((a) => a.answer)], activeBullets);
  const nextPacket = {
    ...packet,
    tailoredSummary: nextSummary,
    tailoredRoles: nextRoles,
    warmDoorNote: nextNote,
    screeningAnswers: nextAnswers,
    toneAudit,
  };

  return {
    ...nextPacket,
    editorialAudit: auditResumeEditorial(nextPacket, resume),
  };
}
