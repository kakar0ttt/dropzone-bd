import { motion } from "framer-motion";
import {
  Activity,
  ArrowRight,
  BadgeCheck,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CircleDot,
  ClipboardCheck,
  Clock3,
  Crosshair,
  FileCheck2,
  Flag,
  Gamepad2,
  Globe2,
  Handshake,
  LayoutDashboard,
  MapPinned,
  Menu,
  RadioTower,
  Search,
  ShieldCheck,
  Swords,
  Target,
  Trophy,
  Users,
  X,
} from "lucide-react";
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import "./WorkspaceNavigation.css";
import "./CarouselMotion.css";
import {
  ACCESS_ROLE_LABELS,
  AVAILABILITY_LABELS,
  LEADERBOARD_CATEGORY_LABELS,
  MATCH_STATUS_LABELS,
  RESULT_STATUS_LABELS,
  ROLE_BADGE_LABELS,
  TOURNAMENT_FORMAT_LABELS,
  formatSampleSizeWarning,
} from "../../../shared/competition";
import { WORKSPACE_DESTINATIONS, type WorkspaceKey } from "../../../shared/workspaceNavigation";

const GlobalSearch = lazy(() => import("@/components/GlobalSearch").then(module => ({ default: module.GlobalSearch })));

type PageKey =
  | "home"
  | "tournaments"
  | "tournament"
  | "rankings"
  | "players"
  | "player"
  | "teams"
  | "team"
  | "match"
  | "tryouts"
  | "news"
  | "rules"
  | "dashboard";

const statusStyles: Record<string, string> = {
  Scheduled: "badge-scheduled",
  "Check-in Open": "badge-checkin",
  "Results Submitted": "badge-submitted",
  Submitted: "badge-submitted",
  "Under Review": "badge-review",
  Verified: "badge-verified",
  Contested: "badge-contested",
};

const teamMarks: Record<string, string> = {
  "NOVA-9": "N9",
  "Dhaka Reign": "DR",
  "Vertex Unit": "VU",
  "Crimson Tide": "CT",
  "Sylhet Strays": "SS",
};

const players = [
  { slug: "rafin-vx", name: "Rafin VX", role: "IGL", district: "Dhaka", university: "North South University", availability: "Signed", rating: 862, sample: 42, kills: 126, damage: "31.4k", assists: 47, kd: "3.18", survival: "73%", team: "NOVA-9", note: "End-zone caller with a calm late-game record." },
  { slug: "nox-47", name: "Nox 47", role: "Slayer", district: "Chattogram", university: "Independent", availability: "Free Agent", rating: 841, sample: 38, kills: 143, damage: "35.2k", assists: 29, kd: "3.64", survival: "67%", team: "Free Agent", note: "High-impact entry player seeking a verified roster." },
  { slug: "mira-sk", name: "Mira SK", role: "Support", district: "Rajshahi", university: "RUET", availability: "Signed", rating: 817, sample: 36, kills: 88, damage: "28.7k", assists: 64, kd: "2.91", survival: "76%", team: "Vertex Unit", note: "Utility-first support with strong revive and trade numbers." },
  { slug: "raven-dx", name: "Raven DX", role: "Scout", district: "Khulna", university: "Khulna University", availability: "Inactive", rating: 792, sample: 21, kills: 63, damage: "19.9k", assists: 41, kd: "2.48", survival: "70%", team: "Crimson Tide", note: "Currently inactive while retaining a verified career record." },
];

const teams = [
  { slug: "nova-9", name: "NOVA-9", org: "Nova Ground", district: "Dhaka", rating: 931, sample: 18, placement: "2.8", kills: "9.6", form: ["W", "T3", "T5", "W", "T2"], map: "Erangel 67%" },
  { slug: "dhaka-reign", name: "Dhaka Reign", org: "Reign Esports", district: "Dhaka", rating: 904, sample: 19, placement: "3.4", kills: "8.9", form: ["T2", "W", "T4", "T3", "W"], map: "Miramar 62%" },
  { slug: "vertex-unit", name: "Vertex Unit", org: "Vertex Collective", district: "Rajshahi", rating: 883, sample: 17, placement: "4.1", kills: "8.3", form: ["T5", "T2", "W", "T6", "T3"], map: "Sanhok 59%" },
  { slug: "crimson-tide", name: "Crimson Tide", org: "Crimson Network", district: "Khulna", rating: 861, sample: 15, placement: "4.5", kills: "7.8", form: ["T4", "T7", "T2", "W", "T5"], map: "Erangel 54%" },
];

const tournamentCards = [
  { title: "DropZone Open Series", format: "League", date: "22–30 AUG", stage: "Week 2 · Main Event", status: "Live", teams: 16, maps: "Erangel · Miramar · Sanhok", href: "/tournaments/dropzone-open" },
  { title: "Campus Clash: Dhaka", format: "University", date: "01 SEP", stage: "Registration closes in 4 days", status: "Registration Open", teams: 24, maps: "Erangel · Livik", href: "/tournaments/campus-clash" },
  { title: "Last Circle Scrim #14", format: "Scrim", date: "TONIGHT", stage: "Host: Vertex Collective", status: "Check-in at 20:30", teams: 16, maps: "Erangel · Miramar", href: "/tournaments/last-circle" },
];

const liveMatches = [
  { time: "20:00", label: "Scheduled", event: "DropZone Open Series", match: "Match 07", map: "Erangel" },
  { time: "20:35", label: "Check-in Open", event: "Last Circle Scrim #14", match: "Lobby A", map: "Miramar" },
  { time: "21:10", label: "Results Submitted", event: "Campus Clash: Dhaka", match: "Match 03", map: "Livik" },
  { time: "21:45", label: "Verified", event: "Bangladesh District Cup", match: "Match 06", map: "Sanhok" },
];

const introSlides = [
  { id: "scrims", kicker: "DROPZONE BD / SCRIM NETWORK", watermark: "SCRIMS", title: "BUILD THE", accent: "LOBBY.", description: "Find Free Scrims and Paid Scrims with transparent entry requirements, lobby allocation, and result tables that keep every match moving.", action: "EXPLORE SCRIMS", href: "/scrims", index: "01", metric: "FREE + PAID", detail: "AUTOMATED TABLES" },
  { id: "rankings", kicker: "DROPZONE BD / VERIFIED RECORD", watermark: "RANKINGS", title: "MAKE EVERY", accent: "MATCH COUNT.", description: "Build a player legacy with accepted evidence, visible sample sizes, and rankings designed around verified competitive performance.", action: "OPEN RANKINGS", href: "/rankings", index: "02", metric: "ACCEPTED EVIDENCE", detail: "VISIBLE SAMPLE SIZE" },
  { id: "tournaments", kicker: "DROPZONE BD / COMPETITION DESK", watermark: "TOURNAMENTS", title: "DROP INTO", accent: "THE RECORD.", description: "Publish events, manage squads, submit results, and keep every placement, elimination, and ruling in one verified competition layer.", action: "VIEW TOURNAMENTS", href: "/tournaments", index: "03", metric: "SQUADS + STAFF", detail: "VERIFIED RESULTS" },
];

const tryouts = [
  { team: "Dhaka Reign", role: "Support", location: "Dhaka · Online", min: "24 verified matches", close: "Closes 28 Aug", status: "Open" },
  { team: "Vertex Unit", role: "Scout", location: "Rajshahi · Online", min: "18 verified matches", close: "Closes 30 Aug", status: "Open" },
  { team: "Crimson Tide", role: "Slayer", location: "Khulna · Online", min: "30 verified matches", close: "Closes 02 Sep", status: "Open" },
];

function StatusBadge({ label }: { label: string }) {
  return <span className={`status-badge ${statusStyles[label] ?? "badge-scheduled"}`}>{label}</span>;
}

function RoleBadge({ role }: { role: string }) {
  return <span className="role-badge">{role}</span>;
}

function Rating({ value, sample }: { value: number; sample: number }) {
  return (
    <div className="rating-wrap">
      <strong>{value}</strong>
      <span>{formatSampleSizeWarning(sample)}</span>
    </div>
  );
}

function TeamMark({ name, size = "default" }: { name: string; size?: "default" | "large" }) {
  return <div className={`team-mark ${size === "large" ? "team-mark-large" : ""}`}>{teamMarks[name] ?? name.slice(0, 2).toUpperCase()}</div>;
}

export function NavShell({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const [open, setOpen] = useState(false);
  const previousLocation = useRef(location);
  const [showReturnToTop, setShowReturnToTop] = useState(false);
  const { user } = useAuth();

  useEffect(() => {
    if (previousLocation.current !== location) {
      document.getElementById("main-content")?.focus();
      previousLocation.current = location;
    }
  }, [location]);

  useEffect(() => {
    const syncReturnToTop = () => setShowReturnToTop(window.scrollY > 520);
    syncReturnToTop();
    window.addEventListener("scroll", syncReturnToTop, { passive: true });
    return () => window.removeEventListener("scroll", syncReturnToTop);
  }, []);
  const workspaceKeys: WorkspaceKey[] = ["player", "captain", "organizer", "tournament", "scrim", "results", "operations"];
  const isWorkspaceRoute = location === "/dashboard" || location === "/captain" || location === "/scrims/publish" || location === "/operations" || location.startsWith("/dashboard/");
  const activeWorkspace = location === "/dashboard/player" ? "player" : location === "/captain" ? "captain" : location === "/dashboard/organizer" ? "organizer" : location === "/dashboard/tournament" ? "tournament" : location === "/scrims/publish" ? "scrim" : location === "/dashboard/results" ? "results" : location === "/operations" ? "operations" : undefined;
  const nav = [
    ["Watch", "/"],
    ["Scrims", "/scrims"],
    ["Tournaments", "/tournaments"],
    ["Teams", "/teams"],
    ["Captain", "/captain"],
    ["Players", "/players"],
    ["Recruit", "/recruitment"],
    ["Rankings", "/rankings"],
    ["Seasons", "/seasons"],
    ["Legacy", "/legacy"],
    ["How to Use", "/how-to-use"],
    ["Discover", "/discover"],
    ["Activity", "/notifications"],
    ["Rules", "/rules"],
  ] as const;
  const contextualGuide = location.startsWith("/legacy")
    ? { label: "PLAYER & ADMIN GUIDE", href: "/how-to-use" }
    : location.startsWith("/scrims")
      ? { label: "SCRIM ORGANIZER GUIDE", href: "/how-to-use" }
      : location.startsWith("/captain")
        ? { label: "CAPTAIN WORKSPACE GUIDE", href: "/how-to-use" }
        : location.startsWith("/dashboard")
        ? { label: "COMMAND CENTER GUIDE", href: "/how-to-use" }
        : null;

  return (
    <div className="site-shell">
      <a className="skip-link" href="#main-content">SKIP TO MAIN CONTENT</a>
      <header className="site-header">
        <div className="topbar container">
          <Link href="/" className="brand" aria-label="DropZone BD home">
            <span className="brand-mark"><Crosshair size={18} /></span>
            <span>DROPZONE <b>BD</b></span>
          </Link>
          <div className="topbar-tools topbar-meta">
            <span className="language"><Globe2 size={14} /> EN · BD</span>
          </div>
          <Suspense fallback={<span className="global-search-loading" aria-hidden="true"/>}><GlobalSearch /></Suspense>
          <div className="topbar-tools topbar-actions">
            <Link href="/account" className="account-link">{user ? "MY ACCOUNT" : "SIGN IN"}</Link>
            <Link href="/dashboard" className="gold-action">ENTER COMPETITION <ArrowRight size={15} /></Link>
          </div>
          <button className="menu-button" onClick={() => setOpen(!open)} aria-label="Toggle navigation">{open ? <X /> : <Menu />}</button>
        </div>
        <nav className={`main-nav ${open ? "nav-open" : ""}`}>
          <div className="container nav-inner">
            {nav.map(([label, href]) => <Link key={label} href={href} className={location === href || (href !== "/" && location.startsWith(href)) ? "nav-link active" : "nav-link"} onClick={() => setOpen(false)}>{label}</Link>)}
            <Link href="/tryouts" className="nav-link tryout-nav" onClick={() => setOpen(false)}>TRYOUTS <span>03</span></Link>
            <Link href="/account" className="nav-link mobile-account-link" onClick={() => setOpen(false)}>{user ? "MY ACCOUNT" : "SIGN IN"}</Link>
          </div>
        </nav>
        {contextualGuide && <div className="contextual-guide"><div className="container"><span>NEED WORKFLOW HELP?</span><Link href={contextualGuide.href}>{contextualGuide.label} <ArrowRight size={13}/></Link></div></div>}
        {isWorkspaceRoute && <div className="workspace-navigator"><div className="container"><span className="workspace-navigator-label">CREATE / MANAGE</span><div className="workspace-navigator-links">{workspaceKeys.map(key => { const item = WORKSPACE_DESTINATIONS[key]; const isActive = key === activeWorkspace; return <Link key={key} href={item.href} aria-current={isActive ? "page" : undefined} className={isActive ? "active" : ""}>{item.label}</Link>; })}</div></div></div>}
        <div className="preview-notice"><div className="container">LIVE PLATFORM · Public squads, players, events, and results are loaded from DropZone BD records. Promotional visuals are clearly separated from competition data.</div></div>
      </header>
      {location.startsWith("/captain") && <section className="captain-role-explainer"><div className="container"><div><span className="eyebrow">CAPTAIN ROLE · TEAM REPRESENTATIVE</span><h2>What does a Captain do?</h2><p>A Captain represents one squad in competition operations. Any player can create a profile; a Captain additionally leads a team through roster, registration, room-access, score-submission, and dispute steps.</p></div><div className="captain-role-actions"><span><b>1</b> Create or lead one squad</span><span><b>2</b> Invite verified teammates</span><span><b>3</b> Register the squad</span><span><b>4</b> Submit its score for review</span></div><div className="captain-role-boundary"><b>CAPTAINS CANNOT</b><p>Approve their own registration, release room passwords, verify their score, change official standings, or manage other squads. Those decisions belong to organizers, referees, and administrators.</p></div></div></section>}
      <main id="main-content" tabIndex={-1}>{children}</main>
      {location !== "/" && <PlatformLiveData />}
      <footer className="site-footer">
        <div className="container footer-grid">
          <div><div className="brand footer-brand"><span className="brand-mark"><Crosshair size={17} /></span><span>DROPZONE <b>BD</b></span></div><p>Bangladesh’s independent competitive record for PUBG Mobile squads, players, organizers, and scrim communities.</p></div>
          <div><span className="eyebrow">COMPETE</span><Link href="/tournaments">Tournaments</Link><Link href="/rankings">Rankings</Link><Link href="/seasons">Seasons</Link><Link href="/recruitment">Recruitment</Link><Link href="/tryouts">Tryouts</Link></div>
          <div><span className="eyebrow">TRUST</span><Link href="/rules">Rules & scoring</Link><Link href="/rules">Evidence policy</Link><Link href="/rules">Integrity & appeals</Link></div>
          <div><span className="eyebrow">INDEPENDENT PLATFORM</span><p>Not affiliated with or endorsed by KRAFTON or PUBG MOBILE unless an official partnership is stated.</p></div>
        </div>
        <div className="container footer-bottom"><span>© 2026 DROPZONE BD</span><span>BUILT FOR VERIFIED COMPETITION</span></div>
      </footer>
      {showReturnToTop && <button className="return-to-top" type="button" aria-label="Return to page top" onClick={() => window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })}><ChevronUp size={18}/><span>TOP</span></button>}
    </div>
  );
}

function PlatformLiveData() {
  const events = trpc.publicData.tournaments.useQuery({ limit: 3 });
  const profiles = trpc.publicData.players.useQuery({ limit: 3 });
  const squads = trpc.publicData.squads.useQuery({ limit: 3 });
  const articles = trpc.publicData.news.useQuery({ limit: 2 });
  const hasRecords = Boolean(events.data?.length || profiles.data?.length || squads.data?.length || articles.data?.length);
  if (!hasRecords) return null;
  return <section className="platform-live-rail"><div className="container"><SectionHeading eyebrow="DATABASE-BACKED RECORDS" title="Latest verified platform entries" /><div className="verified-record-grid">{events.data?.map(event => <Link key={`shell-event-${event.id}`} href={`/tournaments/${event.slug}`} className="verified-record-card"><span className="eyebrow">{event.format} · {event.status}</span><h3>{event.title}</h3><p>{event.mapRotation.join(" · ")}</p><span className="open-link">OPEN EVENT <ArrowRight size={15} /></span></Link>)}{profiles.data?.map(profile => <Link key={`shell-player-${profile.id}`} href="/players" className="verified-record-card"><span className="eyebrow">PLAYER · {profile.primaryRole}</span><h3>{profile.displayName}</h3><p>{profile.district ?? "Bangladesh"} · {profile.availability}</p><span className="open-link">OPEN PROFILE <ArrowRight size={15} /></span></Link>)}{squads.data?.map(squad => <Link key={`shell-squad-${squad.id}`} href={`/teams/${squad.slug}`} className="verified-record-card"><span className="eyebrow">SQUAD · {squad.tag}</span><h3>{squad.name}</h3><p>{squad.district ?? "Bangladesh"}</p><span className="open-link">OPEN TEAM <ArrowRight size={15} /></span></Link>)}{articles.data?.map(article => <Link key={`shell-news-${article.id}`} href="/news" className="verified-record-card"><span className="eyebrow">{article.category}</span><h3>{article.title}</h3><p>{article.summary}</p><span className="open-link">OPEN UPDATE <ArrowRight size={15} /></span></Link>)}</div></div></section>;
}

function Hero() {
  const [active, setActive] = useState(0);
  const slide = introSlides[active];
  const previous = () => setActive((active + introSlides.length - 1) % introSlides.length);
  const next = () => setActive((active + 1) % introSlides.length);
  const visualIcon = slide.id === "scrims" ? <RadioTower /> : slide.id === "rankings" ? <BarChart3 /> : <Trophy />;
  return <section className={`intro-carousel intro-${slide.id}`} aria-roledescription="carousel" aria-label="DropZone BD feature introduction"><div className="intro-grid" /><div className="intro-glow intro-glow-one" /><div className="intro-glow intro-glow-two" /><div className="container intro-shell"><div className="intro-browser" onKeyDown={event => { if (event.key === "ArrowLeft") previous(); if (event.key === "ArrowRight") next(); }} tabIndex={0}><div className="intro-browser-bar"><div className="intro-browser-dots"><i /><i /><i /></div><span>DROPZONEBD / FEATURE INTRO</span><span>{slide.index} / 03</span></div><div className="intro-stage" key={slide.id}><span className="intro-watermark">{slide.watermark}</span><div className="intro-left-rail"><span>BD</span><i /><span>COMPETE</span></div><div className="intro-copy"><div className="hero-kicker">{slide.id === "scrims" ? <RadioTower size={14} /> : slide.id === "rankings" ? <ShieldCheck size={14} /> : <Trophy size={14} />} {slide.kicker}</div><h1>{slide.title} <span>{slide.accent}</span></h1><p>{slide.description}</p><div className="intro-actions"><Link href={slide.href} className="gold-button">{slide.action} <ArrowRight size={17} /></Link><Link href="/dashboard" className="ghost-button">ENTER COMPETITION</Link></div></div><div className="intro-visual" aria-hidden="true"><div className="intro-orbit orbit-a" /><div className="intro-orbit orbit-b" /><div className="intro-route route-one" /><div className="intro-route route-two" /><div className="intro-icon-core">{visualIcon}</div><div className="intro-data-card card-top"><span>{slide.metric}</span><b>{slide.id === "scrims" ? "16" : slide.id === "rankings" ? "862" : "12"}</b><small>{slide.id === "scrims" ? "SQUAD SLOTS" : slide.id === "rankings" ? "RATING" : "MATCH SERIES"}</small></div><div className="intro-data-card card-bottom"><span>{slide.detail}</span><div><i /><i /><i /></div></div><div className="intro-figure"><span>{slide.id === "scrims" ? "LOBBY A" : slide.id === "rankings" ? "PLAYER" : "EVENT"}</span><strong>{slide.index}</strong></div></div><div className="intro-controls"><button type="button" onClick={previous} aria-label="Previous feature"><ChevronLeft size={22} /></button><button type="button" onClick={next} aria-label="Next feature"><ChevronRight size={22} /></button></div><div className="intro-pagination">{introSlides.map((item, index) => <button type="button" key={item.id} onClick={() => setActive(index)} className={index === active ? "active" : ""} aria-label={`Show ${item.watermark} slide`} aria-current={index === active ? "true" : undefined}><span>0{index + 1}</span></button>)}</div></div></div><p className="intro-hint">Use the arrows or keyboard arrow keys to explore the DropZone BD competition layer.</p></div></section>;
}

function SectionHeading({ eyebrow, title, link, href = "#" }: { eyebrow: string; title: string; link?: string; href?: string }) {
  return <div className="section-heading"><div><span className="eyebrow">{eyebrow}</span><h2>{title}</h2></div>{link && <Link href={href} className="text-link">{link} <ArrowRight size={15} /></Link>}</div>;
}

function LiveHomeContent() {
  const events = trpc.publicData.tournaments.useQuery({ limit: 6 });
  const squads = trpc.publicData.squads.useQuery({ limit: 6 });
  const players = trpc.publicData.players.useQuery({ limit: 6 });
  const tryoutsQuery = trpc.publicData.tryouts.useQuery({ limit: 6 });
  return <NavShell><Hero /><section className="section container verified-records"><SectionHeading eyebrow="LIVE PLATFORM RECORDS" title="Competition data, not showcase labels" link="OPEN COMMAND CENTER" href="/dashboard" /><div className="verified-record-grid">{events.data?.map(event => <Link key={`home-event-${event.id}`} href={`/tournaments/${event.slug}`} className="verified-record-card"><span className="eyebrow">{event.format} · {event.status}</span><h3>{event.title}</h3><p>{event.mapRotation.join(" · ")}</p><span className="open-link">OPEN EVENT <ArrowRight size={15}/></span></Link>)}{squads.data?.map(squad => <Link key={`home-squad-${squad.id}`} href={`/teams/${squad.slug}`} className="verified-record-card"><span className="eyebrow">SQUAD · {squad.tag}</span><h3>{squad.name}</h3><p>{squad.district ?? "Bangladesh"} · {squad.captainPlayerId ? "Captain-owned" : "Organization-submitted"}</p><span className="open-link">OPEN TEAM <ArrowRight size={15}/></span></Link>)}{players.data?.map(player => <Link key={`home-player-${player.id}`} href={`/players/${player.id}`} className="verified-record-card"><span className="eyebrow">PLAYER · {player.primaryRole}</span><h3>{player.displayName}</h3><p>{player.district ?? "Bangladesh"} · {player.availability}</p><span className="open-link">OPEN PROFILE <ArrowRight size={15}/></span></Link>)}{tryoutsQuery.data?.map(tryout => <Link key={`home-tryout-${tryout.id}`} href="/tryouts" className="verified-record-card"><span className="eyebrow">TRYOUT · {tryout.requiredRole}</span><h3>{tryout.title}</h3><p>{tryout.district ?? "Bangladesh"} · {tryout.minVerifiedMatches} verified matches minimum</p><span className="open-link">VIEW TRYOUT <ArrowRight size={15}/></span></Link>)}</div></section></NavShell>;
}

export function HomePage() {
  const eventRecords = trpc.publicData.tournaments.useQuery({ limit: 1 });
  const squadRecords = trpc.publicData.squads.useQuery({ limit: 1 });
  const playerRecords = trpc.publicData.players.useQuery({ limit: 1 });
  const tryoutRecords = trpc.publicData.tryouts.useQuery({ limit: 1 });
  if (eventRecords.data?.length || squadRecords.data?.length || playerRecords.data?.length || tryoutRecords.data?.length) return <LiveHomeContent />;
  return <NavShell><Hero /><LiveOrganizerData />
    <section className="status-strip"><div className="container status-strip-grid">{liveMatches.map(item => <Link href="/match-center/07" className="status-slot" key={item.time}><span className="status-time">{item.time}</span><StatusBadge label={item.label} /><span className="status-event">{item.event}</span><span className="status-meta">{item.match} · {item.map}</span></Link>)}</div></section>
    <section className="section container lobby-section"><SectionHeading eyebrow="TODAY’S DROPS" title="Lobby schedule" link="OPEN CALENDAR" href="/tournaments" /><div className="lobby-grid">{liveMatches.map((item, index) => <article className="lobby-card" key={item.time}><div><span className="eyebrow">LOBBY {String.fromCharCode(65 + index)}</span><h3>{item.event}</h3><p>{item.match} · {item.map}</p></div><div className="lobby-right"><strong>{item.time}</strong><StatusBadge label={item.label} /></div></article>)}</div></section>
    <section className="section container split-section"><div className="featured-stack"><SectionHeading eyebrow="COMPETITION DESK" title="Featured tournaments" link="EXPLORE ALL" href="/tournaments" />{tournamentCards.map((event, index) => <Link href={event.href} className={`event-card event-card-${index}`} key={event.title}><div className="event-card-art"><span>{event.format}</span><strong>{event.date}</strong></div><div className="event-card-body"><span className="eyebrow">{event.stage}</span><h3>{event.title}</h3><p>{event.teams} squads · {event.maps}</p><div><span className="event-state">{event.status}</span><ArrowRight size={17} /></div></div></Link>)}</div><aside className="standings-panel"><div className="panel-heading"><div><span className="eyebrow">LIVE TABLE</span><h3>Latest standings</h3></div><Link href="/rankings">FULL TABLE <ChevronRight size={15} /></Link></div><div className="table-head"><span>RK</span><span>TEAM</span><span>PLACEMENT</span><span>KILLS</span><span>PTS</span></div>{teams.map((team, index) => <Link href={`/teams/${team.slug}`} key={team.name} className="standing-row"><span>{String(index + 1).padStart(2, "0")}</span><span className="team-cell"><TeamMark name={team.name} />{team.name}</span><span>{team.placement}</span><span>{team.kills}</span><strong>{98 - index * 7}</strong></Link>)}<div className="table-foot"><span>12 VERIFIED MATCHES</span><Link href="/tournaments/dropzone-open">MATCH CENTER <ArrowRight size={14} /></Link></div></aside></section>
    <section className="section container"><SectionHeading eyebrow="VERIFIED PROFILES" title="Player spotlight" link="VIEW PLAYERS" href="/players" /><div className="spotlight-grid">{players.slice(0, 3).map((player, index) => <Link href={`/players/${player.slug}`} className="spotlight-card" key={player.name}><div className="spotlight-top"><span className="spotlight-index">0{index + 1}</span><RoleBadge role={player.role} /><span className={`availability ${player.availability.replace(" ", "-").toLowerCase()}`}>{player.availability}</span></div><h3>{player.name}</h3><p>{player.team} · {player.district}</p><div className="spotlight-stats"><span><b>{player.kills}</b>KILLS</span><span><b>{player.kd}</b>K/D</span><span><b>{player.survival}</b>SURVIVAL</span></div><Rating value={player.rating} sample={player.sample} /></Link>)}</div></section>
    <section className="section tryout-band"><div className="container"><SectionHeading eyebrow="ROSTER NETWORK" title="Open tryouts" link="FIND A SQUAD" href="/tryouts" /><div className="tryout-grid">{tryouts.map((item, index) => <article className="tryout-card" key={item.team}><div className="tryout-team"><TeamMark name={item.team} /><div><h3>{item.team}</h3><span>{item.location}</span></div><span className="tryout-open">{item.status}</span></div><div className="tryout-role"><RoleBadge role={item.role} /><span>{item.min}</span></div><p>{item.close}</p><Link href="/tryouts" className="apply-link">VIEW REQUIREMENTS <ArrowRight size={15} /></Link></article>)}</div></div></section>
    <section className="section container news-section"><SectionHeading eyebrow="COMMUNITY WIRE" title="Updates from the drop" link="ALL NEWS" href="/news" /><div className="news-grid"><Link href="/news" className="news-feature"><div className="news-art news-art-one" /><div><span className="news-label">TOURNAMENT</span><h3>How verified match evidence is changing community scrims</h3><p>Clear result states and a shared review workflow give organizers a repeatable way to run fair events.</p><span>22 AUG 2026</span></div></Link><div className="news-list">{["NOVA-9 hold first after a composed Erangel finish", "Campus Clash opens university verification", "Organizer handbook: roster locks without confusion"].map((headline, index) => <Link href="/news" className="news-row" key={headline}><span>0{index + 1}</span><div><small>{index === 1 ? "COMMUNITY" : "COMPETITION"}</small><h4>{headline}</h4></div><ArrowRight size={17} /></Link>)}</div></div></section>
  </NavShell>;
}

function LiveOrganizerData() {
  const tournamentsQuery = trpc.publicData.tournaments.useQuery({ limit: 3 });
  const tryoutsQuery = trpc.publicData.tryouts.useQuery({ limit: 3 });
  const profilesQuery = trpc.publicData.players.useQuery({ limit: 3 });
  const hasRecords = Boolean(tournamentsQuery.data?.length || tryoutsQuery.data?.length || profilesQuery.data?.length);
  if (!hasRecords) return null;
  return <section className="section container verified-records"><SectionHeading eyebrow="ORGANIZER-SUBMITTED" title="Live platform records" link="OPEN COMMAND CENTER" href="/dashboard" /><div className="verified-record-grid">{tournamentsQuery.data?.map(event => <Link key={`event-${event.id}`} href={`/tournaments/${event.slug}`} className="verified-record-card"><span className="eyebrow">{event.format} · {event.status}</span><h3>{event.title}</h3><p>{event.mapRotation.join(" · ")}</p><span className="open-link">OPEN EVENT <ArrowRight size={15} /></span></Link>)}{tryoutsQuery.data?.map(item => <Link key={`tryout-${item.id}`} href="/tryouts" className="verified-record-card"><span className="eyebrow">TRYOUT · {item.requiredRole}</span><h3>{item.title}</h3><p>{item.district ?? "Bangladesh"} · {item.minVerifiedMatches} verified matches minimum</p><span className="open-link">OPEN TRYOUT <ArrowRight size={15} /></span></Link>)}{profilesQuery.data?.map(player => <Link key={`player-${player.id}`} href="/players" className="verified-record-card"><span className="eyebrow">PLAYER · {player.primaryRole}</span><h3>{player.displayName}</h3><p>{player.district ?? "Bangladesh"} · {player.availability}</p><span className="open-link">OPEN PROFILE <ArrowRight size={15} /></span></Link>)}</div></section>;
}

export function TournamentsPage() {
  const [filter, setFilter] = useState("All");
  const shown = filter === "All" ? tournamentCards : tournamentCards.filter(item => item.format === filter);
  return <NavShell><PageHero eyebrow="COMPETITION DIRECTORY" title="Tournaments" description="Verified community competitions, hosted scrims, university leagues, and qualifier pathways from organizers across Bangladesh." action="CREATE EVENT" href="/dashboard" />
    <section className="container directory-section"><div className="filter-rail"><button className={filter === "All" ? "selected" : ""} onClick={() => setFilter("All")}>ALL</button>{TOURNAMENT_FORMAT_LABELS.map(item => <button key={item} className={filter === item ? "selected" : ""} onClick={() => setFilter(item)}>{item}</button>)}<label className="search-field"><Search size={15} /><input placeholder="SEARCH EVENTS" /></label></div><div className="directory-grid">{shown.map((event, index) => <Link href={event.href} className={`directory-card directory-card-${index}`} key={event.title}><div className="directory-art"><span>{event.format}</span><strong>{event.date}</strong></div><div className="directory-copy"><span className="eyebrow">{event.status}</span><h2>{event.title}</h2><p>{event.stage}</p><div className="directory-meta"><span><Users size={15} /> {event.teams} SQUADS</span><span><MapPinned size={15} /> {event.maps}</span></div><span className="open-link">OPEN EVENT <ArrowRight size={16} /></span></div></Link>)}</div></section>
  </NavShell>;
}

function PageHero({ eyebrow, title, description, action, href }: { eyebrow: string; title: string; description: string; action?: string; href?: string }) {
  return <section className="page-hero"><div className="page-hero-texture" /><div className="container"><span className="eyebrow">{eyebrow}</span><h1>{title}</h1><p>{description}</p>{action && href && <Link href={href} className="gold-button">{action} <ArrowRight size={17} /></Link>}</div></section>;
}

export function TournamentDetailPage() {
  const [tab, setTab] = useState("Overview");
  const tabs = ["Overview", "Standings", "Schedule", "Teams", "Rules"];
  return <NavShell><section className="event-detail-hero"><div className="container event-detail-top"><div><span className="hero-kicker"><RadioTower size={15} /> LIVE · LEAGUE</span><h1>DROPZONE OPEN<br/><span>SERIES</span></h1><p>Bangladesh’s cross-organization league for verified squads and match records.</p></div><div className="event-detail-meta"><div><span>ROSTER LOCK</span><strong>22 AUG · 17:00</strong></div><div><span>MAP ROTATION</span><strong>ERANGEL · MIRAMAR · SANHOK</strong></div><div><span>HOST ORGANIZATION</span><strong>DROPZONE BD</strong></div><StatusBadge label="Verified" /></div></div></section><section className="container detail-content"><div className="tab-row">{tabs.map(item => <button className={tab === item ? "active" : ""} onClick={() => setTab(item)} key={item}>{item}</button>)}</div>{tab === "Overview" && <div className="event-overview-grid"><article className="event-summary"><span className="eyebrow">EVENT BRIEF</span><h2>Week 02 is live.</h2><p>The series uses a published placement table, one point per elimination, and an evidence policy that requires end-screen proof for every submitted result. Referees review all disputed records before standings move to Verified.</p><div className="event-keylines"><span><CalendarDays size={17} /> 22–30 AUG 2026</span><span><Users size={17} /> 16 APPROVED SQUADS</span><span><ClipboardCheck size={17} /> 12 MATCH SERIES</span></div></article><article className="score-preset"><span className="eyebrow">SCORING PRESET</span><h3>Official-style placement + eliminations</h3><div className="points-strip">{[[1,15],[2,12],[3,10],[4,8],[5,6],[6,4],[7,2],[8,1]].map(([rank, points]) => <span key={rank}><b>#{rank}</b>{points} PTS</span>)}</div><p><b>Kill points:</b> 1.00 · <b>Compensation:</b> 0.00 · <b>Penalties:</b> applied only through a published ruling.</p></article><article className="policy-card"><span className="eyebrow">EVIDENCE POLICY</span><h3>End-screen proof + referee review</h3><p>Captains submit end-screen evidence after each lobby. Any team can open a Contested result within the event deadline; a Referee records the final decision.</p><Link href="/rules">OPEN RULES <ArrowRight size={15} /></Link></article></div>}{tab === "Standings" && <StandingsTable />}{tab === "Schedule" && <ScheduleList />}{tab === "Teams" && <TeamDirectory compact />}{tab === "Rules" && <RulesPanel />}</section></NavShell>;
}

function StandingsTable() { return <div className="full-table"><div className="table-head"><span>RK</span><span>TEAM</span><span>CHICKEN</span><span>PLACEMENT</span><span>ELIMS</span><span>PTS</span></div>{teams.map((team, index) => <div className="standing-row" key={team.name}><span>{String(index + 1).padStart(2,"0")}</span><span className="team-cell"><TeamMark name={team.name}/>{team.name}</span><span>{index === 0 ? 3 : index === 1 ? 2 : 1}</span><span>{team.placement}</span><span>{team.kills}</span><strong>{98 - index * 7}</strong></div>)}<p className="table-note"><BadgeCheck size={15}/> Standings use 12 Verified matches. Placement and elimination points stay visible for every team.</p></div>; }
function ScheduleList() { return <div className="schedule-list">{liveMatches.concat(liveMatches).map((match, index) => <Link href="/match-center/07" className="schedule-row" key={`${match.time}-${index}`}><span className="schedule-index">MATCH {String(index + 1).padStart(2,"0")}</span><span><b>{match.time}</b><small>{match.map} · {match.event}</small></span><StatusBadge label={match.label}/><ArrowRight size={17}/></Link>)}</div>; }
function RulesPanel() { return <article className="rules-panel"><h2>Published rules for a fair series</h2><p>Every organizer publishes the format, placement table, elimination value, roster lock, evidence policy, referee assignment, and appeal deadline before a squad completes registration.</p><div className="rules-checks"><span><CheckCircle2/> Roster lock is immutable after the stated deadline.</span><span><CheckCircle2/> Result status changes are preserved in a review record.</span><span><CheckCircle2/> Match evidence is attached to submitted results, not a public chat thread.</span></div><Link href="/rules" className="gold-button">VIEW FULL RULES <ArrowRight size={16}/></Link></article>; }

export function RankingsPage() {
  const [category, setCategory] = useState("Overall");
  const [scope, setScope] = useState("Players");
  const current = scope === "Players" ? players : teams;
  return <NavShell><PageHero eyebrow="BANGLADESH POWER INDEX" title="Rankings" description="Transparent ratings for verified competition. Every listed rating includes its verified-match sample size." />
    <section className="container rankings-content"><div className="ranking-control"><div>{["Players", "Teams"].map(item => <button key={item} className={scope === item ? "active" : ""} onClick={() => setScope(item)}>{item.toUpperCase()}</button>)}</div><label className="search-field"><Search size={15}/><input placeholder="SEARCH RANKINGS" /></label></div><div className="category-row">{LEADERBOARD_CATEGORY_LABELS.map(item => <button className={category === item ? "active" : ""} onClick={() => setCategory(item)} key={item}>{item}</button>)}</div><div className="ranking-hero-stat"><span className="eyebrow">{category.toUpperCase()} LEADERBOARD</span><h2>{scope === "Players" ? "Individual impact, shown with context." : "Recent team form, measured across verified events."}</h2><p>Ratings are guidance, not a replacement for the raw data. Open any profile to inspect the published breakdown.</p></div><div className="ranking-table"><div className="ranking-head"><span>RANK</span><span>{scope === "Players" ? "PLAYER" : "SQUAD"}</span><span>ROLE / DISTRICT</span><span>RATING</span><span>FORM</span></div>{current.map((item: any, index) => <Link href={scope === "Players" ? `/players/${item.slug}` : `/teams/${item.slug}`} className="ranking-row" key={item.name}><span className="rank-number">{String(index + 1).padStart(2,"0")}</span><span className="ranking-identity">{scope === "Players" ? <span className="avatar-dot">{item.name.slice(0,1)}</span> : <TeamMark name={item.name}/>}<b>{item.name}</b></span><span>{scope === "Players" ? <><RoleBadge role={item.role}/><small>{item.district}</small></> : <><small>{item.district}</small><small>{item.map}</small></>}</span><Rating value={item.rating} sample={item.sample}/><span className="form-cells">{(item.form ?? ["W", "T2", "T4", "T3", "W"]).map((entry: string, idx: number) => <i className={entry === "W" ? "form-win" : ""} key={idx}>{entry}</i>)}</span></Link>)}</div></section>
  </NavShell>;
}

export function PlayersPage() { return <NavShell><PageHero eyebrow="VERIFIED PROFILES" title="Players" description="Search player roles, availability, verified performance, district, and university background before you invite or apply." action="LIST AS FREE AGENT" href="/dashboard"/><section className="container directory-section"><div className="filter-rail"><button className="selected">ALL PLAYERS</button>{ROLE_BADGE_LABELS.map(role => <button key={role}>{role}</button>)}{AVAILABILITY_LABELS.map(status => <button key={status}>{status}</button>)}<label className="search-field"><Search size={15}/><input placeholder="SEARCH PLAYERS"/></label></div><div className="player-directory">{players.map(player => <Link href={`/players/${player.slug}`} className="player-row-card" key={player.name}><span className="avatar-dot avatar-large">{player.name.slice(0,1)}</span><div><div className="inline-badges"><RoleBadge role={player.role}/><span className={`availability ${player.availability.replace(" ", "-").toLowerCase()}`}>{player.availability}</span></div><h2>{player.name}</h2><p>{player.district} · {player.university}</p></div><div className="player-mini-stats"><span><b>{player.kills}</b>KILLS</span><span><b>{player.damage}</b>DAMAGE</span><span><b>{player.assists}</b>ASSISTS</span></div><Rating value={player.rating} sample={player.sample}/><ArrowRight size={18}/></Link>)}</div></section></NavShell>; }

export function PlayerDetailPage() { const player = players[0]; return <NavShell><section className="profile-hero"><div className="container profile-hero-inner"><span className="avatar-dot profile-avatar">R</span><div><div className="inline-badges"><RoleBadge role={player.role}/><span className="availability signed">Signed</span><span className="verified-copy"><BadgeCheck size={15}/> UID VERIFIED</span></div><h1>{player.name}</h1><p>PUBG MOBILE UID · 5852 1048 8137</p><p className="profile-note">{player.note}</p></div><div className="profile-actions"><Link href="/tryouts" className="ghost-button">VIEW TRYOUTS</Link><Link href="/dashboard" className="gold-button">CONTACT VIA TEAM <ArrowRight size={15}/></Link></div></div></section><section className="container profile-content"><div className="profile-main"><section><SectionHeading eyebrow="VERIFIED STATS" title="Competition record"/><div className="stats-grid">{[["KILLS",player.kills],["DAMAGE",player.damage],["ASSISTS",player.assists],["K/D",player.kd],["SURVIVAL RATE",player.survival]].map(([label,value])=><article className="stat-card" key={label}><span>{label}</span><b>{value}</b><small>42 verified matches</small></article>)}</div></section><section className="profile-section"><SectionHeading eyebrow="TEAM HISTORY" title="Verified roster record"/><div className="history-list"><div><span>2026 — PRESENT</span><b>NOVA-9</b><small>IGL · Captain</small></div><div><span>2025 — 2026</span><b>Midnight Unit</b><small>IGL · Starter</small></div></div></section><section className="profile-section"><SectionHeading eyebrow="ACHIEVEMENTS" title="Published milestones"/><div className="achievement-grid"><article><Trophy/><b>Week 01 MVP</b><span>DropZone Open Series</span></article><article><Target/><b>Best IGL</b><span>Dhaka Invitational</span></article><article><ShieldCheck/><b>42 Match Record</b><span>Evidence complete</span></article></div></section></div><aside className="profile-side"><div className="side-card"><span className="eyebrow">PROFILE</span><p><MapPinned size={15}/> {player.district}, Bangladesh</p><p><Users size={15}/> {player.university}</p><p><Activity size={15}/> Primary role: {player.role}</p></div><div className="side-card"><span className="eyebrow">RATING</span><Rating value={player.rating} sample={player.sample}/><p>Role-aware score made from verified match records, not community voting.</p></div><div className="side-card"><span className="eyebrow">MEDIA</span><a href="#media">Tournament POV</a><a href="#media">Interview archive</a><a href="#media">Team broadcast</a></div></aside></section></NavShell>; }

export function TeamsPage() { return <NavShell><PageHero eyebrow="SQUAD DIRECTORY" title="Teams & organizations" description="Follow verified squads, compare form, inspect roster histories, and find the organizers shaping Bangladesh’s competition calendar." action="REGISTER A SQUAD" href="/dashboard"/><section className="container directory-section"><div className="filter-rail"><button className="selected">ALL SQUADS</button><button>VERIFIED</button><button>UNIVERSITY</button><button>DISTRICT</button><label className="search-field"><Search size={15}/><input placeholder="SEARCH TEAMS"/></label></div><TeamDirectory /></section></NavShell>; }
function TeamDirectory({ compact = false }: { compact?: boolean }) { return <div className={compact ? "team-directory compact" : "team-directory"}>{teams.map(team => <Link href={`/teams/${team.slug}`} className="team-card" key={team.name}><div className="team-card-top"><TeamMark name={team.name} size="large"/><div><span className="eyebrow">{team.org}</span><h2>{team.name}</h2><p>{team.district}, Bangladesh</p></div><Rating value={team.rating} sample={team.sample}/></div><div className="team-performance"><span><b>{team.placement}</b>AVG PLACEMENT</span><span><b>{team.kills}</b>ELIMS / MATCH</span><span><b>{team.map}</b>BEST MAP</span></div><div className="team-form"><span>FORM</span>{team.form.map((value,index)=><i className={value === "W" ? "form-win" : ""} key={index}>{value}</i>)}</div><span className="open-link">OPEN TEAM <ArrowRight size={16}/></span></Link>)}</div>; }

export function TeamDetailPage() { const team = teams[0]; return <NavShell><section className="team-hero"><div className="container team-hero-inner"><TeamMark name={team.name} size="large"/><div><span className="hero-kicker"><BadgeCheck size={15}/> VERIFIED SQUAD</span><h1>{team.name}</h1><p>{team.org} · {team.district}, Bangladesh</p><p className="profile-note">A four-player roster built around structured information, decisive late-game calls, and a published competition record.</p></div><Link href="/tryouts" className="gold-button">VIEW TRYOUTS <ArrowRight size={16}/></Link></div></section><section className="container team-detail-grid"><div><SectionHeading eyebrow="ACTIVE ROSTER" title="Starting four + substitute"/><div className="roster-list">{[["Rafin VX","IGL","Captain"],["Tarin 2K","Slayer","Starter"],["Junaid R","Support","Starter"],["Oxy K","Scout","Starter"],["Flint BD","Flex","Substitute"]].map(([name,role,designation])=><div className="roster-row" key={name}><span className="avatar-dot">{name.slice(0,1)}</span><b>{name}</b><RoleBadge role={role}/><span>{designation}</span><Link href="/players/rafin-vx">PROFILE <ArrowRight size={14}/></Link></div>)}</div><SectionHeading eyebrow="TOURNAMENT HISTORY" title="Recent competition record"/><div className="history-list"><div><span>DROPZONE OPEN SERIES</span><b>1st · 98 pts</b><small>12 Verified matches</small></div><div><span>DHAKA INVITATIONAL</span><b>2nd · 75 pts</b><small>8 Verified matches</small></div></div></div><aside><div className="side-card"><span className="eyebrow">ORGANIZATION</span><h3>{team.org}</h3><p>Owned and operated by a verified organization manager. Media and official roster announcements are published here.</p><a href="#media">Official media links</a></div><div className="side-card"><span className="eyebrow">MAP PERFORMANCE</span><div className="map-bars">{[["Erangel",67],["Miramar",56],["Sanhok",48]].map(([map,value])=><div key={String(map)}><span>{map}</span><i><b style={{width:`${value}%`}}/></i><strong>{value}%</strong></div>)}</div></div><div className="side-card"><span className="eyebrow">LAST FIVE</span><div className="large-form">{team.form.map((entry,index)=><i className={entry === "W" ? "form-win" : ""} key={index}>{entry}</i>)}</div><p>Published after the result status becomes Verified.</p></div></aside></section></NavShell>; }

export function MatchCenterPage() { const [review, setReview] = useState("Under Review"); return <NavShell><section className="match-hero"><div className="container"><span className="hero-kicker"><RadioTower size={15}/> DROPZONE OPEN SERIES · MATCH 07</span><div className="match-head"><div><h1>ERANGEL</h1><p>20:00 BST · Main Event · Referee: S. Ahmed</p></div><StatusBadge label="Results Submitted"/></div><div className="match-team-line"><div><TeamMark name="NOVA-9" size="large"/><b>NOVA-9</b></div><span className="match-divider"><strong>16</strong><small>SQUADS</small></span><div><TeamMark name="Dhaka Reign" size="large"/><b>DHAKA REIGN</b></div></div></div></section><section className="container match-grid"><div><SectionHeading eyebrow="RESULT BREAKDOWN" title="Submitted team results"/><div className="result-table"><div className="result-table-head"><span>PLACEMENT</span><span>SQUAD</span><span>ELIMS</span><span>PTS</span><span>STATUS</span></div>{teams.map((team,index)=><div className="result-row" key={team.name}><span>#{index+1}</span><span className="team-cell"><TeamMark name={team.name}/>{team.name}</span><span>{11-index}</span><b>{26-index*4}</b><StatusBadge label={index === 0 ? "Submitted" : index === 1 ? review : index === 2 ? "Verified" : "Contested"}/></div>)}</div></div><aside className="review-card"><span className="eyebrow">REFEREE REVIEW</span><h3>Evidence decision</h3><p>Review result evidence before applying a final result state. Every decision is stored in the event audit trail.</p><div className="evidence-files"><span><FileCheck2/> End-screen result · NOVA-9</span><span><FileCheck2/> Lobby proof · Dhaka Reign</span><span><Clock3/> POV review · Crimson Tide</span></div><select value={review} onChange={e=>setReview(e.target.value)} aria-label="Review status">{RESULT_STATUS_LABELS.map(item=><option key={item}>{item}</option>)}</select><button className="gold-button" onClick={()=>toast.success(`Result marked ${review}`)}>SAVE REVIEW <CheckCircle2 size={16}/></button><small>Demo workspace action. Signed-in referees can save review decisions to the audited result record.</small></aside></section></NavShell>; }

export function TryoutsPage() { const [applied, setApplied] = useState<string[]>([]); return <NavShell><PageHero eyebrow="ROSTER NETWORK" title="Tryouts & free agents" description="Use verified profile context and structured applications to replace informal, untraceable recruitment messages." action="LIST A TRYOUT" href="/dashboard"/><section className="container tryout-page"><div className="tryout-intro"><span className="eyebrow">OPEN LISTINGS</span><h2>Find the right role, not just a player.</h2><p>Teams publish requirements. Players apply with an existing verified profile. Every application has a visible status from first contact to decision.</p></div><div className="tryout-listings">{tryouts.map(item => <article className="tryout-listing" key={item.team}><TeamMark name={item.team}/><div><div className="inline-badges"><RoleBadge role={item.role}/><span className="availability free-agent">OPEN</span></div><h3>{item.team} need a {item.role}</h3><p>{item.location} · Minimum: {item.min} · {item.close}</p></div><button className={applied.includes(item.team)?"ghost-button":"gold-button"} onClick={()=>{setApplied(current=>current.includes(item.team)?current:[...current,item.team]);toast.success(`Application ${applied.includes(item.team)?"already tracked":"started"} for ${item.team}`)}}>{applied.includes(item.team)?"APPLICATION TRACKED":"APPLY"} <ArrowRight size={15}/></button></article>)}</div><div className="free-agent-section"><SectionHeading eyebrow="AVAILABLE NOW" title="Free-agent board"/><div className="free-agent-grid">{players.filter(player=>player.availability!=="Inactive").map(player=><Link href={`/players/${player.slug}`} className="free-agent-card" key={player.name}><span className="avatar-dot">{player.name.slice(0,1)}</span><div><RoleBadge role={player.role}/><h3>{player.name}</h3><p>{player.district} · {player.availability}</p></div><Rating value={player.rating} sample={player.sample}/><ArrowRight size={17}/></Link>)}</div></div></section></NavShell>; }

export function NewsPage() { return <NavShell><PageHero eyebrow="COMMUNITY WIRE" title="News & updates" description="Tournament recaps, roster announcements, organizer notices, and integrity updates from the competitive PUBG Mobile community."/><section className="container news-page"><div className="filter-rail"><button className="selected">ALL</button><button>TOURNAMENT</button><button>ROSTER</button><button>COMMUNITY</button><button>INTEGRITY</button><label className="search-field"><Search size={15}/><input placeholder="SEARCH NEWS"/></label></div><div className="news-page-grid"><Link href="/news" className="news-feature large"><div className="news-art news-art-two"/><div><span className="news-label">INTEGRITY</span><h2>Why a public review trail matters for scrims</h2><p>DropZone BD separates Submitted, Under Review, Verified, and Contested records so results never become a private argument.</p><span>22 AUG 2026</span></div></Link><div>{["New organizer collaboration workflow opens", "Free-agent board gets district and university filters", "Campus Clash publishes roster-lock rules", "How teams can submit a clean evidence package"].map((item,index)=><Link href="/news" className="article-line" key={item}><span>0{index+1}</span><div><small>{index % 2 ? "COMMUNITY" : "TOURNAMENT"}</small><h3>{item}</h3><p>20 AUG 2026</p></div><ArrowRight size={17}/></Link>)}</div></div></section></NavShell>; }

export function RulesPage() { return <NavShell><PageHero eyebrow="COMPETITION STANDARD" title="Rules & integrity" description="Every event has a published scoring preset, roster lock, evidence policy, result workflow, and defined route to appeal."/><section className="container rules-page"><div className="rules-nav">{["Scoring", "Roster & eligibility", "Evidence", "Result review", "Conduct & appeals"].map((item,index)=><a href={`#rule-${index}`} key={item}>{String(index+1).padStart(2,"0")} {item}</a>)}</div><div className="rules-content">{[["Scoring", "Organizers choose a published placement table, elimination value, compensation value, and tiebreak order before registration closes. The default official-style preset is visible to every team on the event page."],["Roster & eligibility", "The tournament page lists the roster lock date, eligible districts or universities, substitution policy, and any team-count limits. A Captain confirms their starting four before check-in."],["Evidence", "Every submitted result links to the event’s stated evidence policy. End-screen files, recordings, POVs, and lobby proof are retained as evidence references rather than posted in public chat."],["Result review", "Result records use only four states: Submitted, Under Review, Verified, and Contested. A referee decision preserves the original submission, review note, reviewer, and timestamp."],["Conduct & appeals", "Teams can contest a result within the event deadline. Organizers publish the appeals reviewer, decision window, and sanctions policy before the first lobby begins."]].map(([title,text],index)=><article id={`rule-${index}`} className="rule-section" key={title}><span className="rule-index">0{index+1}</span><div><span className="eyebrow">{title}</span><h2>{title}</h2><p>{text}</p></div></article>)}</div></section></NavShell>; }

export function DashboardPage() { const [format, setFormat] = useState("Scrim"); const [created, setCreated] = useState(false); const [tab, setTab] = useState("Events"); return <NavShell><section className="dashboard-wrap container"><aside className="dashboard-side"><span className="eyebrow">COMMAND CENTER</span><h1>Organizer workspace</h1><p>Built for multi-organization events, controlled roster records, and referee-led review.</p>{["Events","Squads","Results","Tryouts","Workspace"].map(item=><button className={tab===item?"active":""} onClick={()=>setTab(item)} key={item}>{item === "Events"?<Trophy/>:item === "Squads"?<Users/>:item === "Results"?<ClipboardCheck/>:item === "Tryouts"?<Handshake/>:<LayoutDashboard/>}{item}</button>)}<div className="access-card"><span className="eyebrow">ACCESS ROLES</span>{ACCESS_ROLE_LABELS.map(role=><span key={role}>{role}</span>)}</div></aside><div className="dashboard-main">{tab === "Events" && <><div className="workspace-heading"><div><span className="eyebrow">EVENT BUILDER</span><h2>Create a competition</h2><p>Publish the information squads need before they register. The live implementation stores events, scoring settings, maps, and evidence policy in the project database after sign-in.</p></div><Link href="/tournaments" className="ghost-button">VIEW DIRECTORY</Link></div><form className="event-form" onSubmit={event=>{event.preventDefault();setCreated(true);toast.success("Event draft prepared. Sign in to save it to the organizer workspace.");}}><label>EVENT TITLE<input required placeholder="e.g. Last Circle Scrim #15"/></label><label>FORMAT<select value={format} onChange={event=>setFormat(event.target.value)}>{TOURNAMENT_FORMAT_LABELS.map(item=><option key={item}>{item}</option>)}</select></label><label>ROSTER LOCK<input type="datetime-local"/></label><label>MAP ROTATION<input placeholder="Erangel, Miramar, Sanhok"/></label><label>KILL POINT VALUE<input type="number" step="0.25" defaultValue="1"/></label><label>COMPENSATION POINTS<input type="number" step="0.25" defaultValue="0"/></label><label className="wide">EVIDENCE POLICY<textarea placeholder="State the required proof, submission deadline, and referee escalation path."/></label><label className="wide">ELIGIBILITY RULES<textarea placeholder="State district, university, invitation, or roster requirements."/></label><button className="gold-button" type="submit">CREATE EVENT DRAFT <ArrowRight size={16}/></button></form>{created && <div className="workspace-confirm"><CheckCircle2/> Draft ready for an Organizer account. The next step is to sign in, connect an organization, and publish registration.</div>}</>}{tab !== "Events" && <WorkspacePanel title={tab}/>}</div></section></NavShell>; }
function WorkspacePanel({title}:{title:string}) { return <div className="workspace-empty"><span className="eyebrow">{title.toUpperCase()} WORKSPACE</span><h2>{title === "Results" ? "Review submitted lobby records" : `${title} management`}</h2><p>This workspace is ready for authenticated records. Use the public pages to preview the competition experience, then sign in to create an organization and manage verified information.</p><Link href="/tournaments" className="gold-button">OPEN COMPETITIONS <ArrowRight size={16}/></Link></div>; }

export function Platform({ page }: { page: PageKey }) {
  const Page = useMemo(() => ({home:HomePage,tournaments:TournamentsPage,tournament:TournamentDetailPage,rankings:RankingsPage,players:PlayersPage,player:PlayerDetailPage,teams:TeamsPage,team:TeamDetailPage,match:MatchCenterPage,tryouts:TryoutsPage,news:NewsPage,rules:RulesPage,dashboard:DashboardPage})[page], [page]);
  return <Page />;
}
