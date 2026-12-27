import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import CategoryFilter from '../component/CategoryFilter';
import ContentCategoryLabels from '../component/ContentCategoryLabels';
import API_BASE, { resolveAssetUrl } from '../api';
import '../style/global.css';

function ArticleCover({ media, imageUrl, title }) {
  const src = resolveAssetUrl(imageUrl || media?.url);
  if (!src) return <div className="blog-card__placeholder" aria-label="No cover image" />;

  return <img alt={media?.altText || title} className="blog-card__image" src={src} />;
}

function Articles() {
  const [articles, setArticles] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedSubcategory, setSelectedSubcategory] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    const queryParams = new URLSearchParams();
    if (selectedCategory) queryParams.set('category', selectedCategory);
    if (selectedSubcategory) queryParams.set('subcategory', selectedSubcategory);
    const query = queryParams.toString() ? `?${queryParams.toString()}` : '';

    Promise.all([
      fetch(`${API_BASE}/api/content/articles${query}`).then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.message || 'Unable to load articles.');
        return payload;
      }),
      fetch(`${API_BASE}/api/categories?tree=true`).then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.message || 'Unable to load categories.');
        return payload;
      }),
    ])
      .then(([content, availableCategories]) => {
        if (!cancelled) {
          setArticles(Array.isArray(content.items) ? content.items : []);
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
  }, [selectedCategory, selectedSubcategory]);

  return (
    <main className="blogs-page">
      <h1>Articles</h1>
      {categories.length > 0 && (
        <CategoryFilter
          categories={categories}
          categoryValue={selectedCategory}
          onCategoryChange={(categoryId) => {
            setSelectedCategory(categoryId);
            setSelectedSubcategory('');
          }}
          onSubcategoryChange={setSelectedSubcategory}
          subcategoryValue={selectedSubcategory}
        />
      )}
      {loading && <p className="blogs-page__message">Loading articles…</p>}
      {error && <p className="blogs-page__message blogs-page__message--error" role="alert">{error}</p>}
      {!loading && !error && articles.length === 0 && (
        <p className="blogs-page__message">No published articles yet.</p>
      )}
      <div className="blog-grid">
        {articles.map((article) => (
          <Link className="blog-card-link" key={article._id} to={`/articles/${encodeURIComponent(article.slug)}`}>
            <article className="blog-card">
              <ArticleCover imageUrl={article.imageUrl} media={article.coverMedia} title={article.title} />
              <div className="blog-card__content">
                <ContentCategoryLabels category={article.category} subcategory={article.subcategory} />
                <h2>{article.title}</h2>
                {article.summary && <p>{article.summary}</p>}
              </div>
            </article>
          </Link>
        ))}
      </div>
    </main>
  );
}

export function ArticleDetail() {
  const { idOrSlug } = useParams();
  const [article, setArticle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    fetch(`${API_BASE}/api/content/articles/${encodeURIComponent(idOrSlug)}`)
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.message || 'Unable to load this article.');
        return payload;
      })
      .then((payload) => {
        if (!cancelled) setArticle(payload);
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

  if (loading) return <main className="blog-detail"><p>Loading article…</p></main>;
  if (error) return <main className="blog-detail"><p className="blogs-page__message--error" role="alert">{error}</p></main>;
  if (!article) return <main className="blog-detail"><p>Article not found.</p></main>;

  return (
    <main className="blog-detail">
      <Link className="blog-detail__back" to="/articles">← All articles</Link>
      <article>
        {(article.imageUrl || article.coverMedia?.url) && (
          <ArticleCover imageUrl={article.imageUrl} media={article.coverMedia} title={article.title} />
        )}
        <h1>{article.title}</h1>
        {article.publishedAt && (
          <time className="blog-detail__date" dateTime={article.publishedAt}>
            {new Date(article.publishedAt).toLocaleDateString()}
          </time>
        )}
        <ContentCategoryLabels category={article.category} subcategory={article.subcategory} />
        {article.summary && <p className="blog-detail__summary">{article.summary}</p>}
        <div className="blog-detail__body">{article.body}</div>
      </article>
    </main>
  );
}

export default Articles;
