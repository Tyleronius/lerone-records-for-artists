import AIFeedback from './pages/AIFeedback';
import AITools from './pages/AITools';
import AcceptInvite from './pages/AcceptInvite';
import ArtistDetail from './pages/ArtistDetail';
import Artists from './pages/Artists';
import BookingPage from './pages/BookingPage';
import BrandTools from './pages/BrandTools';
import Calendar from './pages/Calendar';
import Home from './pages/Home';
import Marketing from './pages/Marketing';
import Messages from './pages/Messages';
import ProjectDetail from './pages/ProjectDetail';
import Projects from './pages/Projects';
import Settings from './pages/Settings';
import StreamingAnalytics from './pages/StreamingAnalytics';
import StudioHours from './pages/StudioHours';
import Dashboard from './pages/Dashboard';
import Team from './pages/Team';
import __Layout from './Layout.jsx';


export const PAGES = {
    "AIFeedback": AIFeedback,
    "AITools": AITools,
    "AcceptInvite": AcceptInvite,
    "ArtistDetail": ArtistDetail,
    "Artists": Artists,
    "BookingPage": BookingPage,
    "BrandTools": BrandTools,
    "Calendar": Calendar,
    "Home": Home,
    "Marketing": Marketing,
    "Messages": Messages,
    "ProjectDetail": ProjectDetail,
    "Projects": Projects,
    "Settings": Settings,
    "StreamingAnalytics": StreamingAnalytics,
    "StudioHours": StudioHours,
    "Dashboard": Dashboard,
    "Team": Team,
}

export const pagesConfig = {
    mainPage: "Dashboard",
    Pages: PAGES,
    Layout: __Layout,
};