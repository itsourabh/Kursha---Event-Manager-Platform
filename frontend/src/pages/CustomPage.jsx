import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import API_BASE from '../api';
import PageContent from '../component/PageContent';

function CustomPage() {
  const { slug } = useParams();
  const [page, setPage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setPage(null);
    setLoading(true);
    setError('');

    fetch(`${API_BASE}/api/pages/public/${encodeURIComponent(slug)}`)
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.message || 'Unable to load this page.');
        return payload;
      })
      .then((payload) => {
        if (!cancelled) setPage(payload);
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
  }, [slug]);

  useEffect(() => {
    if (!page) return undefined;
    const previousTitle = document.title;
    const description = document.querySelector('meta[name="description"]');
    const previousDescription = description?.getAttribute('content');
    const pageDescription = page.seoDescription || '';
    let descriptionMeta = description;
    if (!descriptionMeta) {
      descriptionMeta = document.createElement('meta');
      descriptionMeta.setAttribute('name', 'description');
      document.head.appendChild(descriptionMeta);
    }
    document.title = page.seoTitle || page.title;
    if (pageDescription) descriptionMeta.setAttribute('content', pageDescription);
    else descriptionMeta.removeAttribute('content');

    return () => {
      document.title = previousTitle;
      if (previousDescription !== null && previousDescription !== undefined) {
        descriptionMeta.setAttribute('content', previousDescription);
      } else {
        descriptionMeta.remove();
      }
    };
  }, [page]);

  if (loading) {
    return <main className="dynamic-page-message">Loading page…</main>;
  }
  if (error) {
    return <main className="dynamic-page-message dynamic-page-message--error" role="alert">{error}</main>;
  }
  if (!page) {
    return <main className="dynamic-page-message">Page not found.</main>;
  }

  return <PageContent page={page} />;
}

export default CustomPage;
