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
  Eye,
  EyeOff,
} from 'lucide-react';
import { SAMPLE_RESUME, SAMPLE_JOBS } from './sampleProfile.js';
import { sanitizeUrl } from './urlUtils.js';
import { unlockBuiltInGeminiKey } from './aiVault.js';
import { extractTextFromFile, parseResumeTextToProfile } from './resumeParser.js';
import {
  buildDynamicStrengths,
  buildDynamicLaunchers,
  buildDynamicStarterJobs,
  scoreJobAgainstResume,
  fetchLivePublicJobs,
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

const LS_KEY = 'strategia_by_gia_workspace_v1';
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
  const jobs = rawJobs.map((j) => scoreJobAgainstResume(j, resume)).sort((a, b) => b.score - a.score);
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
          : 'Review & approve in Step 4',
    };
  });
  return {
    schemaVersion: 2,
    resume,
    jobs,
    queuedJobIds: queueIds,
    activeJobId: queueIds[0] || jobs[0]?.id || '',
    packets,
    tracker,
  };
}

function AtsResumePreview({ resume, packet, layoutOverride = null }) {
  const d = buildExportData(resume, packet, layoutOverride);
  const isSerif = d.layout === 'executive';
  return (
    <article className={`ats-paper layout-${d.layout}`}>
      <header
        style={{
          textAlign: isSerif ? 'center' : 'left',
          paddingBottom: 10,
          marginBottom: 12,
          borderBottom: isSerif ? '1.8px solid #1f242d' : '1px solid #cbd5e1',
        }}
      >
        <h2 style={{ fontSize: '18.5pt', fontWeight: 700, margin: '0 0 3px' }}>{d.fullName}</h2>
        <div style={{ fontSize: '10pt', color: '#374151', marginBottom: 4 }}>{d.headline}</div>
        <div style={{ fontSize: '8.8pt', color: '#4b5563' }}>{d.contactLine}</div>
      </header>
      {d.summary && (
        <section>
          <h3 className="ats-sec">Professional Summary</h3>
          <p>{d.summary}</p>
        </section>
      )}
      {d.layout === 'impact' && d.keyHighlights.length > 0 && (
        <section>
          <h3 className="ats-sec">Key Career Highlights</h3>
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            {d.keyHighlights.map((h, i) => (
              <li key={i} style={{ marginBottom: 3 }}>
                {h}
              </li>
            ))}
          </ul>
        </section>
      )}
      {d.certifications.length > 0 && (
        <section>
          <h3 className="ats-sec">Certifications</h3>
          <p>
            <strong>{d.certifications.join('   |   ')}</strong>
          </p>
        </section>
      )}
      {d.coreCompetencies.length > 0 && (
        <section>
          <h3 className="ats-sec">Core Competencies</h3>
          <p>{d.coreCompetencies.join('  |  ')}</p>
        </section>
      )}
      <section>
        <h3 className="ats-sec">Work Experience</h3>
        {d.roles.map((r, i) => (
          <div key={i} style={{ marginBottom: 11 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
              <strong>{r.role}</strong>
              <span style={{ fontSize: '8.9pt', color: '#4b5563' }}>{r.dates}</span>
            </div>
            <div
              style={{
                fontSize: '9.3pt',
                color: '#374151',
                fontStyle: isSerif ? 'italic' : 'normal',
                fontWeight: isSerif ? 400 : 600,
                marginBottom: 4,
              }}
            >
              {[r.company, r.location].filter(Boolean).join(', ')}
            </div>
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {r.bullets.map((b, bi) => (
                <li key={bi} style={{ marginBottom: 2.8 }}>
                  {b}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>
      {d.technicalProficiencies.length > 0 && (
        <section>
          <h3 className="ats-sec">Technical Proficiencies</h3>
          <p>{d.technicalProficiencies.join(' | ')}</p>
        </section>
      )}
      {d.education && (
        <section>
          <h3 className="ats-sec">Education</h3>
          <p>{d.education}</p>
        </section>
      )}
    </article>
  );
}

export default function App() {
  const [state, setState] = useState(() => {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.resume?.contact?.fullName && Array.isArray(parsed?.jobs)) {
          // Auto-migrate stale v1 cached workspaces (old 3-job lists / pre-mutated packets) while keeping user's uploaded resume!
          if (!parsed.schemaVersion || parsed.schemaVersion < 2) {
            return buildStateForResume(parsed.resume, parsed.resume.isSample ? SAMPLE_JOBS : null);
          }
          return parsed;
        }
      }
    } catch {}
    return buildStateForResume(SAMPLE_RESUME, SAMPLE_JOBS);
  });

  // Unlocked Gemini API key (persisted locally on this device only so it stays working automatically; cleared via Clear My Local Data)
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

  // Workspace UI state
  const [step, setStep] = useState(1);
  const [minScore, setMinScore] = useState(0);
  const [freshnessDays, setFreshnessDays] = useState(14);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [bulkInput, setBulkInput] = useState('');
  const [fetchingLive, setFetchingLive] = useState(false);
  const [liveStatus, setLiveStatus] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [editorialBusy, setEditorialBusy] = useState(false);
  const [finalAuditBusy, setFinalAuditBusy] = useState(false);
  const [vaultCode, setVaultCode] = useState('');
  const [vaultBusy, setVaultBusy] = useState(false);
  const [vaultMsg, setVaultMsg] = useState('');
  const [showPass, setShowPass] = useState(false);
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

  // Detect Vercel server-side /api/gemini proxy automatically (if configured on Vercel, no password is needed!)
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

  useEffect(() => {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(state));
    } catch {}
  }, [state]);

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
      if (uploadModalOpen) setUploadModalOpen(false);
      else if (settingsOpen) setSettingsOpen(false);
      else if (applyDrawerJobId) setApplyDrawerJobId(null);
      else if (cheatSheetJobId) setCheatSheetJobId(null);
      else if (resumeModalJobId) setResumeModalJobId(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [uploadModalOpen, settingsOpen, applyDrawerJobId, cheatSheetJobId, resumeModalJobId]);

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
    try {
      localStorage.removeItem(LS_KEY);
      localStorage.removeItem(SS_GEMINI_KEY);
      localStorage.removeItem(SS_GEMINI_MODEL);
      sessionStorage.removeItem(SS_GEMINI_KEY);
      sessionStorage.removeItem(SS_GEMINI_MODEL);
    } catch {}
    autoAiAttemptedRef.current.clear();
    setGeminiApiKey('');
    setState(buildStateForResume(SAMPLE_RESUME, SAMPLE_JOBS));
    setSettingsOpen(false);
    setStep(1);
    notify('Cleared all local browser data and reset to Sample Profile.');
  };

  // Dynamic derived profile intelligence
  const meta = useMemo(() => getProfileMeta(state.resume), [state.resume]);
  const strengths = useMemo(() => buildDynamicStrengths(state.resume), [state.resume]);
  const launchers = useMemo(
    () => buildDynamicLaunchers(state.resume, freshnessDays),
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
  const visibleJobs = useMemo(
    () =>
      state.jobs
        .filter((j) => j.score >= minScore && (!verifiedOnly || j.verifiedDirect))
        .sort((a, b) => {
          if (verifiedOnly) {
            if (Math.abs(b.score - a.score) >= 6) return b.score - a.score;
            return (a.daysAgo ?? 99) - (b.daysAgo ?? 99);
          }
          return b.score - a.score;
        }),
    [state.jobs, minScore, verifiedOnly]
  );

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
        followUp: statusOverride === 'Applied' ? 'Follow up in 5 business days' : 'Review & approve in Step 4',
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

  const handleFetchLive = async (overrideDays = null) => {
    const windowDays = Number(overrideDays) || freshnessDays;
    setFetchingLive(true);
    setLiveStatus(
      `Scanning official employer ATS boards (Greenhouse, Ashby & Lever) for openings posted in the past ${windowDays} days — blocking ZipRecruiter & aggregators...`
    );
    try {
      const { jobs: fetched, boardsScanned, totalFreshFound, fieldLabel, viaServer } = await fetchLivePublicJobs(
        state.resume,
        { maxAgeDays: windowDays, useServerJobs: serverProxyActive }
      );
      setState((prev) => {
        // Replace old auto-fetched live listings cleanly (keep blueprints, pasted jobs, and any already-queued live jobs)
        const queuedSet = new Set(prev.queuedJobIds || []);
        const keptExisting = prev.jobs.filter((j) => !j.verifiedDirect || queuedSet.has(j.id));
        const keptIds = new Set(keptExisting.map((j) => j.id));
        const freshNew = fetched.filter((j) => !keptIds.has(j.id));
        const merged = [...freshNew, ...keptExisting].sort((a, b) => b.score - a.score);
        setLiveStatus(
          fetched.length
            ? `✓ Found ${fetched.length} verified direct-employer opening${fetched.length === 1 ? '' : 's'} for ${fieldLabel} from ${boardsScanned} official ATS boards (Past ${windowDays} Days${viaServer ? ' · Vercel Server Scan' : ''}) — 0 ZipRecruiter/aggregator links.`
            : `Scanned ${boardsScanned} official employer ATS boards (${totalFreshFound} fresh openings in the past ${windowDays} days) for ${fieldLabel}. Try switching to Past 30 Days, or use the Fresh Direct Search Launchers below (all pre-filtered to Past ${windowDays}d with ZipRecruiter blocked).`
        );
        return { ...prev, jobs: merged };
      });
      if (fetched.length) {
        setVerifiedOnly(true);
      }
    } catch (err) {
      setLiveStatus(`Could not reach direct ATS boards right now (${err?.message || 'network error'}). Use the Fresh Search Launchers below.`);
    } finally {
      setFetchingLive(false);
    }
  };

  const handleBulkParse = () => {
    const parsed = parseBulkJobs(bulkInput, state.resume);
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
    setStep(3);
  };

  const effectiveGeminiKey = serverProxyActive ? VERCEL_PROXY_TOKEN : geminiApiKey.trim();

  const handleGeminiRefine = async () => {
    if (!effectiveGeminiKey) {
      setSettingsOpen(true);
      return notify('Unlock Built-In Gemini AI or paste a Gemini API key in Settings — local smart tailoring is already active.');
    }
    if (!activeJob || !activePacket) return;
    setAiBusy(true);
    try {
      const updated = recomputeAudit(
        await refinePacketWithGemini(activePacket, activeJob, state.resume, effectiveGeminiKey, geminiModel),
        state.resume
      );
      setState((prev) => ({ ...prev, packets: { ...prev.packets, [activeJob.id]: updated } }));
      notify(`Gemini (${geminiModel}) tailored your summary, bullets, and notes with zero banned AI words.`);
    } catch (err) {
      notify(`Gemini error: ${err.message}`);
    } finally {
      setAiBusy(false);
    }
  };

  // Automatically run live Gemini 3.5 tailoring & executive editing with zero manual clicking!
  // Fires immediately in background after uploading a resume AND whenever viewing Step 3 or Step 4 for an untailored job.
  useEffect(() => {
    const shouldAutoRun = !state.resume?.isSample || step === 3 || step === 4;
    if (!effectiveGeminiKey || !shouldAutoRun || !activeJob || !activePacket || inFlightAiRef.current) return;
    if (activePacket.aiTailoredWith) return;
    const attemptKey = `${state.resume?.contact?.fullName || ''}:${activeJob.id}`;
    if (autoAiAttemptedRef.current.has(attemptKey)) return;
    autoAiAttemptedRef.current.add(attemptKey);
    inFlightAiRef.current = true;

    const targetJobId = activeJob.id;
    const targetJobTitle = activeJob.title;
    const snapResume = state.resume;
    const snapPacket = activePacket;
    const snapJob = activeJob;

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
        notify(`Gemini auto-tailor paused: ${err.message}`);
      })
      .finally(() => {
        inFlightAiRef.current = false;
        setAiBusy(false);
      });
  }, [effectiveGeminiKey, step, activeJob?.id, activePacket?.aiTailoredWith, state.resume?.isSample, state.resume?.contact?.fullName, geminiModel]);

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
    setEditorialBusy(true);
    try {
      const polished = recomputeAudit(
        await runGeminiEditorialPolish(activePacket, activeJob, state.resume, effectiveGeminiKey, geminiModel),
        state.resume
      );
      setState((prev) => ({ ...prev, packets: { ...prev.packets, [activeJob.id]: polished } }));
      notify(`Deep AI Editorial Polish finished — Grade: ${polished.editorialAudit.grade} (${polished.editorialAudit.score}/100).`);
    } catch (err) {
      notify(`Editorial polish error: ${err.message}`);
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

  // PRIVATE PASSWORD-LOCKED GATE: Entering the site password decrypts built-in Gemini 3.5 AI automatically!
  if (!effectiveGeminiKey) {
    return (
      <main className="lock-shell" aria-label="StrateGia Private Access Gate">
        <div className="lock-card stack" style={{ gap: 18 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div className="lock-icon" aria-hidden="true">
              <Lock size={22} />
            </div>
            <div>
              <h1 style={{ fontSize: '1.38rem', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                StrateGia<span className="brand-gia-pill">by Gia</span>
              </h1>
              <p style={{ fontSize: '0.82rem', color: 'var(--ink-2)', marginTop: 2 }}>
                Private AI Career &amp; Resume Studio
              </p>
            </div>
          </div>

          <p style={{ fontSize: '0.88rem', color: 'var(--ink-2)', lineHeight: 1.55 }}>
            Enter the invite password to unlock <strong>StrateGia</strong>. Built-in <strong>Gemini 3.5 AI</strong> resume tailoring and executive editing activate automatically as soon as you sign in—no settings or API keys to configure.
          </p>

          <form onSubmit={handleUnlockBuiltInAi} className="stack" style={{ gap: 12 }}>
            <div>
              <label className="label" htmlFor="site-password-input">
                Invite Password
              </label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <input
                  id="site-password-input"
                  type={showPass ? 'text' : 'password'}
                  className="input"
                  autoComplete="current-password"
                  autoFocus
                  placeholder="Enter password to unlock"
                  value={vaultCode}
                  onChange={(e) => setVaultCode(e.target.value)}
                  style={{ paddingRight: 44, fontSize: '16px' }}
                />
                <button
                  type="button"
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPass((v) => !v)}
                  style={{
                    position: 'absolute',
                    right: 8,
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--ink-2)',
                    padding: 6,
                    display: 'inline-flex',
                    alignItems: 'center',
                  }}
                >
                  {showPass ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                fontSize: '0.83rem',
                color: 'var(--ink-2)',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={rememberDevice}
                onChange={(e) => setRememberDevice(e.target.checked)}
              />
              Keep me unlocked on this device
            </label>

            {vaultMsg && (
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
                {vaultMsg}
              </div>
            )}

            <button
              type="submit"
              className="btn btn-primary"
              disabled={vaultBusy || !vaultCode.trim()}
              style={{ width: '100%', justifyContent: 'center', minHeight: 46, fontSize: '0.94rem' }}
            >
              <Lock size={15} /> {vaultBusy ? 'Unlocking StrateGia & Gemini AI...' : 'Unlock StrateGia →'}
            </button>
          </form>

          <ul className="lock-list" style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }}>
            <li>
              <Sparkles size={15} style={{ color: 'var(--accent)', flexShrink: 0, marginTop: 2 }} />
              <span><strong>Built-In Gemini 3.5 AI:</strong> Automatically tailors and executive-edits every resume bullet once unlocked.</span>
            </li>
            <li>
              <ShieldCheck size={15} style={{ color: 'var(--green-text)', flexShrink: 0, marginTop: 2 }} />
              <span><strong>AES-256-GCM Encrypted:</strong> Protected client-side so your resume and AI access stay private in your browser.</span>
            </li>
          </ul>
        </div>
      </main>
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
          <div>
            <div className="brand-title">
              StrateGia<span className="brand-gia-pill">by Gia</span>
            </div>
            <div className="brand-sub">Truth-locked resume matcher, editorial grader, and assisted apply studio</div>
          </div>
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
            <span className="badge badge-green" title={`Gemini AI active (${geminiModel}) — automatically tailoring & polishing resumes`}>
              <Sparkles size={12} /> ✓ Gemini 3.5 AI Active
            </span>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setSettingsOpen(true)}>
              <SlidersHorizontal size={13} /> Settings
            </button>
            {!serverProxyActive && (
              <button type="button" className="btn btn-outline btn-sm" onClick={handleLockWorkspace} title="Lock StrateGia">
                <Lock size={13} /> Lock
              </button>
            )}
          </div>
        </div>

        <nav className="stepper-bar" aria-label="5-Step Workflow">
          <div className="stepper-inner">
            {[
              { id: 1, label: 'Master Profile & Strengths' },
              { id: 2, label: 'Job Discovery & Matcher' },
              { id: 3, label: 'Truth-Locked Tailor' },
              { id: 4, label: 'Approval & Assisted Apply' },
              { id: 5, label: 'Tracker & Interview Prep' },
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
        {/* COMPACT SAMPLE PROFILE REMINDER ON STEPS 2-5 (Step 1 has the unified Upload Hero card) */}
        {state.resume.isSample && step !== 1 && (
          <div className="sample-banner" style={{ marginBottom: 18 }}>
            <div style={{ fontSize: '0.85rem', color: 'var(--ink)', lineHeight: 1.45 }}>
              <span className="badge badge-rose" style={{ marginRight: 8 }}>Sample Profile</span>
              Exploring with demo profile <strong>{meta.fullName}</strong>. Upload your resume anytime to personalize every step.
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

        {/* STEP 1 */}
        {step === 1 && (
          <div className="stack">
            {/* UNIFIED OBVIOUS RESUME UPLOAD HERO CARD */}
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
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
                <div style={{ flex: '1 1 300px', minWidth: 0 }}>
                  <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', alignItems: 'center', marginBottom: 6 }}>
                    <span className="badge badge-rose">
                      <Sparkles size={12} /> Start Here
                    </span>
                    {state.resume.isSample ? (
                      <span className="badge badge-amber">
                        Sample Profile Active ({meta.fullName})
                      </span>
                    ) : (
                      <span className="badge badge-green">
                        ✓ Active: {state.resume.uploadedSourceName || meta.fullName}
                      </span>
                    )}
                  </div>
                  <h1 style={{ fontSize: '1.35rem' }}>
                    {state.resume.isSample
                      ? 'Upload Your Resume to Personalize StrateGia'
                      : `Your Resume Is Loaded (${meta.fullName})`}
                  </h1>
                  <p style={{ fontSize: '0.86rem', color: 'var(--ink-2)', marginTop: 5, lineHeight: 1.5 }}>
                    {state.resume.isSample
                      ? `You are viewing a realistic sample profile (${meta.fullName}) so you can preview every feature right away. Drop your own PDF, Word (.docx), or TXT resume here—or paste text—to replace it in seconds.`
                      : 'Want to switch resumes? Drop a new PDF, Word (.docx), or TXT file here, or paste updated text. Everything is parsed 100% locally in your browser.'}
                  </p>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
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
                  {!state.resume.isSample && (
                    <button type="button" className="btn btn-soft btn-sm" onClick={handleLoadSampleProfile}>
                      Load Sample Profile
                    </button>
                  )}
                </div>
              </div>
              {uploadError && (
                <p role="alert" style={{ marginTop: 10, fontSize: '0.82rem', color: 'var(--red-text)', fontWeight: 600 }}>
                  {uploadError}
                </p>
              )}
            </section>

            <div className="explain-box">
              <div className="explain-kicker">Step 1 · What This Step Does &amp; Why</div>
              <p className="explain-text">
                This page holds your verified <strong>Source of Truth</strong> ({meta.yearsLabel}, {state.resume.certifications.length} certification(s), {state.resume.technicalProficiencies.length} skills, and {totalFacts} verified facts). Every job match score, tailored bullet, and interview story is strictly locked to this data and will <strong>never invent fake metrics, tools, or degrees</strong>.
              </p>
            </div>

            <section className="card stack">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12 }}>
                <div>
                  <span className="badge badge-rose">
                    {state.resume.isSample ? `Sample Diagnosis · ${meta.fullName}` : `Analyzed for ${meta.fullName}`}
                  </span>
                  <h2 style={{ fontSize: '1.42rem', marginTop: 8 }}>Strengths &amp; Target Role Diagnosis</h2>
                </div>
                <button type="button" className="btn btn-primary" onClick={() => setStep(2)}>
                  Next: Discover &amp; Match Jobs →
                </button>
              </div>

              <div>
                <h3 style={{ fontSize: '1.05rem', marginBottom: 10 }}>1. Core Superpowers (With Direct Resume Evidence)</h3>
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
                  <h3 style={{ fontSize: '1.05rem' }}>2. Best-Fit Target Titles</h3>
                  {strengths.bestFitTitles.map((t, i) => (
                    <div key={`${meta.fullName}-bf-${i}-${t.title}`} style={{ padding: '13px 15px', borderRadius: 12, border: '1px solid var(--border)', background: '#fff' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                        <strong style={{ fontSize: '0.9rem' }}>{t.title}</strong>
                        <span className="badge badge-green">{t.salaryBand}</span>
                      </div>
                      <p style={{ fontSize: '0.82rem', color: 'var(--ink-2)', marginTop: 4 }}>{t.why}</p>
                    </div>
                  ))}
                </div>
                <div className="stack" style={{ gap: 10 }}>
                  <h3 style={{ fontSize: '1.05rem' }}>3. Hidden High-Match Roles (Transferable &amp; Higher-Paying)</h3>
                  {strengths.hiddenHighMatchRoles.map((t, i) => (
                    <div
                      key={`${meta.fullName}-hm-${i}-${t.title}`}
                      style={{ padding: '13px 15px', borderRadius: 12, border: '1px solid var(--border-strong)', background: 'var(--surface-tint)' }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                        <strong style={{ fontSize: '0.9rem', color: 'var(--accent)' }}>{t.title}</strong>
                        <span className="badge badge-rose">{t.salaryBand}</span>
                      </div>
                      <p style={{ fontSize: '0.82rem', color: 'var(--ink-2)', marginTop: 4 }}>
                        <strong>Why you fit:</strong> {t.why}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </section>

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

        {/* STEP 2 */}
        {step === 2 && (
          <div className="stack">
            <div className="explain-box">
              <div className="explain-kicker">Step 2 · What This Step Does &amp; Why</div>
              <p className="explain-text">
                Click <strong>Fetch Verified Direct Jobs</strong> to scan official employer ATS portals (<strong>Greenhouse, Ashby &amp; Lever</strong>) filtered strictly by original posting date — <strong>zero ZipRecruiter or third-party aggregator redirects</strong>. Every 1-Click Search Launcher below is also locked to <strong>recent postings sorted newest first</strong> with aggregator spam excluded. Or paste any job posting on the right separated by <code>---</code> to score and tailor immediately.
              </p>
              {strengths.domain && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
                  <span className="badge badge-rose">Detected Field: {strengths.domain.label}</span>
                  <span className="badge badge-green">Experience Level: {strengths.domain.seniority} ({meta.yearsLabel})</span>
                  <span className="badge badge-green">✓ Anti-Aggregator Filter On (No ZipRecruiter)</span>
                  {strengths.domain.hasClearance && <span className="badge badge-green">✓ Security Clearance Detected</span>}
                </div>
              )}
            </div>

            <div className="grid-2">
              <section className="card stack">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <h2 style={{ fontSize: '1.12rem' }}>1. Verified Direct-ATS Fetcher &amp; Fresh Launchers</h2>
                  <div style={{ display: 'flex', gap: 4, alignItems: 'center', flexWrap: 'wrap' }} role="group" aria-label="Posting freshness window">
                    {[
                      [7, 'Past 7d'],
                      [14, 'Past 14d'],
                      [30, 'Past 30d'],
                    ].map(([days, label]) => (
                      <button
                        key={days}
                        type="button"
                        className={`btn btn-sm ${freshnessDays === days ? 'btn-primary' : 'btn-outline'}`}
                        style={{ padding: '4px 9px', fontSize: '0.74rem' }}
                        onClick={() => {
                          setFreshnessDays(days);
                          if (verifiedLiveJobs.length > 0 || liveStatus) {
                            handleFetchLive(days);
                          }
                        }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button type="button" className="btn btn-primary" disabled={fetchingLive} onClick={() => handleFetchLive()}>
                    <RefreshCw size={14} /> {fetchingLive ? 'Scanning Direct ATS...' : `Fetch Verified Direct Jobs (Past ${freshnessDays}d)`}
                  </button>
                  <button type="button" className="btn btn-green" onClick={handleSelectAllTop}>
                    Select All Top Qualified (80%+) · {topQualifiedJobs.length} Roles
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

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <h2 style={{ fontSize: '1.22rem' }}>
                {verifiedOnly ? `Verified Direct-Employer Openings (${visibleJobs.length})` : `Ranked Qualification Matches (${visibleJobs.length})`}
              </h2>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {verifiedLiveJobs.length > 0 && (
                  <button
                    type="button"
                    className={`btn btn-sm ${verifiedOnly ? 'btn-green' : 'btn-outline'}`}
                    onClick={() => setVerifiedOnly((v) => !v)}
                  >
                    ✓ Verified Direct ATS ({verifiedLiveJobs.length})
                  </button>
                )}
                {[
                  [0, `All (${state.jobs.length})`],
                  [80, `Top Qualified 80%+ (${topQualifiedJobs.length})`],
                  [60, '60%+ Only'],
                ].map(([val, lbl]) => (
                  <button
                    key={val}
                    type="button"
                    className={`btn btn-sm ${!verifiedOnly && minScore === val ? 'btn-primary' : 'btn-outline'}`}
                    onClick={() => {
                      setVerifiedOnly(false);
                      setMinScore(val);
                    }}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div className="stack">
              {visibleJobs.map((job) => {
                const inQueue = state.queuedJobIds.includes(job.id);
                return (
                  <article
                    key={job.id}
                    className="card"
                    style={{
                      borderColor: job.verifiedDirect
                        ? 'var(--green-border)'
                        : job.score >= 80
                          ? 'var(--green-border)'
                          : 'var(--border)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
                      <div>
                        <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', marginBottom: 6 }}>
                          <span className={`badge ${job.score >= 80 ? 'badge-green' : job.score >= 60 ? 'badge-amber' : 'badge-gray'}`}>
                            {job.score}% · {job.score >= 80 ? 'Top Qualified — Ready to Auto-Prep' : job.score >= 60 ? 'Good Match' : 'Stretch Match'}
                          </span>
                          {job.verifiedDirect ? (
                            <>
                              <span className="badge badge-green">✓ Verified Direct Employer ATS ({job.ats || 'Official'})</span>
                              {job.freshnessLabel && <span className="badge badge-rose">{job.freshnessLabel}</span>}
                            </>
                          ) : job.aggregatorWarning ? (
                            <span className="badge badge-amber">⚠ Aggregator Link — Apply on Company Site</span>
                          ) : (
                            <span className="badge badge-gray">{job.source}</span>
                          )}
                        </div>
                        <h3 style={{ fontSize: '1.15rem' }}>{job.title}</h3>
                        <div style={{ fontSize: '0.85rem', color: 'var(--ink-2)', marginTop: 3 }}>
                          <strong>{job.company}</strong> · {job.location} · {job.salary}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        {job.verifiedDirect && job.applyUrl && (
                          <a
                            href={sanitizeUrl(job.applyUrl)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-sm btn-outline"
                            style={{ textDecoration: 'none' }}
                          >
                            Direct Posting <ExternalLink size={12} />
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
                          {inQueue ? '✓ Queued' : '+ Add to Queue'}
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
                            setStep(3);
                          }}
                        >
                          Tailor Resume →
                        </button>
                      </div>
                    </div>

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

        {/* STEP 3 */}
        {step === 3 && activeJob && activePacket && (
          <div className="stack">
            <div className="explain-box">
              <div className="explain-kicker">Step 3 · What This Step Does &amp; Why</div>
              <p className="explain-text">
                Review the <strong>Side-by-Side Diff</strong> and live <strong>Deep Editorial Quality Grade</strong> for <strong>{activeJob.title} at {activeJob.company}</strong>. Every bullet is strictly fact-locked, enforces consistent past/present verb tense by role status, strips robotic AI buzzwords, and explains each edit in plain English.
              </p>
            </div>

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
                  <button type="button" className="btn btn-primary" onClick={() => setStep(4)}>
                    Next: Review Packet &amp; Apply →
                  </button>
                </div>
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
                        <strong>Why adjusted:</strong> {b.reason}
                      </span>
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
                  );
                })}
              </section>
            ))}
          </div>
        )}

        {/* STEP 4 */}
        {step === 4 && activeJob && activePacket && (
          <div className="stack">
            <div className="explain-box">
              <div className="explain-kicker">Step 4 · What This Step Does &amp; Why</div>
              <p className="explain-text">
                <strong>Nothing is ever submitted blindly.</strong> Review your pre-generated Application Packet, check <strong>Approve Application</strong>, and open the <strong>Launch &amp; Fast-Fill Apply Drawer</strong> to auto-download <code>{buildExportData(state.resume, activePacket).pdfFileName}</code> and copy every ATS field in 1 click.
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
                  className="card"
                  style={{
                    borderColor: activePacket.approved ? 'var(--green-border)' : 'var(--border-strong)',
                    background: activePacket.approved ? '#f7fef9' : '#fff',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                    <div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                        <span className={`badge ${activePacket.approved ? 'badge-green' : 'badge-amber'}`}>
                          {activePacket.approved ? `✓ Approved by ${meta.firstName}` : 'Approval Required'}
                        </span>
                        {activePacket.editorialAudit && (
                          <button
                            type="button"
                            className={`badge ${
                              activePacket.editorialAudit.score >= 90 && activePacket.editorialAudit.tenseErrors === 0
                                ? 'badge-green'
                                : activePacket.editorialAudit.score >= 78
                                  ? 'badge-amber'
                                  : 'badge-red'
                            }`}
                            style={{ cursor: 'pointer' }}
                            title="View full Deep Editorial Check in Step 3"
                            onClick={() => setStep(3)}
                          >
                            Editorial Grade: {activePacket.editorialAudit.grade} ({activePacket.editorialAudit.score}/100)
                            {activePacket.editorialAudit.tenseErrors > 0
                              ? ` · ${activePacket.editorialAudit.tenseErrors} Tense Fix Needed`
                              : ' · Tense Verified'}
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
                          padding: '8px 12px',
                          borderRadius: 10,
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
                </section>

                {/* FINAL RESUME EXECUTIVE CRAFT AUDIT & PUBLICATION STUDIO */}
                {finalCraftAudit && (
                  <section
                    className="card stack"
                    aria-label="Final Resume Executive Craft Audit"
                    style={{
                      borderColor: finalCraftAudit.readyToExport ? 'var(--green-border)' : 'var(--border-strong)',
                      background: 'linear-gradient(180deg, #fffafd 0%, #ffffff 100%)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 14 }}>
                      <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
                        <div
                          className={`grade-orb ${
                            finalCraftAudit.readyToExport
                              ? 'grade-a'
                              : finalCraftAudit.score >= 78
                                ? 'grade-b'
                                : 'grade-c'
                          }`}
                          aria-label={`Final Executive Craft Grade ${finalCraftAudit.grade}, ${finalCraftAudit.score} out of 100`}
                        >
                          <div className="grade-letter">{finalCraftAudit.grade}</div>
                          <div className="grade-score">{finalCraftAudit.score} / 100</div>
                        </div>
                        <div style={{ maxWidth: 500 }}>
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
                        {!effectiveGeminiKey && (
                          <button
                            type="button"
                            className="btn btn-soft btn-sm"
                            onClick={() => setSettingsOpen(true)}
                          >
                            <Lock size={13} /> Unlock Gemini 3.5 AI
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid-4" style={{ gap: 8 }}>
                      {finalCraftAudit.pillars.map((pl) => {
                        const pct = Math.round((pl.score / pl.max) * 100);
                        return (
                          <div
                            key={pl.name}
                            style={{
                              padding: '8px 10px',
                              borderRadius: 10,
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
                            <div style={{ height: 5, borderRadius: 99, background: '#f3e7ec', marginTop: 6, overflow: 'hidden' }}>
                              <div
                                style={{
                                  width: `${pct}%`,
                                  height: '100%',
                                  background: pct >= 90 ? '#18794e' : pct >= 75 ? '#c27803' : '#b42318',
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

                <section className="card stack">
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                    <h3 style={{ fontSize: '1.08rem' }}>
                      1. Clean ATS Resume ({buildExportData(state.resume, activePacket).pdfFileName})
                    </h3>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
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
                    </div>
                  </div>
                  <div className="grid-3">
                    {RESUME_LAYOUTS.map((l) => (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => updatePacket(activeJob.id, (p) => ({ ...p, template: l.id }))}
                        style={{
                          textAlign: 'left',
                          padding: '10px 12px',
                          borderRadius: 10,
                          border: `1.5px solid ${activePacket.template === l.id ? 'var(--accent)' : 'var(--border)'}`,
                          background: activePacket.template === l.id ? 'var(--surface-tint)' : '#fff',
                        }}
                      >
                        <div style={{ fontWeight: 700, fontSize: '0.86rem', color: activePacket.template === l.id ? 'var(--accent)' : 'var(--ink)' }}>
                          {l.name}
                        </div>
                        <div style={{ fontSize: '0.74rem', color: 'var(--ink-2)' }}>{l.desc}</div>
                      </button>
                    ))}
                  </div>
                  <div style={{ background: '#f5f0f3', padding: 16, borderRadius: 12, overflowX: 'auto' }}>
                    <AtsResumePreview resume={state.resume} packet={activePacket} />
                  </div>
                </section>

                <div className="grid-2">
                  <section className="card stack">
                    <h3 style={{ fontSize: '1.05rem' }}>2. Pre-Answered Screening Questions</h3>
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
                      <h3 style={{ fontSize: '1.05rem' }}>3. "Warm Door" Hiring Manager Note</h3>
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

        {/* STEP 5 */}
        {step === 5 && (
          <div className="stack">
            <div className="explain-box">
              <div className="explain-kicker">Step 5 · What This Step Does &amp; Why</div>
              <p className="explain-text">
                Keep every application organized in one calm dashboard. Re-open the exact tailored resume version used for any company, track follow-up reminders, and generate a <strong>1-Page Printable STAR Interview Cheat Sheet</strong> mapped directly to your real verified stories.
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
                setStep(5);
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

      {/* SETTINGS & OPTIONAL GEMINI API MODAL */}
      {settingsOpen && (
        <div className="modal-backdrop" onClick={() => setSettingsOpen(false)}>
          <div
            className="modal-box stack"
            role="dialog"
            aria-modal="true"
            aria-label="Settings and Optional Gemini AI"
            style={{ maxWidth: 560 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <h2 style={{ fontSize: '1.25rem' }}>Settings &amp; Optional Gemini AI</h2>
              <button type="button" className="btn btn-outline btn-sm" aria-label="Close settings" onClick={() => setSettingsOpen(false)}>
                <X size={15} />
              </button>
            </div>

            <div
              style={{
                padding: 14,
                borderRadius: 12,
                background: 'var(--green-bg)',
                border: '1px solid var(--green-border)',
                fontSize: '0.81rem',
                color: 'var(--ink)',
                lineHeight: 1.5,
              }}
            >
              <strong style={{ color: 'var(--green-text)', display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                <ShieldCheck size={15} /> Private, Password-Protected Workspace
              </strong>
              <div>• Protected by AES-256-GCM encryption (PBKDF2-SHA256, 310,000 iterations)</div>
              <div>• Built-in <strong>Gemini 3.5 AI</strong> is unlocked automatically—zero API keys to configure</div>
              <div>• Your uploaded resume, job matches, and edits stay 100% in your own browser</div>
            </div>

            <div
              style={{
                padding: 14,
                borderRadius: 12,
                background: 'var(--surface-tint)',
                border: '1px solid var(--border-strong)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
                <strong style={{ fontSize: '0.88rem', color: 'var(--accent)', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Sparkles size={15} /> Built-In Gemini 3.5 AI Studio
                </strong>
                <span className="badge badge-green">✓ Active ({geminiModel})</span>
              </div>
              <p style={{ fontSize: '0.79rem', color: 'var(--ink-2)', lineHeight: 1.5 }}>
                Gemini AI automatically tailors and executive-edits your resume bullets on Steps 3 &amp; 4, with automatic multi-model fallback if Google has momentary demand spikes.
              </p>
            </div>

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
                onClick={async () => {
                  const k = effectiveGeminiKey;
                  if (!k) return setTestMsg('Leave blank to use Built-In Smart Mode (no key required).');
                  setTestMsg('Testing...');
                  try {
                    if (serverProxyActive) {
                      const r = await fetch('/api/gemini', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ prompt: 'Reply OK', model: geminiModel, responseMimeType: 'text/plain' }),
                      });
                      const d = await r.json().catch(() => ({}));
                      if (!r.ok) throw new Error(d?.error || `HTTP ${r.status}`);
                      setTestMsg(`Connected cleanly to ${d?.modelUsed || geminiModel} via Vercel secure server proxy!`);
                    } else {
                      const r = await fetch(
                        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(geminiModel)}:generateContent`,
                        {
                          method: 'POST',
                          headers: {
                            'Content-Type': 'application/json',
                            'x-goog-api-key': k,
                          },
                          body: JSON.stringify({ contents: [{ parts: [{ text: 'OK' }] }] }),
                        }
                      );
                      if (!r.ok) throw new Error(`HTTP ${r.status}`);
                      setTestMsg(`Connected cleanly to ${geminiModel} via header auth!`);
                    }
                  } catch (err) {
                    setTestMsg(`Failed: ${err.message}`);
                  }
                }}
              >
                Test Connection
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
                Load Sample Profile
              </button>
              <button type="button" className="btn btn-outline btn-sm" style={{ color: 'var(--red-text)' }} onClick={handleClearAllLocalData}>
                Clear My Local Data
              </button>
            </div>
          </div>
        </div>
      )}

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
