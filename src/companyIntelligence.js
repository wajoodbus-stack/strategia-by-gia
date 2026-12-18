// Employer Intelligence, Company Reputation Ratings & Anti-Concentration Diversity Engine
// 1. Rates every employer on 5 transparent quality markers:
//    Company Size & Stability, Work-Life Balance, Culture & Environment, Compensation & Benefits, Career Growth.
// 2. Prevents the Top 10 jobs from ever being dominated by one small or obscure company
//    (strictly 1 job max per company in the Top 10, max 2 total per company across the entire feed).
// 3. Gives established, reputable, healthy-culture employers appropriate weight while clearly flagging
//    small or unverified shops with a 1-click Glassdoor check link.

const EMPLOYER_BENCHMARKS = {
  // Enterprise Tech, AI & Cloud Leaders
  stripe: {
    sizeTier: 'Enterprise (8,000+)',
    sizeCategory: 'enterprise',
    headcount: '~8,000+ employees',
    stage: 'Late-Stage Private · Global Fintech Leader',
    overall: 4.3,
    workLifeBalance: 3.9,
    culture: 4.3,
    compBenefits: 4.7,
    careerGrowth: 4.4,
    reputationScore: 94,
    summary: 'Highly respected global fintech infrastructure leader with top-tier compensation, high-craft peers, and fast-paced execution.',
  },
  airbnb: {
    sizeTier: 'Public Enterprise (7,000+)',
    sizeCategory: 'enterprise',
    headcount: '~7,000+ employees',
    stage: 'Public (NASDAQ: ABNB)',
    overall: 4.4,
    workLifeBalance: 4.5,
    culture: 4.4,
    compBenefits: 4.6,
    careerGrowth: 4.2,
    reputationScore: 95,
    summary: 'Renowned "Live and Work Anywhere" flexibility, standout work-life balance, strong design/ops culture, and generous benefits.',
  },
  databricks: {
    sizeTier: 'Enterprise (7,500+)',
    sizeCategory: 'enterprise',
    headcount: '~7,500+ employees',
    stage: 'Late-Stage Enterprise · Data & AI Leader',
    overall: 4.3,
    workLifeBalance: 3.9,
    culture: 4.2,
    compBenefits: 4.6,
    careerGrowth: 4.5,
    reputationScore: 93,
    summary: 'High-growth enterprise data & AI leader offering strong career acceleration, top market pay, and enterprise-scale stability.',
  },
  anthropic: {
    sizeTier: 'Growth Leader (1,200+)',
    sizeCategory: 'established',
    headcount: '~1,200+ employees',
    stage: 'Frontier AI Safety Leader',
    overall: 4.5,
    workLifeBalance: 4.1,
    culture: 4.6,
    compBenefits: 4.8,
    careerGrowth: 4.7,
    reputationScore: 96,
    summary: 'Mission-driven frontier AI organization known for thoughtful, high-trust colleagues, strong ethics, and industry-leading benefits.',
  },
  openai: {
    sizeTier: 'Established Leader (3,500+)',
    sizeCategory: 'enterprise',
    headcount: '~3,500+ employees',
    stage: 'Global AI Category Leader',
    overall: 4.2,
    workLifeBalance: 3.6,
    culture: 4.2,
    compBenefits: 4.8,
    careerGrowth: 4.7,
    reputationScore: 93,
    summary: 'Category-defining AI leader with extraordinary career brand value and compensation; intense, high-velocity pace.',
  },
  cloudflare: {
    sizeTier: 'Public Enterprise (4,000+)',
    sizeCategory: 'enterprise',
    headcount: '~4,000+ employees',
    stage: 'Public (NYSE: NET)',
    overall: 4.1,
    workLifeBalance: 4.2,
    culture: 4.1,
    compBenefits: 4.2,
    careerGrowth: 4.2,
    reputationScore: 90,
    summary: 'Established public cloud & cybersecurity company with respected engineering/ops teams and healthy hybrid flexibility.',
  },
  datadog: {
    sizeTier: 'Public Enterprise (6,000+)',
    sizeCategory: 'enterprise',
    headcount: '~6,000+ employees',
    stage: 'Public (NASDAQ: DDOG)',
    overall: 4.2,
    workLifeBalance: 4.0,
    culture: 4.1,
    compBenefits: 4.5,
    careerGrowth: 4.4,
    reputationScore: 91,
    summary: 'Profitable public cloud observability leader with strong revenue stability, clear career ladders, and solid benefits.',
  },
  okta: {
    sizeTier: 'Public Enterprise (6,000+)',
    sizeCategory: 'enterprise',
    headcount: '~6,000+ employees',
    stage: 'Public (NASDAQ: OKTA)',
    overall: 4.1,
    workLifeBalance: 4.4,
    culture: 4.1,
    compBenefits: 4.3,
    careerGrowth: 4.0,
    reputationScore: 90,
    summary: 'Well-established identity security leader known for "Dynamic Work" flexibility, supportive teams, and steady work-life balance.',
  },
  zscaler: {
    sizeTier: 'Public Enterprise (7,500+)',
    sizeCategory: 'enterprise',
    headcount: '~7,500+ employees',
    stage: 'Public (NASDAQ: ZS)',
    overall: 4.1,
    workLifeBalance: 4.0,
    culture: 4.0,
    compBenefits: 4.3,
    careerGrowth: 4.2,
    reputationScore: 89,
    summary: 'Large public zero-trust cybersecurity leader with strong enterprise & public-sector footprint and solid compensation.',
  },
  gitlab: {
    sizeTier: 'Public Established (2,300+)',
    sizeCategory: 'established',
    headcount: '~2,300+ employees',
    stage: 'Public (NASDAQ: GTLB) · All-Remote Pioneer',
    overall: 4.3,
    workLifeBalance: 4.6,
    culture: 4.4,
    compBenefits: 4.2,
    careerGrowth: 4.1,
    reputationScore: 92,
    summary: 'Pioneering all-remote public company famous for transparent documentation, async autonomy, and standout work-life balance.',
  },
  figma: {
    sizeTier: 'Established Leader (1,600+)',
    sizeCategory: 'established',
    headcount: '~1,600+ employees',
    stage: 'Category-Leading Design Platform',
    overall: 4.3,
    workLifeBalance: 4.3,
    culture: 4.4,
    compBenefits: 4.5,
    careerGrowth: 4.3,
    reputationScore: 92,
    summary: 'Beloved product-led tech company praised for collaborative craft, empathetic leadership, and balanced work culture.',
  },
  asana: {
    sizeTier: 'Public Established (1,800+)',
    sizeCategory: 'established',
    headcount: '~1,800+ employees',
    stage: 'Public (NYSE: ASAN)',
    overall: 4.2,
    workLifeBalance: 4.4,
    culture: 4.3,
    compBenefits: 4.3,
    careerGrowth: 4.0,
    reputationScore: 89,
    summary: 'Public work-management platform recognized for mindful workplace culture, psychological safety, and strong employee wellbeing.',
  },
  dropbox: {
    sizeTier: 'Public Established (2,600+)',
    sizeCategory: 'enterprise',
    headcount: '~2,600+ employees',
    stage: 'Public (NASDAQ: DBX) · Virtual First',
    overall: 4.3,
    workLifeBalance: 4.7,
    culture: 4.3,
    compBenefits: 4.4,
    careerGrowth: 4.0,
    reputationScore: 92,
    summary: 'Virtual-First public tech company consistently top-ranked for remote work-life balance, autonomy, and calm engineering/ops teams.',
  },
  hubspot: {
    sizeTier: 'Public Enterprise (8,000+)',
    sizeCategory: 'enterprise',
    headcount: '~8,000+ employees',
    stage: 'Public (NYSE: HUBS)',
    overall: 4.5,
    workLifeBalance: 4.6,
    culture: 4.6,
    compBenefits: 4.4,
    careerGrowth: 4.3,
    reputationScore: 95,
    summary: 'Consistently ranked a Top Place to Work with flexible hybrid/remote options, empathetic leadership, and healthy balance.',
  },
  esri: {
    sizeTier: 'Enterprise (6,000+)',
    sizeCategory: 'enterprise',
    headcount: '~6,000+ employees',
    stage: 'Private Global Enterprise · GIS Leader',
    overall: 4.2,
    workLifeBalance: 4.5,
    culture: 4.2,
    compBenefits: 4.1,
    careerGrowth: 4.0,
    reputationScore: 91,
    summary: 'Decades-old debt-free global GIS enterprise prized for long-term job stability, respectful pace, and strong public-sector reputation.',
  },
  axon: {
    sizeTier: 'Public Enterprise (3,800+)',
    sizeCategory: 'enterprise',
    headcount: '~3,800+ employees',
    stage: 'Public (NASDAQ: AXON · S&P 500)',
    overall: 4.1,
    workLifeBalance: 3.9,
    culture: 4.1,
    compBenefits: 4.4,
    careerGrowth: 4.4,
    reputationScore: 90,
    summary: 'S&P 500 public safety technology leader with rapid expansion, strong equity upside, and major government/enterprise contracts.',
  },
  palantir: {
    sizeTier: 'Public Enterprise (4,000+)',
    sizeCategory: 'enterprise',
    headcount: '~4,000+ employees',
    stage: 'Public (NASDAQ: PLTR · S&P 500)',
    overall: 4.1,
    workLifeBalance: 3.6,
    culture: 4.0,
    compBenefits: 4.6,
    careerGrowth: 4.4,
    reputationScore: 90,
    summary: 'S&P 500 enterprise & defense AI platform with prestigious resume brand and high compensation; high-ownership fast pace.',
  },
  'anduril industries': {
    sizeTier: 'Enterprise Scale-Up (3,500+)',
    sizeCategory: 'enterprise',
    headcount: '~3,500+ employees',
    stage: 'Late-Stage Defense Tech Leader',
    overall: 4.2,
    workLifeBalance: 3.7,
    culture: 4.2,
    compBenefits: 4.5,
    careerGrowth: 4.5,
    reputationScore: 90,
    summary: 'High-momentum defense technology leader with strong federal contract backing and fast career growth; intense mission pace.',
  },
  'american institutes for research (air)': {
    sizeTier: 'Established Enterprise (2,000+)',
    sizeCategory: 'established',
    headcount: '~2,000+ employees',
    stage: 'Established Nonprofit Research Institute (Est. 1946)',
    overall: 4.2,
    workLifeBalance: 4.5,
    culture: 4.3,
    compBenefits: 4.1,
    careerGrowth: 4.0,
    reputationScore: 90,
    summary: 'Respected 80-year-old nonprofit research & federal consulting institute known for collegial teams and strong work-life balance.',
  },
  'rti international': {
    sizeTier: 'Enterprise (6,000+)',
    sizeCategory: 'enterprise',
    headcount: '~6,000+ employees',
    stage: 'Global Nonprofit Research Institute (Est. 1958)',
    overall: 4.3,
    workLifeBalance: 4.6,
    culture: 4.3,
    compBenefits: 4.1,
    careerGrowth: 4.1,
    reputationScore: 92,
    summary: 'Major global research & federal advisory institute praised for mission-driven culture, stability, and healthy work-life boundaries.',
  },
  rubrik: {
    sizeTier: 'Public Enterprise (3,200+)',
    sizeCategory: 'enterprise',
    headcount: '~3,200+ employees',
    stage: 'Public (NYSE: RBRK)',
    overall: 4.1,
    workLifeBalance: 4.0,
    culture: 4.1,
    compBenefits: 4.3,
    careerGrowth: 4.2,
    reputationScore: 88,
    summary: 'Public cloud data security company with strong enterprise traction, structured operations, and competitive pay.',
  },
  elastic: {
    sizeTier: 'Public Enterprise (3,500+)',
    sizeCategory: 'enterprise',
    headcount: '~3,500+ employees',
    stage: 'Public (NYSE: ESTC) · Distributed First',
    overall: 4.2,
    workLifeBalance: 4.5,
    culture: 4.2,
    compBenefits: 4.2,
    careerGrowth: 4.0,
    reputationScore: 90,
    summary: 'Distributed-first public search & AI company known for warm remote culture and strong work-life balance.',
  },
  mongodb: {
    sizeTier: 'Public Enterprise (5,500+)',
    sizeCategory: 'enterprise',
    headcount: '~5,500+ employees',
    stage: 'Public (NASDAQ: MDB)',
    overall: 4.2,
    workLifeBalance: 4.2,
    culture: 4.2,
    compBenefits: 4.4,
    careerGrowth: 4.3,
    reputationScore: 91,
    summary: 'Major public cloud database company with structured mentorship, solid benefits, and strong industry reputation.',
  },
  celonis: {
    sizeTier: 'Enterprise (3,000+)',
    sizeCategory: 'enterprise',
    headcount: '~3,000+ employees',
    stage: 'Global Process Intelligence Leader',
    overall: 4.0,
    workLifeBalance: 4.1,
    culture: 4.0,
    compBenefits: 4.1,
    careerGrowth: 4.1,
    reputationScore: 86,
    summary: 'Global enterprise SaaS leader with strong Fortune 500 client base and international career mobility.',
  },
  samsara: {
    sizeTier: 'Public Enterprise (3,300+)',
    sizeCategory: 'enterprise',
    headcount: '~3,300+ employees',
    stage: 'Public (NYSE: IOT)',
    overall: 4.2,
    workLifeBalance: 4.2,
    culture: 4.2,
    compBenefits: 4.4,
    careerGrowth: 4.3,
    reputationScore: 90,
    summary: 'Fast-growing public connected-operations enterprise with high employee satisfaction and strong benefits.',
  },
  smartsheet: {
    sizeTier: 'Enterprise (3,300+)',
    sizeCategory: 'enterprise',
    headcount: '~3,300+ employees',
    stage: 'Established Enterprise SaaS',
    overall: 4.1,
    workLifeBalance: 4.4,
    culture: 4.2,
    compBenefits: 4.1,
    careerGrowth: 4.0,
    reputationScore: 88,
    summary: 'Established enterprise work-management leader praised for friendly teams and healthy work-life balance.',
  },
  gusto: {
    sizeTier: 'Established (2,500+)',
    sizeCategory: 'enterprise',
    headcount: '~2,500+ employees',
    stage: 'Late-Stage People Platform',
    overall: 4.2,
    workLifeBalance: 4.4,
    culture: 4.3,
    compBenefits: 4.2,
    careerGrowth: 4.1,
    reputationScore: 89,
    summary: 'People-first payroll & HR platform known for warm, inclusive team environment and supportive benefits.',
  },
  notion: {
    sizeTier: 'Scale-Up Leader (900+)',
    sizeCategory: 'established',
    headcount: '~900+ employees',
    stage: 'Category-Leading Productivity Platform',
    overall: 4.3,
    workLifeBalance: 4.1,
    culture: 4.3,
    compBenefits: 4.5,
    careerGrowth: 4.4,
    reputationScore: 91,
    summary: 'High-craft productivity brand with strong product reputation, generous pay, and collaborative teams.',
  },
  duolingo: {
    sizeTier: 'Public Established (900+)',
    sizeCategory: 'established',
    headcount: '~900+ employees',
    stage: 'Public (NASDAQ: DUOL)',
    overall: 4.4,
    workLifeBalance: 4.5,
    culture: 4.5,
    compBenefits: 4.5,
    careerGrowth: 4.3,
    reputationScore: 93,
    summary: 'Profitable public consumer tech leader widely celebrated for joyful culture, strong work-life balance, and generous perks.',
  },
  pinterest: {
    sizeTier: 'Public Enterprise (4,500+)',
    sizeCategory: 'enterprise',
    headcount: '~4,500+ employees',
    stage: 'Public (NYSE: PINS)',
    overall: 4.2,
    workLifeBalance: 4.5,
    culture: 4.2,
    compBenefits: 4.4,
    careerGrowth: 4.0,
    reputationScore: 91,
    summary: 'Public consumer platform with PinFlex remote-friendly policy, calm workplace norms, and strong compensation.',
  },
  reddit: {
    sizeTier: 'Public Established (2,200+)',
    sizeCategory: 'established',
    headcount: '~2,200+ employees',
    stage: 'Public (NYSE: RDDT)',
    overall: 4.1,
    workLifeBalance: 4.3,
    culture: 4.1,
    compBenefits: 4.4,
    careerGrowth: 4.2,
    reputationScore: 89,
    summary: 'Public media & tech platform offering flexible location policies and competitive total compensation.',
  },
  coinbase: {
    sizeTier: 'Public Enterprise (3,700+)',
    sizeCategory: 'enterprise',
    headcount: '~3,700+ employees',
    stage: 'Public (NASDAQ: COIN) · Remote-First',
    overall: 3.9,
    workLifeBalance: 3.8,
    culture: 3.8,
    compBenefits: 4.5,
    careerGrowth: 4.2,
    reputationScore: 86,
    summary: 'Remote-first public fintech company offering high compensation and clear expectations; fast-paced performance culture.',
  },
  affirm: {
    sizeTier: 'Public Established (2,200+)',
    sizeCategory: 'established',
    headcount: '~2,200+ employees',
    stage: 'Public (NASDAQ: AFRM) · Remote-First',
    overall: 4.2,
    workLifeBalance: 4.5,
    culture: 4.3,
    compBenefits: 4.4,
    careerGrowth: 4.1,
    reputationScore: 90,
    summary: 'Remote-first public fintech leader praised for respectful boundaries, transparent leadership, and balanced pace.',
  },
  sofi: {
    sizeTier: 'Public Enterprise (5,000+)',
    sizeCategory: 'enterprise',
    headcount: '~5,000+ employees',
    stage: 'Public (NASDAQ: SOFI)',
    overall: 4.0,
    workLifeBalance: 4.0,
    culture: 4.0,
    compBenefits: 4.2,
    careerGrowth: 4.1,
    reputationScore: 87,
    summary: 'Large public digital bank & fintech platform with broad career tracks and structured benefits.',
  },
  chime: {
    sizeTier: 'Established (1,600+)',
    sizeCategory: 'established',
    headcount: '~1,600+ employees',
    stage: 'Consumer Fintech Leader',
    overall: 4.1,
    workLifeBalance: 4.3,
    culture: 4.2,
    compBenefits: 4.3,
    careerGrowth: 4.1,
    reputationScore: 88,
    summary: 'Well-known consumer fintech with supportive cross-functional culture and competitive benefits.',
  },
  brex: {
    sizeTier: 'Established (1,300+)',
    sizeCategory: 'established',
    headcount: '~1,300+ employees',
    stage: 'Late-Stage Fintech',
    overall: 4.1,
    workLifeBalance: 4.0,
    culture: 4.1,
    compBenefits: 4.4,
    careerGrowth: 4.2,
    reputationScore: 87,
    summary: 'Prominent corporate finance platform offering strong comp, modern tooling, and high-growth exposure.',
  },
  ramp: {
    sizeTier: 'Scale-Up Leader (1,200+)',
    sizeCategory: 'established',
    headcount: '~1,200+ employees',
    stage: 'High-Growth Fintech Leader',
    overall: 4.3,
    workLifeBalance: 3.7,
    culture: 4.3,
    compBenefits: 4.6,
    careerGrowth: 4.6,
    reputationScore: 90,
    summary: 'Fastest-growing modern finance platform with high-caliber peers and equity upside; fast-moving execution pace.',
  },
  'scale ai': {
    sizeTier: 'Established (1,200+)',
    sizeCategory: 'established',
    headcount: '~1,200+ employees',
    stage: 'Enterprise AI Data Leader',
    overall: 3.9,
    workLifeBalance: 3.4,
    culture: 3.8,
    compBenefits: 4.4,
    careerGrowth: 4.4,
    reputationScore: 85,
    summary: 'Major enterprise & federal AI infrastructure vendor with strong resume prestige; notably fast-paced environment.',
  },
  'veeva systems': {
    sizeTier: 'Public Enterprise (7,200+)',
    sizeCategory: 'enterprise',
    headcount: '~7,200+ employees',
    stage: 'Public (NYSE: VEEV) · Life Sciences Cloud Leader',
    overall: 4.2,
    workLifeBalance: 4.5,
    culture: 4.2,
    compBenefits: 4.2,
    careerGrowth: 4.1,
    reputationScore: 92,
    summary: 'Profitable public life-sciences & clinical cloud enterprise known for Work Anywhere flexibility and calm stability.',
  },
  'flatiron health': {
    sizeTier: 'Established (1,200+)',
    sizeCategory: 'established',
    headcount: '~1,200+ employees',
    stage: 'Roche Subsidiary · Oncology Health-Tech',
    overall: 4.2,
    workLifeBalance: 4.4,
    culture: 4.3,
    compBenefits: 4.3,
    careerGrowth: 4.1,
    reputationScore: 91,
    summary: 'Backed by Roche; mission-driven oncology health-tech leader praised for empathy, stability, and healthy balance.',
  },
  natera: {
    sizeTier: 'Public Enterprise (4,000+)',
    sizeCategory: 'enterprise',
    headcount: '~4,000+ employees',
    stage: 'Public (NASDAQ: NTRA)',
    overall: 4.0,
    workLifeBalance: 4.1,
    culture: 4.0,
    compBenefits: 4.2,
    careerGrowth: 4.1,
    reputationScore: 88,
    summary: 'Large public diagnostics & biotech leader with rapid clinical adoption and broad healthcare operations teams.',
  },
  'included health': {
    sizeTier: 'Established (2,500+)',
    sizeCategory: 'enterprise',
    headcount: '~2,500+ employees',
    stage: 'Healthcare Navigation Leader',
    overall: 4.0,
    workLifeBalance: 4.2,
    culture: 4.1,
    compBenefits: 4.1,
    careerGrowth: 4.0,
    reputationScore: 87,
    summary: 'Established virtual care & healthcare navigation company serving major Fortune 500 employers.',
  },
  'maven clinic': {
    sizeTier: 'Growth Scale-Up (900+)',
    sizeCategory: 'established',
    headcount: '~900+ employees',
    stage: 'Digital Health Leader',
    overall: 4.2,
    workLifeBalance: 4.3,
    culture: 4.3,
    compBenefits: 4.2,
    careerGrowth: 4.2,
    reputationScore: 88,
    summary: 'Well-funded women & family digital health leader known for compassionate culture and strong parental/health benefits.',
  },
  coursera: {
    sizeTier: 'Public Established (1,300+)',
    sizeCategory: 'established',
    headcount: '~1,300+ employees',
    stage: 'Public (NYSE: COUR)',
    overall: 4.1,
    workLifeBalance: 4.4,
    culture: 4.2,
    compBenefits: 4.1,
    careerGrowth: 4.0,
    reputationScore: 88,
    summary: 'Public global learning platform known for mission-focused teams, remote flexibility, and respectful work-life balance.',
  },
  'khan academy': {
    sizeTier: 'Established Nonprofit (450+)',
    sizeCategory: 'midsize',
    headcount: '~450+ employees',
    stage: 'Global Education Nonprofit',
    overall: 4.4,
    workLifeBalance: 4.6,
    culture: 4.5,
    compBenefits: 4.0,
    careerGrowth: 4.0,
    reputationScore: 91,
    summary: 'Globally beloved education nonprofit celebrated for kindness, remote flexibility, and sustainable pace.',
  },
  instacart: {
    sizeTier: 'Public Enterprise (3,400+)',
    sizeCategory: 'enterprise',
    headcount: '~3,400+ employees',
    stage: 'Public (NASDAQ: CART)',
    overall: 4.0,
    workLifeBalance: 4.2,
    culture: 4.0,
    compBenefits: 4.3,
    careerGrowth: 4.1,
    reputationScore: 88,
    summary: 'Public Flex-First consumer & retail tech leader with established teams and solid benefits.',
  },
  flexport: {
    sizeTier: 'Enterprise (2,800+)',
    sizeCategory: 'enterprise',
    headcount: '~2,800+ employees',
    stage: 'Global Supply Chain Tech Leader',
    overall: 3.9,
    workLifeBalance: 3.9,
    culture: 3.9,
    compBenefits: 4.1,
    careerGrowth: 4.1,
    reputationScore: 85,
    summary: 'Well-known global logistics technology platform with large enterprise operations scope.',
  },
  spacex: {
    sizeTier: 'Enterprise (13,000+)',
    sizeCategory: 'enterprise',
    headcount: '~13,000+ employees',
    stage: 'Aerospace Leader',
    overall: 4.1,
    workLifeBalance: 2.9,
    culture: 4.0,
    compBenefits: 4.2,
    careerGrowth: 4.6,
    reputationScore: 88,
    summary: 'Iconic aerospace leader with unmatched resume weight; widely known for very demanding hours and lower work-life balance.',
  },
  'planet labs': {
    sizeTier: 'Public Mid-Size (850+)',
    sizeCategory: 'established',
    headcount: '~850+ employees',
    stage: 'Public (NYSE: PL)',
    overall: 4.0,
    workLifeBalance: 4.3,
    culture: 4.2,
    compBenefits: 4.0,
    careerGrowth: 4.0,
    reputationScore: 85,
    summary: 'Public Earth-observation & geospatial company serving federal and enterprise clients with positive mission culture.',
  },
  // Smaller / Boutique Shops explicitly marked so users have full transparency!
  'nava public benefit corp': {
    sizeTier: 'Small / Boutique (~220)',
    sizeCategory: 'midsize',
    headcount: '~220 employees',
    stage: 'Public Benefit Corp (Civic Tech)',
    overall: 4.1,
    workLifeBalance: 4.3,
    culture: 4.2,
    compBenefits: 4.0,
    careerGrowth: 3.8,
    reputationScore: 76,
    summary: 'Smaller mission-driven civic tech firm (~220 staff) focused on federal/state digital services; thoughtful culture, smaller org scale.',
  },
  oddball: {
    sizeTier: 'Small Agency (~110)',
    sizeCategory: 'small',
    headcount: '~110 employees',
    stage: 'Small Federal Digital Contractor',
    overall: 4.0,
    workLifeBalance: 4.2,
    culture: 4.0,
    compBenefits: 3.9,
    careerGrowth: 3.6,
    reputationScore: 68,
    summary: 'Small boutique federal contractor (~110 staff); remote-friendly, though smaller brand scale and fewer internal promotion ladders.',
  },
  sierra: {
    sizeTier: 'Growth Startup (~280)',
    sizeCategory: 'midsize',
    headcount: '~280 employees',
    stage: 'High-Profile Enterprise AI Startup',
    overall: 4.2,
    workLifeBalance: 3.7,
    culture: 4.2,
    compBenefits: 4.5,
    careerGrowth: 4.5,
    reputationScore: 82,
    summary: 'Well-backed enterprise AI agent company led by seasoned execs; high upside with fast startup pace.',
  },
  saronic: {
    sizeTier: 'Growth Startup (~350)',
    sizeCategory: 'midsize',
    headcount: '~350 employees',
    stage: 'Growth Defense Tech Startup',
    overall: 4.1,
    workLifeBalance: 3.6,
    culture: 4.0,
    compBenefits: 4.3,
    careerGrowth: 4.3,
    reputationScore: 79,
    summary: 'Fast-growing maritime defense startup with strong funding; startup-speed hours and evolving internal structure.',
  },
  vanta: {
    sizeTier: 'Scale-Up (900+)',
    sizeCategory: 'established',
    headcount: '~900+ employees',
    stage: 'Late-Stage Security & Compliance Leader',
    overall: 4.2,
    workLifeBalance: 4.2,
    culture: 4.2,
    compBenefits: 4.3,
    careerGrowth: 4.3,
    reputationScore: 88,
    summary: 'Category leader in automated security compliance with solid leadership, remote-friendly culture, and steady growth.',
  },
  // Additional Major Fortune 500 / Household Names for pasted jobs or JSearch results
  google: { sizeTier: 'Enterprise (180,000+)', sizeCategory: 'enterprise', headcount: '180,000+ employees', stage: 'Public (NASDAQ: GOOGL)', overall: 4.4, workLifeBalance: 4.4, culture: 4.3, compBenefits: 4.7, careerGrowth: 4.3, reputationScore: 97, summary: 'Global Fortune 10 leader with top benefits, strong stability, and worldwide resume recognition.' },
  microsoft: { sizeTier: 'Enterprise (220,000+)', sizeCategory: 'enterprise', headcount: '220,000+ employees', stage: 'Public (NASDAQ: MSFT)', overall: 4.4, workLifeBalance: 4.4, culture: 4.4, compBenefits: 4.5, careerGrowth: 4.3, reputationScore: 97, summary: 'Global enterprise leader widely praised for mature management, hybrid flexibility, and strong benefits.' },
  salesforce: { sizeTier: 'Enterprise (72,000+)', sizeCategory: 'enterprise', headcount: '72,000+ employees', stage: 'Public (NYSE: CRM)', overall: 4.3, workLifeBalance: 4.3, culture: 4.3, compBenefits: 4.5, careerGrowth: 4.2, reputationScore: 94, summary: 'Global SaaS enterprise with mature career ladders, strong benefits, and respected brand.' },
  adobe: { sizeTier: 'Enterprise (30,000+)', sizeCategory: 'enterprise', headcount: '30,000+ employees', stage: 'Public (NASDAQ: ADBE)', overall: 4.4, workLifeBalance: 4.5, culture: 4.4, compBenefits: 4.5, careerGrowth: 4.2, reputationScore: 95, summary: 'Consistently top-rated public enterprise for work-life balance, supportive culture, and longevity.' },
  servicenow: { sizeTier: 'Enterprise (24,000+)', sizeCategory: 'enterprise', headcount: '24,000+ employees', stage: 'Public (NYSE: NOW)', overall: 4.3, workLifeBalance: 4.3, culture: 4.3, compBenefits: 4.4, careerGrowth: 4.3, reputationScore: 94, summary: 'Fast-growing Fortune 500 enterprise cloud leader with high employee satisfaction and strong public-sector & enterprise stability.' },
  'booz allen hamilton': { sizeTier: 'Enterprise (35,000+)', sizeCategory: 'enterprise', headcount: '35,000+ employees', stage: 'Public (NYSE: BAH)', overall: 4.2, workLifeBalance: 4.3, culture: 4.2, compBenefits: 4.1, careerGrowth: 4.2, reputationScore: 92, summary: 'Premier federal consulting & technology enterprise with structured training, stability, and respected work-life balance.' },
  leidos: { sizeTier: 'Enterprise (47,000+)', sizeCategory: 'enterprise', headcount: '47,000+ employees', stage: 'Public (NYSE: LDOS · Fortune 500)', overall: 4.1, workLifeBalance: 4.3, culture: 4.0, compBenefits: 4.1, careerGrowth: 4.0, reputationScore: 91, summary: 'Fortune 500 federal & health enterprise offering long-term contract stability and strong benefits.' },
  deloitte: { sizeTier: 'Enterprise (450,000+)', sizeCategory: 'enterprise', headcount: '450,000+ globally', stage: 'Big Four Advisory', overall: 4.1, workLifeBalance: 3.6, culture: 4.1, compBenefits: 4.1, careerGrowth: 4.4, reputationScore: 92, summary: 'Global Big Four brand with exceptional resume value and broad client exposure; consulting hours vary by project.' },
  accenture: { sizeTier: 'Enterprise (750,000+)', sizeCategory: 'enterprise', headcount: '750,000+ globally', stage: 'Public (NYSE: ACN)', overall: 4.1, workLifeBalance: 4.0, culture: 4.1, compBenefits: 4.0, careerGrowth: 4.2, reputationScore: 91, summary: 'Global enterprise consulting giant with structured career paths and extensive federal/commercial reach.' },
  snowflake: { sizeTier: 'Public Enterprise (7,500+)', sizeCategory: 'enterprise', headcount: '7,500+ employees', stage: 'Public (NYSE: SNOW)', overall: 4.2, workLifeBalance: 3.9, culture: 4.1, compBenefits: 4.5, careerGrowth: 4.3, reputationScore: 93, summary: 'Public enterprise cloud data leader with top-tier compensation, strong stability, and high brand prestige.' },
  doordash: { sizeTier: 'Public Enterprise (21,000+)', sizeCategory: 'enterprise', headcount: '21,000+ employees', stage: 'Public (NASDAQ: DASH)', overall: 4.1, workLifeBalance: 3.7, culture: 4.0, compBenefits: 4.4, careerGrowth: 4.2, reputationScore: 90, summary: 'Fortune 500 consumer logistics & commerce leader with strong comp, analytical rigor, and fast execution.' },
  'doordash usa': { sizeTier: 'Public Enterprise (21,000+)', sizeCategory: 'enterprise', headcount: '21,000+ employees', stage: 'Public (NASDAQ: DASH)', overall: 4.1, workLifeBalance: 3.7, culture: 4.0, compBenefits: 4.4, careerGrowth: 4.2, reputationScore: 90, summary: 'Fortune 500 consumer logistics & commerce leader with strong comp, analytical rigor, and fast execution.' },
  block: { sizeTier: 'Public Enterprise (12,000+)', sizeCategory: 'enterprise', headcount: '12,000+ employees', stage: 'Public (NYSE: XYZ · Square / Cash App)', overall: 4.1, workLifeBalance: 4.3, culture: 4.1, compBenefits: 4.4, careerGrowth: 4.0, reputationScore: 91, summary: 'Public fintech leader (Square, Cash App) widely praised for distributed remote flexibility and strong benefits.' },
  waymo: { sizeTier: 'Enterprise Leader (3,000+ · Alphabet)', sizeCategory: 'enterprise', headcount: '3,000+ employees', stage: 'Alphabet Autonomous Mobility Leader', overall: 4.3, workLifeBalance: 4.2, culture: 4.2, compBenefits: 4.7, careerGrowth: 4.2, reputationScore: 95, summary: 'Alphabet-backed autonomous driving pioneer with Google-tier benefits, mission rigor, and strong stability.' },
  zoox: { sizeTier: 'Enterprise (2,500+ · Amazon)', sizeCategory: 'enterprise', headcount: '2,500+ employees', stage: 'Amazon Autonomous Subsidiary', overall: 4.1, workLifeBalance: 3.9, culture: 4.1, compBenefits: 4.4, careerGrowth: 4.2, reputationScore: 90, summary: 'Amazon-backed autonomous mobility innovator combining deep engineering scale with structured benefits.' },
  'pure storage': { sizeTier: 'Public Enterprise (5,600+)', sizeCategory: 'enterprise', headcount: '5,600+ employees', stage: 'Public (NYSE: PSTG)', overall: 4.3, workLifeBalance: 4.3, culture: 4.3, compBenefits: 4.4, careerGrowth: 4.2, reputationScore: 92, summary: 'Highly rated public enterprise data-storage leader praised for healthy balance, strong leadership, and public-sector stability.' },
  everpure: { sizeTier: 'Public Enterprise (5,600+ · Pure Storage)', sizeCategory: 'enterprise', headcount: '5,600+ employees', stage: 'Public (NYSE: PSTG)', overall: 4.3, workLifeBalance: 4.3, culture: 4.3, compBenefits: 4.4, careerGrowth: 4.2, reputationScore: 92, summary: 'Public enterprise data-platform leader (Pure Storage) praised for healthy balance, strong leadership, and enterprise stability.' },
  appian: { sizeTier: 'Public Enterprise (2,300+)', sizeCategory: 'enterprise', headcount: '2,300+ employees', stage: 'Public (NASDAQ: APPN · McLean, VA)', overall: 4.2, workLifeBalance: 4.2, culture: 4.2, compBenefits: 4.1, careerGrowth: 4.2, reputationScore: 90, summary: 'Northern Virginia public enterprise software leader with major federal & commercial footprint and collaborative culture.' },
  lyft: { sizeTier: 'Public Enterprise (3,000+)', sizeCategory: 'enterprise', headcount: '3,000+ employees', stage: 'Public (NASDAQ: LYFT)', overall: 4.0, workLifeBalance: 4.0, culture: 4.0, compBenefits: 4.3, careerGrowth: 3.9, reputationScore: 88, summary: 'Public mobility technology brand with collaborative product/ops teams and flexible hybrid options.' },
  coinbase: { sizeTier: 'Public Enterprise (3,700+)', sizeCategory: 'enterprise', headcount: '3,700+ employees', stage: 'Public (NASDAQ: COIN)', overall: 4.0, workLifeBalance: 3.7, culture: 3.9, compBenefits: 4.5, careerGrowth: 4.2, reputationScore: 88, summary: 'Remote-first public fintech leader offering top-of-market compensation and high-ownership pace.' },
  plaid: { sizeTier: 'Established Leader (1,200+)', sizeCategory: 'established', headcount: '1,200+ employees', stage: 'Late-Stage Fintech Infrastructure', overall: 4.2, workLifeBalance: 4.1, culture: 4.2, compBenefits: 4.5, careerGrowth: 4.2, reputationScore: 90, summary: 'Category-defining financial data network praised for thoughtful engineering/ops culture and strong compensation.' },
  abbvie: { sizeTier: 'Fortune 100 Enterprise (50,000+)', sizeCategory: 'enterprise', headcount: '50,000+ employees', stage: 'Public (NYSE: ABBV)', overall: 4.3, workLifeBalance: 4.3, culture: 4.2, compBenefits: 4.5, careerGrowth: 4.1, reputationScore: 95, summary: 'Global Fortune 100 biopharma leader consistently recognized for strong benefits, stability, and work-life balance.' },
  experian: { sizeTier: 'Public Enterprise (22,000+)', sizeCategory: 'enterprise', headcount: '22,000+ employees', stage: 'Public (LSE: EXPN · Global)', overall: 4.2, workLifeBalance: 4.4, culture: 4.2, compBenefits: 4.1, careerGrowth: 4.0, reputationScore: 91, summary: 'Global data and analytics enterprise recognized as a Great Place to Work with mature hybrid/remote flexibility.' },
  bosch: { sizeTier: 'Global Enterprise (400,000+)', sizeCategory: 'enterprise', headcount: '400,000+ globally', stage: 'Global Industrial & Tech Leader', overall: 4.2, workLifeBalance: 4.4, culture: 4.2, compBenefits: 4.2, careerGrowth: 4.0, reputationScore: 93, summary: 'Global engineering and technology powerhouse known for job stability, respectful boundaries, and strong benefits.' },
  pagerduty: { sizeTier: 'Public Established (1,100+)', sizeCategory: 'established', headcount: '1,100+ employees', stage: 'Public (NYSE: PD)', overall: 4.1, workLifeBalance: 4.3, culture: 4.2, compBenefits: 4.2, careerGrowth: 4.0, reputationScore: 88, summary: 'Public digital operations leader recognized for inclusive culture and healthy remote/hybrid balance.' },
  braze: { sizeTier: 'Public Established (1,600+)', sizeCategory: 'established', headcount: '1,600+ employees', stage: 'Public (NASDAQ: BRZE)', overall: 4.2, workLifeBalance: 4.2, culture: 4.3, compBenefits: 4.3, careerGrowth: 4.2, reputationScore: 89, summary: 'Public customer engagement SaaS leader praised for supportive managers and transparent culture.' },
  toast: { sizeTier: 'Public Enterprise (5,500+)', sizeCategory: 'enterprise', headcount: '5,500+ employees', stage: 'Public (NYSE: TOST)', overall: 4.1, workLifeBalance: 4.1, culture: 4.1, compBenefits: 4.2, careerGrowth: 4.1, reputationScore: 89, summary: 'Public hospitality technology leader with strong commercial growth and remote-friendly corporate teams.' },
  netskope: { sizeTier: 'Established Enterprise (2,800+)', sizeCategory: 'enterprise', headcount: '2,800+ employees', stage: 'Late-Stage Cybersecurity Leader', overall: 4.2, workLifeBalance: 4.2, culture: 4.2, compBenefits: 4.3, careerGrowth: 4.2, reputationScore: 90, summary: 'Major cloud security leader with strong enterprise adoption, remote flexibility, and solid leadership.' },
  chainguard: { sizeTier: 'Growth Scale-Up (~450+)', sizeCategory: 'established', headcount: '~450+ employees', stage: 'Series C/D Security Leader', overall: 4.4, workLifeBalance: 4.3, culture: 4.4, compBenefits: 4.5, careerGrowth: 4.5, reputationScore: 89, summary: 'Fast-rising remote-first software supply chain security leader backed by top investors and federal adoption.' },
  'defense unicorns': { sizeTier: 'Growth Defense Tech (~250+)', sizeCategory: 'midsize', headcount: '~250+ employees', stage: 'Series B National Security SaaS', overall: 4.3, workLifeBalance: 4.2, culture: 4.3, compBenefits: 4.4, careerGrowth: 4.4, reputationScore: 85, summary: 'Remote-first defense software company known for modern engineering culture and strong federal mission alignment.' },
  'vannevar labs': { sizeTier: 'Growth Defense AI (~220+)', sizeCategory: 'midsize', headcount: '~220+ employees', stage: 'Series B Defense AI', overall: 4.2, workLifeBalance: 3.9, culture: 4.2, compBenefits: 4.4, careerGrowth: 4.4, reputationScore: 84, summary: 'Well-funded defense intelligence AI company with high-impact public-sector programs and strong comp.' },
  coupa: { sizeTier: 'Enterprise (3,300+)', sizeCategory: 'enterprise', headcount: '3,300+ employees', stage: 'Enterprise Spend Management Leader', overall: 4.1, workLifeBalance: 4.1, culture: 4.1, compBenefits: 4.2, careerGrowth: 4.0, reputationScore: 88, summary: 'Established enterprise spend-management SaaS leader with global Fortune 500 customer base.' },
  verkada: { sizeTier: 'Enterprise Scale-Up (2,000+)', sizeCategory: 'enterprise', headcount: '2,000+ employees', stage: 'Late-Stage Enterprise Security', overall: 4.0, workLifeBalance: 3.6, culture: 3.9, compBenefits: 4.4, careerGrowth: 4.3, reputationScore: 86, summary: 'Fast-growing enterprise physical-security platform with strong compensation and high-velocity execution.' },
  chime: { sizeTier: 'Established Fintech (1,500+)', sizeCategory: 'established', headcount: '1,500+ employees', stage: 'Late-Stage Consumer Fintech', overall: 4.1, workLifeBalance: 4.1, culture: 4.1, compBenefits: 4.4, careerGrowth: 4.1, reputationScore: 88, summary: 'Leading US consumer fintech brand offering solid benefits, structured product/ops teams, and hybrid flexibility.' },
  instacart: { sizeTier: 'Public Enterprise (3,300+)', sizeCategory: 'enterprise', headcount: '3,300+ employees', stage: 'Public (NASDAQ: CART)', overall: 4.1, workLifeBalance: 4.2, culture: 4.1, compBenefits: 4.4, careerGrowth: 4.1, reputationScore: 90, summary: 'Public remote-first grocery & retail tech leader praised for flexible remote policy and strong benefits.' },
  clear: { sizeTier: 'Public Established (3,500+)', sizeCategory: 'enterprise', headcount: '3,500+ employees', stage: 'Public (NYSE: YOU)', overall: 4.0, workLifeBalance: 3.9, culture: 4.0, compBenefits: 4.1, careerGrowth: 4.1, reputationScore: 86, summary: 'Public secure-identity leader expanding across airports, healthcare, and enterprise security.' },
  'northstar digital': { sizeTier: 'Mid-Size Demo (~650)', sizeCategory: 'midsize', headcount: '~650 employees', stage: 'Sample Demo Company', overall: 4.2, workLifeBalance: 4.4, culture: 4.3, compBenefits: 4.2, careerGrowth: 4.1, reputationScore: 84, summary: 'Sample profile demonstration employer — upload your resume & click "Refresh Live Employer Jobs" to see real rated employers.' },
  'clearview cloud': { sizeTier: 'Mid-Size Demo (~800)', sizeCategory: 'midsize', headcount: '~800 employees', stage: 'Sample Demo Company', overall: 4.3, workLifeBalance: 4.5, culture: 4.3, compBenefits: 4.2, careerGrowth: 4.2, reputationScore: 85, summary: 'Sample profile demonstration employer — upload your resume & click "Refresh Live Employer Jobs" to see real rated employers.' },
  'meridian fintech': { sizeTier: 'Mid-Size Demo (~1,100)', sizeCategory: 'established', headcount: '~1,100 employees', stage: 'Sample Demo Company', overall: 4.1, workLifeBalance: 4.2, culture: 4.1, compBenefits: 4.3, careerGrowth: 4.2, reputationScore: 84, summary: 'Sample profile demonstration employer — upload your resume & click "Refresh Live Employer Jobs" to see real rated employers.' },
};

export function normalizeCompanyKey(name = '') {
  return String(name || '')
    .toLowerCase()
    .replace(/\b(inc\.?|llc|ltd\.?|corp\.?|corporation|co\.?|technologies|systems|solutions)\b/g, '')
    .replace(/[^a-z0-9\s()&-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function getCompanyIntelligence(companyName = '', job = null) {
  const rawName = String(companyName || job?.company || 'Employer').trim();
  const exactLow = rawName.toLowerCase().trim();
  const normKey = normalizeCompanyKey(rawName);
  const glassdoorUrl = `https://www.glassdoor.com/Search/results.htm?keyword=${encodeURIComponent(rawName)}`;

  const match =
    EMPLOYER_BENCHMARKS[exactLow] ||
    EMPLOYER_BENCHMARKS[normKey] ||
    Object.entries(EMPLOYER_BENCHMARKS).find(([k]) => exactLow.includes(k) || (normKey.length >= 4 && k.includes(normKey)))?.[1];

  if (match) {
    const tierGrade =
      match.reputationScore >= 90 ? 'Top-Rated Established' : match.reputationScore >= 82 ? 'Well-Regarded Growth' : match.reputationScore >= 74 ? 'Mid-Size / Niche' : 'Small Shop';
    return {
      ...match,
      tierGrade,
      verifiedBenchmark: true,
      isSmallOrUnverified: match.sizeCategory === 'small',
      glassdoorUrl,
    };
  }

  // Transparent heuristic for unlisted or smaller companies (e.g., Remotive startups or custom pasted JDs)
  const desc = `${rawName} ${job?.description || ''}`.toLowerCase();
  const looksLarge = /\b(fortune 500|s&p 500|publicly traded|global leader|university|medical center|health system|hospital|bank|insurance|government|federal|county of|city of|state of|institute)\b/i.test(desc);
  const looksMid = /\b(series [cd]|500\+ employees|1,000\+ employees|established|nationwide)\b/i.test(desc);

  if (looksLarge) {
    return {
      sizeTier: 'Established Org (Est. 1,000+)',
      sizeCategory: 'established',
      headcount: 'Est. 1,000+ employees',
      stage: 'Established Organization · Verify on Glassdoor',
      overall: 3.9,
      workLifeBalance: 4.0,
      culture: 3.9,
      compBenefits: 3.9,
      careerGrowth: 3.9,
      reputationScore: 80,
      tierGrade: 'Established (Verify Reviews)',
      verifiedBenchmark: false,
      isSmallOrUnverified: false,
      summary: 'Appears to be an established organization based on posting signals. Click Glassdoor below to check recent employee reviews for this specific team.',
      glassdoorUrl,
    };
  }

  if (looksMid) {
    return {
      sizeTier: 'Mid-Size (Est. 200–800)',
      sizeCategory: 'midsize',
      headcount: 'Est. 200–800 employees',
      stage: 'Growth / Mid-Size · Unverified Benchmark',
      overall: 3.7,
      workLifeBalance: 3.7,
      culture: 3.7,
      compBenefits: 3.8,
      careerGrowth: 3.8,
      reputationScore: 73,
      tierGrade: 'Mid-Size (Check Reviews)',
      verifiedBenchmark: false,
      isSmallOrUnverified: false,
      summary: 'Mid-size or growth-stage employer not yet in our curated index. Check Glassdoor reviews for team stability and work-life balance before investing heavy prep.',
      glassdoorUrl,
    };
  }

  return {
    sizeTier: 'Small / Early-Stage (<200)',
    sizeCategory: 'small',
    headcount: 'Small or unverified size',
    stage: 'Small / Boutique · Verify Before Applying',
    overall: 3.4,
    workLifeBalance: 3.5,
    culture: 3.5,
    compBenefits: 3.4,
    careerGrowth: 3.4,
    reputationScore: 62,
    tierGrade: 'Small / Unverified',
    verifiedBenchmark: false,
    isSmallOrUnverified: true,
    summary: 'Smaller or lesser-known employer — fewer public stability signals. Check Glassdoor & LinkedIn headcount before spending energy tailoring.',
    glassdoorUrl,
  };
}

// Strict Company Diversity + Reputation-Balanced Ranking Engine
// Guarantees:
// 1. Top 10 slots contain 10 DIFFERENT companies (NEVER 2 or 3 from the same company at the top!)
// 2. Established, reputable employers rank above obscure small shops at comparable match scores
// 3. No single company takes more than `maxPerCompanyTotal` (default 2) slots across the entire feed
export function diversifyAndRankJobs(jobs = [], { uniqueTopN = 10, maxPerCompanyTotal = 2 } = {}) {
  if (!Array.isArray(jobs) || !jobs.length) return [];

  // Attach companyIntel and compute balanced rankScore
  const enriched = jobs.map((j) => {
    const companyIntel = j.companyIntel || getCompanyIntelligence(j.company, j);
    const matchScore = Number(j.score) || 0;
    const repScore = Number(companyIntel.reputationScore) || 70;
    // Small unverified shops get a gentle -6 tie-break nudge so reputable established employers shine at the top
    const smallPenalty = companyIntel.isSmallOrUnverified ? 6 : 0;
    const directBonus = j.verifiedDirect ? 2.5 : 0;
    const combinedRank = matchScore * 0.84 + repScore * 0.16 + directBonus - smallPenalty;
    return {
      ...j,
      companyIntel,
      combinedRank: Math.round(combinedRank * 10) / 10,
    };
  });

  // Sort globally by combined quality (qualification fit + employer reputation/stability + freshness)
  enriched.sort((a, b) => {
    if (Math.abs(b.combinedRank - a.combinedRank) >= 0.8) return b.combinedRank - a.combinedRank;
    return (a.daysAgo ?? 99) - (b.daysAgo ?? 99);
  });

  // Pass 1: Fill Top N with strictly UNIQUE companies (1 job per company max!)
  const result = [];
  const companyCount = new Map();
  const deferred = [];

  for (const job of enriched) {
    const cKey = normalizeCompanyKey(job.company) || String(job.company || '').toLowerCase();
    const seen = companyCount.get(cKey) || 0;
    if (result.length < uniqueTopN) {
      if (seen === 0) {
        result.push(job);
        companyCount.set(cKey, 1);
      } else {
        deferred.push(job);
      }
    } else {
      deferred.push(job);
    }
  }

  // Pass 2: Append remaining unique companies first, then at most a 2nd role per company (never exceeding maxPerCompanyTotal)
  const secondPass = [];
  for (const job of deferred) {
    const cKey = normalizeCompanyKey(job.company) || String(job.company || '').toLowerCase();
    const seen = companyCount.get(cKey) || 0;
    if (seen === 0) {
      result.push(job);
      companyCount.set(cKey, 1);
    } else if (seen < maxPerCompanyTotal) {
      secondPass.push(job);
    }
  }

  for (const job of secondPass) {
    const cKey = normalizeCompanyKey(job.company) || String(job.company || '').toLowerCase();
    const seen = companyCount.get(cKey) || 0;
    if (seen < maxPerCompanyTotal) {
      result.push(job);
      companyCount.set(cKey, seen + 1);
    }
  }

  return result;
}
