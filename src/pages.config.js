import Dashboard from './pages/Dashboard';
import Artists from './pages/Artists';
import Projects from './pages/Projects';
import ProjectDetail from './pages/ProjectDetail';
import Calendar from './pages/Calendar';
import Messages from './pages/Messages';
import BrandTools from './pages/BrandTools';
import Team from './pages/Team';
import Settings from './pages/Settings';
import ArtistDetail from './pages/ArtistDetail';
import AIFeedback from './pages/AIFeedback';
import Marketing from './pages/Marketing';
import StreamingAnalytics from './pages/StreamingAnalytics';
import AITools from './pages/AITools';
import AcceptInvite from './pages/AcceptInvite';
import StudioHours from './pages/StudioHours';
import BookingPage from './pages/BookingPage';
import __Layout from './Layout.jsx';


export const PAGES = {
    "Dashboard": Dashboard,
    "Artists": Artists,
    "Projects": Projects,
    "ProjectDetail": ProjectDetail,
    "Calendar": Calendar,
    "Messages": Messages,
    "BrandTools": BrandTools,
    "Team": Team,
    "Settings": Settings,
    "ArtistDetail": ArtistDetail,
    "AIFeedback": AIFeedback,
    "Marketing": Marketing,
    "StreamingAnalytics": StreamingAnalytics,
    "AITools": AITools,
    "AcceptInvite": AcceptInvite,
    "StudioHours": StudioHours,
    "BookingPage": BookingPage,
}

export const pagesConfig = {
    mainPage: "Dashboard",
    Pages: PAGES,
    Layout: __Layout,
};