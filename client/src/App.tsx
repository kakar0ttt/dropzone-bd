import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { lazy, Suspense } from "react";
import { Route, Switch } from "wouter";
import { GlobalAuthDialog } from "./components/AuthDialog";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import "./pages/Motion.css";

const NotFound = lazy(() => import("@/pages/NotFound"));
const AuthPage = lazy(() => import("./pages/AuthPage"));
const OrganizerDashboard = lazy(() => import("./pages/OrganizerDashboard"));
const WorkspaceHub = lazy(() => import("./pages/WorkspaceHub"));
const CaptainWorkspace = lazy(() => import("./pages/CaptainWorkspace"));
const Platform = lazy(() => import("./pages/Platform").then(module => ({ default: module.Platform })));
const LiveTournamentsPage = lazy(() => import("./pages/LivePublicPages").then(module => ({ default: module.LiveTournamentsPage })));
const LiveTournamentDetailPage = lazy(() => import("./pages/LivePublicPages").then(module => ({ default: module.LiveTournamentDetailPage })));
const LiveRankingsPage = lazy(() => import("./pages/LivePublicPages").then(module => ({ default: module.LiveRankingsPage })));
const LivePlayersPage = lazy(() => import("./pages/LivePublicPages").then(module => ({ default: module.LivePlayersPage })));
const LivePlayerDetailPage = lazy(() => import("./pages/LivePublicPages").then(module => ({ default: module.LivePlayerDetailPage })));
const LiveTeamsPage = lazy(() => import("./pages/LivePublicPages").then(module => ({ default: module.LiveTeamsPage })));
const LiveTeamDetailPage = lazy(() => import("./pages/LivePublicPages").then(module => ({ default: module.LiveTeamDetailPage })));
const LiveMatchDetailPage = lazy(() => import("./pages/LivePublicPages").then(module => ({ default: module.LiveMatchDetailPage })));
const LiveTryoutsPage = lazy(() => import("./pages/LivePublicPages").then(module => ({ default: module.LiveTryoutsPage })));
const LiveNewsPage = lazy(() => import("./pages/LivePublicPages").then(module => ({ default: module.LiveNewsPage })));
const ScrimsPage = lazy(() => import("./pages/Scrims").then(module => ({ default: module.ScrimsPage })));
const ScrimDetailPage = lazy(() => import("./pages/Scrims").then(module => ({ default: module.ScrimDetailPage })));
const ScrimManagePage = lazy(() => import("./pages/Scrims").then(module => ({ default: module.ScrimManagePage })));
const ScrimPublishPage = lazy(() => import("./pages/Scrims").then(module => ({ default: module.ScrimPublishPage })));
const DiscoverPage = lazy(() => import("./pages/FeaturePages").then(module => ({ default: module.DiscoverPage })));
const SquadComparePage = lazy(() => import("./pages/FeaturePages").then(module => ({ default: module.SquadComparePage })));
const TournamentOperationsPage = lazy(() => import("./pages/FeaturePages").then(module => ({ default: module.TournamentOperationsPage })));
const NotificationCenterPage = lazy(() => import("./pages/FeaturePages").then(module => ({ default: module.NotificationCenterPage })));
const TryoutApplyPage = lazy(() => import("./pages/FeaturePages").then(module => ({ default: module.TryoutApplyPage })));
const OrganizerOperations = lazy(() => import("./pages/OrganizerOperations"));
const OperationsControl = lazy(() => import("./pages/OperationsControl"));
const IntegrityCenter = lazy(() => import("./pages/IntegrityCenter"));
const AccountDashboard = lazy(() => import("./pages/AccountDashboard"));
const LegacyEvidencePage = lazy(() => import("./pages/LegacyEvidence"));
const LegacyRecoveryPage = lazy(() => import("./pages/LegacyEvidence").then(module => ({ default: module.LegacyRecoveryPage })));
const HowToUsePage = lazy(() => import("./pages/HowToUse"));
const RecruitmentPage = lazy(() => import("./pages/ExpansionPages").then(module => ({ default: module.RecruitmentPage })));
const ProgressionPage = lazy(() => import("./pages/ExpansionPages").then(module => ({ default: module.ProgressionPage })));
const SeasonsPage = lazy(() => import("./pages/ExpansionPages").then(module => ({ default: module.SeasonsPage })));
const SeasonDetailPage = lazy(() => import("./pages/ExpansionPages").then(module => ({ default: module.SeasonDetailPage })));
const OwnerCommandCenter = lazy(() => import("./pages/ExpansionPages").then(module => ({ default: module.OwnerCommandCenter })));
const SquadMapAnalyticsPage = lazy(() => import("./pages/ExpansionPages").then(module => ({ default: module.SquadMapAnalyticsPage })));
const PlayerMapAnalyticsPage = lazy(() => import("./pages/ExpansionPages").then(module => ({ default: module.PlayerMapAnalyticsPage })));
const AvailabilityPage = lazy(() => import("./pages/ExpansionPages").then(module => ({ default: module.AvailabilityPage })));
const AdvancedOperations = lazy(() => import("./pages/AdvancedOperations"));
const ProductionReadiness = lazy(() => import("./pages/ProductionReadiness"));

function RouteLoading() {
  return <main className="route-loading" aria-live="polite"><span className="eyebrow">DROPZONE BD</span><strong>LOADING COMPETITION RECORD…</strong></main>;
}

function Router() {
  return <Suspense fallback={<RouteLoading/>}><Switch>
    <Route path="/" component={() => <Platform page="home" />} />
    <Route path="/tournaments" component={LiveTournamentsPage} />
    <Route path="/scrims/publish" component={ScrimPublishPage} />
    <Route path="/scrims/:slug/manage" component={ScrimManagePage} />
    <Route path="/scrims/:slug" component={ScrimDetailPage} />
    <Route path="/scrims" component={ScrimsPage} />
    <Route path="/tournaments/:slug/operations" component={TournamentOperationsPage} />
    <Route path="/tournaments/:slug/progression" component={ProgressionPage} />
    <Route path="/tournaments/:slug" component={LiveTournamentDetailPage} />
    <Route path="/rankings" component={LiveRankingsPage} />
    <Route path="/legacy" component={LegacyEvidencePage} />
    <Route path="/legacy/recovery" component={LegacyRecoveryPage} />
    <Route path="/how-to-use" component={HowToUsePage} />
    <Route path="/players" component={LivePlayersPage} />
    <Route path="/players/:id" component={LivePlayerDetailPage} />
    <Route path="/players/:id/analytics" component={PlayerMapAnalyticsPage} />
    <Route path="/teams" component={LiveTeamsPage} />
    <Route path="/teams/:slug/analytics" component={SquadMapAnalyticsPage} />
    <Route path="/teams/:slug" component={LiveTeamDetailPage} />
    <Route path="/discover" component={DiscoverPage} />
    <Route path="/compare" component={SquadComparePage} />
    <Route path="/recruitment" component={RecruitmentPage} />
    <Route path="/availability" component={AvailabilityPage} />
    <Route path="/seasons/:slug" component={SeasonDetailPage} />
    <Route path="/seasons" component={SeasonsPage} />
    <Route path="/notifications" component={NotificationCenterPage} />
    <Route path="/operations" component={OrganizerOperations} />
    <Route path="/operations/control" component={OperationsControl} />
    <Route path="/operations/advanced" component={AdvancedOperations} />
    <Route path="/integrity" component={IntegrityCenter} />
    <Route path="/account" component={AccountDashboard} />
    <Route path="/login" component={AuthPage} />
    <Route path="/owner" component={OwnerCommandCenter} />
    <Route path="/readiness" component={ProductionReadiness} />
    <Route path="/match-center/:id" component={LiveMatchDetailPage} />
    <Route path="/tryouts/:id/apply" component={TryoutApplyPage} />
    <Route path="/tryouts" component={LiveTryoutsPage} />
    <Route path="/news" component={LiveNewsPage} />
    <Route path="/rules" component={() => <Platform page="rules" />} />
    <Route path="/dashboard/player" component={OrganizerDashboard} />
    <Route path="/dashboard/organizer" component={OrganizerDashboard} />
    <Route path="/dashboard/tournament" component={OrganizerDashboard} />
    <Route path="/dashboard/results" component={OrganizerDashboard} />
    <Route path="/dashboard" component={WorkspaceHub} />
    <Route path="/captain" component={CaptainWorkspace} />
    <Route path="/404" component={NotFound} />
    <Route component={NotFound} />
  </Switch></Suspense>;
}

export default function App() {
  return <ErrorBoundary><ThemeProvider defaultTheme="dark"><TooltipProvider><Toaster /><GlobalAuthDialog /><Router /></TooltipProvider></ThemeProvider></ErrorBoundary>;
}
