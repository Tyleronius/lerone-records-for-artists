import Dashboard from './pages/Dashboard';
import Artists from './pages/Artists';
import Projects from './pages/Projects';
import ProjectDetail from './pages/ProjectDetail';
import Calendar from './pages/Calendar';
import Messages from './pages/Messages';
import __Layout from './Layout.jsx';


export const PAGES = {
    "Dashboard": Dashboard,
    "Artists": Artists,
    "Projects": Projects,
    "ProjectDetail": ProjectDetail,
    "Calendar": Calendar,
    "Messages": Messages,
}

export const pagesConfig = {
    mainPage: "Dashboard",
    Pages: PAGES,
    Layout: __Layout,
};