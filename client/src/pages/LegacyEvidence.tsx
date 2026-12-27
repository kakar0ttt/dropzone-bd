import { FormEvent, useMemo, useState } from "react";
import { createWorker } from "tesseract.js";
import { ArrowRight, CheckCircle2, FileImage, Facebook, ShieldCheck, Upload, UserRoundCheck } from "lucide-react";
import { useAuth } from "@/_core/hooks/useAuth";
import { startLogin } from "@/const";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Link } from "wouter";
import { NavShell } from "./Platform";
import "./LegacyEvidenceChecklist.css";

function numberFrom(text: string, patterns: RegExp[]) {
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match?.[1]) return String(Number(match[1].replace(/,/g, "")));
  }
  return "";
}

async function fileBase64(file: File) {
  const dataUrl = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = reject; reader.readAsDataURL(file); });
  return dataUrl.split(",")[1] ?? "";
}

export default function LegacyEvidencePage() {
  const { isAuthenticated, user } = useAuth();
  const [file, setFile] = useState<File | null>(null);
  const [ocrText, setOcrText] = useState("");
  const [reading, setReading] = useState(false);
  const [form, setForm] = useState({ label: "", type: "Match Result", kills: "", damage: "", assists: "", placement: "", survival: "" });
  const legacy = trpc.playerEvidence.legacyStatus.useQuery(undefined, { enabled: isAuthenticated, retry: false });
  const mine = trpc.playerEvidence.listMine.useQuery(undefined, { enabled: isAuthenticated && Boolean(legacy.data?.player), retry: false });
  const evidenceRankings = trpc.playerEvidence.rankings.useQuery();
  const reviewQueue = trpc.playerEvidence.reviewQueue.useQuery(undefined, { enabled: user?.role === "admin", retry: false });
  const utils = trpc.useUtils();
  const submit = trpc.playerEvidence.submit.useMutation({ onSuccess: async () => { toast.success("Screenshot evidence submitted for review."); setFile(null); setOcrText(""); setForm({ label: "", type: "Match Result", kills: "", damage: "", assists: "", placement: "", survival: "" }); await utils.playerEvidence.listMine.invalidate(); }, onError: error => toast.error(error.message) });
  const review = trpc.playerEvidence.review.useMutation({ onSuccess: async () => { toast.success("Evidence decision saved. Rankings refresh from accepted records."); await Promise.all([utils.playerEvidence.reviewQueue.invalidate(), utils.playerEvidence.rankings.invalidate(), utils.playerEvidence.listMine.invalidate()]); }, onError: error => toast.error(error.message) });
  const hasPlayerProfile = Boolean(legacy.data?.player);
  const canSubmit = Boolean(file && hasPlayerProfile && legacy.data?.legacy);
  const evidenceChecks = [
    { label: "Player profile is ready", done: hasPlayerProfile },
    { label: "Facebook legacy is connected", done: Boolean(legacy.data?.legacy) },
    { label: "A supported screenshot is selected", done: Boolean(file) },
    { label: "Match label and result fields have been checked", done: Boolean(form.label.trim() && (form.kills || form.damage || form.assists || form.placement || form.survival)) },
  ];
  const ranked = useMemo(() => evidenceRankings.data ?? [], [evidenceRankings.data]);

  const runLocalOcr = async () => {
    if (!file) return toast.error("Choose a screenshot first.");
    setReading(true);
    try {
      const worker = await createWorker("eng");
      const { data } = await worker.recognize(file);
      await worker.terminate();
      const text = data.text ?? "";
      setOcrText(text);
      setForm(current => ({ ...current, kills: numberFrom(text, [/kills?\s*[:\-]?\s*(\d+)/i]), damage: numberFrom(text, [/damage\s*[:\-]?\s*([\d,]+)/i]), assists: numberFrom(text, [/assists?\s*[:\-]?\s*(\d+)/i]), placement: numberFrom(text, [/(?:placement|rank)\s*[:#\-]?\s*(\d+)/i, /#\s*(\d+)/]), survival: numberFrom(text, [/survival\s*[:\-]?\s*(\d+)/i]) }));
      toast.success("Text read locally. Confirm every field before submission.");
    } catch {
      toast.error("Local text reading could not complete. Enter the values manually and submit the screenshot for review.");
    } finally { setReading(false); }
  };

  const submitEvidence = async (event: FormEvent) => {
    event.preventDefault();
    if (!file) return toast.error("Choose a PNG, JPG, or WebP screenshot.");
    if (!legacy.data?.legacy) return toast.error("Connect Facebook and claim your player legacy before submitting evidence.");
    const base64 = await fileBase64(file);
    submit.mutate({ fileName: file.name, contentType: file.type as "image/jpeg" | "image/png" | "image/webp", base64, evidenceType: form.type as "Match Result" | "Scoreboard" | "Profile Stats" | "Other", matchLabel: form.label || undefined, kills: Number(form.kills || 0), damage: Number(form.damage || 0), assists: Number(form.assists || 0), placement: form.placement ? Number(form.placement) : undefined, survivalSeconds: Number(form.survival || 0), extractionRawText: ocrText || undefined });
  };

  if (!isAuthenticated) return <NavShell><section className="container directory-section"><div className="workspace-empty public-empty"><span className="eyebrow">PLAYER LEGACY</span><h2>Sign in to claim your legacy and submit screenshot evidence.</h2><p>Your Facebook-linked legacy remains one account to one player record. Rankings only use accepted evidence.</p><button className="gold-button" onClick={() => startLogin()}>SIGN IN <ArrowRight size={16}/></button></div></section></NavShell>;
  return <NavShell><section className="legacy-hero"><div className="container"><span className="eyebrow"><ShieldCheck size={14}/> PLAYER LEGACY & EVIDENCE</span><h1>Verified identity.<br/><span>Traceable ranking.</span></h1><p>Connect a Facebook account once to claim one player legacy. Upload match screenshots, read text locally at no service cost, confirm the values, and let review decide whether evidence enters the ranking.</p></div></section><section className="container legacy-grid"><main><section className="legacy-card"><div><span className="eyebrow">STEP 01 · IDENTITY CLAIM</span><h2>One Facebook account, one player legacy.</h2><p>Facebook Login gives the platform an app-scoped identifier. It links to your player profile once and cannot be self-transferred to another player record.</p></div>{legacy.isError && <div className="legacy-warning"><UserRoundCheck size={18}/><span>Create your player profile in the dedicated Player Profile workspace before claiming a legacy.</span></div>}{legacy.data?.legacy ? <div className="legacy-state accepted"><CheckCircle2 size={20}/><div><b>{legacy.data.legacy.status}</b><span>Legacy claimed {new Date(legacy.data.legacy.claimedAt).toLocaleDateString()}.</span></div></div> : hasPlayerProfile ? <a href={legacy.data?.facebookConnectUrl ?? "/api/facebook/login"} className="gold-button"><Facebook size={16}/> CONNECT FACEBOOK <ArrowRight size={16}/></a> : <Link href="/dashboard/player" className="gold-button"><UserRoundCheck size={16}/> CREATE PLAYER PROFILE <ArrowRight size={16}/></Link>}</section><section className="legacy-card evidence-card"><div><span className="eyebrow">STEP 02 · SCREENSHOT EVIDENCE</span><h2>Submit a score record.</h2><p>Local OCR is optional and only helps prefill this form. You must confirm the result fields; uploaded evidence is hash-checked to prevent duplicate screenshots.</p></div><div className="evidence-checklist" aria-label="Evidence submission checklist">{evidenceChecks.map(item => <span className={item.done ? "complete" : ""} key={item.label}>{item.done ? <CheckCircle2 size={14}/> : <ShieldCheck size={14}/>} {item.label}</span>)}</div><form className="evidence-form" onSubmit={submitEvidence}><label>SCREENSHOT<input required type="file" accept="image/png,image/jpeg,image/webp" onChange={event => setFile(event.target.files?.[0] ?? null)}/></label><div className="evidence-file-line"><FileImage size={16}/><span>{file ? `${file.name} · ${(file.size / 1024 / 1024).toFixed(2)} MB` : "PNG, JPG, or WebP up to 5 MB"}</span><button type="button" className="ghost-button small" onClick={runLocalOcr} disabled={!file || reading}>{reading ? "READING..." : "READ LOCALLY"}</button></div><label>MATCH / LOBBY LABEL<input value={form.label} onChange={event => setForm({ ...form, label: event.target.value })} placeholder="e.g. Friday Night Scrim · Lobby B"/></label><label>EVIDENCE TYPE<select value={form.type} onChange={event => setForm({ ...form, type: event.target.value })}><option>Match Result</option><option>Scoreboard</option><option>Profile Stats</option><option>Other</option></select></label><label>KILLS<input type="number" min="0" value={form.kills} onChange={event => setForm({ ...form, kills: event.target.value })}/></label><label>DAMAGE<input type="number" min="0" value={form.damage} onChange={event => setForm({ ...form, damage: event.target.value })}/></label><label>ASSISTS<input type="number" min="0" value={form.assists} onChange={event => setForm({ ...form, assists: event.target.value })}/></label><label>PLACEMENT<input type="number" min="1" value={form.placement} onChange={event => setForm({ ...form, placement: event.target.value })}/></label><label>SURVIVAL (SECONDS)<input type="number" min="0" value={form.survival} onChange={event => setForm({ ...form, survival: event.target.value })}/></label>{ocrText && <label className="full">LOCAL OCR TEXT<textarea value={ocrText} onChange={event => setOcrText(event.target.value)} /></label>}<button className="gold-button" type="submit" disabled={!canSubmit || submit.isPending}><Upload size={16}/>{submit.isPending ? "SUBMITTING..." : "SUBMIT FOR REVIEW"}</button></form></section><section className="legacy-card"><span className="eyebrow">YOUR EVIDENCE</span><h2>Review history</h2><div className="evidence-history">{mine.data?.length ? mine.data.map(item => <div key={item.id}><span className={`evidence-status ${item.extractionStatus.toLowerCase().replaceAll(" ", "-")}`}>{item.extractionStatus}</span><b>{item.matchLabel ?? item.evidenceType}</b><small>{item.extractedKills} K · {item.extractedDamage} DMG · {item.extractedAssists} A · {item.extractedPlacement ? `#${item.extractedPlacement}` : "No placement"}</small></div>) : <p>No screenshot evidence submitted yet.</p>}</div></section></main><aside><section className="ranking-evidence-card"><span className="eyebrow">EVIDENCE RANKING</span><h2>Accepted records only</h2><p className="sample-warning">Every displayed rating uses accepted screenshot evidence only. Sample size is the accepted screenshot count, not a claim of total matches played.</p>{ranked.length ? <div className="evidence-ranking-list">{ranked.slice(0, 8).map(item => <div key={item.playerId}><span>#{item.rank}</span><b>{item.playerName}</b><strong>{item.score}</strong><small>{item.acceptedScreenshots} accepted screenshots · {item.kills} kills</small></div>)}</div> : <div className="empty-copy">No accepted screenshot records yet. The ranking begins after the first review decisions.</div>}</section><section className="anti-fraud-card"><span className="eyebrow">WHY IT STAYS TRUSTWORTHY</span><ul><li>One Facebook app-scoped ID can claim one player legacy.</li><li>Exact duplicate screenshots are blocked by a file fingerprint.</li><li>Only administrator-accepted evidence affects rankings.</li><li>Every score shows its accepted-evidence sample size.</li></ul></section></aside></section>{user?.role === "admin" && <section className="container review-queue"><span className="eyebrow">ADMINISTRATOR REVIEW QUEUE</span><h2>Accept, reject, or flag duplicated evidence.</h2><div className="review-queue-grid">{reviewQueue.data?.length ? reviewQueue.data.map(item => <article key={item.id}><img src={item.screenshotUrl} alt={`Evidence submitted by ${item.playerName ?? "player"}`}/><div><span>{item.status} · {Number(item.confidence)}% confidence</span><h3>{item.playerName}</h3><p>{item.matchLabel ?? item.evidenceType} · {item.kills} K / {item.damage} DMG / {item.assists} A</p><div className="review-actions"><button onClick={() => review.mutate({ evidenceId: item.id, status: "Accepted", note: "Evidence reviewed and accepted." })}>ACCEPT</button><button onClick={() => review.mutate({ evidenceId: item.id, status: "Rejected", note: "Evidence does not support the stated result." })}>REJECT</button><button onClick={() => review.mutate({ evidenceId: item.id, status: "Duplicate", note: "Duplicate or reused evidence." })}>DUPLICATE</button></div></div></article>) : <p className="empty-copy">No evidence is waiting for review.</p>}</div></section>}</NavShell>;
}

export function LegacyRecoveryPage() {
  const { isAuthenticated, user } = useAuth();
  const [reason, setReason] = useState("");
  const legacy = trpc.playerEvidence.legacyStatus.useQuery(undefined, { enabled: isAuthenticated, retry: false });
  const queue = trpc.playerEvidence.legacyRecoveryQueue.useQuery(undefined, { enabled: user?.role === "admin", retry: false });
  const utils = trpc.useUtils();
  const request = trpc.playerEvidence.requestLegacyRecovery.useMutation({ onSuccess: async () => { toast.success("Recovery request submitted. Ranking eligibility is paused until an administrator decides it."); setReason(""); await utils.playerEvidence.legacyStatus.invalidate(); }, onError: error => toast.error(error.message) });
  const decide = trpc.playerEvidence.decideLegacyRecovery.useMutation({ onSuccess: async () => { toast.success("Legacy recovery decision saved."); await Promise.all([utils.playerEvidence.legacyRecoveryQueue.invalidate(), utils.playerEvidence.legacyStatus.invalidate(), utils.playerEvidence.rankings.invalidate()]); }, onError: error => toast.error(error.message) });
  if (!isAuthenticated) return <NavShell><section className="container directory-section"><div className="workspace-empty public-empty"><span className="eyebrow">LEGACY EXCEPTION</span><h2>Sign in to request a legacy recovery review.</h2><button className="gold-button" onClick={() => startLogin()}>SIGN IN <ArrowRight size={16}/></button></div></section></NavShell>;
  return <NavShell><section className="legacy-hero"><div className="container"><span className="eyebrow"><ShieldCheck size={14}/> ACCOUNT EXCEPTION</span><h1>Legacy recovery.<br/><span>Not a transfer.</span></h1><p>Use this form only if you lost access, believe your linked legacy is incorrect, or need a fraud review. A recovery request pauses evidence ranking until a recorded administrator decision.</p></div></section><section className="container recovery-page"><section className="legacy-card"><span className="eyebrow">PLAYER REQUEST</span><h2>Request a legacy exception</h2><p>Current status: <b>{legacy.data?.legacy?.status ?? "No claimed legacy"}</b>. Requests do not move the legacy to another player and cannot be used to create a second ranking identity.</p><form className="recovery-form" onSubmit={event => { event.preventDefault(); request.mutate({ reason }); }}><label>EXCEPTION DETAILS<textarea required minLength={12} value={reason} onChange={event => setReason(event.target.value)} placeholder="Explain the access issue or suspected duplicate. Do not include passwords, national IDs, or payment information."/></label><button className="gold-button" type="submit" disabled={!legacy.data?.legacy || request.isPending}>{request.isPending ? "SUBMITTING..." : "REQUEST RECOVERY REVIEW"} <ArrowRight size={16}/></button></form></section>{user?.role === "admin" && <section className="legacy-card"><span className="eyebrow">ADMINISTRATOR QUEUE</span><h2>Recovery Pending decisions</h2><div className="recovery-queue">{queue.data?.length ? queue.data.map(item => <article key={item.legacyId}><div><b>{item.playerName ?? `Player #${item.playerId}`}</b><small>Claimed {new Date(item.claimedAt).toLocaleDateString()}</small><p>{item.reason}</p></div><div className="review-actions"><button onClick={() => decide.mutate({ legacyId: item.legacyId, status: "Verified", note: "Legacy recovery reviewed and confirmed." })}>VERIFY LEGACY</button><button onClick={() => decide.mutate({ legacyId: item.legacyId, status: "Revoked", note: "Legacy recovery reviewed and revoked." })}>REVOKE LEGACY</button></div></article>) : <p className="empty-copy">No Recovery Pending legacy records.</p>}</div></section>}<Link href="/legacy" className="ghost-button">BACK TO LEGACY <ArrowRight size={16}/></Link></section></NavShell>;
}
