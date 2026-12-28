import './App.css';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Navbar from './component/Navbar';
import Home from './pages/Home';
import Blogs, { BlogDetail } from './pages/blogs';
// import News, { NewsDetail } from './pages/news';
import Articles, { ArticleDetail } from './pages/article';
import Videos from './pages/video';
import Login from './pages/login';
import CreateAccount from './pages/createAccount';
import Logout from './pages/logout';
import Admin from './admin/Admin';
import CalendarPage from './pages/calender';
import Festival from './pages/Festival';
import CustomPage from './pages/CustomPage';
import PageFooter from './component/PageFooter';


function NotFound() {
  return (
    <main className="route-page">
      <h1>Page not found</h1>
      <p>Use the navigation menu to choose a page.</p>
    </main>
  );
}

function AdminRoute() {
  const role = localStorage.getItem('kurshaRole');
  return ['admin', 'superadmin'].includes(role)
    ? <Admin />
    : <Navigate to="/" replace />;
}

function App() {
  return (
    <Router>
      <div className="app-shell">
        <Navbar />
        <div className="app-shell__content">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/blogs/:idOrSlug" element={<BlogDetail />} />
            <Route path="/blogs" element={<Blogs />} />
            <Route path="/login" element={<Login />} />
            <Route path="/create-account" element={<CreateAccount />} />
            <Route path="/logout" element={<Logout />} />
            <Route path="/calendar" element={<CalendarPage />} />
            <Route path="/videos" element={<Videos />} />
            {/* <Route path="/news/:idOrSlug" element={<NewsDetail />} /> */}
            {/* <Route path="/news" element={<News />} /> */}
            <Route path="/articles/:idOrSlug" element={<ArticleDetail />} />
            <Route path="/articles" element={<Articles />} />
            <Route path="/pages/:slug" element={<CustomPage />} />
            <Route path="/festival" element={<Festival />} />
            <Route path="/article" element={<Articles />} />
            <Route path="/admin" element={<AdminRoute />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </div>
        <PageFooter />
      </div>
    </Router>
  );
}

export default App;
