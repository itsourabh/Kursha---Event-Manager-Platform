import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import API_BASE from '../api';
import './Admin.css';
import '../style/global.css';

const contentTypes = ['blogs', 'news', 'articles', 'videos'];

const emptyForm = {
  title: '',
  summary: '',
  body: '',
  videoUrl: '',
  imageUrl: '',
  category: '',
  status: 'published',
};
const emptyAccountForm = { name: '', email: '', password: '', role: 'user' };

async function apiRequest(path, token, options = {}) {
  const headers = { Authorization: `Bearer ${token}` };
  if (options.body && !(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: { ...headers, ...options.headers },
  });
  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(payload.message || `Request failed (${response.status})`);
  }

  return payload;
}

function Admin() {
  const token = localStorage.getItem('kurshaToken') || '';
  const [activeType, setActiveType] = useState('blogs');
  const [items, setItems] = useState({ blogs: [], news: [], articles: [], videos: [] });
  const [categories, setCategories] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [accountForm, setAccountForm] = useState(emptyAccountForm);
  const [accountEditForm, setAccountEditForm] = useState({ name: '', email: '', role: 'user' });
  const [editingAccountId, setEditingAccountId] = useState(null);
  const [image, setImage] = useState(null);
  const [editingItem, setEditingItem] = useState(null);
  const [loading, setLoading] = useState(false);
  const [accountsLoading, setAccountsLoading] = useState(false);
  const [accountActionLoading, setAccountActionLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [accountsReloadKey, setAccountsReloadKey] = useState(0);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!token.trim()) {
      setItems({ blogs: [], news: [], articles: [], videos: [] });
      setAccounts([]);
      return undefined;
    }

    let cancelled = false;
    setLoading(true);
    setError('');

    Promise.all([
      ...contentTypes.map(async (type) => {
        const response = await apiRequest(`/api/content/admin/${type}`, token.trim());
        return [type, response.items || []];
      }),
      apiRequest('/api/categories').then((response) => ['categories', response]),
    ])
      .then((results) => {
        if (!cancelled) {
          const contentItems = results.filter(([key]) => key !== 'categories');
          setItems(Object.fromEntries(contentItems));
          setCategories(results.find(([key]) => key === 'categories')?.[1] || []);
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
  }, [token, reloadKey]);

  useEffect(() => {
    if (!token.trim()) {
      setAccounts([]);
      setAccountsLoading(false);
      return undefined;
    }
    if (activeType !== 'all-accounts') return undefined;

    let cancelled = false;
    setAccountsLoading(true);
    setError('');

    apiRequest('/api/users/getUsers', token.trim())
      .then((response) => {
        if (!Array.isArray(response)) {
          throw new Error('Unexpected account list response.');
        }
        if (!cancelled) setAccounts(response);
      })
      .catch((requestError) => {
        if (!cancelled) setError(requestError.message);
      })
      .finally(() => {
        if (!cancelled) setAccountsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeType, token, accountsReloadKey]);

  const resetForm = () => {
    setForm(emptyForm);
    setImage(null);
    setEditingItem(null);
  };

  const changeType = (type) => {
    setActiveType(type);
    resetForm();
    setError('');
    setMessage('');
  };

  const startEditingItem = (item, type) => {
    setActiveType(type);
    setEditingItem(item);
    setForm({
      title: item.title || '',
      summary: item.summary || '',
      body: item.body || '',
      videoUrl: item.videoUrl || '',
      imageUrl: item.imageUrl || '',
      category: item.category?._id || item.category || '',
      status: item.status || 'draft',
    });
    setImage(null);
    setError('');
    setMessage('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const uploadImage = async (file) => {
    const uploadForm = new FormData();
    uploadForm.append('file', file);
    return apiRequest('/api/media', token.trim(), {
      method: 'POST',
      body: uploadForm,
    });
  };

  const submitContent = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');

    if (!token.trim()) {
      setError('Enter a bearer token from your login response first.');
      return;
    }
    const needsImage = ['blogs', 'news', 'articles'].includes(activeType);
    if (needsImage && !image && !form.imageUrl.trim() && !editingItem?.coverMedia) {
      setError('Choose an image file or enter an image URL.');
      return;
    }
    if (image && form.imageUrl.trim()) {
      setError('Choose either an image file or an image URL, not both.');
      return;
    }
    if (activeType === 'videos' && !form.videoUrl.trim()) {
      setError('Enter the video URL.');
      return;
    }

    setSaving(true);
    try {
      let coverMedia = editingItem?.coverMedia?._id || editingItem?.coverMedia || null;
      if (image) {
        const uploadedImage = await uploadImage(image);
        coverMedia = uploadedImage._id;
      }

      const content = {
        title: form.title.trim(),
        summary: form.summary.trim(),
        body: form.body.trim(),
        category: form.category || null,
        status: form.status,
      };
      if (coverMedia) content.coverMedia = coverMedia;
      if (['blogs', 'news', 'articles', 'videos'].includes(activeType)) {
        content.imageUrl = form.imageUrl.trim();
        if (form.imageUrl.trim()) content.coverMedia = null;
      }
      if (activeType === 'videos') content.videoUrl = form.videoUrl.trim();

      if (editingItem) {
        await apiRequest(`/api/content/${activeType}/${editingItem._id}`, token.trim(), {
          method: 'PUT',
          body: JSON.stringify(content),
        });
        setMessage(`${activeType === 'blogs' ? 'Blog' : activeType === 'news' ? 'News post' : activeType === 'articles' ? 'Article' : 'Video'} updated successfully.`);
      } else {
        await apiRequest(`/api/content/${activeType}`, token.trim(), {
          method: 'POST',
          body: JSON.stringify(content),
        });
        setMessage(`${activeType === 'blogs' ? 'Blog' : activeType === 'news' ? 'News post' : activeType === 'articles' ? 'Article' : 'Video'} published successfully.`);
      }

      resetForm();
      setReloadKey((current) => current + 1);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  };

  const createAccount = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');
    setSaving(true);
    try {
      const result = await apiRequest('/api/users/admin/users', token.trim(), {
        method: 'POST',
        body: JSON.stringify(accountForm),
      });
      setMessage(result.message || 'Account created successfully.');
      setAccountForm(emptyAccountForm);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  };

  const startEditingAccount = (account) => {
    setEditingAccountId(account._id);
    setAccountEditForm({
      name: account.name || '',
      email: account.email || '',
      role: account.role || 'user',
    });
    setError('');
    setMessage('');
  };

  const saveAccount = async (account) => {
    const updates = {
      name: accountEditForm.name.trim(),
      email: accountEditForm.email.trim(),
    };
    if (!updates.name || !updates.email) {
      setError('Name and email are required.');
      return;
    }
    if (account.role !== 'superadmin') updates.role = accountEditForm.role;

    setError('');
    setMessage('');
    setAccountActionLoading(true);
    try {
      const result = await apiRequest(`/api/users/admin/users/${account._id}`, token.trim(), {
        method: 'PUT',
        body: JSON.stringify(updates),
      });
      setAccounts((current) => current.map((entry) => (
        entry._id === account._id
          ? { ...entry, name: result.user.name, email: result.user.email, role: result.user.role, verified: result.user.verified }
          : entry
      )));
      setEditingAccountId(null);
      setMessage(result.message || 'Account updated successfully.');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setAccountActionLoading(false);
    }
  };

  const deleteAccount = async (account) => {
    if (!window.confirm(`Delete the account for ${account.name} (${account.email})?`)) return;

    setError('');
    setMessage('');
    setAccountActionLoading(true);
    try {
      const result = await apiRequest(`/api/users/admin/users/${account._id}`, token.trim(), {
        method: 'DELETE',
      });
      setAccounts((current) => current.filter((entry) => entry._id !== account._id));
      if (editingAccountId === account._id) setEditingAccountId(null);
      setMessage(result.message || 'Account deleted successfully.');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setAccountActionLoading(false);
    }
  };

  const deleteItem = async (type, item) => {
    if (!window.confirm(`Delete "${item.title}"?`)) return;

    setError('');
    setMessage('');
    try {
      await apiRequest(`/api/content/${type}/${item._id}`, token.trim(), {
        method: 'DELETE',
      });
      setMessage(`${type === 'blogs' ? 'Blog' : type === 'news' ? 'News post' : type === 'articles' ? 'Article' : 'Video'} deleted successfully.`);
      setReloadKey((current) => current + 1);
      if (editingItem?._id === item._id) resetForm();
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const activeItems = items[activeType] || [];
  const formTitle = editingItem
    ? `Update ${activeType === 'blogs' ? 'blog' : activeType === 'news' ? 'news post' : activeType === 'articles' ? 'article' : 'video'}`
    : activeType === 'blogs'
      ? 'Create blog'
      : activeType === 'news'
        ? 'Create news post'
        : activeType === 'articles'
          ? 'Create article'
          : 'Publish video';

  return (
    <main className="admin-page">
      <header className="admin-page__header">
        <h1>Content admin</h1>
        <p>Create and manage blogs, news, articles, and video posts.</p>
      </header>

      {!token.trim() && (
        <p className="admin-login-prompt">
          Please <Link to="/login">log in</Link> to manage content.
        </p>
      )}

      <div className="admin-tabs" role="tablist" aria-label="Admin section">
        {[...contentTypes, 'accounts', 'all-accounts'].map((type) => (
          <button
            aria-selected={activeType === type}
            className={`admin-tabs__button${activeType === type ? ' is-active' : ''}`}
            key={type}
            onClick={() => changeType(type)}
            role="tab"
            type="button"
          >
            {type === 'blogs' ? 'Blogs' : type === 'news' ? 'News' : type === 'articles' ? 'Articles' : type === 'videos' ? 'Videos' : type === 'accounts' ? 'Create account' : 'All accounts'}
          </button>
        ))}
      </div>

      {error && <p className="admin-alert admin-alert--error" role="alert">{error}</p>}
      {message && <p className="admin-alert admin-alert--success" role="status">{message}</p>}

      {activeType === 'accounts' ? (
        <section className="admin-panel" aria-labelledby="create-account-title">
          <h2 id="create-account-title">Create account</h2>
          <form className="admin-form" onSubmit={createAccount}>
            <label>
              Full name
              <input
                autoComplete="name"
                onChange={(event) => setAccountForm({ ...accountForm, name: event.target.value })}
                required
                value={accountForm.name}
              />
            </label>
            <label>
              Email
              <input
                autoComplete="email"
                onChange={(event) => setAccountForm({ ...accountForm, email: event.target.value })}
                required
                type="email"
                value={accountForm.email}
              />
            </label>
            <label>
              Password
              <input
                autoComplete="new-password"
                minLength={8}
                onChange={(event) => setAccountForm({ ...accountForm, password: event.target.value })}
                required
                type="password"
                value={accountForm.password}
              />
            </label>
            <label>
              Role
              <select
                onChange={(event) => setAccountForm({ ...accountForm, role: event.target.value })}
                value={accountForm.role}
              >
                <option value="user">User</option>
                <option value="admin">Admin</option>
              </select>
            </label>
            <button className="admin-button" disabled={saving || !token.trim()} type="submit">
              {saving ? 'Creating…' : 'Create account'}
            </button>
          </form>
        </section>
      ) : activeType === 'all-accounts' ? (
        <section className="admin-panel" aria-labelledby="all-accounts-title">
          <div className="admin-account-list__header">
            <h2 id="all-accounts-title">All accounts</h2>
            <button
              className="admin-button admin-button--secondary"
              disabled={accountsLoading || !token.trim()}
              onClick={() => setAccountsReloadKey((current) => current + 1)}
              type="button"
            >
              {accountsLoading ? 'Loading…' : 'Refresh'}
            </button>
          </div>
          {!token.trim() && <p>Log in as an administrator to load accounts.</p>}
          {accountsLoading && <p>Loading accounts…</p>}
          {!accountsLoading && token.trim() && accounts.length === 0 && <p>No accounts found.</p>}
          {!accountsLoading && accounts.length > 0 && (
            <div className="admin-account-table__wrapper">
              <table className="admin-account-table">
                <thead>
                  <tr>
                    <th scope="col">Name</th>
                    <th scope="col">Email</th>
                    <th scope="col">Role</th>
                    <th scope="col">Verification</th>
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {accounts.map((account) => {
                    const isEditing = editingAccountId === account._id;
                    const canManage = account.role !== 'superadmin'
                      || localStorage.getItem('kurshaRole') === 'superadmin';

                    return (
                      <tr key={account._id}>
                        <td>
                          {isEditing ? (
                            <input
                              aria-label={`Name for ${account.email}`}
                              className="admin-account-table__input"
                              onChange={(event) => setAccountEditForm({ ...accountEditForm, name: event.target.value })}
                              value={accountEditForm.name}
                            />
                          ) : account.name}
                        </td>
                        <td>
                          {isEditing ? (
                            <input
                              aria-label={`Email for ${account.name}`}
                              className="admin-account-table__input"
                              onChange={(event) => setAccountEditForm({ ...accountEditForm, email: event.target.value })}
                              type="email"
                              value={accountEditForm.email}
                            />
                          ) : account.email}
                        </td>
                        <td className="admin-account-table__role">
                          {isEditing && account.role !== 'superadmin' ? (
                            <select
                              aria-label={`Role for ${account.name}`}
                              className="admin-account-table__input"
                              onChange={(event) => setAccountEditForm({ ...accountEditForm, role: event.target.value })}
                              value={accountEditForm.role}
                            >
                              <option value="user">User</option>
                              <option value="admin">Admin</option>
                            </select>
                          ) : account.role}
                        </td>
                        <td>{account.verified ? 'Verified' : 'Unverified'}</td>
                        <td>
                          {isEditing ? (
                            <div className="admin-account-table__actions">
                              <button
                                className="admin-button admin-button--secondary"
                                disabled={accountActionLoading}
                                onClick={() => saveAccount(account)}
                                type="button"
                              >
                                Save
                              </button>
                              <button
                                className="admin-button admin-button--secondary"
                                disabled={accountActionLoading}
                                onClick={() => setEditingAccountId(null)}
                                type="button"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : canManage ? (
                            <div className="admin-account-table__actions">
                              <button
                                aria-label={`Edit ${account.name}`}
                                className="admin-account-action"
                                disabled={accountActionLoading}
                                onClick={() => startEditingAccount(account)}
                                title="Edit account"
                                type="button"
                              >
                                <svg aria-hidden="true" fill="none" height="18" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" viewBox="0 0 24 24" width="18">
                                  <path d="M12 20h9" />
                                  <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" />
                                </svg>
                              </button>
                              <button
                                aria-label={`Delete ${account.name}`}
                                className="admin-account-action admin-account-action--danger"
                                disabled={accountActionLoading}
                                onClick={() => deleteAccount(account)}
                                title="Delete account"
                                type="button"
                              >
                                <svg aria-hidden="true" fill="none" height="18" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" viewBox="0 0 24 24" width="18">
                                  <path d="M3 6h18" />
                                  <path d="M8 6V4h8v2" />
                                  <path d="m19 6-1 14H6L5 6" />
                                  <path d="M10 11v6M14 11v6" />
                                </svg>
                              </button>
                            </div>
                          ) : (
                            <span>Protected</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : (
      <section className="admin-panel" aria-labelledby="content-form-title">
        <h2 id="content-form-title">{formTitle}</h2>
        <form className="admin-form" onSubmit={submitContent}>
          <label>
            Title
            <input
              onChange={(event) => setForm({ ...form, title: event.target.value })}
              required
              value={form.title}
            />
          </label>

          <label>
            Summary
            <textarea
              onChange={(event) => setForm({ ...form, summary: event.target.value })}
              rows="2"
              value={form.summary}
            />
          </label>

          <label>
            Body / description
            <textarea
              onChange={(event) => setForm({ ...form, body: event.target.value })}
              rows="5"
              value={form.body}
            />
          </label>

          {['blogs', 'news', 'articles'].includes(activeType) && (
            <label>
              Category
              <select
                onChange={(event) => setForm({ ...form, category: event.target.value })}
                value={form.category}
              >
                <option value="">No category</option>
                {categories.map((category) => (
                  <option key={category._id} value={category._id}>{category.name}</option>
                ))}
              </select>
            </label>
          )}

          {activeType === 'videos' && (
            <label>
              Video URL
              <input
                onChange={(event) => setForm({ ...form, videoUrl: event.target.value })}
                placeholder="https://..."
                required
                type="url"
                value={form.videoUrl}
              />
            </label>
          )}

          <label>
            {activeType === 'videos' ? 'Video thumbnail file (optional)' : 'Cover image file (use file or URL)'}
            <input
              accept="image/jpeg,image/png,image/gif,image/webp,image/svg+xml"
              onChange={(event) => {
                setImage(event.target.files?.[0] || null);
                if (event.target.files?.[0]) setForm({ ...form, imageUrl: '' });
              }}
              type="file"
            />
          </label>

          {['blogs', 'news', 'articles', 'videos'].includes(activeType) && (
            <label>
              {activeType === 'videos' ? 'Video thumbnail URL (optional)' : 'Image URL (use file upload or URL)'}
              <input
                onChange={(event) => {
                  setForm({ ...form, imageUrl: event.target.value });
                  if (event.target.value) setImage(null);
                }}
                placeholder={activeType === 'videos' ? 'https://example.com/thumbnail.jpg' : 'https://example.com/image.jpg'}
                type="url"
                value={form.imageUrl}
              />
            </label>
          )}

          {editingItem?.imageUrl && !image && (
            <img
              alt={editingItem.title || 'Current cover'}
              className="admin-form__preview"
              src={editingItem.imageUrl}
            />
          )}
          {editingItem?.coverMedia?.url && !editingItem.imageUrl && !image && (
            <img
              alt={editingItem.coverMedia.altText || 'Current cover'}
              className="admin-form__preview"
              src={editingItem.coverMedia.url.startsWith('http')
                ? editingItem.coverMedia.url
                : `${API_BASE}${editingItem.coverMedia.url}`}
            />
          )}

          <label>
            Status
            <select
              onChange={(event) => setForm({ ...form, status: event.target.value })}
              value={form.status}
            >
              <option value="published">Published</option>
              <option value="draft">Draft</option>
            </select>
          </label>

          <div className="admin-form__actions">
            <button className="admin-button" disabled={saving || loading || !token.trim()} type="submit">
              {saving ? 'Saving…' : editingItem ? 'Save changes' : formTitle}
            </button>
            {editingItem && (
              <button className="admin-button admin-button--secondary" onClick={resetForm} type="button">
                Cancel edit
              </button>
            )}
          </div>
        </form>
      </section>
      )}

      {contentTypes.includes(activeType) && <section className="admin-content-list" aria-labelledby="content-list-title">
        <h2 id="content-list-title">
          {activeType === 'blogs' ? 'Existing blogs' : activeType === 'news' ? 'Existing news' : activeType === 'articles' ? 'Existing articles' : 'Posted videos'}
        </h2>
        {!token.trim() && <p>Enter your token to load content.</p>}
        {loading && <p>Loading content…</p>}
        {!loading && token.trim() && activeItems.length === 0 && <p>No items found.</p>}
        <div className="admin-content-list__grid">
          {activeItems.map((item) => (
            <article className="admin-item" key={item._id}>
              {(item.imageUrl || item.coverMedia?.url) && (
                <img
                  alt={item.coverMedia?.altText || item.title}
                  className="admin-item__image"
                  src={item.imageUrl || (item.coverMedia.url.startsWith('http') ? item.coverMedia.url : `${API_BASE}${item.coverMedia.url}`)}
                />
              )}
              <div className="admin-item__details">
                <h3>{item.title}</h3>
                <p>{item.summary || item.body || item.videoUrl}</p>
                {item.category?.name && <span className="content-category">{item.category.name}</span>}
                <span className="admin-item__status">{item.status}</span>
              </div>
              {['blogs', 'news', 'articles'].includes(activeType) && (
                <div className="admin-item__actions">
                  <button className="admin-button admin-button--secondary" onClick={() => startEditingItem(item, activeType)} type="button">
                    Edit
                  </button>
                  <button className="admin-button admin-button--danger" onClick={() => deleteItem(activeType, item)} type="button">
                    Delete
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      </section>}
    </main>
  );
}

export default Admin;