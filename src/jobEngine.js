// Universal Truth-Locked Qualification Matcher, Multi-Field Strengths Diagnosis,
// Anti-AI Scrubber, Domain-Filtered Live Job Fetcher & STAR Interview Cheat Sheet Engine.
// Works dynamically for ANY uploaded resume in ANY industry — zero hardcoded candidate data.
import { sanitizeUrl } from './urlUtils.js';
import {
  isCurrentRole,
  normalizeBulletEditorial,
  diversifyRoleOpeners,
  auditResumeEditorial,
} from './editorialEngine.js';
import { fetchDirectAtsJobs, isAggregatorUrl, formatFreshnessLabel } from './atsDirectory.js';
import { getCompanyIntelligence, diversifyAndRankJobs } from './companyIntelligence.js';
import {
  anonymizePromptForCloudAi,
  rehydrateAiResponse,
  isZeroCloudModeActive,
  isTabOnlyStorageActive,
  getPrivacySafeStorage,
  stripStreetAddressToCityState,
} from './privacyShield.js';
import { BANNED_AI_WORDS, escapeRx } from './constants.js';

export { BANNED_AI_WORDS };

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
  [/\bdelv(?:e|ed|es|ing)\s+into\b/gi, 'examine'],
  [/\bdelv(?:e|ed|es|ing)\b/gi, 'examine'],
  [/\btapestry\b/gi, 'mix'],
  [/\ba\s+testament\s+to\b/gi, 'proof of'],
  [/\btestament\s+to\b/gi, 'proof of'],
  [/\btestament\b/gi, 'proof'],
  [/\bsynergies\b/gi, 'collaboration'],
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
  // Retail, Hospitality & Multi-Unit Store Operations
  'Retail Operations', 'Store Management', 'General Management', 'Multi-Unit Management', 'P&L Management',
  'P&L Ownership', 'Inventory Control', 'Inventory Management', 'Shrinkage Reduction', 'Loss Prevention',
  'Visual Merchandising', 'Merchandising', 'District Management', 'Staff Scheduling', 'Team Leadership',
  'Store Operations', 'Hospitality Management', 'Customer Experience', 'Workforce Planning',
  // Proposals, Bids, Capture, GovCon & Grants
  'Proposal Management', 'Proposal Coordination', 'Proposal Production', 'Proposal Writing', 'Proposal Operations',
  'RFP Analysis', 'RFP', 'RFI', 'RFQ', 'Compliance Matrix', 'Compliance Matrices', 'Color Review Coordination',
  'Color Reviews', 'Pink Team', 'Red Team', 'Gold Team', 'APMP', 'Shipley', 'Capture Management', 'Bid Management',
  'Federal Procurement', 'State Procurement', 'Government Contracting', 'GovCon', 'FAR/DFARS', 'Past Performance',
  'Boilerplate', 'Desktop Publishing', 'Technical Writing', 'Technical Editing', 'Grant Writing',
  'SharePoint Administration', 'SharePoint', 'File Management', 'Document Control', 'Security Clearance',
  'Top Secret', 'Secret Clearance', 'National Security', 'Intelligence Community', 'Contracts Management',
  'Subcontract Management', 'Pricing Coordination', 'Resume Lead', 'Volume Lead', 'Quality Assurance',
  'Microsoft Office', 'Microsoft Word', 'Adobe Acrobat', 'Solicitation Analysis', 'Teaming Agreements',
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
  'Business Development', 'Enterprise Sales', 'Pipeline Management', 'Strategic Partnerships', 'Lead Generation',
  // Design & Research
  'Figma', 'Sketch', 'Adobe Creative Suite', 'UX Research', 'UI Design', 'Wireframing',
  'Prototyping', 'Design Systems', 'User Testing', 'Accessibility', 'Mural', 'Miro',
  // Finance, Accounting, Risk & Banking
  'Financial Modeling', 'FP&A', 'Budgeting', 'Forecasting', 'Accounting', 'GAAP', 'Audit',
  'Compliance', 'Risk Management', 'Financial Services', 'FinTech', 'Mortgage', 'Banking',
  'SAP', 'NetSuite', 'Workday',
  // Legal, Policy & Regulatory
  'Contract Negotiation', 'Legal Research', 'Policy Analysis', 'Regulatory Compliance', 'Corporate Governance',
  'Privacy', 'Paralegal', 'Litigation Support',
  // Healthcare & Clinical
  'HIPAA', 'Healthcare', 'Epic', 'EHR', 'Clinical Operations', 'Patient Care', 'Medical Coding',
  'Clinical Trials', 'Clinical Research', 'Public Health', 'Care Coordination', 'Health Informatics',
  'Regulatory Affairs', 'FDA Compliance', 'FDA 21 CFR Part 11', 'GCP', 'ICH E6(R2)', 'IRB Submissions',
  'Veeva Vault eTMF', 'eTMF', 'Medidata Rave EDC', 'EDC', 'CTMS', 'Site Monitoring', 'CRO Management',
  'Protocol Management', 'Study Startup', 'Pharmacovigilance', 'CCRP', 'Biotech', 'Pharmaceutical',
  // Cybersecurity & GRC
  'SOC 2', 'ISO 27001', 'NIST', 'FedRAMP', 'GRC', 'CISSP', 'CISM', 'IAM', 'Zero Trust', 'SIEM',
  'Cloud Security', 'Vulnerability Management', 'Incident Response', 'Security Audits', 'Threat Modeling',
  // HR, Recruiting & L&D
  'Recruiting', 'Talent Acquisition', 'HRIS', 'People Operations', 'Employee Relations',
  'Compensation & Benefits', 'Performance Management', 'Learning & Development', 'Instructional Design',
  'DEI', 'Workforce Planning',
  // Communications, PR & Events
  'Public Relations', 'Corporate Communications', 'Media Relations', 'Internal Communications',
  'Crisis Communications', 'Editorial', 'Event Management',
  // Supply Chain, Logistics & Manufacturing
  'Supply Chain', 'Procurement', 'Logistics', 'Inventory Management', 'Demand Planning',
  'Warehouse Operations', 'ERP', 'Lean Manufacturing', 'Quality Control',
  // Education, Nonprofit & Research
  'Curriculum Development', 'Program Evaluation', 'Community Outreach', 'Fundraising',
  'Donor Relations', 'Academic Research', 'Qualitative Research',
  // Specialized Enterprise / Embedded
  'Apex', 'Lightning Web Components', 'MuleSoft', 'Embedded Systems', 'RTOS',
];

const SHORT_OR_BOUNDARY_SKILLS = new Set([
  'java', 'go', 'ai', 'qa', 'uat', 'sql', 'crm', 'seo', 'ehr', 'etl', 'gcp', 'aws', 'sap',
  'cpq', 'pmp', 'csm', 'git', 'css', 'llm', 'rfp', 'rfi', 'rfq', 'apmp', 'dei', 'erp',
  'c++', 'c#', 'dbt', 'html', 'cspo', 'hris', 'gaap', 'fp&a', 'etmf', 'edc', 'ctms', 'ccrp',
  'grc', 'nist', 'iam', 'siem', 'cism', 'cissp', 'irb',
]);

export function hasSkillInText(textLower, skill) {
  const k = String(skill || '').toLowerCase().trim();
  if (!k) return false;
  if (k.length <= 4 || SHORT_OR_BOUNDARY_SKILLS.has(k)) {
    if (k === 'java') return /\bjava\b(?!script)/i.test(textLower);
    if (k === 'go') return /\b(golang|go programming|go\/)\b/i.test(textLower);
    if (k === 'ai') return /\b(ai|artificial intelligence|generative ai)\b/i.test(textLower);
    if (k === 'qa') return /\b(qa|quality assurance)\b/i.test(textLower);
    if (k === 'uat') return /\b(uat|user acceptance testing)\b/i.test(textLower);
    if (k === 'c++') return /c\+\+/i.test(textLower);
    if (k === 'c#') return /c#/i.test(textLower);
    if (k === 'fp&a') return /\bfp&a\b/i.test(textLower);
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
    if (clean.length >= 2 && clean.length <= 45) matched.add(clean);
  }
  // Smart synonym credit (strictly truthful — only when directly implied by verified text)
  if (/\b(top secret|ts\/sci|secret clearance|active clearance)\b/i.test(bag)) matched.add('Security Clearance');
  if (/\b(proposal coordinator|proposal specialist|proposal manager|proposal administrator)\b/i.test(bag)) {
    matched.add('Proposal Coordination');
  }
  if (/\bfederal\b/i.test(bag) && /\bprocurement\b/i.test(bag)) matched.add('Federal Procurement');
  if (/\bgovernment contract/i.test(bag)) matched.add('GovCon');
  if (/\b(fda 21 cfr|21 cfr part 11|fda inspection|fda audit|ind\/nda)\b/i.test(bag)) matched.add('FDA Compliance');
  if (/\b(ich e6|good clinical practice)\b/i.test(bag)) matched.add('GCP');
  if (/\b(veeva vault|etmf)\b/i.test(bag)) matched.add('eTMF');
  if (/\b(medidata rave|rave edc)\b/i.test(bag)) matched.add('EDC');
  if (/\b(clinical trial|phase i|phase ii|phase iii|clinical study)\b/i.test(bag)) matched.add('Clinical Trials');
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
  const maxYr = years.length
    ? Math.max(
        ...years,
        ...(resume?.experience || []).some((r) => /present|current/i.test(r.dates || '')) ? [new Date().getFullYear()] : []
      )
    : null;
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

// Multi-field domain classifier weighted heavily toward actual role titles, headline & certifications
const DOMAIN_SIGNALS = {
  proposal: {
    label: 'Proposal, RFP & Bid Operations',
    titleRx: /\b(proposal|bid|rfp|rfi|rfq|capture|grant writer|grants manager|tender|solicitation|pricing coordinator|volume lead)\b/i,
    bodyRx: /\b(proposal|proposals|rfp|rfi|rfq|apmp|shipley|color review|pink team|red team|gold team|compliance matri|capture manager|past performance|boilerplate|desktop publishing|federal procurement|state procurement|government contractor|govcon|solicitation|bid and proposal|volume lead|subcontractor|teaming partner)\b/gi,
    museCategory: 'Project Management',
    searchTerms: ['Proposal Coordinator', 'Proposal Specialist', 'RFP'],
  },
  engineering: {
    label: 'Software Engineering & Cloud',
    titleRx: /\b(software engineer|developer|frontend|backend|full[- ]?stack|devops|sre|site reliability|platform engineer|cloud architect|systems engineer|embedded|firmware)\b/i,
    bodyRx: /\b(react|typescript|javascript|python|kubernetes|docker|microservices|terraform|ci\/cd|graphql|rest api|aws|azure|gcp|node\.js|java|golang|rust|postgresql|system design|production code)\b/gi,
    museCategory: 'Software Engineering',
    searchTerms: ['Software Engineer', 'Developer', 'Full Stack'],
  },
  data: {
    label: 'Data Analytics & Business Intelligence',
    titleRx: /\b(data scientist|data analyst|business intelligence|bi developer|analytics engineer|analytics manager|machine learning|quantitative)\b/i,
    bodyRx: /\b(sql|tableau|power bi|looker|snowflake|dbt|bigquery|redshift|spark|etl|machine learning|data visualization|statistical|predictive model|a\/b testing)\b/gi,
    museCategory: 'Data and Analytics',
    searchTerms: ['Data Analyst', 'Business Intelligence', 'Analytics'],
  },
  productOps: {
    label: 'Product, Program & Agile Operations',
    titleRx: /\b(product operations|product manager|product owner|program manager|project manager|scrum master|agile delivery|technical program|chief of staff|business operations|bizops)\b/i,
    bodyRx: /\b(product operations|roadmap|launch readiness|agile|scrum|jira|confluence|productboard|raci|uat|sprint|backlog|program management|kpi dashboard|release management|pmp|cspo|csm)\b/gi,
    museCategory: 'Product Management',
    searchTerms: ['Product Operations', 'Program Manager', 'Project Manager'],
  },
  marketing: {
    label: 'Marketing, Growth & Brand',
    titleRx: /\b(marketing|brand manager|growth manager|demand gen|seo specialist|content strategist|copywriter|social media|digital marketing|product marketing)\b/i,
    bodyRx: /\b(seo|sem|demand generation|paid media|lifecycle marketing|email marketing|hubspot|marketo|google analytics|brand strategy|campaign|funnel|conversion rate|content strategy|copywriting)\b/gi,
    museCategory: 'Marketing',
    searchTerms: ['Marketing Manager', 'Growth Marketing', 'Content Strategy'],
  },
  design: {
    label: 'UX, Product & Visual Design',
    titleRx: /\b(ux designer|ui designer|product designer|graphic designer|visual designer|ux researcher|interaction designer|creative director|design lead)\b/i,
    bodyRx: /\b(figma|sketch|wirefram|prototyp|design system|user research|usability testing|accessibility|wcag|adobe creative|user journey|interaction design)\b/gi,
    museCategory: 'Design and UX',
    searchTerms: ['Product Designer', 'UX Designer', 'UX Researcher'],
  },
  finance: {
    label: 'Finance, Accounting & Risk',
    titleRx: /\b(financial analyst|fp&a|accountant|controller|auditor|finance manager|treasury|investment|underwriter|risk analyst|actuary|bookkeeper)\b/i,
    bodyRx: /\b(financial modeling|fp&a|gaap|accounting|general ledger|budgeting|forecasting|variance analysis|audit|sox|reconciliation|balance sheet|p&l|banking|mortgage|risk management)\b/gi,
    museCategory: 'Accounting and Finance',
    searchTerms: ['Financial Analyst', 'Finance Manager', 'Accounting'],
  },
  healthcare: {
    label: 'Healthcare, Clinical Trials & Regulatory Operations',
    titleRx: /\b(nurse|rn\b|np\b|clinical|healthcare|medical|pharmacist|therapist|public health|epidemiolog|care coordinator|health informatics|patient|cra\b|ctm\b|trial manager|pharmacovigilance|regulatory affairs)\b/i,
    bodyRx: /\b(hipaa|epic|ehr|emr|patient care|clinical operations|clinical trials|clinical research|medical coding|icd-10|public health|care coordination|fda compliance|fda 21 cfr|ich e6|gcp|irb|veeva vault|etmf|medidata rave|edc|ctms|site monitoring|cro management|protocol|ccrp|pharmacovigilance|hospital|triage|health plan|biotech|pharmaceutical)\b/gi,
    museCategory: 'Healthcare',
    searchTerms: ['Clinical Operations', 'Clinical Research', 'Healthcare'],
  },
  cybersecurity: {
    label: 'Cybersecurity, Cloud Security & GRC',
    titleRx: /\b(cybersecurity|information security|infosec|security engineer|security architect|grc|soc analyst|cloud security|appsec|threat|incident response|ciso|security compliance)\b/i,
    bodyRx: /\b(cybersecurity|soc 2|iso 27001|nist|fedramp|grc|cissp|cism|iam|zero trust|siem|splunk|cloud security|vulnerability management|incident response|penetration testing|threat modeling|security audit|devsecops)\b/gi,
    museCategory: 'IT',
    searchTerms: ['Cybersecurity', 'Security GRC', 'Cloud Security'],
  },
  legal: {
    label: 'Legal, Contracts & Regulatory Compliance',
    titleRx: /\b(attorney|counsel|lawyer|paralegal|legal|contracts manager|contracts specialist|subcontracts|compliance officer|privacy officer|policy analyst)\b/i,
    bodyRx: /\b(contract negotiation|legal research|litigation|paralegal|regulatory compliance|far\/dfars|policy analysis|corporate governance|gdpr|privacy|subcontract|ndas|redlining|juris doctor)\b/gi,
    museCategory: 'Legal',
    searchTerms: ['Contracts Manager', 'Compliance', 'Legal'],
  },
  hr: {
    label: 'Human Resources, Recruiting & People Ops',
    titleRx: /\b(human resources|hr manager|hr generalist|hrbp|recruiter|talent acquisition|people operations|compensation|benefits|learning & development|instructional designer)\b/i,
    bodyRx: /\b(recruiting|talent acquisition|hris|workday|employee relations|onboarding|performance management|compensation|benefits|learning & development|instructional design|workforce planning|shrm)\b/gi,
    museCategory: 'Human Resources and Recruitment',
    searchTerms: ['Recruiter', 'People Operations', 'Human Resources'],
  },
  sales: {
    label: 'Sales, Business Development & Partnerships',
    titleRx: /\b(account executive|sales manager|sales representative|business development|bdr|sdr|partnerships manager|revenue|territory manager)\b/i,
    bodyRx: /\b(quota|pipeline|enterprise sales|outbound|prospecting|closing|arr|mrr|salesforce|cold outreach|deal desk|negotiation|territory|business development|strategic partnerships)\b/gi,
    museCategory: 'Sales',
    searchTerms: ['Account Executive', 'Business Development', 'Sales'],
  },
  comms: {
    label: 'Communications, PR & Editorial',
    titleRx: /\b(communications|public relations|pr manager|editor|technical writer|journalist|media relations|internal communications|event manager|publications)\b/i,
    bodyRx: /\b(public relations|press release|media relations|corporate communications|internal communications|crisis communications|editorial|technical writing|technical editing|proofreading|publications|event management)\b/gi,
    museCategory: 'Public Relations',
    searchTerms: ['Communications', 'Technical Writer', 'Editorial'],
  },
  supplyChain: {
    label: 'Supply Chain, Logistics & Procurement',
    titleRx: /\b(supply chain|logistics|procurement|buyer|purchasing|inventory|warehouse|operations planner|demand planner|manufacturing)\b/i,
    bodyRx: /\b(supply chain|logistics|inventory management|demand planning|warehouse|freight|erp|sap|procurement|sourcing|vendor negotiation|lean manufacturing|six sigma|fulfillment)\b/gi,
    museCategory: 'Operations',
    searchTerms: ['Supply Chain', 'Procurement', 'Logistics'],
  },
  education: {
    label: 'Education, Nonprofit & Research',
    titleRx: /\b(teacher|instructor|professor|curriculum|academic|nonprofit|program officer|research associate|community|fundraising|development director|advocacy)\b/i,
    bodyRx: /\b(curriculum|classroom|student outcomes|program evaluation|nonprofit|fundraising|donor relations|community outreach|grant|qualitative research|academic research|sociology|higher education)\b/gi,
    museCategory: 'Education',
    searchTerms: ['Program Coordinator', 'Nonprofit', 'Research'],
  },
  client: {
    label: 'Customer Success & Client Implementation',
    titleRx: /\b(customer success|client success|implementation manager|implementation consultant|solutions consultant|account manager|client services|onboarding specialist)\b/i,
    bodyRx: /\b(customer success|gainsight|zendesk|client implementation|renewal|churn|nps|qbr|client onboarding|solutions consulting|saas implementation|account retention|enablement)\b/gi,
    museCategory: 'Account Management',
    searchTerms: ['Customer Success', 'Implementation', 'Account Manager'],
  },
  retail: {
    label: 'Retail, Hospitality & Multi-Unit Operations',
    titleRx: /\b(general manager|store manager|store director|district manager|regional manager|retail manager|assistant store manager|multi-unit|restaurant manager|hospitality manager|branch manager|area manager)\b/i,
    bodyRx: /\b(store revenue|retail|associates|inventory shrinkage|cycle-count|merchandising|loss prevention|p&l|store operations|district|guest experience|shift scheduling|target|walmart|home depot|costco|starbucks|hospitality|multi-unit|foot traffic)\b/gi,
    museCategory: 'Retail',
    searchTerms: ['Regional Operations Manager', 'District Manager', 'Retail Operations Manager'],
  },
};

export function detectPrimaryDomain(resume) {
  const meta = getProfileMeta(resume);
  const titleText = [
    resume?.contact?.headline || '',
    ...(resume?.experience || []).map((r) => r.role || ''),
  ].join(' ');
  const certText = (resume?.certifications || []).join(' ');
  const bodyText = [
    titleText,
    certText,
    resume?.summary || '',
    ...(resume?.coreCompetencies || []),
    ...(resume?.technicalProficiencies || []),
    resume?.unlistedNotes || '',
    ...(resume?.experience || []).flatMap((r) => [r.company || '', ...(r.facts || []).map((f) => f.text || '')]),
  ].join(' ');

  const scores = {};
  for (const [key, cfg] of Object.entries(DOMAIN_SIGNALS)) {
    let score = 0;
    // Heavy weight on actual job titles & headline (prevents incidental words like "client" in bullets from hijacking domain)
    const titleMatches = (titleText.match(new RegExp(cfg.titleRx.source, 'gi')) || []).length;
    score += titleMatches * 14;
    if (cfg.titleRx.test(resume?.experience?.[0]?.role || '') || cfg.titleRx.test(resume?.contact?.headline || '')) {
      score += 18;
    }
    const certMatches = (certText.match(new RegExp(cfg.bodyRx.source, 'gi')) || []).length;
    score += certMatches * 8;
    const bodyMatches = (bodyText.match(cfg.bodyRx) || []).length;
    score += Math.min(28, bodyMatches * 2.5);
    scores[key] = score;
  }

  const ranked = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  const topKey = ranked[0] && ranked[0][1] >= 10 ? ranked[0][0] : 'general';
  const secondaryKey = ranked[1] && ranked[1][1] >= 10 ? ranked[1][0] : null;

  const hasClearance = /\b(top secret|ts\/sci|secret clearance|security clearance|active clearance|cleared)\b/i.test(bodyText);
  const hasCapture = /\b(capture manager|capture management|capture planning|capture lead|win strategy|bid\/no-bid|pre-rfp capture)\b/i.test(bodyText);
  const hasSharePoint = /\b(sharepoint|document control|file management|content library|boilerplate)\b/i.test(bodyText);
  const hasEditing = /\b(desktop publishing|editing|editorial|formatting|graphics|document production|proofreading)\b/i.test(bodyText);
  const isGovCon =
    hasClearance ||
    /\b(federal|government contract|govcon|dod|department of defense|intelligence community|national security|far\/dfars|state procurement|federal procurement|usajobs)\b/i.test(
      bodyText
    );
  const isClinicalTrials =
    topKey === 'healthcare' &&
    /\b(clinical trial|clinical research|etmf|veeva vault|medidata|rave edc|irb|ich e6|gcp|fda 21 cfr|cro|study startup|ccrp|phase i|phase ii|phase iii|biotech|pharmaceutical|ctms|site monitoring)\b/i.test(
      bodyText
    );

  // Calibrate seniority from actual latest role title + verified years of experience
  const latestTitle = `${resume?.experience?.[0]?.role || ''} ${resume?.contact?.headline || ''}`;
  let seniority = 'Mid-Level';
  if (/\b(vp|vice president|director|head of|chief|principal)\b/i.test(latestTitle) || meta.yearsCount >= 11) {
    seniority = 'Director / Principal';
  } else if (/\b(senior|sr\.?|lead|manager|staff)\b/i.test(latestTitle) || meta.yearsCount >= 6) {
    seniority = 'Senior / Manager';
  } else if (meta.yearsCount <= 2 || /\b(intern|junior|jr\.?|entry)\b/i.test(latestTitle)) {
    seniority = 'Early Career';
  }

  const label = isClinicalTrials
    ? 'Clinical Trials, Biotech & Regulatory Operations'
    : topKey === 'proposal' && hasCapture
      ? 'Proposal, Bid & Capture Management'
      : DOMAIN_SIGNALS[topKey]?.label || 'Cross-Functional Professional';

  return {
    primary: topKey,
    secondary: secondaryKey,
    label,
    seniority,
    scores,
    hasClearance,
    hasCapture,
    hasSharePoint,
    hasEditing,
    isGovCon,
    isClinicalTrials,
    museCategory: DOMAIN_SIGNALS[topKey]?.museCategory || '',
    searchTerms: isClinicalTrials
      ? ['Clinical Trials', 'Clinical Operations', 'Regulatory Affairs']
      : DOMAIN_SIGNALS[topKey]?.searchTerms || [],
  };
}

// Dynamic Strengths, Best-Fit Titles & Hidden High-Match Roles computed from ANY uploaded resume!
export function buildDynamicStrengths(resume) {
  const meta = getProfileMeta(resume);
  const domain = detectPrimaryDomain(resume);
  const allFacts = (resume?.experience || []).flatMap((r) =>
    (r.facts || []).map((f) => ({ id: f.id, text: f.text, role: r.role, company: r.company }))
  );

  const pickEvidence = (rx, fallbackStart = 0) => {
    const hits = allFacts.filter((f) => rx.test(f.text)).slice(0, 4).map((f) => f.id);
    if (hits.length) return hits;
    const slice = allFacts.slice(fallbackStart, fallbackStart + 3).map((f) => f.id);
    return slice.length ? slice : allFacts.slice(0, 3).map((f) => f.id);
  };

  const recentRoles = [...new Set((resume?.experience || []).map((r) => r.role).filter(Boolean))];
  const isExperienced = meta.yearsCount >= 5;

  // 1. Domain-specific Superpowers
  let superpowers;
  if (domain.primary === 'proposal') {
    superpowers = [
      {
        title: 'End-to-End Proposal Lifecycle & RFP Compliance',
        detail: `Across ${meta.yearsLabel} (including ${meta.primaryRole} at ${meta.primaryEmployer}), you turn complex RFP and procurement requirements into clear schedules, compliance matrices, outlines, and on-time submissions.`,
        evidenceIds: pickEvidence(/rfp|rfi|rfq|proposal|compliance|procurement|schedule|deadline|matrix|portal/i, 0),
      },
      {
        title: 'Color Review Coordination, Editing & Production Quality',
        detail: `You keep multi-author proposals polished and compliant, coordinating color reviews, desktop publishing, formatting, and version control across tools like ${meta.topSkills.slice(0, 4).join(', ') || 'SharePoint and Microsoft Office'}.`,
        evidenceIds: pickEvidence(/color review|sharepoint|format|edit|publish|production|boilerplate|file management|template|proof/i, 1),
      },
      {
        title: domain.hasCapture
          ? 'Cross-Functional SME, Capture & Partner Alignment'
          : 'Cross-Functional SME, Editorial & Stakeholder Coordination',
        detail: domain.hasCapture
          ? 'You keep capture managers, technical SMEs, volume leads, and teaming partners aligned under tight submission deadlines.'
          : 'You act as the steady hub connecting proposal managers, subject matter experts, graphics, editorial, and document production teams so complex deliverables finish on time.',
        evidenceIds: pickEvidence(/sme|subject matter|editorial|graphics|stakeholder|proposal manager|facilitat|coordinat|correspond|liaison/i, 2),
      },
      {
        title: meta.certs.length
          ? `Verified Credentials & Document Governance (${meta.certs.slice(0, 2).join(' · ')})`
          : 'Structured Bid Operations & SharePoint Administration',
        detail: meta.certs.length
          ? `Backed by ${meta.certShort}, you bring recognized proposal methodology${domain.hasClearance ? ' and active security clearance readiness' : ''} alongside organized file and content management.`
          : 'You maintain reusable past-performance libraries, resumes, and clean SharePoint repositories that keep every submission organized and repeatable.',
        evidenceIds: pickEvidence(/apmp|clearance|federal|state|government|sharepoint|past performance|resume|file|access/i, 3),
      },
    ];
  } else if (domain.primary === 'healthcare') {
    if (domain.isClinicalTrials) {
      superpowers = [
        {
          title: 'Phase I–III Clinical Trial & Study Startup Execution',
          detail: `Across ${meta.yearsLabel} (including ${meta.primaryRole} at ${meta.primaryEmployer}), you keep multi-center clinical studies, enrollment milestones, and database lock timelines moving cleanly.`,
          evidenceIds: pickEvidence(/trial|phase|study|startup|enrollment|protocol|site|oncology|clinical/i, 0),
        },
        {
          title: 'FDA 21 CFR Part 11, ICH-GCP & Inspection Readiness',
          detail: `You maintain audit-ready eTMF/EDC operations and strict regulatory standards${meta.topSkills.length ? ` across ${meta.topSkills.slice(0, 4).join(', ')}` : ''}.`,
          evidenceIds: pickEvidence(/fda|gcp|ich|etmf|veeva|medidata|edc|irb|audit|compliance|hipaa|21 cfr/i, 1),
        },
        {
          title: 'CRO Oversight, Investigator Sites & Cross-Functional Alignment',
          detail: 'You align CRO vendors, investigator sites, biostatistics, and regulatory stakeholders cleanly while protecting study budgets and monitoring quality.',
          evidenceIds: pickEvidence(/cro|site|vendor|budget|investigator|monitor|stakeholder|team|coordinat|coach/i, 2),
        },
        {
          title: meta.certs.length ? `Verified Clinical Research Credentials (${meta.certs.slice(0, 2).join(' · ')})` : 'Clinical Quality Assurance & Cycle-Time Improvement',
          detail: meta.certs.length
            ? `Backed by ${meta.certShort}, you pair recognized clinical research credentials with disciplined regulatory follow-through.`
            : 'You streamline IRB submissions, monitoring workflows, and trial documentation to prevent audit findings and shorten startup timelines.',
          evidenceIds: pickEvidence(/ccrp|gcp|fda|reduc|cut|improv|timeliness|\d+%/i, 3),
        },
      ];
    } else {
      superpowers = [
        {
          title: 'Patient-Centered Clinical & Care Execution',
          detail: `Across ${meta.yearsLabel} (including ${meta.primaryRole} at ${meta.primaryEmployer}), you deliver dependable care coordination and operational follow-through in fast-moving healthcare settings.`,
          evidenceIds: pickEvidence(/patient|clinical|care|triage|protocol|treatment|health|provider/i, 0),
        },
        {
          title: 'Regulatory Compliance, HIPAA & Documentation Accuracy',
          detail: `You maintain strict documentation quality, safety standards, and electronic records fluency${meta.topSkills.length ? ` (${meta.topSkills.slice(0, 4).join(', ')})` : ''}.`,
          evidenceIds: pickEvidence(/hipaa|ehr|epic|compliance|audit|chart|document|fda|regulatory|quality/i, 1),
        },
        {
          title: 'Multidisciplinary Team & Stakeholder Communication',
          detail: 'You bridge clinicians, administrators, and families clearly so care plans and operational workflows stay aligned.',
          evidenceIds: pickEvidence(/collaborat|team|physician|nurse|stakeholder|educat|family|coordinat/i, 2),
        },
        {
          title: meta.certs.length ? `Verified Healthcare Credentials (${meta.certs.slice(0, 2).join(' · ')})` : 'Operational Reliability & Workflow Improvement',
          detail: meta.certs.length
            ? `Backed by ${meta.certShort}, you combine verified clinical training with disciplined day-to-day execution.`
            : 'You streamline intake, scheduling, and follow-up processes to reduce bottlenecks and improve patient outcomes.',
          evidenceIds: pickEvidence(/improv|reduc|streamlin|schedul|workflow|process|metric|\d+%/i, 3),
        },
      ];
    }
  } else if (domain.primary === 'legal') {
    superpowers = [
      {
        title: 'Contract, Policy & Regulatory Precision',
        detail: `Across ${meta.yearsLabel} (including ${meta.primaryRole} at ${meta.primaryEmployer}), you review complex legal or contractual terms carefully and spot compliance risk before it escalates.`,
        evidenceIds: pickEvidence(/contract|agreement|compliance|regulat|policy|legal|clause|redlin|far|dfars/i, 0),
      },
      {
        title: 'Structured Research, Drafting & Document Control',
        detail: `You produce clear, thorough written analysis and maintain organized case, contract, or governance records${meta.topSkills.length ? ` using ${meta.topSkills.slice(0, 4).join(', ')}` : ''}.`,
        evidenceIds: pickEvidence(/draft|research|review|document|brief|filing|record|audit|govern/i, 1),
      },
      {
        title: 'Cross-Department Advisory & Negotiation Support',
        detail: 'You translate dense regulatory or contractual obligations into practical guidance that business and leadership teams can act on quickly.',
        evidenceIds: pickEvidence(/advise|negotiat|stakeholder|counsel|vendor|partner|client|team/i, 2),
      },
      {
        title: meta.certs.length ? `Verified Credentials (${meta.certs.slice(0, 2).join(' · ')})` : 'Risk Mitigation & Audit Readiness',
        detail: meta.certs.length
          ? `Supported by ${meta.certShort}, you bring trusted governance discipline to high-stakes matters.`
          : 'You keep renewals, deadlines, and compliance deliverables tracked cleanly so teams stay audit-ready.',
        evidenceIds: pickEvidence(/risk|deadline|track|audit|renew|standard|process|control/i, 3),
      },
    ];
  } else if (domain.primary === 'hr') {
    superpowers = [
      {
        title: 'Full-Cycle Talent & People Operations',
        detail: `Across ${meta.yearsLabel} (including ${meta.primaryRole} at ${meta.primaryEmployer}), you keep hiring, onboarding, and employee programs running smoothly and equitably.`,
        evidenceIds: pickEvidence(/recruit|hir|onboard|talent|people|employee|hr|candidate|interview/i, 0),
      },
      {
        title: 'HR Systems, Policy Consistency & People Data',
        detail: `You combine people-first judgment with clean systems hygiene${meta.topSkills.length ? ` across ${meta.topSkills.slice(0, 4).join(', ')}` : ''}.`,
        evidenceIds: pickEvidence(/hris|workday|metric|report|policy|comp|benefit|data|track|\d+%/i, 1),
      },
      {
        title: 'Trusted Partner to Managers & Leadership',
        detail: 'You coach hiring managers and teams through performance, employee relations, and organizational changes with calm clarity.',
        evidenceIds: pickEvidence(/manager|leader|coach|partner|relation|training|workshop|enable/i, 2),
      },
      {
        title: meta.certs.length ? `Verified HR Credentials (${meta.certs.slice(0, 2).join(' · ')})` : 'Scalable Onboarding & Enablement Craft',
        detail: meta.certs.length
          ? `Backed by ${meta.certShort}, you pair certified HR practice with empathetic execution.`
          : 'You build repeatable playbooks and programs that improve retention and new-hire ramp speed.',
        evidenceIds: pickEvidence(/program|playbook|retention|process|streamlin|design|curriculum/i, 3),
      },
    ];
  } else if (domain.primary === 'comms') {
    superpowers = [
      {
        title: 'Clear Editorial Voice & High-Stakes Writing',
        detail: `Across ${meta.yearsLabel} (including ${meta.primaryRole} at ${meta.primaryEmployer}), you turn complex or technical material into sharp, audience-ready narratives.`,
        evidenceIds: pickEvidence(/writ|edit|draft|publish|story|press|communicat|copy|content/i, 0),
      },
      {
        title: 'Multi-Channel Campaign & Publication Coordination',
        detail: `You manage editorial calendars, review cycles, and consistent messaging${meta.topSkills.length ? ` with ${meta.topSkills.slice(0, 4).join(', ')}` : ''}.`,
        evidenceIds: pickEvidence(/calendar|campaign|media|event|channel|newsletter|social|launch|schedul/i, 1),
      },
      {
        title: 'Executive, SME & Stakeholder Alignment',
        detail: 'You interview subject-matter experts and senior leaders effectively, capturing accurate facts while keeping timelines on track.',
        evidenceIds: pickEvidence(/executive|leader|sme|stakeholder|partner|interview|collaborat|review/i, 2),
      },
      {
        title: meta.certs.length ? `Verified Credentials (${meta.certs.slice(0, 2).join(' · ')})` : 'Brand Consistency & Quality Control',
        detail: 'You catch inconsistencies, tighten structure, and maintain clear style standards before anything goes public.',
        evidenceIds: pickEvidence(/style|brand|proof|quality|guideline|standard|format|review/i, 3),
      },
    ];
  } else if (domain.primary === 'supplyChain') {
    superpowers = [
      {
        title: 'End-to-End Supply Chain & Procurement Execution',
        detail: `Across ${meta.yearsLabel} (including ${meta.primaryRole} at ${meta.primaryEmployer}), you keep sourcing, inventory, and fulfillment schedules reliable under pressure.`,
        evidenceIds: pickEvidence(/supply|procure|vendor|inventory|logistics|order|ship|fulfill|sourc/i, 0),
      },
      {
        title: 'Cost Control, Forecasting & Operational Metrics',
        detail: `You use real operational data${meta.topSkills.length ? ` (${meta.topSkills.slice(0, 4).join(', ')})` : ''} to reduce lead times, prevent stockouts, and control spend.`,
        evidenceIds: pickEvidence(/\d+%|\$|cost|sav|forecast|plan|erp|sap|excel|kpi|metric|lead time/i, 1),
      },
      {
        title: 'Vendor & Cross-Functional Operations Coordination',
        detail: 'You coordinate suppliers, carriers, and internal operations teams so handoffs stay accurate and visible.',
        evidenceIds: pickEvidence(/vendor|supplier|carrier|partner|warehouse|team|coordinat|negotiat/i, 2),
      },
      {
        title: meta.certs.length ? `Verified Credentials (${meta.certs.slice(0, 2).join(' · ')})` : 'Process Discipline & Continuous Improvement',
        detail: 'You simplify manual tracking and bottlenecks into standardized, dependable workflows.',
        evidenceIds: pickEvidence(/process|standard|lean|six sigma|quality|improv|streamlin|automat/i, 3),
      },
    ];
  } else if (domain.primary === 'education') {
    superpowers = [
      {
        title: 'Program Design, Facilitation & Community Impact',
        detail: `Across ${meta.yearsLabel} (including ${meta.primaryRole} at ${meta.primaryEmployer}), you plan and deliver structured programs that support real participant outcomes.`,
        evidenceIds: pickEvidence(/program|curriculum|teach|student|community|workshop|facilitat|research/i, 0),
      },
      {
        title: 'Research, Evaluation & Evidence-Based Reporting',
        detail: `You gather qualitative and quantitative findings cleanly to measure progress and inform leadership decisions.`,
        evidenceIds: pickEvidence(/research|evaluat|report|data|survey|assess|analy|metric|grant/i, 1),
      },
      {
        title: 'Empathetic Communication & Multi-Stakeholder Coordination',
        detail: 'You engage diverse audiences, partners, and teams with clarity, patience, and strong organization.',
        evidenceIds: pickEvidence(/partner|stakeholder|outreach|collaborat|advis|mentor|coordinat|communicat/i, 2),
      },
      {
        title: meta.certs.length ? `Verified Credentials (${meta.certs.slice(0, 2).join(' · ')})` : 'Resource Management & Organized Execution',
        detail: 'You juggle schedules, documentation, and competing deadlines calmly without losing sight of mission quality.',
        evidenceIds: pickEvidence(/schedul|document|budget|grant|organi|track|manag|admin/i, 3),
      },
    ];
  } else if (domain.primary === 'sales') {
    superpowers = [
      {
        title: 'Pipeline Growth & Consultative Deal Execution',
        detail: `Across ${meta.yearsLabel} (including ${meta.primaryRole} at ${meta.primaryEmployer}), you build trusted buyer relationships and move opportunities cleanly from discovery to close.`,
        evidenceIds: pickEvidence(/sales|pipeline|quota|revenue|close|prospect|account|deal|arr|client/i, 0),
      },
      {
        title: 'Measurable Revenue Impact & Territory Discipline',
        detail: `You track conversion metrics and forecasting rigorously${meta.topSkills.length ? ` using ${meta.topSkills.slice(0, 4).join(', ')}` : ''}.`,
        evidenceIds: pickEvidence(/\d+%|\$|quota|forecast|crm|salesforce|hubspot|growth|expand|renew/i, 1),
      },
      {
        title: 'Executive Discovery & Cross-Team Deal Alignment',
        detail: 'You coordinate solutions, marketing, and leadership stakeholders to craft tailored proposals that resonate with buyers.',
        evidenceIds: pickEvidence(/proposal|executive|stakeholder|partner|present|demo|negotiat|solution/i, 2),
      },
      {
        title: meta.certs.length ? `Verified Credentials (${meta.certs.slice(0, 2).join(' · ')})` : 'Account Retention & Long-Term Client Trust',
        detail: 'You pair responsive follow-through with practical business value so accounts stay and expand.',
        evidenceIds: pickEvidence(/retain|retention|renew|expand|upsell|relationship|client|account/i, 3),
      },
    ];
  } else {
    // Engineering, Data, ProductOps, Marketing, Design, Finance, Client, or General
    const p = domain.primary;
    superpowers = [
      {
        title:
          p === 'engineering'
            ? 'End-to-End Technical Delivery & Scalable Systems'
            : p === 'marketing'
              ? 'Full-Funnel Campaign Execution & Brand Growth'
              : p === 'design'
                ? 'Human-Centered Product Design & Systems Thinking'
                : p === 'finance'
                  ? 'Structured Financial & Operational Decision Support'
                  : 'Cross-Functional Execution & Structured Delivery',
        detail: `Across ${meta.yearsLabel} (including ${meta.primaryRole} at ${meta.primaryEmployer}), you turn complex priorities into repeatable execution plans and tangible outcomes.`,
        evidenceIds: pickEvidence(/led|managed|directed|built|delivered|launched|designed|owned|coordinated/i, 0),
      },
      {
        title:
          p === 'data'
            ? 'Data-Driven Visibility, Dashboards & Root-Cause Insight'
            : 'Measurable Outcomes & Practical Problem Solving',
        detail: `You back decisions with real evidence${meta.topSkills.length ? ` using tools like ${meta.topSkills.slice(0, 4).join(', ')}` : ''}, helping teams spot bottlenecks early and improve reliability.`,
        evidenceIds: pickEvidence(/\d+%|sql|tableau|looker|power bi|splunk|dashboard|metric|kpi|analy|root-cause|reduc|cut|sav/i, 1),
      },
      {
        title:
          p === 'client'
            ? 'Stakeholder Alignment, Client Trust & Smooth Adoption'
            : 'Clear Communication & Cross-Team Collaboration',
        detail: 'You bridge different teams smoothly, translating needs into clear requirements, documentation, workshops, or playbooks that people actually adopt.',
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
  }

  // 2. Domain-specific Best-Fit Target Titles & Hidden High-Match Roles
  const bestFitTitles = [];
  const hiddenHighMatchRoles = [];

  if (recentRoles[0]) {
    bestFitTitles.push({
      title: recentRoles[0],
      salaryBand: 'Direct Seniority Match',
      why: `Directly mirrors your most recent scope at ${meta.primaryEmployer} (${meta.yearsLabel} overall track record).`,
    });
  }

  const pushUnique = (arr, items) => {
    for (const item of items) {
      if (arr.length >= 4) break;
      const tLow = item.title.toLowerCase();
      const tCore = tLow.split('/')[0].replace(/\([^)]*\)/g, '').trim();
      if (
        !arr.some((x) => {
          const xLow = x.title.toLowerCase();
          const xCore = xLow.split('/')[0].replace(/\([^)]*\)/g, '').trim();
          return xLow === tLow || xCore === tCore || xLow.includes(tCore) || tCore.includes(xCore);
        })
      ) {
        arr.push(item);
      }
    }
  };

  if (domain.primary === 'proposal') {
    const clearedNote = domain.hasClearance
      ? ' Your active security clearance also qualifies you for cleared roles at a higher compensation tier.'
      : '';
    pushUnique(bestFitTitles, [
      {
        title: 'Proposal Specialist / Bid Specialist',
        salaryBand: domain.hasClearance ? '$95k - $130k' : '$82k - $118k',
        why: `Direct match to your RFP analysis, compliance matrices, SME coordination, schedules, and portal submissions across public and private sectors.${clearedNote}`,
      },
      {
        title: isExperienced ? 'Proposal Manager / Senior Proposal Coordinator' : 'Senior Proposal Coordinator',
        salaryBand: domain.hasClearance ? '$108k - $148k' : '$92k - $130k',
        why: 'Natural step up owning end-to-end proposal schedules, color review facilitation, resource planning, and final submission quality.',
      },
      {
        title: 'Proposal Operations & Production Specialist',
        salaryBand: domain.hasClearance ? '$95k - $132k' : '$85k - $120k',
        why: 'Matches your desktop publishing, editing, formatting, SharePoint workspace administration, and resume/boilerplate library management.',
      },
      {
        title: 'RFP & Bid Coordinator',
        salaryBand: '$85k - $120k',
        why: 'Strong fit across tech, consulting, healthcare, research, and enterprise bid teams needing APMP-grounded coordination and deadline reliability.',
      },
    ]);

    const hiddenCandidates = [];
    if (domain.hasCapture) {
      hiddenCandidates.push({
        title: 'Capture Coordinator / Capture Operations Specialist',
        salaryBand: domain.hasClearance ? '$112k - $150k' : '$98k - $135k',
        why: 'Directly connects your capture coordination, solicitation analysis, and proposal readiness background.',
      });
    }
    hiddenCandidates.push(
      {
        title: 'Project Coordinator / Operations Coordinator',
        salaryBand: '$85k - $122k',
        why: 'Building schedules, coordinating meetings, tracking resources, and keeping cross-functional SMEs on deadline transfer directly into Project & Operations Coordination in any industry.',
      },
      {
        title: 'SharePoint & Knowledge / Content Library Specialist',
        salaryBand: '$92k - $130k',
        why: 'Your SharePoint administration, file management, access control, and reusable boilerplate/resume libraries match high-demand Knowledge & Content Operations roles.',
      },
      {
        title: 'Technical Editor & Document Production Coordinator',
        salaryBand: '$85k - $122k',
        why: 'Directly leverages your desktop publishing, editing, formatting, and liaison work between subject matter experts, graphics, and editorial teams.',
      },
      {
        title: 'Procurement & Compliance Documentation Specialist',
        salaryBand: '$90k - $128k',
        why: 'Reviewing procurement documents, verifying RFP specifications, building compliance matrices, and managing portal submissions transfer cleanly into procurement and compliance roles.',
      }
    );
    pushUnique(hiddenHighMatchRoles, hiddenCandidates);
  } else if (domain.primary === 'engineering') {
    pushUnique(bestFitTitles, [
      { title: 'Senior Software Engineer / Full-Stack Engineer', salaryBand: '$140k - $185k', why: 'Direct match to your hands-on production engineering, architecture, and code delivery.' },
      { title: 'Solutions Engineer / Forward-Deployed Engineer', salaryBand: '$135k - $175k', why: 'Combines your technical build skills with direct stakeholder and customer problem-solving.' },
      { title: 'Platform / Systems Engineer', salaryBand: '$140k - $185k', why: 'Matches your infrastructure, reliability, and API/service integration track record.' },
    ]);
    pushUnique(hiddenHighMatchRoles, [
      { title: 'Technical Product Manager (TPM)', salaryBand: '$145k - $185k', why: 'Engineers who communicate clearly with stakeholders and understand user workflows command strong TPM offers.' },
      { title: 'Developer Advocate / Solutions Architect', salaryBand: '$140k - $180k', why: 'High-impact customer-facing engineering path rewarding technical depth plus clear explanation.' },
      { title: 'Engineering Operations / Release Lead', salaryBand: '$135k - $175k', why: 'Blends engineering rigor with CI/CD quality, reliability, and cross-team delivery.' },
      { title: 'AI / Automation Integration Engineer', salaryBand: '$145k - $190k', why: 'Applies your core software engineering skills to high-demand workflow and API integration roles.' },
    ]);
  } else if (domain.primary === 'data') {
    pushUnique(bestFitTitles, [
      { title: 'Senior Data Analyst / Analytics Manager', salaryBand: '$115k - $155k', why: 'Direct fit for your SQL, executive dashboarding, KPI reporting, and insight-to-action track record.' },
      { title: 'Business Intelligence (BI) Developer / Lead', salaryBand: '$120k - $158k', why: 'Matches your reporting architecture, data visualization, and metric governance experience.' },
      { title: 'Analytics Engineer', salaryBand: '$125k - $165k', why: 'Connects data modeling, clean pipelines, and reliable stakeholder reporting.' },
    ]);
    pushUnique(hiddenHighMatchRoles, [
      { title: 'Product Analytics Lead / Decision Scientist', salaryBand: '$135k - $175k', why: 'Product teams pay a premium for analysts who turn usage patterns into clear roadmap priorities.' },
      { title: 'Revenue Operations (RevOps) Analytics Lead', salaryBand: '$125k - $165k', why: 'Applies your data modeling and dashboarding directly to high-visibility commercial metrics.' },
      { title: 'Strategy & Business Operations (BizOps) Analyst', salaryBand: '$120k - $158k', why: 'Executives rely on data-fluent operators to diagnose bottlenecks and track quarterly goals.' },
      { title: 'Data Governance & Reporting Operations Lead', salaryBand: '$120k - $155k', why: 'Strong fit for keeping metric definitions, pipelines, and executive reporting clean across teams.' },
    ]);
  } else if (domain.primary === 'productOps') {
    pushUnique(bestFitTitles, [
      { title: 'Senior Product Operations Manager', salaryBand: '$125k - $165k', why: 'Matches your cross-functional planning, launch readiness, Agile workflows, and KPI tracking.' },
      { title: 'Technical Program Manager / Agile Delivery Lead', salaryBand: '$130k - $170k', why: 'Aligns with your end-to-end release coordination, risk/RACI governance, and multi-team delivery.' },
      { title: 'Business Operations & Strategy Manager', salaryBand: '$120k - $158k', why: 'Directly connects your operational cadence, stakeholder alignment, and process improvement.' },
      { title: 'Product Strategy & Launch Operations Lead', salaryBand: '$128k - $168k', why: 'Combines release readiness, cross-functional enablement, and executive roadmap visibility.' },
    ]);
    pushUnique(hiddenHighMatchRoles, [
      { title: 'Chief of Staff (Product / Operations / GTM)', salaryBand: '$140k - $180k', why: 'Executives hire Chiefs of Staff who already run quarterly planning, KPI dashboards, and cross-team alignment.' },
      { title: 'Revenue Operations (RevOps) / Business Systems Lead', salaryBand: '$130k - $168k', why: 'Companies pay a premium for builders who connect CRM data, reporting dashboards, and workflow automation.' },
      { title: 'Customer Solutions Architect / Enterprise Onboarding Lead', salaryBand: '$130k - $165k', why: 'Teams need trusted advisors who can translate business pain into configured workflows and smooth rollout.' },
      { title: 'Digital Transformation & Change Enablement Lead', salaryBand: '$125k - $160k', why: 'Your documentation, office hours, and cross-team rollout work match high-impact transformation leadership.' },
    ]);
  } else if (domain.primary === 'marketing') {
    pushUnique(bestFitTitles, [
      { title: 'Senior Growth / Lifecycle Marketing Manager', salaryBand: '$115k - $155k', why: 'Aligns with your campaign execution, messaging clarity, and funnel performance ownership.' },
      { title: 'Demand Generation / Digital Marketing Manager', salaryBand: '$110k - $150k', why: 'Matches your audience targeting, multi-channel optimization, and conversion tracking.' },
      { title: 'Brand & Content Marketing Lead', salaryBand: '$105k - $145k', why: 'Strong match for your storytelling, editorial calendar, and campaign launch execution.' },
    ]);
    pushUnique(hiddenHighMatchRoles, [
      { title: 'Product Marketing Manager (PMM)', salaryBand: '$130k - $170k', why: 'Bridges product launches, customer insights, and sales enablement, often at 15-25% higher comp.' },
      { title: 'Marketing Operations (MOps) Manager', salaryBand: '$120k - $158k', why: 'Rewards marketers who manage CRM automation, attribution reporting, and campaign tooling.' },
      { title: 'Customer Marketing & Advocacy Lead', salaryBand: '$115k - $150k', why: 'Turns customer stories, lifecycle messaging, and retention campaigns into measurable expansion.' },
      { title: 'Partner / Co-Marketing Manager', salaryBand: '$115k - $152k', why: 'Combines campaign execution with cross-company stakeholder coordination.' },
    ]);
  } else if (domain.primary === 'design') {
    pushUnique(bestFitTitles, [
      { title: 'Senior Product Designer / UX Lead', salaryBand: '$130k - $170k', why: 'Matches your end-to-end UX discovery, prototyping, and cross-functional product partnership.' },
      { title: 'UI/UX & Design Systems Designer', salaryBand: '$125k - $165k', why: 'Aligns with your reusable components, accessibility standards, and engineering handoffs.' },
      { title: 'UX Researcher / Service Designer', salaryBand: '$120k - $158k', why: 'Strong fit for translating user research and testing insights into clear product decisions.' },
    ]);
    pushUnique(hiddenHighMatchRoles, [
      { title: 'Design Operations (DesignOps) Lead', salaryBand: '$135k - $175k', why: 'Combines your design craft with scalable systems, research cadence, and cross-functional planning.' },
      { title: 'Product Manager (Design-Led)', salaryBand: '$140k - $180k', why: 'User-obsessed designers who already scope workflows and prioritize features transition naturally into PM.' },
      { title: 'Accessibility & Inclusive Design Specialist', salaryBand: '$125k - $162k', why: 'High-demand niche valuing structured UI audits, design systems, and compliance standards.' },
      { title: 'Brand & Experience Strategist', salaryBand: '$120k - $158k', why: 'Applies visual and research rigor to customer journeys and high-level experience strategy.' },
    ]);
  } else if (domain.primary === 'finance') {
    pushUnique(bestFitTitles, [
      { title: 'Senior Financial Analyst / FP&A Manager', salaryBand: '$115k - $155k', why: 'Directly connects your financial modeling, forecasting, variance analysis, and leadership reporting.' },
      { title: 'Senior Accountant / Finance Operations Manager', salaryBand: '$105k - $145k', why: 'Matches your GAAP accuracy, reconciliations, budgeting, and audit readiness.' },
      { title: 'Strategic Finance / Business Partner', salaryBand: '$125k - $165k', why: 'Combines analytical rigor with advising department leads on spend and growth trade-offs.' },
    ]);
    pushUnique(hiddenHighMatchRoles, [
      { title: 'Revenue Operations / Deal Desk Manager', salaryBand: '$120k - $160k', why: 'Companies value finance-trained thinkers who bring pricing discipline and clean forecasting to deals.' },
      { title: 'Procurement & Vendor Finance Lead', salaryBand: '$115k - $150k', why: 'Applies budgeting, contract analysis, and cost modeling to high-impact vendor spend management.' },
      { title: 'Risk, Compliance & Internal Controls Lead', salaryBand: '$115k - $155k', why: 'Directly leverages audit readiness, documentation rigor, and regulatory reporting.' },
      { title: 'Financial Systems / ERP Implementation Analyst', salaryBand: '$120k - $158k', why: 'Bridges accounting workflows with NetSuite, SAP, Workday, or reporting automation.' },
    ]);
  } else if (domain.primary === 'healthcare') {
    if (domain.isClinicalTrials) {
      const prefix = domain.seniority === 'Director / Principal' ? 'Associate Director / Director, ' : domain.seniority === 'Senior / Manager' ? 'Senior ' : '';
      pushUnique(bestFitTitles, [
        { title: `${prefix}Clinical Trial Manager (CTM) / Clinical Operations Manager`, salaryBand: '$130k - $175k', why: 'Directly matches your Phase I-III study execution, CRO oversight, site monitoring, and regulatory compliance.' },
        { title: `${prefix}Clinical Operations & Regulatory Affairs Lead`, salaryBand: '$125k - $168k', why: 'Aligns with your IRB submissions, ICH-GCP / FDA 21 CFR Part 11 readiness, and Veeva Vault eTMF mastery.' },
        { title: 'Clinical Study Startup & Site Operations Manager', salaryBand: '$118k - $155k', why: 'Matches your protocol launch execution, Medidata Rave EDC workflows, and investigator site coordination.' },
        { title: 'Clinical Research Quality & Inspection Readiness Lead', salaryBand: '$120k - $160k', why: 'Connects your eTMF audit readiness, CAPA follow-through, and GCP compliance standards.' },
      ]);
      pushUnique(hiddenHighMatchRoles, [
        { title: 'Biotech Clinical Systems & eTMF / EDC Operations Lead', salaryBand: '$135k - $175k', why: 'Sponsors and CROs pay a premium for clinical leaders who already own Veeva Vault eTMF, CTMS, and Medidata Rave workflows.' },
        { title: 'Regulatory Affairs & FDA Submission Operations Manager', salaryBand: '$130k - $172k', why: 'Your IRB/IND documentation rigor and 21 CFR Part 11 audit experience transfer directly into Regulatory Operations.' },
        { title: 'Clinical Vendor / CRO Alliance & Outsourcing Manager', salaryBand: '$128k - $168k', why: 'Managing CRO deliverables, study timelines, and site budgets translates directly into high-visibility alliance management.' },
        { title: 'Pharmacovigilance & Clinical Quality Assurance (GCP QA) Lead', salaryBand: '$125k - $165k', why: 'Deep protocol compliance and inspection-readiness experience make you an ideal internal GCP QA partner.' },
      ]);
    } else {
      pushUnique(bestFitTitles, [
        { title: 'Clinical Operations Coordinator / Manager', salaryBand: '$85k - $125k', why: 'Direct match to your clinical workflows, care coordination, and compliance discipline.' },
        { title: 'Healthcare Program / Quality Coordinator', salaryBand: '$82k - $118k', why: 'Matches your HIPAA documentation standards, patient safety focus, and team alignment.' },
        { title: 'Care Management / Patient Services Lead', salaryBand: '$80k - $115k', why: 'Aligns with your cross-disciplinary communication and structured follow-through.' },
      ]);
      pushUnique(hiddenHighMatchRoles, [
        { title: 'Health Informatics / EHR Implementation Specialist', salaryBand: '$95k - $135k', why: 'Hospitals and health-tech vendors actively hire clinical-fluent staff to train teams and configure Epic/EHR workflows.' },
        { title: 'Clinical Research Coordinator / Regulatory Specialist', salaryBand: '$88k - $125k', why: 'Your documentation precision, protocol compliance, and patient coordination map directly to clinical trials.' },
        { title: 'Healthcare Compliance & Quality Assurance Analyst', salaryBand: '$90k - $128k', why: 'Payers and hospital networks need detail-oriented healthcare pros for accreditation and audit readiness.' },
        { title: 'Digital Health Customer Success / Clinical Enablement', salaryBand: '$95k - $135k', why: 'Remote health-tech companies pay well for domain insiders who speak clinicians’ language.' },
      ]);
    }
  } else if (domain.primary === 'cybersecurity') {
    pushUnique(bestFitTitles, [
      { title: 'Senior Cybersecurity GRC / Compliance Manager', salaryBand: '$135k - $178k', why: 'Direct match to your SOC 2, ISO 27001, NIST, FedRAMP, and security audit leadership.' },
      { title: 'Cloud Security / Information Security Engineer', salaryBand: '$140k - $185k', why: 'Aligns with your IAM, Zero Trust architecture, SIEM monitoring, and vulnerability management.' },
      { title: 'Security Risk & Assurance Lead', salaryBand: '$130k - $172k', why: 'Connects technical security controls with executive risk reporting and regulatory readiness.' },
      { title: 'Enterprise InfoSec Program Manager', salaryBand: '$135k - $175k', why: 'Matches your cross-team remediation tracking, audit coordination, and security governance.' },
    ]);
    pushUnique(hiddenHighMatchRoles, [
      { title: 'Trust & Security Assurance Lead (Customer-Facing)', salaryBand: '$140k - $180k', why: 'Enterprise software vendors pay top comp for security pros who guide Fortune 500 buyers through audits.' },
      { title: 'AI Governance & Security Risk Manager', salaryBand: '$145k - $190k', why: 'Applies NIST and GRC frameworks directly to fast-growing enterprise AI safety and compliance.' },
      { title: 'Third-Party & Vendor Security Risk Lead', salaryBand: '$130k - $170k', why: 'Direct match for running security questionnaires, vendor assessments, and continuous control monitoring.' },
      { title: 'DevSecOps & Cloud Compliance Architect', salaryBand: '$145k - $190k', why: 'Bridges engineering pipelines with automated compliance checks and Zero Trust controls.' },
    ]);
  } else if (domain.primary === 'legal') {
    pushUnique(bestFitTitles, [
      { title: 'Contracts Manager / Contracts Specialist', salaryBand: '$98k - $140k', why: 'Direct match to your contract review, compliance tracking, and stakeholder coordination.' },
      { title: 'Regulatory Compliance / Risk Analyst', salaryBand: '$95k - $135k', why: 'Aligns with your policy interpretation, audit documentation, and governance rigor.' },
      { title: 'Legal Operations Specialist / Senior Paralegal', salaryBand: '$88k - $125k', why: 'Matches your structured legal research, drafting, and matter/document management.' },
    ]);
    pushUnique(hiddenHighMatchRoles, [
      { title: 'Commercial Deal Desk & Procurement Negotiator', salaryBand: '$110k - $150k', why: 'Enterprise teams need contract-fluent pros who can accelerate vendor and customer redlines safely.' },
      { title: 'Privacy & Governance Program Manager', salaryBand: '$115k - $155k', why: 'Your policy analysis and regulatory rigor transfer directly into high-growth privacy/AI governance teams.' },
      { title: 'Public Policy & Government Affairs Analyst', salaryBand: '$95k - $135k', why: 'Combines regulatory fluency with clear brief writing and cross-agency coordination.' },
      { title: 'Vendor Risk & Subcontracts Administrator', salaryBand: '$100k - $138k', why: 'Direct fit for managing compliance clauses, renewals, and supplier obligations.' },
    ]);
  } else if (domain.primary === 'hr') {
    pushUnique(bestFitTitles, [
      { title: 'People Operations / HR Manager', salaryBand: '$95k - $135k', why: 'Direct fit for your HR systems, employee lifecycle support, and manager partnership.' },
      { title: 'Senior Talent Acquisition Partner / Recruiter', salaryBand: '$95k - $135k', why: 'Matches your full-cycle hiring coordination, structured interviews, and stakeholder alignment.' },
      { title: 'HR Business Partner (HRBP) / Generalist', salaryBand: '$95k - $138k', why: 'Connects policy guidance, employee relations, and organizational planning.' },
    ]);
    pushUnique(hiddenHighMatchRoles, [
      { title: 'People Analytics & HRIS Systems Specialist', salaryBand: '$105k - $145k', why: 'Organizations pay a premium for HR professionals who keep Workday/HRIS data and reporting clean.' },
      { title: 'Learning & Development / Enablement Program Manager', salaryBand: '$100k - $138k', why: 'Turns your onboarding, coaching, and facilitation experience into company-wide growth programs.' },
      { title: 'Employer Brand & Recruiting Operations Lead', salaryBand: '$105k - $142k', why: 'Improves hiring velocity, ATS workflows, and candidate experience across every department.' },
      { title: 'Change Management & Internal Communications Lead', salaryBand: '$105k - $140k', why: 'Uses your people-first communication skills to guide teams smoothly through organizational shifts.' },
    ]);
  } else if (domain.primary === 'sales') {
    pushUnique(bestFitTitles, [
      { title: 'Account Executive / Enterprise Sales Manager', salaryBand: '$115k - $175k OTE', why: 'Direct match to your pipeline development, consultative discovery, and deal execution.' },
      { title: 'Business Development Manager', salaryBand: '$105k - $155k', why: 'Matches your territory planning, outbound outreach, and strategic opportunity growth.' },
      { title: 'Strategic Account Manager', salaryBand: '$105k - $150k', why: 'Aligns with your executive relationship management, renewals, and account expansion.' },
    ]);
    pushUnique(hiddenHighMatchRoles, [
      { title: 'Strategic Partnerships & Alliances Manager', salaryBand: '$120k - $165k', why: 'Applies your relationship building and negotiation to channel and co-selling agreements.' },
      { title: 'Sales Enablement Manager', salaryBand: '$115k - $155k', why: 'Turns your real buyer knowledge into playbooks, onboarding, and messaging that lift team win rates.' },
      { title: 'Customer Success Manager (Enterprise)', salaryBand: '$105k - $145k', why: 'Lower-stress quota profile rewarding consultative account leadership and renewal ownership.' },
      { title: 'Capture / Commercial Bid Lead', salaryBand: '$115k - $158k', why: 'Combines buyer discovery with coordinating tailored enterprise proposals.' },
    ]);
  } else if (domain.primary === 'comms') {
    pushUnique(bestFitTitles, [
      { title: 'Corporate Communications Manager', salaryBand: '$95k - $135k', why: 'Direct match to your executive messaging, multi-channel writing, and stakeholder coordination.' },
      { title: 'Senior Technical Writer / Editorial Lead', salaryBand: '$95k - $132k', why: 'Aligns with your clear editing, SME interviewing, and structured publication management.' },
      { title: 'Public Relations / Media Relations Specialist', salaryBand: '$85k - $125k', why: 'Matches your brand narrative discipline, press/editorial craft, and deadline reliability.' },
    ]);
    pushUnique(hiddenHighMatchRoles, [
      { title: 'Internal Communications & Change Comms Lead', salaryBand: '$105k - $142k', why: 'Large organizations pay well for clear writers who align employees during transitions and launches.' },
      { title: 'Proposal & Bid Writer / Content Strategist', salaryBand: '$95k - $132k', why: 'Your editing rigor, SME interviews, and deadline focus translate directly to high-value proposals.' },
      { title: 'Knowledge Management & Documentation Lead', salaryBand: '$100k - $135k', why: 'Companies need strong editors to organize playbooks, help centers, and internal wikis.' },
      { title: 'Executive Communications Speechwriter / Advisor', salaryBand: '$115k - $155k', why: 'Turns sharp storytelling and calm stakeholder partnering into direct leadership visibility.' },
    ]);
  } else if (domain.primary === 'supplyChain') {
    pushUnique(bestFitTitles, [
      { title: 'Supply Chain Operations Manager', salaryBand: '$100k - $140k', why: 'Direct match to your inventory, vendor coordination, and fulfillment planning.' },
      { title: 'Procurement & Sourcing Specialist', salaryBand: '$90k - $128k', why: 'Aligns with your supplier management, purchasing accuracy, and cost control.' },
      { title: 'Demand / Logistics Planner', salaryBand: '$88k - $125k', why: 'Matches your forecasting discipline, ERP tracking, and schedule reliability.' },
    ]);
    pushUnique(hiddenHighMatchRoles, [
      { title: 'Vendor Management & Strategic Sourcing Lead', salaryBand: '$110k - $148k', why: 'Applies supplier negotiation and SLA oversight across IT, services, and enterprise spend.' },
      { title: 'Operations & Process Improvement Lead', salaryBand: '$105k - $142k', why: 'Rewards root-cause problem solving, cycle-time reduction, and cross-site standardization.' },
      { title: 'ERP / Supply Chain Systems Analyst', salaryBand: '$105k - $145k', why: 'Bridges real warehouse/procurement workflows with SAP, Oracle, or NetSuite configuration.' },
      { title: 'Fulfillment & Business Continuity Coordinator', salaryBand: '$95k - $132k', why: 'Uses risk planning and vendor coordination to keep critical operations resilient.' },
    ]);
  } else if (domain.primary === 'education') {
    pushUnique(bestFitTitles, [
      { title: 'Program Coordinator / Program Manager', salaryBand: '$75k - $110k', why: 'Direct fit for your structured program delivery, scheduling, and stakeholder outreach.' },
      { title: 'Research & Evaluation Specialist', salaryBand: '$78k - $115k', why: 'Matches your qualitative/quantitative analysis, reporting, and evidence-based synthesis.' },
      { title: 'Curriculum & Training Specialist', salaryBand: '$78k - $112k', why: 'Aligns with your instructional communication, facilitation, and learner support.' },
    ]);
    pushUnique(hiddenHighMatchRoles, [
      { title: 'Corporate Learning & Development (L&D) / Enablement Specialist', salaryBand: '$90k - $128k', why: 'Companies actively hire educators to design onboarding, training workshops, and playbooks.' },
      { title: 'Grants & Institutional Proposals Coordinator', salaryBand: '$85k - $120k', why: 'Combines research, structured writing, and compliance reporting for foundations and nonprofits.' },
      { title: 'UX Research / Insights Associate', salaryBand: '$92k - $130k', why: 'Qualitative interviewing, sociology/research methods, and synthesizing human insights transfer directly.' },
      { title: 'Community Operations & Partnerships Manager', salaryBand: '$85k - $122k', why: 'Turns outreach, event coordination, and empathetic facilitation into mission-driven operations.' },
    ]);
  } else if (domain.primary === 'client') {
    pushUnique(bestFitTitles, [
      { title: 'Enterprise Customer Success Manager', salaryBand: '$110k - $150k', why: 'Direct match to your client advising, onboarding, adoption, and renewal alignment.' },
      { title: 'Client Implementation / Onboarding Lead', salaryBand: '$110k - $148k', why: 'Aligns with your structured project rollout, CRM configuration, and customer training.' },
      { title: 'Solutions Consultant / Client Services Manager', salaryBand: '$115k - $155k', why: 'Matches your ability to translate customer needs into practical configured solutions.' },
    ]);
    pushUnique(hiddenHighMatchRoles, [
      { title: 'Customer Operations & Enablement Lead', salaryBand: '$118k - $155k', why: 'Builds the playbooks, health dashboards, and onboarding systems that scale customer teams.' },
      { title: 'Solutions Architect / Technical Account Manager', salaryBand: '$125k - $165k', why: 'Higher-comp path for client leaders who enjoy pairing business advice with systems depth.' },
      { title: 'Change Management & Adoption Consultant', salaryBand: '$115k - $155k', why: 'Your training, office hours, and stakeholder alignment directly match enterprise adoption roles.' },
      { title: 'Partner Success & Alliances Manager', salaryBand: '$115k - $152k', why: 'Applies account nurturing and joint execution to strategic partner ecosystems.' },
    ]);
  } else if (domain.primary === 'retail') {
    pushUnique(bestFitTitles, [
      { title: 'Multi-Unit / District Operations Manager', salaryBand: '$115k - $155k', why: 'Directly scales your P&L ownership, team leadership, and store execution across multiple locations.' },
      { title: 'Regional Retail Operations Manager', salaryBand: '$110k - $150k', why: 'Matches your operational audits, shrinkage reduction, labor planning, and customer satisfaction metrics.' },
      { title: 'Store Director / Flagship General Manager', salaryBand: '$105k - $145k', why: 'Direct match to managing high-volume annual store revenue, large associate teams, and hiring pipelines.' },
    ]);
    pushUnique(hiddenHighMatchRoles, [
      { title: 'Corporate Field Operations & Retail Strategy Manager', salaryBand: '$120k - $160k', why: 'HQ retail & consumer brands hire experienced store GMs to design operational playbooks and nationwide rollouts.' },
      { title: 'Regional Area Operations Manager (Logistics / Fulfillment)', salaryBand: '$115k - $155k', why: 'Managing 50–100+ associates, inventory controls, and daily throughput transfers directly into logistics and fulfillment leadership.' },
      { title: 'Merchandising & Supply Chain Operations Manager', salaryBand: '$110k - $148k', why: 'Your cycle-count accuracy, inventory shrinkage control, and demand execution fit corporate merchandising ops.' },
      { title: 'Workforce Enablement & Field Training Manager', salaryBand: '$105k - $140k', why: 'Hiring, coaching, and elevating dozens of associates prepares you to lead regional training and retention programs.' },
    ]);
  } else {
    // Truly dynamic general fallback grounded in the candidate's actual roles & skills (never hardcoded SaaS/RevOps!)
    const skillStr = meta.topSkills.slice(0, 3).join(', ') || 'cross-functional coordination';
    const baseRole = recentRoles[0] || 'Operations Specialist';
    pushUnique(bestFitTitles, [
      { title: `Senior ${baseRole.replace(/^Senior\s+/i, '')}`, salaryBand: 'Next-Level Growth Band', why: `Natural step up building directly on your ${meta.yearsLabel} in ${baseRole} and ${skillStr}.` },
      { title: 'Operations & Program Coordinator', salaryBand: 'Market Competitive', why: `Aligns with your structured execution, documentation, and hands-on skills in ${skillStr}.` },
      { title: 'Project Delivery & Stakeholder Specialist', salaryBand: 'Market Competitive', why: 'Matches your proven ability to keep multi-team deliverables organized and on schedule.' },
      { title: 'Business Process & Documentation Lead', salaryBand: 'Market Competitive', why: 'Strong fit for turning complex requirements into clean, dependable workflows.' },
    ]);
    pushUnique(hiddenHighMatchRoles, [
      { title: 'Operations & Enablement Manager', salaryBand: 'Step-Up Band', why: `Your track record combining ${skillStr} with reliable coordination prepares you to lead operational playbooks.` },
      { title: 'Project Management Office (PMO) Specialist', salaryBand: 'Step-Up Band', why: 'Organizations value detail-oriented coordinators who keep schedules, deliverables, and reviews moving cleanly.' },
      { title: 'Knowledge & Workflow Systems Lead', salaryBand: 'Step-Up Band', why: 'Applies your documentation and file/process organization directly to higher-impact systems roles.' },
      { title: 'Client & Partner Operations Coordinator', salaryBand: 'Step-Up Band', why: 'Uses your clear communication and deadline follow-through in external-facing delivery teams.' },
    ]);
  }

  return {
    domain,
    superpowers: superpowers.slice(0, 4),
    bestFitTitles: bestFitTitles.slice(0, 4),
    hiddenHighMatchRoles: hiddenHighMatchRoles.slice(0, 4),
  };
}

// Dynamic Boolean Search Launchers tailored to ANY uploaded resume's actual field, titles, skills & location
// Strictly pre-filtered to RECENT postings (Past 7/14/30 Days, sorted newest first) with ZipRecruiter/aggregator spam excluded!
export function buildDynamicLaunchers(resume, maxAgeDays = 7) {
  const meta = getProfileMeta(resume);
  const strengths = buildDynamicStrengths(resume);
  const domain = strengths.domain;
  const titles = strengths.bestFitTitles
    .slice(0, 3)
    .map((t) => t.title.split('/')[0].replace(/^(Federal|GovCon)\s+/i, '').trim())
    .filter(Boolean);
  const skills = meta.topSkills.slice(0, 2);
  const titleBool = `(${titles.map((t) => `"${t}"`).join(' OR ')})`;
  const skillBool = skills.length ? ` AND (${skills.map((s) => `"${s}"`).join(' OR ')})` : '';
  const loc = stripStreetAddressToCityState(meta.location || '').cleaned || 'United States';
  const cityToken = loc.split(',')[0].trim() || 'Remote';

  const days = maxAgeDays <= 7 ? 7 : maxAgeDays <= 14 ? 14 : 30;
  const liTpr = days === 7 ? 'r604800' : days === 14 ? 'r1209600' : 'r2592000';
  const googleTbs = days <= 7 ? 'qdr:w' : 'qdr:m';
  const dayLabel = `Past ${days}d`;
  const noAgg = '-site:ziprecruiter.com -site:jooble.org -site:lensa.com';

  const launchers = [
    {
      platform: `LinkedIn Jobs (${dayLabel} · Newest)`,
      description: `Fresh ${loc} & Remote postings for ${titles.slice(0, 2).join(' & ')} sorted newest first`,
      url: `https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(titleBool + (domain.primary === 'proposal' ? '' : skillBool))}&location=${encodeURIComponent(loc)}&f_TPR=${liTpr}&sortBy=DD`,
    },
    {
      platform: `Indeed (${dayLabel} · By Date)`,
      description: `Verified recent openings near ${loc} aligned with ${titles[0] || meta.primaryRole}`,
      url: `https://www.indeed.com/jobs?q=${encodeURIComponent(titleBool + (skills[0] ? ` "${skills[0]}"` : ''))}&l=${encodeURIComponent(loc)}&fromage=${days}&sort=date`,
    },
  ];

  if (domain.hasClearance || domain.isGovCon || domain.primary === 'proposal') {
    if (domain.hasClearance) {
      launchers.push({
        platform: 'ClearanceJobs (Newest First)',
        description: `Fresh cleared ${titles[0] || meta.primaryRole} openings near ${loc} matching your clearance`,
        url: `https://www.clearancejobs.com/jobs?keywords=${encodeURIComponent(titles[0] || meta.primaryRole)}&location=${encodeURIComponent(loc)}&sort=date`,
      });
    } else {
      launchers.push({
        platform: 'USAJOBS (Newest First)',
        description: `Fresh federal & public-sector openings matching ${titles[0] || meta.primaryRole}`,
        url: `https://www.usajobs.gov/Search/Results?k=${encodeURIComponent(titles[0] || meta.primaryRole)}&l=${encodeURIComponent(loc)}&s=startdate&sd=desc`,
      });
    }
    launchers.push({
      platform: `Direct Employer ATS (${dayLabel})`,
      description: 'Direct Workday, Greenhouse, Lever & Ashby portals — zero ZipRecruiter redirects',
      url: `https://www.google.com/search?tbs=${googleTbs}&q=${encodeURIComponent(`(site:myworkdayjobs.com OR site:boards.greenhouse.io OR site:job-boards.greenhouse.io OR site:jobs.lever.co OR site:jobs.ashbyhq.com) ${titleBool} ("${cityToken}" OR "Remote") ${noAgg}`)}`,
    });
  } else {
    launchers.push(
      {
        platform: `Greenhouse & Ashby Direct (${dayLabel})`,
        description: 'Official direct-company ATS boards posted recently — no aggregator spam',
        url: `https://www.google.com/search?tbs=${googleTbs}&q=${encodeURIComponent(`(site:boards.greenhouse.io OR site:job-boards.greenhouse.io OR site:jobs.ashbyhq.com) ${titleBool} ("Remote" OR "${cityToken}") ${noAgg}`)}`,
      },
      {
        platform: `Lever & Workday Direct (${dayLabel})`,
        description: 'Direct employer Lever & Workday portals matching your verified skills',
        url: `https://www.google.com/search?tbs=${googleTbs}&q=${encodeURIComponent(`(site:jobs.lever.co OR site:myworkdayjobs.com) ${titleBool} ${skills.slice(0, 1).map((s) => `"${s}"`).join(' ')} ${noAgg}`)}`,
      }
    );
  }

  return launchers;
}

// Generate 6 diverse, field-authentic role match blueprints strictly grounded in the uploaded resume's actual skills & experience!
// ZERO unrelated distractor jobs (no fake Embedded Firmware / ICU Nursing cards) and ZERO unverified specializations.
export function buildDynamicStarterJobs(resume) {
  const meta = getProfileMeta(resume);
  const strengths = buildDynamicStrengths(resume);
  const domain = strengths.domain;
  const best = strengths.bestFitTitles || [];
  const hidden = strengths.hiddenHighMatchRoles || [];
  const primaryTitle = best[0]?.title || meta.primaryRole;
  const secondTitle = best[1]?.title || best[0]?.title || meta.primaryRole;
  const thirdTitle = best[2]?.title || best[1]?.title || primaryTitle;
  const hidden1 = hidden[0]?.title || 'Operations & Program Coordinator';
  const hidden2 = hidden[1]?.title || 'Knowledge & Process Specialist';
  const hidden3 = hidden[2]?.title || 'Stakeholder & Compliance Coordinator';
  const s1 = meta.topSkills.slice(0, 6);
  const s2 = meta.topSkills.slice(0, 4);
  const loc = meta.location ? `${meta.location} (Hybrid / Remote)` : 'Remote (US)';
  const launchers = buildDynamicLaunchers(resume);
  const ts = Date.now();

  if (domain.primary === 'proposal') {
    const clearedNote = domain.hasClearance
      ? '\n- Active security clearance (Secret or Top Secret) is a strong plus.'
      : '';
    return [
      {
        id: `bench-1-${ts}`,
        source: 'Direct Role Match · Ready to Tailor',
        company: 'Enterprise & Public-Sector Bid Teams (Role Blueprint)',
        title: primaryTitle,
        location: loc,
        salary: best[0]?.salaryBand && best[0].salaryBand !== 'Direct Seniority Match' ? best[0].salaryBand : '$88,000 - $120,000',
        applyUrl: launchers[0].url,
        hiringContact: 'Proposal Operations Hiring Manager',
        description: `We are hiring a ${primaryTitle} to keep multi-author RFP, RFI, and RFQ responses organized, compliant, and delivered on time across commercial and public-sector opportunities.\n\nKey Responsibilities:\n- Coordinate end-to-end proposal schedules, kickoff/status meetings, compliance matrices, and final portal or email submissions.\n- Facilitate color reviews (Pink, Red, Gold), consolidate reviewer comments, and distribute actionable feedback reports.\n- Administer proposal SharePoint workspaces, file management, access permissions, and clean version control using ${s1.join(', ') || 'Microsoft Office and SharePoint'}.\n\nQualifications:\n- ${Math.max(3, meta.yearsCount - 1)}+ years coordinating proposals across consulting, research, technology, healthcare, or contracting teams.\n- APMP Foundation certification or structured proposal lifecycle experience preferred.${clearedNote}`,
      },
      {
        id: `bench-2-${ts}`,
        source: 'Best-Fit Core Match · Ready to Tailor',
        company: 'Consulting, Research & Tech Bid Desks (Role Blueprint)',
        title: secondTitle,
        location: loc,
        salary: best[1]?.salaryBand || '$92,000 - $128,000',
        applyUrl: launchers[1]?.url || launchers[0].url,
        hiringContact: 'Director of Proposals',
        description: `Seeking a ${secondTitle} to partner closely with Proposal Managers, subject matter experts, and graphics/editorial teams on complex RFP responses.\n\nWhat You Will Do:\n- Analyze RFP and procurement specifications, build outlines and compliance checklists, and track contributor milestones.\n- Compile and tailor staff resumes, past performance summaries, and reusable boilerplate content.\n- Ensure final formatting, editing accuracy, and compliant on-time submission through client portals using ${s1.join(', ') || 'Microsoft Office, RFP Analysis, and SharePoint'}.${clearedNote}`,
      },
      {
        id: `bench-3-${ts}`,
        source: 'Step-Up Role Match · Ready to Tailor',
        company: 'Mid-Size & Enterprise Organizations (Role Blueprint)',
        title: thirdTitle,
        location: loc,
        salary: best[2]?.salaryBand || '$98,000 - $135,000',
        applyUrl: launchers[0].url,
        hiringContact: 'Head of Bid & Proposal Operations',
        description: `Hiring a ${thirdTitle} to oversee proposal production workflows, quality reviews, and document standards across simultaneous submissions.\n\nKey Responsibilities:\n- Own proposal production calendars, desktop publishing, formatting templates, editing reviews, and delivery logistics.\n- Serve as SharePoint administrator for proposal collaboration sites, boilerplate repositories, and sensitive materials.\n- Coordinate closely with internal stakeholders, SMEs, and proposal leads to keep schedules and compliance on track.${clearedNote}`,
      },
      {
        id: `bench-4-${ts}`,
        source: 'Transferable Match · Broad Industry Fit',
        company: 'Technology, Research & Healthcare Teams (Role Blueprint)',
        title: hidden1,
        location: loc,
        salary: hidden[0]?.salaryBand || '$85,000 - $120,000',
        applyUrl: `https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(`"${hidden1.split('/')[0].trim()}"`)}&location=${encodeURIComponent(meta.location || 'United States')}&f_TPR=r604800&sortBy=DD`,
        hiringContact: 'Program & Operations Hiring Lead',
        description: `Seeking a detail-oriented ${hidden1} who excels at turning complex multi-team requirements into structured schedules, clean documentation, and reliable on-time delivery.\n\nWhat You Will Do:\n- Build and maintain project schedules, administrative trackers, and milestone checklists across cross-functional teams.\n- Serve as central liaison coordinating meetings, gathering inputs from subject matter experts, and tracking action items to completion.\n- Maintain organized SharePoint collaboration workspaces, file management standards, and stakeholder status communications using ${s2.join(', ') || 'Microsoft Office and SharePoint'}.`,
      },
      {
        id: `bench-5-${ts}`,
        source: 'Transferable Match · Systems & Content',
        company: 'Enterprise Knowledge & Content Teams (Role Blueprint)',
        title: hidden2,
        location: 'Remote / Hybrid (US)',
        salary: hidden[1]?.salaryBand || '$92,000 - $128,000',
        applyUrl: `https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(`"${hidden2.split('/')[0].trim()}"`)}&location=${encodeURIComponent(meta.location || 'United States')}&f_TPR=r604800&sortBy=DD`,
        hiringContact: 'Knowledge Management Hiring Lead',
        description: `Hiring a ${hidden2} to manage SharePoint libraries, document control standards, and reusable institutional content.\n\nKey Responsibilities:\n- Administer SharePoint sites, folder taxonomies, access permissions, and sensitive/proprietary document repositories.\n- Curate, update, and standardize boilerplate libraries, staff bios/resumes, past performance records, and templates.\n- Partner with internal teams to ensure fast retrieval, version accuracy, and clean file management across ${s2.join(', ') || 'SharePoint and Microsoft Office'}.`,
      },
      {
        id: `bench-6-${ts}`,
        source: 'Transferable Match · Editorial & Production',
        company: 'Research, Healthcare & Consulting Publishers (Role Blueprint)',
        title: hidden3,
        location: loc,
        salary: hidden[2]?.salaryBand || '$85,000 - $122,000',
        applyUrl: `https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(`"${hidden3.split('/')[0].trim()}"`)}&location=${encodeURIComponent(meta.location || 'United States')}&f_TPR=r604800&sortBy=DD`,
        hiringContact: 'Editorial & Production Manager',
        description: `Seeking a ${hidden3} to bridge technical subject matter experts, graphics, and document production teams on high-stakes client deliverables.\n\nWhat You Will Do:\n- Edit, proofread, and format multi-author documents for voice consistency, visual polish, and compliance with client specifications.\n- Manage desktop publishing, document layout, review cycles, comment adjudication, and final soft-copy or print production.\n- Apply hands-on fluency in Microsoft Office, SharePoint, editing, and file management.`,
      },
    ];
  }

  if (domain.primary === 'healthcare' && domain.isClinicalTrials) {
    return [
      {
        id: `bench-1-${ts}`,
        source: 'Direct Role Match · Ready to Tailor',
        company: 'Biotech & Pharma Sponsors (Role Blueprint)',
        title: primaryTitle,
        location: loc,
        salary: '$130,000 - $175,000',
        applyUrl: launchers[0].url,
        hiringContact: 'VP of Clinical Operations',
        description: `We are seeking a ${primaryTitle} to lead multi-center Phase I-III clinical trials, CRO oversight, and FDA inspection readiness.\n\nKey Responsibilities:\n- Own study startup, IRB submissions, site monitoring oversight, and protocol compliance aligned with ICH E6(R2) GCP and FDA 21 CFR Part 11.\n- Manage clinical trial documentation and audit readiness across Veeva Vault eTMF, Medidata Rave EDC, and CTMS platforms.\n- Partner with Biostatistics, Regulatory Affairs, and investigator sites to protect enrollment and database lock milestones.${s1.length ? `\n- Apply hands-on expertise across ${s1.join(', ')}.` : ''}`,
      },
      {
        id: `bench-2-${ts}`,
        source: 'Best-Fit Core Match · Ready to Tailor',
        company: 'Clinical Research & Regulatory Teams (Role Blueprint)',
        title: secondTitle,
        location: loc,
        salary: best[1]?.salaryBand || '$125,000 - $168,000',
        applyUrl: launchers[1]?.url || launchers[0].url,
        hiringContact: 'Director of Clinical Operations',
        description: `Hiring a ${secondTitle} to oversee protocol execution, IRB/regulatory submissions, and audit-ready eTMF governance across active clinical studies.\n\nQualifications:\n- ${Math.max(4, meta.yearsCount - 1)}+ years in clinical trial operations with ${s1.join(', ') || 'Veeva Vault eTMF, Medidata Rave EDC, and GCP/FDA compliance'}.`,
      },
      {
        id: `bench-3-${ts}`,
        source: 'Best-Fit Core Match · Ready to Tailor',
        company: 'Oncology & Rare Disease Sponsors (Role Blueprint)',
        title: thirdTitle,
        location: loc,
        salary: best[2]?.salaryBand || '$118,000 - $155,000',
        applyUrl: launchers[0].url,
        hiringContact: 'Study Startup Lead',
        description: `Seeking a ${thirdTitle} to accelerate multi-center study startup, IRB approvals, site contracts, and investigator readiness across Phase I-III clinical trials using ${s2.join(', ') || 'CTMS, eTMF, and EDC systems'}.`,
      },
      {
        id: `bench-4-${ts}`,
        source: 'Transferable Match · Clinical Systems',
        company: 'Biotech Clinical Systems Teams (Role Blueprint)',
        title: hidden1,
        location: 'Remote / Hybrid (US)',
        salary: hidden[0]?.salaryBand || '$132,000 - $172,000',
        applyUrl: launchers[1]?.url || launchers[0].url,
        hiringContact: 'Director of Clinical Systems',
        description: `Seeking a ${hidden1} to standardize Veeva Vault eTMF governance, Medidata Rave EDC workflows, CTMS dashboards, and inspection readiness across clinical study teams.`,
      },
      {
        id: `bench-5-${ts}`,
        source: 'Transferable Match · Regulatory Operations',
        company: 'Life Sciences Regulatory Teams (Role Blueprint)',
        title: hidden2,
        location: loc,
        salary: hidden[1]?.salaryBand || '$128,000 - $170,000',
        applyUrl: launchers[0].url,
        hiringContact: 'Head of Regulatory Affairs',
        description: `Hiring a ${hidden2} to manage IRB/IND documentation, FDA 21 CFR Part 11 inspection readiness, and ICH E6(R2) GCP compliance across clinical development programs.`,
      },
      {
        id: `bench-6-${ts}`,
        source: 'Transferable Match · CRO & Vendor Oversight',
        company: 'Sponsor Alliance Management Teams (Role Blueprint)',
        title: hidden3,
        location: 'Remote / Hybrid (US)',
        salary: hidden[2]?.salaryBand || '$125,000 - $165,000',
        applyUrl: launchers[0].url,
        hiringContact: 'Director of Clinical Outsourcing',
        description: `Seeking a ${hidden3} to manage CRO deliverables, clinical trial budgets, site agreements, and vendor KPI performance across multi-center studies.`,
      },
    ];
  }

  // Universal 6-Role Builder for ALL other 14 fields (Healthcare Nursing, Cybersecurity, Legal, Finance, Eng, Data, ProductOps, Marketing, Design, HR, Sales, Comms, Supply Chain, Education, Client, General)
  // Generates 3 Core Best-Fit + 3 Adjacent Transferable Role Blueprints with ZERO unrelated distractors!
  const domainLabel = domain.label;
  const domainShort = domainLabel.split(',')[0];
  const makeRoleBlueprint = (idx, title, sourceLabel, salaryBand, whyNote, skillsList) => ({
    id: `bench-${idx + 1}-${ts}`,
    source: sourceLabel,
    company: idx < 3 ? `${domainShort} Hiring Teams (Role Blueprint)` : `Adjacent ${domainShort} & Cross-Industry Teams (Role Blueprint)`,
    title,
    location: idx % 2 === 1 ? 'Remote / Hybrid (US)' : loc,
    salary: salaryBand && salaryBand !== 'Direct Seniority Match' ? salaryBand : 'Market Competitive',
    applyUrl: `https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(`"${title.split('/')[0].trim()}"`)}&location=${encodeURIComponent(meta.location || 'United States')}&f_TPR=r604800&sortBy=DD`,
    hiringContact: `${domainShort} Hiring Manager`,
    description: `We are seeking a ${title} to contribute across ${domainLabel}.\n\nWhy This Fits Your Experience:\n- ${whyNote}\n\nKey Responsibilities:\n- Own end-to-end execution, quality standards, schedules, and cross-functional stakeholder alignment.\n- Apply hands-on fluency in ${skillsList.join(', ') || 'your core tools and domain workflows'}.\n- Maintain clear documentation, dependable handoffs, and measurable progress toward team goals.\n\nQualifications:\n- ${Math.max(2, meta.yearsCount - 1)}+ years of relevant experience in ${domainShort} or adjacent operations.${meta.certs.length ? `\n- ${meta.certs[0]} or related credentials preferred.` : ''}`,
  });

  const blueprints = [
    makeRoleBlueprint(0, primaryTitle, 'Direct Role Match · Ready to Tailor', best[0]?.salaryBand, best[0]?.why || `Directly aligns with your experience as ${meta.primaryRole}.`, s1),
    makeRoleBlueprint(1, secondTitle, 'Best-Fit Core Match · Ready to Tailor', best[1]?.salaryBand, best[1]?.why || `Strong core match within ${domainLabel}.`, s1),
    makeRoleBlueprint(2, thirdTitle, 'Step-Up Role Match · Ready to Tailor', best[2]?.salaryBand, best[2]?.why || `Builds directly on your ${meta.yearsLabel} track record.`, s2),
    makeRoleBlueprint(3, hidden1, 'Transferable Match · Broad Industry Fit', hidden[0]?.salaryBand, hidden[0]?.why || 'Leverages your strongest transferable skills in an adjacent role.', s2),
    makeRoleBlueprint(4, hidden2, 'Transferable Match · Adjacent Growth', hidden[1]?.salaryBand, hidden[1]?.why || 'Strong transferable fit using your existing tools and workflow experience.', s2),
    makeRoleBlueprint(5, hidden3, 'Transferable Match · Adjacent Growth', hidden[2]?.salaryBand, hidden[2]?.why || 'Applies your coordination, analysis, and delivery track record to a closely related role.', s2),
  ];

  // Deduplicate by title cleanly
  const seen = new Set();
  return blueprints.filter((b) => {
    const k = b.title.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

// Generic job-level modifiers excluded from single-word title matching so "Warehouse Coordinator" doesn't match "Proposal Coordinator"
// and generic "Compliance" never gives a free title hit across unrelated compliance fields (AML vs HIPAA vs SOC 2 vs RFP).
const GENERIC_TITLE_WORDS = new Set([
  'senior', 'junior', 'lead', 'staff', 'principal', 'manager', 'associate', 'specialist',
  'coordinator', 'administrator', 'assistant', 'director', 'head', 'chief', 'intern',
  'analyst', 'consultant', 'engineer', 'officer', 'representative', 'executive', 'team',
  'global', 'regional', 'corporate', 'enterprise', 'operations', 'services', 'solutions',
  'business', 'strategic', 'technical', 'client', 'project', 'program', 'level', 'compliance',
]);

// Distinct real-world compliance specializations so an AML/KYC Financial Compliance role,
// a HIPAA/FDA Clinical Compliance role, a SOC 2/GRC Security Compliance role, an EHS/OSHA Safety
// Compliance role, an HR/Payroll Compliance role, and an RFP/FAR Proposal Compliance role are NEVER conflated!
const COMPLIANCE_SUBDOMAINS = [
  {
    id: 'financial_aml',
    label: 'Financial / AML / KYC / Banking Compliance',
    rx: /\b(aml\b|bsa\b|kyc\b|kyb\b|fincen|ofac|sanctions|anti[- ]money\s+laundering|financial\s+crimes?|broker[- ]dealer|finra|sec\s+compliance|money\s+transmitter|bank\s+secrecy|cfpb|consumer\s+lending|payments?\s+compliance|crypto\s+compliance|digital\s+assets?\s+compliance|sox\s+compliance|sarbanes[- ]oxley|tax\s+compliance|transaction\s+monitoring|suspicious\s+activity|sar\s+filing|mortgage\s+compliance|lending\s+compliance|banking\s+regulations?|fintech\s+compliance)\b/i,
  },
  {
    id: 'clinical_healthcare',
    label: 'Healthcare / Clinical / HIPAA / FDA Compliance',
    rx: /\b(hipaa|hitech|fda\s+21\s+cfr|21\s+cfr|ich[- ]?gcp|\bgcp\b|\bgmp\b|\bglp\b|clinical\s+compliance|clinical\s+trials?|irb\b|medicare|medicaid|cms\s+compliance|healthcare\s+compliance|health\s+plan\s+compliance|medical\s+device|pharmacovigilance|patient\s+privacy|stark\s+law|anti[- ]kickback|coding\s+compliance|hospital\s+compliance|pharma\s+compliance)\b/i,
  },
  {
    id: 'cyber_privacy',
    label: 'Cybersecurity / InfoSec / SOC 2 / Privacy Compliance',
    rx: /\b(soc\s*2|soc2|iso\s*27001|nist\s*800|fedramp|pci[- ]?dss|\bgrc\b|infosec|information\s+security|cybersecurity|cloud\s+security|security\s+compliance|data\s+privacy|privacy\s+compliance|gdpr|ccpa|cpra|ai\s+governance|trust\s+&\s+assurance|cissp|cism|cisa|vulnerability|zero\s+trust)\b/i,
  },
  {
    id: 'govcon_proposal',
    label: 'Proposal / RFP / Procurement / GovCon Compliance',
    rx: /\b(rfp\b|rfi\b|rfq\b|proposal|compliance\s+matri(?:x|ces)|far\/dfars|\bfar\b|\bdfars\b|govcon|government\s+contracting|federal\s+procurement|state\s+procurement|solicitation|shipley|apmp|grant\s+compliance|bid\s+compliance|subcontract\s+compliance|dcaa|cas\b|procurement\s+compliance)\b/i,
  },
  {
    id: 'ehs_trade',
    label: 'EHS / Safety / Environmental / Trade & Export Compliance',
    rx: /\b(ehs\b|osha\b|epa\b|environmental\s+compliance|health\s+and\s+safety|occupational\s+safety|hazardous\s+materials|trade\s+compliance|export\s+control|export\s+compliance|import\/export|customs\s+compliance|\bitar\b|\bear\b|harmonized\s+tariff|product\s+safety|rohs|reach\s+compliance|dot\s+compliance|fleet\s+compliance|food\s+safety)\b/i,
  },
  {
    id: 'hr_labor',
    label: 'HR / Employment / Payroll & Labor Compliance',
    rx: /\b(hr\s+compliance|employment\s+compliance|labor\s+compliance|wage\s+and\s+hour|flsa\b|fmla\b|eeoc\b|ofccp\b|i-9\s+compliance|payroll\s+compliance|benefits\s+compliance|erisa\b|aca\s+compliance|immigration\s+compliance|workforce\s+compliance)\b/i,
  },
];

function detectComplianceSubdomains(text) {
  const hay = String(text || '');
  const found = [];
  for (const sub of COMPLIANCE_SUBDOMAINS) {
    if (sub.rx.test(hay)) found.push(sub);
  }
  return found;
}

export function scoreJobAgainstResume(job, resume) {
  const meta = getProfileMeta(resume);
  const domain = detectPrimaryDomain(resume);
  const resumeSkills = extractResumeSkillSet(resume);
  const jdText = `${job.title || ''} ${job.description || ''}`;
  const jdLower = jdText.toLowerCase();
  const titleLower = (job.title || '').toLowerCase();
  const companyLower = String(job.company || '').toLowerCase().trim();

  const jdSkills = [];
  for (const sk of SKILL_VOCAB) {
    if (companyLower && sk.toLowerCase() === companyLower) continue;
    if (hasSkillInText(jdLower, sk)) jdSkills.push(sk);
  }
  // Also match candidate's own unique custom skills & certs if they appear in the JD
  for (const sk of resumeSkills) {
    if (companyLower && sk.toLowerCase() === companyLower) continue;
    if (!jdSkills.some((x) => x.toLowerCase() === sk.toLowerCase()) && hasSkillInText(jdLower, sk)) {
      jdSkills.push(sk);
    }
  }

  let matchedSkills = jdSkills.filter((s) =>
    [...resumeSkills].some((rs) => rs.toLowerCase() === s.toLowerCase())
  );
  let missingSkills = jdSkills.filter(
    (s) =>
      (!companyLower || s.toLowerCase() !== companyLower) &&
      ![...resumeSkills].some((rs) => rs.toLowerCase() === s.toLowerCase())
  );

  // Compliance Sub-Domain Disambiguation:
  // Detect when a posting is a compliance role in a DIFFERENT compliance field than the candidate's actual background
  // (e.g., AML/KYC Financial Compliance vs. RFP/GovCon Proposal Compliance vs. HIPAA/FDA Clinical vs. SOC 2 vs. EHS/Trade).
  const candidateFullBag = [
    resume?.contact?.headline || '',
    resume?.summary || '',
    ...(resume?.certifications || []),
    ...(resume?.coreCompetencies || []),
    ...(resume?.technicalProficiencies || []),
    resume?.unlistedNotes || '',
    ...(resume?.experience || []).flatMap((r) => [r.role || '', r.company || '', ...(r.facts || []).map((f) => f.text || '')]),
  ].join(' ');

  const isCompliancePosting =
    /\b(compliance|regulatory|aml\b|bsa\b|kyc\b|sanctions|ehs\b|osha\b|sox\b|trade\s+compliance|export\s+control)\b/i.test(titleLower) ||
    (/\bcompliance\b/i.test(titleLower) || jdSkills.some((s) => /^compliance$|^regulatory compliance$/i.test(s)));

  const jobComplianceSubs = isCompliancePosting ? detectComplianceSubdomains(`${job.title || ''} ${job.description || ''}`) : [];
  const candidateComplianceSubs = detectComplianceSubdomains(candidateFullBag);
  const candSubIds = new Set(candidateComplianceSubs.map((s) => s.id));
  const titleMentionsCompliance = /\bcompliance\b/i.test(titleLower);

  let complianceMismatch = null;
  if (jobComplianceSubs.length > 0) {
    const hasSubOverlap = jobComplianceSubs.some((sub) => candSubIds.has(sub.id));
    if (!hasSubOverlap && (titleMentionsCompliance || jobComplianceSubs.length >= 1)) {
      // Only treat as a hard compliance-field mismatch if the title is a compliance/regulatory role OR the job's primary compliance
      // flavor clearly belongs to a different regulated field than the candidate's domain
      const primaryJobSub = jobComplianceSubs[0];
      const domainMatchesSub =
        (primaryJobSub.id === 'financial_aml' && domain.primary === 'finance') ||
        (primaryJobSub.id === 'clinical_healthcare' && domain.primary === 'healthcare') ||
        (primaryJobSub.id === 'cyber_privacy' && domain.primary === 'cybersecurity') ||
        (primaryJobSub.id === 'govcon_proposal' && domain.primary === 'proposal') ||
        (primaryJobSub.id === 'ehs_trade' && domain.primary === 'supplyChain') ||
        (primaryJobSub.id === 'hr_labor' && domain.primary === 'hr');

      if (!domainMatchesSub && (titleMentionsCompliance || /\b(aml|bsa|kyc|fincen|ofac|finra|hipaa|21 cfr|osha|ehs|itar|soc 2|fedramp|gdpr|sox)\b/i.test(titleLower))) {
        const candLabel = candidateComplianceSubs.length
          ? candidateComplianceSubs.map((s) => s.label).slice(0, 2).join(' / ')
          : domain.label;
        complianceMismatch = {
          jobSub: primaryJobSub,
          candLabel,
          reason: `Different compliance specialization: this posting focuses on ${primaryJobSub.label}, whereas your resume reflects ${candLabel}.`,
        };
      }
    }
  } else if (
    titleMentionsCompliance &&
    domain.primary === 'proposal' &&
    !/\b(proposal|rfp|rfi|rfq|bid|procurement|govcon|far|dfars|grant|solicitation|contract)\b/i.test(jdLower)
  ) {
    complianceMismatch = {
      jobSub: { id: 'non_proposal_compliance', label: 'Corporate / Regulatory Compliance (Non-Proposal)' },
      candLabel: 'Proposal, RFP & Procurement Compliance',
      reason: 'Different compliance specialization: this posting is a general corporate/regulatory compliance role rather than RFP, bid, or procurement compliance.',
    };
  }

  // Never give false credit for generic "Compliance" / "Regulatory Compliance" when the compliance specialization doesn't match!
  if (complianceMismatch) {
    const GENERIC_COMP_SKILLS = new Set(['compliance', 'regulatory compliance', 'risk management', 'audit']);
    matchedSkills = matchedSkills.filter((s) => !GENERIC_COMP_SKILLS.has(s.toLowerCase()));
    if (!missingSkills.some((s) => s.toLowerCase() === complianceMismatch.jobSub.label.toLowerCase())) {
      missingSkills = [complianceMismatch.jobSub.label, ...missingSkills];
    }
  }

  // Score components: Hard Skills (50 pts) + Role/Domain Alignment (30 pts) + Industry/Location Alignment (20 pts)
  const rawRatio = jdSkills.length ? matchedSkills.length / jdSkills.length : 0.45;
  const domainCfg = DOMAIN_SIGNALS[domain.primary];
  const domainTitleHit = domainCfg ? domainCfg.titleRx.test(titleLower) : false;
  const domainBodyHits = domainCfg ? (jdLower.match(domainCfg.bodyRx) || []).length : 0;

  // Give fair partial credit when a candidate's exact core field title matches even if a long JD lists extra company-specific software
  const effectiveRatio = !complianceMismatch && domainTitleHit ? Math.max(rawRatio, matchedSkills.length >= 2 ? 0.72 : 0.58) : rawRatio;
  let skillPoints = Math.round(Math.min(50, effectiveRatio * 56));
  if (complianceMismatch) {
    skillPoints = Math.min(18, skillPoints);
  }

  // Domain-specific (non-generic) tokens from candidate's actual roles & best-fit titles
  const candidateTitleTokens = [
    meta.primaryRole,
    resume?.contact?.headline || '',
    ...(resume?.experience || []).map((r) => r.role),
    ...(buildDynamicStrengths(resume).bestFitTitles || []).map((t) => t.title),
  ]
    .join(' ')
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((w) => w.length >= 3 && !GENERIC_TITLE_WORDS.has(w));
  const uniqueTitleTokens = [...new Set(candidateTitleTokens)];
  const titleHits = uniqueTitleTokens.filter((tok) => new RegExp(`\\b${escapeRx(tok)}`, 'i').test(titleLower)).length;

  let rolePoints = 8;
  if (domainTitleHit && titleHits >= 1) rolePoints = 30;
  else if (domainTitleHit || titleHits >= 2) rolePoints = 27;
  else if (titleHits === 1 && (domainBodyHits >= 2 || matchedSkills.length >= 2)) rolePoints = 23;
  else if (domainBodyHits >= 4 && matchedSkills.length >= 3) rolePoints = 20;
  else if (titleHits === 1) rolePoints = 16;

  // Clinical licensure guard: never match non-licensed Healthcare Ops/Compliance leaders to legally licensed clinician roles (NP, RN, MD, Pharmacist, etc.)
  const candidateCredText = [
    resume?.contact?.fullName || '',
    resume?.summary || '',
    resume?.education || '',
    ...(resume?.certifications || []),
    ...(resume?.experience || []).map((r) => r.role || ''),
  ].join(' ');
  const candidateHasClinicalLicense = /\b(rn|bsn|msn|np|aprn|md|pharmd|dds|dmd|dpt|lcsw|lmft|registered nurse|nurse practitioner|physician|licensed clinical|board[\s-]certified)\b/i.test(
    candidateCredText
  );
  const jobRequiresClinicalLicense = /\b(nurse\s+practitioner|registered\s+nurse|clinical\s+research\s+nurse|\bnurse\b|\brn\b|physician\s+assistant|psychiatrist|physician|surgeon|dentist|pharmacist|physical\s+therapist|occupational\s+therapist|lcsw|lmft)\b/i.test(
    titleLower
  );

  // Penalize clearly mismatched specialized fields (Embedded Firmware, Counsel/Attorney, Unlicensed Clinical Roles, Different Compliance Specialization, etc.)
  const isSpecializedMismatch =
    Boolean(complianceMismatch) ||
    (/(embedded|firmware|pcb|rtos|hardware\s+systems|integrated\s+hardware|wordpress\s+theme|ai\s+research\s+engineer|machine\s+learning\s+engineer|staff\s+software\s+engineer|software\s+engineer)/i.test(titleLower) &&
      !['engineering', 'data'].includes(domain.primary)) ||
    (/(counsel|attorney|paralegal)/i.test(titleLower) && domain.primary !== 'legal') ||
    (jobRequiresClinicalLicense && !candidateHasClinicalLicense) ||
    (/(patient\s+care\s+advocate|customer\s+service|call\s+center|office\s+assistant|inside\s+sales|freelance\s+copywriter|truck driver|warehouse picker|service\s+desk)/i.test(titleLower) &&
      !['sales', 'comms'].includes(domain.primary));
  if (isSpecializedMismatch) {
    rolePoints = 4;
  }

  // Boost Learning & Development / Enablement / Curriculum titles for Education & Training pivots
  if (
    domain.primary === 'education' &&
    /\b(learning\s*&\s*development|learning\s+and\s+development|talent\s+development|enablement|instructional|curriculum|training\s+manager|education)\b/i.test(titleLower)
  ) {
    rolePoints = Math.min(30, Math.max(rolePoints, 26));
  }

  // Seniority calibration: penalize entry-level Associate / Intern / Coordinator roles for Director/Principal leaders (8+ yrs)
  const isDirectorOrSenior = /director|principal|vp/i.test(domain.seniority || '') || meta.yearsNum >= 10;
  const isEntryLevelTitle = /^(?:associate\b|junior\b|intern\b|entry[\s-]level\b|assistant\b)/i.test(titleLower) ||
    /\b(?:associate\s+specialist|customer\s+service|patient\s+care\s+advocate)\b/i.test(titleLower);
  if (isDirectorOrSenior && isEntryLevelTitle) {
    rolePoints = Math.max(8, rolePoints - 14);
  }

  let industryPoints = 8;
  if (matchedSkills.length >= 4 || domainBodyHits >= 4 || (domainTitleHit && matchedSkills.length >= 2)) industryPoints = 18;
  else if (matchedSkills.length >= 2 || domainBodyHits >= 2 || domainTitleHit) industryPoints = 15;
  else if (matchedSkills.length === 1) industryPoints = 11;

  const jobLocLower = `${job.location || ''} ${jdLower}`;
  if (jobLocLower.includes('remote') || meta.locTokens.some((tok) => jobLocLower.includes(tok))) {
    industryPoints = Math.min(20, industryPoints + 2);
  }
  if (isSpecializedMismatch) {
    industryPoints = Math.min(8, industryPoints);
  }
  if (isDirectorOrSenior && isEntryLevelTitle) {
    industryPoints = Math.max(8, industryPoints - 6);
  }

  const rawTotal = skillPoints + rolePoints + industryPoints;
  const totalScore = Math.max(15, Math.min(complianceMismatch ? 36 : 98, rawTotal));

  const experienceAlignment = complianceMismatch
    ? `Different Compliance Field (${complianceMismatch.jobSub.label} vs. ${complianceMismatch.candLabel})`
    : rolePoints >= 23
      ? `Strong Role & Field Fit (${meta.yearsLabel} across ${meta.primaryRole} track)`
      : rolePoints >= 17
        ? 'Solid Transferable Fit (core domain skills and experience transfer well)'
        : 'Stretch / Different Specialization (review missing field requirements before applying)';

  const whyStrong = complianceMismatch
    ? matchedSkills.length
      ? `Only general transferable skills overlap (${matchedSkills.slice(0, 4).join(', ')}). This is a different compliance specialty than your verified track.`
      : `General organization and documentation habits transfer, but this role sits in a different specialized compliance field.`
    : matchedSkills.length
      ? `Your background directly covers ${matchedSkills.slice(0, 6).join(', ')}${matchedSkills.length > 6 ? `, and ${matchedSkills.length - 6} more skills` : ''} requested in this posting${meta.certShort ? `, reinforced by ${meta.certShort}` : ''}.`
      : `Your ${meta.yearsLabel} of structured execution, stakeholder collaboration, and dependable delivery align well with this team's scope.`;

  const honestGaps = complianceMismatch
    ? `${complianceMismatch.reason} Only apply if you intentionally want to pivot into ${complianceMismatch.jobSub.label}.`
    : missingSkills.length
      ? `Not explicitly listed on your current resume: ${missingSkills.slice(0, 4).join(', ')}. Address these honestly by emphasizing related skills you already bring (${meta.topSkills.slice(0, 4).join(', ') || 'your core toolkit'}).`
      : 'No major hard-skill gaps detected. Confirm compensation band and hybrid/remote expectations during the recruiter screen.';

  return {
    ...job,
    applyUrl: sanitizeUrl(job.applyUrl),
    score: totalScore,
    isTopQualified: totalScore >= 80,
    matchedSkills,
    missingSkills,
    jdSkills,
    isSpecializedMismatch,
    complianceMismatchReason: complianceMismatch?.reason || '',
    domainRelevant: !isSpecializedMismatch && (domainTitleHit || titleHits >= 1 || domainBodyHits >= 2 || matchedSkills.length >= 2),
    experienceAlignment,
    whyStrong,
    honestGaps,
    companyIntel: getCompanyIntelligence(job.company, job),
  };
}

// Helper to parse work mode and numeric salary floor for rich Tab 3 filters & sorting
function inferWorkMode(location = '', description = '', title = '', source = '') {
  const hay = `${location} ${title} ${source}`.toLowerCase();
  if (/\bremote\b|work from home|wfh\b|remotive/i.test(hay)) return 'Remote';
  if (/\bhybrid\b/i.test(hay) || /\bhybrid\b/i.test(description)) return 'Hybrid';
  if (/\bremote\s+eligible\b|\b100%\s+remote\b|\bfully\s+remote\b/i.test(description)) return 'Remote';
  return 'On-Site';
}

function parseSalaryFloor(salary = '') {
  const nums = (String(salary || '').match(/\$?(\d{2,3})(?:,(\d{3})|k)/gi) || []).map((m) => {
    const clean = m.replace(/[$,]/g, '').toLowerCase();
    return clean.endsWith('k') ? parseInt(clean, 10) * 1000 : parseInt(clean, 10);
  });
  return nums.length ? Math.max(...nums) : 0;
}

function inferRoleType(job, domain, bestTitles) {
  if (job?.isSpecializedMismatch || (job?.score || 0) < 48) return 'Career Pivot';
  const tLow = String(job?.title || '').toLowerCase();
  const domainCfg = DOMAIN_SIGNALS[domain.primary];
  if (domainCfg?.titleRx?.test(tLow)) return 'Direct Fit';
  if ((bestTitles || []).some((bt) => tLow.includes(bt.split('/')[0].trim().toLowerCase()))) return 'Direct Fit';
  return 'Career Pivot';
}

// 12-hour client-side JSearch cache so repeated searches never burn quota ($0 founder cost)
const CLIENT_JSEARCH_CACHE_PREFIX = 'strategia_jsearch_cache_v1::';
const JSEARCH_TTL_MS = 12 * 60 * 60 * 1000;

async function fetchJSearchCached({ query, location, maxAgeDays, useServerJobs, personalJSearchKey }) {
  const normKey = `${CLIENT_JSEARCH_CACHE_PREFIX}${String(query).toLowerCase().trim()}||${String(location).toLowerCase().trim()}||${maxAgeDays}`;
  try {
    const sessRaw = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(normKey) : null;
    const raw = sessRaw || (!isTabOnlyStorageActive() && typeof localStorage !== 'undefined' ? localStorage.getItem(normKey) : null);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.ts && Date.now() - parsed.ts < JSEARCH_TTL_MS && Array.isArray(parsed.jobs)) {
        return { jobs: parsed.jobs, cached: true };
      }
    }
  } catch {}

  let jobs = [];
  // 1. Server-side cached JSearch proxy on Vercel
  if (useServerJobs && typeof window !== 'undefined') {
    try {
      const res = await fetch('/api/jsearch', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(personalJSearchKey ? { 'x-user-jsearch-key': personalJSearchKey } : {}),
        },
        body: JSON.stringify({ query, location, maxAgeDays }),
        signal: AbortSignal.timeout(9000),
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data?.jobs)) jobs = data.jobs;
      }
    } catch {}
  } else if (personalJSearchKey) {
    // 2. Direct personal BYOK RapidAPI JSearch key on static GitHub Pages
    try {
      const dateParam = maxAgeDays <= 1 ? 'today' : maxAgeDays <= 3 ? '3days' : maxAgeDays <= 7 ? 'week' : maxAgeDays <= 30 ? 'month' : 'all';
      const qFull = location ? `${query} in ${location}` : query;
      const res = await fetch(
        `https://jsearch.p.rapidapi.com/search?query=${encodeURIComponent(qFull)}&page=1&num_pages=2&date_posted=${dateParam}`,
        {
          headers: {
            'X-RapidAPI-Key': personalJSearchKey,
            'X-RapidAPI-Host': 'jsearch.p.rapidapi.com',
          },
          signal: AbortSignal.timeout(8500),
        }
      );
      if (res.ok) {
        const payload = await res.json();
        const now = Date.now();
        jobs = (payload?.data || []).slice(0, 25).map((j) => {
          const pubMs = j.job_posted_at_timestamp ? j.job_posted_at_timestamp * 1000 : Date.parse(j.job_posted_at_datetime_utc || '');
          const daysAgo = pubMs ? Math.max(0, Math.floor((now - pubMs) / 86400000)) : 7;
          const sal =
            j.job_min_salary && j.job_max_salary
              ? `$${Number(j.job_min_salary).toLocaleString()} - $${Number(j.job_max_salary).toLocaleString()}`
              : 'Check posting';
          return {
            id: `jsearch-${j.job_id || Math.random().toString(36).slice(2, 10)}`,
            source: `Live · JSearch (${j.job_publisher || 'Google Jobs'})`,
            ats: j.job_publisher || 'JSearch',
            verifiedDirect: Boolean(j.job_apply_is_direct),
            company: j.employer_name || 'Company',
            title: j.job_title || 'Role',
            location: j.job_is_remote ? 'Remote (US)' : [j.job_city, j.job_state].filter(Boolean).join(', ') || location,
            salary: sal,
            applyUrl: j.job_apply_link || j.job_google_link || '',
            hiringContact: `Hiring Team at ${j.employer_name || 'Company'}`,
            postedAt: pubMs ? new Date(pubMs).toISOString() : new Date().toISOString(),
            daysAgo,
            description: String(j.job_description || '').slice(0, 2600),
          };
        });
      }
    } catch {}
  }

  if (jobs.length) {
    try {
      const store = getPrivacySafeStorage();
      if (store) store.setItem(normKey, JSON.stringify({ ts: Date.now(), jobs }));
      if (isTabOnlyStorageActive() && typeof localStorage !== 'undefined') {
        localStorage.removeItem(normKey);
      }
    } catch {}
  }
  return { jobs, cached: false };
}

// Always-On Zero-Key Expansion Feeds (Remotive US/Worldwide Remote) strictly filtered
// for US eligibility, language, and field alignment (drops German/EU-only Arbeitnow spam for US seekers!)
const EXPANSION_FOREIGN_RX =
  /\b(europe|emea|eu\s+only|germany|german-speaking|deutsch|uk\s+only|united kingdom|london|france|spain|italy|poland|netherlands|austria|switzerland|croatia|slovenia|canada\s+only|latam|apac|india|philippines|australia|brazil|mexico|produktspezialist)\b/i;
const EXPANSION_US_OK_RX = /\b(usa|united states|u\.s\.|worldwide|anywhere|americas|north america)\b/i;

async function fetchZeroKeyExpansionFeeds(searchTerms, maxAgeDays, candidateIsUs = true) {
  const now = Date.now();
  const maxMs = Math.max(1, Number(maxAgeDays) || 30) * 86400000;
  const primary = searchTerms[0] || 'operations';
  const secondary = searchTerms[1] || '';
  const out = [];

  const mapRemotive = (j) => {
    const pubMs = Date.parse(j.publication_date || '');
    const daysAgo = pubMs ? Math.max(0, Math.floor((now - pubMs) / 86400000)) : 10;
    const rawLoc = String(j.candidate_required_location || 'Remote').trim();
    const loc = /remote/i.test(rawLoc) ? rawLoc : `${rawLoc} (Remote)`;
    return {
      id: `remotive-${j.id}`,
      source: 'Live · Remotive Remote',
      ats: 'Remotive',
      verifiedDirect: false,
      company: j.company_name || 'Company',
      title: j.title || 'Role',
      location: loc,
      workMode: 'Remote',
      salary: j.salary || 'Listed on posting',
      applyUrl: sanitizeUrl(j.url, 'https://remotive.com'),
      hiringContact: `Hiring Team at ${j.company_name || 'Company'}`,
      postedAt: pubMs ? new Date(pubMs).toISOString() : new Date().toISOString(),
      daysAgo,
      description: String(j.description || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 2200),
    };
  };

  const tasks = [
    fetch(`https://remotive.com/api/remote-jobs?search=${encodeURIComponent(primary)}&limit=20`, {
      signal: AbortSignal.timeout(5500),
    })
      .then((r) => (r.ok ? r.json() : { jobs: [] }))
      .then((d) => (d.jobs || []).map(mapRemotive))
      .catch(() => []),
    ...(secondary && secondary !== primary
      ? [
          fetch(`https://remotive.com/api/remote-jobs?search=${encodeURIComponent(secondary)}&limit=16`, {
            signal: AbortSignal.timeout(5500),
          })
            .then((r) => (r.ok ? r.json() : { jobs: [] }))
            .then((d) => (d.jobs || []).map(mapRemotive))
            .catch(() => []),
        ]
      : []),
  ];

  const results = await Promise.all(tasks);
  for (const arr of results) {
    for (const item of arr) {
      if (!item.applyUrl || isAggregatorUrl(item.applyUrl)) continue;
      if ((item.daysAgo ?? 0) * 86400000 > maxMs + 86400000 * 14) continue;
      const locCheck = `${item.location} ${item.title}`;
      if (candidateIsUs && EXPANSION_FOREIGN_RX.test(locCheck) && !EXPANSION_US_OK_RX.test(item.location)) continue;
      out.push(item);
    }
  }
  return out;
}

// Broad Multi-Source Live Job Engine (Direct Employer ATS + JSearch 12h Cached + Filtered Remote Feeds)
export async function fetchLivePublicJobs(
  resume,
  { maxAgeDays = 30, useServerJobs = false, personalJSearchKey = '', includeExpansionFeeds = true } = {}
) {
  const meta = getProfileMeta(resume);
  const strengths = buildDynamicStrengths(resume);
  const domain = strengths.domain;
  const bestTitles = (strengths.bestFitTitles || []).map((t) => t.title);
  const pivotTitles = (strengths.hiddenHighMatchRoles || []).map((t) => t.title);

  const titleKeywords = [
    meta.primaryRole || '',
    resume?.contact?.headline || '',
    ...bestTitles.slice(0, 3),
    ...pivotTitles.slice(0, 2),
  ]
    .join(' ')
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((w) => w.length >= 3 && !GENERIC_TITLE_WORDS.has(w));

  const uniqueTitleKeywords = [...new Set(titleKeywords)].slice(0, 12);
  const locStr = String(meta.location || '').toLowerCase();
  const candidateIsUs =
    !locStr ||
    /\b(us|usa|united states|dc|va|md|ca|ny|tx|fl|il|ma|ga|co|wa|nc|pa|oh|nj|az|mn|mi|or|ut|tn|arlington|seattle|boston|chicago|austin|new york|san francisco|washington)\b/i.test(
      locStr
    );

  const daysWindow = maxAgeDays <= 0 ? 60 : Math.min(60, Math.max(1, Number(maxAgeDays) || 30));
  const payload = {
    domainKey: domain.primary,
    secondaryDomainKey: domain.secondary || (domain.primary === 'proposal' ? 'productOps' : 'general'),
    hasCapture: Boolean(domain.hasCapture),
    titleKeywords: uniqueTitleKeywords,
    locationTokens: meta.locTokens || [],
    candidateIsUs,
    maxAgeDays: daysWindow,
    limit: 42,
  };

  const searchTerms = [
    bestTitles[0]?.split('/')[0]?.trim() || meta.primaryRole,
    ...(domain.searchTerms || []),
    pivotTitles[0]?.split('/')[0]?.trim() || '',
  ].filter(Boolean);

  // Run all 3 discovery tiers in parallel!
  const [atsRes, jsearchRes, expansionJobs] = await Promise.all([
    (async () => {
      if (useServerJobs && typeof window !== 'undefined') {
        try {
          const res = await fetch('/api/jobs', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
            signal: AbortSignal.timeout(9500),
          });
          if (res.ok && (res.headers.get('content-type') || '').includes('application/json')) {
            const data = await res.json();
            if (Array.isArray(data?.jobs)) return { ...data, viaServer: true };
          }
        } catch {}
      }
      const direct = await fetchDirectAtsJobs({ ...payload, hydrateGreenhouseDescriptions: true });
      return { ...direct, viaServer: false };
    })(),
    fetchJSearchCached({
      query: searchTerms[0] || meta.primaryRole,
      location: meta.location || 'United States',
      maxAgeDays: daysWindow,
      useServerJobs,
      personalJSearchKey,
    }),
    includeExpansionFeeds
      ? fetchZeroKeyExpansionFeeds(searchTerms.slice(0, 3), daysWindow, candidateIsUs)
      : Promise.resolve([]),
  ]);

  // Combine, deduplicate by (company + title), and block ZipRecruiter/aggregator spam
  const combinedRaw = [
    ...(jsearchRes.jobs || []),
    ...(atsRes.jobs || []),
    ...(expansionJobs || []),
  ];

  const dedup = new Map();
  for (const job of combinedRaw) {
    if (!job?.applyUrl) continue;
    if (isAggregatorUrl(job.applyUrl) && !String(job.source || '').includes('JSearch')) continue;
    const key = `${String(job.company || '').toLowerCase().trim()}::${String(job.title || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()}`;
    if (!dedup.has(key) || (job.verifiedDirect && !dedup.get(key).verifiedDirect)) {
      dedup.set(key, job);
    }
  }

  // Stage 1: Instant Deterministic Pre-Ranker across all discovered jobs
  const scoredAll = [...dedup.values()].map((j) => {
    const scored = scoreJobAgainstResume(
      {
        ...j,
        applyUrl: sanitizeUrl(j.applyUrl),
        freshnessLabel: j.freshnessLabel || formatFreshnessLabel(j.daysAgo),
      },
      resume
    );
    return {
      ...scored,
      workMode: j.workMode || inferWorkMode(scored.location, scored.description, scored.title, scored.source),
      roleType: inferRoleType(scored, domain, bestTitles),
      salaryNum: parseSalaryFloor(scored.salary),
    };
  });

  // Drop clearly off-field mismatched roles & weak expansion noise so only relevant openings surface
  const qualityFiltered = scoredAll.filter((j) => {
    if (j.isSpecializedMismatch) return false;
    if (!j.verifiedDirect && j.score < 48) return false;
    return j.score >= 32;
  });

  // Diversified & reputation-balanced ranking:
  // Top 10 jobs are GUARANTEED 10 different companies, balancing Qualification Match + Employer Stability/Reputation!
  const ranked = diversifyAndRankJobs(qualityFiltered, { uniqueTopN: 10, maxPerCompanyTotal: 2 }).slice(0, 65);

  const directCount = ranked.filter((j) => j.verifiedDirect).length;
  const jsearchCount = ranked.filter((j) => String(j.source || '').includes('JSearch')).length;

  return {
    jobs: ranked,
    filteredOutCount: Math.max(0, (atsRes.totalFreshFound || 0) - ranked.length),
    boardsScanned: atsRes.boardsScanned || 0,
    totalFreshFound: atsRes.totalFreshFound || 0,
    directCount,
    jsearchCount,
    jsearchCached: Boolean(jsearchRes.cached),
    maxAgeDays: daysWindow,
    viaServer: Boolean(atsRes.viaServer),
    fieldLabel: domain.label,
    errors: atsRes.errors || [],
  };
}

// Stage 2: Batched Gemini AI Deep Qualification Matcher
// Evaluates top 16 candidate jobs in ONE single structured Gemini JSON call to protect $0 quota!
export async function batchAiMatchJobs(jobs, resume, apiKey, preferredModel = 'gemini-3.5-flash-lite', uid = '') {
  if (!apiKey || !Array.isArray(jobs) || !jobs.length) return { jobs, upgradedCount: 0 };

  const meta = getProfileMeta(resume);
  const topSlice = jobs.slice(0, 16);
  const compactJobs = topSlice.map((j) => ({
    id: j.id,
    title: j.title,
    company: j.company,
    location: j.location,
    excerpt: String(j.description || '').slice(0, 320),
  }));

  const prompt = `You are StrateGia's AI Qualification Matcher evaluating ${compactJobs.length} job postings against ONE candidate's verified Master Profile in a single batched pass.

CANDIDATE PROFILE:
- Primary Role: ${meta.primaryRole} at ${meta.primaryEmployer} (${meta.yearsLabel})
- Certifications: ${meta.certShort || 'None'}
- Verified Skills: ${meta.allSkills.slice(0, 18).join(', ')}
- Summary: ${String(resume.summary || '').slice(0, 400)}

RULES:
- Be candid and realistic (0-100%). Score 80-96 ONLY for genuine high-probability matches or strong transferable fits.
- NEVER conflate different compliance specialties (Financial AML/BSA/KYC/Tax vs. Healthcare HIPAA/FDA/GCP vs. Cybersecurity SOC 2/FedRAMP vs. EHS/OSHA/Trade vs. Proposal/RFP/FAR). If a role is in a different compliance specialty than the candidate's verified background, score it <= 35% and call out the mismatch clearly in honestGaps.
- Label roleType strictly as "Direct Fit" or "Career Pivot".
- Zero em-dashes, zero AI clichés.

JOBS TO EVALUATE:
${JSON.stringify(compactJobs)}

Return ONLY valid JSON:
{
  "evaluations": [
    {
      "id": "job-id",
      "score": 86,
      "roleType": "Direct Fit",
      "whyStrong": "1 crisp plain-English sentence referencing verified skills",
      "honestGaps": "1 honest sentence noting any missing requirement or confirming strong alignment"
    }
  ]
}`;

  try {
    const res = await callGeminiWithGrounding(prompt, apiKey, {
      preferredModel,
      useGoogleSearch: false,
      expectJson: true,
      uid,
    });
    const evals = new Map((res.parsed?.evaluations || []).map((e) => [e.id, e]));
    let upgradedCount = 0;
    const merged = jobs.map((j) => {
      const ev = evals.get(j.id);
      if (!ev) return j;
      upgradedCount += 1;
      const cap = j.complianceMismatchReason ? 36 : 98;
      const nextScore = Math.max(15, Math.min(cap, Number(ev.score) || j.score));
      return {
        ...j,
        score: nextScore,
        isTopQualified: nextScore >= 80,
        roleType: j.complianceMismatchReason ? 'Career Pivot' : ev.roleType === 'Career Pivot' ? 'Career Pivot' : 'Direct Fit',
        whyStrong: scrubAiGiveaways(ev.whyStrong || j.whyStrong, false),
        honestGaps: scrubAiGiveaways(ev.honestGaps || j.honestGaps, false),
        aiMatched: true,
      };
    });
    merged.sort((a, b) => b.score - a.score);
    return { jobs: merged, upgradedCount, modelUsed: res.modelUsed };
  } catch (err) {
    if (err?.code === 'DAILY_QUOTA_EXCEEDED') throw err;
    return { jobs, upgradedCount: 0 };
  }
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

    const rawUrl = urlMatch ? urlMatch[0] : 'https://www.linkedin.com/jobs/?f_TPR=r604800&sortBy=DD';
    const aggregatorWarning = isAggregatorUrl(rawUrl);

    return scoreJobAgainstResume(
      {
        id: `pasted-${Date.now()}-${idx}`,
        source: aggregatorWarning ? 'Pasted Job (Aggregator Link — Apply Direct)' : 'Pasted Job Description',
        aggregatorWarning,
        company,
        title,
        location: /remote/i.test(chunk) ? 'Remote' : /hybrid/i.test(chunk) ? 'Hybrid' : 'See posting',
        salary: (chunk.match(/\$[\d,]+k?\s*(?:-|to)\s*\$[\d,]+k?/i) || ['Not listed'])[0],
        applyUrl: sanitizeUrl(rawUrl),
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
    : meta.topSkills.join(', ') || 'cross-functional coordination and structured delivery';

  const cleanPrimaryRole = String(meta.primaryRole || '')
    .split(/\s*(?:\u2014|\u2013|\s-\s|\||\(|\bat\b)\s*/i)[0]
    .trim() || 'Professional';
  const distinctEmployers = [
    ...new Set(
      (resume.experience || [])
        .map((r) => String(r.company || '').trim())
        .filter((c) => c && !/^(organization|company|employer|previous organizations)$/i.test(c))
    ),
  ].slice(0, 2);
  const employerClause =
    distinctEmployers.length >= 2
      ? ` at ${distinctEmployers[0]} and ${distinctEmployers[1]}`
      : distinctEmployers.length === 1
        ? ` at ${distinctEmployers[0]}`
        : '';

  const skillList = topMatched.length ? topMatched.slice(0, 5) : meta.topSkills.slice(0, 5);
  const formattedSkills =
    skillList.length >= 2
      ? `${skillList.slice(0, -1).join(', ')}, and ${skillList[skillList.length - 1]}`
      : skillList[0] || 'cross-functional coordination and structured delivery';

  // Keep summary crisp (2 sentences), human, and non-redundant (never repeat Certifications section right above Certifications!)
  const tailoredSummary = scrubAiGiveaways(
    `${cleanPrimaryRole} with ${meta.yearsLabel} of experience${employerClause}. Hands-on background in ${formattedSkills}, recognized for clear cross-functional alignment and dependable execution.`,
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
    `Hi there,\n\nI just applied for the ${scored.title} opening at ${scored.company} and wanted to share a quick note. Over the past ${meta.yearsLabel}, most recently as ${meta.primaryRole} at ${meta.primaryEmployer}, I have focused on ${topMatched.slice(0, 3).join(', ') || 'cross-functional execution and dependable delivery'} and ${topProof}. I enjoy stepping into busy teams, bringing clarity to deadlines, and delivering high-quality work people can rely on. I would welcome a brief 15-minute chat whenever your schedule opens up.\n\nWarm regards,\n${meta.fullName}`,
    false
  );

  const locLine = meta.location
    ? `I am based in ${meta.location} and open to remote or local hybrid roles.`
    : 'I am open to remote or local hybrid roles.';

  const rawSalary = String(scored.salary || '').trim();
  const hasRealSalary = rawSalary && !/listed on employer|see posting|check posting|competitive\s*\/\s*tbd|not listed|n\/a/i.test(rawSalary);
  const salaryPhrase = hasRealSalary
    ? `aligned with the posted range (${rawSalary})`
    : 'aligned with the competitive market range for this role';

  const screeningAnswers = [
    {
      id: 'q-why',
      question: `Why do you want to work at ${scored.company}?`,
      answer: scrubAiGiveaways(
        `After ${meta.yearsLabel} working as ${meta.primaryRole} at ${meta.primaryEmployer}, I am looking for a team where I can make an immediate, practical impact. ${scored.company}'s ${scored.title} role matches the work I do best: partnering closely across teams, bringing clean structure to complex deliverables, and delivering reliable results using ${topMatched.slice(0, 4).join(', ') || 'proven tools and workflows'}.`,
        false
      ),
    },
    {
      id: 'q-exp',
      question: 'Tell us about your most relevant experience for this role.',
      answer: scrubAiGiveaways(
        `Most recently at ${meta.primaryEmployer} as ${meta.primaryRole}, I ${topProof}.${rankedHighlights[1]?.text ? ' ' + rankedHighlights[1].text : ''} Across my career, I have combined hands-on fluency in ${toolPhrase} with clear cross-functional communication so deliverables stay compliant, organized, and on schedule.`,
        false
      ),
    },
    {
      id: 'q-comp',
      question: 'What are your compensation and location expectations?',
      answer: scrubAiGiveaways(
        `${locLine} Based on my ${meta.yearsLabel} of relevant experience${meta.certShort ? ` and ${meta.certShort}` : ''}, I am targeting compensation ${salaryPhrase} and am glad to discuss total package once we confirm mutual fit.`,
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
    `Tell me about a high-impact deliverable or initiative you owned that directly prepares you for ${title}.`,
    'Walk me through a time you used organization, tools, or process improvements to solve a recurring bottleneck.',
    'How do you align cross-functional partners when deadlines or priorities compete?',
    'Describe a complex requirement you turned into a clear, compliant, on-time deliverable.',
    'Tell me about how you protect quality, accuracy, and follow-through under tight timelines.',
  ];

  const situationFrames = [
    (f) => `During my time as ${f.role} at ${f.company} (${f.dates}), the team faced high-visibility goals that required clear ownership from start to finish.`,
    (f) => `At ${f.company} (${f.dates}), recurring workflow bottlenecks were slowing execution across partner teams.`,
    (f) => `While serving as ${f.role} at ${f.company} (${f.dates}), multiple stakeholders had competing timelines and needed a unified delivery plan.`,
    (f) => `In my role at ${f.company} (${f.dates}), a complex business requirement needed to be translated into a reliable, audit-ready deliverable.`,
    (f) => `At ${f.company} (${f.dates}), tight release windows put quality and follow-through at risk unless processes were tightened.`,
  ];

  const taskFrames = [
    () => `Step in as the accountable owner, define clear milestones, and keep execution moving toward the goal.`,
    () => `Diagnose the root cause of the friction and put repeatable tools and habits in place.`,
    () => `Bring partner teams onto one shared schedule and resolve trade-offs early without slowing delivery.`,
    () => `Structure the work cleanly so requirements were met accurately and on time.`,
    () => `Maintain high quality standards while hitting every milestone under time pressure.`,
  ];

  const resultFrames = [
    (f) => `Delivered measurable, verifiable outcomes at ${f.company} that translate directly to what ${company} needs in a ${title}.`,
    (f) => `Removed friction for the team and created a repeatable playbook I can bring straight into ${company}.`,
    (f) => `Kept stakeholders aligned and hit key commitments on schedule, matching the cross-functional scope of ${title}.`,
    (f) => `Produced dependable results under high standards, showing readiness to ramp quickly at ${company}.`,
    (f) => `Protected accuracy and momentum under pressure, reinforcing the reliability I would bring as ${title}.`,
  ];

  const starStories = topFacts.map((f, idx) => ({
    question: prompts[idx] || `Tell me about your work as ${f.role} at ${f.company}.`,
    factIds: [f.factId],
    situation: (situationFrames[idx] || situationFrames[0])(f),
    task: (taskFrames[idx] || taskFrames[0])(f),
    action: f.text,
    result: (resultFrames[idx] || resultFrames[0])(f),
  }));

  return {
    company,
    title,
    elevatorPitch: scrubAiGiveaways(
      `I bring ${meta.yearsLabel} of experience, most recently as ${meta.primaryRole} at ${meta.primaryEmployer}.${meta.certShort ? ` My credentials include ${meta.certShort}.` : ''} My strength is combining hands-on execution in ${meta.topSkills.slice(0, 4).join(', ') || 'my core craft'} with calm, clear cross-functional partnership so complex deliverables stay organized, compliant, and on schedule. That is why the ${title} role at ${company} caught my attention.`,
      false
    ),
    starStories,
    smartQuestionsToAsk: [
      `What are the top one or two priorities you hope the person in this ${title} role will tackle in the first 90 days?`,
      `How do stakeholders and partner teams currently collaborate on schedules, reviews, and handoffs at ${company}?`,
      `Looking ahead a year from now, what results would tell you this hire was an unmistakable win for the team?`,
    ],
  };
}

// Zero-Hallucination Metric Verifier: ensures every number/percentage/dollar metric in an AI rewrite
// already exists in the candidate's verified Master Profile text (also matching spelled-out small numbers).
const SPELLED_NUMS = {
  one: '1', two: '2', three: '3', four: '4', five: '5',
  six: '6', seven: '7', eight: '8', nine: '9', ten: '10',
  eleven: '11', twelve: '12',
};

export function verifyTruthLockedNumbers(candidateText, verifiedSourceText) {
  const extractNums = (txt) =>
    (String(txt || '').match(/\b\d+(?:[.,]\d+)?%?\b/g) || []).map((n) => n.replace(/,/g, '').toLowerCase());
  const sourceSet = new Set(extractNums(verifiedSourceText));
  const lowerSrc = String(verifiedSourceText || '').toLowerCase();
  for (const [word, digit] of Object.entries(SPELLED_NUMS)) {
    if (new RegExp(`\\b${word}\\b`).test(lowerSrc)) sourceSet.add(digit);
  }
  const candidateNums = extractNums(candidateText);
  const invented = candidateNums.filter((n) => !sourceSet.has(n));
  return {
    passed: invented.length === 0,
    inventedNumbers: [...new Set(invented)],
  };
}

export const VERCEL_PROXY_TOKEN = '__VERCEL_PROXY__';

function safeParseJsonBlock(rawText) {
  const cleaned = String(rawText || '')
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned || '{}');
  } catch {
    const first = cleaned.indexOf('{');
    const last = cleaned.lastIndexOf('}');
    if (first >= 0 && last > first) {
      try {
        return JSON.parse(cleaned.slice(first, last + 1));
      } catch {}
    }
    return {};
  }
}

// Unified Gemini Caller supporting Google Search Grounding, Vercel /api/gemini server quota,
// BYOK direct keys, and automatic multi-model fallback across live 2026 Gemini models.
export async function callGeminiWithGrounding(
  prompt,
  apiKey,
  { preferredModel = 'gemini-3.5-flash-lite', useGoogleSearch = false, expectJson = true, uid = '' } = {}
) {
  // HARD ZERO-CLOUD PRIVACY GATE: When Zero-Cloud Local-Only Mode is active,
  // ZERO bytes ever leave the user's browser to Google Gemini or /api/gemini.
  if (isZeroCloudModeActive()) {
    const blocked = new Error('Zero-Cloud Local-Only Mode is active — 0 bytes sent to external AI.');
    blocked.code = 'ZERO_CLOUD_BLOCKED';
    throw blocked;
  }

  const key = String(apiKey || '').trim();
  if (!key) throw new Error('No Gemini API key configured.');

  // MANDATORY ZERO-KNOWLEDGE ANONYMIZATION: Strip full name, email, phone, street address,
  // LinkedIn, SSN/DOB, and ALL security clearances BEFORE any prompt leaves the browser!
  const { scrubbedPrompt, tokenMap } = anonymizePromptForCloudAi(prompt);

  // 1. Vercel server-side proxy mode (platform key stays 100% hidden on server)
  if (key === VERCEL_PROXY_TOKEN) {
    const res = await fetch('/api/gemini', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(uid ? { 'x-strategia-uid': uid } : {}),
      },
      body: JSON.stringify({
        prompt: scrubbedPrompt,
        model: preferredModel || 'gemini-2.5-flash-lite',
        responseMimeType: expectJson ? 'application/json' : 'text/plain',
        useGoogleSearch,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data?.error || `Vercel AI Proxy HTTP ${res.status}`);
      if (data?.code) err.code = data.code;
      if (data?.resetAt) err.resetAt = data.resetAt;
      if (data?.reason) err.reason = data.reason;
      if (res.status === 429 && !err.code) err.code = 'DAILY_QUOTA_EXCEEDED';
      throw err;
    }
    const rawText = rehydrateAiResponse(String(data?.text || ''), tokenMap);
    return {
      rawText,
      parsed: expectJson ? safeParseJsonBlock(rawText) : null,
      modelUsed: data?.modelUsed || preferredModel,
      grounded: Boolean(data?.grounded),
      groundingSources: Array.isArray(data?.groundingSources) ? data.groundingSources : [],
    };
  }

  // 2. Direct browser Gemini API call (unlocked key)
  const candidates = [
    ...new Set([
      preferredModel || 'gemini-2.5-flash-lite',
      'gemini-2.5-flash-lite',
      'gemini-2.5-flash',
      'gemini-flash-lite-latest',
      'gemini-flash-latest',
    ]),
  ];

  let lastErr = new Error('Gemini request failed.');
  let hitQuotaOrRateLimit = false;
  for (const model of candidates) {
    const searchAttempts = useGoogleSearch ? [true, false] : [false];
    for (const withSearch of searchAttempts) {
      try {
        const body = {
          contents: [{ parts: [{ text: scrubbedPrompt }] }],
          ...(withSearch ? { tools: [{ googleSearch: {} }] } : {}),
          ...(expectJson && !withSearch ? { generationConfig: { responseMimeType: 'application/json' } } : {}),
        };
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': key,
            },
            body: JSON.stringify(body),
          }
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          const msg = data?.error?.message || `Gemini HTTP ${res.status}`;
          lastErr = new Error(msg);
          if (res.status === 429 || /resource_exhausted|quota|rate limit|billing/i.test(msg)) {
            hitQuotaOrRateLimit = true;
          }
          if (withSearch && res.status === 400) continue;
          if ([429, 500, 502, 503, 504, 404].includes(res.status) || /high demand|overloaded|temporarily|unavailable/i.test(msg)) {
            break;
          }
          throw lastErr;
        }
        const rawText = rehydrateAiResponse(data?.candidates?.[0]?.content?.parts?.[0]?.text || '', tokenMap);
        const chunks = data?.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
        const groundingSources = chunks
          .map((c) => c?.web)
          .filter((w) => w?.uri)
          .slice(0, 5)
          .map((w) => ({ title: w.title || w.uri, url: w.uri }));
        return {
          rawText,
          parsed: expectJson ? safeParseJsonBlock(rawText) : null,
          modelUsed: model,
          grounded: withSearch && groundingSources.length > 0,
          groundingSources,
        };
      } catch (err) {
        lastErr = err;
        if (/resource_exhausted|quota|rate limit|billing/i.test(String(err?.message || ''))) {
          hitQuotaOrRateLimit = true;
        }
        if (/API key|invalid|permission/i.test(String(err?.message || '')) && !/high demand|overloaded/i.test(String(err?.message || ''))) {
          throw err;
        }
      }
    }
  }
  if (hitQuotaOrRateLimit) {
    const cooldownErr = new Error('StrateGia AI reached its free-tier limit and needs time before the next session.');
    cooldownErr.code = 'DAILY_QUOTA_EXCEEDED';
    cooldownErr.reason = 'capacity';
    cooldownErr.resetAt = Date.now() + 2 * 60 * 60 * 1000;
    throw cooldownErr;
  }
  throw lastErr;
}

// Resilient Gemini JSON Caller (backwards-compatible wrapper used by tailoring & craft audit)
export async function callGeminiJsonWithFallback(prompt, apiKey, preferredModel = 'gemini-2.5-flash-lite', uid = '') {
  const res = await callGeminiWithGrounding(prompt, apiKey, {
    preferredModel,
    useGoogleSearch: false,
    expectJson: true,
    uid,
  });
  return { parsed: res.parsed || {}, modelUsed: res.modelUsed };
}

// Live Gemini AI Tailoring & Executive Editing (strictly fact-locked + number-verified + tense-validated + header auth)
export async function refinePacketWithGemini(packet, job, resume, apiKey, model = 'gemini-2.5-flash-lite', uid = '') {
  const key = String(apiKey || '').trim();
  if (!key) throw new Error('No Gemini API key configured.');

  const meta = getProfileMeta(resume);
  const allFacts = (resume.experience || []).flatMap((r) =>
    (r.facts || []).map((f) => ({
      id: f.id,
      role: r.role,
      company: r.company,
      dates: r.dates,
      requiredTense: isCurrentRole(r.dates, r.isCurrent) ? 'present' : 'past',
      text: f.text,
    }))
  );
  const verifiedMasterPool = [
    resume?.summary || '',
    resume?.unlistedNotes || '',
    resume?.education || '',
    ...(resume?.certifications || []),
    ...allFacts.map((f) => `${f.dates} ${f.text}`),
    meta.yearsLabel,
  ].join(' ');

  const prompt = `You are an elite executive resume writer and copy editor tailoring ${meta.fullName}'s resume for "${job.title}" at "${job.company}".

YOUR GOAL:
Transform EVERY single verified bullet into a visibly sharper, professionally crafted, ATS-ready executive bullet tailored specifically to "${job.title}" — DO NOT simply copy-paste the original wording unchanged!

STRICT NON-NEGOTIABLE RULES:
1. ZERO FABRICATION: Every bullet must stay 100% faithful to the verified facts in the JSON below. NEVER invent metrics, numbers, percentages, dollar figures, tools, companies, degrees, or unverified job functions (for example, NEVER write "capture" or "sales" unless explicitly present in the candidate's verified text). You MAY incorporate verified details from the candidate's summary/skills ONLY when directly relevant to that role, fix obvious typos (e.g., "to cli through" -> "to clients through"), and convert weak "Working for..." clauses into crisp action-verb-first statements.
2. MEANINGFUL EXECUTIVE POLISH ON EVERY BULLET:
   - Return an upgraded "tailored" rewrite for EVERY factId in the list.
   - Start with a sharp, varied concrete action verb (never repeat the same opening verb twice in one role).
   - Front-load the most relevant truthful keywords from the job description so recruiters spot fit in 6 seconds.
   - Tighten rambling 30+ word sentences into punchy, high-impact 15–26 word executive bullets (and gently enrich ultra-short 3–4 word fragments like "Served as Resume Lead." with verified scope from the same resume such as compiling/formatting staff resumes for proposals — never inventing fake numbers).
3. STRICT VERB TENSE BY ROLE DATES:
   - requiredTense="past" -> MUST use PAST tense throughout (Led, Managed, Coordinated, Developed, Built, Served, Produced).
   - requiredTense="present" -> MUST use PRESENT base tense throughout (Coordinate, Support, Serve, Develop, Facilitate, Ensure — NOT 3rd-person "-s" like "Coordinates").
4. ZERO AI TRACE: NEVER use em-dashes (—), NEVER use semicolons in bullets, NEVER use first-person pronouns ("I", "my", "me") in summary or bullets, and NEVER use any of these banned words: ${BANNED_AI_WORDS.join(', ')}.

Verified Candidate Facts:
${JSON.stringify(allFacts)}
Verified Summary: ${resume.summary || ''}
Extra Verified Context: ${resume.unlistedNotes || 'None'}
Certifications: ${(resume.certifications || []).join(', ')}
Technical & Domain Skills: ${(resume.technicalProficiencies || []).join(', ')}

Target Job Description:
${job.description}

Return ONLY valid JSON:
{
  "tailoredSummary": "Crisp 2-3 sentence executive summary tailored to ${job.title} with zero first-person pronouns and zero banned words",
  "warmDoorNote": "Natural, warm 4-sentence LinkedIn/email note from ${meta.fullName}",
  "whyHereAnswer": "Natural 3-sentence answer to Why do you want to work here?",
  "bulletUpdates": [
    {"factId": "FACT-01", "tailored": "Visibly upgraded, publication-grade executive bullet in exact requiredTense", "reason": "1 concise plain-English sentence explaining what was improved and why it fits ${job.title}"}
  ]
}`;

  const { parsed, modelUsed } = await callGeminiJsonWithFallback(prompt, key, model, uid);

  const updateMap = new Map((parsed.bulletUpdates || []).map((u) => [u.factId, u]));
  let blockedHallucinations = 0;
  const nextRoles = packet.tailoredRoles.map((r) => {
    const updatedBullets = r.bullets.map((b) => {
      const upd = updateMap.get(b.factId);
      let rawTailored = upd?.tailored ? upd.tailored : b.tailored;
      let reason = upd?.reason ? scrubAiGiveaways(upd.reason, false) : b.reason;
      // Reject any AI bullet that introduces an unverified number not present in the Master Profile
      if (upd?.tailored) {
        const numCheck = verifyTruthLockedNumbers(upd.tailored, `${b.original} ${verifiedMasterPool}`);
        if (!numCheck.passed) {
          blockedHallucinations += 1;
          rawTailored = b.tailored;
          reason = `Truth-Vault Guard kept verified text (blocked unverified figure: ${numCheck.inventedNumbers.join(', ')}).`;
        }
      }
      const norm = normalizeBulletEditorial(rawTailored, r.dates, r.isCurrent);
      return {
        ...b,
        tailored: norm.text,
        useTailored: true,
        reason,
      };
    });
    return {
      ...r,
      bullets: diversifyRoleOpeners(updatedBullets, r.dates, r.isCurrent),
    };
  });

  let nextSummary = parsed.tailoredSummary ? scrubAiGiveaways(parsed.tailoredSummary, false) : packet.tailoredSummary;
  if (parsed.tailoredSummary && !verifyTruthLockedNumbers(nextSummary, verifiedMasterPool).passed) {
    nextSummary = packet.tailoredSummary;
  }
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
    aiTailoredWith: modelUsed,
    blockedHallucinations,
  };

  return {
    ...nextPacket,
    editorialAudit: auditResumeEditorial(nextPacket, resume),
  };
}
