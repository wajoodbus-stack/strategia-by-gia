// Verified Direct-Employer ATS Board Directory & Freshness-Filtered Job Engine
// Queries official employer ATS APIs directly (Greenhouse, Ashby, Lever) — ZERO ZipRecruiter,
// ZERO third-party aggregator redirects, and strict posting-date freshness verification.
import { isZeroCloudModeActive } from './privacyShield.js';

export const BLOCKED_AGGREGATOR_RX =
  /(?:ziprecruiter\.com|jooble\.org|lensa\.com|talent\.com|jobrapido\.com|whatjobs\.com|adzuna\.com|neuvoo\.com|careerjet\.com|jobicy\.com|arbeitnow\.com|simplyhired\.com|snagajob\.com|learn4good\.com|jobget\.com|trovit\.com|recruit\.net|clickcast\.io|appcast\.io)/i;

export function isAggregatorUrl(url) {
  return BLOCKED_AGGREGATOR_RX.test(String(url || ''));
}

export function formatFreshnessLabel(daysAgo) {
  if (daysAgo === null || daysAgo === undefined || Number.isNaN(daysAgo)) return 'Recently verified';
  if (daysAgo <= 0) return 'Posted today';
  if (daysAgo === 1) return 'Posted yesterday';
  return `Posted ${daysAgo} days ago`;
}

export function cleanAtsHtml(raw) {
  if (!raw) return '';
  const decode = (s) =>
    s
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&')
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&#x27;|&apos;/g, "'")
      .replace(/&nbsp;|&#160;/g, ' ')
      .replace(/&mdash;|&#8212;/g, ', ')
      .replace(/&ndash;|&#8211;/g, '-')
      .replace(/&bull;|&#8226;/g, '- ');

  // Greenhouse often double-encodes HTML tags as &lt;p&gt;...
  const once = decode(String(raw));
  const stripped = once
    .replace(/<h[1-6][^>]*>/gi, '\n\n')
    .replace(/<\/(p|div|li|h[1-6]|tr)\s*>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<li[^>]*>/gi, '\n- ')
    .replace(/<[^>]+>/g, ' ');
  return decode(stripped)
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// Curated, live-verified direct-employer ATS boards (Greenhouse, Ashby, Lever)
// All support official public JSON endpoints & CORS, returning direct employer application URLs.
export const VERIFIED_ATS_BOARDS = {
  proposal: [
    { ats: 'gh', slug: 'axon', name: 'Axon' },
    { ats: 'gh', slug: 'esri', name: 'Esri' },
    { ats: 'gh', slug: 'appian', name: 'Appian' },
    { ats: 'gh', slug: 'purestorage', name: 'Pure Storage' },
    { ats: 'gh', slug: 'vannevarlabs', name: 'Vannevar Labs' },
    { ats: 'ashby', slug: 'openai', name: 'OpenAI' },
    { ats: 'ashby', slug: 'sierra', name: 'Sierra' },
    { ats: 'ashby', slug: 'defenseunicorns', name: 'Defense Unicorns' },
    { ats: 'gh', slug: 'databricks', name: 'Databricks' },
    { ats: 'gh', slug: 'anthropic', name: 'Anthropic' },
    { ats: 'gh', slug: 'stripe', name: 'Stripe' },
    { ats: 'gh', slug: 'datadog', name: 'Datadog' },
    { ats: 'gh', slug: 'okta', name: 'Okta' },
    { ats: 'gh', slug: 'cloudflare', name: 'Cloudflare' },
    { ats: 'gh', slug: 'gitlab', name: 'GitLab' },
    { ats: 'gh', slug: 'zscaler', name: 'Zscaler' },
    { ats: 'gh', slug: 'rubrik', name: 'Rubrik' },
    { ats: 'gh', slug: 'elastic', name: 'Elastic' },
    { ats: 'gh', slug: 'samsara', name: 'Samsara' },
    { ats: 'gh', slug: 'smartsheet', name: 'Smartsheet' },
    { ats: 'gh', slug: 'dropbox', name: 'Dropbox' },
    { ats: 'gh', slug: 'asana', name: 'Asana' },
    { ats: 'gh', slug: 'celonis', name: 'Celonis' },
    { ats: 'gh', slug: 'andurilindustries', name: 'Anduril Industries' },
    { ats: 'gh', slug: 'scaleai', name: 'Scale AI' },
    { ats: 'gh', slug: 'rti', name: 'RTI International' },
    { ats: 'gh', slug: 'air', name: 'American Institutes for Research (AIR)' },
    { ats: 'gh', slug: 'lyft', name: 'Lyft' },
    { ats: 'gh', slug: 'coinbase', name: 'Coinbase' },
    { ats: 'gh', slug: 'block', name: 'Block' },
    { ats: 'gh', slug: 'waymo', name: 'Waymo' },
    { ats: 'gh', slug: 'pagerduty', name: 'PagerDuty' },
    { ats: 'gh', slug: 'chainguard', name: 'Chainguard' },
    { ats: 'ashby', slug: 'ramp', name: 'Ramp' },
    { ats: 'lever', slug: 'palantir', name: 'Palantir' },
    { ats: 'lever', slug: 'veeva', name: 'Veeva Systems' },
    { ats: 'lever', slug: 'coupa', name: 'Coupa' },
    { ats: 'sr', slug: 'Experian', name: 'Experian' },
    { ats: 'sr', slug: 'BoschGroup', name: 'Bosch' },
  ],
  healthcare: [
    { ats: 'sr', slug: 'Eurofins', name: 'Eurofins Scientific' },
    { ats: 'sr', slug: 'AbbVie', name: 'AbbVie' },
    { ats: 'gh', slug: 'oscar', name: 'Oscar Health' },
    { ats: 'gh', slug: 'flatironhealth', name: 'Flatiron Health' },
    { ats: 'gh', slug: 'natera', name: 'Natera' },
    { ats: 'gh', slug: 'mavenclinic', name: 'Maven Clinic' },
    { ats: 'gh', slug: 'veracyte', name: 'Veracyte' },
    { ats: 'gh', slug: 'twistbioscience', name: 'Twist Bioscience' },
    { ats: 'gh', slug: 'omadahealth', name: 'Omada Health' },
    { ats: 'gh', slug: 'parsleyhealth', name: 'Parsley Health' },
    { ats: 'gh', slug: 'zocdoc', name: 'Zocdoc' },
    { ats: 'gh', slug: 'talkspace', name: 'Talkspace' },
    { ats: 'gh', slug: 'modernhealth', name: 'Modern Health' },
    { ats: 'lever', slug: 'veeva', name: 'Veeva Systems' },
    { ats: 'lever', slug: 'includedhealth', name: 'Included Health' },
    { ats: 'lever', slug: 'ro', name: 'Ro' },
    { ats: 'ashby', slug: 'headway', name: 'Headway' },
    { ats: 'ashby', slug: 'commure', name: 'Commure' },
    { ats: 'ashby', slug: 'abridge', name: 'Abridge' },
    { ats: 'ashby', slug: 'alma', name: 'Alma' },
    { ats: 'ashby', slug: 'rula', name: 'Rula Health' },
    { ats: 'ashby', slug: 'virtahealth', name: 'Virta Health' },
    { ats: 'ashby', slug: 'benchling', name: 'Benchling' },
  ],
  cybersecurity: [
    { ats: 'gh', slug: 'zscaler', name: 'Zscaler' },
    { ats: 'gh', slug: 'cloudflare', name: 'Cloudflare' },
    { ats: 'gh', slug: 'okta', name: 'Okta' },
    { ats: 'gh', slug: 'rubrik', name: 'Rubrik' },
    { ats: 'gh', slug: 'datadog', name: 'Datadog' },
    { ats: 'gh', slug: 'elastic', name: 'Elastic' },
    { ats: 'gh', slug: 'netskope', name: 'Netskope' },
    { ats: 'gh', slug: 'chainguard', name: 'Chainguard' },
    { ats: 'gh', slug: 'andurilindustries', name: 'Anduril Industries' },
    { ats: 'gh', slug: 'verkada', name: 'Verkada' },
    { ats: 'gh', slug: 'gitlab', name: 'GitLab' },
    { ats: 'gh', slug: 'fastly', name: 'Fastly' },
    { ats: 'ashby', slug: 'vanta', name: 'Vanta' },
    { ats: 'ashby', slug: 'drata', name: 'Drata' },
    { ats: 'ashby', slug: 'cribl', name: 'Cribl' },
    { ats: 'ashby', slug: 'openai', name: 'OpenAI' },
    { ats: 'ashby', slug: 'defenseunicorns', name: 'Defense Unicorns' },
    { ats: 'lever', slug: 'palantir', name: 'Palantir' },
  ],
  legal: [
    { ats: 'ashby', slug: 'harvey', name: 'Harvey' },
    { ats: 'gh', slug: 'aclu', name: 'ACLU' },
    { ats: 'gh', slug: 'thenewyorktimes', name: 'The New York Times' },
    { ats: 'sr', slug: 'Experian', name: 'Experian' },
    { ats: 'sr', slug: 'AbbVie', name: 'AbbVie' },
    { ats: 'sr', slug: 'Colliers', name: 'Colliers' },
    { ats: 'gh', slug: 'oscar', name: 'Oscar Health' },
    { ats: 'gh', slug: 'point72', name: 'Point72' },
    { ats: 'gh', slug: 'janestreet', name: 'Jane Street' },
    { ats: 'gh', slug: 'appian', name: 'Appian' },
    { ats: 'gh', slug: 'purestorage', name: 'Pure Storage' },
    { ats: 'gh', slug: 'vannevarlabs', name: 'Vannevar Labs' },
    { ats: 'gh', slug: 'esri', name: 'Esri' },
    { ats: 'gh', slug: 'axon', name: 'Axon' },
    { ats: 'gh', slug: 'anthropic', name: 'Anthropic' },
    { ats: 'gh', slug: 'stripe', name: 'Stripe' },
    { ats: 'gh', slug: 'databricks', name: 'Databricks' },
    { ats: 'gh', slug: 'coinbase', name: 'Coinbase' },
    { ats: 'gh', slug: 'robinhood', name: 'Robinhood' },
    { ats: 'gh', slug: 'block', name: 'Block' },
    { ats: 'gh', slug: 'carta', name: 'Carta' },
    { ats: 'gh', slug: 'checkr', name: 'Checkr' },
    { ats: 'ashby', slug: 'openai', name: 'OpenAI' },
    { ats: 'ashby', slug: 'ramp', name: 'Ramp' },
    { ats: 'lever', slug: 'palantir', name: 'Palantir' },
  ],
  finance: [
    { ats: 'gh', slug: 'janestreet', name: 'Jane Street' },
    { ats: 'gh', slug: 'point72', name: 'Point72' },
    { ats: 'sr', slug: 'NielsenIQ', name: 'NielsenIQ' },
    { ats: 'sr', slug: 'Experian', name: 'Experian' },
    { ats: 'sr', slug: 'Colliers', name: 'Colliers' },
    { ats: 'gh', slug: 'oscar', name: 'Oscar Health' },
    { ats: 'gh', slug: 'altruist', name: 'Altruist' },
    { ats: 'gh', slug: 'betterment', name: 'Betterment' },
    { ats: 'gh', slug: 'mercury', name: 'Mercury' },
    { ats: 'gh', slug: 'stripe', name: 'Stripe' },
    { ats: 'gh', slug: 'coinbase', name: 'Coinbase' },
    { ats: 'gh', slug: 'robinhood', name: 'Robinhood' },
    { ats: 'gh', slug: 'block', name: 'Block' },
    { ats: 'gh', slug: 'brex', name: 'Brex' },
    { ats: 'gh', slug: 'chime', name: 'Chime' },
    { ats: 'gh', slug: 'affirm', name: 'Affirm' },
    { ats: 'gh', slug: 'sofi', name: 'SoFi' },
    { ats: 'gh', slug: 'carta', name: 'Carta' },
    { ats: 'gh', slug: 'gusto', name: 'Gusto' },
    { ats: 'sr', slug: 'AveryDennison', name: 'Avery Dennison' },
    { ats: 'ashby', slug: 'plaid', name: 'Plaid' },
    { ats: 'ashby', slug: 'ramp', name: 'Ramp' },
    { ats: 'ashby', slug: 'zip', name: 'Zip' },
    { ats: 'lever', slug: 'coupa', name: 'Coupa' },
  ],
  productOps: [
    { ats: 'gh', slug: 'asana', name: 'Asana' },
    { ats: 'gh', slug: 'toast', name: 'Toast' },
    { ats: 'gh', slug: 'sweetgreen', name: 'sweetgreen' },
    { ats: 'gh', slug: 'peloton', name: 'Peloton' },
    { ats: 'gh', slug: 'oscar', name: 'Oscar Health' },
    { ats: 'sr', slug: 'NielsenIQ', name: 'NielsenIQ' },
    { ats: 'sr', slug: 'BoschGroup', name: 'Bosch' },
    { ats: 'sr', slug: 'AveryDennison', name: 'Avery Dennison' },
    { ats: 'gh', slug: 'lucidmotors', name: 'Lucid Motors' },
    { ats: 'ashby', slug: 'formenergy', name: 'Form Energy' },
    { ats: 'gh', slug: 'scaleai', name: 'Scale AI' },
    { ats: 'gh', slug: 'databricks', name: 'Databricks' },
    { ats: 'gh', slug: 'stripe', name: 'Stripe' },
    { ats: 'gh', slug: 'anthropic', name: 'Anthropic' },
    { ats: 'gh', slug: 'figma', name: 'Figma' },
    { ats: 'gh', slug: 'waymo', name: 'Waymo' },
    { ats: 'gh', slug: 'doordashusa', name: 'DoorDash' },
    { ats: 'gh', slug: 'block', name: 'Block' },
    { ats: 'gh', slug: 'airbnb', name: 'Airbnb' },
    { ats: 'ashby', slug: 'snowflake', name: 'Snowflake' },
    { ats: 'ashby', slug: 'notion', name: 'Notion' },
    { ats: 'ashby', slug: 'ramp', name: 'Ramp' },
    { ats: 'ashby', slug: 'openai', name: 'OpenAI' },
    { ats: 'lever', slug: 'palantir', name: 'Palantir' },
  ],
  engineering: [
    { ats: 'gh', slug: 'anthropic', name: 'Anthropic' },
    { ats: 'gh', slug: 'databricks', name: 'Databricks' },
    { ats: 'gh', slug: 'stripe', name: 'Stripe' },
    { ats: 'gh', slug: 'cloudflare', name: 'Cloudflare' },
    { ats: 'gh', slug: 'datadog', name: 'Datadog' },
    { ats: 'gh', slug: 'figma', name: 'Figma' },
    { ats: 'gh', slug: 'gitlab', name: 'GitLab' },
    { ats: 'gh', slug: 'elastic', name: 'Elastic' },
    { ats: 'gh', slug: 'mongodb', name: 'MongoDB' },
    { ats: 'gh', slug: 'airbnb', name: 'Airbnb' },
    { ats: 'gh', slug: 'thenewyorktimes', name: 'The New York Times' },
    { ats: 'gh', slug: 'toast', name: 'Toast' },
    { ats: 'gh', slug: 'lucidmotors', name: 'Lucid Motors' },
    { ats: 'sr', slug: 'WesternDigital', name: 'Western Digital' },
    { ats: 'ashby', slug: 'openai', name: 'OpenAI' },
    { ats: 'ashby', slug: 'linear', name: 'Linear' },
    { ats: 'ashby', slug: 'supabase', name: 'Supabase' },
    { ats: 'ashby', slug: 'temporal', name: 'Temporal' },
    { ats: 'ashby', slug: 'crusoe', name: 'Crusoe' },
  ],
  data: [
    { ats: 'sr', slug: 'NielsenIQ', name: 'NielsenIQ' },
    { ats: 'sr', slug: 'Experian', name: 'Experian' },
    { ats: 'gh', slug: 'thenewyorktimes', name: 'The New York Times' },
    { ats: 'gh', slug: 'point72', name: 'Point72' },
    { ats: 'gh', slug: 'oscar', name: 'Oscar Health' },
    { ats: 'gh', slug: 'databricks', name: 'Databricks' },
    { ats: 'gh', slug: 'scaleai', name: 'Scale AI' },
    { ats: 'gh', slug: 'anthropic', name: 'Anthropic' },
    { ats: 'gh', slug: 'stripe', name: 'Stripe' },
    { ats: 'gh', slug: 'datadog', name: 'Datadog' },
    { ats: 'gh', slug: 'airbnb', name: 'Airbnb' },
    { ats: 'gh', slug: 'instacart', name: 'Instacart' },
    { ats: 'gh', slug: 'reddit', name: 'Reddit' },
    { ats: 'gh', slug: 'collibra', name: 'Collibra' },
    { ats: 'ashby', slug: 'openai', name: 'OpenAI' },
    { ats: 'ashby', slug: 'hex', name: 'Hex' },
    { ats: 'ashby', slug: 'watershed', name: 'Watershed' },
  ],
  marketing: [
    { ats: 'gh', slug: 'thenewyorktimes', name: 'The New York Times' },
    { ats: 'gh', slug: 'sweetgreen', name: 'sweetgreen' },
    { ats: 'gh', slug: 'glossier', name: 'Glossier' },
    { ats: 'gh', slug: 'everlane', name: 'Everlane' },
    { ats: 'gh', slug: 'peloton', name: 'Peloton' },
    { ats: 'gh', slug: 'seatgeek', name: 'SeatGeek' },
    { ats: 'gh', slug: 'axios', name: 'Axios' },
    { ats: 'gh', slug: 'toast', name: 'Toast' },
    { ats: 'sr', slug: 'NielsenIQ', name: 'NielsenIQ' },
    { ats: 'gh', slug: 'figma', name: 'Figma' },
    { ats: 'gh', slug: 'asana', name: 'Asana' },
    { ats: 'gh', slug: 'stripe', name: 'Stripe' },
    { ats: 'gh', slug: 'airbnb', name: 'Airbnb' },
    { ats: 'gh', slug: 'duolingo', name: 'Duolingo' },
    { ats: 'gh', slug: 'pinterest', name: 'Pinterest' },
    { ats: 'ashby', slug: 'notion', name: 'Notion' },
    { ats: 'ashby', slug: 'writer', name: 'Writer' },
  ],
  comms: [
    { ats: 'gh', slug: 'thenewyorktimes', name: 'The New York Times' },
    { ats: 'gh', slug: 'axios', name: 'Axios' },
    { ats: 'gh', slug: 'voxmedia', name: 'Vox Media' },
    { ats: 'gh', slug: 'buzzfeed', name: 'BuzzFeed' },
    { ats: 'gh', slug: 'aclu', name: 'ACLU' },
    { ats: 'gh', slug: 'glossier', name: 'Glossier' },
    { ats: 'gh', slug: 'sweetgreen', name: 'sweetgreen' },
    { ats: 'gh', slug: 'peloton', name: 'Peloton' },
    { ats: 'gh', slug: 'air', name: 'American Institutes for Research (AIR)' },
    { ats: 'gh', slug: 'rti', name: 'RTI International' },
    { ats: 'gh', slug: 'anthropic', name: 'Anthropic' },
    { ats: 'gh', slug: 'stripe', name: 'Stripe' },
    { ats: 'gh', slug: 'airbnb', name: 'Airbnb' },
    { ats: 'gh', slug: 'figma', name: 'Figma' },
    { ats: 'gh', slug: 'esri', name: 'Esri' },
    { ats: 'ashby', slug: 'openai', name: 'OpenAI' },
    { ats: 'ashby', slug: 'notion', name: 'Notion' },
    { ats: 'ashby', slug: 'writer', name: 'Writer' },
  ],
  design: [
    { ats: 'gh', slug: 'thenewyorktimes', name: 'The New York Times' },
    { ats: 'gh', slug: 'glossier', name: 'Glossier' },
    { ats: 'gh', slug: 'everlane', name: 'Everlane' },
    { ats: 'gh', slug: 'peloton', name: 'Peloton' },
    { ats: 'gh', slug: 'sweetgreen', name: 'sweetgreen' },
    { ats: 'gh', slug: 'figma', name: 'Figma' },
    { ats: 'gh', slug: 'airbnb', name: 'Airbnb' },
    { ats: 'gh', slug: 'stripe', name: 'Stripe' },
    { ats: 'gh', slug: 'anthropic', name: 'Anthropic' },
    { ats: 'gh', slug: 'asana', name: 'Asana' },
    { ats: 'gh', slug: 'duolingo', name: 'Duolingo' },
    { ats: 'gh', slug: 'pinterest', name: 'Pinterest' },
    { ats: 'gh', slug: 'flatironhealth', name: 'Flatiron Health' },
    { ats: 'ashby', slug: 'notion', name: 'Notion' },
    { ats: 'ashby', slug: 'linear', name: 'Linear' },
    { ats: 'ashby', slug: 'openai', name: 'OpenAI' },
  ],
  hr: [
    { ats: 'sr', slug: 'AveryDennison', name: 'Avery Dennison' },
    { ats: 'sr', slug: 'Eurofins', name: 'Eurofins Scientific' },
    { ats: 'sr', slug: 'AbbVie', name: 'AbbVie' },
    { ats: 'sr', slug: 'NielsenIQ', name: 'NielsenIQ' },
    { ats: 'sr', slug: 'Colliers', name: 'Colliers' },
    { ats: 'gh', slug: 'thenewyorktimes', name: 'The New York Times' },
    { ats: 'gh', slug: 'sweetgreen', name: 'sweetgreen' },
    { ats: 'gh', slug: 'toast', name: 'Toast' },
    { ats: 'gh', slug: 'oscar', name: 'Oscar Health' },
    { ats: 'gh', slug: 'gusto', name: 'Gusto' },
    { ats: 'gh', slug: 'anthropic', name: 'Anthropic' },
    { ats: 'gh', slug: 'stripe', name: 'Stripe' },
    { ats: 'gh', slug: 'databricks', name: 'Databricks' },
    { ats: 'gh', slug: 'airbnb', name: 'Airbnb' },
    { ats: 'gh', slug: 'asana', name: 'Asana' },
    { ats: 'ashby', slug: 'handshake', name: 'Handshake' },
    { ats: 'ashby', slug: 'openai', name: 'OpenAI' },
    { ats: 'lever', slug: 'palantir', name: 'Palantir' },
  ],
  sales: [
    { ats: 'gh', slug: 'toast', name: 'Toast' },
    { ats: 'sr', slug: 'NielsenIQ', name: 'NielsenIQ' },
    { ats: 'sr', slug: 'Colliers', name: 'Colliers' },
    { ats: 'sr', slug: 'AveryDennison', name: 'Avery Dennison' },
    { ats: 'gh', slug: 'verkada', name: 'Verkada' },
    { ats: 'gh', slug: 'seatgeek', name: 'SeatGeek' },
    { ats: 'gh', slug: 'databricks', name: 'Databricks' },
    { ats: 'gh', slug: 'stripe', name: 'Stripe' },
    { ats: 'gh', slug: 'cloudflare', name: 'Cloudflare' },
    { ats: 'gh', slug: 'datadog', name: 'Datadog' },
    { ats: 'gh', slug: 'okta', name: 'Okta' },
    { ats: 'gh', slug: 'samsara', name: 'Samsara' },
    { ats: 'ashby', slug: 'ramp', name: 'Ramp' },
    { ats: 'ashby', slug: 'vanta', name: 'Vanta' },
    { ats: 'ashby', slug: 'harvey', name: 'Harvey' },
  ],
  client: [
    { ats: 'gh', slug: 'toast', name: 'Toast' },
    { ats: 'gh', slug: 'oscar', name: 'Oscar Health' },
    { ats: 'sr', slug: 'NielsenIQ', name: 'NielsenIQ' },
    { ats: 'sr', slug: 'Colliers', name: 'Colliers' },
    { ats: 'ashby', slug: 'handshake', name: 'Handshake' },
    { ats: 'ashby', slug: 'headway', name: 'Headway' },
    { ats: 'gh', slug: 'asana', name: 'Asana' },
    { ats: 'gh', slug: 'databricks', name: 'Databricks' },
    { ats: 'gh', slug: 'stripe', name: 'Stripe' },
    { ats: 'gh', slug: 'smartsheet', name: 'Smartsheet' },
    { ats: 'gh', slug: 'gusto', name: 'Gusto' },
    { ats: 'gh', slug: 'samsara', name: 'Samsara' },
    { ats: 'ashby', slug: 'ramp', name: 'Ramp' },
    { ats: 'ashby', slug: 'vanta', name: 'Vanta' },
    { ats: 'lever', slug: 'veeva', name: 'Veeva Systems' },
  ],
  supplyChain: [
    { ats: 'sr', slug: 'AveryDennison', name: 'Avery Dennison' },
    { ats: 'sr', slug: 'BoschGroup', name: 'Bosch' },
    { ats: 'sr', slug: 'WesternDigital', name: 'Western Digital' },
    { ats: 'gh', slug: 'lucidmotors', name: 'Lucid Motors' },
    { ats: 'ashby', slug: 'formenergy', name: 'Form Energy' },
    { ats: 'gh', slug: 'redwoodmaterials', name: 'Redwood Materials' },
    { ats: 'gh', slug: 'fervoenergy', name: 'Fervo Energy' },
    { ats: 'ashby', slug: 'helion', name: 'Helion Energy' },
    { ats: 'ashby', slug: 'crusoe', name: 'Crusoe' },
    { ats: 'gh', slug: 'sweetgreen', name: 'sweetgreen' },
    { ats: 'gh', slug: 'everlane', name: 'Everlane' },
    { ats: 'gh', slug: 'flexport', name: 'Flexport' },
    { ats: 'gh', slug: 'project44', name: 'project44' },
    { ats: 'gh', slug: 'samsara', name: 'Samsara' },
    { ats: 'gh', slug: 'andurilindustries', name: 'Anduril Industries' },
    { ats: 'gh', slug: 'spacex', name: 'SpaceX' },
    { ats: 'gh', slug: 'rocketlab', name: 'Rocket Lab' },
    { ats: 'ashby', slug: 'zip', name: 'Zip' },
    { ats: 'lever', slug: 'zoox', name: 'Zoox' },
  ],
  education: [
    { ats: 'ashby', slug: 'handshake', name: 'Handshake' },
    { ats: 'gh', slug: 'coursera', name: 'Coursera' },
    { ats: 'gh', slug: 'duolingo', name: 'Duolingo' },
    { ats: 'gh', slug: 'khanacademy', name: 'Khan Academy' },
    { ats: 'ashby', slug: 'classdojo', name: 'ClassDojo' },
    { ats: 'gh', slug: 'newsela', name: 'Newsela' },
    { ats: 'gh', slug: 'clever', name: 'Clever' },
    { ats: 'gh', slug: 'air', name: 'American Institutes for Research (AIR)' },
    { ats: 'gh', slug: 'rti', name: 'RTI International' },
    { ats: 'gh', slug: 'aclu', name: 'ACLU' },
    { ats: 'gh', slug: 'codeforamerica', name: 'Code for America' },
    { ats: 'gh', slug: 'navapbc', name: 'Nava Public Benefit Corp' },
    { ats: 'gh', slug: 'thenewyorktimes', name: 'The New York Times' },
    { ats: 'ashby', slug: 'watershed', name: 'Watershed' },
  ],
  general: [
    { ats: 'sr', slug: 'Eurofins', name: 'Eurofins Scientific' },
    { ats: 'sr', slug: 'AveryDennison', name: 'Avery Dennison' },
    { ats: 'sr', slug: 'NielsenIQ', name: 'NielsenIQ' },
    { ats: 'sr', slug: 'BoschGroup', name: 'Bosch' },
    { ats: 'sr', slug: 'Colliers', name: 'Colliers' },
    { ats: 'gh', slug: 'thenewyorktimes', name: 'The New York Times' },
    { ats: 'gh', slug: 'oscar', name: 'Oscar Health' },
    { ats: 'gh', slug: 'toast', name: 'Toast' },
    { ats: 'gh', slug: 'sweetgreen', name: 'sweetgreen' },
    { ats: 'gh', slug: 'lucidmotors', name: 'Lucid Motors' },
    { ats: 'gh', slug: 'asana', name: 'Asana' },
    { ats: 'gh', slug: 'stripe', name: 'Stripe' },
    { ats: 'gh', slug: 'databricks', name: 'Databricks' },
    { ats: 'gh', slug: 'esri', name: 'Esri' },
    { ats: 'gh', slug: 'axon', name: 'Axon' },
    { ats: 'ashby', slug: 'formenergy', name: 'Form Energy' },
    { ats: 'ashby', slug: 'handshake', name: 'Handshake' },
    { ats: 'ashby', slug: 'notion', name: 'Notion' },
  ],
};

// Domain-specific title filters so direct ATS scans pull crisp, on-field openings (zero random SWE/SDR noise!)
const DOMAIN_TITLE_FILTERS = {
  proposal: {
    includeRx:
      /\b(proposal|rfp|rfi|rfq|bid\b|grant|solicitation|contracts?\s+(manager|specialist|coordinator|administrator|analyst)|procurement|document\s+control|technical\s+(writer|editor)|editorial|knowledge\s+management|sharepoint|program\s+(coordinator|manager|operations)|project\s+coordinator|operations\s+coordinator|(?:proposal|rfp|procurement|contract|govcon|federal|grant)\s+compliance|public\s+sector\s+(operations|program|proposal|contracts|delivery)|deal\s+desk|capture)\b/i,
    excludeRx:
      /\b(account executive|sales development|sdr\b|bdr\b|software engineer|staff engineer|principal engineer|machine learning|research scientist|intern\b|recruiter|recruiting\s+coordinator|sourcer|talent\s+acquisition|counsel|attorney|technician|machinist|welder|mechanic|pilot|nurse|physician|aml\b|bsa\b|kyc\b|sanctions|fincen|financial\s+crimes?|anti[- ]money|broker[- ]dealer|tax\s+compliance|payroll\s+compliance|ehs\b|osha\b|clinical\s+compliance|hipaa\b|trade\s+compliance|export\s+compliance|12[- ]month\s+contract|6[- ]month\s+contract|fixed[- ]term\s+contract)\b/i,
  },
  healthcare: {
    includeRx:
      /\b(clinical|trial|regulatory|healthcare|medical|patient|biotech|pharma|oncology|lab|laboratory|scientist|chemist|biologist|microbiolog|assay|diagnostic|etmf|edc|ctms|pharmacovigilance|study\s+startup|irb|health\s+operations|health\s+plan|care\s+coord|care\s+manager|nurse|therapist|clinician|provider|quality\s+(assurance|control)|gmp|gcp|glp|(?:clinical|healthcare|hipaa|fda|regulatory|pharma|biotech)\s+compliance)\b/i,
    excludeRx: /\b(intern\b|software engineer|account executive|sdr\b|bdr\b|recruiter|aml\b|bsa\b|kyc\b|sanctions|financial\s+crimes?|tax\s+compliance|export\s+compliance)\b/i,
  },
  cybersecurity: {
    includeRx:
      /\b(security|cyber|infosec|grc|(?:security|infosec|cyber|cloud|privacy|soc\s*2|fedramp|it|trust)\s+compliance|soc\b|iam\b|threat|incident|vulnerability|cloud\s+security|appsec|trust|risk|fedramp|privacy|audit)\b/i,
    excludeRx: /\b(intern\b|account executive|sdr\b|bdr\b|physical security|guard|aml\b|bsa\b|kyc\b|sanctions|clinical\s+compliance|hipaa\b|ehs\b|osha\b|tax\s+compliance|payroll\s+compliance)\b/i,
  },
  legal: {
    includeRx:
      /\b(legal|counsel|attorney|paralegal|litigation|contracts?\s+(manager|specialist|administrator|counsel)|(?:legal|regulatory|corporate|ethics|privacy|policy)\s+compliance|privacy|regulatory|governance|policy|ethics|procurement|advocacy)\b/i,
    excludeRx: /\b(intern\b|software engineer|account executive|sdr\b|bdr\b|ehs\b|osha\b|clinical\s+compliance)\b/i,
  },
  finance: {
    includeRx:
      /\b(finance|financial|fp&a|accounting|accountant|controller|audit|treasury|tax|payroll|billing|revenue\s+operations|risk|underwriting|procurement|deal\s+desk|pricing|investment|portfolio|analyst|asset\s+management|actuar|real\s+estate|valuation|brokerage|(?:financial|aml|bsa|kyc|tax|sox|banking|sanctions|payments?)\s+compliance)\b/i,
    excludeRx: /\b(intern\b|software engineer|recruiter|clinical\s+compliance|ehs\b|osha\b)\b/i,
  },
  productOps: {
    includeRx:
      /\b(product\s+operations|program\s+manager|project\s+manager|technical\s+program|product\s+manager|business\s+operations|bizops|chief\s+of\s+staff|strategy\s*&\s*ops|operations\s+manager|regional\s+operations|store\s+operations|field\s+operations|launch|release\s+manager|agile|scrum|pmo)\b/i,
    excludeRx: /\b(intern\b|account executive|sdr\b|bdr\b|software engineer|recruiter|warehouse\s+operations|plant\s+operations|clinical\s+operations|security\s+guard|sdet\b|qa\s+automation|wet\s+lab)\b/i,
  },
  engineering: {
    includeRx:
      /\b(software\s+engineer|frontend|backend|full[- ]?stack|platform\s+engineer|infrastructure|devops|sre|site\s+reliability|cloud\s+engineer|systems\s+engineer|developer|architect|mobile\s+engineer|ios|android|mechanical\s+engineer|electrical\s+engineer|firmware|embedded|sdet\b|qa\s+automation)\b/i,
    excludeRx: /\b(intern\b|sales\s+engineer|solutions\s+engineer|account executive|recruiter|landscape\s+architect|building\s+architect)\b/i,
  },
  data: {
    includeRx:
      /\b(data\s+(scientist|analyst|engineer)|analytics|business\s+intelligence|bi\s+engineer|machine\s+learning|quantitative|insights|market\s+research|consumer\s+insights|decision\s+science|statistician)\b/i,
    excludeRx: /\b(intern\b|account executive|sdr\b|bdr\b|recruiter|wet\s+lab|clinical\s+research\s+coordinator)\b/i,
  },
  marketing: {
    includeRx:
      /\b(marketing|brand|growth|demand\s+gen|seo|content|copywriter|social\s+media|lifecycle|campaign|events?|communications|creative|merchandising|retail\s+marketing|partnerships)\b/i,
    excludeRx: /\b(intern\b|software engineer|recruiter|plant\s+production|manufacturing\s+production)\b/i,
  },
  comms: {
    includeRx:
      /\b(communications|public\s+relations|pr\b|editorial|editor|journalist|reporter|producer|technical\s+writer|writer|content|copywriter|media|press|publications|events?|brand|internal\s+comms|public\s+affairs|advocacy)\b/i,
    excludeRx: /\b(intern\b|software engineer|account executive|sdr\b|bdr\b|plant\s+production|manufacturing\s+production)\b/i,
  },
  design: {
    includeRx:
      /\b(design|designer|ux\b|ui\b|user\s+research|ux\s+research|brand\s+design|creative|art\s+director|design\s+systems|visual|interaction|packaging|industrial\s+design)\b/i,
    excludeRx: /\b(intern\b|mechanical\s+design|hardware\s+design|chip\s+design|pcb|wet\s+lab|clinical\s+research|equity\s+research)\b/i,
  },
  hr: {
    includeRx:
      /\b(people|human\s+resources|hr\b|hrbp|recruit|talent|compensation|benefits|onboarding|learning\s*&\s*development|l&d\b|training|enablement|workforce|employee\s+relations|hris|organizational\s+development)\b/i,
    excludeRx: /\b(intern\b|software engineer|aml\b|kyc\b|clinical\s+compliance|ehs\b)\b/i,
  },
  sales: {
    includeRx:
      /\b(account\s+executive|sales|business\s+development|partnerships|alliances|revenue|bdr\b|sdr\b|territory|enterprise\s+account|commercial\s+account|deal\s+desk|brokerage|leasing)\b/i,
    excludeRx: /\b(intern\b|software engineer|accounts\s+payable|accounts\s+receivable|staff\s+accountant)\b/i,
  },
  client: {
    includeRx:
      /\b(customer\s+success|client\s+success|implementation|onboarding|account\s+manager|solutions\s+consultant|client\s+services|customer\s+operations|technical\s+account|enablement|deployment\s+strategist|member\s+experience|partner\s+success)\b/i,
    excludeRx: /\b(intern\b|software engineer|accounts\s+payable|accounts\s+receivable|warehouse\s+operations)\b/i,
  },
  supplyChain: {
    includeRx:
      /\b(supply\s+chain|logistics|procurement|sourcing|buyer|purchasing|inventory|demand\s+planning|operations\s+planner|fulfillment|manufacturing|plant\s+manager|production\s+(manager|supervisor|planner)|warehouse|materials|freight|quality\s+engineer|ehs|environmental\s+health)\b/i,
    excludeRx: /\b(intern\b|software engineer|account executive|video\s+production|film\s+production|proposal\s+production)\b/i,
  },
  education: {
    includeRx:
      /\b(curriculum|instructional|learning|education|educator|academic|school|student\s+success|university|campus|research|program\s+(coordinator|manager|officer|director)|evaluation|community|nonprofit|grant|public\s+sector|policy|advocacy|training|enablement)\b/i,
    excludeRx: /\b(intern\b|software engineer|account executive|sdr\b|bdr\b|ai\s+research\s+scientist|machine\s+learning\s+research|equity\s+research|wet\s+lab)\b/i,
  },
  general: {
    includeRx:
      /\b(operations|program|project|coordinator|specialist|manager|analyst|strategy|enablement|communications)\b/i,
    excludeRx: /\b(intern\b|software engineer|staff engineer|principal engineer|aml\b|bsa\b|kyc\b|sanctions|financial\s+crimes?|tax\s+compliance|ehs\b|osha\b|clinical\s+compliance|security\s+guard|sdet\b|warehouse\s+operations|plant\s+production)\b/i,
  },
};

const NON_US_ONLY_RX =
  /\b(united kingdom|uk\b|london|scotland|wales|dublin|ireland|germany|berlin|munich|france|paris|netherlands|amsterdam|spain|madrid|barcelona|italy|milan|poland|warsaw|sweden|stockholm|switzerland|zurich|croatia|zagreb|slovenia|ljubljana|romania|bucharest|czech|prague|portugal|lisbon|belgium|brussels|finland|helsinki|norway|oslo|denmark|copenhagen|greece|athens|hungary|budapest|austria|india|bengaluru|bangalore|hyderabad|mumbai|delhi|pune|singapore|tokyo|japan|sydney|melbourne|brisbane|perth|adelaide|australia|qld\b|nsw\b|thailand|bangkok|philippines|manila|vietnam|malaysia|indonesia|china|beijing|shanghai|brazil|sao paulo|mexico|argentina|colombia|chile|peru|costa rica|toronto|vancouver|montreal|ottawa|calgary|canada|israel|tel aviv|korea|seoul|taiwan|hong kong|dubai|uae|south africa|new zealand|auckland|emea|apac|apj|latam)\b/i;

const EXPLICIT_US_RX =
  /\b(united states|usa\b|u\.s\.|us\s*remote|remote\s*[-–/(]\s*us\b|remote\s*,\s*us\b|washington\s*,?\s*d\.?c\.?|virginia|\bva\b|maryland|\bmd\b|california|\bca\b|new york|\bny\b|texas|\btx\b|florida|\bfl\b|illinois|\bil\b|massachusetts|\bma\b|georgia|\bga\b|colorado|\bco\b|seattle|austin|boston|chicago|atlanta|denver|san francisco|los angeles|arlington|reston|mclean|herndon|bethesda|tysons|north carolina|\bnc\b|pennsylvania|\bpa\b|ohio|\boh\b|new jersey|\bnj\b|arizona|\baz\b|minnesota|\bmn\b|michigan|\bmi\b|oregon|\bor\b|utah|\but\b|tennessee|\btn\b)\b/i;

const US_LOC_RX =
  /\b(united states|usa|u\.s\.|remote|us-|washington|dc|d\.c\.|virginia|va\b|maryland|md\b|california|ca\b|new york|ny\b|texas|tx\b|florida|fl\b|illinois|il\b|massachusetts|ma\b|georgia|ga\b|colorado|co\b|seattle|austin|boston|chicago|atlanta|denver|san francisco|los angeles|arlington|reston|mclean|herndon|bethesda|tysons)\b/i;

function isLikelyForeignForUsCandidate(jobLoc, candidateIsUs) {
  if (!candidateIsUs) return false;
  const loc = String(jobLoc || '').trim();
  if (!loc) return false;
  // Check NON-US markers FIRST so "Remote - Croatia" or "Remote, Canada" never sneak through!
  if (NON_US_ONLY_RX.test(loc) && !EXPLICIT_US_RX.test(loc)) return true;
  return false;
}

async function fetchJsonWithTimeout(url, timeoutMs = 5500) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function normalizeTitleKey(title) {
  return String(title || '')
    .toLowerCase()
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export async function fetchDirectAtsJobs({
  domainKey = 'general',
  secondaryDomainKey = null,
  hasCapture = false,
  titleKeywords = [],
  locationTokens = [],
  candidateIsUs = true,
  maxAgeDays = 14,
  limit = 16,
  hydrateGreenhouseDescriptions = true,
} = {}) {
  const boardsPrimary = VERIFIED_ATS_BOARDS[domainKey] || VERIFIED_ATS_BOARDS.general;
  const boardsSecondary =
    secondaryDomainKey && VERIFIED_ATS_BOARDS[secondaryDomainKey]
      ? VERIFIED_ATS_BOARDS[secondaryDomainKey].slice(0, 4)
      : [];

  // Deduplicate boards across primary + secondary
  const seenBoards = new Set();
  const boards = [];
  for (const b of [...boardsPrimary, ...boardsSecondary]) {
    const k = `${b.ats}:${b.slug}`;
    if (!seenBoards.has(k)) {
      seenBoards.add(k);
      boards.push(b);
    }
  }

  const filterCfg = DOMAIN_TITLE_FILTERS[domainKey] || DOMAIN_TITLE_FILTERS.general;
  const cleanKw = (titleKeywords || [])
    .map((w) => String(w || '').toLowerCase().trim())
    .filter((w) => w.length >= 3);

  const now = Date.now();
  const maxAgeMs = Math.max(1, Number(maxAgeDays) || 14) * 86400000;
  const errors = [];
  const rawCandidates = [];

  // Phase A: Fast parallel scan across verified direct-employer ATS boards
  const settled = await Promise.allSettled(
    boards.map(async (board) => {
      if (board.ats === 'gh') {
        const data = await fetchJsonWithTimeout(
          `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(board.slug)}/jobs`,
          5500
        );
        const out = [];
        for (const j of data.jobs || []) {
          const url = String(j.absolute_url || '');
          if (!url || isAggregatorUrl(url)) continue;
          // Use first_published for TRUE posting date so bulk ATS refreshes don't disguise old jobs
          const pubStr = j.first_published || j.updated_at || '';
          const pubMs = Date.parse(pubStr);
          if (!pubMs || now - pubMs > maxAgeMs) continue;
          const title = String(j.title || '').trim();
          if (!title) continue;
          const location = j.location?.name || 'Check posting';
          if (isLikelyForeignForUsCandidate(location, candidateIsUs)) continue;
          out.push({
            id: `gh-${board.slug}-${j.id}`,
            ats: 'Greenhouse',
            boardSlug: board.slug,
            ghJobId: j.id,
            source: 'Verified Direct ATS · Greenhouse',
            verifiedDirect: true,
            company: j.company_name || board.name,
            title,
            location,
            salary: 'Listed on employer ATS',
            applyUrl: url,
            hiringContact: `Hiring Team at ${j.company_name || board.name}`,
            postedAt: new Date(pubMs).toISOString(),
            daysAgo: Math.max(0, Math.floor((now - pubMs) / 86400000)),
            description: '',
          });
        }
        return out;
      }

      if (board.ats === 'ashby') {
        const data = await fetchJsonWithTimeout(
          `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(board.slug)}`,
          5500
        );
        const out = [];
        for (const j of data.jobs || []) {
          if (j.isListed === false) continue;
          const url = String(j.jobUrl || j.applyUrl || '');
          if (!url || isAggregatorUrl(url)) continue;
          const pubMs = Date.parse(j.publishedAt || '');
          if (!pubMs || now - pubMs > maxAgeMs) continue;
          const title = String(j.title || '').trim();
          if (!title) continue;
          const location = j.isRemote ? `${j.location || 'US'} (Remote)` : j.location || 'Check posting';
          if (isLikelyForeignForUsCandidate(location, candidateIsUs)) continue;
          const desc = (j.descriptionPlain || cleanAtsHtml(j.descriptionHtml || '')).slice(0, 12000);
          out.push({
            id: `ashby-${board.slug}-${j.id}`,
            ats: 'Ashby',
            boardSlug: board.slug,
            source: 'Verified Direct ATS · Ashby',
            verifiedDirect: true,
            company: board.name,
            title,
            location,
            salary: 'Listed on employer ATS',
            applyUrl: url,
            hiringContact: `Hiring Team at ${board.name}`,
            postedAt: new Date(pubMs).toISOString(),
            daysAgo: Math.max(0, Math.floor((now - pubMs) / 86400000)),
            description: desc,
            descriptionHydrated: Boolean(desc && desc.length > 180),
          });
        }
        return out;
      }

      if (board.ats === 'lever') {
        const data = await fetchJsonWithTimeout(
          `https://api.lever.co/v0/postings/${encodeURIComponent(board.slug)}?mode=json`,
          5500
        );
        const out = [];
        for (const j of Array.isArray(data) ? data : []) {
          const url = String(j.hostedUrl || j.applyUrl || '');
          if (!url || isAggregatorUrl(url)) continue;
          const pubMs = typeof j.createdAt === 'number' ? j.createdAt : Date.parse(j.createdAt || '');
          if (!pubMs || now - pubMs > maxAgeMs) continue;
          const title = String(j.text || '').trim();
          if (!title) continue;
          const location = j.categories?.location || (j.workplaceType === 'remote' ? 'Remote' : 'Check posting');
          if (isLikelyForeignForUsCandidate(location, candidateIsUs)) continue;
          const listText = (j.lists || [])
            .map((l) => `${l.text || ''}\n${cleanAtsHtml(l.content || '')}`)
            .join('\n\n');
          const desc = `${j.descriptionPlain || cleanAtsHtml(j.description || '')}\n\n${listText}`.trim().slice(0, 12000);
          out.push({
            id: `lever-${board.slug}-${j.id}`,
            ats: 'Lever',
            boardSlug: board.slug,
            source: 'Verified Direct ATS · Lever',
            verifiedDirect: true,
            company: board.name,
            title,
            location,
            salary: 'Listed on employer ATS',
            applyUrl: url,
            hiringContact: `Hiring Team at ${board.name}`,
            postedAt: new Date(pubMs).toISOString(),
            daysAgo: Math.max(0, Math.floor((now - pubMs) / 86400000)),
            description: desc,
            descriptionHydrated: Boolean(desc && desc.length > 180),
          });
        }
        return out;
      }

      if (board.ats === 'sr') {
        const data = await fetchJsonWithTimeout(
          `https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(board.slug)}/postings?limit=100`,
          5500
        );
        const out = [];
        for (const j of Array.isArray(data?.content) ? data.content : []) {
          const title = String(j.name || '').trim();
          if (!title) continue;
          const pubMs = Date.parse(j.releasedDate || '');
          if (!pubMs || now - pubMs > maxAgeMs) continue;
          const locObj = j.location || {};
          const country = String(locObj.country || '').toUpperCase();
          if (candidateIsUs && country && country !== 'US' && country !== 'USA') continue;
          const location =
            [locObj.city, locObj.region, country === 'US' ? 'United States' : country]
              .filter(Boolean)
              .join(', ') || (locObj.remote ? 'Remote - US' : 'United States');
          if (isLikelyForeignForUsCandidate(location, candidateIsUs)) continue;
          const url = `https://jobs.smartrecruiters.com/${encodeURIComponent(board.slug)}/${encodeURIComponent(j.id)}`;
          out.push({
            id: `sr-${board.slug}-${j.id}`,
            ats: 'SmartRecruiters',
            boardSlug: board.slug,
            srJobId: j.id,
            source: 'Verified Direct ATS · SmartRecruiters',
            verifiedDirect: true,
            company: j.company?.name || board.name,
            title,
            location: locObj.remote ? `${location} (Remote)` : location,
            salary: 'Listed on employer ATS',
            applyUrl: url,
            hiringContact: `Hiring Team at ${j.company?.name || board.name}`,
            postedAt: new Date(pubMs).toISOString(),
            daysAgo: Math.max(0, Math.floor((now - pubMs) / 86400000)),
            description: '',
            _srStub: `${title} at ${j.company?.name || board.name} (${location}). ${j.department?.label ? `Department: ${j.department.label}. ` : ''}Direct employer opening verified on SmartRecruiters.`,
          });
        }
        return out;
      }

      return [];
    })
  );

  let boardsScanned = 0;
  settled.forEach((res, idx) => {
    if (res.status === 'fulfilled') {
      boardsScanned += 1;
      rawCandidates.push(...res.value);
    } else {
      errors.push(`${boards[idx].name}: ${res.reason?.message || 'timeout'}`);
    }
  });

  // Pre-filter to domain-matched titles before hydrating descriptions
  const filtered = rawCandidates.filter((job) => {
    const tLow = job.title.toLowerCase();
    // Never suggest Capture-specific roles if candidate doesn't have capture experience
    if (domainKey === 'proposal' && !hasCapture && /\bcapture\b/i.test(tLow) && !/\bproposal\b/i.test(tLow)) {
      return false;
    }
    if (filterCfg.excludeRx.test(tLow)) return false;
    if (filterCfg.includeRx.test(tLow)) return true;
    // Also allow direct title keyword matches from candidate's actual resume titles
    if (cleanKw.length && cleanKw.some((kw) => tLow.includes(kw))) {
      return true;
    }
    return false;
  });

  // Deduplicate identical (company + normalized title) posted across multiple offices,
  // preferring the candidate's city or Remote when collapsing duplicates
  const locTokLower = (locationTokens || []).map((t) => String(t || '').toLowerCase()).filter(Boolean);
  const locRank = (loc) => {
    const l = String(loc || '').toLowerCase();
    if (locTokLower.some((tok) => l.includes(tok))) return 3;
    if (l.includes('remote')) return 2;
    if (US_LOC_RX.test(l)) return 1;
    return 0;
  };

  const dedupMap = new Map();
  for (const job of filtered) {
    const key = `${job.company.toLowerCase()}::${normalizeTitleKey(job.title)}`;
    const prev = dedupMap.get(key);
    if (!prev) {
      dedupMap.set(key, { ...job, _extraLocs: 0 });
    } else {
      const better = locRank(job.location) > locRank(prev.location) || (locRank(job.location) === locRank(prev.location) && job.daysAgo < prev.daysAgo);
      if (better) {
        dedupMap.set(key, { ...job, _extraLocs: prev._extraLocs + 1 });
      } else {
        prev._extraLocs += 1;
      }
    }
  }

  const uniqueJobs = [...dedupMap.values()].map((j) => {
    const extra = j._extraLocs > 0 ? ` (+${j._extraLocs} more location${j._extraLocs > 1 ? 's' : ''})` : '';
    const { _extraLocs, ...rest } = j;
    return {
      ...rest,
      location: `${rest.location}${extra}`,
      freshnessLabel: formatFreshnessLabel(rest.daysAgo),
    };
  });

  // Rank pre-hydration by exact title keyword alignment + freshness + location preference
  const preRank = (job) => {
    const tLow = job.title.toLowerCase();
    let score = 0;
    for (const kw of cleanKw) {
      if (tLow.includes(kw)) score += 18;
    }
    if (domainKey === 'proposal' && /\b(proposal|rfp|rfi|rfq|bid|grant|solicitation)\b/i.test(tLow)) {
      score += 30;
    }
    score += locRank(job.location) * 4;
    score += Math.max(0, 14 - job.daysAgo);
    return score;
  };

  uniqueJobs.sort((a, b) => preRank(b) - preRank(a));

  // Company-diversified shortlist BEFORE Greenhouse/SmartRecruiters hydration so one small board
  // can NEVER monopolize the top hydrated roles!
  const targetLen = Math.max(limit, 24);
  const shortlist = [];
  const perCompany = new Map();
  const deferred = [];
  for (const job of uniqueJobs) {
    const ck = String(job.company || '').toLowerCase().trim();
    const c = perCompany.get(ck) || 0;
    if (c === 0) {
      shortlist.push(job);
      perCompany.set(ck, 1);
    } else if (c < 2) {
      deferred.push(job);
      perCompany.set(ck, c + 1);
    }
    if (shortlist.length >= targetLen) break;
  }
  for (const job of deferred) {
    if (shortlist.length >= targetLen) break;
    shortlist.push(job);
  }

  // Phase B: Hydrate full job descriptions for top diverse Greenhouse & SmartRecruiters shortlist jobs in parallel
  if (hydrateGreenhouseDescriptions) {
    const ghToHydrate = shortlist.filter((j) => j.ats === 'Greenhouse' && j.ghJobId && !j.description).slice(0, 14);
    const srToHydrate = shortlist.filter((j) => j.ats === 'SmartRecruiters' && j.srJobId && !j.description).slice(0, 10);

    await Promise.allSettled([
      ...ghToHydrate.map(async (job) => {
        try {
          const detail = await fetchJsonWithTimeout(
            `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(job.boardSlug)}/jobs/${job.ghJobId}`,
            4500
          );
          if (detail?.content) {
            job.description = cleanAtsHtml(detail.content).slice(0, 12000);
            job.descriptionHydrated = true;
          }
          const salMatch = job.description.match(/\$[\d,]{5,7}\s*(?:-|to|–)\s*\$[\d,]{5,7}/i);
          if (salMatch) {
            job.salary = salMatch[0];
          }
        } catch {
          // Fallback summary below handles it cleanly
        }
      }),
      ...srToHydrate.map(async (job) => {
        try {
          const detail = await fetchJsonWithTimeout(
            `https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(job.boardSlug)}/postings/${encodeURIComponent(job.srJobId)}`,
            4500
          );
          const sections = detail?.jobAd?.sections || {};
          const combinedHtml = [
            sections.companyDescription?.text,
            sections.jobDescription?.text,
            sections.qualifications?.text,
            sections.additionalInformation?.text,
          ]
            .filter(Boolean)
            .join('\n\n');
          if (combinedHtml) {
            job.description = cleanAtsHtml(combinedHtml).slice(0, 12000);
            job.descriptionHydrated = true;
          }
          const salMatch = job.description.match(/\$[\d,]{5,7}\s*(?:-|to|–)\s*\$[\d,]{5,7}/i);
          if (salMatch) {
            job.salary = salMatch[0];
          }
        } catch {
          // Fallback stub below handles it cleanly
        }
      }),
    ]);
  }

  // Extract posted salary band from Ashby/Lever descriptions too when present
  for (const job of shortlist) {
    if (job.salary === 'Listed on employer ATS' && job.description) {
      const salMatch = job.description.match(/\$[\d,]{5,7}\s*(?:-|to|–)\s*\$[\d,]{5,7}/i);
      if (salMatch) job.salary = salMatch[0];
    }
    if (!job.description) {
      job.description =
        job._srStub ||
        `${job.title} at ${job.company} (${job.location}). Direct employer opening verified on ${job.ats}. Click the direct employer link to view the full posting and apply.`;
      job.descriptionHydrated = false;
    }
    // Preserve compact public ATS lookup IDs so users can hydrate any un-hydrated Greenhouse/SmartRecruiters
    // posting on demand when opening "Full Job Description"
    if (job.boardSlug) job.atsBoardSlug = job.boardSlug;
    if (job.ghJobId) job.atsJobId = String(job.ghJobId);
    if (job.srJobId) job.atsJobId = String(job.srJobId);
    delete job.ghJobId;
    delete job.srJobId;
    delete job._srStub;
    delete job.boardSlug;
  }

  return {
    jobs: shortlist.slice(0, limit),
    boardsScanned,
    totalBoardsAttempted: boards.length,
    totalFreshFound: rawCandidates.length,
    domainMatchedCount: uniqueJobs.length,
    maxAgeDays: Math.max(1, Number(maxAgeDays) || 14),
    errors,
  };
}

// On-demand full job description hydrator for Greenhouse / SmartRecruiters cards
// when a user opens "Full Job Description" on a job that only had a stub summary.
export async function fetchFullAtsJobDescription(job) {
  if (!job) return { ok: false, description: '' };
  if (job.descriptionHydrated && String(job.description || '').length > 220) {
    return { ok: true, description: job.description, salary: job.salary };
  }
  if (isZeroCloudModeActive()) {
    return { ok: false, zeroCloudBlocked: true, description: job.description || '' };
  }
  const slug = job.atsBoardSlug || '';
  const jobId = job.atsJobId || '';
  try {
    if (job.ats === 'Greenhouse' && slug && jobId) {
      const detail = await fetchJsonWithTimeout(
        `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(slug)}/jobs/${encodeURIComponent(jobId)}`,
        5500
      );
      if (detail?.content) {
        const description = cleanAtsHtml(detail.content).slice(0, 12000);
        const salMatch = description.match(/\$[\d,]{5,7}\s*(?:-|to|–)\s*\$[\d,]{5,7}/i);
        return { ok: true, description, salary: salMatch ? salMatch[0] : job.salary };
      }
    }
    if (job.ats === 'SmartRecruiters' && slug && jobId) {
      const detail = await fetchJsonWithTimeout(
        `https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(slug)}/postings/${encodeURIComponent(jobId)}`,
        5500
      );
      const sections = detail?.jobAd?.sections || {};
      const combinedHtml = [
        sections.companyDescription?.text,
        sections.jobDescription?.text,
        sections.qualifications?.text,
        sections.additionalInformation?.text,
      ]
        .filter(Boolean)
        .join('\n\n');
      if (combinedHtml) {
        const description = cleanAtsHtml(combinedHtml).slice(0, 12000);
        const salMatch = description.match(/\$[\d,]{5,7}\s*(?:-|to|–)\s*\$[\d,]{5,7}/i);
        return { ok: true, description, salary: salMatch ? salMatch[0] : job.salary };
      }
    }
  } catch {
    // Graceful fallback to existing description
  }
  return { ok: false, description: job.description || '' };
}

// =========================================================================
// OFFICIAL COMPANY JOB POSTING LOOKUP (for Step 1 Gia Resume Updater)
// Looks up a company's official ATS board (Greenhouse, Ashby, Lever, SmartRecruiters)
// to pull official role responsibilities matching the candidate's job title.
// Respects Zero-Cloud Local Mode (0 outbound requests when Local-Only Mode is ON).
// =========================================================================
const TITLE_STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'senior', 'sr', 'jr', 'junior', 'lead', 'staff',
  'principal', 'associate', 'assistant', 'intern', 'i', 'ii', 'iii', 'iv', 'v',
]);

function scoreTitleSimilarity(postingTitle = '', targetTitle = '') {
  const a = String(postingTitle || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').trim();
  const b = String(targetTitle || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').trim();
  if (!a || !b) return 0;
  if (a === b) return 100;
  if (a.includes(b) || b.includes(a)) return 85;
  const aWords = new Set(a.split(/\s+/).filter((w) => w.length >= 2 && !TITLE_STOPWORDS.has(w)));
  const bWords = b.split(/\s+/).filter((w) => w.length >= 2 && !TITLE_STOPWORDS.has(w));
  if (!bWords.length || !aWords.size) return 0;
  let hits = 0;
  for (const w of bWords) {
    if (aWords.has(w) || [...aWords].some((aw) => aw.startsWith(w) || w.startsWith(aw))) {
      hits += 1;
    }
  }
  return Math.round((hits / Math.max(bWords.length, 1)) * 75);
}

export async function findOfficialJobPostingByCompanyTitle(companyName = '', roleTitle = '') {
  if (isZeroCloudModeActive()) {
    return { ok: false, zeroCloudBlocked: true, error: 'Zero-Cloud Local Mode is ON.' };
  }
  const cleanCompany = String(companyName || '').trim();
  const cleanTitle = String(roleTitle || '').trim();
  if (!cleanCompany || cleanCompany.length < 2) {
    return { ok: false, error: 'Company name is required.' };
  }

  const normCo = cleanCompany.toLowerCase().replace(/[^a-z0-9]+/g, '');
  const slugCo = cleanCompany.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  // 1. Check all verified ATS boards across every domain first
  const seenBoard = new Set();
  const candidateBoards = [];
  for (const list of Object.values(VERIFIED_ATS_BOARDS)) {
    for (const b of list || []) {
      const bNorm = String(b.name || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
      const sNorm = String(b.slug || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
      if (bNorm === normCo || sNorm === normCo || (normCo.length >= 4 && (bNorm.includes(normCo) || normCo.includes(bNorm)))) {
        const key = `${b.ats}:${b.slug}`;
        if (!seenBoard.has(key)) {
          seenBoard.add(key);
          candidateBoards.push(b);
        }
      }
    }
  }

  // 2. If not already in our verified directory, probe official public Greenhouse/Ashby/Lever/SmartRecruiters slugs cleanly
  if (!candidateBoards.length && normCo.length >= 2) {
    candidateBoards.push(
      { ats: 'gh', slug: normCo, name: cleanCompany },
      { ats: 'ashby', slug: normCo, name: cleanCompany },
      { ats: 'lever', slug: slugCo || normCo, name: cleanCompany },
      { ats: 'sr', slug: cleanCompany.replace(/[^a-zA-Z0-9]/g, ''), name: cleanCompany }
    );
  }

  const allMatches = [];
  await Promise.allSettled(
    candidateBoards.slice(0, 4).map(async (board) => {
      if (board.ats === 'gh') {
        const data = await fetchJsonWithTimeout(
          `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(board.slug)}/jobs`,
          4500
        );
        for (const j of data.jobs || []) {
          const score = scoreTitleSimilarity(j.title, cleanTitle);
          if (score >= 30 || (!cleanTitle && j.title)) {
            allMatches.push({
              score,
              ats: 'Greenhouse',
              boardSlug: board.slug,
              ghJobId: j.id,
              company: j.company_name || board.name,
              title: String(j.title || '').trim(),
              location: j.location?.name || '',
              applyUrl: String(j.absolute_url || ''),
              description: '',
            });
          }
        }
      } else if (board.ats === 'ashby') {
        const data = await fetchJsonWithTimeout(
          `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(board.slug)}`,
          4500
        );
        for (const j of data.jobs || []) {
          const score = scoreTitleSimilarity(j.title, cleanTitle);
          if (score >= 30 || (!cleanTitle && j.title)) {
            allMatches.push({
              score,
              ats: 'Ashby',
              company: board.name,
              title: String(j.title || '').trim(),
              location: j.location || (j.isRemote ? 'Remote' : ''),
              applyUrl: String(j.jobUrl || j.applyUrl || ''),
              description: cleanAtsHtml(j.descriptionHtml || j.descriptionPlain || '').slice(0, 5000),
            });
          }
        }
      } else if (board.ats === 'lever') {
        const data = await fetchJsonWithTimeout(
          `https://api.lever.co/v0/postings/${encodeURIComponent(board.slug)}?mode=json`,
          4500
        );
        if (!Array.isArray(data)) return;
        for (const j of data) {
          const title = String(j.text || '').trim();
          const score = scoreTitleSimilarity(title, cleanTitle);
          if (score >= 30 || (!cleanTitle && title)) {
            const listText = (j.lists || [])
              .map((l) => `${l.text || ''}:\n${cleanAtsHtml(l.content || '')}`)
              .join('\n');
            allMatches.push({
              score,
              ats: 'Lever',
              company: board.name,
              title,
              location: j.categories?.location || '',
              applyUrl: String(j.hostedUrl || j.applyUrl || ''),
              description: [cleanAtsHtml(j.descriptionPlain || j.description || ''), listText]
                .filter(Boolean)
                .join('\n')
                .slice(0, 5000),
            });
          }
        }
      } else if (board.ats === 'sr') {
        const data = await fetchJsonWithTimeout(
          `https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(board.slug)}/postings?limit=25`,
          4500
        );
        for (const j of data.content || []) {
          const title = String(j.name || '').trim();
          const score = scoreTitleSimilarity(title, cleanTitle);
          if (score >= 30 || (!cleanTitle && title)) {
            allMatches.push({
              score,
              ats: 'SmartRecruiters',
              boardSlug: board.slug,
              srJobId: j.id,
              company: j.company?.name || board.name,
              title,
              location: [j.location?.city, j.location?.region].filter(Boolean).join(', '),
              applyUrl: `https://jobs.smartrecruiters.com/${encodeURIComponent(board.slug)}/${encodeURIComponent(j.id)}`,
              description: '',
            });
          }
        }
      }
    })
  );

  if (!allMatches.length) {
    return {
      ok: false,
      error: `No open public posting for "${cleanTitle || 'this role'}" was found on ${cleanCompany}'s direct ATS board.`,
    };
  }

  allMatches.sort((a, b) => b.score - a.score);
  const best = allMatches[0];

  // Hydrate full official description for Greenhouse or SmartRecruiters
  try {
    if (best.ats === 'Greenhouse' && best.ghJobId) {
      const detail = await fetchJsonWithTimeout(
        `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(best.boardSlug)}/jobs/${best.ghJobId}`,
        4500
      );
      if (detail?.content) {
        best.description = cleanAtsHtml(detail.content).slice(0, 5000);
      }
    } else if (best.ats === 'SmartRecruiters' && best.srJobId) {
      const detail = await fetchJsonWithTimeout(
        `https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(best.boardSlug)}/postings/${encodeURIComponent(best.srJobId)}`,
        4500
      );
      const sec = detail?.jobAd?.sections || {};
      const combined = [sec.jobDescription?.text, sec.qualifications?.text, sec.additionalInformation?.text]
        .filter(Boolean)
        .join('\n');
      if (combined) {
        best.description = cleanAtsHtml(combined).slice(0, 5000);
      }
    }
  } catch {}

  if (!best.description || best.description.length < 80) {
    return { ok: false, error: 'Matched an official posting header, but its full description was empty.' };
  }

  return {
    ok: true,
    title: best.title,
    company: best.company,
    location: best.location,
    applyUrl: best.applyUrl,
    source: `${best.company} Official ${best.ats} Career Portal`,
    description: best.description,
    matchScore: best.score,
  };
}

