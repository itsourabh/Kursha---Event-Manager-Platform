import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import '../style/global.css';

const API_BASE = (process.env.REACT_APP_API_URL || 'http://localhost:7000').replace(/\/$/, '');

async function apiRequest(path, token, options = {}) {
  const headers = { ...options.headers };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (options.body) headers['Content-Type'] = 'application/json';

  const response = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.message || `Request failed (${response.status})`);
  return payload;
}

function getEmbedUrl(rawUrl) {
  try {
    const url = new URL(rawUrl);
    const host = url.hostname.replace(/^www\./, '');

    if (host === 'youtu.be') {
      return `https://www.youtube-nocookie.com/embed/${url.pathname.slice(1)}`;
    }
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      const videoId = url.searchParams.get('v') || url.pathname.match(/\/(?:shorts|embed)\/([^/]+)/)?.[1];
      return videoId ? `https://www.youtube-nocookie.com/embed/${videoId}` : null;
    }
    if (host === 'vimeo.com') {
      const videoId = url.pathname.split('/').filter(Boolean).pop();
      return videoId ? `https://player.vimeo.com/video/${videoId}` : null;
    }
  } catch {
    return null;
  }

  return null;
}

function VideoPost({ post, token }) {
  const embedUrl = post.videoUrl ? getEmbedUrl(post.videoUrl) : null;
  const [showEmbed, setShowEmbed] = useState(false);
  const [liked, setLiked] = useState(Boolean(post.liked));
  const [likeCount, setLikeCount] = useState(Number(post.likeCount) || 0);
  const [saved, setSaved] = useState(Boolean(post.saved));
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [comments, setComments] = useState([]);
  const [commentsLoaded, setCommentsLoaded] = useState(false);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [comment, setComment] = useState('');
  const [commentSaving, setCommentSaving] = useState(false);
  const [commentError, setCommentError] = useState('');
  const [commentLoginRequired, setCommentLoginRequired] = useState(false);
  const [actionError, setActionError] = useState('');
  const [actionMessage, setActionMessage] = useState('');
  const [actionLoginRequired, setActionLoginRequired] = useState(false);
  const [actionBusy, setActionBusy] = useState('');
  const poster = post.imageUrl || (post.coverMedia?.url
    ? post.coverMedia.url.startsWith('http')
      ? post.coverMedia.url
      : `${API_BASE}${post.coverMedia.url}`
    : undefined);

  useEffect(() => {
    setLiked(Boolean(post.liked));
    setLikeCount(Number(post.likeCount) || 0);
    setSaved(Boolean(post.saved));
  }, [post.liked, post.likeCount, post.saved]);

  useEffect(() => {
    setActionError('');
    setActionMessage('');
    setActionLoginRequired(false);
    setCommentError('');
    setCommentLoginRequired(false);
  }, [token]);

  useEffect(() => {
    if (!commentsOpen || commentsLoaded) return undefined;

    let cancelled = false;
    setCommentsLoading(true);
    setCommentError('');
    apiRequest(`/api/content/videos/${encodeURIComponent(post._id)}/comments`)
      .then((payload) => {
        if (!cancelled) {
          setComments(Array.isArray(payload.comments) ? payload.comments : []);
          setCommentsLoaded(true);
        }
      })
      .catch((requestError) => {
        if (!cancelled) setCommentError(requestError.message);
      })
      .finally(() => {
        if (!cancelled) setCommentsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [commentsOpen, commentsLoaded, post._id]);

  const toggleLike = async () => {
    if (!token) {
      setActionError('');
      setActionMessage('Log in to like this video.');
      setActionLoginRequired(true);
      return;
    }

    setActionBusy('like');
    setActionError('');
    setActionMessage('');
    setActionLoginRequired(false);
    try {
      const result = await apiRequest(`/api/content/videos/${encodeURIComponent(post._id)}/like`, token, { method: 'POST' });
      setLiked(result.liked);
      setLikeCount(result.likeCount);
    } catch (requestError) {
      setActionError(requestError.message);
    } finally {
      setActionBusy('');
    }
  };

  const toggleSave = async () => {
    if (!token) {
      setActionError('');
      setActionMessage('Log in to save this video.');
      setActionLoginRequired(true);
      return;
    }

    setActionBusy('save');
    setActionError('');
    setActionMessage('');
    setActionLoginRequired(false);
    try {
      const result = await apiRequest(`/api/content/videos/${encodeURIComponent(post._id)}/save`, token, { method: 'POST' });
      setSaved(result.saved);
    } catch (requestError) {
      setActionError(requestError.message);
    } finally {
      setActionBusy('');
    }
  };

  const shareVideo = async () => {
    setActionError('');
    setActionMessage('');
    setActionLoginRequired(false);
    const shareUrl = `${window.location.origin}/videos#${encodeURIComponent(post.slug || post._id)}`;

    try {
      if (navigator.share) {
        await navigator.share({ title: post.title, url: shareUrl });
        setActionMessage('Share link opened.');
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        setActionMessage('Video link copied.');
      } else {
        setActionError('Sharing is not available in this browser.');
      }
    } catch (shareError) {
      if (shareError.name !== 'AbortError') setActionError(shareError.message || 'Unable to share this video.');
    }
  };

  const submitComment = async (event) => {
    event.preventDefault();
    if (!token) {
      setCommentError('Log in to add a comment.');
      setCommentLoginRequired(true);
      return;
    }

    setCommentSaving(true);
    setCommentError('');
    setCommentLoginRequired(false);
    try {
      const result = await apiRequest(
        `/api/content/videos/${encodeURIComponent(post._id)}/comments`,
        token,
        { method: 'POST', body: JSON.stringify({ message: comment }) }
      );
      setComments((current) => [...current, result.comment]);
      setCommentsLoaded(true);
      setComment('');
    } catch (requestError) {
      setCommentError(requestError.message);
    } finally {
      setCommentSaving(false);
    }
  };

  return (
    <article
      className={`reel-card${commentsOpen ? ' reel-card--comments-open' : ''}`}
      id={post.slug || post._id}
    >
      <div className="reel-card__player">
        {embedUrl ? (
          poster && !showEmbed ? (
            <button
              aria-label={`Play ${post.title}`}
              className="reel-card__thumbnail"
              onClick={() => setShowEmbed(true)}
              type="button"
            >
              <img alt="" src={poster} />
              <span aria-hidden="true" className="reel-card__play-icon">▶</span>
            </button>
          ) : (
            <iframe
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              src={showEmbed ? `${embedUrl}?autoplay=1` : embedUrl}
              title={post.title}
            />
          )
        ) : post.videoUrl ? (
          <video controls playsInline poster={poster} preload="metadata" src={post.videoUrl}>
            Your browser does not support embedded videos.
          </video>
        ) : (
          <div className="reel-card__missing-video">Video is not available.</div>
        )}
        <div className="reel-card__caption">
          <h2>{post.title}</h2>
          {(post.summary || post.body) && <p>{post.summary || post.body}</p>}
        </div>
      </div>
      <div className="reel-card__actions" aria-label="Video actions">
        <button
          aria-label={liked ? 'Unlike video' : 'Like video'}
          aria-pressed={liked}
          className={`reel-card__action${liked ? ' is-active' : ''}`}
          disabled={actionBusy === 'like'}
          onClick={toggleLike}
          type="button"
        >
          <span aria-hidden="true" className="reel-card__action-icon">{liked ? '♥' : '♡'}</span>
          <span>{likeCount || 'Like'}</span>
        </button>
        <button
          aria-expanded={commentsOpen}
          aria-label="Comments"
          className="reel-card__action"
          onClick={() => setCommentsOpen((open) => !open)}
          type="button"
        >
          <span aria-hidden="true" className="reel-card__action-icon">▤</span>
          <span>{comments.length || 'Comments'}</span>
        </button>
        <button
          aria-label={saved ? 'Remove saved video' : 'Save video'}
          aria-pressed={saved}
          className={`reel-card__action${saved ? ' is-active' : ''}`}
          disabled={actionBusy === 'save'}
          onClick={toggleSave}
          type="button"
        >
          <span aria-hidden="true" className="reel-card__action-icon">{saved ? '◆' : '◇'}</span>
          <span>{saved ? 'Saved' : 'Save'}</span>
        </button>
        <button className="reel-card__action" onClick={shareVideo} type="button">
          <span aria-hidden="true" className="reel-card__action-icon">↗</span>
          <span>Share</span>
        </button>
      </div>
      {(actionError || actionMessage) && (
        <p className={`reel-card__notice${actionError ? ' reel-card__notice--error' : ''}`} role={actionError ? 'alert' : 'status'}>
          {actionError || actionMessage}
          {actionLoginRequired && <> <Link to="/login">Log in</Link></>}
        </p>
      )}
      {commentsOpen && (
        <section aria-label={`Comments for ${post.title}`} className="reel-card__comments">
          <header className="reel-card__comments-header">
            <h2>Comments</h2>
            <button onClick={() => setCommentsOpen(false)} type="button" aria-label="Close comments">×</button>
          </header>
          {commentsLoading && <p>Loading comments…</p>}
          {commentError && (
            <p className="reel-card__comment-error" role="alert">
              {commentError}
              {commentLoginRequired && <> <Link to="/login">Log in</Link></>}
            </p>
          )}
          {!commentsLoading && !commentError && comments.length === 0 && <p>No comments yet.</p>}
          <div className="reel-card__comment-list">
            {comments.map((item) => (
              <article className="reel-card__comment" key={item._id}>
                <strong>{item.authorName}</strong>
                <p>{item.message}</p>
                <time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString()}</time>
              </article>
            ))}
          </div>
          <form className="reel-card__comment-form" onSubmit={submitComment}>
            <label>
              Add a comment
              <textarea
                maxLength={1000}
                onChange={(event) => setComment(event.target.value)}
                required
                rows="2"
                value={comment}
              />
            </label>
            <button className="reel-card__comment-submit" disabled={commentSaving || !comment.trim()} type="submit">
              {commentSaving ? 'Posting…' : 'Post comment'}
            </button>
          </form>
        </section>
      )}
    </article>
  );
}

function Videos() {
  const [posts, setPosts] = useState([]);
  const [token, setToken] = useState(() => localStorage.getItem('kurshaToken') || '');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const syncToken = () => setToken(localStorage.getItem('kurshaToken') || '');
    window.addEventListener('kursha-auth-change', syncToken);
    window.addEventListener('storage', syncToken);
    return () => {
      window.removeEventListener('kursha-auth-change', syncToken);
      window.removeEventListener('storage', syncToken);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');

    fetch(`${API_BASE}/api/content/videos`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.message || 'Unable to load videos.');
        return payload;
      })
      .then((payload) => {
        if (!cancelled) setPosts(Array.isArray(payload.items) ? payload.items : []);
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
  }, [token]);

  useEffect(() => {
    if (!posts.length || !window.location.hash) return;
    const targetId = decodeURIComponent(window.location.hash.slice(1));
    document.getElementById(targetId)?.scrollIntoView({ block: 'center' });
  }, [posts]);

  return (
    <main className="reels-page">
      <header className="reels-page__header">
        <h1>Videos</h1>
        <p>Video posts from KURSHA</p>
      </header>

      {loading && <p className="blogs-page__message">Loading videos…</p>}
      {error && <p className="blogs-page__message blogs-page__message--error" role="alert">{error}</p>}
      {!loading && !error && posts.length === 0 && (
        <p className="blogs-page__message">No published videos yet.</p>
      )}

      <div className="reels-feed">
        {posts.map((post) => <VideoPost key={post._id} post={post} token={token} />)}
      </div>
    </main>
  );
}

export default Videos;