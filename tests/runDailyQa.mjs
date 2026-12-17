// Automated Daily Synthetic User QA & Zero-Trust Security Runner ($0 Deterministic Cost)
// Exercises the Site Manager Agent, 3 "90-Days-Unemployed" personas, Cross-Tenant Isolation,
// Anti-AI/Truth Gate, 30-75+ Multi-Source Job Discovery, and .private_refs/ exclusion.
import fs from 'node:fs';
import path from 'node:path';
import { createServer } from 'vite';

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' });

try {
  const siteManager = await server.ssrLoadModule('/src/agents/siteManagerAgent.js');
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
  console.log(`QA Personas: ${digest.reports.qa.passedChecks}/${digest.reports.qa.totalChecks} passed`);
  for (const p of digest.reports.qa.personaReports) {
    console.log(`  - ${p.name} (${p.unemployedDays}d unemployed, ${p.detectedField}): ${p.passed ? 'PASS' : 'FAIL'} | Top=${p.topMatchScore}% | AI Res=${p.aiResilienceScore}/100 | Grade=${p.editorialGrade}`);
  }
  console.log(`Security Audit: ${digest.reports.security.passedCount}/${digest.reports.security.totalChecks} passed`);
  for (const c of digest.reports.security.checks) {
    console.log(`  - [${c.passed ? 'PASS' : 'FAIL'}] ${c.id} ${c.name}`);
  }

  console.log('\n=== 2. BROAD 30-75+ MULTI-SOURCE LIVE JOB ENGINE CHECK ===');
  const live = await jobEngine.fetchLivePublicJobs(sample.SAMPLE_RESUME, { maxAgeDays: 30, includeExpansionFeeds: true });
  console.log(`Live Jobs Returned: ${live.jobs.length} (Direct ATS: ${live.directCount}, Boards Scanned: ${live.boardsScanned})`);

  console.log('\n=== 3. PRIVATE REFERENCE PHOTOS EXCLUSION CHECK ===');
  const publicDir = path.resolve('public');
  const distDir = path.resolve('dist');
  const avatarFiles = fs.readdirSync(path.join(publicDir, 'assets', 'gia-avatar'));
  console.log('Cartoon Gia Sprites in public/assets/gia-avatar:', avatarFiles.join(', '));
  const privateRefLeaked =
    fs.existsSync(path.join(publicDir, '.private_refs')) ||
    fs.existsSync(path.join(distDir, '.private_refs')) ||
    fs.existsSync(path.join(publicDir, 'gia_ref_1.png')) ||
    fs.existsSync(path.join(distDir, 'gia_ref_1.png'));
  console.log('Raw .private_refs/ leaked into public/ or dist/ (MUST BE false):', privateRefLeaked);

  const ok =
    digest.status === 'HEALTHY' &&
    digest.reports.qa.passed &&
    digest.reports.security.passed &&
    avatarFiles.length === 6 &&
    !privateRefLeaked &&
    live.jobs.length >= 20;

  if (!ok) {
    console.error('DAILY QA ASSERTION FAILED');
    process.exitCode = 1;
  } else {
    console.log('\nALL AUTOMATED QA, MULTI-SOURCE JOB & ZERO-TRUST SECURITY CHECKS PASSED!');
  }
} finally {
  await server.close();
}
