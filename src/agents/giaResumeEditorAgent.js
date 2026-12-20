// Conversational Gia Resume Editor & Executive Resume-Writer Strategist Engine
// Allows users to simply TELL Gia in plain English:
// 1. Add a new job (role, company, location, start date, what they do) -> Gia crafts tense-verified,
//    zero-AI-trace executive bullets and adds it straight into their Master Profile!
// 2. Remove a section or role -> Gia FIRST analyzes the resume like a senior resume writer and gives
//    a warm, honest recommendation on whether to keep or delete it; if the user still chooses to
//    delete, Gia warmly agrees and removes it cleanly!
// 3. Cut resume down to 1 page or 2 pages -> Gia calculates live page count, recommends specific
//    smart cuts (and how to trim without losing core wins), and offers a 1-click Apply Trim Plan!
// 4. Add skills, certifications, or update headline/summary conversationally.

import { scrubAiGiveaways, callGeminiWithGrounding } from '../jobEngine.js';
import { isCurrentRole, normalizeBulletEditorial } from '../editorialEngine.js';
import { sanitizePromptInput } from './securityPrivacyAgent.js';

export function estimateResumePageCount(resume, packet = null) {
  const hidden = packet?.hiddenSections || {};
  const roles = (packet?.tailoredRoles || []).length
    ? packet.tailoredRoles.map((r) => ({
        role: r.role,
        company: r.company,
        bullets: (r.bullets || []).map((b) => (b.useTailored ? b.tailored : b.original)),
      }))
    : (resume?.experience || []).map((r) => ({
        role: r.role,
        company: r.company,
        bullets: (r.facts || []).map((f) => f.text),
      }));

  const ov = packet?.textOverrides || {};
  const summary = hidden.summary ? '' : (packet?.tailoredSummary ?? resume?.summary ?? '');
  const certs = hidden.certifications ? [] : (ov.certifications ?? resume?.certifications ?? []);
  const coreComp = hidden.coreCompetencies ? [] : (ov.coreCompetencies ?? packet?.trimmedCoreCompetencies ?? resume?.coreCompetencies ?? []);
  const techProf = hidden.technicalProficiencies ? [] : (ov.technicalProficiencies ?? [...(packet?.addedSkills || []), ...(resume?.technicalProficiencies || [])]);
  const education = hidden.education ? '' : String(ov.education !== undefined ? ov.education : (resume?.education || ''));

  const allBullets = roles.flatMap((r) => r.bullets || []);
  const totalWords =
    summary.split(/\s+/).filter(Boolean).length +
    allBullets.join(' ').split(/\s+/).filter(Boolean).length +
    coreComp.join(' ').split(/\s+/).filter(Boolean).length +
    techProf.join(' ').split(/\s+/).filter(Boolean).length +
    certs.join(' ').split(/\s+/).filter(Boolean).length +
    education.split(/\s+/).filter(Boolean).length;

  // Estimate visual lines on US Letter (approx 46–48 body lines per standard page)
  let lines = 6; // Header + rule
  if (summary.trim()) lines += 2 + Math.ceil(summary.length / 94);
  if (certs.length) lines += 3;
  if (coreComp.length) lines += 2 + Math.ceil((coreComp.join(' | ').length || 1) / 92);
  if (techProf.length) lines += 2 + Math.ceil((techProf.join(' | ').length || 1) / 92);
  if (education.trim()) lines += 3;
  lines += 2; // Work experience heading
  for (const r of roles) {
    lines += 3; // Role + Company + gap
    for (const b of r.bullets || []) {
      lines += Math.max(1, Math.ceil(String(b || '').length / 90));
    }
  }

  const estimatedPages = Math.max(0.4, Math.round((lines / 47) * 100) / 100);
  return {
    estimatedPages,
    displayPages: estimatedPages <= 1.05 ? '1 page' : `${estimatedPages.toFixed(1)} pages`,
    totalWords,
    totalBullets: allBullets.length,
    totalRoles: roles.length,
    estimatedLines: lines,
  };
}

function getNextFactIndex(resume) {
  let maxN = 0;
  for (const r of resume?.experience || []) {
    for (const f of r.facts || []) {
      const m = String(f.id || '').match(/(\d+)/);
      if (m) maxN = Math.max(maxN, Number(m[1]));
    }
  }
  return maxN + 1;
}

function formatFactId(num) {
  return `FACT-${String(num).padStart(2, '0')}`;
}

function splitDescriptionIntoBullets(rawDesc, isCurr) {
  const clean = String(rawDesc || '')
    .replace(/\b(?:i also|i mainly|my duties include|my job is to|i am responsible for|i was responsible for|what i do is|i currently)\b\s*/gi, '')
    .replace(/(?:^|[.;\n]\s*)i\s+/gi, (m) => m.replace(/i\s+$/i, ''))
    .trim();

  // Split by newlines, semicolons, periods, or ", and " when long
  let chunks = clean
    .split(/(?:\n+|;\s*|\.\s+|\s+-\s+|\s*•\s*)/)
    .map((s) => s.trim().replace(/^[,.\-•\s]+|[,.\s]+$/g, '').replace(/^i\s+/i, ''))
    .filter((s) => s.length >= 12);

  if (chunks.length === 1 && chunks[0].length > 95) {
    chunks = chunks[0]
      .split(/,\s*(?:and\s+)?/i)
      .map((s) => s.trim().replace(/^i\s+/i, ''))
      .filter((s) => s.length >= 12);
  }

  if (!chunks.length && rawDesc.trim().length >= 8) {
    chunks = [rawDesc.trim().replace(/^i\s+/i, '')];
  }

  return chunks.slice(0, 5).map((ch) => {
    const scrubbed = scrubAiGiveaways(ch, true);
    const fixedObj = normalizeBulletEditorial(scrubbed, isCurr ? 'Present' : '2024', isCurr);
    const fixed = typeof fixedObj === 'string' ? fixedObj : fixedObj?.text || scrubbed;
    return fixed.replace(/^[a-z]/, (c) => c.toUpperCase());
  });
}

function parseAddRoleDeterministically(message, resume) {
  const text = String(message || '').trim();

  // Extract company ("at Acme Corp", "for Stripe", "with Google")
  const compMatch = text.match(/\b(?:at|for|with|company(?:\s+is|\s*:)?)\s+([A-Z][A-Za-z0-9&.'-]*(?:\s+[A-Z][A-Za-z0-9&.'-]*){0,3})/);
  const company = compMatch ? compMatch[1].replace(/\b(in|from|since|starting|where|doing|as)\b.*$/i, '').trim() : 'New Employer';

  // Extract role title ("as a Senior Product Manager", "job as Operations Lead", "role: Data Analyst")
  const roleMatch =
    text.match(/\b(?:as\s+(?:a|an)\s+|as\s+|role(?:\s+is|\s*:)?\s+|position(?:\s+is|\s*:)?\s+|title(?:\s+is|\s*:)?\s+)([A-Za-z][A-Za-z0-9/& -]{2,48}?)(?=\s+(?:at|for|with|in|from|since|starting|where|,|\.|$))/i) ||
    text.match(/\badd\s+(?:my\s+)?(?:new\s+)?(?:job|role|position)\s+([A-Za-z][A-Za-z0-9/& -]{2,45}?)(?=\s+(?:at|for|in|from|since|starting|,|\.|$))/i);
  const role = roleMatch
    ? roleMatch[1]
        .trim()
        .replace(/^(?:as\s+(?:a|an)\s+|as\s+|a\s+|an\s+)/i, '')
        .trim()
        .replace(/\b\w/g, (c) => c.toUpperCase())
    : 'Specialist / Manager';

  // Extract location ("in Austin, TX", "in Remote", "based in Seattle, WA")
  const locMatch = text.match(/\b(?:in|based in|located in)\s+(Remote|Hybrid|[A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?(?:,\s*[A-Z]{2})?)/);
  const location = locMatch ? locMatch[1].trim() : 'Remote / United States';

  // Extract dates ("starting March 2025", "from Jan 2023 to Feb 2025", "since 2024", "2022 - 2024")
  const dateRangeMatch =
    text.match(/\b(?:from|between)\s+([A-Z][a-z]{2,8}\s+\d{4}|\d{4})\s*(?:to|-|–|through|until)\s*(Present|Current|[A-Z][a-z]{2,8}\s+\d{4}|\d{4})/i) ||
    text.match(/\b([A-Z][a-z]{2,8}\s+\d{4}|\d{4})\s*(?:-|–|to)\s*(Present|Current|[A-Z][a-z]{2,8}\s+\d{4}|\d{4})\b/i);
  const startOnlyMatch = text.match(/\b(?:started|starting|since|began|joined(?:\s+in)?)\s+([A-Z][a-z]{2,8}\s+\d{4}|\d{4})/i);

  let dates = '2025 – Present';
  if (dateRangeMatch) {
    dates = `${dateRangeMatch[1]} – ${/current|present/i.test(dateRangeMatch[2]) ? 'Present' : dateRangeMatch[2]}`;
  } else if (startOnlyMatch) {
    dates = `${startOnlyMatch[1]} – Present`;
  }
  const isCurrent = isCurrentRole(dates);

  // Preserve leading action verb! Only strip introductory phrases like "where I", "what I do", "responsibilities include"
  const introSplit =
    text.match(/(?:where i|what i do is|responsibilities include|duties include|doing)\s+(.+)$/i) ||
    text.match(/\.\s+(.+)$/);
  const verbSplit = text.match(/\bi\s+((?:led|lead|manage|managed|built|build|handle|handled|run|ran|coordinate|coordinated|work|worked|oversee|oversaw|own|owned|launched|launch|reduced|reduce|cut|grew|grow|drove|drive)\s+.+)$/i);
  const rawDesc = introSplit ? introSplit[1] : verbSplit ? verbSplit[1] : text;
  const bullets = splitDescriptionIntoBullets(rawDesc, isCurrent);

  const nextIdx = getNextFactIndex(resume);
  const facts = bullets.map((b, i) => ({
    id: formatFactId(nextIdx + i),
    text: b,
  }));

  const hasMetrics = facts.some((f) => /\d+%|\$\d|\b\d+\s*(?:hours?|hrs?|days?|weeks?|months?|years?|teams?|people|clients?)\b|\b\d{2,}\b|\b\d+\+/i.test(f.text));

  return {
    roleId: `role-${Date.now()}`,
    role,
    company,
    location,
    dates,
    isCurrent,
    facts,
    hasMetrics,
  };
}

function buildSmartRemovalAdvice(message, resume) {
  const low = String(message || '').toLowerCase();
  const roles = resume?.experience || [];
  const est = estimateResumePageCount(resume);

  // Detect which section or specific role they asked to delete
  let target = null;
  if (/\b(summary|profile|about me|bio|objective)\b/.test(low)) {
    target = { type: 'summary', label: 'Professional Summary' };
  } else if (/\b(education|degree|university|college|school)\b/.test(low)) {
    target = { type: 'education', label: 'Education Section' };
  } else if (/\b(certifications?|certs?|licenses?|credentials?)\b/.test(low)) {
    target = { type: 'certifications', label: `Certifications (${(resume?.certifications || []).length} items)` };
  } else if (/\b(technical|tech skills|tools|software|proficiencies)\b/.test(low)) {
    target = { type: 'technicalProficiencies', label: `Technical Proficiencies (${(resume?.technicalProficiencies || []).length} tools)` };
  } else if (/\b(competencies|core skills|skills)\b/.test(low)) {
    target = { type: 'coreCompetencies', label: `Core Competencies (${(resume?.coreCompetencies || []).length} skills)` };
  } else {
    // Check if they named a specific company/role OR said "oldest job" / "first job" / "last job"
    const matchedRoleIdx = roles.findIndex(
      (r) =>
        (r.company && low.includes(r.company.toLowerCase())) ||
        (r.role && low.includes(r.role.toLowerCase()))
    );
    if (matchedRoleIdx >= 0) {
      const r = roles[matchedRoleIdx];
      target = { type: 'role', roleIdx: matchedRoleIdx, roleId: r.id, label: `${r.role} at ${r.company} (${r.dates})` };
    } else if (/\b(oldest|earliest|first|last|bottom)\b.*\b(job|role|position|experience)\b|\b(job|role|position)\b/.test(low) && roles.length > 0) {
      const lastIdx = roles.length - 1;
      const r = roles[lastIdx];
      target = { type: 'role', roleIdx: lastIdx, roleId: r.id, label: `${r.role} at ${r.company} (${r.dates})` };
    }
  }

  if (!target) {
    return {
      intent: 'clarify',
      reply:
        'I am happy to help you clean up your resume! Which exact section or past job are you thinking about removing (for example: your Summary, Education, Certifications, Skills, or a specific company name)? Tell me which one and I will give you my honest resume-writer take before we touch anything.',
    };
  }

  let recommendation = 'keep'; // 'keep' | 'safe_to_delete'
  let rationale = '';

  if (target.type === 'summary') {
    if (roles.length >= 2) {
      recommendation = 'keep';
      rationale =
        `I hear you wanting a cleaner layout, and we can absolutely remove it if you want. Before we do, here is my honest take as a resume writer: because you have ${roles.length} roles, recruiters spend about 6 seconds at the top deciding your level and fit. Keeping a tight 2-sentence summary helps frame your story immediately—especially for career pivots. That said, if you are aiming for an ultra-crisp 1-page look, removing it will save ~4 lines.`;
    } else {
      recommendation = 'safe_to_delete';
      rationale =
        'Honestly, with a concise work history, you can safely remove the Summary section and let your experience bullets speak right away. Just say the word below and I will take it off cleanly!';
    }
  } else if (target.type === 'education') {
    recommendation = 'keep';
    rationale =
      'I want to be candid with you: many corporate ATS filters and HR screens still scan for an Education line (even if you graduated years ago). Unless you have a specific reason to leave it off, I recommend keeping it as a clean 1-line entry at the very bottom so you never get auto-filtered out. Still want me to remove it? Totally your call—just confirm below.';
  } else if (target.type === 'certifications') {
    const count = (resume?.certifications || []).length;
    if (count > 0) {
      recommendation = 'keep';
      rationale =
        `Hold on—before we delete Certifications, you currently have ${count} credential(s) (${resume.certifications.slice(0, 3).join(', ')}). Recruiters actively search ATS databases for those exact keywords, and removing them only saves 2 lines. I strongly recommend keeping them unless a certification is completely unrelated to the roles you want next.`;
    } else {
      recommendation = 'safe_to_delete';
      rationale = 'Your Certifications section is already empty, so nothing extra is taking up space.';
    }
  } else if (target.type === 'technicalProficiencies' || target.type === 'coreCompetencies') {
    const list = resume?.[target.type] || [];
    recommendation = 'keep';
    rationale =
      `I am going to be gently direct here because I want you getting interviews: your ${target.label} holds ${list.length} searchable ATS keywords (${list.slice(0, 5).join(', ')}). Deleting this section can drop your ATS match score by 15–25%. Instead of deleting it, I recommend trimming weak or outdated tools—but if you still want the whole section gone, I will back your decision 100%.`;
  } else if (target.type === 'role') {
    const r = roles[target.roleIdx];
    const isMiddle = target.roleIdx > 0 && target.roleIdx < roles.length - 1;
    const isNewest = target.roleIdx === 0;
    const metricCount = (r.facts || []).filter((f) => /\d+%|\$\d|\b\d{2,}\b|\b\d+\+/.test(f.text)).length;

    if (isNewest) {
      recommendation = 'keep';
      rationale =
        `I strongly advise keeping "${target.label}" because it is your most recent role. Removing it would look like a recent employment gap to hiring managers and erase ${r.facts?.length || 0} verified accomplishments. If you disliked that job or want to pivot away from it, we can shorten it to 2 crisp transferable bullets instead—or if you still want it deleted, just click confirm below.`;
    } else if (isMiddle) {
      recommendation = 'keep';
      rationale =
        `Heads up like a friend who edits resumes every day: "${target.label}" sits right in the middle of your timeline. Deleting it will leave a visible date gap between ${roles[target.roleIdx + 1]?.dates || 'your earlier role'} and ${roles[target.roleIdx - 1]?.dates || 'your next role'}. Unless it was a very short stint, I recommend keeping it trimmed to 2 high-impact bullets. Still prefer to delete it? You have final say!`;
    } else if (roles.length >= 3 && est.estimatedPages > 1.08) {
      recommendation = 'safe_to_delete';
      rationale =
        `Honestly? I actually agree with you on this one! "${target.label}" is your earliest role, removing it does NOT create a timeline gap, and it frees up ~${(r.facts?.length || 2) + 3} lines (helping bring your resume from ${est.displayPages} closer to 1 crisp page). ${metricCount > 0 ? `Note: it does carry ${metricCount} quantified win(s), so double-check you don't need those numbers.` : 'Your newer roles already prove your core strengths.'} Click below whenever you want me to delete it!`;
    } else {
      recommendation = 'keep';
      rationale =
        `"${target.label}" adds helpful career depth${metricCount > 0 ? ` and ${metricCount} quantified win(s)` : ''}, and your resume is currently ${est.displayPages}, so you are not forced to drop it for space. I lean toward keeping it (maybe trimmed to 2–3 tight bullets), but if you want a cleaner focus on your recent roles, I am happy to remove it.`;
    }
  }

  return {
    intent: 'remove_section',
    recommendation,
    target,
    reply: rationale,
    pendingDeleteAction: target,
  };
}

export function executeSectionDeletion(resume, target) {
  if (!resume || !target) return resume;
  if (target.type === 'summary') return { ...resume, summary: '' };
  if (target.type === 'education') return { ...resume, education: '' };
  if (target.type === 'certifications') return { ...resume, certifications: [] };
  if (target.type === 'technicalProficiencies') return { ...resume, technicalProficiencies: [] };
  if (target.type === 'coreCompetencies') return { ...resume, coreCompetencies: [] };
  if (target.type === 'role') {
    return {
      ...resume,
      experience: (resume.experience || []).filter((r, idx) =>
        target.roleId ? r.id !== target.roleId : idx !== target.roleIdx
      ),
    };
  }
  return resume;
}

function tightenBulletToOneLine(text) {
  let s = String(text || '').trim();
  // Trim redundant filler clauses while preserving every single real number/metric!
  s = s
    .replace(/\bin order to\b/gi, 'to')
    .replace(/\bfor the purpose of\b/gi, 'to')
    .replace(/\bon a (?:daily|weekly|monthly|regular) basis\b/gi, (m) =>
      m.includes('daily') ? 'daily' : m.includes('weekly') ? 'weekly' : m.includes('monthly') ? 'monthly' : 'regularly'
    )
    .replace(/\bwith a focus on\b/gi, 'focusing on')
    .replace(/\bacross a variety of\b/gi, 'across')
    .replace(/\ba wide range of\b/gi, 'diverse')
    .replace(/\bsuccessfully\s+/gi, '')
    .replace(/\beffectively\s+/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  // If still > 135 chars and has a trailing non-metric clause after a comma, trim cleanly
  if (s.length > 135) {
    const parts = s.split(/,\s+/);
    if (parts.length >= 3) {
      const last = parts[parts.length - 1];
      if (!/\d+%|\$\d|\b\d{2,}\b/.test(last)) {
        s = parts.slice(0, -1).join(', ').replace(/[,;:\s]+$/, '') + '.';
      }
    }
  }
  return s;
}

function buildSmartPageTrimPlan(targetPages, resume) {
  const est = estimateResumePageCount(resume);
  const roles = resume?.experience || [];
  const cutSuggestions = [];

  // Deep clone candidate trimmed resume
  const nextResume = {
    ...resume,
    experience: roles.map((r) => ({ ...r, facts: (r.facts || []).map((f) => ({ ...f })) })),
    coreCompetencies: [...(resume.coreCompetencies || [])],
    technicalProficiencies: [...(resume.technicalProficiencies || [])],
  };

  // 1. Check summary length
  const sumWords = String(nextResume.summary || '').split(/\s+/).filter(Boolean).length;
  if (sumWords > 42) {
    const sentences = String(nextResume.summary).split(/(?<=[.!?])\s+/).filter(Boolean);
    const trimmedSum = sentences.slice(0, 2).join(' ');
    if (trimmedSum.length < nextResume.summary.length - 25) {
      nextResume.summary = trimmedSum;
      cutSuggestions.push({
        id: 'trim-summary',
        area: 'Professional Summary',
        action: `Tighten summary from ${sumWords} words to ${trimmedSum.split(/\s+/).length} crisp words (2 punchy lines).`,
        saves: '~2–3 lines',
      });
    }
  }

  // 2. Cap bullets on older roles (prioritizing keeping ALL metric-rich bullets!)
  const maxBulletsRecent = targetPages === 1 ? 4 : 6;
  const maxBulletsOlder = targetPages === 1 ? 2 : 4;
  nextResume.experience = nextResume.experience.map((r, idx) => {
    const cap = idx === 0 ? maxBulletsRecent : idx === 1 ? Math.max(3, maxBulletsOlder) : maxBulletsOlder;
    if ((r.facts || []).length > cap) {
      const scored = r.facts.map((f, fi) => ({
        f,
        fi,
        weight: (/\d+%|\$\d|\b\d{2,}\b|\b\d+\+/.test(f.text) ? 10 : 0) + (f.text.length >= 50 && f.text.length <= 135 ? 3 : 0),
      }));
      scored.sort((a, b) => b.weight - a.weight || a.fi - b.fi);
      const keptIds = new Set(scored.slice(0, cap).map((x) => x.f.id));
      const droppedCount = r.facts.length - cap;
      cutSuggestions.push({
        id: `trim-role-${idx}`,
        area: `${r.role} at ${r.company}`,
        action: `Keep your ${cap} highest-impact (metric-rich) bullets and trim ${droppedCount} lower-impact routine bullet${droppedCount > 1 ? 's' : ''}.`,
        saves: `~${droppedCount * 2} lines`,
      });
      return { ...r, facts: r.facts.filter((f) => keptIds.has(f.id)) };
    }
    return r;
  });

  // 3. Tighten wordy bullets (> 130 chars) into crisp 1-line executive statements
  let tightenedCount = 0;
  nextResume.experience = nextResume.experience.map((r) => ({
    ...r,
    facts: r.facts.map((f) => {
      if (f.text.length > 130) {
        const shorter = tightenBulletToOneLine(f.text);
        if (shorter.length < f.text.length - 8) {
          tightenedCount += 1;
          return { ...f, text: shorter };
        }
      }
      return f;
    }),
  }));
  if (tightenedCount > 0) {
    cutSuggestions.push({
      id: 'trim-wordy-bullets',
      area: 'Multi-Line Bullets',
      action: `Condense ${tightenedCount} wordy bullet${tightenedCount > 1 ? 's' : ''} by stripping filler phrases while keeping 100% of your numbers intact.`,
      saves: `~${tightenedCount} lines`,
    });
  }

  // 4. Trim excess generic competencies if targeting 1 page
  if (targetPages === 1 && nextResume.coreCompetencies.length > 10) {
    const removed = nextResume.coreCompetencies.length - 9;
    nextResume.coreCompetencies = nextResume.coreCompetencies.slice(0, 9);
    cutSuggestions.push({
      id: 'trim-skills',
      area: 'Core Competencies',
      action: `Trim ${removed} redundant skills so Core Competencies fits on 1–2 scannable lines.`,
      saves: '~2 lines',
    });
  }

  const afterEst = estimateResumePageCount(nextResume);
  const suggestCompactTemplate = targetPages === 1 && afterEst.estimatedPages > 1.0;

  let reply = '';
  if (est.estimatedPages <= targetPages + 0.05) {
    reply =
      `Good news! Your resume is already right around ${est.displayPages} (${est.totalWords} words across ${est.totalBullets} bullets), which fits cleanly inside your ${targetPages}-page goal. ` +
      (cutSuggestions.length
        ? `Even so, I spotted ${cutSuggestions.length} optional tightening tweaks below if you want even more breathing room!`
        : 'You do not need to cut a single accomplishment right now.');
  } else {
    reply =
      `I measured your current resume at roughly ${est.displayPages} (${est.totalWords} words, ${est.totalBullets} bullets). ` +
      `To land cleanly on ${targetPages} page${targetPages > 1 ? 's' : ''} WITHOUT sacrificing your strongest metrics, here is my exact resume-writer cutting plan (brings it down to ~${afterEst.displayPages}):` +
      (suggestCompactTemplate
        ? '\n\nPro tip: Pairing these cuts with our "One-Page Power Dense" template in Tab 5 guarantees zero awkward spillover onto page 2!'
        : '');
  }

  return {
    intent: 'trim_pages',
    targetPages,
    currentEstimate: est,
    afterEstimate: afterEst,
    cutSuggestions,
    proposedTrimmedResume: nextResume,
    suggestCompactTemplate,
    reply,
  };
}

function isGenericPlaceholder(val) {
  return /^(?:new employer|specialist\s*\/\s*manager|remote\s*\/\s*united states|untitled role|company name)$/i.test(String(val || '').trim());
}

function findTargetRoleIndex(message, resume, lastAddedRoleId = '') {
  const roles = resume?.experience || [];
  if (!roles.length) return -1;
  const low = String(message || '').toLowerCase();

  // 1. Explicit contextual reference to the most recently added / top role
  if (/\b(just added|you added|added earlier|that job|that role|this job|this role|the new job|the new role|latest job|latest role|most recent|current job|current role|top job|top role|first job|first role)\b/i.test(low)) {
    if (lastAddedRoleId) {
      const idx = roles.findIndex((r) => r.id === lastAddedRoleId);
      if (idx >= 0) return idx;
    }
    return 0;
  }

  // 2. Match explicit company name or role title mentioned in the prompt
  for (let i = 0; i < roles.length; i++) {
    const comp = String(roles[i].company || '').trim().toLowerCase();
    const title = String(roles[i].role || '').trim().toLowerCase();
    if (comp.length >= 3 && !isGenericPlaceholder(comp) && low.includes(comp)) return i;
    if (title.length >= 4 && !isGenericPlaceholder(title) && low.includes(title)) return i;
  }

  // 3. Ordinal references
  if (/\bsecond\b/i.test(low) && roles.length >= 2) return 1;
  if (/\bthird\b/i.test(low) && roles.length >= 3) return 2;
  if (/\b(oldest|earliest|bottom|last)\b/i.test(low)) return roles.length - 1;

  // 4. Fallback to lastAddedRoleId or top role
  if (lastAddedRoleId) {
    const idx = roles.findIndex((r) => r.id === lastAddedRoleId);
    if (idx >= 0) return idx;
  }
  return 0;
}

function extractBulletPayloadFromUpdatePrompt(message, targetRole) {
  let s = String(message || '').trim();
  // Strip leading instruction clauses like "Add some bullets to the job you just added:" or "Add a bullet to my Stripe role saying ..."
  s = s
    .replace(
      /^(?:please\s+)?(?:can you\s+)?(?:add|append|include|insert|put|attach|update)\s+(?:a\s+few\s+|some\s+|these\s+|the\s+following\s+|a\s+|an\s+|new\s+|more\s+|\d+\s+)?(?:extra\s+)?(?:bullets?|bullet points?|points?|accomplishments?|wins?|lines?|items?|duties|responsibilities|experience)?\s*(?:to|under|for|into|on|in)\s+[^:\n.!?]{2,75}?(?::|\s+saying\s+|\s+that\s+says?\s+|\s+about\s+|\s+such\s+as\s+|\s*-\s*|\.\s+|\n+)/i,
      ''
    )
    .replace(
      /^(?:for|under|on|in)\s+(?:my\s+)?(?:the\s+)?[^:\n.!?]{2,60}?(?:job|role|position|experience)?\s*(?::|,|\s+add\s+(?:these\s+|some\s+|a\s+)?(?:bullets?|points?)?:?)\s*/i,
      ''
    )
    .trim();

  // If the target company/role name was still left at the front like "Stripe: built ...", strip it
  if (targetRole?.company && !isGenericPlaceholder(targetRole.company)) {
    const esc = targetRole.company.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    s = s.replace(new RegExp(`^(?:to\\s+|under\\s+|for\\s+)?(?:my\\s+)?${esc}\\s*(?:job|role|position)?\\s*[:\\-,]?\\s*`, 'i'), '').trim();
  }
  return s;
}

function buildMergeRolesAction(message, resume, lastAddedRoleId = '') {
  const roles = resume?.experience || [];
  if (roles.length < 2) {
    return {
      intent: 'clarify',
      reply: 'You currently have fewer than 2 roles in your Master Profile, so there are no duplicate jobs to combine right now.',
    };
  }

  const low = String(message || '').toLowerCase();
  let idxA = -1;
  let idxB = -1;

  // 1. Check if two roles share the same company name (very common when duplicates happened)
  const matchedIndices = [];
  for (let i = 0; i < roles.length; i++) {
    const comp = String(roles[i].company || '').trim().toLowerCase();
    const title = String(roles[i].role || '').trim().toLowerCase();
    if ((comp.length >= 3 && !isGenericPlaceholder(comp) && low.includes(comp)) ||
        (title.length >= 4 && !isGenericPlaceholder(title) && low.includes(title))) {
      matchedIndices.push(i);
    }
  }

  if (matchedIndices.length >= 2) {
    idxA = matchedIndices[0];
    idxB = matchedIndices[1];
  } else if (/\b(the two|those two|these two|both|top two|first two|duplicate|two jobs|two roles|just added)\b/i.test(low) || matchedIndices.length <= 1) {
    // Check if there's an adjacent pair with matching company or placeholder company near top / lastAddedRoleId
    const anchor = lastAddedRoleId ? Math.max(0, roles.findIndex((r) => r.id === lastAddedRoleId)) : 0;
    if (matchedIndices.length === 1) {
      idxA = matchedIndices[0];
      // Pair with neighbor (preferring placeholder or same company)
      idxB = idxA === 0 ? 1 : idxA - 1;
    } else if (anchor < roles.length - 1) {
      idxA = anchor;
      idxB = anchor + 1;
    } else {
      idxA = 0;
      idxB = 1;
    }
  }

  const primaryIdx = Math.min(idxA, idxB);
  const secondaryIdx = Math.max(idxA, idxB);
  const r1 = roles[primaryIdx];
  const r2 = roles[secondaryIdx];

  // Pick the strongest non-placeholder metadata between the two roles
  const pickBest = (a, b, fallback = '') => {
    const cleanA = String(a || '').trim();
    const cleanB = String(b || '').trim();
    if (cleanA && !isGenericPlaceholder(cleanA)) return cleanA;
    if (cleanB && !isGenericPlaceholder(cleanB)) return cleanB;
    return cleanA || cleanB || fallback;
  };

  const mergedRoleTitle = pickBest(r2.role, r1.role, 'Specialist / Manager');
  // Prefer whichever role has the more specific non-placeholder title/company (often the originally added role r2 when r1 was an accidental bullet-job!)
  const bestRoleTitle = !isGenericPlaceholder(r1.role) && r1.role.length >= (r2.role || '').length
    ? r1.role
    : pickBest(r2.role, r1.role, r1.role);
  const bestCompany = !isGenericPlaceholder(r1.company) ? r1.company : pickBest(r2.company, r1.company, r1.company);
  const bestLocation = !isGenericPlaceholder(r1.location) ? r1.location : pickBest(r2.location, r1.location, 'Remote / United States');
  const bestDates = r2.dates && r1.dates === '2025 – Present' && r2.dates !== '2025 – Present' ? r2.dates : (r1.dates || r2.dates);
  const mergedIsCurrent = isCurrentRole(bestDates, Boolean(r1.isCurrent || r2.isCurrent));

  // Deduplicate & combine facts cleanly (keeping older/original bullets first, then newly added bullets)
  const seenText = new Set();
  const combinedRaw = [...(r2.facts || []), ...(r1.facts || [])];
  const mergedFacts = [];
  for (const f of combinedRaw) {
    const normKey = String(f.text || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    if (!normKey || seenText.has(normKey)) continue;
    seenText.add(normKey);
    const fixedObj = normalizeBulletEditorial(scrubAiGiveaways(f.text, true), bestDates, mergedIsCurrent);
    const fixedText = typeof fixedObj === 'string' ? fixedObj : fixedObj?.text || f.text;
    mergedFacts.push({
      id: f.id,
      text: fixedText,
    });
  }

  const mergedRole = {
    id: r2.id || r1.id,
    role: bestRoleTitle || mergedRoleTitle,
    company: bestCompany,
    location: bestLocation,
    dates: bestDates,
    isCurrent: mergedIsCurrent,
    facts: mergedFacts,
  };

  const nextExperience = [];
  for (let i = 0; i < roles.length; i++) {
    if (i === primaryIdx) nextExperience.push(mergedRole);
    else if (i === secondaryIdx) continue;
    else nextExperience.push(roles[i]);
  }

  return {
    intent: 'merge_roles',
    mergedRole,
    nextExperience,
    reply: `Done! I combined "${r1.role} at ${r1.company}" and "${r2.role} at ${r2.company}" into one clean entry: "${mergedRole.role}" at ${mergedRole.company} (${mergedRole.dates}) with all ${mergedFacts.length} verified bullets preserved and tense-checked.`,
  };
}

import { sanitizeUserNoteForOpsec } from '../privacyShield.js';

export async function processGiaResumeCommand({
  message,
  resume,
  lastAddedRoleId = '',
  apiKey = '',
  model = 'gemini-2.5-flash-lite',
  uid = '',
}) {
  const opsec = sanitizeUserNoteForOpsec(sanitizePromptInput(message).slice(0, 1800));
  const clean = opsec.cleaned;
  const low = clean.toLowerCase();
  const attachPrivacyNote = (result) =>
    opsec.triggered && result
      ? {
          ...result,
          privacyNotice: opsec.privacyNotice,
          reply: `${result.reply || ''}\n\nPrivacy Shield Note: ${opsec.privacyNotice}`.trim(),
        }
      : result;

  // 1. Page-trimming / shortening intent
  if (/\b(cut|trim|shorten|reduce|fit|shrink|condense|get)\b.*\b(1\s*page|one\s*page|2\s*pages?|two\s*pages?|page|pages|shorter|down)\b|\btoo long\b/i.test(low)) {
    const targetPages = /\b(2|two)\s*pages?\b/i.test(low) ? 2 : 1;
    return buildSmartPageTrimPlan(targetPages, resume);
  }

  // 2. Combine / Merge two roles intent (fixes duplicate entries cleanly!)
  if (/\b(combine|merge|consolidate|join|fold)\b/i.test(low) && !/\b(skill|skills|summary)\b/i.test(low)) {
    return buildMergeRolesAction(clean, resume, lastAddedRoleId);
  }

  // 3. Removal / deletion intent -> ALWAYS run Smart Resume-Writer Advisory first!
  if (/\b(remove|delete|drop|take off|get rid of|cut out|omit)\b/i.test(low)) {
    return buildSmartRemovalAdvice(clean, resume);
  }

  // 4. Add Skills / Certifications intent
  if (/\b(add|include|put)\b.*\b(skill|skills|tool|tools|certification|certifications|cert|credential)\b/i.test(low) && !/\b(job|role|position|worked|working|company|bullet|bullets)\b/i.test(low)) {
    const isCert = /\b(certification|certifications|cert|credential|license)\b/i.test(low);
    const itemsMatch = clean.match(/(?:add|include|put)\s+(?:my\s+)?(?:skills?|tools?|certifications?|certs?)?\s*(?::|\s+)?(.+?)(?:\s+to\s+my|\s+on\s+my|$)/i);
    const rawItems = (itemsMatch ? itemsMatch[1] : clean)
      .replace(/\b(skills?|tools?|certifications?|certs?|please|to my resume|to my profile)\b/gi, '')
      .split(/,|and\s+|\n/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 2 && s.length <= 65);

    if (rawItems.length) {
      return {
        intent: isCert ? 'add_certifications' : 'add_skills',
        items: rawItems,
        reply: isCert
          ? `Love it! I added ${rawItems.join(', ')} to your verified Certifications & Credentials so ATS scanners spot them right away.`
          : `Done! I added ${rawItems.join(', ')} to your verified Technical & Domain Skills — this immediately improves your live job matches in Step 3.`,
      };
    }
  }

  // 5. Add Bullets / Accomplishments TO AN EXISTING JOB (MUST check BEFORE add_role so we NEVER spawn a duplicate job!)
  const mentionsExistingCompany = (resume?.experience || []).some((r) => {
    const comp = String(r.company || '').trim().toLowerCase();
    return comp.length >= 3 && !isGenericPlaceholder(comp) && low.includes(comp);
  });
  const isAddBulletsToExisting =
    (resume?.experience || []).length > 0 &&
    (
      /\b(add|append|include|put|insert|attach|update)\b.*\b(bullet|bullets|bullet points?|points?|accomplishments?|wins?|lines?|duties|responsibilities)\b/i.test(low) ||
      /\b(to|under|for|into|on)\s+(?:the\s+)?(?:job|role|position)\s+(?:you\s+)?(?:just\s+)?added\b/i.test(low) ||
      /\b(to|under|for|into|on)\s+(?:that|this|my\s+latest|my\s+current|my\s+most\s+recent|my\s+top|my\s+first)\s+(?:job|role|position)\b/i.test(low) ||
      (mentionsExistingCompany && /\b(add|append|include|update|put)\b/i.test(low) && !/\b(new job|new role|new position|another job)\b/i.test(low))
    );

  if (isAddBulletsToExisting) {
    const targetIdx = findTargetRoleIndex(clean, resume, lastAddedRoleId);
    const targetRole = resume.experience[targetIdx];
    const payload = extractBulletPayloadFromUpdatePrompt(clean, targetRole);

    if (!payload || payload.length < 10) {
      return {
        intent: 'clarify',
        reply: `Got it — I'll add bullets directly to "${targetRole.role}" at ${targetRole.company} (without creating a new job). Just reply with the accomplishments or responsibilities you want added!`,
      };
    }

    const curr = isCurrentRole(targetRole.dates, targetRole.isCurrent);
    const nextIdx = getNextFactIndex(resume);
    let newFacts = [];

    if (apiKey) {
      const prompt = `You are Gia, an executive resume writer inside StrateGia.
The user wants to ADD new bullet point(s) to their EXISTING role: "${targetRole.role}" at "${targetRole.company}" (${targetRole.dates}, ${curr ? 'present tense' : 'past tense'}).
STRICT TRUTH RULE: Convert ONLY the accomplishments they mentioned into 1-4 crisp, natural, executive resume bullets. NEVER invent numbers or tools. Zero em-dashes, zero AI clichés.

USER INPUT:
${payload}

Return ONLY valid JSON:
{
  "bullets": ["Crisp bullet 1", "Crisp bullet 2"],
  "friendlyNote": "1 concise encouraging sentence confirming the bullets were added to ${targetRole.company}."
}`;
      try {
        const res = await callGeminiWithGrounding(prompt, apiKey, {
          preferredModel: model,
          useGoogleSearch: false,
          expectJson: true,
          uid,
        });
        if (Array.isArray(res.parsed?.bullets) && res.parsed.bullets.length) {
          newFacts = res.parsed.bullets.slice(0, 5).map((b, i) => {
            const normObj = normalizeBulletEditorial(scrubAiGiveaways(b, true), targetRole.dates, curr);
            return {
              id: formatFactId(nextIdx + i),
              text: typeof normObj === 'string' ? normObj : normObj?.text || scrubAiGiveaways(b, true),
            };
          });
        }
      } catch (err) {
        if (err?.code === 'DAILY_QUOTA_EXCEEDED') throw err;
      }
    }

    if (!newFacts.length) {
      const bullets = splitDescriptionIntoBullets(payload, curr);
      newFacts = bullets.map((b, i) => ({
        id: formatFactId(nextIdx + i),
        text: b,
      }));
    }

    if (!newFacts.length) {
      return {
        intent: 'clarify',
        reply: `Tell me the specific wins or duties you want added under "${targetRole.role}" at ${targetRole.company}, and I will append them directly to that role.`,
      };
    }

    const updatedRole = {
      ...targetRole,
      facts: [...(targetRole.facts || []), ...newFacts],
    };

    return {
      intent: 'add_bullets_to_role',
      targetRoleId: targetRole.id,
      targetRoleIndex: targetIdx,
      addedFacts: newFacts,
      updatedRole,
      reply: `Added ${newFacts.length} new ${curr ? 'present-tense' : 'past-tense'} bullet${newFacts.length > 1 ? 's' : ''} directly to "${targetRole.role}" at ${targetRole.company} (no duplicate job created!).`,
    };
  }

  // 6. Add a New Job / Role intent
  if (/\b(add|new job|new role|new position|started working|i work at|i worked at|joined|put my job|update my resume with)\b/i.test(low)) {
    // Try Gemini extraction when available for even richer phrasing (still strictly zero-fabrication!)
    if (apiKey) {
      const prompt = `You are Gia, a warm, sharp executive resume writer inside StrateGia.
The user wants to add a new job to their resume based on their description below.
STRICT TRUTH RULE: NEVER invent metrics, tools, or achievements they did not mention. Convert ONLY what they actually said into 3-4 crisp, natural, executive resume bullets (present tense if current/Present, past tense if ended; zero em-dashes; zero AI clichés like delve/spearheaded/leverage/synergy/dynamic/orchestrated/results-driven).

USER MESSAGE:
${clean}

Return ONLY valid JSON:
{
  "role": "Job Title",
  "company": "Company Name",
  "location": "City, State or Remote",
  "dates": "Month Year – Present (or End Date)",
  "isCurrent": true or false,
  "bullets": ["Crisp truth-locked bullet 1", "Crisp truth-locked bullet 2", "Crisp truth-locked bullet 3"],
  "friendlyNote": "1-2 warm encouraging sentences from Gia confirming what was added, plus 1 gentle honest suggestion if a metric or detail would make it even stronger."
}`;
      try {
        const res = await callGeminiWithGrounding(prompt, apiKey, {
          preferredModel: model,
          useGoogleSearch: false,
          expectJson: true,
          uid,
        });
        const p = res.parsed;
        if (p?.role && p?.company && Array.isArray(p.bullets) && p.bullets.length) {
          const nextIdx = getNextFactIndex(resume);
          const curr = Boolean(p.isCurrent || isCurrentRole(p.dates));
          const cleanBullets = p.bullets.slice(0, 5).map((b, i) => {
            const normObj = normalizeBulletEditorial(scrubAiGiveaways(b, true), p.dates || 'Present', curr);
            return {
              id: formatFactId(nextIdx + i),
              text: typeof normObj === 'string' ? normObj : normObj?.text || scrubAiGiveaways(b, true),
            };
          });
          return attachPrivacyNote({
            intent: 'add_role',
            proposedRole: {
              id: `role-${Date.now()}`,
              role: String(p.role).trim(),
              company: String(p.company).trim(),
              location: String(p.location || 'Remote / United States').trim(),
              dates: String(p.dates || '2025 – Present').trim(),
              isCurrent: curr,
              facts: cleanBullets,
            },
            reply: scrubAiGiveaways(
              p.friendlyNote ||
                `I just drafted and added your ${p.role} role at ${p.company} (${p.dates}) with ${cleanBullets.length} clean, tense-verified bullets!`,
              false
            ),
          });
        }
      } catch (err) {
        if (err?.code === 'DAILY_QUOTA_EXCEEDED') throw err;
      }
    }

    // Deterministic natural-language fallback (works 100% without API key!)
    const parsed = parseAddRoleDeterministically(clean, resume);
    return attachPrivacyNote({
      intent: 'add_role',
      proposedRole: {
        id: parsed.roleId,
        role: parsed.role,
        company: parsed.company,
        location: parsed.location,
        dates: parsed.dates,
        isCurrent: parsed.isCurrent,
        facts: parsed.facts,
      },
      reply:
        `I just added "${parsed.role}" at ${parsed.company} (${parsed.dates}, ${parsed.location}) right to the top of your Master Profile with ${parsed.facts.length} clean, ${parsed.isCurrent ? 'present-tense' : 'past-tense'} bullet${parsed.facts.length > 1 ? 's' : ''}! ` +
        (parsed.hasMetrics
          ? 'Love that you included real numbers — recruiters notice those immediately.'
          : 'Friendly resume-writer tip: if you know one real number from this role (team size, volume handled, or % saved), tell me and I will weave it in to boost your interview rate!'),
    });
  }

  return {
    intent: 'help',
    reply:
      'You can talk to me just like a personal resume writer! Try telling me:\n' +
      '• "Add my new job as Senior Operations Manager at Stripe in Austin, TX starting March 2025. I led quarterly launch readiness across 6 teams and cut onboarding time by 32%."\n' +
      '• "Add bullets to the job you just added: Built weekly KPI reviews for 4 directors; Automated invoice checks saving 6 hours/week."\n' +
      '• "Combine my two Stripe jobs" (or "Combine the two")\n' +
      '• "Remove my oldest job" (or "Remove my Education section") — I will give you my honest take before deleting.\n' +
      '• "Add SQL, Tableau, and Salesforce to my skills."',
  };
}

// =========================================================================
// NON-DESTRUCTIVE FINAL RESUME PACKET TRIMMER (Step 5 · Final Resumes)
// Trims ONLY the active job's tailored packet so the Master Profile stays
// 100% intact for future job matches and other applications!
// =========================================================================

export function buildPacketTrimPlan(targetPages, resume, packet) {
  if (!resume || !packet) return null;
  const est = estimateResumePageCount(resume, packet);
  const cutSuggestions = [];
  const metricRx = /\d+%|\$\d|\b\d+\s*(?:hours?|hrs?|days?|weeks?|months?|years?|teams?|people|clients?|projects?|products?)\b|\b\d{2,}\b|\b\d+\+/i;

  const nextPacket = {
    ...packet,
    hiddenSections: { ...(packet.hiddenSections || {}) },
    tailoredRoles: (packet.tailoredRoles || []).map((r) => ({
      ...r,
      bullets: (r.bullets || []).map((b) => ({ ...b })),
    })),
  };

  // 1. Tighten summary cleanly (for 1-page goal, condense to 1-2 crisp lines)
  const sumText = nextPacket.hiddenSections.summary ? '' : (nextPacket.tailoredSummary || resume.summary || '');
  const sumWords = sumText.split(/\s+/).filter(Boolean).length;
  const maxSumWords = targetPages === 1 ? 28 : 44;
  if (sumWords > maxSumWords) {
    const sentences = sumText.split(/(?<=[.!?])\s+/).filter(Boolean);
    const trimmedSum = targetPages === 1 && sentences.length > 1 ? sentences[0] : sentences.slice(0, 2).join(' ');
    if (trimmedSum.length < sumText.length - 12) {
      nextPacket.tailoredSummary = trimmedSum;
      cutSuggestions.push({
        id: 'pkt-trim-summary',
        area: 'Executive Summary',
        action: `Tighten summary from ${sumWords} words to ${trimmedSum.split(/\s+/).length} crisp words.`,
        saves: '~2–3 lines',
      });
    }
  }

  // 2. Cap bullets per role on this tailored version (keeping metric-rich & keyword-strong bullets first!)
  const maxBulletsRecent = targetPages === 1 ? 3 : 6;
  const maxBulletsSecond = targetPages === 1 ? 2 : 5;
  const maxBulletsOlder = targetPages === 1 ? 2 : 4;
  nextPacket.tailoredRoles = nextPacket.tailoredRoles.map((r, idx) => {
    const cap = idx === 0 ? maxBulletsRecent : idx === 1 ? maxBulletsSecond : maxBulletsOlder;
    if ((r.bullets || []).length > cap) {
      const scored = r.bullets.map((b, bi) => {
        const txt = b.useTailored ? b.tailored : b.original;
        return {
          b,
          bi,
          weight: (metricRx.test(txt) ? 10 : 0) + (txt.length >= 45 && txt.length <= 135 ? 3 : 0),
        };
      });
      scored.sort((a, b) => b.weight - a.weight || a.bi - b.bi);
      const keptIds = new Set(scored.slice(0, cap).map((x) => x.b.factId));
      const droppedCount = r.bullets.length - cap;
      cutSuggestions.push({
        id: `pkt-trim-role-${idx}`,
        area: `${r.role} at ${r.company}`,
        action: `Keep your ${cap} highest-impact (metric-rich) bullets for this application and trim ${droppedCount} lower-impact bullet${droppedCount > 1 ? 's' : ''}.`,
        saves: `~${droppedCount * 2} lines`,
      });
      return { ...r, bullets: r.bullets.filter((b) => keptIds.has(b.factId)) };
    }
    return r;
  });

  // 3. Tighten wordy bullets (> 98 chars for 1-page, > 125 chars for 2-page)
  const bulletCharLimit = targetPages === 1 ? 98 : 125;
  let tightenedCount = 0;
  nextPacket.tailoredRoles = nextPacket.tailoredRoles.map((r) => ({
    ...r,
    bullets: r.bullets.map((b) => {
      const activeText = b.useTailored ? b.tailored : b.original;
      if (activeText.length > bulletCharLimit) {
        let shorter = tightenBulletToOneLine(activeText);
        if (targetPages === 1 && shorter.length > 94) {
          const parts = shorter.split(/,\s+/);
          if (parts.length >= 2 && !metricRx.test(parts[parts.length - 1])) {
            const candidate = parts.slice(0, -1).join(', ').replace(/[,;:\s]+$/, '') + '.';
            if (candidate.length >= 48) shorter = candidate;
          }
        }
        if (shorter.length < activeText.length - 6) {
          tightenedCount += 1;
          return { ...b, tailored: shorter, useTailored: true };
        }
      }
      return b;
    }),
  }));
  if (tightenedCount > 0) {
    cutSuggestions.push({
      id: 'pkt-trim-wordy',
      area: 'Multi-Line Bullets',
      action: `Condense ${tightenedCount} wordy bullet${tightenedCount > 1 ? 's' : ''} into crisp 1-line statements while preserving every real number.`,
      saves: `~${tightenedCount} lines`,
    });
  }

  // 4. Trim excess competencies on this version only if targeting 1 page
  const activeComp = nextPacket.trimmedCoreCompetencies || resume.coreCompetencies || [];
  if (targetPages === 1 && !nextPacket.hiddenSections.coreCompetencies && activeComp.length > 6) {
    const removed = activeComp.length - 6;
    nextPacket.trimmedCoreCompetencies = activeComp.slice(0, 6);
    cutSuggestions.push({
      id: 'pkt-trim-skills',
      area: 'Core Competencies',
      action: `Trim ${removed} extra skills on this version so Core Competencies sits cleanly on 1 line.`,
      saves: '~2 lines',
    });
  }

  // 5. Progressive 1-page guarantee pass: if STILL > 1.05 pages, trim secondary bullets down to 2/2/1 or hide separate technical block if duplicated
  let afterEst = estimateResumePageCount(resume, nextPacket);
  if (targetPages === 1 && afterEst.estimatedPages > 1.05) {
    // Pass 5a: If summary is still on and > 1.05 pages, trim oldest roles down to 1-2 bullets
    let extraDropped = 0;
    nextPacket.tailoredRoles = nextPacket.tailoredRoles.map((r, idx) => {
      const tightCap = idx === 0 ? 3 : idx === 1 ? 2 : 1;
      if ((r.bullets || []).length > tightCap) {
        const scored = r.bullets.map((b, bi) => ({
          b,
          bi,
          weight: (metricRx.test(b.useTailored ? b.tailored : b.original) ? 10 : 0),
        }));
        scored.sort((a, b) => b.weight - a.weight || a.bi - b.bi);
        const keptIds = new Set(scored.slice(0, tightCap).map((x) => x.b.factId));
        extraDropped += r.bullets.length - tightCap;
        return { ...r, bullets: r.bullets.filter((b) => keptIds.has(b.factId)) };
      }
      return r;
    });
    if (extraDropped > 0) {
      cutSuggestions.push({
        id: 'pkt-trim-older-extra',
        area: 'Earlier Roles',
        action: `Keep only the top milestone on earlier role(s) (trimmed ${extraDropped} additional bullet${extraDropped > 1 ? 's' : ''}) to lock cleanly onto 1 page.`,
        saves: `~${extraDropped * 2} lines`,
      });
    }
    afterEst = estimateResumePageCount(resume, nextPacket);
  }

  if (targetPages === 1 && afterEst.estimatedPages > 1.05 && !nextPacket.hiddenSections.coreCompetencies && (resume.technicalProficiencies || []).length > 0) {
    nextPacket.hiddenSections.coreCompetencies = true;
    cutSuggestions.push({
      id: 'pkt-hide-dup-comp',
      area: 'Compact Skills Layout',
      action: 'Hide separate Core Competencies block on this 1-page version (keeping Technical Proficiencies + Certifications visible).',
      saves: '~3 lines',
    });
    afterEst = estimateResumePageCount(resume, nextPacket);
  }

  if (targetPages === 1 && afterEst.estimatedPages > 1.05 && nextPacket.tailoredRoles.length > 3) {
    const droppedRole = nextPacket.tailoredRoles[nextPacket.tailoredRoles.length - 1];
    nextPacket.tailoredRoles = nextPacket.tailoredRoles.slice(0, 3);
    cutSuggestions.push({
      id: 'pkt-trim-oldest-role',
      area: `Earliest Role (${droppedRole.company})`,
      action: `Omit earliest role (${droppedRole.role}) on this 1-page cut so your 3 most recent roles shine with zero page-2 spillover.`,
      saves: '~5 lines',
    });
    afterEst = estimateResumePageCount(resume, nextPacket);
  }

  const suggestCompactTemplate = targetPages === 1 && afterEst.estimatedPages > 0.96;

  let reply = '';
  if (est.estimatedPages <= targetPages + 0.05) {
    reply =
      `Good news! This tailored version is already right around ${est.displayPages} (${est.totalWords} words), which fits cleanly inside your ${targetPages}-page target.` +
      (cutSuggestions.length
        ? ` I still found ${cutSuggestions.length} optional tightening tweaks below if you want extra breathing room — and your Master Profile stays 100% untouched.`
        : ' No cuts needed right now.');
  } else {
    reply =
      `Right now this tailored version is roughly ${est.displayPages} (${est.totalWords} words, ${est.totalBullets} bullets). ` +
      `To land cleanly on ${targetPages} page${targetPages > 1 ? 's' : ''} WITHOUT touching your Master Profile, here is my smart trim plan (brings it down to ~${afterEst.displayPages}):` +
      (suggestCompactTemplate
        ? '\n\nPro tip: Applying this plan will also switch this version to our "One-Page Power Dense" template so zero stray lines spill onto page 2!'
        : '');
  }

  return {
    intent: 'trim_pages',
    targetPages,
    currentEstimate: est,
    afterEstimate: afterEst,
    cutSuggestions,
    proposedPacket: nextPacket,
    suggestCompactTemplate,
    reply,
  };
}

export function buildPacketRemovalAdvice(message, resume, packet) {
  // Build a virtual view of the packet as a resume so we reuse the exact senior resume-writer rubric!
  const virtualResume = {
    ...resume,
    summary: packet?.hiddenSections?.summary ? '' : (packet?.tailoredSummary ?? resume.summary ?? ''),
    education: packet?.hiddenSections?.education ? '' : (resume.education || ''),
    certifications: packet?.hiddenSections?.certifications ? [] : (resume.certifications || []),
    coreCompetencies: packet?.hiddenSections?.coreCompetencies ? [] : (packet?.trimmedCoreCompetencies || resume.coreCompetencies || []),
    technicalProficiencies: packet?.hiddenSections?.technicalProficiencies ? [] : (resume.technicalProficiencies || []),
    experience: (packet?.tailoredRoles || []).map((r, i) => ({
      id: r.roleId || `tr-${i}`,
      role: r.role,
      company: r.company,
      dates: r.dates,
      facts: (r.bullets || []).map((b) => ({ id: b.factId, text: b.useTailored ? b.tailored : b.original })),
    })),
  };
  return buildSmartRemovalAdvice(message, virtualResume);
}

export function executePacketSectionHide(packet, target) {
  if (!packet || !target) return packet;
  const hidden = { ...(packet.hiddenSections || {}) };
  if (target.type === 'summary') return { ...packet, hiddenSections: { ...hidden, summary: true } };
  if (target.type === 'education') return { ...packet, hiddenSections: { ...hidden, education: true } };
  if (target.type === 'certifications') return { ...packet, hiddenSections: { ...hidden, certifications: true } };
  if (target.type === 'technicalProficiencies') return { ...packet, hiddenSections: { ...hidden, technicalProficiencies: true } };
  if (target.type === 'coreCompetencies') return { ...packet, hiddenSections: { ...hidden, coreCompetencies: true } };
  if (target.type === 'role') {
    return {
      ...packet,
      tailoredRoles: (packet.tailoredRoles || []).filter((r, idx) =>
        target.roleId ? (r.roleId || `tr-${idx}`) !== target.roleId : idx !== target.roleIdx
      ),
    };
  }
  return packet;
}

