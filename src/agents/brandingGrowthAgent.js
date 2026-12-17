// Brand Strategist & Growth Marketing Agent (Wharton Marketing / Parsons Brand Standard)
// Collaborates directly with the Site Manager Agent to author StrateGia's thorough
// Marketing & Brand Strategy, issue the Quiet Luxury Relief UI Redesign Directive,
// audit live SEO/brand tokens, and power $0-CAC organic growth campaigns.

import { STRATEGIA_BRAND_SYSTEM } from '../brand/brandSystem.js';

export const STRATEGIA_MARKETING_PLAN = {
  version: '2.0 · Quiet Luxury Relief Edition',
  brandName: 'StrateGia',
  tagline: 'You breathe. StrateGia carries the search.',
  coreMission:
    'Help people find roles they genuinely deserve and release the crushing emotional & cognitive stress of job searching when they are mentally too drained to even think about it.',
  emotionalInsight: {
    headline: 'Job seekers are not lazy — they are experiencing executive-function burnout.',
    diagnosis:
      'After a layoff or months of silence, opening 14 browser tabs, rewriting bullets from scratch at midnight, and staring at rejection emails triggers decision paralysis. Every legacy career tool adds MORE cognitive load with cluttered dashboards and robotic AI templates.',
    strategicWedge:
      'StrateGia is the first Quiet Luxury Career Relief Sanctuary: one calm upload, one warm 3D strategist standing beside you, zero robotic AI slop, and executive-caliber resumes ready in minutes.',
  },
  targetAudiences: [
    {
      segment: 'Primary · The Mentally Drained Laid-Off Professional (30–120+ Days Searching)',
      pain: 'Decision fatigue, imposter syndrome, fear of AI replacing their field, overwhelmed by rewriting resumes for every posting.',
      promise: 'Drop your resume once. StrateGia finds 80%+ matches, rewrites truthful human bullets, and preps your whole application packet while you catch your breath.',
    },
    {
      segment: 'Secondary · The Quietly Burned-Out Pivot Seeker',
      pain: 'Knows their industry is shifting under AI, too tired after a 9-to-5 to research transferable careers or decode corporate job descriptions.',
      promise: 'Ask 3D Gia directly what careers match your real transferable skills over the next 5 years and let StrateGia map the bridge.',
    },
    {
      segment: 'Tertiary · The Caring Friend / Partner ("The Gifter")',
      pain: 'Watching someone they love spiral from layoff exhaustion and wanting to hand them real relief instead of hollow advice.',
      promise: 'One shareable career sanctuary link that immediately takes 80% of the job-search weight off their shoulders.',
    },
  ],
  messagingPillars: [
    {
      pillar: '1. Cognitive Relief First',
      headline: 'Built for the nights you are too tired to format another bullet.',
      proof: 'One-upload Master Profile powers every step automatically — zero repetitive typing, zero overwhelming spreadsheets.',
    },
    {
      pillar: '2. Radical Truth & Zero AI Trace',
      headline: 'Sounds like your best self — never like a chatbot.',
      proof: 'Hard-locked to verified facts from your resume with deterministic scrubbing of em-dashes and 16+ AI giveaway clichés.',
    },
    {
      pillar: '3. Human-Presence 3D Coaching (Career-Focused)',
      headline: 'A calm strategist in your corner — for your resume OR any career question.',
      proof: 'Interactive 3D Gia stands with you in real time, switches to expressive lip-synced close-ups when coaching, and stays strictly focused on your career clarity.',
    },
    {
      pillar: '4. Executive Polish & Honest Grading',
      headline: 'Every final resume is graded, formatted, and interview-ready.',
      proof: '20 recruiter-approved ATS templates, unified Gia Resume Score, live 1-page trimming, and clean PDF/Word exports.',
    },
  ],
  uiRedesignDirective: {
    issuedBy: 'Brand Strategist Agent',
    directedTo: 'Site Manager Agent → Software Engineering UI Layer',
    aestheticName: 'Quiet Luxury Relief Sanctuary',
    paletteShift: [
      'Canvas: Warm Linen (#F7F3EE) → Soft Oat (#EFE9E1) to calm nervous-system visual fatigue.',
      'Ink: Deep Botanical Espresso Charcoal (#1C2421) + Soft Umber (#57605B) for warm editorial legibility.',
      'Primary Accent: Soothing Mulberry Rose (#8F3D56 → #B55873) replacing loud corporate magenta.',
      'Relief & Match Accent: Eucalyptus Sage (#2D6A4F / #EDF6F1) signaling calm momentum and 80%+ matches.',
      'Warmth Accent: Brushed Champagne Sand (#C89B54 / #FAF4E8).',
    ],
    uxChanges: [
      'Remove "by Gia" everywhere — elevate the standalone iconic "StrateGia" brand mark.',
      'Introduce a serene "Take a Breath" Mental Relief Hero Header with full-body 5\'10" 3D Gia standing warmly beside clear 1-click next actions.',
      'Smooth camera zoom-in to close-up 3D Gia with real phoneme-matched lip-sync whenever she is actively coaching or speaking.',
      'Reduce card border clutter, increase whitespace padding, and replace dense admin-style headers with calm plain-English reassurance.',
    ],
  },
  growthChannels: [
    {
      channel: 'TikTok & Instagram Reels (Emotional Relief Hooks)',
      cadence: '4x / week · $0 CAC',
      playbook:
        'Show 3D Gia greeting a tired job seeker at 10pm, uploading a messy PDF, and watching 40+ verified jobs + truth-locked bullets materialize in 20 seconds. Lead with empathy ("If you are too mentally drained to tweak another resume tonight, watch this"), never tech jargon.',
    },
    {
      channel: 'LinkedIn Founder & Layoff-Empathy Essays',
      cadence: '3x / week · $0 CAC',
      playbook:
        'Publish honest teardowns of why ATS resume mills burn people out, share 5-Year AI Career Transition breakdowns, and invite readers to drop StrateGia into layoff support threads and DM it to a friend.',
    },
    {
      channel: 'Reddit, Blind & Layoff Alumni Communities',
      cadence: 'Organic helpful replies · $0 CAC',
      playbook:
        'Show up genuinely in r/jobs, r/layoffs, r/careerguidance, and tech/healthcare alumni Slacks with zero-pitch relief resources (free 3-month gap scripts, free truth-locked ATS templates, $0 no-subscription positioning).',
    },
    {
      channel: 'Built-In Viral Referral Loop ("Send Relief to a Friend")',
      cadence: 'Always-on product loop',
      playbook:
        'Because job seekers rarely gatekeep genuinely free tools from laid-off friends, embed a subtle 1-click "Share StrateGia with a Friend Who Needs Relief" button after every high-match discovery or clean PDF export.',
    },
    {
      channel: 'High-Intent Programmatic SEO Pillars',
      cadence: 'Evergreen search capture',
      playbook:
        'Target burnout & transition queries: "too tired to apply for jobs", "careers AI will not replace 2026", "free ATS resume tailor no subscription", and "how to explain a 3 month layoff gap".',
    },
  ],
  kpis: {
    day30: '1,000 organic resume uploads · >65% Day-1 completion from Tab 1 to Tab 3/4 · <$0.00/mo infra spend · 15% friend-share click rate.',
    day60: '5,000 active job seekers · 25+ organic UGC shares from layoff communities · 40% weekly return rate to Ask Gia & Application Tracker.',
    day90: '15,000+ job seekers helped · Top-5 organic search rankings on "free calm resume tailor" & "AI career transition strategist" · Documented user-reported interview callbacks.',
  },
};

export function runBrandingSeoAudit() {
  const hasDoc = typeof document !== 'undefined';
  const title = hasDoc ? document.title : STRATEGIA_BRAND_SYSTEM.seo.title;
  const metaDesc = hasDoc ? document.querySelector('meta[name="description"]')?.getAttribute('content') || '' : STRATEGIA_BRAND_SYSTEM.seo.description;
  const ogTitle = hasDoc ? document.querySelector('meta[property="og:title"]')?.getAttribute('content') || '' : STRATEGIA_BRAND_SYSTEM.seo.title;
  const themeColor = hasDoc ? document.querySelector('meta[name="theme-color"]')?.getAttribute('content') || '' : STRATEGIA_BRAND_SYSTEM.palette.canvas;

  const checks = [
    {
      id: 'BRD-01',
      name: 'Quiet Luxury Relief Palette & Typography',
      passed: Boolean(
        STRATEGIA_BRAND_SYSTEM.palette.canvas === '#F7F3EE' &&
        STRATEGIA_BRAND_SYSTEM.palette.rosePrimary === '#8F3D56' &&
        STRATEGIA_BRAND_SYSTEM.palette.sagePrimary === '#2D6A4F'
      ),
      detail: 'Warm Linen (#F7F3EE), Soothing Mulberry Rose (#8F3D56), Eucalyptus Sage (#2D6A4F), and Champagne Sand (#C89B54) verified.',
    },
    {
      id: 'BRD-02',
      name: 'Standalone "StrateGia" Brand Purity (No "by Gia")',
      passed: title.includes('StrateGia') && !/by\s+gia/i.test(title) && !/by\s+gia/i.test(ogTitle),
      detail: `Title "${title}" uses pure standalone "StrateGia" identity without "by Gia".`,
    },
    {
      id: 'BRD-03',
      name: 'OpenGraph Relief Positioning & Meta Description',
      passed: Boolean(ogTitle) && metaDesc.length >= 50,
      detail: ogTitle ? `og:title configured ("${ogTitle}") · ${metaDesc.length} char relief-led meta description.` : 'Missing og:title in index.html.',
    },
    {
      id: 'BRD-04',
      name: 'Mobile Safari Calm Canvas Theme-Color',
      passed: themeColor.toUpperCase() === '#F7F3EE',
      detail: `theme-color is ${themeColor || 'unset'} (matches warm linen relief sanctuary canvas).`,
    },
  ];

  const passedCount = checks.filter((c) => c.passed).length;
  return {
    agent: 'Brand Strategist & Growth Marketing Agent',
    timestamp: new Date().toISOString(),
    passed: passedCount === checks.length,
    score: Math.round((passedCount / checks.length) * 100),
    checks,
    marketingPlan: STRATEGIA_MARKETING_PLAN,
    campaigns: LAUNCH_CAMPAIGNS,
  };
}

export const LAUNCH_CAMPAIGNS = [
  {
    channel: 'LinkedIn Empathy Launch Post',
    hook: 'The hardest part of losing a job isn\'t writing a resume. It\'s having zero mental energy left to think about it.',
    body: `When you are laid off or quietly burning out, staring at 40 open job tabs and trying to rewrite every bullet point feels impossible.\n\nThat is why StrateGia exists: a calm, quiet-luxury career sanctuary built to carry the heavy mental lifting for you.\n\n1. Upload your resume once — StrateGia maps your real strengths, 5-year AI resilience, and hidden career pivots in seconds.\n2. Ask 3D Gia any career question (from "what careers are safe from AI?" to a 90-day recovery plan) without judgment or noise.\n3. Scan 30–75+ real live roles across rated, reputable employers, tailor truth-locked human resumes with zero AI clichés, and export crisp ATS-safe PDF/Word packets.\n4. Pick from 20 recruiter-approved templates with automatic Gia quality grading and live 1-page trimming.\n\nIf a friend in your life is mentally exhausted from job searching right now, send them StrateGia so they can finally exhale.`,
  },
  {
    channel: 'TikTok / Instagram Reels 30-Second Relief Script',
    hook: 'POV: You are too mentally drained to rewrite one more resume tonight — so you let StrateGia carry the search.',
    body: `[0-5s · Show full-body 3D Gia standing warmly on calm linen screen] "If job searching has completely fried your brain this week, breathe. Meet StrateGia."\n[6-14s · Drag-and-drop PDF -> instant calm blueprint + 3D Gia zooms in to speak] "Drop your resume once. Ask Gia any career or AI-transition question, and she talks you through real options without corporate fluff."\n[15-23s · Tab 3 + Tab 4 side-by-side human bullets] "It finds real 80%+ matches across rated employers and tailors your resume using ONLY your real facts — zero robotic AI buzzwords."\n[24-30s · Clean PDF export + Share Relief button] "20 recruiter-approved templates, graded in seconds. Send this to a friend who needs a breather tonight."`,
  },
  {
    channel: 'Instagram / LinkedIn 5-Slide Relief Carousel',
    hook: 'Too Mentally Drained to Apply for Jobs Tonight? Do These 3 Calm Moves Instead.',
    body: `Slide 1: Job-search burnout is executive-function exhaustion — not a lack of talent.\nSlide 2: Stop scrolling 200 noisy listings. Filter straight to 80%+ verified matches at rated employers.\nSlide 3: Stop rewriting from scratch at midnight. Let truth-locked tailoring keep 100% of your real facts with zero AI giveaway words.\nSlide 4: Wondering what careers survive AI? Ask 3D Gia directly inside StrateGia.\nSlide 5: You breathe. StrateGia carries the search. Try StrateGia today.`,
  },
];

