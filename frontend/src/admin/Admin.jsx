import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import API_BASE, { resolveAssetUrl } from '../api';
import ContentCategoryLabels from '../component/ContentCategoryLabels';
import SearchableSelect from '../component/SearchableSelect';
import AdminPages from './AdminPages';
import './Admin.css';
import '../style/global.css';

const contentTypes = ['blogs', 'articles', 'videos'];
const contentLabels = { blogs: 'Blog', articles: 'Article', videos: 'Video' };
const emptyCategoryForm = { name: '', description: '' };
const emptySubcategoryForm = { ...emptyCategoryForm, parentId: '' };

const emptyForm = {
  title: '',
  summary: '',
  body: '',
  videoUrl: '',
  imageUrl: '',
  category: '',
  subcategory: '',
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
  const [items, setItems] = useState({ blogs: [], articles: [], videos: [] });
  const [categories, setCategories] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [accountForm, setAccountForm] = useState(emptyAccountForm);
  const [accountEditForm, setAccountEditForm] = useState({ name: '', email: '', role: 'user' });
  const [editingAccountId, setEditingAccountId] = useState(null);
  const [categoryMode, setCategoryMode] = useState('category');
  const [categoryForm, setCategoryForm] = useState(emptyCategoryForm);
  const [subcategoryForm, setSubcategoryForm] = useState(emptySubcategoryForm);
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
      setItems({ blogs: [], articles: [], videos: [] });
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

  const openCategoryManager = (mode, parentId = '') => {
    changeType('categories');
    setCategoryMode(mode);
    if (mode === 'subcategory' && parentId) {
      setSubcategoryForm((current) => ({ ...current, parentId }));
    }
  };

  const submitCategory = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');

    if (!token.trim()) {
      setError('Log in as an administrator to manage categories.');
      return;
    }
    if (categoryMode === 'subcategory' && !subcategoryForm.parentId) {
      setError('Choose a parent category for the subcategory.');
      return;
    }

    const formData = categoryMode === 'category' ? categoryForm : subcategoryForm;
    const isSubcategory = categoryMode === 'subcategory';
    const path = isSubcategory
      ? `/api/categories/${subcategoryForm.parentId}/subcategories`
      : '/api/categories';

    setSaving(true);
    try {
      const createdCategory = await apiRequest(path, token.trim(), {
        method: 'POST',
        body: JSON.stringify({
          name: formData.name.trim(),
          description: formData.description.trim(),
        }),
      });
      setCategories((current) => (
        [...current, createdCategory].sort((first, second) => first.name.localeCompare(second.name))
      ));
      setMessage(`${isSubcategory ? 'Subcategory' : 'Category'} added successfully.`);
      if (isSubcategory) {
        setSubcategoryForm((current) => ({ ...emptySubcategoryForm, parentId: current.parentId }));
      } else {
        setCategoryForm(emptyCategoryForm);
      }
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  };

  const startEditingItem = (item, type) => {
    const legacyParent = item.category?.parent;
    setActiveType(type);
    setEditingItem(item);
    setForm({
      title: item.title || '',
      summary: item.summary || '',
      body: item.body || '',
      videoUrl: item.videoUrl || '',
      imageUrl: item.imageUrl || '',
      category: legacyParent?._id || legacyParent || item.category?._id || item.category || '',
      subcategory: item.subcategory?._id
        || (legacyParent ? item.category?._id || item.category : '')
        || '',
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
    const needsImage = ['blogs', 'articles'].includes(activeType);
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
        subcategory: form.subcategory || null,
        status: form.status,
      };
      if (coverMedia) content.coverMedia = coverMedia;
      if (['blogs', 'articles', 'videos'].includes(activeType)) {
        content.imageUrl = form.imageUrl.trim();
        if (form.imageUrl.trim()) content.coverMedia = null;
      }
      if (activeType === 'videos') content.videoUrl = form.videoUrl.trim();

      if (editingItem) {
        await apiRequest(`/api/content/${activeType}/${editingItem._id}`, token.trim(), {
          method: 'PUT',
          body: JSON.stringify(content),
        });
        setMessage(`${contentLabels[activeType]} updated successfully.`);
      } else {
        await apiRequest(`/api/content/${activeType}`, token.trim(), {
          method: 'POST',
          body: JSON.stringify(content),
        });
        setMessage(`${contentLabels[activeType]} published successfully.`);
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
          ? { ...entry, name: result.user.name, email: result.user.email, role: result.user.role }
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
      setMessage(`${contentLabels[type]} deleted successfully.`);
      setReloadKey((current) => current + 1);
      if (editingItem?._id === item._id) resetForm();
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const activeItems = items[activeType] || [];
  const formTitle = contentTypes.includes(activeType)
    ? editingItem
      ? `Update ${contentLabels[activeType].toLowerCase()}`
      : activeType === 'videos'
        ? 'Publish video'
        : `Create ${contentLabels[activeType].toLowerCase()}`
    : '';

  return (
    <main className="admin-page">
      <header className="admin-page__header">
        <h1>Content admin</h1>
        <p>Create and manage blogs, articles, videos, and custom pages.</p>
      </header>

      {!token.trim() && (
        <p className="admin-login-prompt">
          Please <Link to="/login">log in</Link> to manage content.
        </p>
      )}

      <div className="admin-tabs" role="tablist" aria-label="Admin section">
        {[...contentTypes, 'pages', 'categories', 'accounts', 'all-accounts'].map((type) => (
          <button
            aria-selected={activeType === type}
            className={`admin-tabs__button${activeType === type ? ' is-active' : ''}`}
            key={type}
            onClick={() => changeType(type)}
            role="tab"
            type="button"
          >
            {type === 'pages' ? 'Pages' : type === 'categories' ? 'Categories' : type === 'accounts' ? 'Create account' : type === 'all-accounts' ? 'All accounts' : `${contentLabels[type]}s`}
          </button>
        ))}
      </div>

      {error && <p className="admin-alert admin-alert--error" role="alert">{error}</p>}
      {message && <p className="admin-alert admin-alert--success" role="status">{message}</p>}

      {activeType === 'categories' ? (
        <section className="admin-panel" aria-labelledby="manage-categories-title">
          <h2 id="manage-categories-title">Manage categories</h2>
          <div className="admin-category-modes" role="group" aria-label="Category type">
            <button
              aria-pressed={categoryMode === 'category'}
              className={`admin-button${categoryMode === 'category' ? '' : ' admin-button--secondary'}`}
              onClick={() => setCategoryMode('category')}
              type="button"
            >
              Add category
            </button>
            <button
              aria-pressed={categoryMode === 'subcategory'}
              className={`admin-button${categoryMode === 'subcategory' ? '' : ' admin-button--secondary'}`}
              onClick={() => setCategoryMode('subcategory')}
              type="button"
            >
              Add subcategory
            </button>
          </div>
          <form className="admin-form" onSubmit={submitCategory}>
            {categoryMode === 'subcategory' && (
              <SearchableSelect
                label="Parent category"
                onChange={(parentId) => setSubcategoryForm({ ...subcategoryForm, parentId })}
                options={[
                  { value: '', label: 'Choose a parent category' },
                  ...categories
                    .filter((category) => !category.parent)
                    .map((category) => ({ value: category._id, label: category.name })),
                ]}
                placeholder="Choose a parent category"
                value={subcategoryForm.parentId}
              />
            )}
            <label>
              {categoryMode === 'subcategory' ? 'Subcategory name' : 'Category name'}
              <input
                onChange={(event) => categoryMode === 'category'
                  ? setCategoryForm({ ...categoryForm, name: event.target.value })
                  : setSubcategoryForm({ ...subcategoryForm, name: event.target.value })}
                required
                value={categoryMode === 'category' ? categoryForm.name : subcategoryForm.name}
              />
            </label>
            <label>
              Description (optional)
              <textarea
                onChange={(event) => categoryMode === 'category'
                  ? setCategoryForm({ ...categoryForm, description: event.target.value })
                  : setSubcategoryForm({ ...subcategoryForm, description: event.target.value })}
                rows="2"
                value={categoryMode === 'category' ? categoryForm.description : subcategoryForm.description}
              />
            </label>
            <button className="admin-button" disabled={saving || !token.trim()} type="submit">
              {saving ? 'Saving…' : categoryMode === 'subcategory' ? 'Add subcategory' : 'Add category'}
            </button>
          </form>
          <div className="admin-category-list">
            <h3>Existing categories</h3>
            {categories.length === 0 ? (
              <p>No categories found.</p>
            ) : (
              <ul>
                {categories.filter((category) => !category.parent).map((category) => (
                  <li key={category._id}>
                    {category.name}
                    {categories.filter((child) => child.parent === category._id).length > 0 && (
                      <ul>
                        {categories.filter((child) => child.parent === category._id).map((child) => (
                          <li key={child._id}>{child.name}</li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      ) : activeType === 'pages' ? (
        <AdminPages token={token.trim()} />
      ) : activeType === 'accounts' ? (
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

          {['blogs', 'articles'].includes(activeType) && (
            <div className="admin-category-control">
              <SearchableSelect
                label="Category"
                onChange={(category) => setForm({
                  ...form,
                  category,
                  subcategory: '',
                })}
                options={[
                  { value: '', label: 'No category' },
                  ...categories
                    .filter((category) => !category.parent)
                    .map((category) => ({ value: category._id, label: category.name })),
                ]}
                placeholder="No category"
                value={form.category}
              />
              <SearchableSelect
                label="Subcategory"
                disabled={!form.category || !categories.some((category) => String(category.parent) === String(form.category))}
                onChange={(subcategory) => setForm({ ...form, subcategory })}
                options={[
                  { value: '', label: 'No subcategory' },
                  ...categories
                    .filter((category) => String(category.parent) === String(form.category))
                    .map((subcategory) => ({ value: subcategory._id, label: subcategory.name })),
                ]}
                placeholder="No subcategory"
                value={form.subcategory}
              />
              <div className="admin-category-control__actions">
                <button
                  aria-label="Add category"
                  className="admin-category-icon"
                  onClick={() => openCategoryManager('category')}
                  title="Add category"
                  type="button"
                >
                  <svg aria-hidden="true" fill="none" height="20" stroke="currentColor" strokeLinecap="round" strokeWidth="2" viewBox="0 0 24 24" width="20">
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                </button>
                <button
                  aria-label="Add subcategory"
                  className="admin-category-icon"
                  onClick={() => openCategoryManager('subcategory', form.category)}
                  title="Add subcategory"
                  type="button"
                  disabled={!form.category}
                >
                  <svg aria-hidden="true" fill="none" height="20" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" viewBox="0 0 24 24" width="20">
                    <path d="M5 5v14M5 8h7a4 4 0 0 1 4 4v0a4 4 0 0 0 4 4h1" />
                    <circle cx="5" cy="5" r="2" />
                    <circle cx="19" cy="16" r="2" />
                  </svg>
                </button>
              </div>
            </div>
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

          {['blogs', 'articles', 'videos'].includes(activeType) && (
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
              src={resolveAssetUrl(editingItem.imageUrl)}
            />
          )}
          {editingItem?.coverMedia?.url && !editingItem.imageUrl && !image && (
            <img
              alt={editingItem.coverMedia.altText || 'Current cover'}
              className="admin-form__preview"
              src={resolveAssetUrl(editingItem.coverMedia.url)}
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
          {activeType === 'videos' ? 'Posted videos' : `Existing ${contentLabels[activeType].toLowerCase()}s`}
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
                  src={resolveAssetUrl(item.imageUrl || item.coverMedia.url)}
                />
              )}
              <div className="admin-item__details">
                <h3>{item.title}</h3>
                <p>{item.summary || item.body || item.videoUrl}</p>
                <ContentCategoryLabels category={item.category} subcategory={item.subcategory} />
                <span className="admin-item__status">{item.status}</span>
              </div>
              {['blogs', 'articles'].includes(activeType) && (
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