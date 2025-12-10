import Dashboard from './pages/Dashboard';
import Artists from './pages/Artists';
import Projects from './pages/Projects';
import __Layout from './Layout.jsx';


export const PAGES = {
    "Dashboard": Dashboard,
    "Artists": Artists,
    "Projects": Projects,
}

export const pagesConfig = {
    mainPage: "Dashboard",
    Pages: PAGES,
    Layout: __Layout,
};