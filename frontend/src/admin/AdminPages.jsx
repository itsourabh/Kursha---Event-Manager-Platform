import { useCallback, useEffect, useRef, useState } from 'react';
import API_BASE from '../api';
import PageContent from '../component/PageContent';
import './AdminPages.css';

const pageLayouts = [
  { value: 'standard', label: 'Standard' },
  { value: 'wide', label: 'Wide' },
  { value: 'landing', label: 'Landing page' },
];

const sectionTypes = [
  { value: 'heading', label: 'Heading' },
  { value: 'paragraph', label: 'Paragraph' },
  { value: 'image', label: 'Image' },
  { value: 'banner', label: 'Banner image' },
  { value: 'video', label: 'Video' },
  { value: 'link', label: 'External or internal link' },
  { value: 'button', label: 'Call-to-action button' },
];

const createSection = (type) => ({
  localId: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
  type,
  placement: 'main',
  level: 2,
  text: '',
  url: '',
  altText: '',
  label: '',
  file: null,
  previewUrl: '',
});

const emptyPage = () => ({
  title: '',
  slug: '',
  navLabel: '',
  sections: [],
  layout: 'standard',
  status: 'draft',
  publishAt: '',
  seoTitle: '',
  seoDescription: '',
  showInMainNav: false,
  showInFooter: false,
});

const slugify = (value) => value
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-|-$/g, '');

const formatDateTimeLocal = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
};

const normalizePageForm = (page) => ({
  ...emptyPage(),
  ...page,
  publishAt: formatDateTimeLocal(page.publishAt),
  sections: (page.sections || []).map((section) => ({
    ...createSection(section.type),
    ...section,
    file: null,
    previewUrl: section.url || '',
  })),
});

async function apiRequest(path, token, options = {}) {
  const headers = { Authorization: `Bearer ${token}` };
  if (options.body && !(options.body instanceof FormData)) headers['Content-Type'] = 'application/json';
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: { ...headers, ...options.headers },
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.message || `Request failed (${response.status})`);
  return payload;
}

function revokeSectionPreview(section) {
  if (section.previewUrl?.startsWith('blob:')) URL.revokeObjectURL(section.previewUrl);
}

function AdminPages({ token }) {
  const [pages, setPages] = useState([]);
  const [page, setPage] = useState(emptyPage);
  const [editingId, setEditingId] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [newSectionType, setNewSectionType] = useState('paragraph');
  const [slugEdited, setSlugEdited] = useState(false);
  const draggedIndex = useRef(null);

  const loadPages = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await apiRequest('/api/pages/admin', token);
      setPages(Array.isArray(result.items) ? result.items : []);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadPages();
  }, [loadPages]);

  const resetEditor = () => {
    page.sections.forEach(revokeSectionPreview);
    setPage(emptyPage());
    setEditingId('');
    setSlugEdited(false);
    setPreviewing(false);
    setError('');
    setMessage('');
  };

  const updateSection = (index, updates) => {
    setPage((current) => ({
      ...current,
      sections: current.sections.map((section, sectionIndex) => (
        sectionIndex === index ? { ...section, ...updates } : section
      )),
    }));
  };

  const removeSection = (index) => {
    const section = page.sections[index];
    revokeSectionPreview(section);
    setPage((current) => ({
      ...current,
      sections: current.sections.filter((_, sectionIndex) => sectionIndex !== index),
    }));
  };

  const moveSection = (fromIndex, toIndex) => {
    if (toIndex < 0 || toIndex >= page.sections.length || fromIndex === toIndex) return;
    setPage((current) => {
      const sections = [...current.sections];
      const [movedSection] = sections.splice(fromIndex, 1);
      sections.splice(toIndex, 0, movedSection);
      return { ...current, sections };
    });
  };

  const addSection = () => {
    setPage((current) => ({
      ...current,
      sections: [...current.sections, createSection(newSectionType)],
    }));
  };

  const editPage = (pageToEdit) => {
    page.sections.forEach(revokeSectionPreview);
    setPage(normalizePageForm(pageToEdit));
    setEditingId(pageToEdit._id);
    setSlugEdited(true);
    setPreviewing(false);
    setError('');
    setMessage('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const uploadSectionFile = async (file) => {
    const formData = new FormData();
    formData.append('file', file);
    return apiRequest('/api/media', token, { method: 'POST', body: formData });
  };

  const submitPage = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');
    setSaving(true);
    const uploadedMediaIds = [];
    try {
      const sections = [];
      for (const section of page.sections) {
        let url = section.url.trim();
        if (section.file) {
          const uploaded = await uploadSectionFile(section.file);
          uploadedMediaIds.push(uploaded._id);
          url = uploaded.url;
        }
        sections.push({
          type: section.type,
          placement: section.placement,
          level: section.level,
          text: section.text.trim(),
          url,
          altText: section.altText.trim(),
          label: section.label.trim(),
        });
      }

      const body = {
        title: page.title.trim(),
        slug: page.slug.trim(),
        navLabel: page.navLabel.trim(),
        sections,
        layout: page.layout,
        status: page.status,
        publishAt: page.status === 'scheduled' ? new Date(page.publishAt).toISOString() : null,
        seoTitle: page.seoTitle.trim(),
        seoDescription: page.seoDescription.trim(),
        showInMainNav: page.showInMainNav,
        showInFooter: page.showInFooter,
      };
      const savedPage = await apiRequest(
        editingId ? `/api/pages/${encodeURIComponent(editingId)}` : '/api/pages',
        token,
        { method: editingId ? 'PUT' : 'POST', body: JSON.stringify(body) }
      );
      page.sections.forEach(revokeSectionPreview);
      const updatedPage = normalizePageForm(savedPage);
      setPage(updatedPage);
      setEditingId(savedPage._id);
      setSlugEdited(true);
      setMessage(`Page ${savedPage.status === 'scheduled' ? 'scheduled' : 'saved'} successfully.`);
      window.dispatchEvent(new Event('kursha-pages-update'));
      await loadPages();
    } catch (requestError) {
      setError(requestError.message);
      await Promise.all(uploadedMediaIds.map((mediaId) => (
        apiRequest(`/api/media/${encodeURIComponent(mediaId)}`, token, { method: 'DELETE' })
          .catch((cleanupError) => {
            console.error('Unable to remove unused uploaded page media:', cleanupError);
          })
      )));
    } finally {
      setSaving(false);
    }
  };

  const deletePage = async (pageToDelete) => {
    if (!window.confirm(`Delete the page "${pageToDelete.title}"?`)) return;
    setError('');
    setMessage('');
    try {
      await apiRequest(`/api/pages/${encodeURIComponent(pageToDelete._id)}`, token, { method: 'DELETE' });
      setPages((current) => current.filter((entry) => entry._id !== pageToDelete._id));
      window.dispatchEvent(new Event('kursha-pages-update'));
      if (editingId === pageToDelete._id) resetEditor();
      setMessage('Page deleted.');
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const previewPage = {
    ...page,
    sections: page.sections.map((section) => ({
      ...section,
      url: section.previewUrl || section.url,
    })),
  };

  return (
    <div className="admin-page-manager">
      {error && <p className="admin-alert admin-alert--error" role="alert">{error}</p>}
      {message && <p className="admin-alert admin-alert--success" role="status">{message}</p>}

      <section className="admin-panel" aria-labelledby="page-editor-title">
        <div className="page-manager__heading">
          <h2 id="page-editor-title">{editingId ? 'Edit custom page' : 'Create custom page'}</h2>
          {editingId && (
            <button className="admin-button admin-button--secondary" onClick={resetEditor} type="button">
              New page
            </button>
          )}
        </div>

        <form className="admin-form page-manager__form" onSubmit={submitPage}>
          <label>
            Page title
            <input
              maxLength={160}
              onChange={(event) => {
                const title = event.target.value;
                setPage((current) => ({
                  ...current,
                  title,
                  slug: slugEdited ? current.slug : slugify(title),
                }));
              }}
              required
              value={page.title}
            />
          </label>

          <label>
            URL slug
            <span className="page-manager__slug-field">
              <span>/pages/</span>
              <input
                maxLength={100}
                onChange={(event) => {
                  setSlugEdited(true);
                  setPage((current) => ({ ...current, slug: event.target.value.toLowerCase() }));
                }}
                pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
                required
                value={page.slug}
              />
            </span>
          </label>

          <label>
            Navigation label (optional)
            <input
              maxLength={50}
              onChange={(event) => setPage((current) => ({ ...current, navLabel: event.target.value }))}
              value={page.navLabel}
            />
          </label>

          <div className="page-manager__settings-grid">
            <label>
              Layout / template
              <select
                onChange={(event) => setPage((current) => ({ ...current, layout: event.target.value }))}
                value={page.layout}
              >
                {pageLayouts.map((layout) => <option key={layout.value} value={layout.value}>{layout.label}</option>)}
              </select>
            </label>
            <label>
              Publication status
              <select
                onChange={(event) => setPage((current) => ({ ...current, status: event.target.value }))}
                value={page.status}
              >
                <option value="draft">Draft</option>
                <option value="published">Publish now</option>
                <option value="scheduled">Schedule publication</option>
                <option value="unpublished">Unpublished</option>
              </select>
            </label>
          </div>

          {page.status === 'scheduled' && (
            <label>
              Publish at
              <input
                min={formatDateTimeLocal(new Date())}
                onChange={(event) => setPage((current) => ({ ...current, publishAt: event.target.value }))}
                required
                type="datetime-local"
                value={page.publishAt}
              />
            </label>
          )}

          <fieldset className="page-manager__menu-options">
            <legend>Navigation menus</legend>
            <label>
              <input
                checked={page.showInMainNav}
                onChange={(event) => setPage((current) => ({ ...current, showInMainNav: event.target.checked }))}
                type="checkbox"
              />
              Add to main navigation
            </label>
            <label>
              <input
                checked={page.showInFooter}
                onChange={(event) => setPage((current) => ({ ...current, showInFooter: event.target.checked }))}
                type="checkbox"
              />
              Add to footer menu
            </label>
          </fieldset>

          <section aria-labelledby="page-sections-title" className="page-manager__sections">
            <div className="page-manager__sections-heading">
              <h3 id="page-sections-title">Content sections</h3>
              <div className="page-manager__add-section">
                <select
                  aria-label="Section type to add"
                  onChange={(event) => setNewSectionType(event.target.value)}
                  value={newSectionType}
                >
                  {sectionTypes.map((sectionType) => (
                    <option key={sectionType.value} value={sectionType.value}>{sectionType.label}</option>
                  ))}
                </select>
                <button className="admin-button admin-button--secondary" onClick={addSection} type="button">
                  Add section
                </button>
              </div>
            </div>
            {page.sections.length === 0 && <p>Add sections to build this page.</p>}
            <div className="page-manager__section-list">
              {page.sections.map((section, index) => (
                <article
                  className="page-manager__section"
                  draggable
                  key={section.localId || section._id}
                  onDragStart={(event) => {
                    draggedIndex.current = index;
                    event.dataTransfer.setData('text/plain', String(index));
                    event.dataTransfer.effectAllowed = 'move';
                  }}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => {
                    event.preventDefault();
                    if (draggedIndex.current !== null) moveSection(draggedIndex.current, index);
                    draggedIndex.current = null;
                  }}
                  onDragEnd={() => { draggedIndex.current = null; }}
                >
                  <div className="page-manager__section-title">
                    <span aria-hidden="true" className="page-manager__drag-handle">⠿</span>
                    <strong>{sectionTypes.find((item) => item.value === section.type)?.label || section.type}</strong>
                    <label>
                      Display in
                      <select
                        aria-label={`Display section ${index + 1} in`}
                        onChange={(event) => updateSection(index, { placement: event.target.value })}
                        value={section.placement || 'main'}
                      >
                        <option value="main">Main content</option>
                        <option value="sidebar">Sidebar</option>
                      </select>
                    </label>
                    <div className="page-manager__section-order">
                      <button
                        aria-label={`Move section ${index + 1} up`}
                        disabled={index === 0}
                        onClick={() => moveSection(index, index - 1)}
                        type="button"
                      >↑</button>
                      <button
                        aria-label={`Move section ${index + 1} down`}
                        disabled={index === page.sections.length - 1}
                        onClick={() => moveSection(index, index + 1)}
                        type="button"
                      >↓</button>
                      <button
                        aria-label={`Remove section ${index + 1}`}
                        className="page-manager__remove-section"
                        onClick={() => removeSection(index)}
                        type="button"
                      >Remove</button>
                    </div>
                  </div>

                  {section.type === 'heading' && (
                    <>
                      <label>
                        Heading text
                        <input
                          maxLength={30000}
                          onChange={(event) => updateSection(index, { text: event.target.value })}
                          value={section.text}
                        />
                      </label>
                      <label>
                        Heading style
                        <select
                          onChange={(event) => updateSection(index, { level: Number(event.target.value) })}
                          value={section.level}
                        >
                          <option value="2">Section heading</option>
                          <option value="3">Small heading</option>
                        </select>
                      </label>
                    </>
                  )}
                  {section.type === 'paragraph' && (
                    <label>
                      Paragraph text
                      <textarea
                        maxLength={30000}
                        onChange={(event) => updateSection(index, { text: event.target.value })}
                        rows="5"
                        value={section.text}
                      />
                    </label>
                  )}
                  {['image', 'banner'].includes(section.type) && (
                    <>
                      <label>
                        Upload image
                        <input
                          accept="image/jpeg,image/png,image/gif,image/webp"
                          onChange={(event) => {
                            const file = event.target.files?.[0] || null;
                            if (!file) return;
                            revokeSectionPreview(page.sections[index]);
                            updateSection(index, {
                              file,
                              previewUrl: URL.createObjectURL(file),
                            });
                          }}
                          type="file"
                        />
                      </label>
                      <label>
                        Or image URL
                        <input
                          maxLength={2048}
                          onChange={(event) => {
                            revokeSectionPreview(page.sections[index]);
                            updateSection(index, {
                              file: null,
                              url: event.target.value,
                              previewUrl: event.target.value,
                            });
                          }}
                          placeholder="https://example.com/image.jpg"
                          type="url"
                          value={section.url}
                        />
                      </label>
                      <label>
                        Image alt text
                        <input
                          maxLength={300}
                          onChange={(event) => updateSection(index, { altText: event.target.value })}
                          value={section.altText}
                        />
                      </label>
                      <label>
                        Caption (optional)
                        <input
                          maxLength={160}
                          onChange={(event) => updateSection(index, { label: event.target.value })}
                          value={section.label}
                        />
                      </label>
                      {section.previewUrl && <img alt={section.altText} className="page-manager__image-preview" src={section.previewUrl} />}
                    </>
                  )}
                  {section.type === 'video' && (
                    <>
                      <label>
                        Upload video (optional)
                        <input
                          accept="video/mp4,video/webm,video/quicktime"
                          onChange={(event) => {
                            const file = event.target.files?.[0] || null;
                            if (!file) return;
                            revokeSectionPreview(page.sections[index]);
                            updateSection(index, {
                              file,
                              previewUrl: URL.createObjectURL(file),
                            });
                          }}
                          type="file"
                        />
                      </label>
                      <label>
                        Or video URL
                        <input
                          maxLength={2048}
                          onChange={(event) => {
                            revokeSectionPreview(page.sections[index]);
                            updateSection(index, {
                              file: null,
                              url: event.target.value,
                              previewUrl: event.target.value,
                            });
                          }}
                          placeholder="YouTube, Vimeo, or direct video URL"
                          type="url"
                          value={section.url}
                        />
                      </label>
                      <label>
                        Video title (optional)
                        <input
                          maxLength={160}
                          onChange={(event) => updateSection(index, { label: event.target.value })}
                          value={section.label}
                        />
                      </label>
                    </>
                  )}
                  {['link', 'button'].includes(section.type) && (
                    <>
                      <label>
                        Link label
                        <input
                          maxLength={160}
                          onChange={(event) => updateSection(index, { label: event.target.value })}
                          value={section.label}
                        />
                      </label>
                      <label>
                        Destination URL
                        <input
                          maxLength={2048}
                          onChange={(event) => updateSection(index, { url: event.target.value })}
                          placeholder="https://example.com or /blogs"
                          value={section.url}
                        />
                      </label>
                    </>
                  )}
                </article>
              ))}
            </div>
          </section>

          <section className="page-manager__seo" aria-labelledby="page-seo-title">
            <h3 id="page-seo-title">SEO settings</h3>
            <label>
              SEO title
              <input
                maxLength={70}
                onChange={(event) => setPage((current) => ({ ...current, seoTitle: event.target.value }))}
                value={page.seoTitle}
              />
            </label>
            <label>
              SEO description
              <textarea
                maxLength={160}
                onChange={(event) => setPage((current) => ({ ...current, seoDescription: event.target.value }))}
                rows="3"
                value={page.seoDescription}
              />
            </label>
          </section>

          <div className="admin-form__actions">
            <button className="admin-button" disabled={saving} type="submit">
              {saving ? 'Saving…' : editingId ? 'Save page' : 'Create page'}
            </button>
            <button
              className="admin-button admin-button--secondary"
              onClick={() => setPreviewing((current) => !current)}
              type="button"
            >
              {previewing ? 'Hide preview' : 'Preview page'}
            </button>
          </div>
        </form>

        {previewing && (
          <section aria-label="Page preview" className="page-manager__preview">
            <div className="page-manager__preview-heading">
              <h3>Preview (not published)</h3>
              <span>{page.slug ? `/pages/${page.slug}` : 'Set a slug before publishing.'}</span>
            </div>
            <PageContent page={previewPage} />
          </section>
        )}
      </section>

      <section className="admin-content-list page-manager__list" aria-labelledby="managed-pages-title">
        <h2 id="managed-pages-title">Managed pages</h2>
        {loading && <p>Loading pages…</p>}
        {!loading && pages.length === 0 && <p>No custom pages yet.</p>}
        <div className="admin-content-list__grid">
          {pages.map((item) => (
            <article className="admin-item" key={item._id}>
              <div className="admin-item__details">
                <h3>{item.title}</h3>
                <p>
                  <code>/pages/{item.slug}</code>
                  {' · '}
                  <span className={`admin-item__status admin-item__status--${item.status}`}>{item.status}</span>
                  {item.status === 'scheduled' && item.publishAt && ` · ${new Date(item.publishAt).toLocaleString()}`}
                </p>
                <p>
                  {item.showInMainNav && 'Main navigation'}
                  {item.showInMainNav && item.showInFooter && ' · '}
                  {item.showInFooter && 'Footer menu'}
                </p>
              </div>
              <div className="admin-item__actions">
                <button className="admin-button admin-button--secondary" onClick={() => editPage(item)} type="button">
                  Edit / preview
                </button>
                {['published', 'scheduled'].includes(item.status) && (
                  <a className="admin-button admin-button--secondary" href={`/pages/${encodeURIComponent(item.slug)}`} rel="noopener noreferrer" target="_blank">
                    View
                  </a>
                )}
                <button className="admin-button admin-button--danger" onClick={() => deletePage(item)} type="button">
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

export default AdminPages;
