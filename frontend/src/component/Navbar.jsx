import { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import API_BASE from '../api';
import '../style/Navbar.css';

const translations = {
  en: {
    home: 'Home',
    blogs: 'Blogs',
    calendar: 'Calendar',
    festivals: 'Festivals',
    videos: 'Videos',
    // news: 'News',
    articles: 'Articles',
    admin: 'Admin',
    login: 'Login',
    createAccount: 'Create account',
    logout: 'Logout',
    openMenu: 'Open navigation menu',
    closeMenu: 'Close navigation menu',
    switchLanguage: 'हिन्दी',
    switchLabel: 'Switch to Hindi',
  },
  hi: {
    home: 'होम',
    blogs: 'ब्लॉग',
    calendar: 'कैलेंडर',
    festivals: 'त्योहार',
    videos: 'वीडियो',
    news: 'समाचार',
    articles: 'लेख',
    admin: 'Admin',
    login: 'लॉग इन',
    createAccount: 'खाता बनाएँ',
    logout: 'लॉग आउट',
    openMenu: 'मेन्यू खोलें',
    closeMenu: 'मेन्यू बंद करें',
    switchLanguage: 'English',
    switchLabel: 'Switch to English',
  },
};

function Navbar() {
  const [language, setLanguage] = useState('en');
  const [isAuthenticated, setIsAuthenticated] = useState(
    () => Boolean(localStorage.getItem('kurshaToken'))
  );
  const [isAdmin, setIsAdmin] = useState(
    () => ['admin', 'superadmin'].includes(localStorage.getItem('kurshaRole'))
  );
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [customPages, setCustomPages] = useState([]);
  const [pagesError, setPagesError] = useState('');
  const navigate = useNavigate();
  const labels = translations[language];

  useEffect(() => {
    const syncAuthentication = () => {
      setIsAuthenticated(Boolean(localStorage.getItem('kurshaToken')));
      setIsAdmin(['admin', 'superadmin'].includes(localStorage.getItem('kurshaRole')));
    };

    window.addEventListener('kursha-auth-change', syncAuthentication);
    window.addEventListener('storage', syncAuthentication);
    return () => {
      window.removeEventListener('kursha-auth-change', syncAuthentication);
      window.removeEventListener('storage', syncAuthentication);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const loadPages = () => {
      fetch(`${API_BASE}/api/pages/menu/main`)
        .then(async (response) => {
          const payload = await response.json();
          if (!response.ok) throw new Error(payload.message || 'Unable to load custom navigation pages.');
          return payload;
        })
        .then((pages) => {
          if (!cancelled) {
            setCustomPages(Array.isArray(pages) ? pages : []);
            setPagesError('');
          }
        })
        .catch((requestError) => {
          if (!cancelled) setPagesError(requestError.message);
        });
    };
    loadPages();
    window.addEventListener('kursha-pages-update', loadPages);

    return () => {
      cancelled = true;
      window.removeEventListener('kursha-pages-update', loadPages);
    };
  }, []);

  const logout = () => {
    localStorage.removeItem('kurshaToken');
    localStorage.removeItem('kurshaRole');
    setIsMenuOpen(false);
    window.dispatchEvent(new Event('kursha-auth-change'));
    navigate('/');
  };

  const links = [
    { to: '/', label: labels.home },
    { to: '/blogs', label: labels.blogs },
    { to: '/calendar', label: labels.calendar },
    { to: '/festival', label: labels.festivals },
    { to: '/videos', label: labels.videos },
    // { to: '/news', label: labels.news },
    { to: '/articles', label: labels.articles },
    ...customPages.map((page) => ({
      to: `/pages/${encodeURIComponent(page.slug)}`,
      label: page.label,
    })),
    ...(isAdmin ? [{ to: '/admin', label: labels.admin }] : []),
  ];

  return (
    <header className={`kursha-nav${isMenuOpen ? ' kursha-nav--menu-open' : ''}`}>
      <Link className="kursha-nav__brand" to="/" aria-label="Kursha home" onClick={() => setIsMenuOpen(false)}>
        <img src="/kursha-logo.svg" alt="KURSHA" />
      </Link>

      <button
        aria-controls="kursha-mobile-navigation"
        aria-expanded={isMenuOpen}
        aria-label={isMenuOpen ? labels.closeMenu : labels.openMenu}
        className="kursha-nav__menu-toggle"
        onClick={() => setIsMenuOpen((open) => !open)}
        type="button"
      >
        <span aria-hidden="true">{isMenuOpen ? '×' : '☰'}</span>
      </button>

      <nav className="kursha-nav__navigation" id="kursha-mobile-navigation" aria-label="Main navigation">
        {links.map((link) => (
          <NavLink
            className={({ isActive }) => `kursha-nav__link${isActive ? ' is-active' : ''}`}
            end={link.to === '/'}
            key={link.to}
            onClick={() => setIsMenuOpen(false)}
            to={link.to}
          >
            {link.label}
          </NavLink>
        ))}
        {pagesError && <p className="kursha-nav__menu-error" role="alert">{pagesError}</p>}
      </nav>

      <div className="kursha-nav__auth">
        {!isAuthenticated && (
          <>
            <NavLink
              className={({ isActive }) => `kursha-nav__link${isActive ? ' is-active' : ''}`}
              onClick={() => setIsMenuOpen(false)}
              to="/login"
            >
              {labels.login}
            </NavLink>
            <NavLink
              className={({ isActive }) => `kursha-nav__link${isActive ? ' is-active' : ''}`}
              onClick={() => setIsMenuOpen(false)}
              to="/create-account"
            >
              {labels.createAccount}
            </NavLink>
          </>
        )}
        {isAuthenticated && (
          <button className="kursha-nav__auth-button" onClick={logout} type="button">
            {labels.logout}
          </button>
        )}
      </div>

      <button
        className="kursha-nav__language"
        type="button"
        aria-label={labels.switchLabel}
        onClick={() => setLanguage((current) => (current === 'en' ? 'hi' : 'en'))}
      >
        <svg
          aria-hidden="true"
          className="kursha-nav__translator-icon"
          viewBox="0 0 24 24"
          fill="none"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
          <path d="M7 8h5m-2.5-1.5v1.2m-1.5 5 2-4 2 4m-3.3-1h2.6" />
        </svg>
        <span>{labels.switchLanguage}</span>
      </button>
    </header>
  );
}

export default Navbar;