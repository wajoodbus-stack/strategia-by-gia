import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  SlidersHorizontal,
  Download,
  FileText,
  Copy,
  Check,
  ExternalLink,
  Printer,
  RefreshCw,
  X,
  Upload,
  ShieldCheck,
  Sparkles,
  FileUp,
  ClipboardPaste,
  Lock,
  Users,
  MessageCircle,
  Share2,
  Building2,
  Star,
  Link2,
  Plus,
  Trash2,
  RotateCcw,
  GitMerge,
  Pencil,
  ArrowUp,
  ArrowDown,
  GripVertical,
  Eye,
} from 'lucide-react';
import { DEFAULT_GEMINI_MODEL, METRIC_REGEX } from './constants.js';

function moveArrayItem(arr, fromIdx, toIdx) {
  const list = Array.isArray(arr) ? [...arr] : [];
  if (fromIdx < 0 || toIdx < 0 || fromIdx >= list.length || toIdx >= list.length || fromIdx === toIdx) return list;
  const [moved] = list.splice(fromIdx, 1);
  list.splice(toIdx, 0, moved);
  return list;
}
import { SAMPLE_RESUME, SAMPLE_JOBS } from './sampleProfile.js';
import { getCompanyIntelligence, diversifyAndRankJobs } from './companyIntelligence.js';
import { sanitizeUrl } from './urlUtils.js';
import { extractFirstUrl } from './jobUrlFetcher.js';
import { extractTextFromFile, parseResumeTextToProfile } from './resumeParser.js';
import {
  buildDynamicStrengths,
  buildDynamicLaunchers,
  buildDynamicStarterJobs,
  scoreJobAgainstResume,
  fetchLivePublicJobs,
  batchAiMatchJobs,
  parseBulkJobs,
  buildTailoredPacket,
  buildInterviewCheatSheet,
  refinePacketWithGemini,
  auditHumanTone,
  getProfileMeta,
  VERCEL_PROXY_TOKEN,
} from './jobEngine.js';
import {
  RESUME_LAYOUTS,
  buildExportData,
  exportResumePdf,
  exportResumeDocx,
  buildPlainAtsText,
  triggerBlobDownload,
} from './exporters.js';
import {
  auditResumeEditorial,
  autoFixEditorialIssues,
  runFinalExecutiveCraftPass,
  isCurrentRole,
  normalizeResumeRolesTense,
} from './editorialEngine.js';
import { StrateGiaLogo } from './components/StrateGiaLogo.jsx';
import GiaCartoonAvatar from './components/GiaCartoonAvatar.jsx';
import AtsResumePreview from './components/AtsResumePreview.jsx';
import ChunkErrorBoundary from './components/ChunkErrorBoundary.jsx';
import AiCooldownModal from './components/AiCooldownModal.jsx';
import ShareJobModal from './components/ShareJobModal.jsx';
import PrivacyShieldModal from './components/PrivacyShieldModal.jsx';
import LegalComplianceModal from './components/LegalComplianceModal.jsx';
import JobDescriptionModal from './components/JobDescriptionModal.jsx';
import AskGiaStudio from './components/AskGiaStudio.jsx';
import MockNegotiationStudio from './components/MockNegotiationStudio.jsx';
import ResponseCoachStudio from './components/ResponseCoachStudio.jsx';
import RelevantExperiencePanel from './components/RelevantExperiencePanel.jsx';
import {
  applyRelevantExperienceToPacket,
  removeRelevantExperienceFromPacket,
} from './agents/relevantExperienceTailor.js';
import GiaResumeEditor from './components/GiaResumeEditor.jsx';
import FinalResumeTrimmer from './components/FinalResumeTrimmer.jsx';
import FinalResumeTextEditor from './components/FinalResumeTextEditor.jsx';
import UnifiedGiaScoreCard from './components/UnifiedGiaScoreCard.jsx';
import TemplatePickerGallery from './components/TemplatePickerGallery.jsx';
import {
  TAILORING_MODES,
  applyTailoringModeToPacket,
  tightenSingleBullet,
  buildGiaHonestResumeCritique,
} from './agents/giaResumeGraderAgent.js';
import { loadCustomAvatarAssets } from './brand/brandSystem.js';
import {
  scanAndSanitizeUploadedProfile,
  isZeroCloudModeActive,
  setZeroCloudModeActive,
  isTabOnlyStorageActive,
  setTabOnlyStorageActive,
  setActivePrivacyIdentity,
  clearActivePrivacyIdentity,
} from './privacyShield.js';
import {
  getOrCreateActiveUser,
  listLocalUsers,
  switchOrCreateIsolatedUser,
  getUserStorageKey,
  readUserScopedData,
  writeUserScopedData,
  purgePersistentStorageForUser,
  createEphemeralWipedUser,
  clearUserScopedData,
  wipeAllBrowserUserData,
} from './userIsolation.js';
import {
  getDailyQuotaState,
  consumeDailyAiCredit,
  triggerAiSessionCooldown,
  recordJSearchCacheHit,
} from './quotaEngine.js';
import {
  getCareerAiResilience,
  buildResumeLeverageAudit,
  explainJobQualificationWithGia,
} from './agents/laborEconomistAgent.js';

const AdminCommandCenter = lazy(() => import('./components/AdminCommandCenter.jsx'));

const LEGACY_SS_GEMINI_KEY = 'strategia_gemini_key_session_v1';
const SS_GEMINI_MODEL = 'strategia_gemini_model_session_v1';
const TRACKER_STATUSES = ['Queued', 'Approved', 'Applied', 'Interviewing', 'Offer', 'Archived'];

function readUserScopedGeminiKey(uid) {
  try {
    const key = getUserStorageKey(uid, 'gemini_key_v1');
    const sess = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(key) : null;
    if (sess) return sess;
    if (!isTabOnlyStorageActive() && typeof localStorage !== 'undefined') {
      return localStorage.getItem(key) || '';
    }
  } catch {}
  return '';
}

function writeUserScopedGeminiKey(uid, apiKey, { remember = false, tabOnly = false } = {}) {
  try {
    // Always purge deprecated global unscoped key so keys never leak across isolated users
    if (typeof localStorage !== 'undefined') localStorage.removeItem(LEGACY_SS_GEMINI_KEY);
    if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(LEGACY_SS_GEMINI_KEY);
    const key = getUserStorageKey(uid, 'gemini_key_v1');
    if (apiKey) {
      if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(key, apiKey);
      if (remember && !tabOnly && typeof localStorage !== 'undefined') localStorage.setItem(key, apiKey);
      else if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
    } else {
      if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(key);
      if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
    }
  } catch {}
}

function recomputeAudit(packet, resume) {
  const activeBullets = (packet.tailoredRoles || []).flatMap((r) =>
    r.bullets.map((b) => (b.useTailored ? b.tailored : b.original))
  );
  const resumeText = [
    packet.tailoredSummary,
    ...(resume.technicalProficiencies || []),
    ...(resume.coreCompetencies || []),
    ...(packet.addedSkills || []),
    ...activeBullets,
  ]
    .join(' ')
    .toLowerCase();
  const jdSkills = packet.jdSkills || [];
  const coveredKeywords = jdSkills.filter((k) => resumeText.includes(k.toLowerCase()));
  const atsCoveragePct = jdSkills.length ? Math.round((coveredKeywords.length / jdSkills.length) * 100) : 88;
  const toneAudit = auditHumanTone(
    [packet.tailoredSummary, packet.warmDoorNote, ...(packet.screeningAnswers || []).map((q) => q.answer)],
    activeBullets
  );
  const next = { ...packet, atsCoveragePct, coveredKeywords, toneAudit };
  return { ...next, editorialAudit: auditResumeEditorial(next, resume) };
}

function buildStateForResume(resumeInput, seedJobsInput = null) {
  const cloned = JSON.parse(JSON.stringify(resumeInput));
  const resume = {
    ...cloned,
    experience: (cloned.experience || []).map((r) => ({
      ...r,
      isCurrent: isCurrentRole(r.dates, r.isCurrent),
    })),
  };
  const rawJobs = seedJobsInput || (resume.isSample ? SAMPLE_JOBS : buildDynamicStarterJobs(resume));
  const jobs = rawJobs
    .map((j) => {
      const scored = scoreJobAgainstResume(j, resume);
      const locLow = `${scored.location || ''} ${scored.description || ''}`.toLowerCase();
      const workMode = j.workMode || (locLow.includes('remote') ? 'Remote' : locLow.includes('hybrid') ? 'Hybrid' : 'On-Site');
      const roleType = j.roleType || (/transferable|adjacent|pivot/i.test(scored.source || '') ? 'Career Pivot' : 'Direct Fit');
      const salNums = (String(scored.salary || '').match(/\$?(\d{2,3})(?:,(\d{3})|k)/gi) || []).map((m) => {
        const c = m.replace(/[$,]/g, '').toLowerCase();
        return c.endsWith('k') ? parseInt(c, 10) * 1000 : parseInt(c, 10);
      });
      return {
        ...scored,
        workMode,
        roleType,
        salaryNum: salNums.length ? Math.max(...salNums) : 0,
        daysAgo: typeof j.daysAgo === 'number' ? j.daysAgo : 2,
      };
    })
    .sort((a, b) => b.score - a.score);
  const topIds = jobs.filter((j) => j.isTopQualified).slice(0, 3).map((j) => j.id);
  const queueIds = topIds.length ? topIds : jobs.slice(0, 1).map((j) => j.id);
  const packets = {};
  queueIds.forEach((id) => {
    const j = jobs.find((x) => x.id === id);
    if (j) packets[id] = buildTailoredPacket(j, resume);
  });
  const tracker = queueIds.map((id) => {
    const j = jobs.find((x) => x.id === id);
    return {
      id: `trk-${id}`,
      jobId: id,
      company: j.company,
      title: j.title,
      score: j.score,
      dateApplied: '',
      status: 'Queued',
      followUp: 'Review & approve in Step 6',
    };
  });
  return {
    schemaVersion: 3,
    resume,
    jobs,
    queuedJobIds: queueIds,
    activeJobId: queueIds[0] || jobs[0]?.id || '',
    packets,
    tracker,
    savedStrategyCards: [],
  };
}

function isAdminLocation() {
  if (typeof window === 'undefined') return false;
  return (
    window.location.pathname.endsWith('/admin') ||
    window.location.hash === '#admin' ||
    window.location.hash.startsWith('#/admin')
  );
}

function loadIsolatedWorkspace(uid) {
  const parsed = readUserScopedData(uid, 'workspace', null);
  if (parsed?.resume?.contact?.fullName && Array.isArray(parsed?.jobs)) {
    if (!parsed.schemaVersion || parsed.schemaVersion < 3) {
      return {
        ...buildStateForResume(parsed.resume, parsed.resume.isSample ? SAMPLE_JOBS : null),
        savedStrategyCards: Array.isArray(parsed.savedStrategyCards) ? parsed.savedStrategyCards : [],
      };
    }
    return {
      ...parsed,
      savedStrategyCards: Array.isArray(parsed.savedStrategyCards) ? parsed.savedStrategyCards : [],
    };
  }
  return buildStateForResume(SAMPLE_RESUME, SAMPLE_JOBS);
}

export default function App() {
  const [activeUser, setActiveUser] = useState(() => getOrCreateActiveUser());
  const [localUsers, setLocalUsers] = useState(() => listLocalUsers());
  const [newUserInput, setNewUserInput] = useState('');
  const [adminMode, setAdminMode] = useState(() => isAdminLocation());

  const [state, setState] = useState(() => loadIsolatedWorkspace(getOrCreateActiveUser().uid));
  const [quotaState, setQuotaState] = useState(() => getDailyQuotaState(getOrCreateActiveUser().uid));
  const [quotaModalOpen, setQuotaModalOpen] = useState(false);
  const [shareJobModalOpen, setShareJobModalOpen] = useState(false);
  const [sharedInitialLink, setSharedInitialLink] = useState('');
  const [customAvatarAssets, setCustomAvatarAssets] = useState(() => loadCustomAvatarAssets());

  // Optional personal BYOK Gemini key strictly scoped per isolated activeUser.uid (never global across users!)
  const [geminiApiKey, setGeminiApiKey] = useState(() => readUserScopedGeminiKey(getOrCreateActiveUser().uid));
  const [personalKeyDraft, setPersonalKeyDraft] = useState('');
  const [geminiModel, setGeminiModel] = useState(() => {
    try {
      const saved = sessionStorage.getItem(SS_GEMINI_MODEL) || (!isTabOnlyStorageActive() ? localStorage.getItem(SS_GEMINI_MODEL) : null);
      if (saved && !/^gemini-3\.5/i.test(saved)) return saved;
      return DEFAULT_GEMINI_MODEL;
    } catch {
      return DEFAULT_GEMINI_MODEL;
    }
  });

  // 7-Step Workspace UI state + Step 3 rich job discovery filters
  const [step, setStep] = useState(1);
  const [askGiaMessages, setAskGiaMessages] = useState([]);
  const [minScore, setMinScore] = useState(0);
  const [jobViewMode, setJobViewMode] = useState('all'); // 'all' | 'top80' | 'verified'
  const [workModeFilter, setWorkModeFilter] = useState('All'); // 'All' | 'Remote' | 'Hybrid' | 'On-Site'
  const [cityFilter, setCityFilter] = useState('');
  const [roleTypeFilter, setRoleTypeFilter] = useState('All'); // 'All' | 'Direct Fit' | 'Career Pivot'
  const [freshnessDays, setFreshnessDays] = useState(30); // 0 = Any, 1 = 24h, 3, 7, 30
  const [companyTierFilter, setCompanyTierFilter] = useState('all'); // 'all' | 'reputable' | 'enterprise' | 'hideSmall'
  const [sortBy, setSortBy] = useState('balanced'); // 'balanced' | 'score' | 'companyRating' | 'newest' | 'salary'
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [bulkInput, setBulkInput] = useState('');
  const [fetchingLive, setFetchingLive] = useState(false);
  const [batchAiBusy, setBatchAiBusy] = useState(false);
  const [liveStatus, setLiveStatus] = useState('');
  const [giaJobCoach, setGiaJobCoach] = useState({}); // { [jobId]: { loading, data } }
  const [aiBusy, setAiBusy] = useState(false);
  const [editorialBusy, setEditorialBusy] = useState(false);
  const [preTrimPackets, setPreTrimPackets] = useState({});
  const [finalTextEditMode, setFinalTextEditMode] = useState(false);
  const [paperEditMode, setPaperEditMode] = useState(true);
  const [preDirectEditPackets, setPreDirectEditPackets] = useState({});
  const [bulletDrag, setBulletDrag] = useState(null);
  const [bulletDrop, setBulletDrop] = useState(null);
  const [rememberDevice, setRememberDevice] = useState(false);
  const [serverProxyActive, setServerProxyActive] = useState(false);
  const [trackerFilter, setTrackerFilter] = useState('All');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [legalModalTab, setLegalModalTab] = useState(''); // '' | 'privacy' | 'subprocessors' | 'ai' | 'terms'
  const [applyDrawerJobId, setApplyDrawerJobId] = useState(null);
  const [cheatSheetJobId, setCheatSheetJobId] = useState(null);
  const [resumeModalJobId, setResumeModalJobId] = useState(null);
  const [toasts, setToasts] = useState([]);

  // Manual Step 1 Master Profile Editing state (add jobs, bullets, skills, competencies, certs directly)
  const [manualCertInput, setManualCertInput] = useState('');
  const [manualCompInput, setManualCompInput] = useState('');
  const [manualSkillInput, setManualSkillInput] = useState('');
  const [manualBulletInputs, setManualBulletInputs] = useState({}); // { [roleId]: string }
  const [manualRoleFormOpen, setManualRoleFormOpen] = useState(false);
  const [newRoleDraft, setNewRoleDraft] = useState({
    role: '',
    company: '',
    location: '',
    dates: '',
    isCurrent: false,
    bulletsText: '',
  });
  const [resumeUndoStack, setResumeUndoStack] = useState([]);

  // Resume Upload & Paste Modal state
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [uploadMode, setUploadMode] = useState('file'); // 'file' | 'paste'
  const [pastedResumeText, setPastedResumeText] = useState('');
  const [uploadBusy, setUploadBusy] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [dragOver, setDragOver] = useState(false);

  const [jdModalJobId, setJdModalJobId] = useState(null);
  const fileInputRef = useRef(null);
  const backupInputRef = useRef(null);
  const step5WorkspaceRef = useRef(null);
  const autoAiAttemptedRef = useRef(new Set());
  const inFlightAiRef = useRef(false);
  const skipPersistAfterWipeRef = useRef(false);
  const storageQuotaWarnedRef = useRef(false);

  // Scroll smoothly to the top when switching between steps so tab headers are never hidden under the sticky bar
  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [step]);

  // Sync /admin hash/path navigation
  useEffect(() => {
    const syncRoute = () => setAdminMode(isAdminLocation());
    window.addEventListener('hashchange', syncRoute);
    window.addEventListener('popstate', syncRoute);
    return () => {
      window.removeEventListener('hashchange', syncRoute);
      window.removeEventListener('popstate', syncRoute);
    };
  }, []);

  // Detect Vercel server-side /api/gemini proxy automatically
  useEffect(() => {
    let active = true;
    fetch('/api/gemini', { method: 'GET' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data?.configured && data?.mode === 'vercel-proxy') {
          setServerProxyActive(true);
          if (data.defaultModel) setGeminiModel(data.defaultModel);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const [privacyModalOpen, setPrivacyModalOpen] = useState(false);
  const [zeroCloudMode, setZeroCloudMode] = useState(() => isZeroCloudModeActive());
  const [tabOnlyStorage, setTabOnlyStorage] = useState(() => isTabOnlyStorageActive());
  const [lastPrivacyReport, setLastPrivacyReport] = useState(null);

  // Keep in-memory Zero-Knowledge tokenizer synced with active candidate identity (never transmitted)
  useEffect(() => {
    setActivePrivacyIdentity(state.resume);
  }, [state.resume]);

  const notify = (msg) => {
    const id = Date.now() + Math.random();
    setToasts((t) => {
      if (t.some((x) => x.msg === msg)) return t;
      return [...t.slice(-3), { id, msg }];
    });
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  };

  // Persist workspace strictly scoped to the active user's isolated UID (suppressed right after Panic Wipe so 0 bytes touch disk!)
  useEffect(() => {
    if (skipPersistAfterWipeRef.current) {
      skipPersistAfterWipeRef.current = false;
      return;
    }
    try {
      const res = writeUserScopedData(activeUser.uid, 'workspace', state, { tabOnly: tabOnlyStorage });
      if (res?.quotaExceeded && !storageQuotaWarnedRef.current) {
        storageQuotaWarnedRef.current = true;
        notify('Browser storage is full — export a JSON backup in Settings or clear old workspaces so edits are not lost.');
      } else if (res?.ok) {
        storageQuotaWarnedRef.current = false;
      }
    } catch {}
  }, [state, activeUser.uid, tabOnlyStorage]);

  useEffect(() => {
    if (activeUser.mode === 'ephemeral-wiped' && !geminiApiKey) return;
    writeUserScopedGeminiKey(activeUser.uid, geminiApiKey, {
      remember: rememberDevice,
      tabOnly: tabOnlyStorage,
    });
    try {
      sessionStorage.setItem(SS_GEMINI_MODEL, geminiModel);
      if (!tabOnlyStorage && activeUser.mode !== 'ephemeral-wiped') localStorage.setItem(SS_GEMINI_MODEL, geminiModel);
      else localStorage.removeItem(SS_GEMINI_MODEL);
    } catch {}
  }, [activeUser.uid, activeUser.mode, geminiApiKey, geminiModel, rememberDevice, tabOnlyStorage]);

  // Detect incoming job link from mobile Web Share Target (Share -> StrateGia) or ?jobUrl= deep link
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const params = new URLSearchParams(window.location.search);
      const incoming = [params.get('jobUrl'), params.get('url'), params.get('text'), params.get('title')]
        .filter(Boolean)
        .join(' ')
        .trim();
      if (incoming && extractFirstUrl(incoming)) {
        setSharedInitialLink(incoming);
        setShareJobModalOpen(true);
        const cleanUrl = `${window.location.pathname}${window.location.hash || ''}`;
        window.history.replaceState({}, '', cleanUrl);
      }
    } catch {}
  }, []);

  // Close any open modal or drawer on Escape key
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key !== 'Escape') return;
      if (legalModalTab) setLegalModalTab('');
      else if (privacyModalOpen) setPrivacyModalOpen(false);
      else if (shareJobModalOpen) setShareJobModalOpen(false);
      else if (quotaModalOpen) setQuotaModalOpen(false);
      else if (uploadModalOpen) setUploadModalOpen(false);
      else if (settingsOpen) setSettingsOpen(false);
      else if (applyDrawerJobId) setApplyDrawerJobId(null);
      else if (cheatSheetJobId) setCheatSheetJobId(null);
      else if (resumeModalJobId) setResumeModalJobId(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [legalModalTab, privacyModalOpen, shareJobModalOpen, quotaModalOpen, uploadModalOpen, settingsOpen, applyDrawerJobId, cheatSheetJobId, resumeModalJobId]);

  const handleToggleZeroCloud = (enabled) => {
    const next = Boolean(enabled);
    setZeroCloudMode(next);
    setZeroCloudModeActive(next);
    notify(
      next
        ? 'Zero-Cloud Local-Only Mode ON — 0 bytes will be sent to Google Gemini and automatic outbound job scans are paused.'
        : 'Anonymized Cloud AI enabled — names, addresses, contacts & clearances remain strictly masked before Google.'
    );
  };

  const handleToggleTabOnlyStorage = (enabled) => {
    const next = Boolean(enabled);
    setTabOnlyStorage(next);
    setTabOnlyStorageActive(next);
    if (next) {
      purgePersistentStorageForUser(activeUser.uid);
      writeUserScopedData(activeUser.uid, 'workspace', state, { tabOnly: true });
      notify('Tab-Only Auto-Wipe Storage ON — persistent disk copy & caches erased; closing this tab wipes all data.');
    } else {
      notify('Saved-on-device local storage re-enabled for this browser.');
    }
  };

  const handleRemoveClearancePermanently = () => {
    setState((prev) => ({
      ...prev,
      resume: { ...prev.resume, localClearanceVault: [] },
      packets: Object.fromEntries(
        Object.entries(prev.packets || {}).map(([k, p]) => [k, { ...p, includeClearanceOnExport: false }])
      ),
    }));
    setLastPrivacyReport((prev) => (prev ? { ...prev, hadClearance: false, detectedClearances: [] } : prev));
    notify('Permanently removed clearance from this workspace and all exports.');
  };

  const handleWipeAllDataNow = () => {
    skipPersistAfterWipeRef.current = true;
    wipeAllBrowserUserData();
    clearActivePrivacyIdentity();
    const freshEphemeral = createEphemeralWipedUser();
    setActiveUser(freshEphemeral);
    setLocalUsers([]);
    setZeroCloudMode(false);
    setZeroCloudModeActive(false);
    setTabOnlyStorage(true);
    setTabOnlyStorageActive(true);
    setGeminiApiKey('');
    setPersonalKeyDraft('');
    setAskGiaMessages([]);
    setGiaJobCoach({});
    setLastPrivacyReport(null);
    setPrivacyModalOpen(false);
    setSettingsOpen(false);
    setState(buildStateForResume(SAMPLE_RESUME, SAMPLE_JOBS));
    setQuotaState(getDailyQuotaState(freshEphemeral.uid));
    setStep(1);
    notify('Wiped 100% of your resume data, sessions, caches, and keys from this browser (0 bytes on disk).');
  };

  const applyUploadedProfileWithPrivacyShield = (parsedProfile) => {
    const { sanitizedProfile, privacyReport } = scanAndSanitizeUploadedProfile(parsedProfile);
    const zeroCloudNow = Boolean(zeroCloudMode || privacyReport?.autoEnabledZeroCloud);
    if (privacyReport?.autoEnabledZeroCloud) {
      setZeroCloudMode(true);
      setZeroCloudModeActive(true);
    }
    if (privacyReport?.autoEnabledTabOnlyStorage) {
      setTabOnlyStorage(true);
      setTabOnlyStorageActive(true);
      purgePersistentStorageForUser(activeUser.uid);
    }
    setActivePrivacyIdentity(sanitizedProfile);
    setLastPrivacyReport(privacyReport);
    autoAiAttemptedRef.current.clear();
    const nextState = buildStateForResume(sanitizedProfile);
    setState(nextState);
    setVerifiedOnly(false);
    setUploadModalOpen(false);
    setStep(1);
    const factCount = sanitizedProfile.experience.reduce((s, r) => s + r.facts.length, 0);
    const factLabel = `${factCount} verified ${factCount === 1 ? 'fact' : 'facts'}`;
    if (zeroCloudNow) {
      setLiveStatus(
        'Zero-Cloud Local Mode is ON — automatic outbound job scanning was paused so zero resume keywords leave your browser. Click "Refresh Live Employer Jobs" on Step 3 only if you explicitly choose to scan public employer boards.'
      );
      if (privacyReport?.triggered) {
        setPrivacyModalOpen(true);
        notify(`Privacy Shield protected sensitive details & paused outbound network scans (${factLabel} loaded locally).`);
      } else {
        notify(`Loaded ${sanitizedProfile.contact.fullName}'s resume locally in Zero-Cloud Mode (${factLabel}).`);
      }
      return;
    }
    setLiveStatus('');
    if (privacyReport?.triggered) {
      setPrivacyModalOpen(true);
      notify(`Privacy Shield protected sensitive details & loaded ${factLabel}!`);
    } else {
      notify(`Loaded ${sanitizedProfile.contact.fullName}'s resume (${factLabel})! Scanning live employers now...`);
    }
    handleFetchLive(30, sanitizedProfile);
  };

  const copyField = async (text, label) => {
    const str = String(text ?? '');
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(str);
        copied = true;
      }
    } catch {}
    if (!copied) {
      try {
        const ta = document.createElement('textarea');
        ta.value = str;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '0';
        ta.style.left = '-9999px';
        ta.style.fontSize = '16px';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        ta.setSelectionRange(0, str.length);
        copied = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {}
    }
    notify(copied ? `${label} copied to clipboard.` : `Select and copy ${label} manually.`);
  };

  const handleResumeFileUpload = async (file) => {
    if (!file) return;
    setUploadBusy(true);
    setUploadError('');
    try {
      const rawText = await extractTextFromFile(file);
      const parsedProfile = parseResumeTextToProfile(rawText, file.name);
      applyUploadedProfileWithPrivacyShield(parsedProfile);
    } catch (err) {
      setUploadError(err?.message || 'Could not parse that file. Try saving as .docx/.pdf or paste your resume text.');
    } finally {
      setUploadBusy(false);
    }
  };

  const handleResumePasteImport = () => {
    const raw = pastedResumeText.trim();
    if (raw.length < 40) {
      setUploadError('Please paste your full resume text (at least a few lines of work history or skills).');
      return;
    }
    setUploadError('');
    try {
      const parsedProfile = parseResumeTextToProfile(raw, 'Pasted Resume');
      setPastedResumeText('');
      applyUploadedProfileWithPrivacyShield(parsedProfile);
    } catch (err) {
      setUploadError(err?.message || 'Could not parse pasted text.');
    }
  };

  const handleLoadSampleProfile = () => {
    setState(buildStateForResume(SAMPLE_RESUME, SAMPLE_JOBS));
    setVerifiedOnly(false);
    setLiveStatus('');
    setUploadModalOpen(false);
    setSettingsOpen(false);
    setStep(1);
    notify('Loaded Sample Profile (Maya Lin) so you can explore every feature.');
  };

  const handleExportBackup = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    triggerBlobDownload(blob, `StrateGia_Workspace_Backup_${new Date().toISOString().slice(0, 10)}.json`);
    notify('Local workspace backup downloaded.');
  };

  const handleImportBackup = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      return notify('Backup file is too large (max 5 MB).');
    }
    try {
      const parsed = JSON.parse(await file.text());
      if (
        !parsed ||
        typeof parsed !== 'object' ||
        !parsed.resume?.contact?.fullName ||
        !Array.isArray(parsed.resume?.experience) ||
        !Array.isArray(parsed.jobs)
      ) {
        throw new Error('Invalid backup structure.');
      }
      // Run mandatory Privacy Shield sanitization on imported JSON backups too!
      const { sanitizedProfile, privacyReport } = scanAndSanitizeUploadedProfile(
        normalizeResumeRolesTense(parsed.resume)
      );
      if (privacyReport?.autoEnabledZeroCloud) {
        setZeroCloudMode(true);
        setZeroCloudModeActive(true);
      }
      if (privacyReport?.autoEnabledTabOnlyStorage) {
        setTabOnlyStorage(true);
        setTabOnlyStorageActive(true);
        purgePersistentStorageForUser(activeUser.uid);
      }
      const sanitizedJobs = parsed.jobs.map((j) => ({ ...j, applyUrl: sanitizeUrl(j.applyUrl) }));
      setState({
        schemaVersion: Number(parsed.schemaVersion) || 3,
        resume: sanitizedProfile,
        jobs: sanitizedJobs,
        queuedJobIds: Array.isArray(parsed.queuedJobIds) ? parsed.queuedJobIds : [],
        activeJobId: parsed.activeJobId || sanitizedJobs[0]?.id || '',
        packets: parsed.packets && typeof parsed.packets === 'object' ? parsed.packets : {},
        tracker: Array.isArray(parsed.tracker) ? parsed.tracker : [],
        savedStrategyCards: Array.isArray(parsed.savedStrategyCards) ? parsed.savedStrategyCards : [],
      });
      setSettingsOpen(false);
      if (privacyReport?.triggered) {
        setLastPrivacyReport(privacyReport);
        setPrivacyModalOpen(true);
        notify('Workspace backup restored and sanitized by Privacy Shield.');
      } else {
        notify('Workspace backup restored cleanly.');
      }
    } catch {
      notify('Could not read that backup file. Make sure it is a valid StrateGia JSON backup.');
    }
  };

  const handleClearAllLocalData = () => {
    clearUserScopedData(activeUser.uid);
    autoAiAttemptedRef.current.clear();
    setQuotaState(getDailyQuotaState(activeUser.uid));
    setState(buildStateForResume(SAMPLE_RESUME, SAMPLE_JOBS));
    setAskGiaMessages([]);
    setSettingsOpen(false);
    setStep(1);
    notify(`Cleared local data for "${activeUser.label}" and reset to Sample Profile.`);
  };

  const handleSwitchIsolatedUser = (labelOrEmail) => {
    const next = switchOrCreateIsolatedUser(labelOrEmail);
    setActiveUser(next);
    setLocalUsers(listLocalUsers());
    setState(loadIsolatedWorkspace(next.uid));
    setGeminiApiKey(readUserScopedGeminiKey(next.uid));
    setPersonalKeyDraft('');
    setQuotaState(getDailyQuotaState(next.uid));
    setGiaJobCoach({});
    setAskGiaMessages([]);
    setLiveStatus('');
    autoAiAttemptedRef.current.clear();
    setStep(1);
    notify(`Switched to isolated workspace: ${next.label} (${next.uid.slice(0, 10)}...)`);
  };

  // Automatically refresh countdown timer every 30s while AI is recharging, unlocking automatically at reset
  useEffect(() => {
    if (!quotaState.exhausted) return;
    const id = setInterval(() => {
      setQuotaState(getDailyQuotaState(activeUser.uid));
    }, 30000);
    return () => clearInterval(id);
  }, [quotaState.exhausted, activeUser.uid]);

  const handleAiQuotaHit = (err = null) => {
    const next = triggerAiSessionCooldown(activeUser.uid, {
      resetAt: err?.resetAt || null,
      reason: err?.reason || 'capacity',
    });
    setQuotaState(next);
    setQuotaModalOpen(true);
  };

  const checkAndConsumeCredit = (actionLabel) => {
    const res = consumeDailyAiCredit(activeUser.uid, actionLabel);
    setQuotaState(res.state);
    if (!res.allowed) {
      setQuotaModalOpen(true);
      return false;
    }
    return true;
  };

  // Dynamic derived profile intelligence
  const meta = useMemo(() => getProfileMeta(state.resume), [state.resume]);
  const strengths = useMemo(() => buildDynamicStrengths(state.resume), [state.resume]);
  const leverageAudit = useMemo(() => buildResumeLeverageAudit(state.resume), [state.resume]);
  const primaryResilience = useMemo(
    () => getCareerAiResilience(strengths.domain?.primary, meta.primaryRole),
    [strengths.domain?.primary, meta.primaryRole]
  );
  const launchers = useMemo(
    () => buildDynamicLaunchers(state.resume, freshnessDays || 14),
    [state.resume, freshnessDays]
  );

  const activeJob = useMemo(
    () => state.jobs.find((j) => j.id === state.activeJobId) || state.jobs[0],
    [state.jobs, state.activeJobId]
  );
  const activePacket = useMemo(() => {
    if (!activeJob) return null;
    const raw = state.packets[activeJob.id] || buildTailoredPacket(activeJob, state.resume);
    return recomputeAudit(raw, state.resume);
  }, [state.packets, state.resume, activeJob]);

  const totalFacts = useMemo(
    () => state.resume.experience.reduce((s, r) => s + r.facts.length, 0),
    [state.resume.experience]
  );

  const topQualifiedJobs = useMemo(() => state.jobs.filter((j) => j.score >= 80), [state.jobs]);
  const verifiedLiveJobs = useMemo(() => state.jobs.filter((j) => j.verifiedDirect), [state.jobs]);

  const visibleJobs = useMemo(() => {
    const cityLow = cityFilter.trim().toLowerCase();
    const enriched = state.jobs.map((j) => ({
      ...j,
      companyIntel: j.companyIntel || getCompanyIntelligence(j.company, j),
    }));
    const list = enriched.filter((j) => {
      if (jobViewMode === 'top80' && j.score < 80) return false;
      if ((jobViewMode === 'verified' || verifiedOnly) && !j.verifiedDirect) return false;
      if (j.score < minScore) return false;
      if (workModeFilter !== 'All' && (j.workMode || 'On-Site') !== workModeFilter) return false;
      if (roleTypeFilter !== 'All' && (j.roleType || 'Direct Fit') !== roleTypeFilter) return false;
      if (companyTierFilter === 'enterprise' && j.companyIntel.sizeCategory !== 'enterprise') return false;
      if (companyTierFilter === 'reputable' && !['enterprise', 'established'].includes(j.companyIntel.sizeCategory)) return false;
      if (companyTierFilter === 'hideSmall' && j.companyIntel.isSmallOrUnverified) return false;
      if (cityLow && !`${j.location || ''} ${j.company || ''}`.toLowerCase().includes(cityLow)) return false;
      if (freshnessDays > 0 && typeof j.daysAgo === 'number' && j.daysAgo > freshnessDays) return false;
      return true;
    });
    if (sortBy === 'balanced') {
      return diversifyAndRankJobs(list, { uniqueTopN: 10, maxPerCompanyTotal: 2 });
    }
    return [...list].sort((a, b) => {
      if (sortBy === 'companyRating') {
        return (b.companyIntel.overall || 0) - (a.companyIntel.overall || 0) || (b.companyIntel.reputationScore || 0) - (a.companyIntel.reputationScore || 0) || b.score - a.score;
      }
      if (sortBy === 'newest') return (a.daysAgo ?? 99) - (b.daysAgo ?? 99) || b.score - a.score;
      if (sortBy === 'salary') return (b.salaryNum || 0) - (a.salaryNum || 0) || b.score - a.score;
      return b.score - a.score || (b.companyIntel.reputationScore || 0) - (a.companyIntel.reputationScore || 0);
    });
  }, [state.jobs, jobViewMode, verifiedOnly, minScore, workModeFilter, roleTypeFilter, companyTierFilter, cityFilter, freshnessDays, sortBy]);

  const getOrBuildPacket = (jobId) => {
    const job = state.jobs.find((j) => j.id === jobId) || state.jobs[0];
    if (!job) return null;
    const raw = state.packets[job.id] || buildTailoredPacket(job, state.resume);
    return recomputeAudit(raw, state.resume);
  };

  const upsertTrackerItem = (prev, job, statusOverride = null) => {
    const today = new Date().toISOString().slice(0, 10);
    const exists = prev.tracker.some((t) => t.jobId === job.id);
    if (exists) {
      return prev.tracker.map((t) => {
        if (t.jobId !== job.id) return t;
        const nextStatus = statusOverride || t.status;
        const nextFollowUp =
          statusOverride === 'Applied' && (!t.followUp || /review & approve in step 6/i.test(t.followUp))
            ? 'Follow up in 5 business days'
            : t.followUp;
        return {
          ...t,
          score: job.score,
          status: nextStatus,
          dateApplied: statusOverride === 'Applied' && !t.dateApplied ? today : t.dateApplied,
          followUp: nextFollowUp,
        };
      });
    }
    return [
      {
        id: `trk-${job.id}`,
        jobId: job.id,
        company: job.company,
        title: job.title,
        score: job.score,
        dateApplied: statusOverride === 'Applied' ? today : '',
        status: statusOverride || 'Queued',
        followUp: statusOverride === 'Applied' ? 'Follow up in 5 business days' : 'Review & approve in Step 6',
      },
      ...prev.tracker,
    ];
  };

  const updatePacket = (jobId, updater) => {
    setState((prev) => {
      const job = prev.jobs.find((j) => j.id === jobId) || prev.jobs[0];
      const base = prev.packets[jobId] || buildTailoredPacket(job, prev.resume);
      const next = recomputeAudit(updater(base), prev.resume);
      return { ...prev, packets: { ...prev.packets, [jobId]: next } };
    });
  };

  const getNextFactNum = (resumeObj) => {
    let maxN = 0;
    for (const r of resumeObj?.experience || []) {
      for (const f of r.facts || []) {
        const m = String(f.id || '').match(/(\d+)/);
        if (m) maxN = Math.max(maxN, Number(m[1]));
      }
    }
    return maxN + 1;
  };

  const pushResumeUndo = (snapshot) => {
    if (!snapshot) return;
    setResumeUndoStack((prev) => [snapshot, ...prev].slice(0, 10));
  };

  const handleUndoResumeEdit = () => {
    if (!resumeUndoStack.length) return;
    const [lastResume, ...rest] = resumeUndoStack;
    setResumeUndoStack(rest);
    setState((prev) => ({
      ...prev,
      resume: lastResume,
      packets: {},
      jobs: prev.jobs.map((j) => scoreJobAgainstResume(j, lastResume)).sort((a, b) => b.score - a.score),
    }));
    notify('Undid last Master Profile change.');
  };

  const duplicateCompanyGroups = useMemo(() => {
    const byCo = new Map();
    for (const r of state.resume?.experience || []) {
      const key = String(r.company || '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
      if (!key || key.length < 2) continue;
      if (!byCo.has(key)) byCo.set(key, []);
      byCo.get(key).push(r);
    }
    return [...byCo.entries()]
      .filter(([, roles]) => roles.length >= 2)
      .map(([key, roles]) => ({ key, company: roles[0].company, roles }));
  }, [state.resume?.experience]);

  const handleMergeDuplicateCompany = (companyKey) => {
    setState((prev) => {
      const roles = prev.resume?.experience || [];
      const matching = [];
      const others = [];
      let firstIdx = -1;
      roles.forEach((r, idx) => {
        const key = String(r.company || '')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, ' ')
          .trim();
        if (key === companyKey) {
          if (firstIdx === -1) firstIdx = idx;
          matching.push(r);
        } else {
          others.push(r);
        }
      });
      if (matching.length < 2) return prev;
      pushResumeUndo(prev.resume);
      const seen = new Set();
      const mergedFacts = [];
      for (const r of matching) {
        for (const f of r.facts || []) {
          const k = String(f.text || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
          if (k && !seen.has(k)) {
            seen.add(k);
            mergedFacts.push(f);
          }
        }
      }
      const primary = matching[0];
      const mergedRole = {
        ...primary,
        role: primary.role || matching.find((m) => m.role)?.role || 'Role',
        dates: primary.dates || matching.find((m) => m.dates)?.dates || '',
        isCurrent: matching.some((m) => m.isCurrent || isCurrentRole(m.dates)),
        facts: mergedFacts,
      };
      const nextExp = [...others];
      nextExp.splice(Math.min(firstIdx, nextExp.length), 0, mergedRole);
      const nextResume = normalizeResumeRolesTense({
        ...prev.resume,
        experience: nextExp,
      });
      return {
        ...prev,
        resume: nextResume,
        packets: {},
        jobs: prev.jobs.map((j) => scoreJobAgainstResume(j, nextResume)).sort((a, b) => b.score - a.score),
      };
    });
    notify('Combined duplicate roles into one clean entry (Undo available anytime).');
  };

  const handleAddManualRole = (e) => {
    if (e?.preventDefault) e.preventDefault();
    const roleTitle = newRoleDraft.role.trim();
    const companyName = newRoleDraft.company.trim();
    if (!roleTitle || !companyName) {
      return notify('Enter at least a Job Title and Company Name to add a role.');
    }
    const datesVal = newRoleDraft.dates.trim() || (newRoleDraft.isCurrent ? '2025 – Present' : '2024 – 2025');
    const isCurr = Boolean(newRoleDraft.isCurrent || isCurrentRole(datesVal));
    const rawLines = newRoleDraft.bulletsText
      .split(/\n+/)
      .map((l) => l.replace(/^[-•*]\s*/, '').trim())
      .filter(Boolean);

    setState((prev) => {
      pushResumeUndo(prev.resume);
      const startIdx = getNextFactNum(prev.resume);
      const facts = (rawLines.length ? rawLines : [`Owned core ${roleTitle} deliverables and cross-functional coordination at ${companyName}.`]).map(
        (txt, i) => ({
          id: `FACT-${String(startIdx + i).padStart(2, '0')}`,
          text: txt,
        })
      );
      const addedRole = {
        id: `role-${Date.now()}`,
        role: roleTitle,
        company: companyName,
        location: newRoleDraft.location.trim() || 'Remote / United States',
        dates: datesVal,
        isCurrent: isCurr,
        facts,
      };
      const nextResume = normalizeResumeRolesTense({
        ...prev.resume,
        isSample: false,
        experience: [addedRole, ...(prev.resume.experience || [])],
      });
      return {
        ...prev,
        resume: nextResume,
        packets: {},
        jobs: prev.jobs.map((j) => scoreJobAgainstResume(j, nextResume)).sort((a, b) => b.score - a.score),
      };
    });
    setNewRoleDraft({ role: '', company: '', location: '', dates: '', isCurrent: false, bulletsText: '' });
    setManualRoleFormOpen(false);
    notify(`Added "${roleTitle}" at ${companyName} to your Master Profile!`);
  };

  const handleAddManualBullet = (roleIdx, roleId) => {
    const txt = String(manualBulletInputs[roleId] || '').trim();
    if (!txt) return notify('Type a bullet point first, then click Add Bullet.');
    setState((prev) => {
      pushResumeUndo(prev.resume);
      const nextId = `FACT-${String(getNextFactNum(prev.resume)).padStart(2, '0')}`;
      const nextResume = normalizeResumeRolesTense({
        ...prev.resume,
        isSample: false,
        experience: prev.resume.experience.map((r, idx) =>
          idx === roleIdx ? { ...r, facts: [...(r.facts || []), { id: nextId, text: txt }] } : r
        ),
      });
      return {
        ...prev,
        resume: nextResume,
        packets: {},
        jobs: prev.jobs.map((j) => scoreJobAgainstResume(j, nextResume)).sort((a, b) => b.score - a.score),
      };
    });
    setManualBulletInputs((prev) => ({ ...prev, [roleId]: '' }));
    notify('Added bullet directly to your Master Profile and refreshed job scores.');
  };

  const handleUpdatePacketResponse = (jobId, targetId, nextText) => {
    updatePacket(jobId, (p) => {
      if (targetId === 'warmDoor') {
        return { ...p, warmDoorNote: nextText };
      }
      return {
        ...p,
        screeningAnswers: (p.screeningAnswers || []).map((q, idx) =>
          (q.id || `q-${idx}`) === targetId ? { ...q, answer: nextText } : q
        ),
      };
    });
  };

  const handleAddCustomScreeningQuestion = (jobId, newItem) => {
    if (!newItem?.question) return;
    updatePacket(jobId, (p) => ({
      ...p,
      screeningAnswers: [...(p.screeningAnswers || []), newItem],
    }));
  };

  const handleApplyRelevantExperience = ({ jobId, draft, originalNote, includeSummaryUpdate, alsoSaveToMaster }) => {
    if (!jobId || !draft) return;
    setState((prev) => {
      const job = prev.jobs.find((j) => j.id === jobId) || prev.jobs[0];
      const basePacket = prev.packets[jobId] || buildTailoredPacket(job, prev.resume);
      const updatedPacketRaw = applyRelevantExperienceToPacket({
        packet: basePacket,
        draft,
        originalNote,
        includeSummaryUpdate,
      });

      let nextResume = prev.resume;
      if (alsoSaveToMaster) {
        pushResumeUndo(prev.resume);
        const startIdx = getNextFactNum(prev.resume);
        let factCounter = startIdx;
        const nextExp = (prev.resume.experience || []).map((r) => {
          if (draft.targetRoleId === 'summary_only' || r.id !== draft.targetRoleId) return r;
          const existing = new Set(
            (r.facts || []).map((f) => String(f.text || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim())
          );
          const toAdd = [];
          for (const b of draft.bullets || []) {
            const k = String(b.text || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
            if (k && !existing.has(k)) {
              existing.add(k);
              toAdd.push({ id: `FACT-${String(factCounter++).padStart(2, '0')}`, text: b.text });
            }
          }
          return { ...r, facts: [...toAdd, ...(r.facts || [])] };
        });
        const nextTech = [...(prev.resume.technicalProficiencies || [])];
        for (const sk of draft.addedSkills || []) {
          if (sk && !nextTech.some((x) => x.toLowerCase() === sk.toLowerCase())) {
            nextTech.push(sk);
          }
        }
        nextResume = normalizeResumeRolesTense({
          ...prev.resume,
          isSample: false,
          experience: nextExp,
          technicalProficiencies: nextTech,
        });
      }

      const audited = recomputeAudit(updatedPacketRaw, nextResume);

      // Update that job's live matched/missing skills radar cleanly based on newly covered keywords
      const coveredSet = new Set((audited.coveredKeywords || []).map((k) => k.toLowerCase()));
      const nextJobs = prev.jobs.map((j) => {
        if (j.id !== jobId) return alsoSaveToMaster ? scoreJobAgainstResume(j, nextResume) : j;
        const baseMatched = j.matchedSkills || [];
        const baseMissing = j.missingSkills || [];
        const newlyMatched = baseMissing.filter((m) => coveredSet.has(m.toLowerCase()));
        if (!newlyMatched.length) return alsoSaveToMaster ? scoreJobAgainstResume(j, nextResume) : j;
        return {
          ...j,
          matchedSkills: [...new Set([...baseMatched, ...newlyMatched])],
          missingSkills: baseMissing.filter((m) => !coveredSet.has(m.toLowerCase())),
        };
      });

      return {
        ...prev,
        resume: nextResume,
        jobs: alsoSaveToMaster ? nextJobs.sort((a, b) => b.score - a.score) : nextJobs,
        packets: { ...prev.packets, [jobId]: audited },
      };
    });
    notify(
      alsoSaveToMaster
        ? `Wove your relevant experience into ${activeJob?.company || 'this resume'} AND saved it to your Master Profile!`
        : `Wove your relevant experience into your tailored resume for ${activeJob?.company || 'this role'}!`
    );
  };

  const handleRemoveRelevantExperience = (jobId, contextEntryId) => {
    updatePacket(jobId, (p) => removeRelevantExperienceFromPacket(p, contextEntryId));
    notify('Removed that communicated experience from this tailored resume.');
  };

  // Hard privacy & free-tier safety shutoff: returns '' in Zero-Cloud Local Mode OR AI cooldown so 0 external AI calls fire
  const effectiveGeminiKey =
    zeroCloudMode || quotaState.exhausted
      ? ''
      : serverProxyActive
        ? VERCEL_PROXY_TOKEN
        : geminiApiKey.trim();

  const isPlaceholderBlueprint = (j) => {
    if (!j) return false;
    return (
      /^(sample|starter|j-)/i.test(String(j.id || '')) ||
      /role blueprint/i.test(String(j.company || '')) ||
      /sample|starter|blueprint/i.test(String(j.source || ''))
    );
  };

  const handleFetchLive = async (overrideDays = null, resumeOverride = null) => {
    const targetResume = resumeOverride || state.resume;
    const windowDays = overrideDays !== null ? Number(overrideDays) : freshnessDays;
    setFetchingLive(true);
    setLiveStatus(
      `Scanning 50+ verified direct employer ATS portals (Greenhouse, Ashby, Lever & SmartRecruiters) + live feeds...`
    );
    try {
      const res = await fetchLivePublicJobs(targetResume, {
        maxAgeDays: windowDays,
        useServerJobs: serverProxyActive,
        personalJSearchKey: '',
        includeExpansionFeeds: true,
      });
      if (res.jsearchCached) recordJSearchCacheHit();

      setState((prev) => {
        // Keep ONLY real user-pasted or real previously queued jobs — ALWAYS purge (Role Blueprint) placeholders once live jobs arrive!
        const keptExisting = prev.jobs.filter((j) => {
          if (res.jobs.length > 0 && isPlaceholderBlueprint(j)) return false;
          if (/^pasted-/i.test(String(j.id || ''))) return true;
          return !j.verifiedDirect && !String(j.source || '').startsWith('Live ·');
        });
        const keptIds = new Set(keptExisting.map((j) => j.id));
        const freshNew = res.jobs.filter((j) => !keptIds.has(j.id));
        const merged = diversifyAndRankJobs([...freshNew, ...keptExisting], { uniqueTopN: 10, maxPerCompanyTotal: 2 });

        const validIds = new Set(merged.map((j) => j.id));
        let nextQueue = (prev.queuedJobIds || []).filter((id) => validIds.has(id));
        if (!nextQueue.length && merged.length) {
          nextQueue = merged.slice(0, 3).map((j) => j.id);
        }
        const nextActiveId = validIds.has(prev.activeJobId) ? prev.activeJobId : merged[0]?.id || '';
        const nextPackets = { ...(prev.packets || {}) };
        if (nextActiveId && !nextPackets[nextActiveId]) {
          const activeTarget = merged.find((j) => j.id === nextActiveId);
          if (activeTarget) nextPackets[nextActiveId] = buildTailoredPacket(activeTarget, prev.resume);
        }

        // Purge ALL placeholder sample tracker rows once live jobs load, and sync all queued live jobs into tracker
        let nextTracker = (prev.tracker || []).filter((t) => {
          if (res.jobs.length > 0 && /^(sample|starter|j-)/i.test(String(t.jobId || ''))) {
            return false;
          }
          return true;
        });
        for (const qId of nextQueue) {
          const qJob = merged.find((j) => j.id === qId);
          if (qJob) {
            nextTracker = upsertTrackerItem({ ...prev, tracker: nextTracker }, qJob);
          }
        }

        setLiveStatus(
          res.jobs.length
            ? `✓ Loaded ${res.jobs.length} real live openings (${res.directCount} Verified Direct Employer ATS across ${res.boardsScanned} portals). Top 10 are diversified across 10 unique companies & rated by employer quality.`
            : `Scanned ${res.boardsScanned} official ATS boards (${res.totalFreshFound} fresh roles) — try expanding Date Posted to "Any / 30d" or paste a job posting on the right.`
        );
        return {
          ...prev,
          jobs: merged,
          queuedJobIds: nextQueue,
          activeJobId: nextActiveId,
          packets: nextPackets,
          tracker: nextTracker,
        };
      });
      setVerifiedOnly(false);
      setJobViewMode('all');
    } catch (err) {
      setLiveStatus(`Could not reach job feeds right now (${err?.message || 'network error'}). Use the Fresh Search Launchers below.`);
    } finally {
      setFetchingLive(false);
    }
  };

  // Automatically replace cached (Role Blueprint) placeholders with real live employer jobs when entering Step 3 (disabled when Zero-Cloud Mode is ON)
  const autoFetchedLiveForRef = useRef('');
  useEffect(() => {
    if (step !== 3 || fetchingLive || zeroCloudMode || isZeroCloudModeActive()) return;
    const hasOnlyBlueprints = state.jobs.length > 0 && state.jobs.some((j) => isPlaceholderBlueprint(j));
    const key = `${activeUser.uid}:${state.resume?.contact?.fullName || ''}:${state.resume?.experience?.length || 0}`;
    if (hasOnlyBlueprints && autoFetchedLiveForRef.current !== key) {
      autoFetchedLiveForRef.current = key;
      handleFetchLive(30, state.resume);
    }
  }, [step, state.jobs, state.resume, activeUser.uid, fetchingLive, zeroCloudMode]);

  const handleBatchAiMatch = async () => {
    if (!effectiveGeminiKey) {
      if (quotaState.exhausted) {
        setQuotaModalOpen(true);
      } else {
        notify('Live Gemini AI requires the Vercel /api/gemini backend or your own personal Gemini API key in Settings. Local match scores are already active!');
        setSettingsOpen(true);
      }
      return;
    }
    if (!checkAndConsumeCredit('Stage 2 Batched AI Job Matching (16 Roles)')) return;
    setBatchAiBusy(true);
    try {
      const res = await batchAiMatchJobs(state.jobs, state.resume, effectiveGeminiKey, geminiModel, activeUser.uid);
      setState((prev) => ({ ...prev, jobs: res.jobs }));
      notify(`✓ Batched Gemini AI evaluated ${res.upgradedCount} top roles in one pass (${res.modelUsed || geminiModel})!`);
    } catch (err) {
      if (err?.code === 'DAILY_QUOTA_EXCEEDED') handleAiQuotaHit(err);
      else notify(`Batched AI match paused: ${err?.message || 'error'}`);
    } finally {
      setBatchAiBusy(false);
    }
  };

  const handleAskGiaAboutJob = async (job) => {
    if (!job) return;
    if (giaJobCoach[job.id]?.data) {
      // Toggle closed if already open
      setGiaJobCoach((prev) => {
        const next = { ...prev };
        delete next[job.id];
        return next;
      });
      return;
    }
    if (effectiveGeminiKey) {
      if (!checkAndConsumeCredit(`Ask Gia: Why Qualified (${job.company})`)) return;
    }
    setGiaJobCoach((prev) => ({ ...prev, [job.id]: { loading: true, data: null } }));
    try {
      const data = await explainJobQualificationWithGia({
        job,
        resume: state.resume,
        apiKey: effectiveGeminiKey,
        model: geminiModel,
        uid: activeUser.uid,
      });
      setGiaJobCoach((prev) => ({ ...prev, [job.id]: { loading: false, data } }));
    } catch (err) {
      if (err?.code === 'DAILY_QUOTA_EXCEEDED') handleAiQuotaHit(err);
      setGiaJobCoach((prev) => {
        const next = { ...prev };
        delete next[job.id];
        return next;
      });
    }
  };

  const handleBulkParse = () => {
    const parsed = parseBulkJobs(bulkInput, state.resume).map((j) => ({
      ...j,
      workMode: /remote/i.test(j.location || '') ? 'Remote' : /hybrid/i.test(j.location || '') ? 'Hybrid' : 'On-Site',
      roleType: 'Direct Fit',
      daysAgo: 0,
      salaryNum: 0,
    }));
    if (!parsed.length) return notify('Paste at least one job description first.');
    setState((prev) => {
      const nextJobs = [...parsed, ...prev.jobs].sort((a, b) => b.score - a.score);
      const nextQueue = [...prev.queuedJobIds];
      const nextPackets = { ...prev.packets };
      let nextTracker = [...prev.tracker];
      parsed.forEach((j) => {
        if (j.score >= 80 && !nextQueue.includes(j.id)) {
          nextQueue.unshift(j.id);
          nextPackets[j.id] = buildTailoredPacket(j, prev.resume);
          nextTracker = upsertTrackerItem({ ...prev, tracker: nextTracker }, j);
        }
      });
      return { ...prev, jobs: nextJobs, queuedJobIds: nextQueue, packets: nextPackets, tracker: nextTracker };
    });
    setBulkInput('');
    notify(`Batch-scored ${parsed.length} job posting(s).`);
  };

  const handleImportSharedJobAndTailor = (rawJob) => {
    if (!rawJob) return;
    const scored = scoreJobAgainstResume(
      {
        id: `shared-${Date.now()}`,
        source: rawJob.source || 'Shared Job Link',
        verifiedDirect: Boolean(rawJob.verifiedDirect),
        company: rawJob.company || 'Target Company',
        title: rawJob.title || 'Target Role',
        location: rawJob.location || 'United States',
        salary: rawJob.salary || 'See posting',
        applyUrl: sanitizeUrl(rawJob.applyUrl || 'https://www.linkedin.com/jobs/'),
        hiringContact: `Hiring Manager at ${rawJob.company || 'Employer'}`,
        description: rawJob.description || '',
        workMode: /remote/i.test(`${rawJob.location} ${rawJob.description}`)
          ? 'Remote'
          : /hybrid/i.test(`${rawJob.location} ${rawJob.description}`)
            ? 'Hybrid'
            : 'On-Site',
        roleType: 'Direct Fit',
        daysAgo: 0,
        freshnessLabel: 'Shared just now',
        salaryNum: 0,
      },
      state.resume
    );

    const packet = buildTailoredPacket(scored, state.resume);

    setState((prev) => {
      const nextJobs = [scored, ...prev.jobs.filter((j) => j.id !== scored.id)];
      const nextQueue = [scored.id, ...(prev.queuedJobIds || []).filter((id) => id !== scored.id)];
      const nextPackets = { ...(prev.packets || {}), [scored.id]: packet };
      const nextTracker = upsertTrackerItem(prev, scored);
      return {
        ...prev,
        jobs: nextJobs,
        queuedJobIds: nextQueue,
        activeJobId: scored.id,
        packets: nextPackets,
        tracker: nextTracker,
      };
    });

    setShareJobModalOpen(false);
    setSharedInitialLink('');
    setStep(4);
    notify(
      `✓ Imported "${scored.title}" at ${scored.company} (${scored.score}% match) & built your tailored resume, outreach note & interview prep!`
    );
  };

  const handleSelectAllTop = () => {
    setState((prev) => {
      const top = prev.jobs.filter((j) => j.score >= 80);
      const nextQueue = [...prev.queuedJobIds];
      const nextPackets = { ...prev.packets };
      let nextTracker = [...prev.tracker];
      top.forEach((j) => {
        if (!nextQueue.includes(j.id)) nextQueue.push(j.id);
        if (!nextPackets[j.id]) nextPackets[j.id] = buildTailoredPacket(j, prev.resume);
        nextTracker = upsertTrackerItem({ ...prev, tracker: nextTracker }, j);
      });
      return {
        ...prev,
        queuedJobIds: nextQueue,
        activeJobId: top[0]?.id || prev.activeJobId,
        packets: nextPackets,
        tracker: nextTracker,
      };
    });
    notify(`Sent all ${topQualifiedJobs.length} Top Qualified (80%+) roles to the Tailoring & Apply Queue.`);
    setStep(4);
  };

  // Automatically run live Gemini tailoring when visiting Steps 4, 5, or 6 for an untailored job (respecting 4-hour session cap)
  useEffect(() => {
    const shouldAutoRun = step === 4 || step === 5 || step === 6;
    if (!effectiveGeminiKey || !shouldAutoRun || !activeJob || !activePacket || inFlightAiRef.current) return;
    if (activePacket.aiTailoredWith) return;
    if (quotaState.exhausted) return;
    const attemptKey = `${activeUser.uid}:${state.resume?.contact?.fullName || ''}:${activeJob.id}`;
    if (autoAiAttemptedRef.current.has(attemptKey)) return;
    autoAiAttemptedRef.current.add(attemptKey);
    inFlightAiRef.current = true;

    const targetJobId = activeJob.id;
    const targetJobTitle = activeJob.title;
    const snapResume = state.resume;
    const snapPacket = activePacket;
    const snapJob = activeJob;

    if (!checkAndConsumeCredit(`Auto-Tailor (${snapJob.company})`)) {
      inFlightAiRef.current = false;
      return;
    }

    setAiBusy(true);
    refinePacketWithGemini(snapPacket, snapJob, snapResume, effectiveGeminiKey, geminiModel, activeUser.uid)
      .then((updated) => {
        const audited = recomputeAudit(updated, snapResume);
        setState((prev) => ({
          ...prev,
          packets: { ...prev.packets, [targetJobId]: audited },
        }));
        notify(`✓ Gemini AI (${audited.aiTailoredWith}) tailored & edited your bullets for ${targetJobTitle}!`);
      })
      .catch((err) => {
        autoAiAttemptedRef.current.delete(attemptKey);
        if (err?.code === 'DAILY_QUOTA_EXCEEDED') handleAiQuotaHit(err);
        else notify(`Gemini auto-tailor paused: ${err.message}`);
      })
      .finally(() => {
        inFlightAiRef.current = false;
        setAiBusy(false);
      });
  }, [effectiveGeminiKey, step, activeJob?.id, activePacket?.aiTailoredWith, state.resume?.contact?.fullName, geminiModel, activeUser.uid]);

  const handleSavePersonalGeminiKey = (e) => {
    if (e?.preventDefault) e.preventDefault();
    const cleaned = personalKeyDraft.trim();
    if (!cleaned) return;
    setGeminiApiKey(cleaned);
    setPersonalKeyDraft('');
    notify(`Personal Gemini API key saved strictly for workspace "${activeUser.label}" (${rememberDevice && !tabOnlyStorage ? 'device-saved' : 'tab-only session'}).`);
  };

  // ONE Unified Gia Polish & Upgrade handler shared by Step 4 and Step 5
  const handleUnifiedGiaPolish = async () => {
    if (!activeJob || !activePacket) return;
    const beforeCritique = buildGiaHonestResumeCritique(activePacket, state.resume, activeJob);
    const beforeScore = beforeCritique?.score ?? 88;
    const beforeGrade = beforeCritique?.grade ?? 'B+';

    if (effectiveGeminiKey) {
      if (!checkAndConsumeCredit(`Gia Resume Polish (${activeJob.company})`)) return;
    }

    setEditorialBusy(true);
    try {
      let nextPacket = activePacket;
      let modeLabel = 'Smart Deterministic Polish';
      if (effectiveGeminiKey) {
        try {
          nextPacket = await runFinalExecutiveCraftPass(
            activePacket,
            activeJob,
            state.resume,
            effectiveGeminiKey,
            geminiModel
          );
          modeLabel = `Gemini Executive Polish (${geminiModel})`;
        } catch (aiErr) {
          if (aiErr?.code === 'DAILY_QUOTA_EXCEEDED') {
            handleAiQuotaHit(aiErr);
            return;
          }
          nextPacket = autoFixEditorialIssues(activePacket, state.resume);
        }
      } else {
        nextPacket = autoFixEditorialIssues(activePacket, state.resume);
      }

      const audited = recomputeAudit(autoFixEditorialIssues(nextPacket, state.resume), state.resume);
      const afterCritique = buildGiaHonestResumeCritique(audited, state.resume, activeJob);
      const finalPacket = {
        ...audited,
        lastPolishReport: {
          mode: modeLabel,
          beforeScore,
          beforeGrade,
          afterScore: afterCritique?.score ?? beforeScore,
          afterGrade: afterCritique?.grade ?? beforeGrade,
          note:
            afterCritique && afterCritique.tenseErrors === 0 && afterCritique.bannedCount === 0
              ? 'Verified past/present verb tense, zero AI clichés, and sharpened executive impact.'
              : 'Tightened bullets and checked verb tense & ATS keywords.',
        },
      };

      setState((prev) => ({
        ...prev,
        packets: { ...prev.packets, [activeJob.id]: finalPacket },
      }));
      notify(
        `Gia Polish complete — Unified Score: ${afterCritique?.grade} (${afterCritique?.score}/100)!`
      );
    } catch (err) {
      if (err?.code === 'DAILY_QUOTA_EXCEEDED') handleAiQuotaHit(err);
      else notify(`Gia polish paused: ${err?.message || 'please try again'}`);
    } finally {
      setEditorialBusy(false);
    }
  };

  const drawerJob = applyDrawerJobId ? state.jobs.find((j) => j.id === applyDrawerJobId) : null;
  const drawerPacket = drawerJob ? getOrBuildPacket(drawerJob.id) : null;
  const csJob = cheatSheetJobId ? state.jobs.find((j) => j.id === cheatSheetJobId) : null;
  const csData = csJob ? buildInterviewCheatSheet(csJob, getOrBuildPacket(csJob.id), state.resume) : null;
  const modalPacket = resumeModalJobId ? getOrBuildPacket(resumeModalJobId) : null;
  const giaAutoCritique = useMemo(
    () => (activePacket ? buildGiaHonestResumeCritique(activePacket, state.resume, activeJob) : null),
    [activePacket, state.resume, activeJob]
  );

  // PRIVATE FOUNDER COMMAND CENTER (/admin, #admin, or #/admin — accessible by direct URL, not exposed in public nav)
  if (adminMode) {
    return (
      <ChunkErrorBoundary>
        <Suspense fallback={<div className="container" style={{ padding: 32 }}><div className="card">Loading Founder Command Center...</div></div>}>
          <AdminCommandCenter
            onExitAdmin={() => {
              if (typeof window !== 'undefined') {
                if (window.location.hash === '#admin' || window.location.hash.startsWith('#/admin')) {
                  window.location.hash = '';
                } else {
                  window.history.pushState({}, '', './');
                }
              }
              setAdminMode(false);
            }}
            activePacket={activePacket}
            activeResume={state.resume}
            serverProxyActive={serverProxyActive}
            customAvatarAssets={customAvatarAssets}
            onUpdateCustomAvatarAssets={setCustomAvatarAssets}
            notify={notify}
          />
        </Suspense>
      </ChunkErrorBoundary>
    );
  }

  return (
    <div>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      {/* Hidden global file input for 1-click resume uploads from anywhere */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.docx,.txt,.md"
        style={{ display: 'none' }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) handleResumeFileUpload(f);
        }}
      />

      <header className="topbar">
        <div className="topbar-inner">
          <StrateGiaLogo onClick={() => setStep(1)} />
          <div className="topbar-actions" style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setUploadError('');
                setUploadMode('file');
                setUploadModalOpen(true);
              }}
            >
              <Upload size={14} /> Upload Resume
            </button>
            <button
              type="button"
              className={`badge ${quotaState.exhausted ? 'badge-amber' : 'badge-gold'}`}
              style={{ cursor: 'pointer', padding: '6px 11px' }}
              title={
                quotaState.exhausted
                  ? `AI paused until next session (resets in ${quotaState.resetInLabel || 'soon'})`
                  : 'View current AI session status'
              }
              onClick={() => setQuotaModalOpen(true)}
            >
              <Sparkles size={12} />
              {quotaState.exhausted
                ? `AI Recharging · ${quotaState.resetInLabel || 'Soon'}`
                : `AI Session: ${quotaState.remaining}/${quotaState.limit}`}
            </button>
            <button
              type="button"
              className={`btn btn-sm ${zeroCloudMode ? 'btn-soft' : 'btn-outline'}`}
              style={
                zeroCloudMode
                  ? { background: 'var(--green-bg)', borderColor: 'var(--green-border)', color: 'var(--green-text)' }
                  : undefined
              }
              title="Open Zero-Knowledge Privacy & OPSEC Shield (Zero-Cloud Local Mode, Clearance Vault, Tab-Only Storage, Wipe Data)"
              onClick={() => setPrivacyModalOpen(true)}
            >
              <ShieldCheck size={13} /> {zeroCloudMode ? 'Local-Only (0 Cloud)' : 'Privacy Shield'}
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setSettingsOpen(true)}>
              <SlidersHorizontal size={13} /> Settings
            </button>
          </div>
        </div>
      </header>

      <nav className="stepper-bar" aria-label="7-Step Calm Career Workflow">
        <div className="stepper-inner">
          {[
            { id: 1, label: 'Blueprint' },
            { id: 2, label: 'Ask Gia' },
            { id: 3, label: 'Jobs & Ratings' },
            { id: 4, label: 'Tailor' },
            { id: 5, label: 'Final Resumes' },
            { id: 6, label: 'Approval & Apply' },
            { id: 7, label: 'Tracker & Prep' },
          ].map((s) => (
            <button
              key={s.id}
              type="button"
              aria-current={step === s.id ? 'step' : undefined}
              className={`step-tab ${step === s.id ? 'active' : ''}`}
              onClick={() => setStep(s.id)}
            >
              <span className="step-num">{s.id}</span> {s.label}
            </button>
          ))}
        </div>
      </nav>

      <main id="main-content" className="container">
        {/* COMPACT SAMPLE PROFILE REMINDER ON TABS 2-7 */}
        {state.resume.isSample && step !== 1 && (
          <div className="sample-banner" style={{ marginBottom: 18 }}>
            <div style={{ fontSize: '0.85rem', color: 'var(--ink)', lineHeight: 1.45 }}>
              <span className="badge badge-gold" style={{ marginRight: 8 }}>Sample Career Profile</span>
              Previewing with fictional demo profile <strong>{meta.fullName}</strong>. Upload your resume anytime — your session is strictly isolated ({activeUser.uid.slice(0, 10)}).
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setUploadError('');
                setUploadMode('file');
                setUploadModalOpen(true);
              }}
            >
              <Upload size={13} /> Upload Your Resume
            </button>
          </div>
        )}

        {/* TAB 1: RESUME DNA & RELIEF BLUEPRINT */}
        {step === 1 && (
          <div className="stack">
            {/* QUIET LUXURY RELIEF SANCTUARY HERO WITH INTERACTIVE 2.5D GIA CARD */}
            <section
              className={`upload-hero ${dragOver ? 'drag-over' : ''}`}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                const f = e.dataTransfer?.files?.[0];
                if (f) handleResumeFileUpload(f);
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 24 }}>
                <GiaCartoonAvatar
                  state={uploadBusy ? 'thinking' : !state.resume.isSample ? 'celebrating' : 'idle'}
                  framing="auto"
                  size="hero"
                  customAssets={customAvatarAssets}
                  showBadge
                  allowCameraToggle
                  caption={uploadBusy ? 'Reading your resume calmly...' : 'Interactive card ✦'}
                />
                <div style={{ flex: '1 1 360px', minWidth: 0 }}>
                  <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', alignItems: 'center', marginBottom: 9 }}>
                    <span className="badge badge-green">
                      <Sparkles size={12} /> Quiet Luxury Career Relief
                    </span>
                    <span className="badge badge-gold">
                      5-Yr AI Resilience: {primaryResilience.resilienceScore}/100
                    </span>
                    {state.resume.isSample ? (
                      <span className="badge badge-amber">
                        Sample Profile ({meta.fullName})
                      </span>
                    ) : (
                      <span className="badge badge-green">
                        ✓ Isolated Profile: {meta.fullName}
                      </span>
                    )}
                  </div>
                  <h1 style={{ fontSize: '1.88rem', lineHeight: 1.18 }}>
                    {state.resume.isSample
                      ? 'You breathe. StrateGia carries the search.'
                      : `Take a breath, ${meta.firstName}. Your calm blueprint is ready.`}
                  </h1>
                  <p style={{ fontSize: '0.92rem', color: 'var(--ink-2)', marginTop: 9, lineHeight: 1.6 }}>
                    {state.resume.isSample
                      ? 'Built for the nights you are mentally too drained to format another bullet or sift through 200 noisy listings. Upload your PDF, Word (.docx), or TXT resume once — StrateGia rates reputable employers, tailors truthful human resumes, and coaches you forward calmly.'
                      : 'Parsed locally into your isolated workspace. Let StrateGia carry the matching, company research, and resume tailoring while you protect your energy — or ask Gia any career question.'}
                  </p>
                  <div style={{ display: 'flex', gap: 9, flexWrap: 'wrap', alignItems: 'center', marginTop: 16 }}>
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={uploadBusy}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <Upload size={15} /> {uploadBusy ? 'Reading Resume...' : 'Upload Resume (PDF / .docx)'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={() => {
                        setUploadError('');
                        setUploadMode('paste');
                        setUploadModalOpen(true);
                      }}
                    >
                      <ClipboardPaste size={15} /> Paste Text
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline"
                      title="Paste a LinkedIn, Indeed, Greenhouse, or Lever job link to tailor immediately"
                      onClick={() => {
                        setSharedInitialLink('');
                        setShareJobModalOpen(true);
                      }}
                    >
                      <Link2 size={14} /> Tailor Job Link
                    </button>
                    <button type="button" className="btn btn-soft" onClick={() => setStep(2)}>
                      <MessageCircle size={14} /> Ask Gia Anything Career-Related →
                    </button>
                    {!state.resume.isSample && (
                      <button type="button" className="btn btn-outline btn-sm" onClick={handleLoadSampleProfile}>
                        Try Sample Profile
                      </button>
                    )}
                  </div>
                </div>
              </div>
              {uploadError && (
                <p role="alert" style={{ marginTop: 10, fontSize: '0.82rem', color: 'var(--red-text)', fontWeight: 600 }}>
                  {uploadError}
                </p>
              )}
            </section>

            {/* BRAND STRATEGIST 4 QUIET LUXURY RELIEF PILLARS */}
            <section className="grid-4" aria-label="StrateGia Career Relief Promise">
              {[
                {
                  badge: '01 · Cognitive Relief',
                  title: 'Built for Mentally Drained Days',
                  desc: 'One resume upload powers matching, employer ratings, tailoring & interview prep automatically.',
                  tone: 'badge-green',
                },
                {
                  badge: '02 · Radical Truth',
                  title: 'Zero AI Clichés or Fabrication',
                  desc: 'Locked strictly to your verified facts — sounds like your sharpest self, never a chatbot.',
                  tone: 'badge-rose',
                },
                {
                  badge: '03 · Reputable Employers',
                  title: 'Rated by Size, Culture & Balance',
                  desc: 'Diversified Top 10 employers rated on stability, work-life balance, environment & pay.',
                  tone: 'badge-gold',
                },
                {
                  badge: '04 · Executive Polish',
                  title: '40 Recruiter-Approved Styles',
                  desc: 'Unified Gia quality grading, live 1-page trimming, and crisp ATS PDF & Word exports ready in minutes.',
                  tone: 'badge-green',
                },
              ].map((p) => (
                <div
                  key={p.badge}
                  style={{
                    padding: '15px 16px',
                    borderRadius: 16,
                    background: 'rgba(255, 255, 255, 0.88)',
                    border: '1px solid var(--border)',
                    boxShadow: '0 4px 14px rgba(28, 36, 33, 0.03)',
                  }}
                >
                  <span className={`badge ${p.tone}`} style={{ fontSize: '0.68rem' }}>{p.badge}</span>
                  <strong style={{ display: 'block', fontSize: '0.86rem', marginTop: 7, color: 'var(--ink)' }}>{p.title}</strong>
                  <p style={{ fontSize: '0.77rem', color: 'var(--ink-2)', marginTop: 4, lineHeight: 1.48 }}>{p.desc}</p>
                </div>
              ))}
            </section>

            <div className="explain-box">
              <div className="explain-kicker">Step 1 · One Upload, Zero Cognitive Clutter</div>
              <p className="explain-text">
                This is your verified <strong>Resume DNA &amp; Source of Truth</strong> ({meta.yearsLabel}, {state.resume.certifications.length} certification(s), {state.resume.technicalProficiencies.length} skills, and {totalFacts} verified facts). Every AI match score, career transition roadmap, and tailored resume bullet stays strictly locked to your real facts — <strong>never inventing fake metrics, tools, or degrees</strong>.
              </p>
            </div>

            {/* GIA'S RESUME LEVERAGE AUDIT */}
            <section className="card stack">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                  <GiaCartoonAvatar state="thinking" size="sm" customAssets={customAvatarAssets} />
                  <div>
                    <span className="badge badge-gold">Gia's Resume Leverage Audit</span>
                    <h2 style={{ fontSize: '1.22rem', marginTop: 4 }}>Undersold Wins &amp; Quick Fixes Before Applying</h2>
                  </div>
                </div>
                <button type="button" className="btn btn-soft btn-sm" onClick={() => setStep(2)}>
                  Discuss Strategy in Ask Gia Studio →
                </button>
              </div>
              <div className="grid-2">
                {leverageAudit.map((item, idx) => (
                  <div
                    key={idx}
                    style={{
                      padding: '13px 15px',
                      borderRadius: 12,
                      border: `1px solid ${item.severity === 'good' ? 'var(--green-border)' : 'var(--gold-border)'}`,
                      background: item.severity === 'good' ? 'var(--green-bg)' : 'var(--gold-soft)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
                      <strong style={{ fontSize: '0.85rem', color: 'var(--ink)' }}>{item.category}</strong>
                      <span className={`badge ${item.severity === 'good' ? 'badge-green' : 'badge-amber'}`}>
                        {item.severity === 'good' ? '✓ Strong' : item.severity === 'high' ? 'High Leverage' : 'Quick Upgrade'}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.84rem', fontWeight: 700, marginTop: 5 }}>{item.title}</div>
                    <p style={{ fontSize: '0.8rem', color: 'var(--ink-2)', marginTop: 4, lineHeight: 1.48 }}>{item.detail}</p>
                  </div>
                ))}
              </div>
            </section>

            <section className="card stack">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12 }}>
                <div>
                  <span className="badge badge-rose">
                    {state.resume.isSample ? `Sample Blueprint · ${meta.fullName}` : `Career Blueprint for ${meta.fullName}`}
                  </span>
                  <h2 style={{ fontSize: '1.42rem', marginTop: 8 }}>Superpowers, Direct Titles &amp; Future-Proof Pivot Careers</h2>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button type="button" className="btn btn-outline" onClick={() => setStep(2)}>
                    Ask Gia Studio
                  </button>
                  <button type="button" className="btn btn-primary" onClick={() => setStep(3)}>
                    Next: Discover 30–75+ Jobs →
                  </button>
                </div>
              </div>

              <div>
                <h3 style={{ fontSize: '1.05rem', marginBottom: 10 }}>1. Core Superpowers (Backed by Verified Resume Facts)</h3>
                <div className="grid-2">
                  {strengths.superpowers.map((sp, i) => (
                    <div
                      key={`${meta.fullName}-sp-${i}-${sp.title}`}
                      style={{ padding: 16, borderRadius: 12, background: 'var(--surface-tint)', border: '1px solid var(--border)' }}
                    >
                      <strong style={{ fontSize: '0.94rem' }}>{sp.title}</strong>
                      <p style={{ fontSize: '0.84rem', color: 'var(--ink-2)', marginTop: 6, lineHeight: 1.52 }}>{sp.detail}</p>
                      <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 9 }}>
                        {sp.evidenceIds.map((id) => (
                          <span key={id} className="badge badge-green" style={{ fontFamily: 'var(--mono)', fontSize: '0.68rem' }}>
                            {id}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid-2">
                <div className="stack" style={{ gap: 10 }}>
                  <h3 style={{ fontSize: '1.05rem' }}>2. Direct High-Match Target Titles</h3>
                  {strengths.bestFitTitles.map((t, i) => {
                    const res = getCareerAiResilience(strengths.domain?.primary, t.title);
                    return (
                      <div key={`${meta.fullName}-bf-${i}-${t.title}`} style={{ padding: '13px 15px', borderRadius: 12, border: '1px solid var(--border)', background: '#fff' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                          <strong style={{ fontSize: '0.9rem' }}>{t.title}</strong>
                          <span className="badge badge-green">{t.salaryBand}</span>
                        </div>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 5 }}>
                          <span className="badge badge-gold">5-Yr AI Resilience: {res.resilienceScore}/100</span>
                          <span className="badge badge-gray">{res.growthOutlook}</span>
                        </div>
                        <p style={{ fontSize: '0.82rem', color: 'var(--ink-2)', marginTop: 5 }}>{t.why}</p>
                      </div>
                    );
                  })}
                </div>
                <div className="stack" style={{ gap: 10 }}>
                  <h3 style={{ fontSize: '1.05rem' }}>3. Transferable Skills &amp; High-Upside Pivot Careers</h3>
                  {strengths.hiddenHighMatchRoles.map((t, i) => {
                    const res = getCareerAiResilience(strengths.domain?.secondary || 'productOps', t.title);
                    return (
                      <div
                        key={`${meta.fullName}-hm-${i}-${t.title}`}
                        style={{ padding: '13px 15px', borderRadius: 12, border: '1px solid var(--border-strong)', background: 'var(--surface-tint)' }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                          <strong style={{ fontSize: '0.9rem', color: 'var(--accent)' }}>{t.title}</strong>
                          <span className="badge badge-rose">{t.salaryBand}</span>
                        </div>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 5 }}>
                          <span className="badge badge-gold">5-Yr AI Resilience: {res.resilienceScore}/100</span>
                          <span className="badge badge-green">{res.growthOutlook}</span>
                        </div>
                        <p style={{ fontSize: '0.82rem', color: 'var(--ink-2)', marginTop: 5 }}>
                          <strong>Skill bridge:</strong> {t.why}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            <GiaResumeEditor
              resume={state.resume}
              onUpdateResume={(nextResume) =>
                setState((prev) => {
                  pushResumeUndo(prev.resume);
                  return {
                    ...prev,
                    resume: nextResume,
                    packets: {},
                    jobs: prev.jobs.map((j) => scoreJobAgainstResume(j, nextResume)).sort((a, b) => b.score - a.score),
                  };
                })
              }
              onOpenFinalResumes={() => setStep(5)}
              apiKey={effectiveGeminiKey}
              model={geminiModel}
              uid={activeUser.uid}
              customAvatarAssets={customAvatarAssets}
              onCheckConsumeCredit={checkAndConsumeCredit}
              onTriggerQuotaModal={handleAiQuotaHit}
              notify={notify}
            />

            <section className="card stack">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <h2 style={{ fontSize: '1.25rem' }}>Master Profile (Manual Editor · Source of Truth)</h2>
                  <p style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginTop: 2 }}>
                    Edit any field directly, add or remove jobs, bullets, skills, competencies, or certifications manually anytime.
                  </p>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {resumeUndoStack.length > 0 && (
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={handleUndoResumeEdit}
                      title="Revert your last Master Profile or Gia edit"
                    >
                      <RotateCcw size={13} /> Undo Last Edit ({resumeUndoStack.length})
                    </button>
                  )}
                  <button type="button" className="btn btn-soft btn-sm" onClick={() => fileInputRef.current?.click()}>
                    <Upload size={13} /> Replace Resume File
                  </button>
                </div>
              </div>
              {duplicateCompanyGroups.length > 0 && (
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 10,
                    padding: '10px 14px',
                    borderRadius: 12,
                    background: 'var(--amber-bg)',
                    border: '1px solid var(--amber-border)',
                    fontSize: '0.82rem',
                  }}
                >
                  <div>
                    <strong style={{ color: 'var(--amber-text)' }}>Duplicate Company Detected:</strong>{' '}
                    You have multiple entries under{' '}
                    <strong>{duplicateCompanyGroups.map((g) => `${g.company} (${g.roles.length})`).join(', ')}</strong>. Want to merge their bullets into one clean entry?
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {duplicateCompanyGroups.map((g) => (
                      <button
                        key={g.key}
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => handleMergeDuplicateCompany(g.key)}
                      >
                        <GitMerge size={12} /> Combine {g.company}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div className="grid-3">
                {[
                  ['fullName', 'Full Name'],
                  ['phone', 'Phone'],
                  ['email', 'Email'],
                  ['location', 'Location'],
                  ['linkedin', 'LinkedIn'],
                ].map(([k, lbl]) => (
                  <div key={k}>
                    <label className="label">{lbl}</label>
                    <input
                      className="input"
                      value={state.resume.contact[k] || ''}
                      onChange={(e) =>
                        setState((p) => ({
                          ...p,
                          resume: { ...p.resume, contact: { ...p.resume.contact, [k]: e.target.value } },
                        }))
                      }
                    />
                  </div>
                ))}
                <div>
                  <label className="label">Education (Optional)</label>
                  <input
                    className="input"
                    value={state.resume.education || ''}
                    placeholder="Add degree or leave blank..."
                    onChange={(e) => setState((p) => ({ ...p, resume: { ...p.resume, education: e.target.value } }))}
                  />
                </div>
              </div>

              <div>
                <label className="label">Professional Summary</label>
                <textarea
                  className="textarea"
                  rows={4}
                  value={state.resume.summary || ''}
                  onChange={(e) => setState((p) => ({ ...p, resume: { ...p.resume, summary: e.target.value } }))}
                />
              </div>

              <div className="grid-2">
                <div style={{ padding: 14, borderRadius: 12, background: 'var(--surface-tint)', border: '1px solid var(--border)' }}>
                  <div className="label">Certifications ({state.resume.certifications.length})</div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
                    {state.resume.certifications.length ? (
                      state.resume.certifications.map((c) => (
                        <span key={c} className="badge badge-green" style={{ gap: 6 }}>
                          {c}
                          <button
                            type="button"
                            aria-label={`Remove certification ${c}`}
                            onClick={() =>
                              setState((p) => ({
                                ...p,
                                resume: { ...p.resume, certifications: p.resume.certifications.filter((x) => x !== c) },
                              }))
                            }
                            style={{ background: 'none', border: 'none', padding: 0, color: 'inherit', fontWeight: 700, lineHeight: 1 }}
                          >
                            ×
                          </button>
                        </span>
                      ))
                    ) : (
                      <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>None listed yet</span>
                    )}
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const v = manualCertInput.trim();
                      if (!v) return;
                      setState((p) => ({
                        ...p,
                        resume: { ...p.resume, certifications: [...new Set([...p.resume.certifications, v])] },
                      }));
                      setManualCertInput('');
                      notify(`Added certification "${v}".`);
                    }}
                    style={{ display: 'flex', gap: 6, marginTop: 8 }}
                  >
                    <input
                      aria-label="Add certification"
                      className="input"
                      style={{ padding: '6px 10px', fontSize: '0.8rem' }}
                      placeholder="e.g. PMP, AWS Solutions Architect..."
                      value={manualCertInput}
                      onChange={(e) => setManualCertInput(e.target.value)}
                    />
                    <button type="submit" className="btn btn-soft btn-sm" style={{ whiteSpace: 'nowrap' }}>
                      <Plus size={12} /> Add
                    </button>
                  </form>

                  <div className="label" style={{ marginTop: 14 }}>
                    Core Competencies ({state.resume.coreCompetencies.length})
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
                    {state.resume.coreCompetencies.map((c) => (
                      <span key={c} className="chip" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        {c}
                        <button
                          type="button"
                          aria-label={`Remove competency ${c}`}
                          onClick={() =>
                            setState((p) => ({
                              ...p,
                              resume: { ...p.resume, coreCompetencies: p.resume.coreCompetencies.filter((x) => x !== c) },
                            }))
                          }
                          style={{ background: 'none', border: 'none', padding: 0, color: 'var(--ink-muted)', fontWeight: 700, lineHeight: 1 }}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const v = manualCompInput.trim();
                      if (!v) return;
                      setState((p) => {
                        const nextResume = {
                          ...p.resume,
                          coreCompetencies: [...new Set([...p.resume.coreCompetencies, v])],
                        };
                        return {
                          ...p,
                          resume: nextResume,
                          jobs: p.jobs.map((j) => scoreJobAgainstResume(j, nextResume)).sort((a, b) => b.score - a.score),
                        };
                      });
                      setManualCompInput('');
                      notify(`Added core competency "${v}".`);
                    }}
                    style={{ display: 'flex', gap: 6, marginTop: 8 }}
                  >
                    <input
                      aria-label="Add core competency"
                      className="input"
                      style={{ padding: '6px 10px', fontSize: '0.8rem' }}
                      placeholder="e.g. Stakeholder Alignment, Program Governance..."
                      value={manualCompInput}
                      onChange={(e) => setManualCompInput(e.target.value)}
                    />
                    <button type="submit" className="btn btn-soft btn-sm" style={{ whiteSpace: 'nowrap' }}>
                      <Plus size={12} /> Add
                    </button>
                  </form>
                </div>

                <div style={{ padding: 14, borderRadius: 12, background: 'var(--surface-tint)', border: '1px solid var(--border)' }}>
                  <div className="label">Technical &amp; Domain Skills ({state.resume.technicalProficiencies.length})</div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
                    {state.resume.technicalProficiencies.map((t) => (
                      <span key={t} className="chip" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        {t}
                        <button
                          type="button"
                          aria-label={`Remove skill ${t}`}
                          onClick={() =>
                            setState((p) => ({
                              ...p,
                              resume: { ...p.resume, technicalProficiencies: p.resume.technicalProficiencies.filter((x) => x !== t) },
                            }))
                          }
                          style={{ background: 'none', border: 'none', padding: 0, color: 'var(--ink-muted)', fontWeight: 700, lineHeight: 1 }}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const v = manualSkillInput.trim();
                      if (!v) return;
                      const items = v.split(/,\s*/).map((x) => x.trim()).filter(Boolean);
                      setState((p) => {
                        const nextResume = {
                          ...p.resume,
                          technicalProficiencies: [...new Set([...p.resume.technicalProficiencies, ...items])],
                        };
                        return {
                          ...p,
                          resume: nextResume,
                          jobs: p.jobs.map((j) => scoreJobAgainstResume(j, nextResume)).sort((a, b) => b.score - a.score),
                        };
                      });
                      setManualSkillInput('');
                      notify(`Added ${items.length} skill(s) and updated job match scores.`);
                    }}
                    style={{ display: 'flex', gap: 6, marginTop: 8 }}
                  >
                    <input
                      aria-label="Add technical or domain skill"
                      className="input"
                      style={{ padding: '6px 10px', fontSize: '0.8rem' }}
                      placeholder="Add skill(s) comma-separated (e.g. Python, Figma)..."
                      value={manualSkillInput}
                      onChange={(e) => setManualSkillInput(e.target.value)}
                    />
                    <button type="submit" className="btn btn-soft btn-sm" style={{ whiteSpace: 'nowrap' }}>
                      <Plus size={12} /> Add
                    </button>
                  </form>
                </div>
              </div>

              <div style={{ padding: 16, borderRadius: 12, border: '1.5px dashed var(--border-strong)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 8 }}>
                  <div>
                    <strong style={{ fontSize: '0.92rem' }}>Add Unlisted Wins / Extra Context</strong>
                    <p style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                      Type casual notes about projects or numbers not yet on your resume to add to your top role.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-soft btn-sm"
                    onClick={() => {
                      const txt = (state.resume.unlistedNotes || '').trim();
                      if (!txt) return notify('Type an unlisted win or project note first.');
                      setState((prev) => {
                        const id = `FACT-${String(getNextFactNum(prev.resume)).padStart(2, '0')}`;
                        const nextResume = normalizeResumeRolesTense({
                          ...prev.resume,
                          unlistedNotes: '',
                          experience: prev.resume.experience.map((r, i) =>
                            i === 0 ? { ...r, facts: [{ id, text: txt }, ...r.facts] } : r
                          ),
                        });
                        return {
                          ...prev,
                          resume: nextResume,
                          packets: {},
                          jobs: prev.jobs.map((j) => scoreJobAgainstResume(j, nextResume)).sort((a, b) => b.score - a.score),
                        };
                      });
                      notify('Added unlisted win as a verified fact and rescored jobs.');
                    }}
                  >
                    + Add Note as Verified Fact
                  </button>
                </div>
                <textarea
                  className="textarea"
                  rows={3}
                  value={state.resume.unlistedNotes || ''}
                  placeholder="Example: Reduced manual status reporting time by 5 hours/week..."
                  onChange={(e) => setState((p) => ({ ...p, resume: { ...p.resume, unlistedNotes: e.target.value } }))}
                />
              </div>

              {/* MANUAL ADD NEW JOB FORM */}
              {manualRoleFormOpen && (
                <form
                  onSubmit={handleAddManualRole}
                  className="stack"
                  style={{
                    padding: '16px 18px',
                    borderRadius: 14,
                    border: '1.5px solid var(--accent)',
                    background: '#FFFFFF',
                    gap: 10,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ fontSize: '0.95rem', color: 'var(--accent)' }}>Add a New Job / Role Manually</strong>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => setManualRoleFormOpen(false)}>
                      Cancel
                    </button>
                  </div>
                  <div className="grid-2" style={{ gap: 10 }}>
                    <div>
                      <label className="label" htmlFor="manual-role-title">Job Title *</label>
                      <input
                        id="manual-role-title"
                        className="input"
                        placeholder="e.g. Senior Product Manager"
                        value={newRoleDraft.role}
                        onChange={(e) => setNewRoleDraft((d) => ({ ...d, role: e.target.value }))}
                      />
                    </div>
                    <div>
                      <label className="label" htmlFor="manual-role-company">Company *</label>
                      <input
                        id="manual-role-company"
                        className="input"
                        placeholder="e.g. Stripe"
                        value={newRoleDraft.company}
                        onChange={(e) => setNewRoleDraft((d) => ({ ...d, company: e.target.value }))}
                      />
                    </div>
                  </div>
                  <div className="grid-3" style={{ gap: 10, alignItems: 'end' }}>
                    <div>
                      <label className="label" htmlFor="manual-role-location">Location</label>
                      <input
                        id="manual-role-location"
                        className="input"
                        placeholder="e.g. Remote or Austin, TX"
                        value={newRoleDraft.location}
                        onChange={(e) => setNewRoleDraft((d) => ({ ...d, location: e.target.value }))}
                      />
                    </div>
                    <div>
                      <label className="label" htmlFor="manual-role-dates">Dates</label>
                      <input
                        id="manual-role-dates"
                        className="input"
                        placeholder="e.g. Mar 2024 – Present"
                        value={newRoleDraft.dates}
                        onChange={(e) => setNewRoleDraft((d) => ({ ...d, dates: e.target.value }))}
                      />
                    </div>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: '0.83rem', fontWeight: 600, paddingBottom: 10, cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={newRoleDraft.isCurrent}
                        onChange={(e) => setNewRoleDraft((d) => ({ ...d, isCurrent: e.target.checked }))}
                      />
                      Current Position (Present Tense)
                    </label>
                  </div>
                  <div>
                    <label className="label" htmlFor="manual-role-bullets">Accomplishments / Bullets (one per line)</label>
                    <textarea
                      id="manual-role-bullets"
                      className="textarea"
                      rows={4}
                      placeholder={'Led cross-functional launch readiness across 5 engineering squads\nReduced client onboarding cycle time by 32% through self-serve workflows'}
                      value={newRoleDraft.bulletsText}
                      onChange={(e) => setNewRoleDraft((d) => ({ ...d, bulletsText: e.target.value }))}
                    />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                    <button type="submit" className="btn btn-primary btn-sm">
                      <Plus size={13} /> Save Job to Master Profile
                    </button>
                  </div>
                </form>
              )}

              <div className="stack">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <h3 style={{ fontSize: '1.08rem' }}>Verified Work History ({state.resume.experience.length} Roles · {totalFacts} Facts)</h3>
                  {!manualRoleFormOpen && (
                    <button type="button" className="btn btn-soft btn-sm" onClick={() => setManualRoleFormOpen(true)}>
                      <Plus size={13} /> Add Job Manually
                    </button>
                  )}
                </div>
                {state.resume.experience.map((role, ri) => (
                  <div
                    key={`${meta.fullName}-${role.id}`}
                    style={{ padding: '16px 18px', borderRadius: 14, border: '1px solid var(--border)', background: 'var(--surface-tint)' }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', flex: '1 1 320px', minWidth: 0 }}>
                        <input
                          aria-label="Role title"
                          className="input"
                          style={{ padding: '5px 9px', fontWeight: 700, fontSize: '0.86rem', flex: '1 1 170px' }}
                          value={role.role}
                          onChange={(e) => {
                            const v = e.target.value;
                            setState((p) => ({
                              ...p,
                              resume: {
                                ...p.resume,
                                experience: p.resume.experience.map((r, idx) => (idx === ri ? { ...r, role: v } : r)),
                              },
                            }));
                          }}
                        />
                        <input
                          aria-label="Company name"
                          className="input"
                          style={{ padding: '5px 9px', fontSize: '0.84rem', flex: '1 1 135px' }}
                          value={role.company}
                          onChange={(e) => {
                            const v = e.target.value;
                            setState((p) => ({
                              ...p,
                              resume: {
                                ...p.resume,
                                experience: p.resume.experience.map((r, idx) => (idx === ri ? { ...r, company: v } : r)),
                              },
                            }));
                          }}
                        />
                        <input
                          aria-label="Role location"
                          className="input"
                          style={{ padding: '5px 9px', fontSize: '0.82rem', width: 130 }}
                          placeholder="Location"
                          value={role.location || ''}
                          onChange={(e) => {
                            const v = e.target.value;
                            setState((p) => ({
                              ...p,
                              resume: {
                                ...p.resume,
                                experience: p.resume.experience.map((r, idx) => (idx === ri ? { ...r, location: v } : r)),
                              },
                            }));
                          }}
                        />
                        <input
                          aria-label="Role dates"
                          className="input"
                          style={{ padding: '5px 9px', fontSize: '0.82rem', width: 132 }}
                          value={role.dates}
                          onChange={(e) => {
                            const v = e.target.value;
                            setState((p) => ({
                              ...p,
                              resume: {
                                ...p.resume,
                                experience: p.resume.experience.map((r, idx) => (idx === ri ? { ...r, dates: v } : r)),
                              },
                            }));
                          }}
                        />
                      </div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                        <button
                          type="button"
                          className={`badge ${isCurrentRole(role.dates, role.isCurrent) ? 'badge-green' : 'badge-gray'}`}
                          style={{ cursor: 'pointer' }}
                          title="Click to switch between Past Role (past-tense verbs) and Current Position (present-tense verbs)"
                          onClick={() => {
                            const nextIsCurrent = !isCurrentRole(role.dates, role.isCurrent);
                            setState((prev) => {
                              const flaggedResume = {
                                ...prev.resume,
                                experience: prev.resume.experience.map((r, idx) =>
                                  idx === ri ? { ...r, isCurrent: nextIsCurrent } : r
                                ),
                              };
                              const syncedResume = normalizeResumeRolesTense(flaggedResume);
                              const syncedPackets = {};
                              for (const [jid, pkt] of Object.entries(prev.packets || {})) {
                                syncedPackets[jid] = recomputeAudit(autoFixEditorialIssues(pkt, syncedResume), syncedResume);
                              }
                              return { ...prev, resume: syncedResume, packets: syncedPackets };
                            });
                            notify(
                              nextIsCurrent
                                ? `Switched "${role.role}" to Current Position (present tense).`
                                : `Switched "${role.role}" to Past Role (past tense).`
                            );
                          }}
                        >
                          {isCurrentRole(role.dates, role.isCurrent) ? 'Current Position · Present Tense' : 'Past Role · Past Tense'}
                        </button>
                        {state.resume.experience.length > 1 && (
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            aria-label={`Remove role ${role.role} at ${role.company}`}
                            title="Delete this role from Master Profile"
                            onClick={() => {
                              setState((prev) => ({
                                ...prev,
                                resume: {
                                  ...prev.resume,
                                  experience: prev.resume.experience.filter((_, idx) => idx !== ri),
                                },
                                packets: {},
                              }));
                              notify(`Removed "${role.role}" at ${role.company}.`);
                            }}
                            style={{ padding: '4px 8px', color: 'var(--red-text)' }}
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {role.facts.map((f, fi) => {
                        const scope = `s1-role-${ri}`;
                        const isDrop = bulletDrop?.scope === scope && bulletDrop?.idx === fi;
                        const reorderStep1Bullet = (fromIdx, toIdx) => {
                          if (fromIdx === toIdx) return;
                          setState((p) => ({
                            ...p,
                            resume: {
                              ...p.resume,
                              experience: p.resume.experience.map((r, rIdx) =>
                                rIdx === ri ? { ...r, facts: moveArrayItem(r.facts, fromIdx, toIdx) } : r
                              ),
                            },
                            packets: {},
                          }));
                        };
                        return (
                          <div
                            key={f.id}
                            className={isDrop ? 'reorder-drop-target' : ''}
                            style={{ display: 'flex', gap: 8, alignItems: 'flex-start', borderRadius: 10, padding: 2 }}
                            draggable
                            onDragStart={(e) => {
                              setBulletDrag({ scope, fromIdx: fi });
                              e.dataTransfer.effectAllowed = 'move';
                            }}
                            onDragOver={(e) => {
                              if (bulletDrag?.scope !== scope) return;
                              e.preventDefault();
                              setBulletDrop({ scope, idx: fi });
                            }}
                            onDrop={(e) => {
                              if (bulletDrag?.scope !== scope) return;
                              e.preventDefault();
                              reorderStep1Bullet(bulletDrag.fromIdx, fi);
                              setBulletDrag(null);
                              setBulletDrop(null);
                            }}
                            onDragEnd={() => {
                              setBulletDrag(null);
                              setBulletDrop(null);
                            }}
                          >
                            <div className="bullet-reorder-stack" title="Drag or click arrows to reorder bullet">
                              <span style={{ color: 'var(--ink-muted)', cursor: 'grab', lineHeight: 0 }} aria-hidden="true">
                                <GripVertical size={13} />
                              </span>
                              <button
                                type="button"
                                className="bullet-reorder-btn"
                                aria-label={`Move ${role.company} bullet ${fi + 1} up`}
                                disabled={fi === 0}
                                onClick={() => reorderStep1Bullet(fi, fi - 1)}
                              >
                                <ArrowUp size={11} />
                              </button>
                              <button
                                type="button"
                                className="bullet-reorder-btn"
                                aria-label={`Move ${role.company} bullet ${fi + 1} down`}
                                disabled={fi === role.facts.length - 1}
                                onClick={() => reorderStep1Bullet(fi, fi + 1)}
                              >
                                <ArrowDown size={11} />
                              </button>
                            </div>
                            <span
                              style={{
                                fontFamily: 'var(--mono)',
                                fontSize: '0.7rem',
                                fontWeight: 700,
                                color: 'var(--accent)',
                                background: '#fff',
                                border: '1px solid var(--border)',
                                padding: '3px 7px',
                                borderRadius: 6,
                                marginTop: 4,
                                flexShrink: 0,
                              }}
                            >
                              {f.id}
                            </span>
                            <textarea
                              className="textarea"
                              rows={2}
                              style={{ fontSize: '0.84rem' }}
                              value={f.text}
                              onChange={(e) => {
                                const val = e.target.value;
                                setState((p) => ({
                                  ...p,
                                  resume: {
                                    ...p.resume,
                                    experience: p.resume.experience.map((r, rIdx) =>
                                      rIdx === ri ? { ...r, facts: r.facts.map((x, fIdx) => (fIdx === fi ? { ...x, text: val } : x)) } : r
                                    ),
                                  },
                                }));
                              }}
                            />
                            {role.facts.length > 1 && (
                              <button
                                type="button"
                                aria-label={`Delete bullet ${f.id}`}
                                title="Remove this bullet"
                                onClick={() =>
                                  setState((p) => ({
                                    ...p,
                                    resume: {
                                      ...p.resume,
                                      experience: p.resume.experience.map((r, rIdx) =>
                                        rIdx === ri ? { ...r, facts: r.facts.filter((_, fIdx) => fIdx !== fi) } : r
                                      ),
                                    },
                                    packets: {},
                                  }))
                                }
                                style={{
                                  background: '#fff',
                                  border: '1px solid var(--border)',
                                  borderRadius: 8,
                                  padding: '5px 8px',
                                  marginTop: 2,
                                  color: 'var(--ink-muted)',
                                  cursor: 'pointer',
                                  fontWeight: 700,
                                }}
                              >
                                ×
                              </button>
                            )}
                          </div>
                        );
                      })}

                      {/* Manual + Add Bullet Bar directly inside this role */}
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          handleAddManualBullet(ri, role.id);
                        }}
                        style={{ display: 'flex', gap: 8, marginTop: 4 }}
                      >
                        <input
                          aria-label={`Add new bullet to ${role.company}`}
                          className="input"
                          style={{ padding: '7px 11px', fontSize: '0.82rem', background: '#fff' }}
                          placeholder={`Add a new bullet directly to ${role.company}...`}
                          value={manualBulletInputs[role.id] || ''}
                          onChange={(e) =>
                            setManualBulletInputs((prev) => ({ ...prev, [role.id]: e.target.value }))
                          }
                        />
                        <button type="submit" className="btn btn-soft btn-sm" style={{ whiteSpace: 'nowrap' }}>
                          <Plus size={13} /> Add Bullet
                        </button>
                      </form>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* TAB 2: "ASK GIA" — AI CAREER STRATEGIST & FUTURE-OF-WORK STUDIO */}
        {step === 2 && (
          <Suspense fallback={<div className="card">Loading Ask Gia Studio...</div>}>
            <AskGiaStudio
              resume={state.resume}
              savedCards={state.savedStrategyCards || []}
              persistedMessages={askGiaMessages}
              onChangeMessages={setAskGiaMessages}
              onSaveCard={(card) =>
                setState((prev) => ({
                  ...prev,
                  savedStrategyCards: [card, ...(prev.savedStrategyCards || []).filter((x) => x.id !== card.id)],
                }))
              }
              onDeleteCard={(id) =>
                setState((prev) => ({
                  ...prev,
                  savedStrategyCards: (prev.savedStrategyCards || []).filter((x) => x.id !== id),
                }))
              }
              apiKey={effectiveGeminiKey}
              model={geminiModel}
              uid={activeUser.uid}
              customAvatarAssets={customAvatarAssets}
              onCheckConsumeCredit={checkAndConsumeCredit}
              onTriggerQuotaModal={handleAiQuotaHit}
              notify={notify}
            />
          </Suspense>
        )}

        {/* TAB 3: JSEARCH + MULTI-SOURCE JOB ENGINE WITH AI RESUME MATCHING */}
        {step === 3 && (
          <div className="stack">
            <div className="explain-box">
              <div className="explain-kicker">Step 3 · Live Employer Matches &amp; Ratings</div>
              <p className="explain-text">
                Real, verified job openings pulled directly from <strong>50+ reputable employer ATS portals (Greenhouse, Ashby, Lever &amp; SmartRecruiters)</strong> plus live public feeds—automatically matched against your resume and rated by company size, work-life balance, and stability. Click <strong>Run Batched AI Deep Match</strong> to score the top 16 jobs in one AI pass, or click <strong>Ask Gia: Why Am I Qualified?</strong> on any card.
              </p>
              {strengths.domain && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
                  <span className="badge badge-rose">Detected Field: {strengths.domain.label}</span>
                  <span className="badge badge-green">Experience Level: {strengths.domain.seniority} ({meta.yearsLabel})</span>
                  <span className="badge badge-gold">5-Yr AI Resilience: {primaryResilience.resilienceScore}/100</span>
                  {strengths.domain.hasClearance && <span className="badge badge-green">✓ Security Clearance Detected</span>}
                </div>
              )}
            </div>

            <div className="grid-2">
              <section className="card stack">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <h2 style={{ fontSize: '1.12rem' }}>1. Live Employer Job Engine &amp; Launchers</h2>
                  <span className="badge badge-green">{state.jobs.length} Roles Loaded</span>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button type="button" className="btn btn-primary" disabled={fetchingLive} onClick={() => handleFetchLive()}>
                    <RefreshCw size={14} /> {fetchingLive ? 'Scanning Live Employers...' : 'Refresh Live Employer Jobs'}
                  </button>
                  <button type="button" className="btn btn-soft" disabled={batchAiBusy || state.jobs.length === 0} onClick={handleBatchAiMatch}>
                    <Sparkles size={14} /> {batchAiBusy ? 'Running Batched AI Match...' : 'Run Batched AI Deep Match'}
                  </button>
                  <button type="button" className="btn btn-green" onClick={handleSelectAllTop}>
                    Queue All 80%+ ({topQualifiedJobs.length})
                  </button>
                </div>
                {liveStatus && <p style={{ fontSize: '0.81rem', color: 'var(--accent)', fontWeight: 600, lineHeight: 1.45 }}>{liveStatus}</p>}
                <div className="grid-2" style={{ gap: 8 }}>
                  {launchers.map((b) => (
                    <a
                      key={b.platform}
                      href={sanitizeUrl(b.url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        padding: '10px 12px',
                        borderRadius: 10,
                        border: '1px solid var(--border)',
                        background: 'var(--surface-tint)',
                        textDecoration: 'none',
                      }}
                    >
                      <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--accent)', display: 'flex', alignItems: 'center', gap: 4 }}>
                        {b.platform} <ExternalLink size={12} />
                      </div>
                      <div style={{ fontSize: '0.73rem', color: 'var(--ink-2)', marginTop: 2 }}>{b.description}</div>
                    </a>
                  ))}
                </div>
              </section>

              <section className="card stack">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <h2 style={{ fontSize: '1.12rem' }}>2. Share a LinkedIn / Job Link or Bulk Paste</h2>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      setSharedInitialLink('');
                      setShareJobModalOpen(true);
                    }}
                  >
                    <Link2 size={13} /> Paste Job Link &amp; Tailor
                  </button>
                </div>
                <textarea
                  className="textarea"
                  rows={6}
                  value={bulkInput}
                  onChange={(e) => setBulkInput(e.target.value)}
                  placeholder={
                    'Senior Product Operations Manager at Stripe\nhttps://stripe.com/jobs/...\nOwn quarterly launch readiness, SQL dashboards, Jira workflows, Salesforce feedback...\n---\nTechnical Program Manager at Figma\nLead cross-functional product delivery...'
                  }
                />
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button type="button" className="btn btn-primary btn-sm" onClick={handleBulkParse}>
                    Batch-Score Pasted Jobs
                  </button>
                </div>
              </section>
            </div>

            {/* RICH MULTI-DIMENSIONAL FILTER & SORT CONTROLS */}
            <section className="card stack" style={{ padding: '16px 18px', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className={`btn btn-sm ${jobViewMode === 'top80' ? 'btn-green' : 'btn-outline'}`}
                    onClick={() => {
                      setJobViewMode('top80');
                      setVerifiedOnly(false);
                    }}
                  >
                    ★ Top AI-Matched For You 80%+ ({topQualifiedJobs.length})
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${jobViewMode === 'all' ? 'btn-primary' : 'btn-outline'}`}
                    onClick={() => {
                      setJobViewMode('all');
                      setVerifiedOnly(false);
                    }}
                  >
                    Explore All Discovered ({state.jobs.length})
                  </button>
                  {verifiedLiveJobs.length > 0 && (
                    <button
                      type="button"
                      className={`btn btn-sm ${jobViewMode === 'verified' ? 'btn-primary' : 'btn-outline'}`}
                      onClick={() => {
                        setJobViewMode('verified');
                        setVerifiedOnly(true);
                      }}
                    >
                      ✓ Verified Direct ATS ({verifiedLiveJobs.length})
                    </button>
                  )}
                </div>
                <strong style={{ fontSize: '0.88rem', color: 'var(--ink-2)' }}>
                  Showing {visibleJobs.length} of {state.jobs.length} roles
                </strong>
              </div>

              <div className="grid-4" style={{ gap: 10 }}>
                <div>
                  <label className="label" htmlFor="filter-workmode">Location Mode</label>
                  <select id="filter-workmode" className="select" value={workModeFilter} onChange={(e) => setWorkModeFilter(e.target.value)}>
                    <option value="All">All Modes</option>
                    <option value="Remote">Remote</option>
                    <option value="Hybrid">Hybrid</option>
                    <option value="On-Site">On-Site</option>
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="filter-city">City / State / Company</label>
                  <input
                    id="filter-city"
                    className="input"
                    placeholder="e.g. Seattle, VA, Remote..."
                    value={cityFilter}
                    onChange={(e) => setCityFilter(e.target.value)}
                  />
                </div>
                <div>
                  <label className="label" htmlFor="filter-date">Date Posted</label>
                  <select id="filter-date" className="select" value={freshnessDays} onChange={(e) => setFreshnessDays(Number(e.target.value))}>
                    <option value={0}>Any Date</option>
                    <option value={1}>Past 24 Hours</option>
                    <option value={3}>Past 3 Days</option>
                    <option value={7}>Past 7 Days</option>
                    <option value={30}>Past 30 Days</option>
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="filter-roletype">Role Type &amp; Sort</label>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <select id="filter-roletype" className="select" value={roleTypeFilter} onChange={(e) => setRoleTypeFilter(e.target.value)}>
                      <option value="All">All Roles</option>
                      <option value="Direct Fit">Direct Fit</option>
                      <option value="Career Pivot">Career Pivot</option>
                    </select>
                    <select aria-label="Sort jobs" className="select" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                      <option value="balanced">Best Overall</option>
                      <option value="companyRating">Highest Company Rating</option>
                      <option value="score">Highest Resume Match</option>
                      <option value="newest">Newest Posted</option>
                      <option value="salary">Highest Pay</option>
                    </select>
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', minWidth: 0, flex: '1 1 280px' }}>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: '0.8rem', fontWeight: 600, color: 'var(--ink-2)', flexWrap: 'wrap', maxWidth: '100%' }}>
                    Employer Size &amp; Reputation:
                    <select
                      aria-label="Filter by employer size and reputation"
                      className="select"
                      style={{ width: '100%', maxWidth: 260, padding: '6px 30px 6px 10px', fontSize: '0.8rem' }}
                      value={companyTierFilter}
                      onChange={(e) => setCompanyTierFilter(e.target.value)}
                    >
                      <option value="all">All Employers (Top 10 Diversified)</option>
                      <option value="reputable">Established &amp; Enterprise (500+)</option>
                      <option value="enterprise">Enterprise Only (2,500+)</option>
                      <option value="hideSmall">Hide Small / Unverified Shops</option>
                    </select>
                  </label>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.8rem', fontWeight: 600, color: 'var(--ink-2)' }}>
                    Minimum Match %: <strong>{minScore}%</strong>
                    <input
                      type="range"
                      min={0}
                      max={90}
                      step={5}
                      value={minScore}
                      onChange={(e) => setMinScore(Number(e.target.value))}
                    />
                  </label>
                </div>
                {(workModeFilter !== 'All' || cityFilter || roleTypeFilter !== 'All' || companyTierFilter !== 'all' || minScore > 0 || jobViewMode !== 'all') && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => {
                      setJobViewMode('all');
                      setVerifiedOnly(false);
                      setWorkModeFilter('All');
                      setCityFilter('');
                      setRoleTypeFilter('All');
                      setCompanyTierFilter('all');
                      setFreshnessDays(30);
                      setMinScore(0);
                      setSortBy('balanced');
                    }}
                  >
                    Reset All Filters
                  </button>
                )}
              </div>
            </section>

            <div className="stack">
              {visibleJobs.length === 0 && (
                <div className="card" style={{ textAlign: 'center', padding: 28 }}>
                  <p style={{ fontSize: '0.9rem', color: 'var(--ink-2)', marginBottom: 12 }}>
                    No jobs match those exact filters right now. Try clicking <strong>Refresh Live Employer Jobs</strong> or resetting your filters below.
                  </p>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      setJobViewMode('all');
                      setVerifiedOnly(false);
                      setWorkModeFilter('All');
                      setCityFilter('');
                      setRoleTypeFilter('All');
                      setCompanyTierFilter('all');
                      setFreshnessDays(30);
                      setMinScore(0);
                      setSortBy('balanced');
                    }}
                  >
                    <RotateCcw size={13} /> Reset All Filters
                  </button>
                </div>
              )}

              {visibleJobs.map((job) => {
                const inQueue = state.queuedJobIds.includes(job.id);
                const coach = giaJobCoach[job.id];
                const intel = job.companyIntel || getCompanyIntelligence(job.company, job);
                return (
                  <article
                    key={job.id}
                    className="card"
                    style={{
                      borderColor: job.score >= 80 ? 'var(--green-border)' : 'var(--border)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
                      <div>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
                          <span className={`badge ${job.score >= 80 ? 'badge-green' : job.score >= 60 ? 'badge-amber' : 'badge-gray'}`}>
                            {job.score}% · {job.score >= 80 ? 'Top AI-Matched' : job.score >= 60 ? 'Good Match' : 'Explore Match'}
                          </span>
                          <span className={`badge ${intel.isUnrated ? 'badge-gray' : intel.reputationScore >= 88 ? 'badge-green' : 'badge-gold'}`}>
                            <Star size={11} />{' '}
                            {intel.overall != null ? `Est. ${intel.overall.toFixed(1)}/5 · ${intel.sizeTier}` : `Unrated · ${intel.sizeTier}`}
                          </span>
                          {job.aiMatched && <span className="badge badge-gold">✓ Gemini AI Evaluated</span>}
                          <span className={`badge ${job.roleType === 'Career Pivot' ? 'badge-rose' : 'badge-gray'}`}>
                            {job.roleType || 'Direct Fit'}
                          </span>
                          <span className="badge badge-gray">{job.workMode || 'Hybrid'}</span>
                          {job.verifiedDirect ? (
                            <span className="badge badge-green">✓ Direct ATS ({job.ats || 'Official'})</span>
                          ) : (
                            <span className="badge badge-gray">{job.source}</span>
                          )}
                          {job.freshnessLabel && <span className="badge badge-gold">{job.freshnessLabel}</span>}
                        </div>
                        <h3 style={{ fontSize: '1.15rem', margin: 0 }}>
                          <button
                            type="button"
                            onClick={() => setJdModalJobId(job.id)}
                            style={{
                              background: 'none',
                              border: 'none',
                              padding: 0,
                              margin: 0,
                              font: 'inherit',
                              color: 'inherit',
                              textAlign: 'left',
                              cursor: 'pointer',
                              textDecoration: 'underline',
                              textDecorationColor: 'rgba(143, 61, 86, 0.35)',
                              textUnderlineOffset: '3px',
                            }}
                            title="Click to read the full job description"
                          >
                            {job.title}
                          </button>
                        </h3>
                        <div style={{ fontSize: '0.85rem', color: 'var(--ink-2)', marginTop: 3 }}>
                          <strong>{job.company}</strong> · {job.location} · {job.salary}
                        </div>
                        {job.description && (
                          <div style={{ marginTop: 6, maxWidth: 660 }}>
                            <p
                              style={{
                                margin: 0,
                                fontSize: '0.8rem',
                                color: 'var(--ink-2)',
                                lineHeight: 1.48,
                                display: '-webkit-box',
                                WebkitLineClamp: 2,
                                WebkitBoxOrient: 'vertical',
                                overflow: 'hidden',
                              }}
                            >
                              {job.description.replace(/\s+/g, ' ').trim()}
                            </p>
                            <button
                              type="button"
                              onClick={() => setJdModalJobId(job.id)}
                              style={{
                                background: 'none',
                                border: 'none',
                                padding: 0,
                                marginTop: 3,
                                fontSize: '0.78rem',
                                fontWeight: 700,
                                color: 'var(--accent)',
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 4,
                              }}
                            >
                              Read full job description →
                            </button>
                          </div>
                        )}
                      </div>
                      <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', alignItems: 'center' }}>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline"
                          onClick={() => setJdModalJobId(job.id)}
                          title="Read the complete job posting without leaving StrateGia"
                        >
                          <FileText size={12} /> Full Job Description
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-soft"
                          onClick={() => handleAskGiaAboutJob(job)}
                          title="Have Gia explain why you qualify and how to position transferable skills"
                        >
                          <Sparkles size={12} /> {coach?.data ? 'Hide Gia Coach' : 'Ask Gia: Why Am I Qualified?'}
                        </button>
                        {job.applyUrl && (
                          <a
                            href={sanitizeUrl(job.applyUrl)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-sm btn-outline"
                            style={{ textDecoration: 'none' }}
                          >
                            Apply Link <ExternalLink size={12} />
                          </a>
                        )}
                        <button
                          type="button"
                          className={`btn btn-sm ${inQueue ? 'btn-soft' : 'btn-outline'}`}
                          onClick={() =>
                            setState((prev) => {
                              if (prev.queuedJobIds.includes(job.id)) {
                                return { ...prev, queuedJobIds: prev.queuedJobIds.filter((x) => x !== job.id) };
                              }
                              return {
                                ...prev,
                                queuedJobIds: [...prev.queuedJobIds, job.id],
                                packets: { ...prev.packets, [job.id]: prev.packets[job.id] || buildTailoredPacket(job, prev.resume) },
                                tracker: upsertTrackerItem(prev, job),
                              };
                            })
                          }
                        >
                          {inQueue ? '✓ Queued' : '+ Queue'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-primary"
                          onClick={() => {
                            setState((prev) => ({
                              ...prev,
                              activeJobId: job.id,
                              queuedJobIds: prev.queuedJobIds.includes(job.id) ? prev.queuedJobIds : [...prev.queuedJobIds, job.id],
                              packets: { ...prev.packets, [job.id]: prev.packets[job.id] || buildTailoredPacket(job, prev.resume) },
                              tracker: upsertTrackerItem(prev, job),
                            }));
                            setStep(4);
                          }}
                        >
                          Tailor Resume →
                        </button>
                      </div>
                    </div>

                    {/* EMPLOYER BENCHMARK ESTIMATE SNAPSHOT */}
                    <div
                      style={{
                        marginTop: 12,
                        padding: '12px 14px',
                        borderRadius: 14,
                        background: 'var(--surface-tint)',
                        border: '1px solid var(--border)',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                          <Building2 size={14} style={{ color: 'var(--accent)' }} />
                          <strong style={{ fontSize: '0.82rem', color: 'var(--ink)' }}>
                            {intel.isUnrated ? 'Employer Snapshot · Unrated' : `Editorial Benchmark Estimate · ${intel.tierGrade}`}
                          </strong>
                          <span style={{ fontSize: '0.76rem', color: 'var(--ink-2)' }}>
                            ({intel.headcount} · {intel.stage})
                          </span>
                        </div>
                        <a
                          href={sanitizeUrl(intel.glassdoorUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ fontSize: '0.74rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 4 }}
                        >
                          Verify Live Reviews on Glassdoor <ExternalLink size={11} />
                        </a>
                      </div>
                      {intel.overall != null ? (
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
                          <span className="chip">Work-Life Balance: <strong>{intel.workLifeBalance.toFixed(1)}/5</strong></span>
                          <span className="chip">Culture &amp; Environment: <strong>{intel.culture.toFixed(1)}/5</strong></span>
                          <span className="chip">Comp &amp; Benefits: <strong>{intel.compBenefits.toFixed(1)}/5</strong></span>
                          <span className="chip">Career Growth: <strong>{intel.careerGrowth.toFixed(1)}/5</strong></span>
                        </div>
                      ) : (
                        <div style={{ marginTop: 6, fontSize: '0.76rem', color: 'var(--ink-2)' }}>
                          No numeric rating assigned — unindexed employers are shown neutrally with zero ranking penalty.
                        </div>
                      )}
                      <p style={{ fontSize: '0.78rem', color: 'var(--ink-2)', marginTop: 7, lineHeight: 1.48 }}>
                        {intel.summary}{' '}
                        {intel.overall != null && (
                          <span style={{ fontStyle: 'italic', color: 'var(--ink-3)' }}>
                            (Editorial benchmark estimate — not live Glassdoor data.)
                          </span>
                        )}
                      </p>
                    </div>

                    {/* INTERACTIVE 3D GIA POP-IN COACH ON THIS JOB CARD */}
                    {coach && (
                      <div
                        style={{
                          marginTop: 14,
                          padding: '14px 16px',
                          borderRadius: 14,
                          background: 'linear-gradient(135deg, #FAF6F2 0%, #FAF4E8 100%)',
                          border: '1.5px solid var(--gold-border)',
                          display: 'flex',
                          gap: 14,
                          alignItems: 'center',
                          flexWrap: 'wrap',
                        }}
                      >
                        <GiaCartoonAvatar
                          state={coach.loading ? 'thinking' : job.score >= 80 ? 'celebrating' : 'talking'}
                          isSpeaking={!coach.loading && job.score < 80}
                          framing="closeup"
                          size="md"
                          customAssets={customAvatarAssets}
                        />
                        <div style={{ flex: '1 1 280px', minWidth: 0, fontSize: '0.83rem', lineHeight: 1.52 }}>
                          {coach.loading ? (
                            <strong style={{ color: 'var(--accent)' }}>Gia is comparing your Master Profile against {job.company}'s requirements...</strong>
                          ) : (
                            <>
                              <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', marginBottom: 4 }}>
                                <span className="badge badge-gold">Gia's Qualification Verdict</span>
                                <span className="badge badge-gray">{coach.data.mode}</span>
                              </div>
                              <strong style={{ display: 'block', fontSize: '0.9rem', color: 'var(--ink)' }}>{coach.data.headline}</strong>
                              <p style={{ marginTop: 4, color: 'var(--ink-2)' }}>{coach.data.whyQualified}</p>
                              <p style={{ marginTop: 5, color: 'var(--ink)' }}>
                                <strong style={{ color: 'var(--accent)' }}>Positioning Move:</strong> {coach.data.positioningTip}
                              </p>
                              <p style={{ marginTop: 4, color: 'var(--ink-2)' }}>
                                <strong style={{ color: 'var(--amber-text)' }}>Honest Gap Note:</strong> {coach.data.honestGapNote}
                              </p>
                            </>
                          )}
                        </div>
                      </div>
                    )}

                    <div className="grid-2" style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid var(--border)' }}>
                      <div>
                        <div className="label">Hard Skills &amp; Tools Match</div>
                        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 5 }}>
                          {job.matchedSkills.map((s) => (
                            <span key={s} className="chip chip-match">
                              ✓ {s}
                            </span>
                          ))}
                          {job.missingSkills.map((s) => (
                            <span key={s} className="chip chip-miss">
                              Missing: {s}
                            </span>
                          ))}
                        </div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--ink-2)', marginTop: 8 }}>
                          <strong>Alignment:</strong> {job.experienceAlignment}
                        </div>
                      </div>
                      <div
                        style={{
                          padding: '12px 14px',
                          borderRadius: 10,
                          background: 'var(--surface-tint)',
                          border: '1px solid var(--border)',
                          fontSize: '0.83rem',
                          lineHeight: 1.5,
                        }}
                      >
                        <div>
                          <strong style={{ color: 'var(--green-text)' }}>Why you're a strong match:</strong> {job.whyStrong}
                        </div>
                        <div style={{ marginTop: 6 }}>
                          <strong style={{ color: 'var(--amber-text)' }}>Honest gaps:</strong> {job.honestGaps}
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 4: TRUTH-LOCKED RESUME TAILORING */}
        {step === 4 && activeJob && activePacket && (
          <div className="stack">
            <div className="explain-box">
              <div className="explain-kicker">Step 4 · Truth-Locked Tailoring &amp; Unified Gia Resume Score</div>
              <p className="explain-text">
                Review your single <strong>Gia Resume Score</strong>, switch between <strong>3 Executive Tailoring Modes</strong>, inspect your live <strong>ATS Keyword Gap Radar</strong>, and fine-tune bullets for <strong>{activeJob.title} at {activeJob.company}</strong>. Every line stays 100% locked to your verified Master Profile.
              </p>
            </div>

            {/* ONE UNIFIED GIA RESUME SCORE & SINGLE POLISH BUTTON */}
            <UnifiedGiaScoreCard
              critique={giaAutoCritique}
              packet={activePacket}
              variant="full"
              polishing={editorialBusy || aiBusy}
              onPolish={handleUnifiedGiaPolish}
              secondaryAction={{ label: 'Trim Pages in Step 5 →', onClick: () => setStep(5) }}
              customAvatarAssets={customAvatarAssets}
            />

            <section className="card stack">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12 }}>
                <div style={{ minWidth: 0, flex: '1 1 260px', width: '100%' }}>
                  <label className="label" htmlFor="step3-role-select">Select Role to Tailor</label>
                  <select
                    id="step3-role-select"
                    className="select"
                    value={activeJob.id}
                    onChange={(e) => setState((p) => ({ ...p, activeJobId: e.target.value }))}
                  >
                    {state.jobs.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.score}% — {j.company} · {j.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => setJdModalJobId(activeJob.id)}
                  >
                    <FileText size={13} /> View Full Job Description
                  </button>
                  <button type="button" className="btn btn-primary" onClick={() => setStep(5)}>
                    Next: Final Resumes &amp; Page Trimmer →
                  </button>
                </div>
              </div>

              {/* ADVANCED TAILORING STRATEGY MODES */}
              <div style={{ padding: '13px 15px', borderRadius: 14, background: 'var(--surface-tint)', border: '1px solid var(--border)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
                  <strong style={{ fontSize: '0.82rem', color: 'var(--ink)' }}>
                    Advanced Tailoring Strategy Mode
                  </strong>
                  <span className="badge badge-gold">Active: {TAILORING_MODES.find((m) => m.id === (activePacket.tailoringMode || 'balanced'))?.label}</span>
                </div>
                <div className="grid-3" style={{ gap: 8 }}>
                  {TAILORING_MODES.map((m) => {
                    const active = (activePacket.tailoringMode || 'balanced') === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          updatePacket(activeJob.id, (p) => applyTailoringModeToPacket(p, activeJob, state.resume, m.id));
                          notify(`Switched tailoring strategy to "${m.label}" — bullets re-prioritized & truth-checked.`);
                        }}
                        style={{
                          textAlign: 'left',
                          padding: '10px 12px',
                          borderRadius: 12,
                          border: `1.5px solid ${active ? 'var(--accent)' : 'var(--border)'}`,
                          background: active ? '#FFFFFF' : 'rgba(255,255,255,0.65)',
                        }}
                      >
                        <div style={{ fontWeight: 700, fontSize: '0.82rem', color: active ? 'var(--accent)' : 'var(--ink)' }}>{m.label}</div>
                        <div style={{ fontSize: '0.73rem', color: 'var(--ink-2)', marginTop: 2 }}>{m.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* LIVE ATS KEYWORD GAP RADAR */}
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', padding: '12px 14px', borderRadius: 12, background: '#FFFFFF', border: '1px solid var(--border)' }}>
                <div style={{ flex: '1 1 260px' }}>
                  <div className="label" style={{ marginBottom: 5 }}>✓ Matched Keywords ({(activeJob.matchedSkills || []).length})</div>
                  <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                    {(activeJob.matchedSkills || []).slice(0, 10).map((k) => (
                      <span key={k} className="chip chip-match">✓ {k}</span>
                    ))}
                  </div>
                </div>
                {(activeJob.missingSkills || []).length > 0 && (
                  <div style={{ flex: '1 1 240px' }}>
                    <div className="label" style={{ marginBottom: 5 }}>Honest Missing Keywords (Never Fabricated)</div>
                    <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                      {(activeJob.missingSkills || []).slice(0, 6).map((k) => (
                        <span key={k} className="chip chip-miss">{k}</span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="diff-row">
                <div className="diff-pane">
                  <div className="label">Original Summary</div>
                  <p style={{ fontSize: '0.83rem', color: 'var(--ink-2)', lineHeight: 1.5 }}>{state.resume.summary}</p>
                </div>
                <div className="diff-pane" style={{ borderColor: 'var(--border-strong)' }}>
                  <div className="label" style={{ color: 'var(--accent)' }}>
                    Tailored Summary (Editable)
                  </div>
                  <textarea
                    className="textarea"
                    rows={5}
                    value={activePacket.tailoredSummary}
                    onChange={(e) => updatePacket(activeJob.id, (p) => ({ ...p, tailoredSummary: e.target.value }))}
                  />
                </div>
              </div>
            </section>

            {/* COMMUNICATE RELEVANT EXPERIENCE FOR THIS ROLE (TRUTH-LOCKED WEAVER) */}
            <RelevantExperiencePanel
              resume={state.resume}
              activeJob={activeJob}
              activePacket={activePacket}
              onApplyRelevantExperience={handleApplyRelevantExperience}
              onRemoveRelevantExperience={handleRemoveRelevantExperience}
              apiKey={effectiveGeminiKey}
              model={geminiModel}
              uid={activeUser.uid}
              onCheckConsumeCredit={checkAndConsumeCredit}
              onTriggerQuotaModal={handleAiQuotaHit}
              notify={notify}
            />

            {aiBusy && (
              <div
                role="status"
                style={{
                  padding: '12px 16px',
                  borderRadius: 12,
                  background: 'var(--surface-tint)',
                  border: '1.5px solid var(--accent)',
                  color: 'var(--accent)',
                  fontSize: '0.86rem',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <Sparkles size={16} /> Gemini AI is tailoring and executive-editing your bullets for {activeJob.title}…
              </div>
            )}

            {activePacket.tailoredRoles.map((role, ri) => (
              <section key={role.roleId} className="card stack">
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                  <div>
                    <strong>{role.role}</strong> · <span style={{ color: 'var(--ink-2)' }}>{role.company} ({role.dates})</span>
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {activePacket.aiTailoredWith && (
                      <span className="badge badge-rose">
                        <Sparkles size={11} /> AI Tailored ({activePacket.aiTailoredWith})
                      </span>
                    )}
                    <span className={`badge ${isCurrentRole(role.dates, role.isCurrent) ? 'badge-green' : 'badge-gray'}`}>
                      {isCurrentRole(role.dates, role.isCurrent) ? 'Present Tense' : 'Past Tense'}
                    </span>
                    <span className="badge badge-gray">{role.bullets.length} Verified Bullets</span>
                  </div>
                </div>
                {role.bullets.map((b, bi) => {
                  const isUpgraded = String(b.tailored || '').trim() !== String(b.original || '').trim();
                  const scope = `s4-role-${ri}`;
                  const isDrop = bulletDrop?.scope === scope && bulletDrop?.idx === bi;
                  const reorderStep4Bullet = (fromIdx, toIdx) => {
                    if (fromIdx === toIdx) return;
                    updatePacket(activeJob.id, (p) => ({
                      ...p,
                      tailoredRoles: p.tailoredRoles.map((r, rIdx) =>
                        rIdx === ri ? { ...r, bullets: moveArrayItem(r.bullets, fromIdx, toIdx) } : r
                      ),
                    }));
                  };
                  return (
                  <div
                    key={b.factId}
                    className={`diff-row ${isDrop ? 'reorder-drop-target' : ''}`.trim()}
                    draggable
                    onDragStart={(e) => {
                      setBulletDrag({ scope, fromIdx: bi });
                      e.dataTransfer.effectAllowed = 'move';
                    }}
                    onDragOver={(e) => {
                      if (bulletDrag?.scope !== scope) return;
                      e.preventDefault();
                      setBulletDrop({ scope, idx: bi });
                    }}
                    onDrop={(e) => {
                      if (bulletDrag?.scope !== scope) return;
                      e.preventDefault();
                      reorderStep4Bullet(bulletDrag.fromIdx, bi);
                      setBulletDrag(null);
                      setBulletDrop(null);
                    }}
                    onDragEnd={() => {
                      setBulletDrag(null);
                      setBulletDrop(null);
                    }}
                  >
                    <div
                      className="diff-pane"
                      style={{
                        borderColor: !b.useTailored ? 'var(--green-text)' : 'var(--border)',
                        opacity: b.useTailored ? 0.94 : 1,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5, gap: 6, flexWrap: 'wrap' }}>
                        <div className="label" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                          <GripVertical size={13} style={{ color: 'var(--ink-muted)', cursor: 'grab' }} aria-hidden="true" />
                          <span>#{bi + 1} · {b.source === 'user_context' ? `Your Added Context (${b.factId})` : `Original Bullet (${b.factId})`}</span>
                        </div>
                        <div style={{ display: 'flex', gap: 5, alignItems: 'center', flexWrap: 'wrap' }}>
                          {!b.useTailored && <span className="badge badge-green">✓ Active in Resume</span>}
                          <span className="badge badge-gray" style={{ fontSize: '0.66rem' }}>
                            <Pencil size={10} /> Editable
                          </span>
                        </div>
                      </div>
                      <textarea
                        className="textarea"
                        rows={3}
                        aria-label={`Edit original bullet ${bi + 1} for ${role.company || `Role ${ri + 1}`}`}
                        value={b.original}
                        onDragStart={(e) => e.preventDefault()}
                        onChange={(e) => {
                          const v = e.target.value;
                          setState((prev) => {
                            const nextExperience = (prev.resume.experience || []).map((expRole) => {
                              const matchesRole = expRole.id === role.roleId || expRole.company === role.company;
                              if (!matchesRole) return expRole;
                              return {
                                ...expRole,
                                facts: (expRole.facts || []).map((f) => (f.id === b.factId ? { ...f, text: v } : f)),
                              };
                            });
                            const nextResume = { ...prev.resume, experience: nextExperience };
                            const nextPackets = { ...prev.packets };
                            const curPkt = nextPackets[activeJob.id];
                            if (curPkt) {
                              const updatedPkt = {
                                ...curPkt,
                                tailoredRoles: (curPkt.tailoredRoles || []).map((r, rIdx) =>
                                  rIdx === ri
                                    ? {
                                        ...r,
                                        bullets: r.bullets.map((x, bIdx) => (bIdx === bi ? { ...x, original: v } : x)),
                                      }
                                    : r
                                ),
                              };
                              nextPackets[activeJob.id] = recomputeAudit(updatedPkt, nextResume);
                            }
                            return { ...prev, resume: nextResume, packets: nextPackets };
                          });
                        }}
                      />
                    </div>
                    <div
                      className="diff-pane"
                      style={{ borderColor: b.useTailored ? 'var(--accent)' : 'var(--border)', opacity: b.useTailored ? 1 : 0.65 }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 5 }}>
                        <div className="label" style={{ margin: 0, color: 'var(--accent)' }}>
                          Tailored &amp; Edited Bullet
                        </div>
                        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                          {b.source === 'user_context' && (
                            <span className="badge badge-gold">★ Communicated Experience</span>
                          )}
                          {isUpgraded && (
                            <span className="badge badge-rose">
                              {activePacket.aiTailoredWith ? '✓ AI Upgraded' : '✓ Edited'}
                            </span>
                          )}
                          {b.useTailored ? (
                            <span className="badge badge-green">✓ Active in Resume</span>
                          ) : (
                            <span className="badge badge-gray">Reverted to Original</span>
                          )}
                        </div>
                      </div>
                      <textarea
                        className="textarea"
                        rows={3}
                        disabled={!b.useTailored}
                        aria-label={`Edit tailored bullet ${bi + 1} for ${role.company || `Role ${ri + 1}`}`}
                        value={b.tailored}
                        onDragStart={(e) => e.preventDefault()}
                        onChange={(e) => {
                          const v = e.target.value;
                          updatePacket(activeJob.id, (p) => ({
                            ...p,
                            tailoredRoles: p.tailoredRoles.map((r, rIdx) =>
                              rIdx === ri ? { ...r, bullets: r.bullets.map((x, bIdx) => (bIdx === bi ? { ...x, tailored: v } : x)) } : r
                            ),
                          }));
                        }}
                      />
                    </div>
                    <div className="diff-why">
                      <span>
                        <strong>Why adjusted:</strong> {b.reason}{' '}
                        {METRIC_REGEX.test(b.useTailored ? b.tailored : b.original) ? (
                          <span className="badge badge-green" style={{ marginLeft: 5, fontSize: '0.67rem' }}>✓ Quantified Impact</span>
                        ) : (
                          <span className="badge badge-amber" style={{ marginLeft: 5, fontSize: '0.67rem' }}>Tip: Add Scale / Number</span>
                        )}
                      </span>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          title="Move bullet up"
                          aria-label={`Move ${role.company} bullet ${bi + 1} up`}
                          disabled={bi === 0}
                          onClick={() => reorderStep4Bullet(bi, bi - 1)}
                        >
                          <ArrowUp size={12} /> Up
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          title="Move bullet down"
                          aria-label={`Move ${role.company} bullet ${bi + 1} down`}
                          disabled={bi === role.bullets.length - 1}
                          onClick={() => reorderStep4Bullet(bi, bi + 1)}
                        >
                          <ArrowDown size={12} /> Down
                        </button>
                        {b.useTailored && (
                          <button
                            type="button"
                            className="btn btn-soft btn-sm"
                            onClick={() => {
                              const curr = isCurrentRole(role.dates, role.isCurrent);
                              const tighter = tightenSingleBullet(b.tailored, role.dates, curr);
                              updatePacket(activeJob.id, (p) => ({
                                ...p,
                                tailoredRoles: p.tailoredRoles.map((r, rIdx) =>
                                  rIdx === ri ? { ...r, bullets: r.bullets.map((x, bIdx) => (bIdx === bi ? { ...x, tailored: tighter } : x)) } : r
                                ),
                              }));
                              notify('Tightened bullet cleanly while preserving every verified metric.');
                            }}
                          >
                            Tighten to 1 Line
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() =>
                            updatePacket(activeJob.id, (p) => ({
                              ...p,
                              tailoredRoles: p.tailoredRoles.map((r, rIdx) =>
                                rIdx === ri
                                  ? { ...r, bullets: r.bullets.map((x, bIdx) => (bIdx === bi ? { ...x, useTailored: !x.useTailored } : x)) }
                                  : r
                              ),
                            }))
                          }
                        >
                          {b.useTailored ? 'Revert to Original' : 'Use Tailored Version'}
                        </button>
                      </div>
                    </div>
                  </div>
                  );
                })}
              </section>
            ))}
          </div>
        )}

        {/* TAB 5: DEDICATED FINAL RESUMES STUDIO (40 ATS STYLES, LIVE TEXT EDITOR, UNIFIED GIA SCORE & LIVE PAGE TRIMMER) */}
        {step === 5 && activeJob && activePacket && (
          <div className="stack">
            <div className="explain-box">
              <div className="explain-kicker">Step 5 · Final Resumes, 40 Styles, Live Text Editor &amp; Page Trimmer</div>
              <p className="explain-text">
                Inspect your finished resume for <strong>{activeJob.title} at {activeJob.company}</strong>, click <strong>Edit Text Before PDF</strong> to directly edit any headline, summary, bullet, skill, or date right beside the live preview, switch across <strong>40 recruiter-approved ATS styles</strong>, and trim cleanly to <strong>1 or 2 pages</strong> (your Master Profile in Step 1 stays 100% untouched). Download crisp selectable <strong>PDF</strong> or editable <strong>Word (.docx)</strong> anytime.
              </p>
            </div>

            {/* ONE UNIFIED GIA RESUME SCORE & SINGLE POLISH BUTTON (Matches Step 4 Exactly) */}
            <UnifiedGiaScoreCard
              critique={giaAutoCritique}
              packet={activePacket}
              variant="compact"
              polishing={editorialBusy || aiBusy}
              onPolish={handleUnifiedGiaPolish}
              templateName={buildExportData(state.resume, activePacket).templateSpec.name}
              customAvatarAssets={customAvatarAssets}
            />

            <section className="card stack">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12 }}>
                <div style={{ minWidth: 0, flex: '1 1 260px' }}>
                  <label className="label" htmlFor="step5-role-select">Select Final Tailored Resume</label>
                  <select
                    id="step5-role-select"
                    className="select"
                    value={activeJob.id}
                    onChange={(e) => setState((p) => ({ ...p, activeJobId: e.target.value }))}
                  >
                    {state.jobs.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.score}% — {j.company} · {j.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  <button
                    type="button"
                    className={`btn btn-sm ${finalTextEditMode ? 'btn-primary' : 'btn-outline'}`}
                    onClick={() => {
                      const next = !finalTextEditMode;
                      setFinalTextEditMode(next);
                      if (next) {
                        setPaperEditMode(true);
                        notify('Live Text Editor opened — edit any section in the panel or click directly on the resume.');
                        requestAnimationFrame(() => {
                          setTimeout(() => {
                            step5WorkspaceRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                          }, 40);
                        });
                      }
                    }}
                  >
                    <Pencil size={13} /> {finalTextEditMode ? 'Done Editing Text' : 'Edit Text Before PDF'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => notify(`Downloaded ${exportResumePdf(state.resume, activePacket)}`)}
                  >
                    <Download size={13} /> Download PDF
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => notify(`Downloaded ${exportResumeDocx(state.resume, activePacket)}`)}
                  >
                    <FileText size={13} /> Word (.docx)
                  </button>
                  <button
                    type="button"
                    className="btn btn-soft btn-sm"
                    onClick={() => copyField(buildPlainAtsText(state.resume, activePacket), 'ATS Plain Text')}
                  >
                    <Copy size={13} /> Copy Plain Text
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => {
                      setState((prev) => ({
                        ...prev,
                        queuedJobIds: prev.queuedJobIds.includes(activeJob.id)
                          ? prev.queuedJobIds
                          : [activeJob.id, ...prev.queuedJobIds],
                        tracker: upsertTrackerItem(prev, activeJob),
                      }));
                      setStep(6);
                    }}
                  >
                    Next: Approval &amp; Apply →
                  </button>
                </div>
              </div>

              {/* OPT-IN LOCAL CLEARANCE TOGGLE FOR CLEARED ROLES ONLY (OFF BY DEFAULT FOR CIVILIAN ROLES) */}
              {(state.resume.localClearanceVault || []).length > 0 && (
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 10,
                    padding: '10px 14px',
                    borderRadius: 12,
                    background: 'var(--amber-bg)',
                    border: '1px solid var(--amber-border)',
                    fontSize: '0.8rem',
                  }}
                >
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontWeight: 600, color: 'var(--ink)' }}>
                    <input
                      type="checkbox"
                      checked={Boolean(activePacket.includeClearanceOnExport)}
                      onChange={(e) =>
                        updatePacket(activeJob.id, (p) => ({
                          ...p,
                          includeClearanceOnExport: e.target.checked,
                        }))
                      }
                    />
                    Include local clearance ({state.resume.localClearanceVault.join(', ')}) on THIS {activeJob.company} PDF/Word export (off by default for civilian roles)
                  </label>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setPrivacyModalOpen(true)}>
                    <ShieldCheck size={12} /> Manage in Privacy Shield
                  </button>
                </div>
              )}

              {/* 40 INDUSTRY-APPROVED ATS RESUME STYLES */}
              <Suspense fallback={<div className="card" style={{ padding: 14 }}>Loading 40 resume templates...</div>}>
                <TemplatePickerGallery
                  activeTemplateId={activePacket.template || 'executive'}
                  onSelectTemplate={(tplId) => {
                    updatePacket(activeJob.id, (p) => ({ ...p, template: tplId }));
                    const chosen = RESUME_LAYOUTS.find((l) => l.id === tplId);
                    notify(`Applied "${chosen?.name || tplId}" template — ready to export as PDF or Word (.docx).`);
                  }}
                />
              </Suspense>

              {/* SIDE-BY-SIDE: DIRECT CLICK-TO-EDIT FINAL RESUME PAPER + SIDEBAR EDITOR OR PAGE TRIMMER */}
              <div
                ref={step5WorkspaceRef}
                className={`final-resume-grid ${finalTextEditMode ? 'final-resume-grid-editing' : ''}`.trim()}
                style={{ scrollMarginTop: 84 }}
              >
                <div style={{ background: 'var(--bg-soft)', padding: 16, borderRadius: 16, overflowX: 'auto', border: '1px solid var(--border)' }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 8,
                      marginBottom: 12,
                      padding: '8px 12px',
                      borderRadius: 11,
                      background: '#FFFFFF',
                      border: `1px solid ${paperEditMode ? 'var(--accent)' : 'var(--border)'}`,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontSize: '0.76rem', color: 'var(--ink-2)' }}>
                      <span className={`badge ${paperEditMode ? 'badge-rose' : 'badge-gray'}`}>
                        {paperEditMode ? <Pencil size={11} /> : <Eye size={11} />}{' '}
                        {paperEditMode ? 'Live Editing: ON' : 'Clean Preview'}
                      </span>
                      <span>
                        {paperEditMode
                          ? 'Click any text on the resume to edit in real time, or drag / ↑↓ bullets to reorder. Exports stay 100% clean.'
                          : 'Viewing final export layout. Switch Live Editing back ON anytime to click and edit text.'}
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {preDirectEditPackets[activeJob.id] && (
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          style={{ padding: '4px 9px', fontSize: '0.74rem' }}
                          onClick={() => {
                            const snap = preDirectEditPackets[activeJob.id];
                            if (snap) {
                              updatePacket(activeJob.id, () => ({
                                ...snap,
                                textOverrides: { ...(snap.textOverrides || {}), _resetStamp: Date.now() },
                              }));
                              setPreDirectEditPackets((prev) => {
                                const copy = { ...prev };
                                delete copy[activeJob.id];
                                return copy;
                              });
                              notify('Reverted direct Step 5 text edits cleanly.');
                            }
                          }}
                        >
                          <RotateCcw size={12} /> Reset Edits
                        </button>
                      )}
                      <button
                        type="button"
                        className={`btn btn-sm ${finalTextEditMode ? 'btn-primary' : 'btn-outline'}`}
                        style={{ padding: '4px 10px', fontSize: '0.74rem' }}
                        onClick={() => setFinalTextEditMode((v) => !v)}
                      >
                        <Pencil size={12} /> {finalTextEditMode ? 'Close Text Panel' : 'Side Text Editor'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-soft btn-sm"
                        style={{ padding: '4px 10px', fontSize: '0.74rem' }}
                        onClick={() => setPaperEditMode((v) => !v)}
                      >
                        {paperEditMode ? <><Eye size={12} /> Clean Preview</> : <><Pencil size={12} /> Edit Directly on Resume</>}
                      </button>
                    </div>
                  </div>
                  <AtsResumePreview
                    resume={state.resume}
                    packet={activePacket}
                    editable={paperEditMode}
                    onUpdatePacket={(updater) => {
                      setPreDirectEditPackets((prev) =>
                        prev[activeJob.id] ? prev : { ...prev, [activeJob.id]: activePacket }
                      );
                      updatePacket(activeJob.id, updater);
                    }}
                  />
                </div>

                <Suspense fallback={<div className="card" style={{ padding: 16 }}>Loading editor tools...</div>}>
                  {finalTextEditMode ? (
                    <FinalResumeTextEditor
                      resume={state.resume}
                      packet={activePacket}
                      job={activeJob}
                      canReset={Boolean(preDirectEditPackets[activeJob.id])}
                      onUpdatePacket={(updater) => {
                        setPreDirectEditPackets((prev) =>
                          prev[activeJob.id] ? prev : { ...prev, [activeJob.id]: activePacket }
                        );
                        updatePacket(activeJob.id, updater);
                      }}
                      onResetDirectEdits={() => {
                        const snap = preDirectEditPackets[activeJob.id];
                        if (snap) {
                          updatePacket(activeJob.id, () => ({
                            ...snap,
                            textOverrides: { ...(snap.textOverrides || {}), _resetStamp: Date.now() },
                          }));
                          setPreDirectEditPackets((prev) => {
                            const copy = { ...prev };
                            delete copy[activeJob.id];
                            return copy;
                          });
                          notify('Reverted direct Step 5 text edits cleanly.');
                        }
                      }}
                      onExportPdf={() => notify(`Downloaded ${exportResumePdf(state.resume, activePacket)}`)}
                      onExportDocx={() => notify(`Downloaded ${exportResumeDocx(state.resume, activePacket)}`)}
                      onClose={() => setFinalTextEditMode(false)}
                    />
                  ) : (
                    <FinalResumeTrimmer
                      resume={state.resume}
                      packet={activePacket}
                      job={activeJob}
                      canRestore={Boolean(preTrimPackets[activeJob.id])}
                      onApplyPacketChange={(nextPacket) => {
                        setPreTrimPackets((prev) =>
                          prev[activeJob.id] ? prev : { ...prev, [activeJob.id]: activePacket }
                        );
                        updatePacket(activeJob.id, () => nextPacket);
                      }}
                      onRestorePacket={() => {
                        const snap = preTrimPackets[activeJob.id];
                        if (snap) {
                          updatePacket(activeJob.id, () => snap);
                          setPreTrimPackets((prev) => {
                            const copy = { ...prev };
                            delete copy[activeJob.id];
                            return copy;
                          });
                        } else {
                          updatePacket(activeJob.id, () => buildTailoredPacket(activeJob, state.resume));
                        }
                      }}
                      customAvatarAssets={customAvatarAssets}
                      notify={notify}
                    />
                  )}
                </Suspense>
              </div>
            </section>
          </div>
        )}

        {/* TAB 6: APPROVAL GATE & FAST-FILL ASSISTED APPLY ENGINE */}
        {step === 6 && activeJob && activePacket && (
          <div className="stack">
            <div className="explain-box">
              <div className="explain-kicker">Step 6 · Approval Gate &amp; Fast-Fill Assisted Apply</div>
              <p className="explain-text">
                <strong>Nothing is ever submitted blindly.</strong> Your final graded resume (<code>{buildExportData(state.resume, activePacket).pdfFileName}</code>) is ready from Step 5. Review your pre-answered screening questions and Warm Door note, check <strong>Approve Application</strong>, and launch the <strong>Fast-Fill Apply Drawer</strong> to apply in seconds.
              </p>
            </div>

            <div className="step4-layout">
              <aside className="card stack" style={{ padding: 16 }}>
                <h2 style={{ fontSize: '1.04rem' }}>Application Queue ({state.queuedJobIds.length})</h2>
                {state.queuedJobIds.map((id) => {
                  const j = state.jobs.find((x) => x.id === id);
                  if (!j) return null;
                  const p = getOrBuildPacket(id);
                  const trRow = state.tracker.find((t) => t.jobId === id);
                  const active = j.id === activeJob.id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setState((prev) => ({ ...prev, activeJobId: id }))}
                      style={{
                        textAlign: 'left',
                        width: '100%',
                        padding: '11px 12px',
                        borderRadius: 12,
                        border: `1.5px solid ${active ? 'var(--accent)' : 'var(--border)'}`,
                        background: active ? 'var(--surface-tint)' : '#fff',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <strong style={{ fontSize: '0.86rem' }}>{j.company}</strong>
                        <span className={`badge ${j.score >= 80 ? 'badge-green' : 'badge-amber'}`}>{j.score}%</span>
                      </div>
                      <div style={{ fontSize: '0.77rem', color: 'var(--ink-2)', marginTop: 2 }}>{j.title}</div>
                      <div style={{ marginTop: 6 }}>
                        {trRow && ['Applied', 'Interviewing', 'Offer'].includes(trRow.status) ? (
                          <span className="badge badge-green">✓ {trRow.status}</span>
                        ) : p?.approved ? (
                          <span className="badge badge-rose">Approved</span>
                        ) : (
                          <span className="badge badge-gray">Needs Approval</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </aside>

              <div className="stack">
                <section
                  className="card stack"
                  style={{
                    borderColor: activePacket.approved ? 'var(--green-border)' : 'var(--border-strong)',
                    background: activePacket.approved ? 'var(--green-bg)' : '#fff',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                    <div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                        <span className={`badge ${activePacket.approved ? 'badge-green' : 'badge-amber'}`}>
                          {activePacket.approved ? `✓ Approved by ${meta.firstName}` : 'Approval Required'}
                        </span>
                        {giaAutoCritique && (
                          <button
                            type="button"
                            className={`badge ${giaAutoCritique.score >= 90 ? 'badge-green' : 'badge-gold'}`}
                            style={{ cursor: 'pointer' }}
                            title="Inspect or change templates in Step 5 Final Resumes"
                            onClick={() => setStep(5)}
                          >
                            Gia Final Grade: {giaAutoCritique.grade} ({giaAutoCritique.score}/100) · {buildExportData(state.resume, activePacket).templateSpec.name}
                          </button>
                        )}
                      </div>
                      <h2 style={{ fontSize: '1.28rem', marginTop: 6 }}>
                        {activePacket.title} — {activePacket.company}
                      </h2>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                        <label
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 7,
                            fontSize: '0.86rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                            padding: '8px 14px',
                            borderRadius: 999,
                            background: '#fff',
                            border: '1px solid var(--border-strong)',
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={Boolean(activePacket.approved)}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              updatePacket(activeJob.id, (p) => ({ ...p, approved: checked }));
                              setState((prev) => ({
                                ...prev,
                                tracker: upsertTrackerItem(prev, activeJob, checked ? 'Approved' : 'Queued'),
                              }));
                            }}
                          />
                          Approve Application
                        </label>
                        <button
                          type="button"
                          className="btn btn-primary"
                          disabled={!activePacket.approved}
                          onClick={() => setApplyDrawerJobId(activeJob.id)}
                        >
                          Launch &amp; Fast-Fill Apply Drawer →
                        </button>
                      </div>
                      {!activePacket.approved && (
                        <span style={{ fontSize: '0.73rem', color: 'var(--ink-muted)' }}>
                          Check "Approve Application" first to unlock the Fast-Fill Drawer.
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Attached Final Resume Summary Bar (Links cleanly back to Step 5 Final Resumes) */}
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 10,
                      padding: '11px 14px',
                      borderRadius: 12,
                      background: '#FFFFFF',
                      border: '1px solid var(--border)',
                    }}
                  >
                    <div style={{ fontSize: '0.82rem', color: 'var(--ink-2)' }}>
                      <strong style={{ color: 'var(--ink)' }}>Attached Final Resume:</strong>{' '}
                      <code>{buildExportData(state.resume, activePacket).pdfFileName}</code>{' '}
                      ({buildExportData(state.resume, activePacket).templateSpec.name})
                    </div>
                    <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
                      <button type="button" className="btn btn-soft btn-sm" onClick={() => setStep(5)}>
                        Preview / Change Template (Step 5)
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => notify(`Downloaded ${exportResumePdf(state.resume, activePacket)}`)}
                      >
                        <Download size={12} /> PDF
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => notify(`Downloaded ${exportResumeDocx(state.resume, activePacket)}`)}
                      >
                        <FileText size={12} /> .docx
                      </button>
                    </div>
                  </div>
                </section>

                <div className="grid-2">
                  <section className="card stack">
                    <h3 style={{ fontSize: '1.05rem' }}>1. Pre-Answered Screening Questions</h3>
                    {activePacket.screeningAnswers.map((q, qi) => (
                      <div key={q.id}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                          <label className="label" style={{ margin: 0 }}>
                            {q.question}
                          </label>
                          <button type="button" className="btn btn-soft btn-sm" onClick={() => copyField(q.answer, 'Screening Answer')}>
                            Copy
                          </button>
                        </div>
                        <textarea
                          className="textarea"
                          rows={4}
                          value={q.answer}
                          onChange={(e) => {
                            const v = e.target.value;
                            updatePacket(activeJob.id, (p) => ({
                              ...p,
                              screeningAnswers: p.screeningAnswers.map((x, idx) => (idx === qi ? { ...x, answer: v } : x)),
                            }));
                          }}
                        />
                      </div>
                    ))}
                  </section>

                  <section className="card stack">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <h3 style={{ fontSize: '1.05rem' }}>2. "Warm Door" Hiring Manager Note</h3>
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => copyField(activePacket.warmDoorNote, 'Warm Door Note')}>
                        Copy Note
                      </button>
                    </div>
                    <textarea
                      className="textarea"
                      rows={11}
                      value={activePacket.warmDoorNote}
                      onChange={(e) => updatePacket(activeJob.id, (p) => ({ ...p, warmDoorNote: e.target.value }))}
                    />
                  </section>
                </div>

                <Suspense fallback={<div className="card">Loading Response Coach...</div>}>
                  <ResponseCoachStudio
                    resume={state.resume}
                    activeJob={activeJob}
                    activePacket={activePacket}
                    onUpdatePacketResponse={handleUpdatePacketResponse}
                    onAddCustomQuestion={handleAddCustomScreeningQuestion}
                    apiKey={effectiveGeminiKey}
                    model={geminiModel}
                    uid={activeUser.uid}
                    customAvatarAssets={customAvatarAssets}
                    onCheckConsumeCredit={checkAndConsumeCredit}
                    onTriggerQuotaModal={handleAiQuotaHit}
                    onCopy={copyField}
                    notify={notify}
                    compact
                  />
                </Suspense>
              </div>
            </div>
          </div>
        )}

        {/* TAB 7: APPLICATION TRACKER, STAR CHEAT SHEET & MOCK NEGOTIATION */}
        {step === 7 && (
          <div className="stack">
            <div className="explain-box">
              <div className="explain-kicker">Step 7 · Application Tracker, STAR Cheat Sheets &amp; Mock Interview Prep</div>
              <p className="explain-text">
                Keep every application organized in one calm dashboard, generate a <strong>1-Page Printable STAR Interview Cheat Sheet</strong> anchored in your verified experience, and rehearse interviews &amp; salary negotiation with Gia below. (Need to tweak a hiring-manager note or screening answer? Jump back to Step 6 anytime.)
              </p>
            </div>

            <div className="grid-4">
              {[
                ['Queued / Approved', state.tracker.filter((t) => t.status === 'Queued' || t.status === 'Approved').length, 'var(--accent)'],
                ['Applied', state.tracker.filter((t) => t.status === 'Applied').length, 'var(--green-text)'],
                ['Interviewing', state.tracker.filter((t) => t.status === 'Interviewing').length, 'var(--amber-text)'],
                ['Offers', state.tracker.filter((t) => t.status === 'Offer').length, 'var(--green-text)'],
              ].map(([lbl, num, col]) => (
                <div key={lbl} className="card" style={{ padding: 16 }}>
                  <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', fontWeight: 700, textTransform: 'uppercase' }}>{lbl}</div>
                  <div style={{ fontSize: '1.7rem', fontWeight: 800, color: col, marginTop: 4 }}>{num}</div>
                </div>
              ))}
            </div>

            <section className="card stack">
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                <h2 style={{ fontSize: '1.2rem' }}>Application Tracker</h2>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {['All', ...TRACKER_STATUSES].map((st) => (
                    <button
                      key={st}
                      type="button"
                      className={`btn btn-sm ${trackerFilter === st ? 'btn-primary' : 'btn-outline'}`}
                      onClick={() => setTrackerFilter(st)}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              <div className="table-wrap">
                <table className="responsive-table">
                  <thead>
                    <tr>
                      <th>Company &amp; Role</th>
                      <th>Score</th>
                      <th>Date Applied</th>
                      <th>Status</th>
                      <th>Follow-Up Reminder</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(trackerFilter === 'All' ? state.tracker : state.tracker.filter((t) => t.status === trackerFilter)).map((tr) => (
                      <tr key={tr.id}>
                        <td data-label="Company & Role">
                          <strong>{tr.company}</strong>
                          <div style={{ fontSize: '0.8rem', color: 'var(--ink-2)' }}>{tr.title}</div>
                        </td>
                        <td data-label="Score">
                          <span className={`badge ${tr.score >= 80 ? 'badge-green' : 'badge-amber'}`}>{tr.score}%</span>
                        </td>
                        <td data-label="Date Applied">
                          <input
                            type="date"
                            aria-label={`Date applied for ${tr.company}`}
                            className="input"
                            style={{ padding: '6px 8px', width: 140, fontSize: '0.82rem' }}
                            value={tr.dateApplied || ''}
                            onChange={(e) =>
                              setState((p) => ({
                                ...p,
                                tracker: p.tracker.map((x) => (x.id === tr.id ? { ...x, dateApplied: e.target.value } : x)),
                              }))
                            }
                          />
                        </td>
                        <td data-label="Status">
                          <select
                            aria-label={`Status for ${tr.company}`}
                            className="select"
                            style={{ padding: '6px 28px 6px 8px', width: 136, fontSize: '0.82rem' }}
                            value={tr.status}
                            onChange={(e) =>
                              setState((p) => ({
                                ...p,
                                tracker: p.tracker.map((x) => (x.id === tr.id ? { ...x, status: e.target.value } : x)),
                              }))
                            }
                          >
                            {TRACKER_STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td data-label="Follow-Up Reminder">
                          <input
                            aria-label={`Follow-up reminder for ${tr.company}`}
                            className="input"
                            style={{ padding: '6px 8px', fontSize: '0.82rem' }}
                            value={tr.followUp || ''}
                            onChange={(e) =>
                              setState((p) => ({
                                ...p,
                                tracker: p.tracker.map((x) => (x.id === tr.id ? { ...x, followUp: e.target.value } : x)),
                              }))
                            }
                          />
                        </td>
                        <td data-label="Actions">
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            <button type="button" className="btn btn-outline btn-sm" onClick={() => setResumeModalJobId(tr.jobId)}>
                              Resume
                            </button>
                            <button type="button" className="btn btn-primary btn-sm" onClick={() => setCheatSheetJobId(tr.jobId)}>
                              1-Page Cheat Sheet
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <Suspense fallback={<div className="card">Loading Interview &amp; Negotiation Studio...</div>}>
              <MockNegotiationStudio
                resume={state.resume}
                activeJob={activeJob}
                jobs={state.jobs}
                onSelectJob={(id) => setState((prev) => ({ ...prev, activeJobId: id }))}
                apiKey={effectiveGeminiKey}
                model={geminiModel}
                uid={activeUser.uid}
                customAvatarAssets={customAvatarAssets}
                onCheckConsumeCredit={checkAndConsumeCredit}
                onTriggerQuotaModal={handleAiQuotaHit}
                onCopy={copyField}
              />
            </Suspense>
          </div>
        )}
      </main>

      {/* PUBLIC PRIVACY, COMPLIANCE & AI TRANSPARENCY FOOTER */}
      <footer
        className="no-print"
        aria-label="Privacy, Compliance & Legal Disclosures"
        style={{
          marginTop: 28,
          borderTop: '1px solid var(--border)',
          background: 'rgba(255,255,255,0.65)',
          padding: '18px 20px 28px',
        }}
      >
        <div
          className="container"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
            fontSize: '0.76rem',
            color: 'var(--ink-2)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <strong style={{ color: 'var(--ink)' }}>StrateGia</strong>
            <span className="footer-sep" aria-hidden="true">·</span>
            <span>Local-First Privacy Architecture · Zero Central PII Database · Self-Hosted Fonts · AI-Assisted &amp; Truth-Locked</span>
          </div>
          <nav aria-label="Legal and privacy links" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <button type="button" className="btn btn-outline btn-sm" style={{ padding: '4px 10px', fontSize: '0.74rem' }} onClick={() => setLegalModalTab('privacy')}>
              Privacy Policy &amp; Notice
            </button>
            <button type="button" className="btn btn-outline btn-sm" style={{ padding: '4px 10px', fontSize: '0.74rem' }} onClick={() => setLegalModalTab('subprocessors')}>
              Subprocessors
            </button>
            <button type="button" className="btn btn-outline btn-sm" style={{ padding: '4px 10px', fontSize: '0.74rem' }} onClick={() => setLegalModalTab('ai')}>
              AI Transparency
            </button>
            <button type="button" className="btn btn-outline btn-sm" style={{ padding: '4px 10px', fontSize: '0.74rem' }} onClick={() => setLegalModalTab('terms')}>
              Terms &amp; Benchmarks
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              style={{ padding: '4px 10px', fontSize: '0.74rem' }}
              onClick={() => {
                const shareUrl = typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';
                copyField(
                  `If job searching has you mentally drained, try StrateGia — upload your resume once and it finds 80%+ matches, tailors truthful human bullets, and lets you ask Gia career questions: ${shareUrl}`,
                  'StrateGia Invite Link'
                );
              }}
            >
              <Share2 size={12} /> Share StrateGia
            </button>
            <button type="button" className="btn btn-soft btn-sm" style={{ padding: '4px 10px', fontSize: '0.74rem' }} onClick={() => setPrivacyModalOpen(true)}>
              <ShieldCheck size={12} /> Privacy Shield / Wipe Data
            </button>
          </nav>
        </div>
      </footer>

      {/* UPLOAD / PASTE RESUME MODAL */}
      {uploadModalOpen && (
        <div className="modal-backdrop" onClick={() => setUploadModalOpen(false)}>
          <div
            className="modal-box stack"
            role="dialog"
            aria-modal="true"
            aria-label="Upload or Paste Your Resume"
            style={{ maxWidth: 620 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <div>
                <span className="badge badge-rose">StrateGia · Resume Import</span>
                <h2 style={{ fontSize: '1.28rem', marginTop: 4 }}>Add Your Resume</h2>
              </div>
              <button type="button" className="btn btn-outline btn-sm" aria-label="Close upload modal" onClick={() => setUploadModalOpen(false)}>
                <X size={15} />
              </button>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`btn btn-sm ${uploadMode === 'file' ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => {
                  setUploadMode('file');
                  setUploadError('');
                }}
              >
                <FileUp size={14} /> Upload File (PDF / .docx / .txt)
              </button>
              <button
                type="button"
                className={`btn btn-sm ${uploadMode === 'paste' ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => {
                  setUploadMode('paste');
                  setUploadError('');
                }}
              >
                <ClipboardPaste size={14} /> Paste Resume Text
              </button>
            </div>

            {uploadMode === 'file' ? (
              <div
                className={`upload-hero ${dragOver ? 'drag-over' : ''}`}
                style={{ textAlign: 'center', padding: '30px 20px' }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  const f = e.dataTransfer?.files?.[0];
                  if (f) handleResumeFileUpload(f);
                }}
              >
                <Upload size={28} style={{ color: 'var(--accent)', marginBottom: 10 }} />
                <div style={{ fontWeight: 700, fontSize: '1rem' }}>Drop your resume file here</div>
                <p style={{ fontSize: '0.84rem', color: 'var(--ink-2)', margin: '6px 0 16px' }}>
                  Supports <strong>PDF</strong>, <strong>Word (.docx)</strong>, and <strong>TXT</strong>. Parsed 100% locally in your browser.
                </p>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={uploadBusy}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {uploadBusy ? 'Extracting Resume...' : 'Choose Resume File'}
                </button>
              </div>
            ) : (
              <div className="stack" style={{ gap: 10 }}>
                <label className="label" htmlFor="paste-resume-textarea">
                  Paste your full resume text (contact info, summary, experience, skills, education)
                </label>
                <textarea
                  id="paste-resume-textarea"
                  className="textarea"
                  rows={10}
                  value={pastedResumeText}
                  onChange={(e) => setPastedResumeText(e.target.value)}
                  placeholder={'Alex Rivera\nalex@example.com | 555-123-4567 | Austin, TX\n\nEXPERIENCE\nSenior Operations Manager | Acme Co | 2021 - 2025\n- Led quarterly planning across 4 teams...\n- Built SQL and Tableau dashboards...'}
                />
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <button type="button" className="btn btn-soft btn-sm" onClick={handleLoadSampleProfile}>
                    Load Sample Profile Instead
                  </button>
                  <button type="button" className="btn btn-primary" onClick={handleResumePasteImport}>
                    Extract My Master Profile →
                  </button>
                </div>
              </div>
            )}

            {uploadError && (
              <div
                role="alert"
                style={{
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: 'var(--red-bg)',
                  border: '1px solid var(--red-border)',
                  color: 'var(--red-text)',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                }}
              >
                {uploadError}
              </div>
            )}
          </div>
        </div>
      )}

      {/* FAST-FILL APPLY DRAWER */}
      {drawerJob && drawerPacket && (
        <div className="drawer-backdrop" onClick={() => setApplyDrawerJobId(null)}>
          <div
            className="drawer-panel stack"
            role="dialog"
            aria-modal="true"
            aria-label="Launch and Fast-Fill Apply Drawer"
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
              <div>
                <span className="badge badge-green">Ready to Apply</span>
                <h2 style={{ fontSize: '1.22rem', marginTop: 6 }}>Launch &amp; Fast-Fill Apply Drawer</h2>
                <p style={{ fontSize: '0.83rem', color: 'var(--ink-2)' }}>
                  {drawerJob.title} at <strong>{drawerJob.company}</strong>
                </p>
              </div>
              <button type="button" className="btn btn-outline btn-sm" aria-label="Close apply drawer" onClick={() => setApplyDrawerJobId(null)}>
                <X size={15} />
              </button>
            </div>
            <div
              style={{
                padding: 14,
                borderRadius: 12,
                background: 'var(--surface-tint)',
                border: '1px solid var(--border-strong)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 10,
              }}
            >
              <span style={{ fontSize: '0.82rem', color: 'var(--ink-2)' }}>
                Upload <strong>{buildExportData(state.resume, drawerPacket).pdfFileName}</strong> on the portal, then copy any field below:
              </span>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => notify(`Downloaded ${exportResumePdf(state.resume, drawerPacket)}`)}
                >
                  <Download size={12} /> Download PDF
                </button>
                <a href={sanitizeUrl(drawerJob.applyUrl)} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm">
                  Open Portal ↗
                </a>
              </div>
            </div>
            {[
              ['Full Name', state.resume.contact.fullName],
              ['Email', state.resume.contact.email],
              ['Phone', state.resume.contact.phone],
              ['Location', state.resume.contact.location],
              ['LinkedIn', state.resume.contact.linkedinUrl || state.resume.contact.linkedin],
              ['Tailored Summary', drawerPacket.tailoredSummary],
              ['Warm Door Note', drawerPacket.warmDoorNote],
            ].map(([lbl, val]) => {
              const strVal = String(val || '').trim();
              return (
                <div key={lbl} className="copy-row">
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--ink-muted)' }}>{lbl}</div>
                    <div style={{ fontSize: '0.82rem', color: strVal ? 'var(--ink)' : 'var(--ink-muted)', fontStyle: strVal ? 'normal' : 'italic' }}>
                      {strVal ? `${strVal.slice(0, 110)}${strVal.length > 110 ? '...' : ''}` : 'Not provided on resume'}
                    </div>
                  </div>
                  {strVal && (
                    <button type="button" className="btn btn-soft btn-sm" onClick={() => copyField(strVal, lbl)}>
                      Copy
                    </button>
                  )}
                </div>
              );
            })}
            <button
              type="button"
              className="btn btn-green"
              onClick={() => {
                setState((prev) => ({ ...prev, tracker: upsertTrackerItem(prev, drawerJob, 'Applied') }));
                setApplyDrawerJobId(null);
                notify(`Marked ${drawerJob.company} as Applied!`);
                setStep(7);
              }}
            >
              <Check size={15} /> Mark as Applied &amp; Open Tracker
            </button>
          </div>
        </div>
      )}

      {/* 1-PAGE INTERVIEW CHEAT SHEET MODAL */}
      {csData && (
        <div className="modal-backdrop" onClick={() => setCheatSheetJobId(null)}>
          <div
            className="modal-box stack"
            role="dialog"
            aria-modal="true"
            aria-label={`Interview Cheat Sheet for ${csData.company}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <h2 style={{ fontSize: '1.25rem' }}>1-Page Interview Cheat Sheet · {csData.company}</h2>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => window.print()}>
                  <Printer size={13} /> Print / Save PDF
                </button>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setCheatSheetJobId(null)}>
                  Close
                </button>
              </div>
            </div>
            <div id="print-sheet-area" className="stack">
              <div>
                <div className="label" style={{ color: 'var(--accent)' }}>
                  30-Second Pitch
                </div>
                <p style={{ fontSize: '0.86rem', lineHeight: 1.55 }}>{csData.elevatorPitch}</p>
              </div>
              {csData.starStories.map((st, i) => (
                <div
                  key={i}
                  style={{
                    padding: 12,
                    borderRadius: 10,
                    border: '1px solid var(--border)',
                    background: 'var(--surface-tint)',
                    fontSize: '0.82rem',
                    lineHeight: 1.48,
                  }}
                >
                  <strong>
                    Q{i + 1}: {st.question}
                  </strong>
                  <div>
                    <strong>S:</strong> {st.situation}
                  </div>
                  <div>
                    <strong>T:</strong> {st.task}
                  </div>
                  <div>
                    <strong>A:</strong> {st.action}
                  </div>
                  <div>
                    <strong>R:</strong> {st.result}
                  </div>
                </div>
              ))}
              <div>
                <div className="label" style={{ color: 'var(--accent)' }}>
                  3 Smart Questions to Ask
                </div>
                <ol style={{ margin: '4px 0 0', paddingLeft: 20, fontSize: '0.84rem' }}>
                  {csData.smartQuestionsToAsk.map((q, i) => (
                    <li key={i}>{q}</li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SAVED RESUME VERSION MODAL */}
      {modalPacket && (
        <div className="modal-backdrop" onClick={() => setResumeModalJobId(null)}>
          <div
            className="modal-box stack"
            role="dialog"
            aria-modal="true"
            aria-label={`Saved Resume for ${modalPacket.company}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <h2 style={{ fontSize: '1.2rem' }}>
                {modalPacket.company} — {modalPacket.title}
              </h2>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => exportResumePdf(state.resume, modalPacket)}>
                  PDF
                </button>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => exportResumeDocx(state.resume, modalPacket)}>
                  Word (.docx)
                </button>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setResumeModalJobId(null)}>
                  Close
                </button>
              </div>
            </div>
            <div style={{ background: '#f5f0f3', padding: 14, borderRadius: 12, overflowX: 'auto' }}>
              <AtsResumePreview resume={state.resume} packet={modalPacket} />
            </div>
          </div>
        </div>
      )}

      {/* SETTINGS, ISOLATED WORKSPACES & $0 BYOK AI MODAL */}
      {settingsOpen && (
        <div className="modal-backdrop" onClick={() => setSettingsOpen(false)}>
          <div
            className="modal-box stack"
            role="dialog"
            aria-modal="true"
            aria-label="Settings, Isolated Workspaces and Free AI"
            style={{ maxWidth: 600 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <h2 style={{ fontSize: '1.25rem' }}>Settings &amp; Workspaces</h2>
              <button type="button" className="btn btn-outline btn-sm" aria-label="Close settings" onClick={() => setSettingsOpen(false)}>
                <X size={15} />
              </button>
            </div>

            {/* LOCAL BROWSER ISOLATED WORKSPACE SWITCHER */}
            <div style={{ padding: 14, borderRadius: 12, background: 'var(--green-bg)', border: '1px solid var(--green-border)' }}>
              <strong style={{ color: 'var(--green-text)', display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.86rem' }}>
                <Users size={15} /> Isolated Local Browser Storage ({activeUser.label})
              </strong>
              <p style={{ fontSize: '0.78rem', color: 'var(--ink-2)', marginTop: 4, lineHeight: 1.45 }}>
                Session UID: <code>{activeUser.uid}</code>. Each profile is partitioned locally on this browser so users stay separated on shared devices. Use <strong>Export Backup (.json)</strong> below to move to another device.
              </p>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                {localUsers.map((u) => (
                  <button
                    key={u.uid}
                    type="button"
                    className={`btn btn-sm ${u.uid === activeUser.uid ? 'btn-green' : 'btn-outline'}`}
                    onClick={() => handleSwitchIsolatedUser(u.email || u.label)}
                  >
                    {u.uid === activeUser.uid ? '✓ ' : ''}{u.label}
                  </button>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newUserInput.trim()) return;
                  handleSwitchIsolatedUser(newUserInput.trim());
                  setNewUserInput('');
                }}
                style={{ display: 'flex', gap: 6, marginTop: 8 }}
              >
                <input
                  className="input"
                  style={{ padding: '6px 10px', fontSize: '0.8rem' }}
                  placeholder="Start or switch isolated workspace (name or email)..."
                  value={newUserInput}
                  onChange={(e) => setNewUserInput(e.target.value)}
                />
                <button type="submit" className="btn btn-outline btn-sm">
                  Switch / New
                </button>
              </form>
            </div>

            {/* AI SESSION COOLDOWN STATUS */}
            <div style={{ padding: 14, borderRadius: 12, background: quotaState.exhausted ? 'var(--amber-bg)' : 'var(--gold-soft)', border: `1px solid ${quotaState.exhausted ? 'var(--amber-border)' : 'var(--gold-border)'}` }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <strong style={{ fontSize: '0.88rem', color: quotaState.exhausted ? 'var(--amber-text)' : '#8A5D1B', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Sparkles size={15} />{' '}
                  {quotaState.exhausted
                    ? `AI Paused · Next Session in ${quotaState.resetInLabel || 'soon'}`
                    : `AI Session: ${quotaState.remaining} / ${quotaState.limit} Actions Left`}
                </strong>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => {
                    setSettingsOpen(false);
                    setQuotaModalOpen(true);
                  }}
                >
                  Session Details
                </button>
              </div>
              <p style={{ fontSize: '0.78rem', color: 'var(--ink-2)', marginTop: 5, lineHeight: 1.48 }}>
                {quotaState.exhausted
                  ? `Live AI automatically paused to stay safely within free capacity and will reopen around ${quotaState.resetClockLabel || 'the next window'}. All resume editing, templates, trimming, and exports still work.`
                  : 'Includes 8 live AI actions per 4-hour session. If capacity is reached, live AI pauses automatically until the next session window.'}
              </p>
            </div>

            {/* OPTIONAL PERSONAL GEMINI KEY (STRICTLY SCOPED TO ACTIVE UID, ZERO CLIENT-BUNDLED FOUNDER KEYS) */}
            {!serverProxyActive && (
              <form
                onSubmit={handleSavePersonalGeminiKey}
                className="stack"
                style={{ gap: 8, padding: 14, borderRadius: 12, background: 'var(--surface-tint)', border: '1px solid var(--border)' }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <label className="label" htmlFor="settings-personal-key" style={{ margin: 0 }}>
                    Optional Personal Gemini API Key (Scoped to {activeUser.label})
                  </label>
                  {geminiApiKey && (
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      style={{ color: 'var(--red-text)', padding: '3px 8px', fontSize: '0.72rem' }}
                      onClick={() => {
                        setGeminiApiKey('');
                        notify('Personal Gemini API key cleared for this workspace.');
                      }}
                    >
                      Clear Key
                    </button>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    id="settings-personal-key"
                    type="password"
                    className="input"
                    placeholder={geminiApiKey ? 'Key saved for this workspace (paste new key to replace)...' : 'Paste your personal Gemini API key (optional)...'}
                    value={personalKeyDraft}
                    onChange={(e) => setPersonalKeyDraft(e.target.value)}
                  />
                  <button type="submit" className="btn btn-primary btn-sm" disabled={!personalKeyDraft.trim()}>
                    <Lock size={13} /> Save Key
                  </button>
                </div>
                <label style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: '0.75rem', color: 'var(--ink-2)', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={rememberDevice && !tabOnlyStorage}
                    disabled={tabOnlyStorage}
                    onChange={(e) => setRememberDevice(e.target.checked)}
                  />
                  Remember key on this browser (unchecked = temporary tab session only; disabled in Tab-Only Mode)
                </label>
              </form>
            )}

            <div>
              <label className="label" htmlFor="gemini-model-select">Gemini Model</label>
              <select id="gemini-model-select" className="select" value={geminiModel} onChange={(e) => setGeminiModel(e.target.value)}>
                <option value="gemini-2.5-flash-lite">gemini-2.5-flash-lite (Recommended · Fast)</option>
                <option value="gemini-2.5-flash">gemini-2.5-flash (Deeper Reasoning)</option>
                <option value="gemini-flash-lite-latest">gemini-flash-lite-latest</option>
                <option value="gemini-flash-latest">gemini-flash-latest</option>
              </select>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setSettingsOpen(false);
                  notify('Session settings saved.');
                }}
              >
                Save
              </button>
            </div>

            <div style={{ borderTop: '1px solid var(--border)', paddingTop: 14, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-soft btn-sm" onClick={handleExportBackup}>
                <Download size={13} /> Export Backup (.json)
              </button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => backupInputRef.current?.click()}>
                <Upload size={13} /> Import Backup
              </button>
              <input ref={backupInputRef} type="file" accept=".json" style={{ display: 'none' }} onChange={handleImportBackup} />
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => {
                  const shareUrl = typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';
                  copyField(
                    `If job searching has you mentally drained, try StrateGia — upload your resume once and it finds 80%+ matches, tailors truthful human bullets, and lets you ask Gia career questions: ${shareUrl}`,
                    'StrateGia Invite Link'
                  );
                }}
              >
                <Share2 size={13} /> Share StrateGia
              </button>
              <button type="button" className="btn btn-outline btn-sm" onClick={handleLoadSampleProfile}>
                Try Sample Profile
              </button>
              <button type="button" className="btn btn-outline btn-sm" style={{ color: 'var(--red-text)' }} onClick={handleClearAllLocalData}>
                Clear My Workspace
              </button>
            </div>
          </div>
        </div>
      )}

      {/* LAZY-LOADED MODALS (ONLY FETCHED WHEN OPENED) */}
      <Suspense fallback={null}>
        {shareJobModalOpen && (
          <ShareJobModal
            open={shareJobModalOpen}
            onClose={() => {
              setShareJobModalOpen(false);
              setSharedInitialLink('');
            }}
            initialLink={sharedInitialLink}
            serverProxyActive={serverProxyActive}
            customAvatarAssets={customAvatarAssets}
            onImportAndTailor={handleImportSharedJobAndTailor}
          />
        )}

        {privacyModalOpen && (
          <PrivacyShieldModal
            open={privacyModalOpen}
            onClose={() => setPrivacyModalOpen(false)}
            zeroCloudMode={zeroCloudMode}
            onToggleZeroCloud={handleToggleZeroCloud}
            tabOnlyStorage={tabOnlyStorage}
            onToggleTabOnlyStorage={handleToggleTabOnlyStorage}
            localClearances={state.resume.localClearanceVault || []}
            lastPrivacyReport={lastPrivacyReport}
            onRemoveClearancePermanently={handleRemoveClearancePermanently}
            onWipeAllDataNow={handleWipeAllDataNow}
            onExportData={handleExportBackup}
            onOpenLegal={(tabKey) => setLegalModalTab(tabKey || 'privacy')}
          />
        )}

        {Boolean(legalModalTab) && (
          <LegalComplianceModal
            open={Boolean(legalModalTab)}
            initialTab={legalModalTab || 'privacy'}
            onClose={() => setLegalModalTab('')}
            onOpenPrivacyShield={() => setPrivacyModalOpen(true)}
            onExportData={handleExportBackup}
            zeroCloudMode={zeroCloudMode}
          />
        )}
      </Suspense>

      {/* FULL JOB DESCRIPTION READER MODAL */}
      {jdModalJobId && (() => {
        const modalJob = state.jobs.find((j) => j.id === jdModalJobId);
        if (!modalJob) return null;
        return (
          <JobDescriptionModal
            job={modalJob}
            inQueue={state.queuedJobIds.includes(modalJob.id)}
            onClose={() => setJdModalJobId(null)}
            onCopy={copyField}
            onToggleQueue={(j) =>
              setState((prev) => {
                if (prev.queuedJobIds.includes(j.id)) {
                  return { ...prev, queuedJobIds: prev.queuedJobIds.filter((x) => x !== j.id) };
                }
                return {
                  ...prev,
                  queuedJobIds: [...prev.queuedJobIds, j.id],
                  packets: { ...prev.packets, [j.id]: prev.packets[j.id] || buildTailoredPacket(j, prev.resume) },
                  tracker: upsertTrackerItem(prev, j),
                };
              })
            }
            onTailor={(j) => {
              setState((prev) => ({
                ...prev,
                activeJobId: j.id,
                queuedJobIds: prev.queuedJobIds.includes(j.id) ? prev.queuedJobIds : [...prev.queuedJobIds, j.id],
                packets: { ...prev.packets, [j.id]: prev.packets[j.id] || buildTailoredPacket(j, prev.resume) },
                tracker: upsertTrackerItem(prev, j),
              }));
              setStep(4);
            }}
            onHydrateJob={(jobId, fullDesc, updatedSalary) => {
              setState((prev) => ({
                ...prev,
                jobs: prev.jobs.map((j) => {
                  if (j.id !== jobId) return j;
                  const updated = {
                    ...j,
                    description: fullDesc,
                    descriptionHydrated: true,
                    salary: updatedSalary || j.salary,
                  };
                  return { ...updated, ...scoreJobAgainstResume(updated, prev.resume) };
                }),
              }));
            }}
          />
        );
      })()}

      {/* CLAUDE / CHATGPT-STYLE AI SESSION COOLDOWN MODAL */}
      <AiCooldownModal
        open={quotaModalOpen}
        onClose={() => setQuotaModalOpen(false)}
        quotaState={quotaState}
        customAvatarAssets={customAvatarAssets}
      />

      <div className="toast-region" role="status" aria-live="polite" aria-atomic="true">
        {toasts.map((t) => (
          <div key={t.id} className="toast">
            {t.msg}
          </div>
        ))}
      </div>
    </div>
  );
}
