import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import CategoryFilter from '../component/CategoryFilter';
import '../style/global.css';

const API_BASE = (process.env.REACT_APP_API_URL || 'http://localhost:7000').replace(/\/$/, '');

function BlogCover({ media, imageUrl, title }) {
  const src = imageUrl || (media?.url
    ? media.url.startsWith('http') ? media.url : `${API_BASE}${media.url}`
    : '');
  if (!src) {
    return <div className="blog-card__placeholder" aria-label="No cover image" />;
  }

  return (
    <img
      alt={media?.altText || title}
      className="blog-card__image"
      src={src}
    />
  );
}

const Blogs = () => {
  const [blogs, setBlogs] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    setLoading(true);
    setError('');
    const query = selectedCategory ? `?category=${encodeURIComponent(selectedCategory)}` : '';
    Promise.all([
      fetch(`${API_BASE}/api/content/blogs${query}`).then(async (response) => {
        const payload = await response.json();
        if (!response.ok) {
          throw new Error(payload.message || 'Unable to load blogs.');
        }
        return payload;
      }),
      fetch(`${API_BASE}/api/categories`).then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.message || 'Unable to load categories.');
        return payload;
      }),
    ])
      .then(([content, availableCategories]) => {
        if (!cancelled) {
          setBlogs(Array.isArray(content.items) ? content.items : []);
          setCategories(Array.isArray(availableCategories) ? availableCategories : []);
        }
      })
      .catch((requestError) => {
        if (!cancelled) setError(requestError.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedCategory]);

  return (
    <main className="blogs-page">
      <h1>Blogs</h1>
      {categories.length > 0 && (
        <CategoryFilter categories={categories} onChange={setSelectedCategory} value={selectedCategory} />
      )}
      {loading && <p className="blogs-page__message">Loading blogs…</p>}
      {error && <p className="blogs-page__message blogs-page__message--error" role="alert">{error}</p>}
      {!loading && !error && blogs.length === 0 && (
        <p className="blogs-page__message">No published blogs yet.</p>
      )}
      <div className="blog-grid">
        {blogs.map((blog) => (
          <Link className="blog-card-link" key={blog._id} to={`/blogs/${encodeURIComponent(blog.slug)}`}>
            <article className="blog-card">
              <BlogCover imageUrl={blog.imageUrl} media={blog.coverMedia} title={blog.title} />
              <div className="blog-card__content">
                {blog.category?.name && <span className="content-category">{blog.category.name}</span>}
                <h2>{blog.title}</h2>
                {blog.summary && <p>{blog.summary}</p>}
              </div>
            </article>
          </Link>
        ))}
      </div>
    </main>
  );
};

export default Blogs;

export function BlogDetail() {
  const { idOrSlug } = useParams();
  const [blog, setBlog] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    fetch(`${API_BASE}/api/content/blogs/${encodeURIComponent(idOrSlug)}`)
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) {
          throw new Error(payload.message || 'Unable to load this blog.');
        }
        return payload;
      })
      .then((payload) => {
        if (!cancelled) setBlog(payload);
      })
      .catch((requestError) => {
        if (!cancelled) setError(requestError.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [idOrSlug]);

  if (loading) return <main className="blog-detail"><p>Loading blog…</p></main>;
  if (error) return <main className="blog-detail"><p className="blogs-page__message--error" role="alert">{error}</p></main>;
  if (!blog) return <main className="blog-detail"><p>Blog not found.</p></main>;

  return (
    <main className="blog-detail">
      <Link className="blog-detail__back" to="/blogs">← All blogs</Link>
      <article>
        {(blog.imageUrl || blog.coverMedia?.url) && (
          <BlogCover imageUrl={blog.imageUrl} media={blog.coverMedia} title={blog.title} />
        )}
        <h1>{blog.title}</h1>
        {blog.publishedAt && (
          <time className="blog-detail__date" dateTime={blog.publishedAt}>
            {new Date(blog.publishedAt).toLocaleDateString()}
          </time>
        )}
        {blog.category?.name && <p className="content-category">{blog.category.name}</p>}
        {blog.summary && <p className="blog-detail__summary">{blog.summary}</p>}
        <div className="blog-detail__body">{blog.body}</div>
      </article>
    </main>
  );
}