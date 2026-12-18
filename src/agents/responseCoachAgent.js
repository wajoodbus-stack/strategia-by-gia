// Candid Executive Career Coach Agent — Application Response & Outreach Tailor
// Gives blunt, seasoned VP-of-Recruiting / Executive Career Coach feedback with ZERO sugarcoating,
// ZERO feelings-coddling, and ZERO banned AI clichés. Evaluates risky ideas candidly (like mentioning
// building an AI tool to apply, layoffs, gaps, salary demands, or apologetic framing), explains the real
// recruiter perception, and drafts an upgraded response ready to apply in 1 click.

import { getProfileMeta, scrubAiGiveaways, callGeminiWithGrounding } from '../jobEngine.js';
import { sanitizePromptInput } from './securityPrivacyAgent.js';

function isTechOrBuilderRole(job) {
  const txt = `${job?.title || ''} ${job?.company || ''} ${job?.description || ''}`.toLowerCase();
  return /\b(ai|artificial intelligence|ml|machine learning|llm|engineer|developer|software|product manager|product operations|automation|solutions architect|technical|startup|openai|anthropic|stripe|figma|databricks|snowflake|scale ai|vercel|linear|notion)\b/i.test(txt);
}

function insertBeforeSignoff(baseText, addition) {
  const cleanBase = String(baseText || '').trim();
  const cleanAdd = String(addition || '').trim();
  if (!cleanAdd) return cleanBase;
  if (/(?:\r?\n\s*|\s+)(Warm regards|Best regards|Best|Sincerely|Thanks|Thank you),/i.test(cleanBase)) {
    return cleanBase.replace(
      /(?:\r?\n\s*|\s+)((?:Warm regards|Best regards|Best|Sincerely|Thanks|Thank you),[\s\S]*)$/i,
      ` ${cleanAdd}\n\n$1`
    );
  }
  return `${cleanBase}\n\n${cleanAdd}`;
}

function buildDeterministicCandidCoach({ targetLabel, currentText, userIdea, job, resume }) {
  const meta = getProfileMeta(resume);
  const company = job?.company || 'this company';
  const role = job?.title || 'this role';
  const low = String(userIdea || '').toLowerCase();
  const baseText = String(currentText || '').trim();
  const techTeam = isTechOrBuilderRole(job);
  const isWarmDoor = /warm door|hiring manager|outreach/i.test(targetLabel);

  // Case 1: Mentioning an AI tool / AI site built to apply (explicit real-world dilemma!)
  if (/\b(ai\s*(site|tool|app|platform|bot|system|website)|applied using|built an ai|made an ai|using ai|used ai|automated my)\b/i.test(low)) {
    const verdict = techTeam ? 'caution' : 'dont_say';
    const verdictLabel = techTeam ? 'Use With Caution — Reframe Sharp' : 'Skip This in Outreach — Here Is Why';
    const bluntTake = techTeam
      ? `Here is the straight truth: if you say "I applied using an AI site I made," most recruiters immediately hear "mass auto-apply spam" and archive your note. That phrasing hurts you. HOWEVER, because ${company} hires builders for ${role}, mentioning that you built your own workflow tool CAN help—only if you flip the framing from "AI applied for me" to "I built a lightweight tool to research roles and verify fit, and ${company}'s ${role} stood out specifically because of X." Keep it to one concrete sentence and never make it sound automated.`
      : `Blunt coaching truth: do not put "I applied using an AI site I made" in your message to ${company}. Hiring teams right now are flooded with AI-generated spam, and even if you built the tool yourself, a busy recruiter skimming for 6 seconds will lump you into the auto-apply pile. Your real leverage here is your ${meta.yearsLabel} track record at ${meta.primaryEmployer}. Save the fact that you built your own tool as an impressive builder story during the actual interview once they already trust your credentials.`;

    const smartReframeLine = `On a practical note, I built a lightweight research workflow to cut through noisy job boards, and ${company}'s ${role} stood out immediately as a high-conviction fit for my background.`;
    const directKeepLine = `Full transparency: I built my own AI career tool to surface strong-fit roles like this one at ${company}, and I reviewed this opening personally before reaching out.`;

    const recommendedDraft = techTeam
      ? scrubAiGiveaways(isWarmDoor ? insertBeforeSignoff(baseText, smartReframeLine) : `${baseText} ${smartReframeLine}`, false)
      : scrubAiGiveaways(baseText, false);

    const includeAnywayDraft = scrubAiGiveaways(
      isWarmDoor ? insertBeforeSignoff(baseText, directKeepLine) : `${baseText} ${directKeepLine}`,
      false
    );

    return {
      verdict,
      verdictLabel,
      bluntTake,
      whyRecruitersCare: techTeam
        ? 'Technical and product hiring managers love self-starters who ship tools—they hate feeling like target #412 of an automated blast. Make it unmistakable that you chose them manually.'
        : 'Recruiters reject hundreds of AI-assisted spam notes a week. Mentioning an AI application tool creates unnecessary friction before they even read your experience.',
      recommendedDraft,
      includeAnywayDraft,
      mode: 'Candid Executive Coach',
    };
  }

  // Case 2: Mentioning layoff / being fired / toxic boss / desperation / being unemployed for months
  if (/\b(laid off|layoff|fired|terminated|toxic|bad boss|desperate|need a job|unemployed|months without|been out of work|struggling)\b/i.test(low)) {
    const verdict = 'dont_say';
    const verdictLabel = 'Do Not Lead With This';
    const bluntTake = `Straight talk: never put layoff frustration, bad former management, or urgency ("I really need a job") in a written outreach note or screening answer. Hiring teams do not hire out of sympathy—they hire to solve an immediate business problem. Mentioning a layoff in cold outreach wastes precious words that should prove your value, and bad-mouthing a prior employer is an instant disqualification. If asked about your timeline later, state it neutrally in one sentence and pivot straight back to results.`;
    const readyLine = `I am currently available to start promptly and am focusing exclusively on teams where I can add measurable value from week one.`;
    const recommendedDraft = scrubAiGiveaways(baseText, false);
    const includeAnywayDraft = scrubAiGiveaways(
      isWarmDoor ? insertBeforeSignoff(baseText, readyLine) : `${baseText} ${readyLine}`,
      false
    );

    return {
      verdict,
      verdictLabel,
      bluntTake,
      whyRecruitersCare: 'Cold notes have a 10-second attention window. Lead with what you solve for them—if availability is a plus, frame it calmly as immediate readiness, never desperation.',
      recommendedDraft,
      includeAnywayDraft,
      mode: 'Candid Executive Coach',
    };
  }

  // Case 3: Bringing up salary, remote-only demands, or 4-day workweek in the very first cold outreach
  if (/\b(salary|pay|compensation|4-day|four day|remote only|won't relocate|non-negotiable|pto|vacation|work life|work-life|hours)\b/i.test(low)) {
    const verdict = isWarmDoor ? 'dont_say' : 'caution';
    const verdictLabel = isWarmDoor ? 'Too Early — Save for Screen' : 'Keep It Calm & Objective';
    const bluntTake = isWarmDoor
      ? `Honest truth: leading a cold note to a hiring manager with pay demands, strict schedule limits, or work-life ultimatums kills your response rate before you have any leverage. Right now they do not know why they need YOU yet. Get the first 15-minute screen first, confirm mutual fit, and ask directly about compensation and flexibility during the recruiter call—that is where you have real leverage.`
      : `In a screening form that explicitly asks for expectations, being clear is smart—just keep it completely matter-of-fact and anchored to market scope rather than sounding rigid or defensive. State your preference cleanly in one sentence and tie it back to results.`;
    const cleanLine = `I am targeting a role with clear expectations around scope, flexibility, and competitive market compensation, and I am glad to confirm alignment early in the conversation.`;
    const warmOverrideLine = `Before we take much of each other's time, I would love to confirm mutual alignment on role scope, compensation band, and schedule flexibility during a quick call.`;
    const recommendedDraft = isWarmDoor
      ? scrubAiGiveaways(baseText, false)
      : scrubAiGiveaways(`${baseText} ${cleanLine}`, false);
    const includeAnywayDraft = scrubAiGiveaways(
      isWarmDoor ? insertBeforeSignoff(baseText, warmOverrideLine) : `${baseText} ${cleanLine}`,
      false
    );

    return {
      verdict,
      verdictLabel,
      bluntTake,
      whyRecruitersCare: 'Leverage comes AFTER a team wants you. Raise non-negotiables calmly in the recruiter screen, not as a barrier in a cold intro.',
      recommendedDraft,
      includeAnywayDraft,
      mode: 'Candid Executive Coach',
    };
  }

  // Case 4: Apologizing for missing skills / career pivot / no exact title
  if (/\b(sorry|apologize|don't have|do not have|lack|never done|no experience|career change|pivot|different industry|underqualified|stretch|gap)\b/i.test(low)) {
    const verdict = 'dont_say';
    const verdictLabel = 'Stop Apologizing — Reframe Value';
    const bluntTake = `Direct coach reality check: never disqualify yourself in your own application. Saying "I know I don't have X, sorry" trains the reader to look for reasons to reject you. Every hiring manager already knows almost no candidate checks 100% of a wishlist. Own what you DO bring—your verified results in ${meta.topSkills.slice(0, 3).join(', ') || 'your core craft'}—and let them ask about anything else in the interview.`;
    const bridgeLine = `While my prior titles sit adjacent to ${role}, my day-to-day execution in ${meta.topSkills.slice(0, 3).join(', ') || 'cross-functional delivery'} directly maps to the core outcomes this team needs.`;
    const recommendedDraft = scrubAiGiveaways(
      isWarmDoor ? insertBeforeSignoff(baseText, bridgeLine) : `${baseText} ${bridgeLine}`,
      false
    );

    return {
      verdict,
      verdictLabel,
      bluntTake,
      whyRecruitersCare: 'Confidence without arrogance signals senior judgment. Apologetic language signals junior hesitation—even when your work is senior.',
      recommendedDraft,
      includeAnywayDraft: recommendedDraft,
      mode: 'Candid Executive Coach',
    };
  }

  // Case 5: General custom tailoring request (shorter, punchier, mention specific project/referral/interest)
  const cleanAddition = scrubAiGiveaways(
    String(userIdea || '')
      .replace(/^(?:please\s+)?(?:can i|should i|i want to|tell them|mention that|add that|update this to|make it|reword it to)\s+/i, '')
      .replace(/\?+$/, '')
      .trim(),
    false
  );

  const wantsShorter = /\b(shorter|concise|brief|cut down|too long|punchier|tighten)\b/i.test(low);
  if (wantsShorter) {
    const sentences = baseText.split(/(?<=[.!?])\s+/).filter(Boolean);
    const shortened = isWarmDoor
      ? scrubAiGiveaways(
          `Hi there,\n\nI just applied for ${role} at ${company}. Over ${meta.yearsLabel} at ${meta.primaryEmployer}, I focused on ${meta.topSkills.slice(0, 3).join(', ') || 'dependable execution'} and measurable delivery, and your opening is a direct match. Open to a quick 15-minute chat if it is helpful?\n\nBest,\n${meta.fullName}`,
          false
        )
      : scrubAiGiveaways(sentences.slice(0, 2).join(' '), false);
    return {
      verdict: 'strong',
      verdictLabel: 'Strong Move — Tighter Wins',
      bluntTake: `Good instinct. Most applicants write walls of text that nobody reads on mobile. Cutting this down to 3 crisp sentences increases your reply rate immediately because busy hiring managers can scan it in 5 seconds.`,
      whyRecruitersCare: 'Short, specific messages outperform long cover notes by 2–3x on LinkedIn and email.',
      recommendedDraft: shortened,
      includeAnywayDraft: shortened,
      mode: 'Candid Executive Coach',
    };
  }

  const customSentence = cleanAddition
    ? `${cleanAddition.charAt(0).toUpperCase() + cleanAddition.slice(1).replace(/\.$/, '')}.`
    : '';
  const updated = isWarmDoor && customSentence
    ? scrubAiGiveaways(insertBeforeSignoff(baseText, customSentence), false)
    : customSentence
      ? scrubAiGiveaways(`${baseText} ${customSentence}`, false)
      : scrubAiGiveaways(baseText, false);

  return {
    verdict: 'strong',
    verdictLabel: 'Good Angle — Refined Cleanly',
    bluntTake: `Specificity beats generic enthusiasm every time. As long as this detail ties back to a real problem ${company} cares about—and stays under two sentences—it strengthens your message instead of reading like a template. Here is a tightened version ready to apply.`,
    whyRecruitersCare: 'Hiring managers immediately spot tailored, concrete details that could not have been copy-pasted to 50 other companies.',
    recommendedDraft: updated,
    includeAnywayDraft: updated,
    mode: 'Candid Executive Coach',
  };
}

export async function coachAndTailorResponse({
  targetLabel = 'Warm Door Hiring Manager Note',
  currentText = '',
  userIdea = '',
  job = null,
  resume = null,
  apiKey = '',
  model = 'gemini-2.5-flash-lite',
  uid = '',
}) {
  const cleanIdea = sanitizePromptInput(userIdea).slice(0, 1200);
  // Preserve paragraph breaks in the user's own live draft while still stripping control chars
  const cleanCurrent = String(currentText || '').replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, '').slice(0, 2400).trim();
  if (!cleanIdea) {
    return {
      verdict: 'caution',
      verdictLabel: 'Tell Me What You Want to Say',
      bluntTake: 'Tell me the angle, question, or change you are considering (for example: "I want to tell them I applied using an AI site I built — is that a good idea?"). I will give you an unvarnished career-coach verdict and rewrite the response for you.',
      whyRecruitersCare: '',
      recommendedDraft: cleanCurrent,
      includeAnywayDraft: cleanCurrent,
      mode: 'Candid Executive Coach',
    };
  }

  if (!apiKey) {
    return buildDeterministicCandidCoach({
      targetLabel,
      currentText: cleanCurrent,
      userIdea: cleanIdea,
      job,
      resume,
    });
  }

  const meta = getProfileMeta(resume);
  const company = job?.company || 'the target company';
  const role = job?.title || 'the target role';

  const prompt = `You are a blunt, seasoned Executive Career Coach and former VP of Recruiting.
A candidate (${meta.firstName}, ${meta.primaryRole} at ${meta.primaryEmployer}, ${meta.yearsLabel}) is applying for "${role}" at "${company}" and wants to customize their "${targetLabel}" that will be sent to the hiring team.

CRITICAL COACHING STYLE:
- Be direct, candid, and strictly professional. NEVER flatter or soften hard truths just to protect anyone's feelings.
- If their idea could hurt their chances with a recruiter or hiring manager, say so plainly and explain the real-world hiring psychology behind it.
- If it works ONLY for certain teams or with a sharper framing, tell them the exact trade-off.
- NEVER invent fake credentials, metrics, or work history.
- ZERO em-dashes and ZERO banned AI buzzwords (delve, spearheaded, tapestry, testament, leverage, synergy, dynamic, thrilled, orchestrated, pioneered, results-driven, cutting-edge, fostered, landscape, beacon, unwavering).

CURRENT DRAFT OF "${targetLabel}":
${cleanCurrent}

CANDIDATE'S IDEA / QUESTION:
${cleanIdea}

Return ONLY valid JSON:
{
  "verdict": "strong" | "caution" | "dont_say",
  "verdictLabel": "Short 3-5 word blunt verdict label",
  "bluntTake": "3-4 direct, no-sugarcoating sentences giving your honest career-coach assessment of their idea",
  "whyRecruitersCare": "1-2 crisp sentences on how recruiters/hiring managers actually read this in the real world",
  "recommendedDraft": "The best-performing revised version of '${targetLabel}' following your professional advice (natural human voice, zero AI clichés)",
  "includeAnywayDraft": "If your advice was caution/dont_say, the smartest damage-controlled way to include their idea if they insist on keeping it anyway (otherwise same as recommendedDraft)"
}`;

  try {
    const res = await callGeminiWithGrounding(prompt, apiKey, {
      preferredModel: model,
      useGoogleSearch: false,
      expectJson: true,
      uid,
    });
    const p = res.parsed;
    if (!p?.bluntTake || !p?.recommendedDraft) {
      return buildDeterministicCandidCoach({ targetLabel, currentText: cleanCurrent, userIdea: cleanIdea, job, resume });
    }
    return {
      verdict: ['strong', 'caution', 'dont_say'].includes(p.verdict) ? p.verdict : 'caution',
      verdictLabel: String(p.verdictLabel || 'Coach Verdict').trim(),
      bluntTake: scrubAiGiveaways(p.bluntTake, false),
      whyRecruitersCare: scrubAiGiveaways(p.whyRecruitersCare || '', false),
      recommendedDraft: scrubAiGiveaways(p.recommendedDraft, false),
      includeAnywayDraft: scrubAiGiveaways(p.includeAnywayDraft || p.recommendedDraft, false),
      mode: `Candid Coach AI (${res.modelUsed})`,
    };
  } catch (err) {
    if (err?.code === 'DAILY_QUOTA_EXCEEDED') throw err;
    return buildDeterministicCandidCoach({ targetLabel, currentText: cleanCurrent, userIdea: cleanIdea, job, resume });
  }
}
