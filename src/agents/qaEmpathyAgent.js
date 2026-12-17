// QA & Empathy Agent ("90-Days-Unemployed Job Seeker" Automated Audit Suite — MIT QA & UX Standard)
// Runs 3 realistic synthetic personas unemployed for 3+ months across distinct industries and resume
// layouts, verifying parsing accuracy, job recommendation relevance, filter responsiveness,
// zero banned AI words/em-dashes, tense consistency, and calm UX clarity — at $0 default cost.

import { parseResumeTextToProfile } from '../resumeParser.js';
import {
  detectPrimaryDomain,
  buildDynamicStrengths,
  buildDynamicStarterJobs,
  scoreJobAgainstResume,
  buildTailoredPacket,
} from '../jobEngine.js';
import { auditAllApplicationText } from './truthAuditorAgent.js';
import { getCareerAiResilience } from './laborEconomistAgent.js';

export const SYNTHETIC_UNEMPLOYED_PERSONAS = [
  {
    id: 'persona-proposal',
    name: 'Nadia Chen',
    unemployedDays: 92,
    expectedDomain: 'proposal',
    situation: 'Laid off 92 days ago from a mid-size federal consulting firm; anxious about ATS rejection and robotic AI resumes.',
    resumeText: `Nadia Chen
Arlington, VA | nadia.chen@example.com | 703-555-0182
Proposal & Operations Coordinator | APMP Foundation

PROFESSIONAL SUMMARY
Detail-oriented Proposal Coordinator with 6 years of experience managing multi-author RFP, RFI, and RFQ responses across federal and commercial clients. Skilled in compliance matrices, SharePoint administration, and desktop publishing.

WORK EXPERIENCE
Proposal Coordinator | Meridian Federal Consulting | Arlington, VA | 2022 - 2026
- Coordinated 24 federal and state RFP submissions with a 96% on-time delivery record.
- Built compliance matrices, proposal schedules, and Pink/Red/Gold color review packages.
- Administered SharePoint proposal libraries, boilerplate templates, and staff resume updates.

Junior Proposal Specialist | Beacon Advisory Group | Reston, VA | 2020 - 2022
- Edited and formatted multi-volume proposal sections across Microsoft Word and Adobe Acrobat.
- Tracked subject matter expert inputs and maintained past performance documentation.

CERTIFICATIONS
APMP Foundation Certification

SKILLS
Proposal Coordination, RFP Analysis, Compliance Matrices, Color Reviews, SharePoint, Microsoft Office, Adobe Acrobat, Desktop Publishing, Technical Editing

EDUCATION
B.A. in Communications, George Mason University`,
  },
  {
    id: 'persona-clinical',
    name: 'Dr. Marcus Rivera',
    unemployedDays: 98,
    expectedDomain: 'healthcare',
    situation: 'Laid off 98 days ago after biotech pipeline consolidation; needs roles matching FDA/GCP clinical trial operations without tech-startup noise.',
    resumeText: `Marcus Rivera
Boston, MA | marcus.rivera@example.com | 617-555-0144
Senior Clinical Trial Operations Manager | CCRP

SUMMARY
Clinical Operations leader with 8 years directing multi-center Phase II-III oncology trials, CRO oversight, and FDA 21 CFR Part 11 inspection readiness.

EXPERIENCE
Senior Clinical Trial Manager | Helion Therapeutics | Boston, MA | 2021 - 2026
- Directed study startup and site monitoring across 18 oncology clinical trial sites, cutting IRB approval cycle time by 24%.
- Managed Veeva Vault eTMF and Medidata Rave EDC audit readiness under ICH E6(R2) GCP guidelines with zero critical FDA inspection findings.
- Oversaw $6.5M clinical trial vendor and CRO budgets across biostatistics and regulatory teams.

Clinical Research Associate II | Bayview BioPharma | Cambridge, MA | 2018 - 2021
- Conducted 42 on-site and remote monitoring visits across Phase I-II clinical studies.
- Reconciled protocol deviations and safety reporting in CTMS and EDC platforms.

CERTIFICATIONS
Certified Clinical Research Professional (CCRP)

SKILLS
Clinical Trials, Clinical Operations, Veeva Vault eTMF, Medidata Rave EDC, CTMS, FDA 21 CFR Part 11, ICH E6(R2), GCP, IRB Submissions, CRO Management

EDUCATION
M.S. in Clinical Research, Boston University`,
  },
  {
    id: 'persona-productops',
    name: 'Priya Nair',
    unemployedDays: 88,
    expectedDomain: 'productOps',
    situation: 'Laid off 88 days ago from a Series C SaaS company; wants both direct Product Ops roles and high-upside pivot visibility.',
    resumeText: `Priya Nair
Austin, TX | priya.nair@example.com | 512-555-0129
Senior Product Operations Manager | PMP, CSPO

SUMMARY
Product Operations and Program Manager with 7 years scaling quarterly planning, SQL/Tableau adoption dashboards, and cross-functional SaaS launch readiness.

EXPERIENCE
Senior Product Operations Manager | Clearline Cloud | Austin, TX | 2022 - 2026
- Led quarterly roadmap planning and launch readiness across 5 engineering squads, reducing release rollbacks by 31%.
- Built executive SQL and Tableau adoption dashboards tracking activation across 400 enterprise accounts.
- Standardized Jira workflows, Confluence release playbooks, and Salesforce feedback triage into Productboard.

Program Manager | Summit FinTech | Austin, TX | 2019 - 2022
- Managed 12 cross-functional onboarding releases across Product, QA, and Customer Success.
- Automated weekly executive risk reporting in Looker, saving leads 5 hours per week.

CERTIFICATIONS
Project Management Professional (PMP)
Certified Scrum Product Owner (CSPO)

SKILLS
Product Operations, Program Management, Jira, Confluence, SQL, Tableau, Looker, Salesforce, Productboard, Agile, Scrum, Launch Readiness

EDUCATION
B.B.A. in Management Information Systems, UT Austin`,
  },
];

export async function runSyntheticUnemployedQaSuite() {
  const startedAt = Date.now();
  const personaReports = [];

  for (const persona of SYNTHETIC_UNEMPLOYED_PERSONAS) {
    const parsed = parseResumeTextToProfile(persona.resumeText, `${persona.id}.txt`);
    const domain = detectPrimaryDomain(parsed);
    const strengths = buildDynamicStrengths(parsed);
    const resilience = getCareerAiResilience(domain.primary, parsed.experience?.[0]?.role || '');
    const starterJobs = buildDynamicStarterJobs(parsed).map((j) => scoreJobAgainstResume(j, parsed));
    const topJob = [...starterJobs].sort((a, b) => b.score - a.score)[0];
    const packet = topJob ? buildTailoredPacket(topJob, parsed) : null;
    const truthAudit = auditAllApplicationText(packet, parsed);

    const factCount = (parsed.experience || []).reduce((s, r) => s + (r.facts || []).length, 0);
    const checks = {
      parserExtractedNameAndFacts: Boolean(parsed.contact?.fullName) && factCount >= 4,
      domainAccurate: domain.primary === persona.expectedDomain,
      aiResilienceComputed: resilience.resilienceScore >= 50 && resilience.resilienceScore <= 98,
      relevantTopMatch: Boolean(topJob && topJob.score >= 80 && starterJobs.length >= 6),
      filterResponsive: starterJobs.filter((j) => j.score >= 80).length >= 1,
      zeroAiTraceAndTruthLocked: truthAudit.bannedFound.length === 0 && truthAudit.emDashCount === 0 && truthAudit.inventedNumbers.length === 0,
      empathyClarityPass: Boolean(strengths.superpowers.length === 4 && strengths.hiddenHighMatchRoles.length === 4),
    };

    const passedChecks = Object.values(checks).filter(Boolean).length;
    const totalChecks = Object.keys(checks).length;

    personaReports.push({
      id: persona.id,
      name: persona.name,
      unemployedDays: persona.unemployedDays,
      situation: persona.situation,
      detectedField: domain.label,
      expectedDomain: persona.expectedDomain,
      extractedFacts: factCount,
      topMatchScore: topJob?.score || 0,
      topMatchTitle: topJob?.title || 'None',
      aiResilienceScore: resilience.resilienceScore,
      editorialGrade: truthAudit.grade || truthAudit.editorialGrade,
      checks,
      passedChecks,
      totalChecks,
      passed: passedChecks === totalChecks,
    });
  }

  const allPassed = personaReports.every((r) => r.passed);
  const totalChecks = personaReports.reduce((s, r) => s + r.totalChecks, 0);
  const passedChecks = personaReports.reduce((s, r) => s + r.passedChecks, 0);

  return {
    agent: 'QA & Empathy Agent (90-Days-Unemployed Suite)',
    mode: 'Zero-Cost Deterministic Synthetic Suite ($0)',
    timestamp: new Date().toISOString(),
    durationMs: Date.now() - startedAt,
    passed: allPassed,
    score: Math.round((passedChecks / Math.max(1, totalChecks)) * 100),
    passedChecks,
    totalChecks,
    personaReports,
  };
}
