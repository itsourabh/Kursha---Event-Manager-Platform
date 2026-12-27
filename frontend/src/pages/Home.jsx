import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import '../style/global.css';

const API_BASE = (process.env.REACT_APP_API_URL || 'http://localhost:7000').replace(/\/$/, '');

const exploreTopics = [
  {
    title: 'Festivals',
    description: 'Hindu, national and religious events',
  },
  {
    title: 'Knowledge',
    description: 'Articles and general information',
  },
];

const Home = () => {
  const [latestBlogs, setLatestBlogs] = useState([]);
  const [loadingBlogs, setLoadingBlogs] = useState(true);
  const [blogsError, setBlogsError] = useState('');

  useEffect(() => {
    let cancelled = false;

    fetch(`${API_BASE}/api/content/blogs?limit=2`)
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.message || 'Unable to load latest blogs.');
        return payload;
      })
      .then((payload) => {
        if (!cancelled) setLatestBlogs(Array.isArray(payload.items) ? payload.items : []);
      })
      .catch((requestError) => {
        if (!cancelled) setBlogsError(requestError.message);
      })
      .finally(() => {
        if (!cancelled) setLoadingBlogs(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="home-container">
      <section className="home-section" aria-labelledby="latest-blogs-heading">
        <h2 className="home-section__title" id="latest-blogs-heading">
          Latest blogs
        </h2>
        <div className="home-card-grid">
          {loadingBlogs && <p className="blogs-page__message">Loading latest blogs…</p>}
          {blogsError && <p className="blogs-page__message blogs-page__message--error" role="alert">{blogsError}</p>}
          {!loadingBlogs && !blogsError && latestBlogs.length === 0 && (
            <p className="blogs-page__message">No published blogs yet.</p>
          )}
          {latestBlogs.map((blog) => (
            <Link className="home-card home-card-link home-card--latest" key={blog._id} to={`/blogs/${encodeURIComponent(blog.slug)}`}>
              <div className="home-card__latest-content">
                <h3 className="home-card__title">{blog.title}</h3>
                {blog.summary && <p className="home-card__description">{blog.summary}</p>}
              </div>
              <span className="home-card__read-more">Read story →</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="home-section" aria-labelledby="explore-heading">
        <h2 className="home-section__title" id="explore-heading">
          Explore
        </h2>
        <div className="home-card-grid">
          {exploreTopics.map((topic) => (
            topic.title === 'Festivals' ? (
              <Link className="home-card home-card-link" key={topic.title} to="/festival">
                <h3 className="home-card__title">{topic.title}</h3>
                <p className="home-card__description">{topic.description}</p>
              </Link>
            ) : (
              <Link className="home-card home-card-link" key={topic.title} to="/articles">
                <h3 className="home-card__title">{topic.title}</h3>
                <p className="home-card__description">{topic.description}</p>
              </Link>
            )
          ))}
        </div>
      </section>
    </div>
  );
};

export default Home;