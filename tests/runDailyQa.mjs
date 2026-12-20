// Automated Daily Synthetic User QA, Career-Guardrail & Zero-Trust Security Runner ($0 Deterministic Cost)
// Exercises the Site Manager Agent, 3 "90-Days-Unemployed" personas, Cross-Tenant Isolation,
// Anti-AI/Truth Gate, Ask Gia Career-Only Guardrail, Standalone "StrateGia" Brand Purity,
// 30-75+ Multi-Source Job Discovery, 14 3D Gia sprites, and .private_refs/ exclusion.
import fs from 'node:fs';
import path from 'node:path';
import { createServer } from 'vite';

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' });

try {
  const siteManager = await server.ssrLoadModule('/src/agents/siteManagerAgent.js');
  const labor = await server.ssrLoadModule('/src/agents/laborEconomistAgent.js');
  const jobEngine = await server.ssrLoadModule('/src/jobEngine.js');
  const sample = await server.ssrLoadModule('/src/sampleProfile.js');

  console.log('=== 1. SITE MANAGER 7-AGENT OPERATIONS DIGEST ===');
  const sampleJob = jobEngine.scoreJobAgainstResume(sample.SAMPLE_JOBS[0], sample.SAMPLE_RESUME);
  const samplePacket = jobEngine.buildTailoredPacket(sampleJob, sample.SAMPLE_RESUME);
  const digest = await siteManager.runSiteManagerOperationsDigest({
    activePacket: samplePacket,
    activeResume: sample.SAMPLE_RESUME,
    serverProxyActive: false,
  });
  if (!Number.isFinite(digest.overallHealth)) throw new Error('overallHealth is NaN!');
  console.log(`Status: ${digest.status} | Overall Health: ${digest.overallHealth}/100 | Founder Cost: $${digest.founderCostStatus.monthlyFounderCostUsd}/mo`);
  console.log(`Brand -> Software Handoff: ${digest.brandToEngineeringHandoff?.status} (${digest.brandToEngineeringHandoff?.directive})`);
  console.log(`QA Personas: ${digest.reports.qa.passedChecks}/${digest.reports.qa.totalChecks} passed`);
  for (const p of digest.reports.qa.personaReports) {
    console.log(`  - ${p.name} (${p.unemployedDays}d unemployed, ${p.detectedField}): ${p.passed ? 'PASS' : 'FAIL'} | Top=${p.topMatchScore}% | AI Res=${p.aiResilienceScore}/100 | Grade=${p.editorialGrade}`);
  }
  console.log(`Security Audit: ${digest.reports.security.passedCount}/${digest.reports.security.totalChecks} passed`);
  for (const c of digest.reports.security.checks) {
    console.log(`  - [${c.passed ? 'PASS' : 'FAIL'}] ${c.id} ${c.name}`);
  }

  console.log('\n=== 2. ASK GIA GENERAL CAREER Q&A + STRICT CAREER-ONLY GUARDRAIL ===');
  const allow1 = labor.isCareerRelatedQuestion('What other careers should I consider transitioning to if AI automates parts of my work?');
  const allow2 = labor.isCareerRelatedQuestion('I am mentally too drained from my layoff to apply to jobs, help me.');
  const block1 = labor.isCareerRelatedQuestion('Give me a chocolate cake recipe with buttercream frosting');
  const block2 = labor.isCareerRelatedQuestion('Who won the NFL football game last night?');
  const genRes = await labor.askGiaStrategist({
    question: 'What other careers should I consider transitioning to if AI automates parts of my work?',
    resume: sample.SAMPLE_RESUME,
  });
  const offRes = await labor.askGiaStrategist({
    question: 'Give me a chocolate cake recipe',
    resume: sample.SAMPLE_RESUME,
  });
  const guardrailOk = allow1 && allow2 && !block1 && !block2 && !genRes.blockedOffTopic && offRes.blockedOffTopic && Boolean(genRes.strategyCard);
  console.log(`Career-Only Guardrail: ${guardrailOk ? 'PASS' : 'FAIL'} (allowGeneralAI=${allow1}, allowBurnout=${allow2}, blockRecipe=${!block1}, blockSports=${!block2}, offTopicBlocked=${offRes.blockedOffTopic})`);

  console.log('\n=== 3. BROAD MULTI-SOURCE LIVE JOB ENGINE + COMPANY DIVERSITY & RATINGS ===');
  const live = await jobEngine.fetchLivePublicJobs(sample.SAMPLE_RESUME, { maxAgeDays: 30, includeExpansionFeeds: true });
  const top10 = live.jobs.slice(0, 10);
  const top10Companies = top10.map((j) => String(j.company || '').toLowerCase().trim());
  const uniqueTop10Count = new Set(top10Companies).size;
  const allHaveCompanyIntel = live.jobs.every(
    (j) => j.companyIntel && typeof j.companyIntel.overall === 'number' && typeof j.companyIntel.workLifeBalance === 'number' && j.companyIntel.sizeTier
  );
  console.log(`Live Jobs Returned: ${live.jobs.length} (Direct ATS: ${live.directCount}, Boards Scanned: ${live.boardsScanned})`);
  console.log(`Top 10 Company Diversity: ${uniqueTop10Count}/${top10.length} UNIQUE companies (${top10.slice(0, 5).map((j) => `${j.company} [${j.companyIntel?.overall}/5 · ${j.companyIntel?.sizeTier}]`).join(', ')})`);
  console.log(`All Jobs Carry 5-Marker Employer Intelligence Ratings: ${allHaveCompanyIntel}`);

  console.log('\n=== 4. 3D GIA SPRITES (16), BRAND PURITY & .PRIVATE_REFS EXCLUSION ===');
  const publicDir = path.resolve('public');
  const distDir = path.resolve('dist');
  const avatarFiles = fs.readdirSync(path.join(publicDir, 'assets', 'gia-avatar')).filter((f) => f.endsWith('.png'));
  console.log(`3D Pixar-Style Gia Sprites (${avatarFiles.length}/16):`, avatarFiles.join(', '));

  const indexHtml = fs.readFileSync(path.resolve('index.html'), 'utf8');
  const logoSrc = fs.readFileSync(path.resolve('src/components/StrateGiaLogo.jsx'), 'utf8');
  const brandSrc = fs.readFileSync(path.resolve('src/brand/brandSystem.js'), 'utf8');
  const hasByGia = /by\s+gia/i.test(indexHtml) || /by\s+gia/i.test(logoSrc) || /by\s+gia/i.test(brandSrc);
  console.log('Standalone "StrateGia" Brand Purity (no "by Gia" in UI/meta):', !hasByGia);

  const privateRefLeaked =
    fs.existsSync(path.join(publicDir, '.private_refs')) ||
    fs.existsSync(path.join(distDir, '.private_refs')) ||
    fs.existsSync(path.join(publicDir, 'gia_ref_1.png')) ||
    fs.existsSync(path.join(distDir, 'gia_ref_1.png'));
  console.log('Raw .private_refs/ leaked into public/ or dist/ (MUST BE false):', privateRefLeaked);

  console.log('\n=== 5. CONVERSATIONAL GIA EDITOR, 40 ATS TEMPLATES & AUTO GRADER ===');
  const giaEditor = await server.ssrLoadModule('/src/agents/giaResumeEditorAgent.js');
  const giaGrader = await server.ssrLoadModule('/src/agents/giaResumeGraderAgent.js');
  const templates = await server.ssrLoadModule('/src/resumeTemplates.js');

  const addRes = await giaEditor.processGiaResumeCommand({
    message: 'Add my new job as Senior Operations Manager at Stripe in Austin, TX starting March 2025 to Present. I led quarterly launch readiness across 6 teams and cut onboarding time by 32%.',
    resume: sample.SAMPLE_RESUME,
  });
  const delAdv = await giaEditor.processGiaResumeCommand({
    message: 'Remove my Education section',
    resume: sample.SAMPLE_RESUME,
  });
  const afterDel = giaEditor.executeSectionDeletion(sample.SAMPLE_RESUME, delAdv.pendingDeleteAction);
  const trimRes = await giaEditor.processGiaResumeCommand({
    message: 'Cut my resume down to 1 page',
    resume: sample.SAMPLE_RESUME,
  });
  const autoGrade = giaGrader.buildGiaHonestResumeCritique(samplePacket, sample.SAMPLE_RESUME, sampleJob);
  const metricsMode = giaGrader.applyTailoringModeToPacket(samplePacket, sampleJob, sample.SAMPLE_RESUME, 'metrics');

  const editorOk =
    addRes.intent === 'add_role' &&
    /stripe/i.test(addRes.proposedRole?.company || '') &&
    (addRes.proposedRole?.facts?.length || 0) >= 1 &&
    delAdv.intent === 'remove_section' &&
    delAdv.recommendation === 'keep' &&
    afterDel.education === '' &&
    trimRes.intent === 'trim_pages' &&
    trimRes.targetPages === 1 &&
    Boolean(trimRes.proposedTrimmedResume);
  const templatesOk = templates.RESUME_LAYOUTS.length === 40 && new Set(templates.RESUME_LAYOUTS.map((t) => t.id)).size === 40;
  const graderOk = Boolean(autoGrade && Number.isFinite(autoGrade.score) && autoGrade.realTalk.length >= 1 && metricsMode.tailoringMode === 'metrics');

  console.log(`Conversational Gia Editor (Add Job + Advisory Delete + 1-Page Trim): ${editorOk ? 'PASS' : 'FAIL'}`);
  console.log(`Industry-Approved ATS Templates: ${templates.RESUME_LAYOUTS.length}/40 unique (${templatesOk ? 'PASS' : 'FAIL'})`);
  console.log(`Automatic Gia Quality Grader & Advanced Tailoring Modes: ${graderOk ? 'PASS' : 'FAIL'} (Grade=${autoGrade?.grade} ${autoGrade?.score}/100)`);

  console.log(`Compliance & Organization Audit: ${digest.reports.compliance.passedCount}/${digest.reports.compliance.totalChecks} passed (Compliance=${digest.reports.compliance.complianceScore}/100, Org=${digest.reports.compliance.organizationScore}/100)`);
  for (const c of digest.reports.compliance.checks) {
    console.log(`  - [${c.passed ? 'PASS' : 'FAIL'}] ${c.id} (${c.pillar}) ${c.name}`);
  }

  const ok =
    digest.status === 'HEALTHY' &&
    digest.reports.qa.passed &&
    digest.reports.security.passed &&
    digest.reports.compliance.passed &&
    digest.reports.branding.passed &&
    guardrailOk &&
    editorOk &&
    templatesOk &&
    graderOk &&
    avatarFiles.length === 16 &&
    uniqueTop10Count === top10.length &&
    allHaveCompanyIntel &&
    !hasByGia &&
    !privateRefLeaked &&
    live.jobs.length >= 20;

  if (!ok) {
    console.error('DAILY QA ASSERTION FAILED');
    process.exitCode = 1;
  } else {
    console.log('\nALL AUTOMATED QA, COMPLIANCE & ORG, GIA EDITOR, 40 TEMPLATES, AUTO GRADER, COMPANY DIVERSITY & ZERO-TRUST SECURITY CHECKS PASSED!');
  }
} finally {
  await server.close();
}
