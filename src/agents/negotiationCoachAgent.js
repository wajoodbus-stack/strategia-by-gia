// Executive Negotiation & Interview Coach Agent (Harvard Program on Negotiation Standard)
// Powers Tab 6's 3-month employment-gap framing scripts and interactive Mock Interview &
// Salary Negotiation Roleplay with Animated Cartoon Gia.

import { getProfileMeta, scrubAiGiveaways, callGeminiWithGrounding } from '../jobEngine.js';
import { sanitizePromptInput } from './securityPrivacyAgent.js';

export function buildEmploymentGapFraming(resume) {
  const meta = getProfileMeta(resume);
  const topSkill = meta.topSkills.slice(0, 3).join(', ') || 'cross-functional execution';

  return {
    principle: 'Acknowledge cleanly in 1 sentence, pivot to what you stayed sharp on, and anchor back to value for their team—never apologize or over-explain.',
    shortScript: scrubAiGiveaways(
      `Since wrapping up my last role, I have been very intentional about finding a high-impact team where my ${meta.yearsLabel} background in ${topSkill} can solve real problems on day one, while staying sharp on modern workflow practices. That is why this opening caught my eye right away.`,
      false
    ),
    salaryAnchorScript: scrubAiGiveaways(
      `Based on my ${meta.yearsLabel} track record delivering measurable results as ${meta.primaryRole}${meta.certShort ? ` alongside ${meta.certShort}` : ''}, I am targeting total compensation in the upper half of the market band for this scope. Once we confirm mutual fit on the 90-day priorities for this role, I am glad to walk through the full package together.`,
      false
    ),
  };
}

function sanitizeSalaryBand(raw) {
  const s = String(raw || '').trim();
  if (!s || /listed on employer|see posting|check posting|competitive\s*\/\s*tbd|not listed|n\/a/i.test(s)) {
    return 'the target market range for this role';
  }
  return s;
}

export async function runMockNegotiationTurn({
  mode = 'interview', // 'interview' | 'negotiation' | 'gap'
  userMessage = '',
  job = null,
  resume = null,
  history = [],
  apiKey = '',
  model = 'gemini-2.5-flash-lite',
  uid = '',
}) {
  const meta = getProfileMeta(resume);
  const roleTitle = job?.title || meta.primaryRole;
  const company = job?.company || 'the hiring company';
  const salaryBand = sanitizeSalaryBand(job?.salary);
  const cleanMsg = sanitizePromptInput(userMessage).slice(0, 1200);

  const deterministicFallback = () => {
    if (mode === 'negotiation') {
      const turnNum = history.filter((m) => m.role === 'user').length;
      if (!cleanMsg || turnNum === 0) {
        return {
          interviewerLine: `Recruiter at ${company}: "We are excited to extend an offer for ${roleTitle}! Given current budgets, we are starting toward the lower third of ${salaryBand}. Does that work for you?"`,
          giaCoachingTip: `Harvard PON Tip: Pause warmly, express genuine enthusiasm, never accept or reject on the spot, and anchor on objective market value + your ${meta.yearsLabel} proven scope.`,
          suggestedResponse: `Thank you so much, I am genuinely excited about joining ${company} and tackling the ${roleTitle} priorities. Based on my ${meta.yearsLabel} experience in ${meta.topSkills.slice(0, 3).join(', ') || 'this domain'} and the scope we discussed, I was hoping to land closer to the upper half of ${salaryBand}. Could we explore bridging that gap through base salary or a sign-on bonus?`,
          mode: 'Harvard PON Roleplay Engine',
        };
      }
      return {
        interviewerLine: `Recruiter at ${company}: "I hear you on the scope. Base budget is tight right now, though I might be able to ask finance for an extra 5-7% or a sign-on bonus if you are ready to sign this week."`,
        giaCoachingTip: `Nice work holding calm posture! Now use a "value-trade" question: confirm total package (base + sign-on + 6-month review milestone) in writing before committing.`,
        suggestedResponse: `I appreciate you checking with finance. If we can bring base up by 7% and include a sign-on bonus, or lock in a written 6-month performance review tied to clear milestones, I would be happy to sign and start strong.`,
        mode: 'Harvard PON Roleplay Engine',
      };
    }

    if (mode === 'gap') {
      return {
        interviewerLine: `Hiring Manager at ${company}: "I noticed a 3-month gap since your last role at ${meta.primaryEmployer}. What have you been focused on during that time?"`,
        giaCoachingTip: 'Keep the gap explanation under 20 seconds: neutral 1-sentence reason, 1 sentence on staying sharp, then pivot straight into why this exact role excites you.',
        suggestedResponse: buildEmploymentGapFraming(resume).shortScript,
        mode: 'Gap-Framing Coach',
      };
    }

    return {
      interviewerLine: `Hiring Manager at ${company}: "Walk me through a concrete situation where you stepped into a high-stakes deadline or messy process and turned it around—what was your specific role and measurable outcome?"`,
      giaCoachingTip: `Use crisp STAR structure (Situation 15%, Task 15%, Action 50%, Result 20%) anchored directly in one of your verified facts from ${meta.primaryEmployer}. Keep it under 90 seconds.`,
      suggestedResponse: `At ${meta.primaryEmployer}, we had tight multi-team milestones where handoffs were slowing delivery. I owned the tracking structure and aligned stakeholders early, which kept deliverables compliant and on schedule without last-minute rework.`,
      mode: 'Executive Interview Coach',
    };
  };

  if (!apiKey) return deterministicFallback();

  const histText = (history || [])
    .slice(-6)
    .map((m) => `${m.role === 'user' ? meta.firstName : 'Counterpart'}: ${String(m.text || '').slice(0, 350)}`)
    .join('\n');

  const prompt = `You are Gia, an Executive Interview & Negotiation Coach trained in the Harvard Program on Negotiation, running a realistic interactive ${mode === 'negotiation' ? 'Salary Negotiation' : mode === 'gap' ? '3-Month Employment Gap Framing' : 'Behavioral STAR Interview'} roleplay for ${meta.firstName} applying to "${roleTitle}" at "${company}" (${salaryBand}).

STRICT RULES: Zero em-dashes, zero banned AI words (delve, spearheaded, leverage, synergy, dynamic, thrilled, orchestrated, pioneered, results-driven, cutting-edge, fostered, landscape, beacon, unwavering). Never invent fake candidate accomplishments.

CANDIDATE BACKGROUND: ${meta.primaryRole} at ${meta.primaryEmployer} (${meta.yearsLabel}), Skills: ${meta.topSkills.join(', ')}.
ROLEPLAY TRANSCRIPT SO FAR:
${histText || 'Starting roleplay now.'}

CANDIDATE'S LATEST REPLY:
${cleanMsg || '(Start the roleplay with a realistic opening question/offer.)'}

Return ONLY valid JSON:
{
  "interviewerLine": "Realistic in-character response from the Recruiter or Hiring Manager at ${company} (2-3 sentences)",
  "giaCoachingTip": "Warm, sharp Harvard-PON coaching critique of ${meta.firstName}'s last reply + next tactical move (2 sentences)",
  "suggestedResponse": "Optional natural, human-sounding example reply ${meta.firstName} can adapt next (2-3 sentences)"
}`;

  try {
    const res = await callGeminiWithGrounding(prompt, apiKey, {
      preferredModel: model,
      useGoogleSearch: false,
      expectJson: true,
      uid,
    });
    const p = res.parsed || {};
    if (!p.interviewerLine) return deterministicFallback();
    return {
      interviewerLine: scrubAiGiveaways(p.interviewerLine, false),
      giaCoachingTip: scrubAiGiveaways(p.giaCoachingTip || '', false),
      suggestedResponse: scrubAiGiveaways(p.suggestedResponse || '', false),
      mode: `Gia PON AI (${res.modelUsed})`,
    };
  } catch (err) {
    if (err?.code === 'DAILY_QUOTA_EXCEEDED') throw err;
    return deterministicFallback();
  }
}
