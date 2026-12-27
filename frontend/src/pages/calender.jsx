import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import '../style/global.css';

const API_BASE = (process.env.REACT_APP_API_URL || 'http://localhost:7000').replace(/\/$/, '');
const weekdays = ['रवि', 'सोम', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि'];
const emptyEvent = {
  title: '',
  description: '',
  startsAt: '',
  endsAt: '',
  location: '',
  status: 'published',
};

function toLocalDateTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

async function readResponse(response) {
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.message || `Request failed (${response.status})`);
  return payload;
}

function dayKey(value) {
  const date = new Date(value);
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function CalendarPage() {
  const token = localStorage.getItem('kurshaToken') || '';
  const role = localStorage.getItem('kurshaRole');
  const isAdmin = ['admin', 'superadmin'].includes(role);
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [events, setEvents] = useState([]);
  const [form, setForm] = useState(emptyEvent);
  const [commentDrafts, setCommentDrafts] = useState({});
  const [editingId, setEditingId] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [notificationPermission, setNotificationPermission] = useState(
    () => ('Notification' in window ? Notification.permission : 'unsupported')
  );
  const notifiedEvents = useRef(new Set());

  useEffect(() => {
    let cancelled = false;
    const monthStart = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), 1);
    const nextMonth = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + 1, 1);
    const from = encodeURIComponent(monthStart.toISOString());
    const to = encodeURIComponent(new Date(nextMonth.getTime() - 1).toISOString());
    const headers = token ? { Authorization: `Bearer ${token}` } : {};
    setLoading(true);
    setError('');

    fetch(`${API_BASE}/api/calendar?from=${from}&to=${to}`, { headers })
      .then(readResponse)
      .then((data) => {
        if (!cancelled) setEvents(Array.isArray(data) ? data : []);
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
  }, [token, visibleMonth, reloadKey]);

  useEffect(() => {
    if (notificationPermission !== 'granted') return undefined;

    const checkForStartingEvents = () => {
      const now = Date.now();
      events.forEach((event) => {
        const startsAt = new Date(event.startsAt).getTime();
        if (event.status === 'published' && startsAt <= now && startsAt > now - 60000 && !notifiedEvents.current.has(event._id)) {
          new Notification(event.title, {
            body: event.description || 'An important KURSHA event is starting now.',
            tag: event._id,
          });
          notifiedEvents.current.add(event._id);
        }
      });
    };

    checkForStartingEvents();
    const timer = window.setInterval(checkForStartingEvents, 10000);
    return () => window.clearInterval(timer);
  }, [events, notificationPermission]);

  const calendarDays = useMemo(() => {
    const firstWeekday = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), 1).getDay();
    const daysInMonth = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + 1, 0).getDate();
    return [
      ...Array(firstWeekday).fill(null),
      ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
    ];
  }, [visibleMonth]);

  const eventsByDay = useMemo(() => {
    const grouped = new Map();
    events.forEach((event) => {
      const key = dayKey(event.startsAt);
      grouped.set(key, [...(grouped.get(key) || []), event]);
    });
    return grouped;
  }, [events]);

  const selectedEvents = eventsByDay.get(dayKey(selectedDate)) || [];
  const monthTitle = visibleMonth.toLocaleDateString('hi-IN', { month: 'long', year: 'numeric' });

  const changeMonth = (amount) => {
    setVisibleMonth((current) => new Date(current.getFullYear(), current.getMonth() + amount, 1));
    setSelectedDate((current) => new Date(current.getFullYear(), current.getMonth() + amount, 1));
    resetForm();
  };

  const enableNotifications = async () => {
    if (!('Notification' in window)) {
      setNotificationPermission('unsupported');
      return;
    }
    try {
      setNotificationPermission(await Notification.requestPermission());
    } catch (permissionError) {
      setError(permissionError.message || 'Unable to request notification permission.');
    }
  };

  const resetForm = () => {
    setForm(emptyEvent);
    setEditingId('');
  };

  const saveEvent = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');
    setSaving(true);
    try {
      const startsAt = new Date(form.startsAt);
      const endsAt = form.endsAt ? new Date(form.endsAt) : null;
      if (Number.isNaN(startsAt.getTime()) || (endsAt && Number.isNaN(endsAt.getTime()))) {
        throw new Error('Enter a valid event date and time.');
      }
      if (endsAt && endsAt <= startsAt) throw new Error('The end time must be after the start time.');

      const body = {
        ...form,
        title: form.title.trim(),
        description: form.description.trim(),
        location: form.location.trim(),
        startsAt: startsAt.toISOString(),
        endsAt: endsAt ? endsAt.toISOString() : null,
        allDay: false,
      };
      const response = await fetch(`${API_BASE}${editingId ? `/api/calendar/${editingId}` : '/api/calendar'}`, {
        method: editingId ? 'PUT' : 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      await readResponse(response);
      setMessage(editingId ? 'Calendar date updated.' : 'Important date added.');
      resetForm();
      setReloadKey((current) => current + 1);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  };

  const editEvent = (event) => {
    setEditingId(event._id);
    setForm({
      title: event.title || '',
      description: event.description || '',
      startsAt: toLocalDateTime(event.startsAt),
      endsAt: event.endsAt ? toLocalDateTime(event.endsAt) : '',
      location: event.location || '',
      status: event.status || 'published',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const deleteEvent = async (event) => {
    if (!window.confirm(`Delete "${event.title}" from the calendar?`)) return;
    setError('');
    setMessage('');
    try {
      await readResponse(await fetch(`${API_BASE}/api/calendar/${event._id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      }));
      setMessage('Calendar date deleted.');
      setReloadKey((current) => current + 1);
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const addComment = async (event, submitEvent) => {
    submitEvent.preventDefault();
    if (!token) {
      setError('Log in to add a comment.');
      return;
    }
    const messageText = (commentDrafts[event._id] || '').trim();
    if (!messageText) return;

    setError('');
    setMessage('');
    try {
      const comment = await readResponse(await fetch(`${API_BASE}/api/calendar/${event._id}/comments`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: messageText }),
      }));
      setEvents((current) => current.map((item) => (
        item._id === event._id ? { ...item, comments: [...(item.comments || []), comment] } : item
      )));
      setCommentDrafts((current) => ({ ...current, [event._id]: '' }));
      setMessage('Comment added.');
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  return (
    <main className="calendar-page">
      <header className="calendar-page__header">
        <h1>हिन्दी कैलेंडर</h1>
      </header>

      <div className="calendar-month-navigation">
        <button className="calendar-button" onClick={() => changeMonth(-1)} type="button">‹ पिछला</button>
        <h2>{monthTitle}</h2>
        <button className="calendar-button" onClick={() => changeMonth(1)} type="button">अगला ›</button>
      </div>

      {error && <p className="calendar-message calendar-message--error" role="alert">{error}</p>}
      {message && <p className="calendar-message calendar-message--success" role="status">{message}</p>}

      <section className="calendar-month-grid" aria-label={`Calendar for ${monthTitle}`}>
        {weekdays.map((day) => <div className="calendar-weekday" key={day}>{day}</div>)}
        {calendarDays.map((day, index) => {
          if (!day) return <div aria-hidden="true" className="calendar-day calendar-day--empty" key={`empty-${index}`} />;
          const date = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), day);
          const key = dayKey(date);
          const dayEvents = eventsByDay.get(key) || [];
          const isSelected = key === dayKey(selectedDate);
          const isToday = key === dayKey(new Date());
          return (
            <button
              aria-label={`${date.toLocaleDateString()}, ${dayEvents.length} events`}
              aria-pressed={isSelected}
              className={`calendar-day${isSelected ? ' is-selected' : ''}${isToday ? ' is-today' : ''}`}
              key={key}
              onClick={() => setSelectedDate(date)}
              type="button"
            >
              <span className="calendar-day__number">{day}</span>
              {dayEvents.length > 0 && (
                <span className="calendar-day__events">
                  {dayEvents.slice(0, 2).map((item) => <span key={item._id}>{item.title}</span>)}
                  {dayEvents.length > 2 && <span>+{dayEvents.length - 2}</span>}
                </span>
              )}
            </button>
          );
        })}
      </section>

      <section className="calendar-panchang">
        तिथि, पक्ष और त्योहार: पंचांग विवरण उपलब्ध नहीं है। महत्वपूर्ण तिथियां व्यवस्थापक द्वारा जोड़ी जाती हैं।
      </section>

      {notificationPermission !== 'granted' && (
        <section className="calendar-notifications" aria-live="polite">
          <p>
            {notificationPermission === 'default'
              ? 'Enable browser notifications to be notified when an event starts.'
              : notificationPermission === 'denied'
                ? 'Notifications are blocked in browser settings.'
                : 'This browser does not support system notifications.'}
          </p>
          {notificationPermission === 'default' && (
            <button className="calendar-button" onClick={enableNotifications} type="button">
              Enable notifications
            </button>
          )}
        </section>
      )}
      {notificationPermission === 'granted' && (
        <p className="calendar-notification-status">Notifications enabled. Keep this page open for event reminders.</p>
      )}

      <section className="calendar-selected-events">
        <h2>{selectedDate.toLocaleDateString('hi-IN', { day: 'numeric', month: 'long', year: 'numeric' })} के कार्यक्रम</h2>
        {loading && <p>कैलेंडर लोड हो रहा है…</p>}
        {!loading && selectedEvents.length === 0 && <p>इस दिन के लिए कोई कार्यक्रम नहीं है।</p>}
        {selectedEvents.map((event) => (
          <article className="calendar-event" key={event._id}>
            <div className="calendar-event__date">
              <time dateTime={event.startsAt}>{new Date(event.startsAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</time>
            </div>
            <div className="calendar-event__details">
              <h3>{event.title}</h3>
              {event.description && <p>{event.description}</p>}
              {event.location && <p>{event.location}</p>}
              <div className="calendar-comments">
                <h4>Comments</h4>
                {(event.comments || []).length === 0 && <p>No comments yet.</p>}
                {(event.comments || []).map((comment) => (
                  <div className="calendar-comment" key={comment._id}>
                    <strong>{comment.authorName}</strong>
                    <p>{comment.message}</p>
                    <time dateTime={comment.createdAt}>{new Date(comment.createdAt).toLocaleString()}</time>
                  </div>
                ))}
                {token ? (
                  <form className="calendar-comment-form" onSubmit={(submitEvent) => addComment(event, submitEvent)}>
                    <textarea
                      aria-label={`Comment on ${event.title}`}
                      maxLength={1000}
                      onChange={(inputEvent) => setCommentDrafts((current) => ({ ...current, [event._id]: inputEvent.target.value }))}
                      placeholder="Write a comment about this meeting or occasion…"
                      required
                      rows="2"
                      value={commentDrafts[event._id] || ''}
                    />
                    <button className="calendar-button" type="submit">Add comment</button>
                  </form>
                ) : (
                  <p><Link to="/login">Log in</Link> to add a comment.</p>
                )}
              </div>
            </div>
            {isAdmin && (
              <div className="calendar-event__actions">
                <button className="calendar-button calendar-button--secondary" onClick={() => editEvent(event)} type="button">Edit</button>
                <button className="calendar-button calendar-button--danger" onClick={() => deleteEvent(event)} type="button">Delete</button>
              </div>
            )}
          </article>
        ))}
      </section>

      {isAdmin && (
        <section className="calendar-panel">
          <h2>{editingId ? 'Update date' : 'Add an important date'}</h2>
          <form className="calendar-form" onSubmit={saveEvent}>
            <label>Event title
              <input onChange={(event) => setForm({ ...form, title: event.target.value })} required value={form.title} />
            </label>
            <label>Start date and time
              <input onChange={(event) => setForm({ ...form, startsAt: event.target.value })} required type="datetime-local" value={form.startsAt} />
            </label>
            <label>End date and time (optional)
              <input onChange={(event) => setForm({ ...form, endsAt: event.target.value })} type="datetime-local" value={form.endsAt} />
            </label>
            <label>Location (optional)
              <input onChange={(event) => setForm({ ...form, location: event.target.value })} value={form.location} />
            </label>
            <label>Description (optional)
              <textarea onChange={(event) => setForm({ ...form, description: event.target.value })} rows="3" value={form.description} />
            </label>
            <label>Status
              <select onChange={(event) => setForm({ ...form, status: event.target.value })} value={form.status}>
                <option value="published">Published</option>
                <option value="draft">Draft</option>
              </select>
            </label>
            <div className="calendar-form__actions">
              <button className="calendar-button" disabled={saving} type="submit">
                {saving ? 'Saving…' : editingId ? 'Save changes' : 'Add date'}
              </button>
              {editingId && <button className="calendar-button calendar-button--secondary" onClick={resetForm} type="button">Cancel</button>}
            </div>
          </form>
        </section>
      )}
    </main>
  );
}

export default CalendarPage;
