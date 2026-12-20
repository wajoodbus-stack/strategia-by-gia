// Zero-Knowledge Privacy & OPSEC Shield for StrateGia
// Protects security clearances, home street addresses, contact info, and personal identity:
// 1. Upload-Time Sanitizer: strips home street addresses/ZIPs to City, State only; strips SSN/DOB/IDs;
//    isolates security clearances into a strictly local-only vault (never sent to cloud AI or civilian exports).
// 2. Hard Zero-Cloud Local-Only Mode: blocks 100% of outbound Google Gemini API calls (auto-enabled on clearance).
// 3. Bidirectional Outbound AI Tokenizer: strips Name, Email, Phone, LinkedIn, Street Address, ZIP, SSN/DOB,
//    and ALL clearance phrases BEFORE any prompt leaves the browser (and re-hydrates Name only locally).

const ZERO_CLOUD_SESSION_KEY = 'strategia_zero_cloud_mode_v1';
const TAB_ONLY_SESSION_KEY = 'strategia_tab_only_storage_v1';

// In-memory privacy state (never logged, never transmitted)
let memoryZeroCloud = false;
let memoryTabOnly = false;
let activeIdentity = {
  fullName: '',
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  linkedin: '',
  location: '',
  clearances: [],
};

import { escapeRx } from './constants.js';

// Comprehensive Security Clearance & OPSEC Detectors
export const CLEARANCE_PHRASE_RX =
  /\b(?:active\s+|current\s+|eligible\s+for\s+|interim\s+|dod\s+|doe\s+|dhs\s+|ic\s+|nato\s+)?(?:ts\s*\/\s*sci(?:\s+with\s+(?:ci|full[- ]?scope|lifestyle)?\s*poly(?:graph)?)?|top[- ]secret(?:\s*\/\s*sci)?(?:\s+clearance)?(?:\s+with\s+(?:ci|full[- ]?scope|lifestyle)?\s*poly(?:graph)?)?|ts\s+clearance|sci[- ]?eligible|ts[- ]?eligible|yankee\s+white(?:\s+clearance)?|sap\s*\/\s*sar(?:\s+program)?(?:\s+access)?|secret[- ]level(?:\s+(?:dod|security))?(?:\s+clearance)?|secret\s+(?:security\s+)?clearance|nato\s+secret(?:\s+clearance)?|active\s+secret\b|confidential\s+(?:security\s+)?clearance|public\s+trust(?:\s+(?:clearance|suitability|tier\s*\d|moderate|high))?|security\s+clearance(?:\s*[:\-]\s*(?:active\s+)?(?:top[- ]secret|ts\/sci|secret|public\s+trust|confidential))?|(?:ci|full[- ]?scope|counterintelligence|lifestyle)\s+polygraph|\b(?:doe\s+)?q[- ]?cleared\b|\b(?:doe\s+)?l[- ]?cleared\b|\bq\s+clearance\b|\bl\s+clearance\b|\bsf[- ]?86\b)\b/gi;

export const CLEARANCE_CERT_RX =
  /\b(ts\s*\/\s*sci|top[- ]secret|ts\s+clearance|sci[- ]?eligible|ts[- ]?eligible|yankee\s+white|sap\s*\/\s*sar|secret[- ]level|secret\s+clearance|nato\s+secret|active\s+secret|security\s+clearance|public\s+trust|polygraph|q[- ]?cleared|l[- ]?cleared|q\s+clearance|l\s+clearance|dod\s+clearance|confidential\s+clearance|sf[- ]?86)\b/i;

// Street address & ZIP code detectors
const STREET_SUFFIX_RX =
  /\b\d{1,6}\s+[A-Za-z0-9.\-'\s]{2,42}\b(?:Street|St\.?|Avenue|Ave\.?|Road|Rd\.?|Boulevard|Blvd\.?|Drive|Dr\.?|Lane|Ln\.?|Court|Ct\.?|Way|Place|Pl\.?|Circle|Cir\.?|Parkway|Pkwy\.?|Terrace|Ter\.?|Trail|Trl\.?|Highway|Hwy\.?|Pike)\b(?:\s*,?\s*(?:Apt\.?|Apartment|Unit|Suite|Ste\.?|Floor|Fl\.?|#)\s*[A-Za-z0-9-]+)?/gi;

const PO_BOX_RX = /\bP\.?\s*O\.?\s*Box\s+\d+\b/gi;
const APT_UNIT_RX = /\b(?:Apt\.?|Apartment|Unit|Suite|Ste\.?)\s*[A-Za-z0-9-]+\b/gi;
const ZIP_RX = /\b\d{5}(?:-\d{4})?\b/g;
// Contextual ZIP matcher for free-text prompts so standards like "ISO 27001" or "NIST 80053" are preserved while real US ZIP codes are always redacted
const CONTEXTUAL_ZIP_RX =
  /(\b(?:AL|AK|AZ|AR|CA|CO|CT|DE|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY|DC|ZIP(?:\s+Code)?|Postal(?:\s+Code)?)\s*,?\s*)\b\d{5}(?:-\d{4})?\b|\b\d{5}-\d{4}\b/gi;

// Hard-forbidden ultra-sensitive PII (NEVER store or transmit)
const SSN_RX = /\b\d{3}-\d{2}-\d{4}\b/g;
const DOB_RX = /\b(?:date\s+of\s+birth|d\.?o\.?b\.?)\s*[:\-]?\s*(?:\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}|[A-Za-z]+\s+\d{1,2},?\s+\d{4})/gi;
const GOV_ID_RX = /\b(?:passport|driver'?s?\s+license|dl|ssn|social\s+security)\s*(?:#|no\.?|number)?\s*[:\-]?\s*[A-Za-z0-9-]{5,18}\b/gi;

// Contact PII patterns for outbound AI scrubbing (US + international phones)
const EMAIL_RX = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const PHONE_RX = /\b(?:\+?1[-.\s]?)?(?:\(\d{3}\)|\d{3})[-.\s]?\d{3}[-.\s]?\d{4}\b/g;
const INTL_PHONE_RX = /\+\d{1,3}[\s.-]?(?:\(\d{1,4}\)[\s.-]?)?(?:\d[\s.-]?){7,13}\d\b/g;
const LINKEDIN_RX = /(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[A-Za-z0-9_%-]+\/?/gi;

// Strip raw HTML/script tags from uploaded or pasted text so XSS tags never persist in profile fields or plain-text exports
export function stripHtmlTags(raw = '') {
  return String(raw || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<\/?[a-z][^>]*>/gi, ' ')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

export function isZeroCloudModeActive() {
  if (memoryZeroCloud) return true;
  try {
    if (typeof sessionStorage !== 'undefined') {
      return sessionStorage.getItem(ZERO_CLOUD_SESSION_KEY) === '1';
    }
  } catch {}
  return false;
}

export function setZeroCloudModeActive(enabled) {
  memoryZeroCloud = Boolean(enabled);
  try {
    if (typeof sessionStorage !== 'undefined') {
      if (memoryZeroCloud) sessionStorage.setItem(ZERO_CLOUD_SESSION_KEY, '1');
      else sessionStorage.removeItem(ZERO_CLOUD_SESSION_KEY);
    }
  } catch {}
}

export function isTabOnlyStorageActive() {
  if (memoryTabOnly) return true;
  try {
    if (typeof sessionStorage !== 'undefined') {
      return sessionStorage.getItem(TAB_ONLY_SESSION_KEY) === '1';
    }
  } catch {}
  return false;
}

export function setTabOnlyStorageActive(enabled) {
  memoryTabOnly = Boolean(enabled);
  try {
    if (typeof sessionStorage !== 'undefined') {
      if (memoryTabOnly) sessionStorage.setItem(TAB_ONLY_SESSION_KEY, '1');
      else sessionStorage.removeItem(TAB_ONLY_SESSION_KEY);
    }
  } catch {}
}

// Returns sessionStorage when Tab-Only Auto-Wipe Mode is active so ZERO secondary caches/logs touch disk localStorage
export function getPrivacySafeStorage() {
  if (isTabOnlyStorageActive()) {
    return typeof sessionStorage !== 'undefined' ? sessionStorage : null;
  }
  return typeof localStorage !== 'undefined' ? localStorage : null;
}

export function setActivePrivacyIdentity(resume) {
  if (!resume) return;
  const fullName = String(resume?.contact?.fullName || '').trim();
  const parts = fullName.split(/\s+/).filter((p) => p.length >= 2);
  activeIdentity = {
    fullName,
    firstName: parts[0] || '',
    lastName: parts.length > 1 ? parts[parts.length - 1] : '',
    email: String(resume?.contact?.email || '').trim(),
    phone: String(resume?.contact?.phone || '').trim(),
    linkedin: String(resume?.contact?.linkedin || resume?.contact?.linkedinUrl || '').trim(),
    location: String(resume?.contact?.location || '').trim(),
    clearances: Array.isArray(resume?.localClearanceVault) ? resume.localClearanceVault : [],
  };
}

export function clearActivePrivacyIdentity() {
  activeIdentity = {
    fullName: '',
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    linkedin: '',
    location: '',
    clearances: [],
  };
}

// Reduce any home street address / apartment / ZIP down to "City, State" only
export function stripStreetAddressToCityState(rawLocation = '') {
  const original = String(rawLocation || '').trim();
  if (!original) {
    return { cleaned: '', hadStreetAddress: false, hadZipCode: false };
  }

  let s = original;
  const hadStreet = STREET_SUFFIX_RX.test(s) || PO_BOX_RX.test(s) || APT_UNIT_RX.test(s);
  STREET_SUFFIX_RX.lastIndex = 0;
  PO_BOX_RX.lastIndex = 0;
  APT_UNIT_RX.lastIndex = 0;

  const hadZip = ZIP_RX.test(s);
  ZIP_RX.lastIndex = 0;

  // Prefer extracting explicit "City, ST" or "City, State" directly when street/ZIP present
  const cityStateMatch = s.match(
    /\b([A-Z][a-zA-Z.'-]+(?:\s+[A-Z][a-zA-Z.'-]+){0,2})\s*,\s*(AL|AK|AZ|AR|CA|CO|CT|DE|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY|DC|D\.C\.|District of Columbia|Remote)\b/
  );

  if ((hadStreet || hadZip) && cityStateMatch) {
    const remoteSuffix = /\bremote\b/i.test(s) && !/remote/i.test(cityStateMatch[2]) ? ' (Open to Remote)' : '';
    return {
      cleaned: `${cityStateMatch[1].trim()}, ${cityStateMatch[2].trim()}${remoteSuffix}`,
      hadStreetAddress: hadStreet,
      hadZipCode: hadZip,
    };
  }

  // Fallback strip street + apt + PO box + ZIP cleanly
  s = s
    .replace(STREET_SUFFIX_RX, '')
    .replace(PO_BOX_RX, '')
    .replace(APT_UNIT_RX, '')
    .replace(ZIP_RX, '')
    .replace(/^[\s,|•-]+|[\s,|•-]+$/g, '')
    .replace(/\s*,\s*,+/g, ',')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return {
    cleaned: s || (hadStreet ? 'United States' : original),
    hadStreetAddress: hadStreet,
    hadZipCode: hadZip,
  };
}

export function stripForbiddenPii(text = '') {
  let out = String(text || '');
  const strippedTypes = [];
  if (SSN_RX.test(out)) {
    strippedTypes.push('SSN');
    out = out.replace(SSN_RX, '[redacted]');
  }
  SSN_RX.lastIndex = 0;
  if (DOB_RX.test(out)) {
    strippedTypes.push('Date of Birth');
    out = out.replace(DOB_RX, '[redacted]');
  }
  DOB_RX.lastIndex = 0;
  if (GOV_ID_RX.test(out)) {
    strippedTypes.push('Government ID / Passport');
    out = out.replace(GOV_ID_RX, '[redacted]');
  }
  GOV_ID_RX.lastIndex = 0;
  return { cleaned: out, strippedTypes };
}

export function extractAndStripClearances(text = '') {
  const raw = String(text || '');
  const found = [];
  const cleaned = raw
    .replace(CLEARANCE_PHRASE_RX, (match) => {
      const cleanMatch = match.trim().replace(/\s+/g, ' ');
      if (cleanMatch && !found.some((x) => x.toLowerCase() === cleanMatch.toLowerCase())) {
        found.push(cleanMatch);
      }
      return '';
    })
    .replace(/\b(holding|utilizing|using|maintaining|possessing)\s+(?:an?\s+)?and\s+/gi, '$1 ')
    .replace(/\bwith\s+and\s+/gi, 'with ')
    .replace(/\b(holding|maintaining|possessing)\s+(?:an?\s+)?(?=[.,;]|$)/gi, '')
    .replace(/\(\s*\)/g, '')
    .replace(/\s*[,;|]\s*(?=[.,;|]|$)/g, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([.,;])/g, '$1')
    .trim();
  CLEARANCE_PHRASE_RX.lastIndex = 0;
  return { cleaned, foundClearances: found };
}

// Run locally on resume upload/paste BEFORE saving or running any AI
export function scanAndSanitizeUploadedProfile(profile) {
  if (!profile) return { sanitizedProfile: profile, privacyReport: null };

  const cloned = JSON.parse(JSON.stringify(profile));
  const detectedClearances = [];
  const addClearance = (c) => {
    const clean = String(c || '').trim().replace(/\s+/g, ' ');
    if (clean && !detectedClearances.some((x) => x.toLowerCase() === clean.toLowerCase())) {
      detectedClearances.push(clean);
    }
  };
  const strippedForbiddenTypes = new Set();

  // 1. Strip full home street addresses & ZIP codes -> City, State only
  const locRes = stripStreetAddressToCityState(cloned.contact?.location || '');
  if (cloned.contact) {
    cloned.contact.location = locRes.cleaned;
  }

  // 2. Strip hard-forbidden PII (SSN/DOB/Passport) from contact, summary, education, notes
  for (const field of ['summary', 'education', 'unlistedNotes']) {
    if (cloned[field]) {
      const pii = stripForbiddenPii(cloned[field]);
      pii.strippedTypes.forEach((t) => strippedForbiddenTypes.add(t));
      // Also strip any street address accidentally embedded in summary/notes
      let txt = pii.cleaned.replace(STREET_SUFFIX_RX, '[city/state only]');
      STREET_SUFFIX_RX.lastIndex = 0;
      const cl = extractAndStripClearances(txt);
      cl.foundClearances.forEach(addClearance);
      cloned[field] = cl.cleaned;
    }
  }

  // 3. Separate clearances out of certifications into strictly local-only vault
  const cleanCerts = [];
  for (const cert of cloned.certifications || []) {
    const pii = stripForbiddenPii(cert);
    pii.strippedTypes.forEach((t) => strippedForbiddenTypes.add(t));
    if (CLEARANCE_CERT_RX.test(pii.cleaned)) {
      addClearance(pii.cleaned);
    } else {
      const cl = extractAndStripClearances(pii.cleaned);
      cl.foundClearances.forEach(addClearance);
      if (cl.cleaned) cleanCerts.push(cl.cleaned);
    }
  }
  cloned.certifications = cleanCerts;

  // 4. Separate clearances out of skills & core competencies
  cloned.technicalProficiencies = (cloned.technicalProficiencies || []).filter((sk) => {
    if (CLEARANCE_CERT_RX.test(sk)) {
      addClearance(sk);
      return false;
    }
    return true;
  });
  cloned.coreCompetencies = (cloned.coreCompetencies || []).filter((sk) => {
    if (CLEARANCE_CERT_RX.test(sk)) {
      addClearance(sk);
      return false;
    }
    return true;
  });

  // 5. Scan work experience bullets & locations for clearances, street addresses, and forbidden PII
  let roleHadStreetOrZip = false;
  cloned.experience = (cloned.experience || []).map((role) => {
    const rLoc = stripStreetAddressToCityState(role.location || '');
    if (rLoc.hadStreetAddress || rLoc.hadZipCode) roleHadStreetOrZip = true;
    const facts = (role.facts || [])
      .map((f) => {
        const pii = stripForbiddenPii(f.text || '');
        pii.strippedTypes.forEach((t) => strippedForbiddenTypes.add(t));
        const cl = extractAndStripClearances(pii.cleaned);
        cl.foundClearances.forEach(addClearance);
        return { ...f, text: cl.cleaned };
      })
      .filter((f) => f.text && f.text.length >= 6);
    return { ...role, location: rLoc.cleaned, facts };
  });

  // Store detected clearances ONLY in localClearanceVault (never sent to cloud AI, hidden on civilian exports by default)
  const existingVault = Array.isArray(cloned.localClearanceVault) ? cloned.localClearanceVault : [];
  cloned.localClearanceVault = [...new Set([...existingVault, ...detectedClearances])];

  const hadClearance = cloned.localClearanceVault.length > 0;
  const hadAddressCleanup = locRes.hadStreetAddress || locRes.hadZipCode || roleHadStreetOrZip;
  const hadForbiddenPii = strippedForbiddenTypes.size > 0;

  const summaryLines = [];
  if (hadClearance) {
    summaryLines.push(
      `Security clearance detected (${cloned.localClearanceVault.join(', ')}) — isolated into a local-only vault, excluded from civilian exports, and Zero-Cloud Local Mode was automatically turned ON so 0 bytes go to Google.`
    );
  }
  if (hadAddressCleanup) {
    summaryLines.push(
      `Street address / ZIP code stripped down to City, State only ("${locRes.cleaned || 'City, State'}") to protect your location privacy.`
    );
  }
  if (hadForbiddenPii) {
    summaryLines.push(
      `Removed ultra-sensitive personal IDs (${[...strippedForbiddenTypes].join(', ')}) before saving.`
    );
  }

  const privacyReport = {
    triggered: hadClearance || hadAddressCleanup || hadForbiddenPii,
    hadClearance,
    detectedClearances: cloned.localClearanceVault,
    hadStreetAddress: locRes.hadStreetAddress || roleHadStreetOrZip,
    hadZipCode: locRes.hadZipCode,
    cleanedLocation: locRes.cleaned,
    strippedForbiddenPii: [...strippedForbiddenTypes],
    autoEnabledZeroCloud: hadClearance,
    autoEnabledTabOnlyStorage: hadClearance,
    summaryLines,
  };

  return { sanitizedProfile: cloned, privacyReport };
}

// Sanitize free-form notes entered in Step 4 Relevant Experience Weaver or Step 1 Gia Editor so clearances, street addresses, and SSNs never bypass Privacy Shield!
export function sanitizeUserNoteForOpsec(rawText = '') {
  const htmlClean = stripHtmlTags(rawText);
  const pii = stripForbiddenPii(htmlClean);
  let txt = pii.cleaned;
  let strippedAddress = false;
  if (STREET_SUFFIX_RX.test(txt) || PO_BOX_RX.test(txt) || APT_UNIT_RX.test(txt)) {
    strippedAddress = true;
    STREET_SUFFIX_RX.lastIndex = 0;
    PO_BOX_RX.lastIndex = 0;
    APT_UNIT_RX.lastIndex = 0;
    txt = txt
      .replace(STREET_SUFFIX_RX, '')
      .replace(PO_BOX_RX, '')
      .replace(APT_UNIT_RX, '');
  }
  STREET_SUFFIX_RX.lastIndex = 0;
  PO_BOX_RX.lastIndex = 0;
  APT_UNIT_RX.lastIndex = 0;

  if (CONTEXTUAL_ZIP_RX.test(txt)) {
    strippedAddress = true;
    CONTEXTUAL_ZIP_RX.lastIndex = 0;
    txt = txt.replace(CONTEXTUAL_ZIP_RX, (_, prefix) => (prefix ? prefix.trim() : ''));
  }
  CONTEXTUAL_ZIP_RX.lastIndex = 0;

  const cl = extractAndStripClearances(txt);
  const cleaned = cl.cleaned
    .replace(/\bat\s*,\s*/gi, 'in ')
    .replace(/\b(?:while\s+holding|holding|with)\s+(?:an?\s+)?(?=[.,;\s]|$)/gi, '')
    .replace(/\s*,\s*,+/g, ',')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([.,;])/g, '$1')
    .trim();

  const notices = [];
  if (cl.foundClearances.length) {
    notices.push(`Security clearance (${cl.foundClearances.join(', ')}) stripped for OPSEC safety — manage clearance visibility only via Privacy Shield / Step 5.`);
  }
  if (strippedAddress) {
    notices.push('Street address / ZIP code removed to protect location privacy.');
  }
  if (pii.strippedTypes.length) {
    notices.push(`Removed sensitive ID (${pii.strippedTypes.join(', ')}).`);
  }
  return {
    cleaned,
    foundClearances: cl.foundClearances,
    strippedAddress,
    strippedForbiddenTypes: pii.strippedTypes,
    triggered: notices.length > 0,
    privacyNotice: notices.join(' '),
  };
}

// Mandatory Zero-Knowledge Outbound AI Scrubber + Token Map
// Guarantees Google Gemini NEVER sees full name, email, phone, LinkedIn, street address, Apt/Unit, ZIP, SSN/DOB, or clearances.
export function anonymizePromptForCloudAi(promptText = '', identityOverride = null) {
  const id = identityOverride || activeIdentity;
  let scrubbed = String(promptText || '');
  const tokenMap = [];

  // 1. Strip exact user email, phone, LinkedIn FIRST (so name tokens inside emails/handles never break regexes!)
  for (const exactPii of [id?.email, id?.phone, id?.linkedin]) {
    if (exactPii && exactPii.length >= 5) {
      scrubbed = scrubbed.replace(new RegExp(escapeRx(exactPii), 'gi'), '[REDACTED_CONTACT]');
    }
  }

  // 2. Strip ALL generic emails, US & international phone numbers, LinkedIn URLs, street addresses, Apt/Unit, PO boxes, contextual ZIP codes, SSNs, DOBs
  scrubbed = scrubbed
    .replace(EMAIL_RX, '[REDACTED_EMAIL]')
    .replace(PHONE_RX, '[REDACTED_PHONE]')
    .replace(INTL_PHONE_RX, '[REDACTED_PHONE]')
    .replace(LINKEDIN_RX, '[REDACTED_PROFILE]')
    .replace(STREET_SUFFIX_RX, '[REDACTED_ADDRESS]')
    .replace(PO_BOX_RX, '[REDACTED_ADDRESS]')
    .replace(APT_UNIT_RX, '[REDACTED_UNIT]')
    .replace(CONTEXTUAL_ZIP_RX, (_, prefix) => (prefix ? `${prefix}[REDACTED_ZIP]` : '[REDACTED_ZIP]'))
    .replace(SSN_RX, '[REDACTED_ID]')
    .replace(DOB_RX, '[REDACTED_DOB]')
    .replace(GOV_ID_RX, '[REDACTED_ID]');

  EMAIL_RX.lastIndex = 0;
  PHONE_RX.lastIndex = 0;
  INTL_PHONE_RX.lastIndex = 0;
  LINKEDIN_RX.lastIndex = 0;
  STREET_SUFFIX_RX.lastIndex = 0;
  PO_BOX_RX.lastIndex = 0;
  APT_UNIT_RX.lastIndex = 0;
  CONTEXTUAL_ZIP_RX.lastIndex = 0;
  SSN_RX.lastIndex = 0;
  DOB_RX.lastIndex = 0;
  GOV_ID_RX.lastIndex = 0;

  // 3. Strip explicit vaulted clearances + ALL generic security clearance & polygraph patterns (NEVER send to Google!)
  for (const c of id?.clearances || []) {
    if (c && c.length >= 4) {
      scrubbed = scrubbed.replace(new RegExp(escapeRx(c), 'gi'), '[SECURITY_CREDENTIAL]');
    }
  }
  scrubbed = scrubbed.replace(CLEARANCE_PHRASE_RX, '[SECURITY_CREDENTIAL]');
  CLEARANCE_PHRASE_RX.lastIndex = 0;

  // 4. Finally tokenize candidate Full Name / First Name / Last Name (including 2-letter names like Li / Wu with case-sensitive word boundary!)
  if (id?.fullName && id.fullName.length >= 3) {
    const rx = new RegExp(escapeRx(id.fullName), 'gi');
    if (rx.test(scrubbed)) {
      scrubbed = scrubbed.replace(rx, '[CANDIDATE]');
      tokenMap.push({ token: '[CANDIDATE]', value: id.fullName });
    }
  }
  if (id?.firstName && id.firstName.length >= 2) {
    const flags = id.firstName.length === 2 ? 'g' : 'gi';
    const rxFirst = new RegExp(`\\b${escapeRx(id.firstName)}\\b`, flags);
    if (rxFirst.test(scrubbed)) {
      scrubbed = scrubbed.replace(rxFirst, '[CANDIDATE_FIRST]');
      tokenMap.push({ token: '[CANDIDATE_FIRST]', value: id.firstName });
    }
  }
  if (id?.lastName && id.lastName.length >= 2) {
    const flags = id.lastName.length === 2 ? 'g' : 'gi';
    const rxLast = new RegExp(`\\b${escapeRx(id.lastName)}\\b`, flags);
    if (rxLast.test(scrubbed)) {
      scrubbed = scrubbed.replace(rxLast, '[CANDIDATE_LAST]');
      tokenMap.push({ token: '[CANDIDATE_LAST]', value: id.lastName });
    }
  }

  return { scrubbedPrompt: scrubbed, tokenMap };
}

// Restore ONLY non-sensitive candidate name tokens locally inside the user's browser
export function rehydrateAiResponse(responseText = '', tokenMap = []) {
  let out = String(responseText || '');
  for (const { token, value } of tokenMap || []) {
    if (!token || !value) continue;
    out = out.replace(new RegExp(escapeRx(token), 'g'), value);
  }
  // Never leave raw placeholder text visible to user if AI echoed a redacted credential token
  out = out
    .replace(/\[SECURITY_CREDENTIAL\]/g, 'relevant credential')
    .replace(/\[REDACTED_(?:CONTACT|EMAIL|PHONE|PROFILE|ADDRESS|UNIT|ZIP|ID|DOB)\]/g, '');
  return out;
}

// Pure regex scrubber safe to mirror on server-side /api/gemini.js
export function scrubOutboundPromptPii(promptText = '') {
  return anonymizePromptForCloudAi(promptText, null).scrubbedPrompt;
}
