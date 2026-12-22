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
    (j) =>
      j.companyIntel &&
      j.companyIntel.sizeTier &&
      ((j.companyIntel.isUnrated && j.companyIntel.overall === null) ||
        (typeof j.companyIntel.overall === 'number' && typeof j.companyIntel.workLifeBalance === 'number'))
  );
  console.log(`Live Jobs Returned: ${live.jobs.length} (Direct ATS: ${live.directCount}, Boards Scanned: ${live.boardsScanned})`);
  console.log(`Top 10 Company Diversity: ${uniqueTop10Count}/${top10.length} UNIQUE companies (${top10.slice(0, 5).map((j) => `${j.company} [${j.companyIntel?.overall != null ? `${j.companyIntel.overall}/5` : 'Unrated'} · ${j.companyIntel?.sizeTier}]`).join(', ')})`);
  console.log(`All Jobs Carry Honest Employer Intelligence (Benchmark or Neutral Unrated): ${allHaveCompanyIntel}`);

  console.log('\n=== 4. ACTIVE 2.5D GIA CUTOUTS (2), BRAND PURITY & .PRIVATE_REFS EXCLUSION ===');
  const publicDir = path.resolve('public');
  const distDir = path.resolve('dist');
  const avatarFiles = fs.readdirSync(path.join(publicDir, 'assets', 'gia-avatar')).filter((f) => f.endsWith('.png'));
  console.log(`Active 2.5D Gia Cutouts (${avatarFiles.length}/2):`, avatarFiles.join(', '));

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

  console.log('\n=== 6. COMPLIANCE & SECURITY HARDENING REGRESSION CHECKS (P1–P3) ===');
  const apiSec = await import(path.resolve('api/_security.js'));
  const compIntelMod = await server.ssrLoadModule('/src/companyIntelligence.js');
  const relTailorSrc = fs.readFileSync(path.resolve('src/agents/relevantExperienceTailor.js'), 'utf8');
  const adminSrc = fs.readFileSync(path.resolve('src/components/AdminCommandCenter.jsx'), 'utf8');
  const vaultSrc = fs.readFileSync(path.resolve('src/aiVault.js'), 'utf8');
  const vercelJson = fs.readFileSync(path.resolve('vercel.json'), 'utf8');

  // 6a. SSRF blocking for IPv4/IPv6/mapped/decimal/hex/octal/metadata/http
  const ssrfBlockedUrls = [
    'http://example.com/job',
    'https://localhost/admin',
    'https://127.0.0.1/secret',
    'https://169.254.169.254/latest/meta-data/',
    'https://[::ffff:127.0.0.1]/',
    'https://[fc00::1]/',
    'https://[fe80::1]/',
    'https://2130706433/',
    'https://0x7f000001/',
    'https://0177.0.0.1/',
  ];
  let ssrfAllBlocked = true;
  for (const u of ssrfBlockedUrls) {
    try {
      await apiSec.assertSafePublicHttpsUrl(u, { resolveDns: false });
      ssrfAllBlocked = false;
    } catch {}
  }
  let ssrfAllowsPublic = false;
  try {
    await apiSec.assertSafePublicHttpsUrl('https://boards-api.greenhouse.io/v1/boards/stripe/jobs', { resolveDns: false });
    ssrfAllowsPublic = true;
  } catch {}
  const ssrfOk = ssrfAllBlocked && ssrfAllowsPublic && apiSec.isPrivateOrReservedIp('::ffff:127.0.0.1') && !apiSec.isPrivateOrReservedIp('8.8.8.8');

  // 6b. Server PII scrub 1:1 parity (PO Box, ZIP, DOB, Passport, Clearance while keeping ISO 27001)
  const serverScrubbed = apiSec.scrubServerPromptPii(
    'P.O. Box 401, Arlington, VA 22201. DOB: 04/12/1991. Passport #A12345678. Active TS/SCI with CI Polygraph. Certified ISO 27001 auditor.'
  );
  const serverScrubOk =
    !/P\.O\. Box 401|22201|04\/12\/1991|A12345678|TS\/SCI|Polygraph/i.test(serverScrubbed) &&
    /ISO 27001/i.test(serverScrubbed);

  // 6c. Truth-lock .passed check fixed & rejects hallucinated metrics
  const truthRejectsFake = jobEngine.verifyTruthLockedNumbers('Increased revenue by 99% and $5M.', 'Coordinated delivery schedules.').passed === false;
  const relTailorChecksPassed =
    /verifyTruthLockedNumbers\(scrubbed,\s*verifiedSourceText\)\.passed/.test(relTailorSrc) &&
    /verifyTruthLockedNumbers\(summaryRaw,\s*`\$\{verifiedSourceText\}/.test(relTailorSrc) &&
    relTailorSrc.includes(').passed');

  // 6d. Zero external Google Fonts CDN, zero dead CSP domains, HSTS + frame-ancestors headers, zero client secrets/hashes
  const fontsSelfHostedOk =
    !/fonts\.googleapis\.com|fonts\.gstatic\.com|arbeitnow\.com|themuse\.com|jobicy\.com/i.test(indexHtml) &&
    /40 recruiter-approved templates/i.test(indexHtml);
  const headersOk =
    /Strict-Transport-Security/.test(vercelJson) &&
    /Cross-Origin-Opener-Policy/.test(vercelJson) &&
    /frame-ancestors 'none'/.test(vercelJson);
  const zeroClientSecretsOk =
    !/VALID_ADMIN_HASHES/.test(adminSrc) &&
    !/ENCRYPTED_AI_VAULT|ciphertextB64/.test(vaultSrc);

  // 6e. Honest unrated employer handling (no synthetic 3.4/5 disparagement)
  const unlistedIntel = compIntelMod.getCompanyIntelligence('Brand New Unlisted LLC', { description: 'Small team' });
  const honestUnratedOk = unlistedIntel.isUnrated === true && unlistedIntel.overall === null && unlistedIntel.reputationScore >= 75;

  const hardeningOk = ssrfOk && serverScrubOk && truthRejectsFake && relTailorChecksPassed && fontsSelfHostedOk && headersOk && zeroClientSecretsOk && honestUnratedOk;
  console.log(`SSRF Shield (IPv4/IPv6/Mapped/Decimal/Hex/Octal): ${ssrfOk ? 'PASS' : 'FAIL'}`);
  console.log(`Server PII Scrubber Parity (PO Box/ZIP/DOB/Passport/Clearance + ISO 27001 intact): ${serverScrubOk ? 'PASS' : 'FAIL'}`);
  console.log(`Truth-Lock Metric Hallucination Gate (.passed check): ${truthRejectsFake && relTailorChecksPassed ? 'PASS' : 'FAIL'}`);
  console.log(`Self-Hosted Fonts & Hardened CSP/HSTS/COOP Headers: ${fontsSelfHostedOk && headersOk ? 'PASS' : 'FAIL'}`);
  console.log(`Zero Client-Bundled Admin Hashes or Key Vault Ciphertext: ${zeroClientSecretsOk ? 'PASS' : 'FAIL'}`);
  console.log(`Honest Neutral Unrated Employer Handling (No Synthetic 3.4/5): ${honestUnratedOk ? 'PASS' : 'FAIL'}`);

  console.log('\n=== 7. STRESS-TEST P0/P1/P2 REGRESSION ASSERTIONS ===');
  const parserMod = await server.ssrLoadModule('/src/resumeParser.js');
  const editorialMod = await server.ssrLoadModule('/src/editorialEngine.js');
  const relTailorMod = await server.ssrLoadModule('/src/agents/relevantExperienceTailor.js');
  const jobUrlMod = await server.ssrLoadModule('/src/jobUrlFetcher.js');
  const privacyMod = await server.ssrLoadModule('/src/privacyShield.js');

  // 7a. Wildcard *.vercel.app Origin blocked & trailing-dot localhost. blocked
  const vercelWildcardBlocked = apiSec.isOriginAllowed({ headers: { origin: 'https://evil-attacker.vercel.app', host: 'strategia.vercel.app' } }) === false;
  let trailingDotBlocked = false;
  try {
    await apiSec.assertSafePublicHttpsUrl('https://localhost./admin', { resolveDns: false });
  } catch {
    trailingDotBlocked = true;
  }

  // 7b. Client-side jobUrlFetcher blocks loopback & Zero-Cloud Mode
  const clientLoopbackBlocked = jobUrlMod.isBlockedClientJobUrl('https://127.0.0.1/secret') && jobUrlMod.isBlockedClientJobUrl('https://localhost./admin');
  privacyMod.setZeroCloudModeActive(true);
  let zeroCloudUrlBlocked = false;
  try {
    const zRes = await jobUrlMod.importJobFromUrl('https://jobs.lever.co/openai/test-role');
    zeroCloudUrlBlocked = zRes?.ok === false && /Zero-Cloud/i.test(String(zRes?.error || ''));
  } catch (err) {
    zeroCloudUrlBlocked = /Zero-Cloud/i.test(String(err?.message || ''));
  } finally {
    privacyMod.setZeroCloudModeActive(false);
  }

  // 7c. OPSEC Privacy Shield wired into Step 4 Relevant Experience & Step 1 Gia Editor + expanded clearances/Apt/2-letter names
  const relOpsec = await relTailorMod.craftRelevantExperienceDraft({
    userInput: 'Held Yankee White and Q-Cleared access while working at 742 Evergreen Terrace Apt 4B and built AI workflow automations for our team.',
    job: sampleJob,
    packet: samplePacket,
    resume: sample.SAMPLE_RESUME,
  });
  const relResumeOutput = JSON.stringify({ bullets: relOpsec?.bullets || [], summary: relOpsec?.proposedSummary || '' });
  const relOpsecOk =
    relOpsec?.status === 'ready' &&
    !/Yankee White|Q-Cleared|742 Evergreen|Apt 4B/i.test(relResumeOutput) &&
    /Privacy Shield/i.test(String(relOpsec?.coachNote || ''));
  const giaEdOpsec = await giaEditor.processGiaResumeCommand({
    message: 'Add my new job as Program Lead at Northstar Systems in Remote starting March 2023 to Present. I held Secret-level NATO Secret clearance and managed Apt 9C office ops for 4 teams.',
    resume: sample.SAMPLE_RESUME,
  });
  const giaEdOpsecOk =
    giaEdOpsec?.intent === 'add_role' &&
    Boolean(giaEdOpsec?.proposedRole) &&
    !/Secret-level|NATO Secret|Apt 9C/i.test(JSON.stringify(giaEdOpsec.proposedRole)) &&
    /Privacy Shield/i.test(String(giaEdOpsec?.reply || ''));

  // 7d. Concise 4-line retail resume parses cleanly with zero fabricated skills & classifies as Retail
  const marcusParsed = parserMod.parseResumeTextToProfile(
    'Marcus Thompson\nmarcus.t@gmail.com | +44 20 7946 0958\nGeneral Manager at Target (2019 - Present)\nManaged $42M flagship store, 160 associates, inventory shrinkage down 31%.'
  );
  const marcusStrengths = jobEngine.buildDynamicStrengths(marcusParsed);
  const conciseParserOk =
    marcusParsed.contact.fullName === 'Marcus Thompson' &&
    marcusParsed.contact.phone === '+44 20 7946 0958' &&
    marcusParsed.experience.length === 1 &&
    marcusParsed.experience[0].role === 'General Manager' &&
    marcusParsed.experience[0].company === 'Target' &&
    marcusParsed.experience[0].isCurrent === true &&
    marcusParsed.experience[0].facts.some((f) => /\$42M/.test(f.text)) &&
    !marcusParsed.technicalProficiencies.includes('Project Management') &&
    marcusStrengths.domain?.primary === 'retail';

  // 7e. Compound verb tense alignment & anti-AI scrubber (synergies + a testament to)
  const pastCompound = editorialMod.normalizeBulletEditorial('Managed quarterly operations and run daily standups for 4 teams.', '2020 - 2023', false);
  const currCompound = editorialMod.normalizeBulletEditorial('Led quarterly operations and drove vendor SLAs.', '2023 - Present', true);
  const scrubbedAi = jobEngine.scrubAiGiveaways('Cross-functional synergies were a testament to our unwavering leverage.');
  const editorialScrubOk =
    /\band ran\b/.test(pastCompound?.text || '') &&
    /\band drive\b/.test(currCompound?.text || '') &&
    !/\bsynergies\b|\btestament\b|\bunwavering\b|\bleverage\b/i.test(scrubbedAi) &&
    !/\ba proof of\b/i.test(scrubbedAi);

  // 7f. Leverage Audit never claims "Strong Quantified Proof" when 0 bullets have metrics
  const zeroMetricAudit = labor.buildResumeLeverageAudit({
    ...sample.SAMPLE_RESUME,
    experience: [{ id: 'r1', role: 'Analyst', company: 'Co', dates: '2022 - 2024', facts: [{ id: 'F1', text: 'Prepared weekly stakeholder briefs.' }] }],
  });
  const leverageMathOk = !zeroMetricAudit.some((x) => /Strong Quantified Proof/i.test(x.title));

  // 7g. Zero modal-card CSS drift, standalone package.json name, and zero orphan supabase folder
  const modalFiles = fs.readdirSync(path.resolve('src/components')).filter((f) => f.endsWith('.jsx'));
  const zeroModalCardDrift = modalFiles.every((f) => !fs.readFileSync(path.resolve('src/components', f), 'utf8').includes('modal-card'));
  const pkgJson = JSON.parse(fs.readFileSync(path.resolve('package.json'), 'utf8'));
  const repoCleanOk = zeroModalCardDrift && pkgJson.name === 'strategia' && !fs.existsSync(path.resolve('supabase'));

  // 7h. Step 1 Gia Auto-Updater: natural phrasing + "reduced ... down" fix + Official Job Posting Bullet Puller + Zero-Cloud guard
  const naturalJobCmd = await giaEditor.processGiaResumeCommand({
    message: 'Job title: Operations Manager, Company: Target, Start date: 03/2024. I reduced store shrinkage down by 31% across 4 departments.',
    resume: sample.SAMPLE_RESUME,
  });
  const naturalJobOk =
    naturalJobCmd?.intent === 'add_role' &&
    naturalJobCmd?.proposedRole?.role === 'Operations Manager' &&
    naturalJobCmd?.proposedRole?.company === 'Target' &&
    /03\/2024/.test(naturalJobCmd?.proposedRole?.dates || '') &&
    (naturalJobCmd?.proposedRole?.facts || []).some((f) => /31%/.test(f.text));

  const sampleOfficialPosting = `
Senior Product Operations Manager — Stripe
What You'll Do
- You will lead quarterly product launch readiness reviews across engineering, sales, and support teams.
- Own executive KPI dashboards and weekly operational health reporting for leadership.
- Build scalable rollout playbooks and gather structured customer feedback to inform roadmap priorities.
- Partner with legal and risk stakeholders to resolve launch blockers before general availability.
- Train cross-functional managers on new operational tooling and documentation standards.
Qualifications
- Bachelor's degree and 7+ years of relevant experience.
- Base salary $180,000 - $210,000. Equal Opportunity Employer without regard to race.
`;
  const pulledRoleRes = await giaEditor.buildRoleWithOfficialPosting({
    role: 'Senior Product Operations Manager',
    company: 'Stripe',
    startDate: 'March 2024',
    isCurrent: true,
    userTasks: 'Ran weekly executive launch syncs for 6 squads.',
    postingText: sampleOfficialPosting,
    resume: sample.SAMPLE_RESUME,
  });
  const pulledFacts = pulledRoleRes?.proposedRole?.facts || [];
  const pulledAllText = pulledFacts.map((f) => f.text).join(' ');
  const officialPostingPullOk =
    pulledRoleRes?.intent === 'add_role' &&
    pulledRoleRes?.postingMeta?.found === true &&
    pulledFacts.length >= 4 &&
    pulledFacts[0]?.source === 'user' &&
    pulledFacts.some((f) => f.source === 'official_posting') &&
    !/Equal Opportunity|Bachelor's degree|\$180,000/i.test(pulledAllText) &&
    !/^You will /i.test(pulledAllText) &&
    (pulledRoleRes?.extraPostingBullets || []).length >= 1;

  privacyMod.setZeroCloudModeActive(true);
  let zeroCloudPostingLookupBlocked = false;
  try {
    const zLookup = await giaEditor.buildRoleWithOfficialPosting({
      role: 'Operations Manager',
      company: 'Stripe',
      startDate: 'March 2024',
      isCurrent: true,
      userTasks: 'Managed weekly team metrics.',
      resume: sample.SAMPLE_RESUME,
    });
    zeroCloudPostingLookupBlocked = zLookup?.postingMeta?.zeroCloudSkipped === true && zLookup?.postingMeta?.found === false;
  } finally {
    privacyMod.setZeroCloudModeActive(false);
  }

  const giaUpdaterOk = naturalJobOk && officialPostingPullOk && zeroCloudPostingLookupBlocked;

  // 7i. Export Quality & PDF/DOCX Round-Trip Extraction Audit (0 mojibake, 0 spaced headings, 0 duplicate bullets, valid OOXML, real craft grader)
  const exportersMod = await server.ssrLoadModule('/src/exporters.js');
  const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const { default: JSZip } = await import('jszip');

  const messyUnicodeResume = {
    ...sample.SAMPLE_RESUME,
    contact: {
      ...sample.SAMPLE_RESUME.contact,
      headline: 'Senior Enterprise Program & Transformation Operations Manager | Cross-Functional Launch Readiness, Governance & Analytics',
    },
    experience: [
      {
        id: 'r1',
        company: 'Global Infrastructure & Enterprise Cloud Transformation Holdings LLC (North America Division)',
        location: 'San Francisco, CA / Hybrid',
        role: 'Principal Technical Program & Operations Lead — Enterprise Readiness',
        dates: 'Jan 2022 – Present',
        isCurrent: true,
        facts: [
          { id: 'F1', text: 'Deﬁned ﬂexible cross-functional workﬂows\u200B for 14 teams — cutting release delays by 35% ✓' },
          { id: 'F2', text: 'Built executive KPI dashboards (SQL, Tableau) → reduced manual status prep by 6 hrs/week.' },
        ],
      },
    ],
  };
  const messyPkt = jobEngine.buildTailoredPacket(sampleJob, messyUnicodeResume);
  const { doc: messyPdf } = exportersMod.buildResumePdfDoc(messyUnicodeResume, messyPkt, 'github-minimal');
  const messyPdfDoc = await pdfjsLib.getDocument({ data: new Uint8Array(messyPdf.output('arraybuffer')), useSystemFonts: true }).promise;
  let messyExtracted = '';
  let messyOverflowCount = 0;
  for (let p = 1; p <= messyPdfDoc.numPages; p++) {
    const pg = await messyPdfDoc.getPage(p);
    const tc = await pg.getTextContent();
    messyExtracted += tc.items.map((it) => it.str).join('') + '\n';
    messyOverflowCount += tc.items.filter((it) => it.str.trim() && it.transform[4] + it.width > 590).length;
  }
  const pdfCleanUnicodeOk =
    /Define flexible cross-functional workflows for 14 teams, cutting release delays by 35%\./.test(messyExtracted) &&
    /Build executive KPI dashboards \(SQL, Tableau\), reducing manual status prep by 6 hrs\/week\./.test(messyExtracted) &&
    !/to reduced|D eû|across organizations including|Credentials include/.test(messyExtracted) &&
    !/(?:[A-Z] ){4,}/.test(messyExtracted) &&
    messyOverflowCount === 0;

  // Verify zero duplicate bullets across all 40 templates & valid DOCX ZIP/XML
  let dupBulletTemplates = 0;
  for (const l of exportersMod.RESUME_LAYOUTS) {
    const plain = exportersMod.buildPlainAtsText(sample.SAMPLE_RESUME, samplePacket, l.id);
    const bullets = plain.split('\n').filter((line) => line.startsWith('- '));
    if (new Set(bullets).size < bullets.length) dupBulletTemplates += 1;
  }
  const docxPkg = exportersMod.buildResumeDocxPackage(messyUnicodeResume, messyPkt, 'impact');
  const unzippedDocx = await JSZip.loadAsync(docxPkg.bytes);
  const docxDocXml = await unzippedDocx.file('word/document.xml')?.async('string');
  const docxValidOk =
    Boolean(docxDocXml) &&
    docxDocXml.includes('Define flexible cross-functional workflows') &&
    !/[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(docxDocXml) &&
    Boolean(unzippedDocx.file('[Content_Types].xml')) &&
    Boolean(unzippedDocx.file('word/styles.xml'));

  // Verify auditFinalResumeCraft reflects real tense & AI-buzzword deductions (p.label fix)
  const flawedPacket = {
    ...samplePacket,
    tailoredSummary: 'Results-driven leader who spearheaded synergistic dynamic initiatives.',
    tailoredRoles: samplePacket.tailoredRoles.map((r) => ({
      ...r,
      dates: '2019 - 2021',
      isCurrent: false,
      bullets: r.bullets.map((b) => ({
        ...b,
        tailored: 'Lead weekly syncs and spearhead dynamic synergy across teams.',
        useTailored: true,
      })),
    })),
  };
  const flawedCraft = editorialMod.auditFinalResumeCraft(flawedPacket, sample.SAMPLE_RESUME);
  const craftGraderRealOk = flawedCraft.score < 75 && flawedCraft.tenseErrors > 0 && flawedCraft.readyToExport === false;

  const exportQualityOk = pdfCleanUnicodeOk && dupBulletTemplates === 0 && docxValidOk && craftGraderRealOk;

  // 7j. Compliance Sub-Domain Disambiguation (AML/KYC vs HIPAA/FDA vs SOC 2 vs EHS/Trade vs RFP/Proposal Compliance)
  const proposalCandidate = {
    contact: { fullName: 'Jordan Vance', headline: 'Proposal Specialist & RFP Compliance Coordinator', location: 'Arlington, VA' },
    summary: 'Proposal Coordinator specializing in RFP compliance matrices, FAR/DFARS solicitation analysis, SharePoint libraries, and APMP color reviews.',
    certifications: ['APMP Foundation'],
    coreCompetencies: ['Proposal Coordination', 'Compliance Matrices', 'RFP Analysis', 'Federal Procurement', 'Document Control'],
    technicalProficiencies: ['SharePoint', 'Microsoft Word', 'Adobe Acrobat', 'Excel'],
    experience: [
      {
        id: 'r1',
        company: 'Meridian Federal Solutions',
        location: 'Reston, VA',
        role: 'Proposal Specialist',
        dates: '2021 - Present',
        isCurrent: true,
        facts: [
          { id: 'P1', text: 'Built RFP compliance matrices and tracked FAR/DFARS solicitation requirements across 24 federal bids.' },
          { id: 'P2', text: 'Coordinated Pink, Red, and Gold Team color reviews and managed SharePoint proposal workspaces.' },
        ],
      },
    ],
  };
  const amlJob = jobEngine.scoreJobAgainstResume(
    {
      id: 'c-aml',
      title: 'Compliance Specialist, Financial Crimes (AML/BSA/KYC)',
      company: 'Stripe',
      location: 'Remote (US)',
      description: 'Monitor suspicious activity reports (SAR), BSA/AML compliance, KYC/KYB verification, OFAC sanctions screening, and FinCEN regulatory compliance.',
    },
    proposalCandidate
  );
  const hipaaJob = jobEngine.scoreJobAgainstResume(
    {
      id: 'c-hipaa',
      title: 'Healthcare & HIPAA Compliance Specialist',
      company: 'Oscar Health',
      location: 'Remote (US)',
      description: 'Oversee HIPAA privacy audits, CMS Medicare/Medicaid regulatory compliance, and clinical patient data safeguards.',
    },
    proposalCandidate
  );
  const ehsJob = jobEngine.scoreJobAgainstResume(
    {
      id: 'c-ehs',
      title: 'EHS & Trade Compliance Specialist',
      company: 'Bosch',
      location: 'Remote (US)',
      description: 'Manage OSHA workplace safety, EPA environmental compliance, hazardous materials, and ITAR/EAR export control compliance.',
    },
    proposalCandidate
  );
  const soc2Job = jobEngine.scoreJobAgainstResume(
    {
      id: 'c-soc2',
      title: 'Security Compliance Manager (SOC 2 / FedRAMP)',
      company: 'Cloudflare',
      location: 'Remote (US)',
      description: 'Lead SOC 2 Type II, ISO 27001, NIST 800-53, and FedRAMP cloud security GRC compliance audits.',
    },
    proposalCandidate
  );
  const realProposalCompJob = jobEngine.scoreJobAgainstResume(
    {
      id: 'c-rfp',
      title: 'Federal Proposal & RFP Compliance Specialist',
      company: 'Appian',
      location: 'McLean, VA',
      description: 'Analyze federal RFP solicitations, build FAR/DFARS compliance matrices, coordinate APMP color reviews, and manage SharePoint proposal libraries.',
    },
    proposalCandidate
  );
  const complianceDisambigOk =
    amlJob.isSpecializedMismatch === true &&
    amlJob.score <= 36 &&
    !amlJob.matchedSkills.some((s) => /^compliance$/i.test(s)) &&
    hipaaJob.isSpecializedMismatch === true &&
    hipaaJob.score <= 36 &&
    ehsJob.isSpecializedMismatch === true &&
    ehsJob.score <= 36 &&
    soc2Job.isSpecializedMismatch === true &&
    soc2Job.score <= 36 &&
    realProposalCompJob.isSpecializedMismatch === false &&
    realProposalCompJob.score >= 78;

  // Test the remaining 8 umbrella role families (QA, Contracts, Risk/Audit, Research, Writing, Production, Operations, Security)
  const sdetQaJob = jobEngine.scoreJobAgainstResume(
    { id: 'u-qa', title: 'Quality Assurance Engineer (QA Automation)', company: 'Datadog', description: 'Build Selenium, Cypress, Playwright automated test suites in CI/CD pipelines and API testing with Postman.' },
    proposalCandidate
  );
  const payerContractsJob = jobEngine.scoreJobAgainstResume(
    { id: 'u-con', title: 'Contracts Manager, Managed Care & Payer Contracting', company: 'Oscar Health', description: 'Negotiate hospital reimbursement rates, Medicare Advantage payer contracting, and value-based care fee schedules.' },
    proposalCandidate
  );
  const soxAuditJob = jobEngine.scoreJobAgainstResume(
    { id: 'u-aud', title: 'Internal Audit & Risk Manager (SOX / CPA)', company: 'Block', description: 'Lead SOX 404 financial audits, GAAP general ledger testing, and credit/fraud risk assessments. CPA required.' },
    proposalCandidate
  );
  const wetLabResearchJob = jobEngine.scoreJobAgainstResume(
    { id: 'u-res', title: 'Research Associate, Molecular Biology', company: 'AbbVie', description: 'Execute wet lab PCR, ELISA assays, cell culture, and oncology laboratory experiments.' },
    sample.SAMPLE_RESUME
  );
  const apiWriterJob = jobEngine.scoreJobAgainstResume(
    { id: 'u-wri', title: 'Technical Writer, Developer API Documentation', company: 'Stripe', description: 'Author OpenAPI, Swagger, GraphQL SDK docs, Python/JavaScript code samples, and docs-as-code GitHub pull requests.' },
    proposalCandidate
  );
  const factoryProdJob = jobEngine.scoreJobAgainstResume(
    { id: 'u-prd', title: 'Production Supervisor, Manufacturing Plant', company: 'Bosch', description: 'Supervise assembly line shifts, CNC machining, OSHA safety, and lean manufacturing plant floor OEE.' },
    proposalCandidate
  );
  const warehouseOpsJob = jobEngine.scoreJobAgainstResume(
    { id: 'u-ops', title: 'Warehouse Operations Manager', company: 'Colliers', description: 'Direct fulfillment center dock scheduling, forklift crews, freight shipping and receiving, and WMS inventory.' },
    sample.SAMPLE_RESUME
  );
  const physSecJob = jobEngine.scoreJobAgainstResume(
    { id: 'u-sec', title: 'Physical Security Officer', company: 'Target', description: 'Conduct campus patrol, CCTV surveillance monitoring, badge access control, and guard card compliance.' },
    sample.SAMPLE_RESUME
  );
  const trueBizOpsJob = jobEngine.scoreJobAgainstResume(
    { id: 'u-bizops', title: 'Business Operations Manager', company: 'Stripe', description: 'Partner on Product Operations, quarterly planning, launch readiness, Jira workflows, SQL and Tableau KPI dashboards.' },
    sample.SAMPLE_RESUME
  );
  const trueProposalWriterJob = jobEngine.scoreJobAgainstResume(
    { id: 'u-propwri', title: 'Federal Proposal Writer & Editor', company: 'Appian', description: 'Write federal RFP responses, build compliance matrices, lead APMP/Shipley color reviews, and manage SharePoint content.' },
    proposalCandidate
  );

  const umbrellaDisambigOk =
    complianceDisambigOk &&
    sdetQaJob.isSpecializedMismatch === true && sdetQaJob.score <= 36 &&
    payerContractsJob.isSpecializedMismatch === true && payerContractsJob.score <= 36 &&
    soxAuditJob.isSpecializedMismatch === true && soxAuditJob.score <= 36 &&
    wetLabResearchJob.isSpecializedMismatch === true && wetLabResearchJob.score <= 36 &&
    apiWriterJob.isSpecializedMismatch === true && apiWriterJob.score <= 36 &&
    factoryProdJob.isSpecializedMismatch === true && factoryProdJob.score <= 36 &&
    warehouseOpsJob.isSpecializedMismatch === true && warehouseOpsJob.score <= 36 &&
    physSecJob.isSpecializedMismatch === true && physSecJob.score <= 36 &&
    trueBizOpsJob.isSpecializedMismatch === false && trueBizOpsJob.score >= 78 &&
    trueProposalWriterJob.isSpecializedMismatch === false && trueProposalWriterJob.score >= 78;

  const stressRegressionsOk =
    vercelWildcardBlocked &&
    trailingDotBlocked &&
    clientLoopbackBlocked &&
    zeroCloudUrlBlocked &&
    relOpsecOk &&
    giaEdOpsecOk &&
    conciseParserOk &&
    editorialScrubOk &&
    leverageMathOk &&
    repoCleanOk &&
    giaUpdaterOk &&
    exportQualityOk &&
    umbrellaDisambigOk;

  console.log(`Origin Lock (*.vercel.app blocked) & Trailing-Dot SSRF: ${vercelWildcardBlocked && trailingDotBlocked ? 'PASS' : 'FAIL'}`);
  console.log(`Client Job-URL Loopback & Zero-Cloud Guard: ${clientLoopbackBlocked && zeroCloudUrlBlocked ? 'PASS' : 'FAIL'}`);
  console.log(`Step 4 Relevant Experience & Step 1 Gia Editor OPSEC Scrub: ${relOpsecOk && giaEdOpsecOk ? 'PASS' : 'FAIL'}`);
  console.log(`Concise 4-Line Retail Resume Parser & Zero Fabrication: ${conciseParserOk ? 'PASS' : 'FAIL'}`);
  console.log(`Compound-Verb Tense & Anti-AI Scrubber (synergies/testament): ${editorialScrubOk ? 'PASS' : 'FAIL'}`);
  console.log(`Leverage Audit Zero-Metric Threshold: ${leverageMathOk ? 'PASS' : 'FAIL'}`);
  console.log(`Zero modal-card Drift, package.json Brand & Orphan Cleanup: ${repoCleanOk ? 'PASS' : 'FAIL'}`);
  console.log(`Step 1 Gia Updater & Official Job Posting Bullet Puller: ${giaUpdaterOk ? 'PASS' : 'FAIL'} (natural=${naturalJobOk}, officialPull=${officialPostingPullOk}, zeroCloud=${zeroCloudPostingLookupBlocked})`);
  console.log(`PDF/DOCX Export Round-Trip Audit & Real Executive Grader: ${exportQualityOk ? 'PASS' : 'FAIL'} (pdfClean=${pdfCleanUnicodeOk}, dupTemplates=${dupBulletTemplates}, docxValid=${docxValidOk}, realGrader=${craftGraderRealOk} [flawedScore=${flawedCraft.score}])`);
  console.log(`9-Family Umbrella-Role Disambiguation: ${umbrellaDisambigOk ? 'PASS' : 'FAIL'} (AML=${amlJob.score}%, SDET=${sdetQaJob.score}%, PayerCon=${payerContractsJob.score}%, SOX=${soxAuditJob.score}%, WetLab=${wetLabResearchJob.score}%, ApiDoc=${apiWriterJob.score}%, Plant=${factoryProdJob.score}%, WhseOps=${warehouseOpsJob.score}%, Guard=${physSecJob.score}% | TrueRFP=${realProposalCompJob.score}%, TrueBizOps=${trueBizOpsJob.score}%, TruePropWri=${trueProposalWriterJob.score}%)`);

  const activeAvatarsOk =
    avatarFiles.length === 2 &&
    avatarFiles.includes('gia-idle.png') &&
    avatarFiles.includes('gia-fullbody-idle.png');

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
    hardeningOk &&
    stressRegressionsOk &&
    activeAvatarsOk &&
    uniqueTop10Count === top10.length &&
    allHaveCompanyIntel &&
    !hasByGia &&
    !privateRefLeaked &&
    live.jobs.length >= 20;

  if (!ok) {
    console.error('DAILY QA ASSERTION FAILED');
    process.exitCode = 1;
  } else {
    console.log('\nALL AUTOMATED QA, COMPLIANCE, SECURITY HARDENING & STRESS-TEST REGRESSION CHECKS PASSED!');
  }
} finally {
  await server.close();
}
