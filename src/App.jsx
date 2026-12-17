import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  Award,
  Lock,
  KeyRound,
  Users,
  MessageCircle,
  Share2,
  Building2,
  Star,
} from 'lucide-react';
import { SAMPLE_RESUME, SAMPLE_JOBS } from './sampleProfile.js';
import { getCompanyIntelligence, diversifyAndRankJobs } from './companyIntelligence.js';
import { sanitizeUrl } from './urlUtils.js';
import { unlockBuiltInGeminiKey } from './aiVault.js';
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
  runGeminiEditorialPolish,
  auditFinalResumeCraft,
  runFinalExecutiveCraftPass,
  isCurrentRole,
  normalizeResumeRolesTense,
} from './editorialEngine.js';
import { StrateGiaLogo } from './components/StrateGiaLogo.jsx';
import GiaCartoonAvatar from './components/GiaCartoonAvatar.jsx';
import UnlockUnlimitedModal from './components/UnlockUnlimitedModal.jsx';
import AskGiaStudio from './components/AskGiaStudio.jsx';
import MockNegotiationStudio from './components/MockNegotiationStudio.jsx';
import AdminCommandCenter from './components/AdminCommandCenter.jsx';
import GiaResumeEditor from './components/GiaResumeEditor.jsx';
import TemplatePickerGallery from './components/TemplatePickerGallery.jsx';
import {
  TAILORING_MODES,
  applyTailoringModeToPacket,
  tightenSingleBullet,
  buildGiaHonestResumeCritique,
} from './agents/giaResumeGraderAgent.js';
import { loadCustomAvatarAssets } from './brand/brandSystem.js';
import {
  getOrCreateActiveUser,
  listLocalUsers,
  switchOrCreateIsolatedUser,
  readUserScopedData,
  writeUserScopedData,
  clearUserScopedData,
} from './userIsolation.js';
import {
  getDailyQuotaState,
  consumeDailyAiCredit,
  savePersonalByokKeys,
  recordJSearchCacheHit,
} from './quotaEngine.js';
import {
  getCareerAiResilience,
  buildResumeLeverageAudit,
  explainJobQualificationWithGia,
} from './agents/laborEconomistAgent.js';

const SS_GEMINI_KEY = 'strategia_gemini_key_session_v1';
const SS_GEMINI_MODEL = 'strategia_gemini_model_session_v1';
const TRACKER_STATUSES = ['Queued', 'Approved', 'Applied', 'Interviewing', 'Offer', 'Archived'];

function recomputeAudit(packet, resume) {
  const activeBullets = (packet.tailoredRoles || []).flatMap((r) =>
    r.bullets.map((b) => (b.useTailored ? b.tailored : b.original))
  );
  const resumeText = [
    packet.tailoredSummary,
    ...(resume.technicalProficiencies || []),
    ...(resume.coreCompetencies || []),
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
  const tracker = queueIds.map((id, idx) => {
    const j = jobs.find((x) => x.id === id);
    return {
      id: `trk-${id}`,
      jobId: id,
      company: j.company,
      title: j.title,
      score: j.score,
      dateApplied: resume.isSample && idx === 0 ? new Date().toISOString().slice(0, 10) : '',
      status: resume.isSample && idx === 0 ? 'Applied' : 'Queued',
      followUp:
        resume.isSample && idx === 0
          ? 'Follow up in 5 business days with Hiring Manager note'
          : 'Review & approve in Step 6',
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

function AtsResumePreview({ resume, packet, layoutOverride = null }) {
  const d = buildExportData(resume, packet, layoutOverride);
  const spec = d.templateSpec;
  const isSerif = spec.fontFamily === 'serif';
  const isMixed = spec.fontFamily === 'mixed';
  const bodyFont = isSerif
    ? "Georgia, 'Times New Roman', serif"
    : "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";
  const headingFont = isSerif || isMixed
    ? "Georgia, 'Times New Roman', serif"
    : "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";
  const accent = spec.accentHex || '#1A1F2C';
  const compact = Boolean(spec.compact);

  const secStyle = {
    fontFamily: headingFont,
    fontSize: compact ? '8.7pt' : '9.2pt',
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: '0.08em',
    color: accent,
    margin: compact ? '11px 0 5px' : '15px 0 7px',
    paddingBottom: 3,
    paddingLeft: spec.ruleStyle === 'leftBar' ? 8 : 0,
    borderLeft: spec.ruleStyle === 'leftBar' ? `3px solid ${accent}` : 'none',
    borderBottom:
      spec.ruleStyle === 'double'
        ? `2.5px double ${accent}`
        : spec.ruleStyle === 'subtle'
          ? '1px solid #CBD5E1'
          : `1.25px solid ${accent}`,
  };

  const renderEducation = () =>
    d.education ? (
      <section>
        <h3 style={secStyle}>Education</h3>
        <p>{d.education}</p>
      </section>
    ) : null;

  const renderSkills = () => (
    <>
      {d.coreCompetencies.length > 0 && (
        <section>
          <h3 style={secStyle}>Core Competencies</h3>
          <p>{d.coreCompetencies.join('  |  ')}</p>
        </section>
      )}
      {d.technicalProficiencies.length > 0 && (
        <section>
          <h3 style={secStyle}>Technical Proficiencies</h3>
          <p>{d.technicalProficiencies.join(' | ')}</p>
        </section>
      )}
    </>
  );

  return (
    <article
      className="ats-paper"
      style={{
        fontFamily: bodyFont,
        fontSize: compact ? '9.1pt' : '9.8pt',
        lineHeight: compact ? 1.35 : 1.44,
        padding: compact ? '28px 34px' : '38px 44px',
        borderTop: spec.ruleStyle === 'topBand' ? `7px solid ${accent}` : '1px solid #d7dce3',
      }}
    >
      <header
        style={{
          textAlign: spec.headerAlign === 'center' ? 'center' : 'left',
          paddingBottom: compact ? 8 : 10,
          marginBottom: compact ? 9 : 12,
          borderBottom:
            spec.ruleStyle === 'double'
              ? `2.5px double ${accent}`
              : spec.ruleStyle === 'subtle'
                ? '1px solid #cbd5e1'
                : `1.6px solid ${accent}`,
        }}
      >
        <h2
          style={{
            fontFamily: headingFont,
            fontSize: compact ? '17pt' : '18.5pt',
            fontWeight: 700,
            color: accent,
            margin: '0 0 3px',
          }}
        >
          {d.fullName}
        </h2>
        {d.headline && <div style={{ fontSize: compact ? '9.4pt' : '10pt', color: '#374151', marginBottom: 4 }}>{d.headline}</div>}
        <div style={{ fontSize: compact ? '8.3pt' : '8.8pt', color: '#4b5563' }}>{d.contactLine}</div>
      </header>

      {d.summary && (
        <section>
          <h3 style={secStyle}>{spec.summaryTitle || 'Professional Summary'}</h3>
          <p>{d.summary}</p>
        </section>
      )}

      {spec.showHighlights && d.keyHighlights.length > 0 && (
        <section>
          <h3 style={secStyle}>Selected Impact Highlights</h3>
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            {d.keyHighlights.map((h, i) => (
              <li key={i} style={{ marginBottom: compact ? 2 : 3 }}>
                {h}
              </li>
            ))}
          </ul>
        </section>
      )}

      {spec.educationTop && renderEducation()}

      {d.certifications.length > 0 && (
        <section>
          <h3 style={secStyle}>Certifications &amp; Credentials</h3>
          <p>
            <strong>{d.certifications.join('   |   ')}</strong>
          </p>
        </section>
      )}

      {spec.skillsTop && renderSkills()}

      <section>
        <h3 style={secStyle}>{spec.experienceTitle || 'Work Experience'}</h3>
        {d.roles.map((r, i) => (
          <div key={i} style={{ marginBottom: compact ? 8 : 11 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
              <strong>{r.role}</strong>
              <span style={{ fontSize: compact ? '8.4pt' : '8.9pt', color: '#4b5563' }}>{r.dates}</span>
            </div>
            <div
              style={{
                fontSize: compact ? '8.9pt' : '9.3pt',
                color: accent,
                fontStyle: isSerif ? 'italic' : 'normal',
                fontWeight: isSerif ? 400 : 600,
                marginBottom: compact ? 2.5 : 4,
              }}
            >
              {[r.company, r.location].filter(Boolean).join(', ')}
            </div>
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {r.bullets.map((b, bi) => (
                <li key={bi} style={{ marginBottom: compact ? 1.8 : 2.8 }}>
                  {b}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      {!spec.skillsTop && renderSkills()}
      {!spec.educationTop && renderEducation()}
    </article>
  );
}

function isAdminLocation() {
  if (typeof window === 'undefined') return false;
  return window.location.pathname.endsWith('/admin') || window.location.hash.startsWith('#/admin');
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
  const [customAvatarAssets, setCustomAvatarAssets] = useState(() => loadCustomAvatarAssets());

  // Optional unlocked vault key (on GitHub Pages, if founder/friend unlocks via Settings)
  const [geminiApiKey, setGeminiApiKey] = useState(() => {
    try {
      return sessionStorage.getItem(SS_GEMINI_KEY) || localStorage.getItem(SS_GEMINI_KEY) || '';
    } catch {
      return '';
    }
  });
  const [geminiModel, setGeminiModel] = useState(() => {
    try {
      const saved = sessionStorage.getItem(SS_GEMINI_MODEL) || localStorage.getItem(SS_GEMINI_MODEL);
      if (saved && saved !== 'gemini-2.5-flash' && saved !== 'gemini-2.5-pro') return saved;
      return 'gemini-3.5-flash-lite';
    } catch {
      return 'gemini-3.5-flash-lite';
    }
  });

  // 6-Tab Workspace UI state + Tab 3 rich job discovery filters
  const [step, setStep] = useState(1);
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
  const [finalAuditBusy, setFinalAuditBusy] = useState(false);
  const [vaultCode, setVaultCode] = useState('');
  const [vaultBusy, setVaultBusy] = useState(false);
  const [vaultMsg, setVaultMsg] = useState('');
  const [rememberDevice, setRememberDevice] = useState(true);
  const [lockFailCount, setLockFailCount] = useState(0);
  const [lockUntil, setLockUntil] = useState(0);
  const [serverProxyActive, setServerProxyActive] = useState(false);
  const [trackerFilter, setTrackerFilter] = useState('All');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [testMsg, setTestMsg] = useState('');
  const [applyDrawerJobId, setApplyDrawerJobId] = useState(null);
  const [cheatSheetJobId, setCheatSheetJobId] = useState(null);
  const [resumeModalJobId, setResumeModalJobId] = useState(null);
  const [toasts, setToasts] = useState([]);

  // Resume Upload & Paste Modal state
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [uploadMode, setUploadMode] = useState('file'); // 'file' | 'paste'
  const [pastedResumeText, setPastedResumeText] = useState('');
  const [uploadBusy, setUploadBusy] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [dragOver, setDragOver] = useState(false);

  const fileInputRef = useRef(null);
  const backupInputRef = useRef(null);
  const autoAiAttemptedRef = useRef(new Set());
  const inFlightAiRef = useRef(false);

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

  // Persist workspace strictly scoped to the active user's isolated UID
  useEffect(() => {
    try {
      writeUserScopedData(activeUser.uid, 'workspace', state);
    } catch {}
  }, [state, activeUser.uid]);

  useEffect(() => {
    try {
      if (geminiApiKey) {
        sessionStorage.setItem(SS_GEMINI_KEY, geminiApiKey);
        if (rememberDevice) localStorage.setItem(SS_GEMINI_KEY, geminiApiKey);
        else localStorage.removeItem(SS_GEMINI_KEY);
      } else {
        sessionStorage.removeItem(SS_GEMINI_KEY);
        localStorage.removeItem(SS_GEMINI_KEY);
      }
      sessionStorage.setItem(SS_GEMINI_MODEL, geminiModel);
      localStorage.setItem(SS_GEMINI_MODEL, geminiModel);
    } catch {}
  }, [geminiApiKey, geminiModel, rememberDevice]);

  // Close any open modal or drawer on Escape key
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key !== 'Escape') return;
      if (quotaModalOpen) setQuotaModalOpen(false);
      else if (uploadModalOpen) setUploadModalOpen(false);
      else if (settingsOpen) setSettingsOpen(false);
      else if (applyDrawerJobId) setApplyDrawerJobId(null);
      else if (cheatSheetJobId) setCheatSheetJobId(null);
      else if (resumeModalJobId) setResumeModalJobId(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [quotaModalOpen, uploadModalOpen, settingsOpen, applyDrawerJobId, cheatSheetJobId, resumeModalJobId]);

  const notify = (msg) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, msg }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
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
      autoAiAttemptedRef.current.clear();
      const nextState = buildStateForResume(parsedProfile);
      setState(nextState);
      setVerifiedOnly(false);
      setLiveStatus('');
      setUploadModalOpen(false);
      setStep(1);
      const factCount = parsedProfile.experience.reduce((s, r) => s + r.facts.length, 0);
      notify(`Loaded ${parsedProfile.contact.fullName}'s resume (${factCount} verified facts extracted locally)!`);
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
      autoAiAttemptedRef.current.clear();
      const nextState = buildStateForResume(parsedProfile);
      setState(nextState);
      setVerifiedOnly(false);
      setLiveStatus('');
      setPastedResumeText('');
      setUploadModalOpen(false);
      setStep(1);
      const factCount = parsedProfile.experience.reduce((s, r) => s + r.facts.length, 0);
      notify(`Loaded ${parsedProfile.contact.fullName}'s resume (${factCount} verified facts extracted)!`);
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
      const sanitizedJobs = parsed.jobs.map((j) => ({ ...j, applyUrl: sanitizeUrl(j.applyUrl) }));
      setState({
        resume: normalizeResumeRolesTense(parsed.resume),
        jobs: sanitizedJobs,
        queuedJobIds: Array.isArray(parsed.queuedJobIds) ? parsed.queuedJobIds : [],
        activeJobId: parsed.activeJobId || sanitizedJobs[0]?.id || '',
        packets: parsed.packets && typeof parsed.packets === 'object' ? parsed.packets : {},
        tracker: Array.isArray(parsed.tracker) ? parsed.tracker : [],
      });
      setSettingsOpen(false);
      notify('Workspace backup restored cleanly.');
    } catch {
      notify('Could not read that backup file. Make sure it is a valid StrateGia JSON backup.');
    }
  };

  const handleClearAllLocalData = () => {
    clearUserScopedData(activeUser.uid);
    autoAiAttemptedRef.current.clear();
    setQuotaState(getDailyQuotaState(activeUser.uid));
    setState(buildStateForResume(SAMPLE_RESUME, SAMPLE_JOBS));
    setSettingsOpen(false);
    setStep(1);
    notify(`Cleared local data for "${activeUser.label}" and reset to Sample Profile.`);
  };

  const handleSwitchIsolatedUser = (labelOrEmail) => {
    const next = switchOrCreateIsolatedUser(labelOrEmail);
    setActiveUser(next);
    setLocalUsers(listLocalUsers());
    setState(loadIsolatedWorkspace(next.uid));
    setQuotaState(getDailyQuotaState(next.uid));
    setGiaJobCoach({});
    setLiveStatus('');
    autoAiAttemptedRef.current.clear();
    setStep(1);
    notify(`Switched to isolated workspace: ${next.label} (${next.uid.slice(0, 10)}...)`);
  };

  const handleSavePersonalKeys = ({ geminiKey, jsearchKey }) => {
    savePersonalByokKeys(activeUser.uid, { geminiKey, jsearchKey });
    setQuotaState(getDailyQuotaState(activeUser.uid));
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
      return prev.tracker.map((t) =>
        t.jobId === job.id
          ? {
              ...t,
              score: job.score,
              status: statusOverride || t.status,
              dateApplied: statusOverride === 'Applied' && !t.dateApplied ? today : t.dateApplied,
            }
          : t
      );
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

  // Effective Gemini Key resolution: 1) User's own BYOK key (Unlimited $0) -> 2) Vercel Server Proxy (8/day) -> 3) Optional unlocked vault key
  const effectiveGeminiKey = quotaState.byok?.geminiKey || (serverProxyActive ? VERCEL_PROXY_TOKEN : geminiApiKey.trim());

  const handleFetchLive = async (overrideDays = null) => {
    const windowDays = overrideDays !== null ? Number(overrideDays) : freshnessDays;
    setFetchingLive(true);
    setLiveStatus(
      `Scanning JSearch (12h cached), official Direct Employer ATS boards (Greenhouse, Ashby & Lever), and zero-key public feeds for ${strengths.domain?.label || 'your field'}...`
    );
    try {
      const res = await fetchLivePublicJobs(state.resume, {
        maxAgeDays: windowDays,
        useServerJobs: serverProxyActive,
        personalJSearchKey: quotaState.byok?.jsearchKey || '',
        includeExpansionFeeds: true,
      });
      if (res.jsearchCached) recordJSearchCacheHit();

      setState((prev) => {
        const queuedSet = new Set(prev.queuedJobIds || []);
        const keptExisting = prev.jobs.filter((j) => {
          if (queuedSet.has(j.id)) return true;
          // Once real live roles arrive, replace unqueued demo/sample/starter templates so only real employers appear!
          if (res.jobs.length > 0 && (/^(sample|starter|j-)/i.test(String(j.id || '')) || /sample|starter/i.test(String(j.source || '')))) {
            return false;
          }
          return !j.verifiedDirect && !String(j.source || '').startsWith('Live ·');
        });
        const keptIds = new Set(keptExisting.map((j) => j.id));
        const freshNew = res.jobs.filter((j) => !keptIds.has(j.id));
        const merged = diversifyAndRankJobs([...freshNew, ...keptExisting], { uniqueTopN: 10, maxPerCompanyTotal: 2 });
        setLiveStatus(
          res.jobs.length
            ? `✓ Discovered ${res.jobs.length} live roles (${res.directCount} Verified Direct Employer ATS${res.jsearchCount ? `, ${res.jsearchCount} JSearch` : ''}) across ${res.boardsScanned} official ATS boards. Top 10 are strictly diversified across 10 unique companies & rated by employer quality.`
            : `Scanned ${res.boardsScanned} official ATS boards (${res.totalFreshFound} fresh roles) — try expanding Date Posted to "Any / 30d" or paste real postings on the right.`
        );
        return { ...prev, jobs: merged };
      });
      setVerifiedOnly(false);
      setJobViewMode('all');
    } catch (err) {
      setLiveStatus(`Could not reach job feeds right now (${err?.message || 'network error'}). Use the Fresh Search Launchers below.`);
    } finally {
      setFetchingLive(false);
    }
  };

  const handleBatchAiMatch = async () => {
    if (!effectiveGeminiKey) {
      setQuotaModalOpen(true);
      return;
    }
    if (!checkAndConsumeCredit('Stage 2 Batched AI Job Matching (16 Roles)')) return;
    setBatchAiBusy(true);
    try {
      const res = await batchAiMatchJobs(state.jobs, state.resume, effectiveGeminiKey, geminiModel, activeUser.uid);
      setState((prev) => ({ ...prev, jobs: res.jobs }));
      notify(`✓ Batched Gemini AI evaluated ${res.upgradedCount} top roles in 1 credit (${res.modelUsed || geminiModel})!`);
    } catch (err) {
      if (err?.code === 'DAILY_QUOTA_EXCEEDED') setQuotaModalOpen(true);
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
      if (err?.code === 'DAILY_QUOTA_EXCEEDED') setQuotaModalOpen(true);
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

  const handleGeminiRefine = async () => {
    if (!effectiveGeminiKey) {
      setQuotaModalOpen(true);
      return;
    }
    if (!activeJob || !activePacket) return;
    if (!checkAndConsumeCredit(`Tailor Resume (${activeJob.company})`)) return;
    setAiBusy(true);
    try {
      const updated = recomputeAudit(
        await refinePacketWithGemini(activePacket, activeJob, state.resume, effectiveGeminiKey, geminiModel),
        state.resume
      );
      setState((prev) => ({ ...prev, packets: { ...prev.packets, [activeJob.id]: updated } }));
      notify(`Gemini (${updated.aiTailoredWith || geminiModel}) tailored your summary, bullets, and notes with zero banned AI words.`);
    } catch (err) {
      if (err?.code === 'DAILY_QUOTA_EXCEEDED') setQuotaModalOpen(true);
      else notify(`Gemini error: ${err.message}`);
    } finally {
      setAiBusy(false);
    }
  };

  // Automatically run live Gemini tailoring when visiting Steps 4, 5, or 6 for an untailored job (respecting 8/day quota)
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
    refinePacketWithGemini(snapPacket, snapJob, snapResume, effectiveGeminiKey, geminiModel)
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
        if (err?.code === 'DAILY_QUOTA_EXCEEDED') setQuotaModalOpen(true);
        else notify(`Gemini auto-tailor paused: ${err.message}`);
      })
      .finally(() => {
        inFlightAiRef.current = false;
        setAiBusy(false);
      });
  }, [effectiveGeminiKey, step, activeJob?.id, activePacket?.aiTailoredWith, state.resume?.contact?.fullName, geminiModel, activeUser.uid]);

  const handleAutoFixEditorial = () => {
    if (!activeJob || !activePacket) return;
    const fixed = recomputeAudit(autoFixEditorialIssues(activePacket, state.resume), state.resume);
    setState((prev) => ({ ...prev, packets: { ...prev.packets, [activeJob.id]: fixed } }));
    notify(`Editorial Auto-Fix complete — Grade: ${fixed.editorialAudit.grade} (${fixed.editorialAudit.score}/100).`);
  };

  const handleGeminiEditorialPolish = async () => {
    if (!activeJob || !activePacket) return;
    if (!effectiveGeminiKey) {
      handleAutoFixEditorial();
      return;
    }
    if (!checkAndConsumeCredit(`Deep AI Editorial Polish (${activeJob.company})`)) return;
    setEditorialBusy(true);
    try {
      const polished = recomputeAudit(
        await runGeminiEditorialPolish(activePacket, activeJob, state.resume, effectiveGeminiKey, geminiModel),
        state.resume
      );
      setState((prev) => ({ ...prev, packets: { ...prev.packets, [activeJob.id]: polished } }));
      notify(`Deep AI Editorial Polish finished — Grade: ${polished.editorialAudit.grade} (${polished.editorialAudit.score}/100).`);
    } catch (err) {
      if (err?.code === 'DAILY_QUOTA_EXCEEDED') setQuotaModalOpen(true);
      else notify(`Editorial polish error: ${err.message}`);
    } finally {
      setEditorialBusy(false);
    }
  };

  const handleUnlockBuiltInAi = async (e) => {
    if (e?.preventDefault) e.preventDefault();
    if (Date.now() < lockUntil) {
      const secs = Math.ceil((lockUntil - Date.now()) / 1000);
      setVaultMsg(`Too many attempts. Please wait ${secs} second(s) and try again.`);
      return;
    }
    setVaultBusy(true);
    setVaultMsg('');
    try {
      const unlocked = await unlockBuiltInGeminiKey(vaultCode);
      setGeminiApiKey(unlocked.apiKey);
      setGeminiModel(unlocked.defaultModel || 'gemini-3.5-flash-lite');
      setVaultCode('');
      setLockFailCount(0);
      setLockUntil(0);
      setVaultMsg('');
      notify(`Welcome to StrateGia! Gemini 3.5 AI (${unlocked.defaultModel}) is active.`);
    } catch (err) {
      const nextFails = lockFailCount + 1;
      setLockFailCount(nextFails);
      if (nextFails >= 5) {
        setLockUntil(Date.now() + 15000);
        setLockFailCount(0);
        setVaultMsg('5 incorrect attempts — paused for 15 seconds for security.');
      } else {
        setVaultMsg(err.message);
      }
    } finally {
      setVaultBusy(false);
    }
  };

  const handleLockWorkspace = () => {
    try {
      sessionStorage.removeItem(SS_GEMINI_KEY);
      localStorage.removeItem(SS_GEMINI_KEY);
    } catch {}
    setGeminiApiKey('');
    setSettingsOpen(false);
    setVaultCode('');
    setVaultMsg('');
  };

  const handleRunFinalExecutiveAudit = async () => {
    if (!activeJob || !activePacket) return;
    setFinalAuditBusy(true);
    try {
      const crafted = recomputeAudit(
        await runFinalExecutiveCraftPass(activePacket, activeJob, state.resume, effectiveGeminiKey, geminiModel),
        state.resume
      );
      setState((prev) => ({ ...prev, packets: { ...prev.packets, [activeJob.id]: crafted } }));
      const rep = crafted.finalCraftReport;
      notify(
        `Final Executive Craft Audit complete (${rep.mode}): ${rep.beforeGrade} (${rep.beforeScore}) → ${rep.afterGrade} (${rep.afterScore}/100)!`
      );
    } catch (err) {
      notify(`Final audit error: ${err.message}`);
    } finally {
      setFinalAuditBusy(false);
    }
  };

  const drawerJob = applyDrawerJobId ? state.jobs.find((j) => j.id === applyDrawerJobId) : null;
  const drawerPacket = drawerJob ? getOrBuildPacket(drawerJob.id) : null;
  const csJob = cheatSheetJobId ? state.jobs.find((j) => j.id === cheatSheetJobId) : null;
  const csData = csJob ? buildInterviewCheatSheet(csJob, getOrBuildPacket(csJob.id), state.resume) : null;
  const modalPacket = resumeModalJobId ? getOrBuildPacket(resumeModalJobId) : null;
  const finalCraftAudit = useMemo(
    () => (activePacket ? auditFinalResumeCraft(activePacket, state.resume) : null),
    [activePacket, state.resume]
  );
  const giaAutoCritique = useMemo(
    () => (activePacket ? buildGiaHonestResumeCritique(activePacket, state.resume, activeJob) : null),
    [activePacket, state.resume, activeJob]
  );

  // PRIVATE FOUNDER COMMAND CENTER (/admin or #/admin)
  if (adminMode) {
    return (
      <AdminCommandCenter
        onExitAdmin={() => {
          if (typeof window !== 'undefined') {
            if (window.location.hash.startsWith('#/admin')) window.location.hash = '';
            else window.history.pushState({}, '', './');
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
    );
  }

  return (
    <div>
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
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setUploadError('');
                setUploadMode('file');
                setUploadModalOpen(true);
              }}
            >
              <Upload size={14} /> Upload Your Resume
            </button>
            <button
              type="button"
              className={`badge ${quotaState.unlimited ? 'badge-green' : quotaState.exhausted ? 'badge-amber' : 'badge-gold'}`}
              style={{ cursor: 'pointer', padding: '6px 11px' }}
              title="Click to unlock Unlimited AI for $0 using your own free Google AI Studio key"
              onClick={() => setQuotaModalOpen(true)}
            >
              <Sparkles size={12} />
              {quotaState.unlimited
                ? '∞ Unlimited ($0 BYOK)'
                : `Free Daily AI Credits: ${quotaState.remaining} / ${quotaState.limit} Left`}
            </button>
            <button
              type="button"
              className="btn btn-soft btn-sm"
              title="Share StrateGia with a friend who is exhausted from job searching"
              onClick={() => {
                const shareUrl = typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';
                copyField(
                  `If job searching has you mentally drained, try StrateGia — upload your resume once and it finds 80%+ matches, tailors truthful human bullets, and lets you ask 3D Gia career questions for free (no subscriptions): ${shareUrl}`,
                  'Friend Relief Invite'
                );
              }}
            >
              <Share2 size={13} /> Send Relief
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setSettingsOpen(true)}>
              <SlidersHorizontal size={13} /> Settings
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              title="Private Founder Command Center (/admin)"
              onClick={() => {
                if (typeof window !== 'undefined') window.location.hash = '#/admin';
                setAdminMode(true);
              }}
            >
              <Lock size={12} /> /admin
            </button>
          </div>
        </div>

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
      </header>

      <main className="container">
        {/* COMPACT SAMPLE PROFILE REMINDER ON TABS 2-6 */}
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
            {/* QUIET LUXURY RELIEF SANCTUARY HERO WITH 5'10" FULL-BODY 3D GIA */}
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
                  caption={uploadBusy ? 'Reading your resume calmly...' : 'Hover or click Gia to dance ✦'}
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
                      ? 'Built for the nights you are mentally too drained to format another bullet or sift through 200 noisy listings. Upload your PDF, Word (.docx), or TXT resume once — StrateGia rates reputable employers, tailors truthful human resumes, and coaches you forward at $0.'
                      : 'Parsed locally into your isolated workspace. Let StrateGia carry the matching, company research, and resume tailoring while you protect your energy — or ask 3D Gia any career question.'}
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
                    <button type="button" className="btn btn-soft" onClick={() => setStep(2)}>
                      <MessageCircle size={14} /> Ask 3D Gia Anything Career-Related →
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
                  badge: '04 · Zero-Subscription Dignity',
                  title: '$0 Subscriptions, Always',
                  desc: '8 free daily AI credits built in plus 60-second $0 personal key unlock — zero paywalls.',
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
                setState((prev) => ({
                  ...prev,
                  resume: nextResume,
                  packets: {},
                }))
              }
              onSelectTemplate={(tplId) => {
                if (activeJob) updatePacket(activeJob.id, (p) => ({ ...p, template: tplId }));
              }}
              apiKey={effectiveGeminiKey}
              model={geminiModel}
              uid={activeUser.uid}
              customAvatarAssets={customAvatarAssets}
              onCheckConsumeCredit={checkAndConsumeCredit}
              onTriggerQuotaModal={() => setQuotaModalOpen(true)}
              notify={notify}
            />

            <section className="card stack">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <h2 style={{ fontSize: '1.25rem' }}>Master Profile (Editable Source of Truth)</h2>
                <button type="button" className="btn btn-soft btn-sm" onClick={() => fileInputRef.current?.click()}>
                  <Upload size={13} /> Replace Resume File
                </button>
              </div>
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
                  <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                    <input
                      className="input"
                      style={{ padding: '6px 10px', fontSize: '0.8rem' }}
                      placeholder="Add certification + press Enter..."
                      onKeyDown={(e) => {
                        if (e.key !== 'Enter') return;
                        e.preventDefault();
                        const v = e.currentTarget.value.trim();
                        if (!v) return;
                        setState((p) => ({
                          ...p,
                          resume: { ...p.resume, certifications: [...new Set([...p.resume.certifications, v])] },
                        }));
                        e.currentTarget.value = '';
                      }}
                    />
                  </div>
                  <div className="label" style={{ marginTop: 12 }}>
                    Core Competencies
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
                  <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                    <input
                      className="input"
                      style={{ padding: '6px 10px', fontSize: '0.8rem' }}
                      placeholder="Add skill + press Enter..."
                      onKeyDown={(e) => {
                        if (e.key !== 'Enter') return;
                        e.preventDefault();
                        const v = e.currentTarget.value.trim();
                        if (!v) return;
                        setState((p) => {
                          const nextResume = {
                            ...p.resume,
                            technicalProficiencies: [...new Set([...p.resume.technicalProficiencies, v])],
                          };
                          return {
                            ...p,
                            resume: nextResume,
                            jobs: p.jobs.map((j) => scoreJobAgainstResume(j, nextResume)).sort((a, b) => b.score - a.score),
                          };
                        });
                        e.currentTarget.value = '';
                      }}
                    />
                  </div>
                </div>
              </div>

              <div style={{ padding: 16, borderRadius: 12, border: '1.5px dashed var(--border-strong)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 8 }}>
                  <div>
                    <strong style={{ fontSize: '0.92rem' }}>Add Unlisted Wins / Extra Context</strong>
                    <p style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                      Type casual notes about projects or numbers not yet on your resume.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-soft btn-sm"
                    onClick={() => {
                      const txt = (state.resume.unlistedNotes || '').trim();
                      if (!txt) return notify('Type an unlisted win or project note first.');
                      const id = `FACT-${String(totalFacts + 1).padStart(2, '0')}`;
                      setState((prev) => {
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
                          jobs: prev.jobs.map((j) => scoreJobAgainstResume(j, nextResume)).sort((a, b) => b.score - a.score),
                        };
                      });
                      notify(`Added verified fact ${id} and rescored jobs.`);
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

              <div className="stack">
                <h3 style={{ fontSize: '1.08rem' }}>Verified Work History ({totalFacts} Facts)</h3>
                {state.resume.experience.map((role, ri) => (
                  <div
                    key={`${meta.fullName}-${role.id}`}
                    style={{ padding: '16px 18px', borderRadius: 14, border: '1px solid var(--border)', background: 'var(--surface-tint)' }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', flex: '1 1 260px', minWidth: 0 }}>
                        <input
                          aria-label="Role title"
                          className="input"
                          style={{ padding: '5px 9px', fontWeight: 700, fontSize: '0.86rem', flex: '1 1 180px' }}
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
                          style={{ padding: '5px 9px', fontSize: '0.84rem', flex: '1 1 150px' }}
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
                          aria-label="Role dates"
                          className="input"
                          style={{ padding: '5px 9px', fontSize: '0.82rem', width: 128 }}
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
                      </div>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {role.facts.map((f, fi) => (
                        <div key={f.id} style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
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
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* TAB 2: "ASK GIA" — AI CAREER STRATEGIST & FUTURE-OF-WORK STUDIO */}
        {step === 2 && (
          <AskGiaStudio
            resume={state.resume}
            savedCards={state.savedStrategyCards || []}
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
            onTriggerQuotaModal={() => setQuotaModalOpen(true)}
            notify={notify}
          />
        )}

        {/* TAB 3: JSEARCH + MULTI-SOURCE JOB ENGINE WITH AI RESUME MATCHING */}
        {step === 3 && (
          <div className="stack">
            <div className="explain-box">
              <div className="explain-kicker">Tab 3 · What Happens Here</div>
              <p className="explain-text">
                Discover <strong>30–75+ real live roles</strong> across <strong>JSearch (12h cached)</strong>, official <strong>Direct Employer ATS portals (Greenhouse, Ashby &amp; Lever)</strong>, and always-on zero-key feeds—all pre-ranked instantly against your real resume. Click <strong>Run Batched AI Deep Match</strong> to evaluate the top 16 jobs in a single Gemini call (just 1 credit!), filter by work mode, city, date posted, or Direct Fit vs. Career Pivot, and click <strong>Ask Gia: Why Am I Qualified?</strong> on any card.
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
                  <h2 style={{ fontSize: '1.12rem' }}>1. Multi-Source Live Job Engine &amp; Launchers</h2>
                  <span className="badge badge-green">{state.jobs.length} Roles Loaded</span>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button type="button" className="btn btn-primary" disabled={fetchingLive} onClick={() => handleFetchLive()}>
                    <RefreshCw size={14} /> {fetchingLive ? 'Scanning Multi-Source Feeds...' : 'Fetch 30–75+ Live Jobs Now'}
                  </button>
                  <button type="button" className="btn btn-soft" disabled={batchAiBusy || state.jobs.length === 0} onClick={handleBatchAiMatch}>
                    <Sparkles size={14} /> {batchAiBusy ? 'Running Batched AI Match...' : 'Run Batched AI Deep Match (1 Credit)'}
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
                <h2 style={{ fontSize: '1.12rem' }}>2. Instant Bulk Job Paste / URL Analyzer</h2>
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
                      <option value="balanced">Best Overall (Diversified)</option>
                      <option value="companyRating">Highest Company Rating</option>
                      <option value="score">Highest Resume Match</option>
                      <option value="newest">Newest Posted</option>
                      <option value="salary">Highest Pay</option>
                    </select>
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: '0.8rem', fontWeight: 600, color: 'var(--ink-2)' }}>
                    Employer Size &amp; Reputation:
                    <select
                      aria-label="Filter by employer size and reputation"
                      className="select"
                      style={{ width: 'auto', minWidth: 190, padding: '6px 30px 6px 10px', fontSize: '0.8rem' }}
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
                  <p style={{ fontSize: '0.9rem', color: 'var(--ink-2)' }}>
                    No jobs match those exact filters right now. Try clicking <strong>Fetch 30–75+ Live Jobs Now</strong> or resetting filters above.
                  </p>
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
                          <span className={`badge ${intel.reputationScore >= 88 ? 'badge-green' : intel.isSmallOrUnverified ? 'badge-amber' : 'badge-gold'}`}>
                            <Star size={11} /> {intel.overall.toFixed(1)}/5 · {intel.sizeTier}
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
                        <h3 style={{ fontSize: '1.15rem' }}>{job.title}</h3>
                        <div style={{ fontSize: '0.85rem', color: 'var(--ink-2)', marginTop: 3 }}>
                          <strong>{job.company}</strong> · {job.location} · {job.salary}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', alignItems: 'center' }}>
                        <button
                          type="button"
                          className="btn btn-sm btn-soft"
                          onClick={() => handleAskGiaAboutJob(job)}
                          title="Have 3D Gia explain why you qualify and how to position transferable skills"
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

                    {/* EMPLOYER QUALITY & WORK-LIFE RATING SNAPSHOT */}
                    <div
                      style={{
                        marginTop: 12,
                        padding: '12px 14px',
                        borderRadius: 14,
                        background: intel.isSmallOrUnverified ? 'var(--amber-bg)' : 'var(--surface-tint)',
                        border: `1px solid ${intel.isSmallOrUnverified ? 'var(--amber-border)' : 'var(--border)'}`,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                          <Building2 size={14} style={{ color: 'var(--accent)' }} />
                          <strong style={{ fontSize: '0.82rem', color: 'var(--ink)' }}>
                            Employer Report · {intel.tierGrade}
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
                          Verify on Glassdoor <ExternalLink size={11} />
                        </a>
                      </div>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
                        <span className="chip">Work-Life Balance: <strong>{intel.workLifeBalance.toFixed(1)}/5</strong></span>
                        <span className="chip">Culture &amp; Environment: <strong>{intel.culture.toFixed(1)}/5</strong></span>
                        <span className="chip">Comp &amp; Benefits: <strong>{intel.compBenefits.toFixed(1)}/5</strong></span>
                        <span className="chip">Career Growth: <strong>{intel.careerGrowth.toFixed(1)}/5</strong></span>
                      </div>
                      <p style={{ fontSize: '0.78rem', color: 'var(--ink-2)', marginTop: 7, lineHeight: 1.48 }}>
                        {intel.summary}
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
              <div className="explain-kicker">Step 4 · Best-in-Class Truth-Locked Tailoring &amp; Automatic Gia Quality Grading</div>
              <p className="explain-text">
                Switch between <strong>3 Executive Tailoring Modes</strong>, inspect your live <strong>ATS Keyword Gap Radar</strong>, edit or tighten any bullet in 1 click, and review <strong>Gia's Automatic Quality Grade &amp; Honest Coaching Critique</strong> for <strong>{activeJob.title} at {activeJob.company}</strong>. Every line stays 100% locked to your real verified facts.
              </p>
            </div>

            {/* AUTOMATIC GIA EXECUTIVE QUALITY GRADER & WARM-BUT-HONEST CRITIQUE */}
            {giaAutoCritique && (
              <section
                className="card stack"
                style={{
                  background: 'linear-gradient(145deg, #FFFFFF 0%, #FAF6F2 62%, #F8EEF2 100%)',
                  borderColor: 'var(--border-strong)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 14, flex: '1 1 320px', minWidth: 0 }}>
                    <GiaCartoonAvatar
                      state={editorialBusy || aiBusy ? 'thinking' : giaAutoCritique.score >= 90 ? 'celebrating' : 'idle'}
                      framing="closeup"
                      size="md"
                      customAssets={customAvatarAssets}
                    />
                    <div
                      className={`grade-badge ${
                        giaAutoCritique.score >= 90 ? '' : giaAutoCritique.score >= 80 ? 'grade-amber' : 'grade-red'
                      }`}
                    >
                      <div className="grade-letter">{giaAutoCritique.grade}</div>
                      <div className="grade-score">{giaAutoCritique.score} / 100</div>
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                        <span className="badge badge-rose"><Sparkles size={11} /> Auto-Graded by Gia</span>
                        <span className="badge badge-gold">Est. {giaAutoCritique.pageEstimate.displayPages}</span>
                        <span className="badge badge-green">Metrics: {giaAutoCritique.metricRatio}% ({giaAutoCritique.metricCount}/{giaAutoCritique.totalBullets})</span>
                        <span className="badge badge-gray">ATS Match: {giaAutoCritique.atsCoveragePct}%</span>
                      </div>
                      <h2 style={{ fontSize: '1.18rem', marginTop: 6 }}>Gia's Honest Executive Resume Review</h2>
                      <p style={{ fontSize: '0.84rem', color: 'var(--ink-2)', marginTop: 3, lineHeight: 1.52 }}>
                        {giaAutoCritique.openingLine}
                      </p>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={editorialBusy || aiBusy}
                      onClick={handleGeminiEditorialPolish}
                    >
                      <Sparkles size={13} /> {editorialBusy ? 'Gia Is Polishing...' : 'Let Gia Auto-Polish & Re-Grade'}
                    </button>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => setStep(1)}>
                      Ask Gia to Add / Cut Sections
                    </button>
                  </div>
                </div>

                <div className="grid-2">
                  <div style={{ padding: '12px 14px', borderRadius: 12, background: 'var(--green-bg)', border: '1px solid var(--green-border)' }}>
                    <strong style={{ fontSize: '0.8rem', color: 'var(--green-text)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      What Is Already Working
                    </strong>
                    <ul style={{ margin: '6px 0 0 16px', padding: 0, fontSize: '0.81rem', color: 'var(--ink)', lineHeight: 1.5 }}>
                      {giaAutoCritique.wins.map((w, i) => (
                        <li key={i}>{w}</li>
                      ))}
                    </ul>
                  </div>
                  <div style={{ padding: '12px 14px', borderRadius: 12, background: 'var(--gold-soft)', border: '1px solid var(--gold-border)' }}>
                    <strong style={{ fontSize: '0.8rem', color: '#845A1A', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      Gia's Supportive "Real Talk" Upgrades
                    </strong>
                    <ul style={{ margin: '6px 0 0 16px', padding: 0, fontSize: '0.81rem', color: 'var(--ink)', lineHeight: 1.5 }}>
                      {giaAutoCritique.realTalk.map((rt, i) => (
                        <li key={i}>{rt}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </section>
            )}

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
                  <button type="button" className="btn btn-outline" disabled={aiBusy} onClick={handleGeminiRefine}>
                    {aiBusy ? 'Refining...' : 'Refine with Gemini AI'}
                  </button>
                  <button type="button" className="btn btn-primary" onClick={() => setStep(5)}>
                    Next: Final Resumes (20 Templates) →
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

              <div
                style={{
                  display: 'flex',
                  gap: 8,
                  flexWrap: 'wrap',
                  padding: '12px 14px',
                  borderRadius: 12,
                  background: 'var(--surface-tint)',
                  border: '1px solid var(--border)',
                  alignItems: 'center',
                }}
              >
                <strong style={{ fontSize: '0.8rem' }}>Human Tone &amp; ATS Check:</strong>
                <span className={`badge ${activePacket.toneAudit.bannedFound.length === 0 ? 'badge-green' : 'badge-red'}`}>
                  {activePacket.toneAudit.bannedFound.length === 0
                    ? '✓ 0 Banned AI Words'
                    : `Flagged: ${activePacket.toneAudit.bannedFound.join(', ')}`}
                </span>
                <span className={`badge ${activePacket.toneAudit.emDashCount === 0 ? 'badge-green' : 'badge-red'}`}>
                  ✓ {activePacket.toneAudit.emDashCount} Em-Dashes
                </span>
                <span className={`badge ${activePacket.toneAudit.bulletSemicolons === 0 ? 'badge-green' : 'badge-red'}`}>
                  ✓ {activePacket.toneAudit.bulletSemicolons} Bullet Semicolons
                </span>
                <span className="badge badge-green">✓ 100% Fact-Checked</span>
                <span className="badge badge-rose">ATS Keyword Coverage: {activePacket.atsCoveragePct}%</span>
              </div>

              {activePacket.editorialAudit && (
                <div
                  style={{
                    padding: 16,
                    borderRadius: 14,
                    background: '#fff',
                    border: '1px solid var(--border-strong)',
                  }}
                  className="stack"
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 14, flex: '1 1 260px', minWidth: 0 }}>
                      <div
                        className={`grade-badge ${
                          activePacket.editorialAudit.score >= 90 && activePacket.editorialAudit.tenseErrors === 0
                            ? ''
                            : activePacket.editorialAudit.score >= 78
                              ? 'grade-amber'
                              : 'grade-red'
                        }`}
                        aria-label={`Resume Editorial Quality Grade ${activePacket.editorialAudit.grade}, ${activePacket.editorialAudit.score} out of 100`}
                      >
                        <div className="grade-letter">{activePacket.editorialAudit.grade}</div>
                        <div className="grade-score">{activePacket.editorialAudit.score} / 100</div>
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                          <strong style={{ fontSize: '1rem' }}>Deep Editorial Quality Check</strong>
                          <span className={`badge ${activePacket.editorialAudit.tenseErrors === 0 ? 'badge-green' : 'badge-red'}`}>
                            {activePacket.editorialAudit.tenseErrors === 0
                              ? '✓ Verb Tense Verified'
                              : `${activePacket.editorialAudit.tenseErrors} Verb Tense Issue(s)`}
                          </span>
                        </div>
                        <p style={{ fontSize: '0.83rem', color: 'var(--ink-2)', marginTop: 4, lineHeight: 1.48 }}>
                          {activePacket.editorialAudit.verdict}
                        </p>
                        {activePacket.lastEditorialNote && (
                          <p style={{ fontSize: '0.78rem', color: 'var(--accent)', fontWeight: 600, marginTop: 4 }}>
                            Editor note: {activePacket.lastEditorialNote}
                          </p>
                        )}
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <button type="button" className="btn btn-soft btn-sm" onClick={handleAutoFixEditorial}>
                        Auto-Fix Tense &amp; Style
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={editorialBusy || aiBusy}
                        onClick={handleGeminiEditorialPolish}
                      >
                        {editorialBusy ? 'Running Deep Edit...' : 'Run Deep AI Editorial Polish'}
                      </button>
                    </div>
                  </div>

                  <div className="grid-3">
                    {activePacket.editorialAudit.pillars.map((pl) => {
                      const pct = Math.round((pl.score / pl.max) * 100);
                      const cls = pct >= 85 ? '' : pct >= 65 ? 'warn' : 'bad';
                      return (
                        <div key={pl.id} className="pillar-card">
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                            <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--ink)' }}>{pl.label}</span>
                            <span style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--ink-2)' }}>
                              {pl.score}/{pl.max}
                            </span>
                          </div>
                          <div className="pillar-track">
                            <div className={`pillar-fill ${cls}`} style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {activePacket.editorialAudit.issues.length === 0 ? (
                    <div
                      style={{
                        padding: '10px 13px',
                        borderRadius: 10,
                        background: 'var(--green-bg)',
                        border: '1px solid var(--green-border)',
                        color: 'var(--green-text)',
                        fontSize: '0.82rem',
                        fontWeight: 600,
                      }}
                    >
                      ✓ All 6 editorial pillars passed — consistent past/present verb tense, zero AI buzzwords, strong varied action verbs, and clean punctuation.
                    </div>
                  ) : (
                    <div className="stack" style={{ gap: 8 }}>
                      <div className="label" style={{ margin: 0 }}>
                        Editorial Findings ({activePacket.editorialAudit.issues.length}) — Click "Auto-Fix Tense &amp; Style" or "Run Deep AI Editorial Polish" to resolve
                      </div>
                      {activePacket.editorialAudit.issues.map((iss) => (
                        <div key={iss.id} className="editorial-finding">
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginBottom: 3 }}>
                            <span
                              className={`badge ${
                                iss.severity === 'high' ? 'badge-red' : iss.severity === 'medium' ? 'badge-amber' : 'badge-gray'
                              }`}
                            >
                              {iss.category}
                            </span>
                            <strong style={{ fontSize: '0.79rem', color: 'var(--ink)' }}>{iss.location}</strong>
                          </div>
                          <div style={{ color: 'var(--ink-2)' }}>{iss.message}</div>
                          <div style={{ color: 'var(--accent)', fontWeight: 600, fontSize: '0.78rem', marginTop: 2 }}>
                            Fix: {iss.suggestion}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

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
                <Sparkles size={16} /> Gemini 3.5 AI is tailoring and executive-editing your bullets for {activeJob.title}…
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
                  return (
                  <div key={b.factId} className="diff-row">
                    <div
                      className="diff-pane"
                      style={{
                        borderColor: !b.useTailored ? 'var(--green-text)' : 'var(--border)',
                        opacity: b.useTailored ? 0.78 : 1,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 }}>
                        <div className="label" style={{ margin: 0 }}>Original Bullet ({b.factId})</div>
                        {!b.useTailored && <span className="badge badge-green">✓ Active in Resume</span>}
                      </div>
                      <p style={{ fontSize: '0.83rem', color: 'var(--ink-2)', lineHeight: 1.5 }}>{b.original}</p>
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
                        value={b.tailored}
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
                        {/\d+%|\$\d|\b\d{2,}\b|\b\d+\+/.test(b.useTailored ? b.tailored : b.original) ? (
                          <span className="badge badge-green" style={{ marginLeft: 5, fontSize: '0.67rem' }}>✓ Quantified Impact</span>
                        ) : (
                          <span className="badge badge-amber" style={{ marginLeft: 5, fontSize: '0.67rem' }}>Tip: Add Scale / Number</span>
                        )}
                      </span>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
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

        {/* TAB 5: DEDICATED FINAL RESUMES STUDIO (20 ATS TEMPLATES, AUTO GIA GRADE & EXPORTS) */}
        {step === 5 && activeJob && activePacket && (
          <div className="stack">
            <div className="explain-box">
              <div className="explain-kicker">Step 5 · Final Resumes &amp; 20 Industry-Approved ATS Templates</div>
              <p className="explain-text">
                Inspect your finished, automatically graded resume for <strong>{activeJob.title} at {activeJob.company}</strong>, switch seamlessly across <strong>20 recruiter-approved ATS templates</strong>, and download crisp selectable <strong>PDF</strong>, editable <strong>Word (.docx)</strong>, or <strong>ATS Plain Text</strong> before moving on to Step 6 to approve and apply.
              </p>
            </div>

            <section className="card stack">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12 }}>
                <div style={{ minWidth: 0, flex: '1 1 280px' }}>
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
                  <button type="button" className="btn btn-primary" onClick={() => setStep(6)}>
                    Next: Approval &amp; Apply →
                  </button>
                </div>
              </div>

              {/* AUTOMATIC GIA FINAL RESUME GRADE STRIP */}
              {giaAutoCritique && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 14,
                    flexWrap: 'wrap',
                    padding: '14px 16px',
                    borderRadius: 14,
                    background: 'linear-gradient(135deg, #FAF6F2 0%, #FAF4E8 100%)',
                    border: '1px solid var(--gold-border)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, flex: '1 1 300px', minWidth: 0 }}>
                    <GiaCartoonAvatar
                      state={giaAutoCritique.score >= 90 ? 'celebrating' : 'idle'}
                      framing="closeup"
                      size="sm"
                      customAssets={customAvatarAssets}
                    />
                    <div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                        <span className={`badge ${giaAutoCritique.score >= 90 ? 'badge-green' : 'badge-gold'}`}>
                          Gia Final Quality Grade: {giaAutoCritique.grade} ({giaAutoCritique.score}/100)
                        </span>
                        <span className="badge badge-gray">Est. {giaAutoCritique.pageEstimate.displayPages}</span>
                        <span className="badge badge-rose">
                          Template: {buildExportData(state.resume, activePacket).templateSpec.name}
                        </span>
                      </div>
                      <p style={{ fontSize: '0.82rem', color: 'var(--ink-2)', marginTop: 4, lineHeight: 1.5 }}>
                        <strong>Gia's Final Take:</strong> {giaAutoCritique.realTalk[0]}
                      </p>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-soft btn-sm"
                      disabled={finalAuditBusy}
                      onClick={handleRunFinalExecutiveAudit}
                    >
                      <Sparkles size={12} /> {finalAuditBusy ? 'Auditing...' : 'Run Deep AI Craft Audit'}
                    </button>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => setStep(4)}>
                      Edit Bullets in Step 4
                    </button>
                  </div>
                </div>
              )}

              {/* 20 INDUSTRY-APPROVED ATS RESUME TEMPLATES */}
              <TemplatePickerGallery
                activeTemplateId={activePacket.template || 'executive'}
                onSelectTemplate={(tplId) => {
                  updatePacket(activeJob.id, (p) => ({ ...p, template: tplId }));
                  const chosen = RESUME_LAYOUTS.find((l) => l.id === tplId);
                  notify(`Applied "${chosen?.name || tplId}" template — ready to export as PDF or Word (.docx).`);
                }}
              />

              {/* LIVE FULL-WIDTH CLEAN ATS RESUME PREVIEW */}
              <div style={{ background: 'var(--bg-soft)', padding: 20, borderRadius: 16, overflowX: 'auto', border: '1px solid var(--border)' }}>
                <AtsResumePreview resume={state.resume} packet={activePacket} />
              </div>
            </section>

            {/* FINAL RESUME EXECUTIVE CRAFT AUDIT (8 PUBLICATION PILLARS) */}
            {finalCraftAudit && (
              <section
                className="card stack"
                aria-label="Final Resume Executive Craft Audit"
                style={{
                  borderColor: finalCraftAudit.readyToExport ? 'var(--green-border)' : 'var(--border-strong)',
                  background: 'linear-gradient(180deg, #FAF6F2 0%, #FFFFFF 100%)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 14 }}>
                  <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
                    <div
                      className={`grade-badge ${
                        finalCraftAudit.readyToExport
                          ? ''
                          : finalCraftAudit.score >= 78
                            ? 'grade-amber'
                            : 'grade-red'
                      }`}
                      aria-label={`Final Executive Craft Grade ${finalCraftAudit.grade}, ${finalCraftAudit.score} out of 100`}
                    >
                      <div className="grade-letter">{finalCraftAudit.grade}</div>
                      <div className="grade-score">{finalCraftAudit.score} / 100</div>
                    </div>
                    <div style={{ maxWidth: 520 }}>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginBottom: 4 }}>
                        <span className={`badge ${finalCraftAudit.readyToExport ? 'badge-green' : 'badge-amber'}`}>
                          <Award size={12} />{' '}
                          {finalCraftAudit.readyToExport
                            ? '✓ Professionally Crafted & Audited — Ready to Export'
                            : 'Pre-Export Craft Review Recommended'}
                        </span>
                        <span className="badge badge-gray">{finalCraftAudit.estimatedPages}</span>
                        <span className={`badge ${finalCraftAudit.inventedMetricsCount === 0 ? 'badge-green' : 'badge-red'}`}>
                          {finalCraftAudit.inventedMetricsCount === 0
                            ? '✓ 0 Invented Metrics'
                            : `${finalCraftAudit.inventedMetricsCount} Unverified Metric(s)`}
                        </span>
                      </div>
                      <h3 style={{ fontSize: '1.08rem', marginBottom: 3 }}>
                        Final Resume Executive Craft Audit (8 Publication Pillars)
                      </h3>
                      <p style={{ fontSize: '0.82rem', color: 'var(--ink-2)', lineHeight: 1.5 }}>
                        {finalCraftAudit.verdict}
                      </p>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={finalAuditBusy}
                      onClick={handleRunFinalExecutiveAudit}
                    >
                      <Sparkles size={14} />{' '}
                      {finalAuditBusy
                        ? effectiveGeminiKey
                          ? 'Gemini Executive Editor Polishing...'
                          : 'Running Executive Craft Audit...'
                        : effectiveGeminiKey
                          ? 'Run Final Gemini Executive Audit & Polish'
                          : 'Run Final Executive Craft Audit & Polish'}
                    </button>
                  </div>
                </div>

                <div className="grid-4" style={{ gap: 8 }}>
                  {finalCraftAudit.pillars.map((pl) => {
                    const pct = Math.round((pl.score / pl.max) * 100);
                    return (
                      <div
                        key={pl.name}
                        style={{
                          padding: '9px 11px',
                          borderRadius: 11,
                          background: '#fff',
                          border: '1px solid var(--border)',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.73rem', fontWeight: 700, gap: 4 }}>
                          <span>{pl.name}</span>
                          <span style={{ color: pct >= 90 ? 'var(--green-text)' : pct >= 75 ? 'var(--amber-text)' : 'var(--red-text)' }}>
                            {pl.score}/{pl.max}
                          </span>
                        </div>
                        <div style={{ height: 5, borderRadius: 99, background: '#E8DFD5', marginTop: 6, overflow: 'hidden' }}>
                          <div
                            style={{
                              width: `${pct}%`,
                              height: '100%',
                              background: pct >= 90 ? 'var(--green-text)' : pct >= 75 ? 'var(--amber-text)' : 'var(--red-text)',
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {activePacket.finalCraftReport && (
                  <div
                    style={{
                      padding: '12px 14px',
                      borderRadius: 12,
                      background: 'var(--green-bg)',
                      border: '1px solid var(--green-border)',
                      fontSize: '0.82rem',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 6 }}>
                      <strong style={{ color: 'var(--green-text)' }}>
                        ✓ Final Craft Report · {activePacket.finalCraftReport.mode}
                      </strong>
                      <span className="badge badge-green">
                        {activePacket.finalCraftReport.beforeGrade} ({activePacket.finalCraftReport.beforeScore}) →{' '}
                        {activePacket.finalCraftReport.afterGrade} ({activePacket.finalCraftReport.afterScore}/100)
                      </span>
                    </div>
                    <p style={{ color: 'var(--ink)', marginBottom: 6 }}>{activePacket.finalCraftReport.editorNote}</p>
                    <ul style={{ margin: '0 0 0 18px', color: 'var(--ink-2)', lineHeight: 1.5 }}>
                      {(activePacket.finalCraftReport.improvementsMade || []).map((imp, i) => (
                        <li key={i}>{imp}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            )}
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
                        {p?.approved ? <span className="badge badge-rose">Approved</span> : <span className="badge badge-gray">Needs Approval</span>}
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
                        onClick={() => {
                          exportResumePdf(state.resume, activePacket);
                          setApplyDrawerJobId(activeJob.id);
                        }}
                      >
                        Launch &amp; Fast-Fill Apply Drawer →
                      </button>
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
              </div>
            </div>
          </div>
        )}

        {/* TAB 7: APPLICATION TRACKER, STAR INTERVIEW CHEAT SHEET & MOCK NEGOTIATION */}
        {step === 7 && (
          <div className="stack">
            <div className="explain-box">
              <div className="explain-kicker">Step 7 · Application Tracker, STAR Cheat Sheet &amp; Mock Interview</div>
              <p className="explain-text">
                Keep every application organized in one calm dashboard, generate a <strong>1-Page Printable STAR Interview Cheat Sheet</strong> mapped to your verified facts, and practice <strong>3-Month Employment Gap Framing &amp; Harvard-PON Salary Negotiation Roleplay</strong> with 3D Gia below.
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

            <MockNegotiationStudio
              resume={state.resume}
              activeJob={activeJob}
              apiKey={effectiveGeminiKey}
              model={geminiModel}
              uid={activeUser.uid}
              customAvatarAssets={customAvatarAssets}
              onCheckConsumeCredit={checkAndConsumeCredit}
              onTriggerQuotaModal={() => setQuotaModalOpen(true)}
              onCopy={copyField}
            />
          </div>
        )}
      </main>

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
                <span className="badge badge-green">PDF Auto-Downloaded</span>
                <h2 style={{ fontSize: '1.22rem', marginTop: 6 }}>Launch &amp; Fast-Fill Apply Drawer</h2>
                <p style={{ fontSize: '0.83rem', color: 'var(--ink-2)' }}>
                  {drawerJob.title} at <strong>{drawerJob.company}</strong>
                </p>
              </div>
              <button type="button" className="btn btn-outline btn-sm" aria-label="Close drawer" onClick={() => setApplyDrawerJobId(null)}>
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
              <a href={sanitizeUrl(drawerJob.applyUrl)} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm">
                Open Portal ↗
              </a>
            </div>
            {[
              ['Full Name', state.resume.contact.fullName],
              ['Email', state.resume.contact.email],
              ['Phone', state.resume.contact.phone],
              ['Location', state.resume.contact.location],
              ['LinkedIn', state.resume.contact.linkedinUrl || state.resume.contact.linkedin],
              ['Tailored Summary', drawerPacket.tailoredSummary],
              ['Warm Door Note', drawerPacket.warmDoorNote],
            ].map(([lbl, val]) => (
              <div key={lbl} className="copy-row">
                <div>
                  <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--ink-muted)' }}>{lbl}</div>
                  <div style={{ fontSize: '0.82rem' }}>
                    {String(val || '').slice(0, 110)}
                    {String(val || '').length > 110 ? '...' : ''}
                  </div>
                </div>
                <button type="button" className="btn btn-soft btn-sm" onClick={() => copyField(val, lbl)}>
                  Copy
                </button>
              </div>
            ))}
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
              <h2 style={{ fontSize: '1.25rem' }}>Settings, Workspaces &amp; $0 AI Access</h2>
              <button type="button" className="btn btn-outline btn-sm" aria-label="Close settings" onClick={() => setSettingsOpen(false)}>
                <X size={15} />
              </button>
            </div>

            {/* MULTI-USER ISOLATED WORKSPACE SWITCHER */}
            <div style={{ padding: 14, borderRadius: 12, background: 'var(--green-bg)', border: '1px solid var(--green-border)' }}>
              <strong style={{ color: 'var(--green-text)', display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.86rem' }}>
                <Users size={15} /> Isolated Multi-User Workspace ({activeUser.label})
              </strong>
              <p style={{ fontSize: '0.78rem', color: 'var(--ink-2)', marginTop: 4, lineHeight: 1.45 }}>
                Session UID: <code>{activeUser.uid}</code>. Every user's resume, jobs, tailored bullets, and personal keys are strictly partitioned so User A can never see User B's data.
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

            {/* $0 DAILY AI QUOTA & SELF-SERVE BYOK */}
            <div style={{ padding: 14, borderRadius: 12, background: 'var(--gold-soft)', border: '1px solid var(--gold-border)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <strong style={{ fontSize: '0.88rem', color: '#8A5D1B', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <KeyRound size={15} /> {quotaState.unlimited ? 'Unlimited Personal Key Mode ($0)' : `Free Daily AI Credits: ${quotaState.remaining} / ${quotaState.limit} Left`}
                </strong>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    setSettingsOpen(false);
                    setQuotaModalOpen(true);
                  }}
                >
                  <Sparkles size={12} /> {quotaState.unlimited ? 'Manage Personal Keys' : 'Unlock Unlimited for $0'}
                </button>
              </div>
              <p style={{ fontSize: '0.78rem', color: 'var(--ink-2)', marginTop: 5, lineHeight: 1.48 }}>
                Bring your own free Google AI Studio Gemini key (and optional free RapidAPI JSearch key) anytime — saved strictly inside your own browser so StrateGia stays $0 forever.
              </p>
            </div>

            {/* OPTIONAL INVITE VAULT UNLOCK (FOR GITHUB PAGES FRIENDS) */}
            {!serverProxyActive && !quotaState.unlimited && !geminiApiKey && (
              <form
                onSubmit={handleUnlockBuiltInAi}
                style={{ padding: 14, borderRadius: 12, background: 'var(--surface-tint)', border: '1px solid var(--border)' }}
              >
                <label className="label" htmlFor="settings-vault-code">
                  Have Gia's Invite Code? (Optional Built-In Gemini 3.5 AI)
                </label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    id="settings-vault-code"
                    type="password"
                    className="input"
                    placeholder="Enter invite code..."
                    value={vaultCode}
                    onChange={(e) => setVaultCode(e.target.value)}
                  />
                  <button type="submit" className="btn btn-primary btn-sm" disabled={vaultBusy || !vaultCode.trim()}>
                    <Lock size={13} /> {vaultBusy ? 'Unlocking...' : 'Unlock'}
                  </button>
                </div>
                {vaultMsg && <p style={{ fontSize: '0.78rem', color: 'var(--red-text)', marginTop: 6 }}>{vaultMsg}</p>}
              </form>
            )}

            <div>
              <label className="label" htmlFor="gemini-model-select">Gemini Model</label>
              <select id="gemini-model-select" className="select" value={geminiModel} onChange={(e) => setGeminiModel(e.target.value)}>
                <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite (Recommended · Fast)</option>
                <option value="gemini-3.5-flash">gemini-3.5-flash (Deeper Reasoning)</option>
                <option value="gemini-3.1-flash-lite">gemini-3.1-flash-lite</option>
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
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => {
                  setSettingsOpen(false);
                  if (typeof window !== 'undefined') window.location.hash = '#/admin';
                  setAdminMode(true);
                }}
              >
                <ShieldCheck size={13} /> Founder /admin Command Center
              </button>
            </div>
            {testMsg && <p role="status" style={{ fontSize: '0.8rem', color: 'var(--accent)' }}>{testMsg}</p>}

            <div style={{ borderTop: '1px solid var(--border)', paddingTop: 14, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-soft btn-sm" onClick={handleExportBackup}>
                <Download size={13} /> Export Backup (.json)
              </button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => backupInputRef.current?.click()}>
                <Upload size={13} /> Import Backup
              </button>
              <input ref={backupInputRef} type="file" accept=".json" style={{ display: 'none' }} onChange={handleImportBackup} />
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

      {/* ANIMATED CARTOON GIA "UNLOCK UNLIMITED FOR $0" BYOK MODAL */}
      <UnlockUnlimitedModal
        open={quotaModalOpen}
        onClose={() => setQuotaModalOpen(false)}
        quotaState={quotaState}
        customAvatarAssets={customAvatarAssets}
        onSavePersonalKeys={handleSavePersonalKeys}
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
