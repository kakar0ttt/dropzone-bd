import { Activity, Bell, BadgeCheck, CalendarDays, ChevronRight, ClipboardCheck, LogOut, ShieldCheck, Trophy, UserRound, Users } from "lucide-react";
import { Link, useLocation } from "wouter";
import { toast } from "sonner";
import { useAuth } from "@/_core/hooks/useAuth";
import { startLogin } from "@/const";
import { trpc } from "@/lib/trpc";
import { NavShell } from "./Platform";
import { AccountEnhancements } from "./AccountEnhancements";
import "./AccountDashboard.css";

function displayDate(value: Date | null | undefined) {
  return value ? new Date(value).toLocaleString() : "Not available";
}

function StatusPill({ children }: { children: React.ReactNode }) {
  return <span className="account-status-pill">{children}</span>;
}

export default function AccountDashboard() {
  const { user, loading, logout } = useAuth();
  const [, setLocation] = useLocation();
  const overview = trpc.account.overview.useQuery(undefined, { enabled: Boolean(user) });

  const handleLogout = async () => {
    try {
      await logout();
      toast.success("You have been signed out safely.");
      setLocation("/");
    } catch {
      toast.error("We could not complete sign out. Please try again.");
    }
  };

  if (loading) return <NavShell><section className="container account-page"><div className="account-empty"><span className="eyebrow">MY ACCOUNT</span><h1>Checking your account.</h1><p>Loading your private competition record.</p></div></section></NavShell>;
  if (!user) return <NavShell><section className="container account-page"><div className="account-empty"><UserRound size={30}/><span className="eyebrow">MY ACCOUNT</span><h1>Sign in to open your dashboard.</h1><p>Your player identity, squad activity, competition registrations, notifications, and account controls stay private to your account.</p><button type="button" className="gold-button" onClick={startLogin}>SIGN IN <ChevronRight size={16}/></button></div></section></NavShell>;
  if (overview.isLoading) return <NavShell><section className="container account-page"><div className="account-empty"><span className="eyebrow">MY ACCOUNT</span><h1>Loading your dashboard.</h1><p>Collecting your account and competition activity.</p></div></section></NavShell>;
  if (overview.isError || !overview.data) return <NavShell><section className="container account-page"><div className="account-empty"><span className="eyebrow">MY ACCOUNT</span><h1>Your dashboard is unavailable.</h1><p>Please refresh the page. Your competition records have not been changed.</p><Link href="/" className="gold-button">RETURN HOME <ChevronRight size={16}/></Link></div></section></NavShell>;

  const data = overview.data;
  const player = data.player;
  const pendingCollaboration = data.collaborationInvitations.filter(invitation => invitation.status === "Pending").length;

  return <NavShell><section className="account-hero"><div className="container account-hero-grid"><div className="account-identity"><span className="eyebrow">PRIVATE ACCOUNT DASHBOARD</span><div className="account-title-row"><span className="account-avatar">{(data.account.name || data.account.email || "D").slice(0, 1).toUpperCase()}</span><div><h1>{data.account.name || "DropZone competitor"}</h1><p>{data.account.email || "Signed-in DropZone account"}</p></div></div><div className="account-role-line"><StatusPill>{data.account.role === "admin" ? "Platform administrator" : "Community account"}</StatusPill><span>Member since {displayDate(data.account.createdAt)}</span></div></div><aside className="account-security-card"><div><ShieldCheck size={21}/><span className="eyebrow">SESSION & SECURITY</span></div><p>Last signed in <b>{displayDate(data.account.lastSignedIn)}</b></p><button type="button" className="account-logout-button" onClick={handleLogout}><LogOut size={16}/> SIGN OUT</button></aside></div></section>
    <section className="container account-page"><div className="account-summary-grid"><article><Bell size={19}/><span>UNREAD ACTIVITY</span><b>{data.summary.unreadNotifications}</b><Link href="/notifications">OPEN ACTIVITY <ChevronRight size={14}/></Link></article><article><Users size={19}/><span>ACTIVE SQUADS</span><b>{data.summary.activeSquads}</b><Link href="/captain">OPEN CAPTAIN SPACE <ChevronRight size={14}/></Link></article><article><Trophy size={19}/><span>EVENT RECORDS</span><b>{data.summary.registrationCount}</b><Link href="/tournaments">OPEN EVENTS <ChevronRight size={14}/></Link></article><article><ClipboardCheck size={19}/><span>EVIDENCE RECORDS</span><b>{data.summary.evidenceCount}</b><Link href="/legacy">OPEN PLAYER LEGACY <ChevronRight size={14}/></Link></article></div><AccountEnhancements />

      <div className="account-content-grid"><div className="account-main-column"><section className="account-panel"><header><div><span className="eyebrow">PLAYER IDENTITY</span><h2>{player ? player.displayName : "Create your player profile"}</h2></div>{player ? <Link className="text-link" href={`/players/${player.id}`}>PUBLIC RECORD <ChevronRight size={15}/></Link> : null}</header>{player ? <div className="account-player-grid"><div><span className="account-label">PUBG MOBILE UID</span><strong>{player.pubgUid}</strong><small>{player.primaryRole} · {player.district ?? "Bangladesh"}{player.university ? ` · ${player.university}` : ""}</small></div><div className="account-verification-stack"><StatusPill>{player.isUidVerified ? "UID verified" : "UID pending"}</StatusPill><StatusPill>{player.isIdentityVerified ? "Identity verified" : player.legacy?.status ?? "Legacy unclaimed"}</StatusPill></div><Link className="gold-button" href="/dashboard/player">UPDATE PROFILE <ChevronRight size={15}/></Link></div> : <div className="account-action-empty"><p>A player profile is separate from captain authority. Create yours to submit evidence, apply to tryouts, and join squads.</p><Link className="gold-button" href="/dashboard/player">CREATE PLAYER PROFILE <ChevronRight size={15}/></Link></div>}</section>

        <section className="account-panel"><header><div><span className="eyebrow">MY SQUADS</span><h2>Roster positions</h2></div><Link className="text-link" href="/captain">MANAGE SQUADS <ChevronRight size={15}/></Link></header>{data.squads.length ? <div className="account-list">{data.squads.map(squad => <Link href={`/teams/${squad.squadSlug}`} className="account-list-row" key={`${squad.squadId}-${squad.status}`}><span className="team-mark">{squad.squadTag}</span><span><b>{squad.squadName}</b><small>{squad.competitionRole} · {squad.accessRole} · {squad.status}</small></span><StatusPill>{squad.squadActive ? "Active squad" : "Archived squad"}</StatusPill><ChevronRight size={17}/></Link>)}</div> : <div className="account-action-empty"><p>You are not on a squad yet. Explore the public directory, apply to an open tryout, or become a Captain to create a squad.</p><div><Link className="ghost-button" href="/discover">FIND A SQUAD</Link><Link className="gold-button" href="/captain">OPEN CAPTAIN SPACE <ChevronRight size={15}/></Link></div></div>}</section>

        <section className="account-panel"><header><div><span className="eyebrow">COMPETITION ACTIVITY</span><h2>Registrations & event access</h2></div><Link className="text-link" href="/tournaments">EVENT DIRECTORY <ChevronRight size={15}/></Link></header>{data.registrations.length ? <div className="account-list">{data.registrations.map(registration => <Link href={`/tournaments/${registration.tournamentSlug}`} className="account-list-row event-row" key={registration.registrationId}><span className="account-date-mark"><CalendarDays size={17}/></span><span><b>{registration.tournamentTitle}</b><small>{registration.squadTag} · {registration.squadName} · registered {displayDate(registration.registeredAt)}</small></span><span className="account-row-meta"><StatusPill>{registration.registrationStatus}</StatusPill>{registration.assignedLobby ? <small>Lobby {registration.assignedLobby}</small> : null}</span><ChevronRight size={17}/></Link>)}</div> : <div className="account-action-empty"><p>No squad registrations are linked to your account yet. Your approved Captain registrations and their lobby information appear here when available.</p><Link className="gold-button" href="/tournaments">EXPLORE EVENTS <ChevronRight size={15}/></Link></div>}</section>
      </div>

      <aside className="account-side-column"><section className="account-panel compact-panel"><header><div><span className="eyebrow">ORGANIZATION ACCESS</span><h2>My roles</h2></div><Link className="text-link" href="/operations">OPERATIONS <ChevronRight size={15}/></Link></header>{data.organizations.length || pendingCollaboration ? <div className="account-mini-list">{data.organizations.map(organization => <article key={organization.id}><span><b>{organization.name}</b><small>{organization.district ?? "Bangladesh"}</small></span><StatusPill>{organization.role}</StatusPill></article>)}{data.collaborationInvitations.filter(invitation => invitation.status === "Pending").map(invitation => <Link href="/notifications" key={invitation.id} className="account-invite"><span><b>{invitation.organizationName}</b><small>Pending {invitation.accessRole} invitation</small></span><ChevronRight size={15}/></Link>)}</div> : <p className="account-muted">No organization access is linked to this account. Invitations addressed to you will appear here and in Activity.</p>}</section>

        <section className="account-panel compact-panel"><header><div><span className="eyebrow">RECENT ACTIVITY</span><h2>Private notices</h2></div><Link className="text-link" href="/notifications">ALL ACTIVITY <ChevronRight size={15}/></Link></header>{data.notifications.length ? <div className="account-notification-list">{data.notifications.map(notification => <Link href={notification.href ?? "/notifications"} key={notification.id} className={notification.isRead ? "" : "unread"}><Activity size={15}/><span><small>{notification.type}</small><b>{notification.title}</b><em>{displayDate(notification.createdAt)}</em></span></Link>)}</div> : <p className="account-muted">You are up to date. Invitations and competition changes will appear here.</p>}</section>

        <section className="account-panel compact-panel"><header><div><span className="eyebrow">EVIDENCE STATUS</span><h2>My submissions</h2></div><Link className="text-link" href="/legacy">PLAYER LEGACY <ChevronRight size={15}/></Link></header>{data.evidence.length ? <div className="account-mini-list">{data.evidence.map(item => <article key={item.id}><span><b>{item.matchLabel || item.evidenceType}</b><small>Submitted {displayDate(item.createdAt)}</small></span><StatusPill>{item.status}</StatusPill></article>)}</div> : <p className="account-muted">No evidence submissions yet. Upload verified match evidence from your Player Legacy workspace.</p>}</section>
      </aside></div></section></NavShell>;
}
