import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import API_BASE from '../api';

function PageFooter() {
  const [pages, setPages] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    const loadPages = () => {
      fetch(`${API_BASE}/api/pages/menu/footer`)
        .then(async (response) => {
          const payload = await response.json();
          if (!response.ok) throw new Error(payload.message || 'Unable to load footer pages.');
          return payload;
        })
        .then((payload) => {
          if (!cancelled) {
            setPages(Array.isArray(payload) ? payload : []);
            setError('');
          }
        })
        .catch((requestError) => {
          if (!cancelled) setError(requestError.message);
        });
    };
    loadPages();
    window.addEventListener('kursha-pages-update', loadPages);

    return () => {
      cancelled = true;
      window.removeEventListener('kursha-pages-update', loadPages);
    };
  }, []);

  return (
    <footer className="site-footer">
      <div className="site-footer__groups">
        <section className="site-footer__group">
          <h2>KURSHA</h2>
          <nav aria-label="KURSHA links">
            <Link to="/">Home</Link>
            <Link to="/calendar">Calendar</Link>
            <Link to="/festival">Festivals</Link>
          </nav>
        </section>
        <section className="site-footer__group">
          <h2>Explore</h2>
          <nav aria-label="Explore KURSHA">
            <Link to="/blogs">Blogs</Link>
            <Link to="/articles">Articles</Link>
            <Link to="/videos">Videos</Link>
          </nav>
        </section>
        <section className="site-footer__group">
          <h2>Information</h2>
          {error ? (
            <p className="site-footer__error" role="alert">{error}</p>
          ) : (
            <nav aria-label="Information pages">
              {pages.map((page) => (
                <Link key={page.slug} to={`/pages/${encodeURIComponent(page.slug)}`}>{page.label}</Link>
              ))}
            </nav>
          )}
        </section>
      </div>
      <div className="site-footer__bottom">
        <p>© {new Date().getFullYear()} KURSHA. All rights reserved.</p>
      </div>
    </footer>
  );
}

export default PageFooter;
