import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import API_BASE from '../api';
import { calculateMonthPanchang, formatHindiNumber } from '../utils/hinduPanchang';
import '../style/global.css';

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

function activePanchangItem(items) {
  if (!Array.isArray(items) || items.length === 0) return null;
  return items.find((item) => item.isActiveAtSunrise) || items[0];
}

function formatPanchangTime(value) {
  if (!value || Number.isNaN(new Date(value).getTime())) return '—';
  return new Date(value).toLocaleTimeString('hi-IN-u-nu-deva', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  });
}

function describePanchangItems(items) {
  if (!Array.isArray(items) || items.length === 0) return '—';
  return items.map((item) => [
    item.name,
    item.endTimeLocal ? `${formatPanchangTime(item.endTimeLocal)} तक` : '',
  ].filter(Boolean).join(' ')).join(' · ');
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
            body: event.description || 'KURSHA का एक महत्वपूर्ण कार्यक्रम अभी शुरू हो रहा है।',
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

  const panchangDays = useMemo(
    () => calculateMonthPanchang(visibleMonth),
    [visibleMonth]
  );

  const eventsByDay = useMemo(() => {
    const grouped = new Map();
    events.forEach((event) => {
      const key = dayKey(event.startsAt);
      grouped.set(key, [...(grouped.get(key) || []), event]);
    });
    return grouped;
  }, [events]);

  const panchangByDay = useMemo(
    () => new Map(panchangDays.map((day) => [day.date, day.data])),
    [panchangDays]
  );
  const selectedEvents = eventsByDay.get(dayKey(selectedDate)) || [];
  const selectedPanchangDate = `${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, '0')}-${String(selectedDate.getDate()).padStart(2, '0')}`;
  const selectedPanchang = panchangByDay.get(selectedPanchangDate);
  const selectedTithi = activePanchangItem(selectedPanchang?.angas?.tithis);
  const monthTitle = visibleMonth.toLocaleDateString('hi-IN-u-nu-deva', { month: 'long', year: 'numeric' });
  const hinduMonthNames = [...new Set(panchangDays.map((day) => day.data.calendar.chandramasa.name))];
  const vikramSamvat = panchangDays[0]?.data.calendar.samvat.vikramSamvat;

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
      setError(permissionError.message || 'सूचनाओं की अनुमति नहीं माँगी जा सकी।');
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
        throw new Error('कार्यक्रम की सही तारीख और समय दर्ज करें।');
      }
      if (endsAt && endsAt <= startsAt) throw new Error('समाप्ति का समय, प्रारंभ समय के बाद होना चाहिए।');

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
      setMessage(editingId ? 'कैलेंडर की तारीख अपडेट हो गई।' : 'महत्वपूर्ण तारीख जोड़ दी गई।');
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
    if (!window.confirm(`"${event.title}" को कैलेंडर से हटाएँ?`)) return;
    setError('');
    setMessage('');
    try {
      await readResponse(await fetch(`${API_BASE}/api/calendar/${event._id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      }));
      setMessage('कैलेंडर की तारीख हटा दी गई।');
      setReloadKey((current) => current + 1);
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const addComment = async (event, submitEvent) => {
    submitEvent.preventDefault();
    if (!token) {
      setError('टिप्पणी जोड़ने के लिए लॉग इन करें।');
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
      setMessage('टिप्पणी जोड़ दी गई।');
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  return (
    <main className="calendar-page">
      <header className="calendar-page__header">
        <h1>हिन्दू पंचांग</h1>
      </header>

      <div className="calendar-month-navigation">
        <button className="calendar-button" onClick={() => changeMonth(-1)} type="button">‹ पिछला</button>
        <h2>{monthTitle}</h2>
        <button className="calendar-button" onClick={() => changeMonth(1)} type="button">अगला ›</button>
      </div>
      <p className="calendar-hindu-month">
        {hinduMonthNames.join(' · ')}
        {vikramSamvat && ` · विक्रम संवत् ${formatHindiNumber(vikramSamvat)}`}
      </p>

      {error && <p className="calendar-message calendar-message--error" role="alert">{error}</p>}
      {message && <p className="calendar-message calendar-message--success" role="status">{message}</p>}

      <section className="calendar-month-grid" aria-label={`${monthTitle} का कैलेंडर`}>
        {weekdays.map((day) => <div className="calendar-weekday" key={day}>{day}</div>)}
        {calendarDays.map((day, index) => {
          if (!day) return <div aria-hidden="true" className="calendar-day calendar-day--empty" key={`empty-${index}`} />;
          const date = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), day);
          const key = dayKey(date);
          const dayEvents = eventsByDay.get(key) || [];
          const panchangDate = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
          const dayPanchang = panchangByDay.get(panchangDate);
          const dayTithi = activePanchangItem(dayPanchang?.angas?.tithis);
          const dayNakshatra = activePanchangItem(dayPanchang?.angas?.nakshatras);
          const isSelected = key === dayKey(selectedDate);
          const isToday = key === dayKey(new Date());
          return (
            <button
              aria-label={`${date.toLocaleDateString('hi-IN-u-nu-deva')}${dayTithi ? ` — ${dayTithi.name}` : ''}${dayNakshatra ? ` — नक्षत्र ${dayNakshatra.name}` : ''} — ${dayEvents.length} कार्यक्रम`}
              aria-pressed={isSelected}
              className={`calendar-day${isSelected ? ' is-selected' : ''}${isToday ? ' is-today' : ''}`}
              key={key}
              onClick={() => setSelectedDate(date)}
              type="button"
            >
              <span className="calendar-day__number">{formatHindiNumber(day)}</span>
              {(dayTithi || dayNakshatra || dayEvents.length > 0) && (
                <span className="calendar-day__events">
                  {dayTithi && <span>{dayTithi.name}</span>}
                  {dayNakshatra && <span>नक्षत्र {dayNakshatra.name}</span>}
                  {dayEvents.slice(0, 2).map((item) => <span key={item._id}>{item.title}</span>)}
                  {dayEvents.length > 2 && <span>+{dayEvents.length - 2}</span>}
                </span>
              )}
            </button>
          );
        })}
      </section>

      <section className="calendar-panchang">
        {!selectedPanchang && (
          <p>इस दिन के लिए पंचांग विवरण उपलब्ध नहीं है।</p>
        )}
        {selectedPanchang && (
          <>
            <p><strong>वार:</strong> {selectedPanchang.angas.vara.name}</p>
            <p><strong>मास:</strong> {selectedPanchang.calendar.chandramasa.name}{selectedPanchang.calendar.chandramasa.isAdhika ? ' (अधिक मास)' : ''}</p>
            <p><strong>विक्रम संवत्:</strong> {formatHindiNumber(selectedPanchang.calendar.samvat.vikramSamvat)} · <strong>शक संवत्:</strong> {formatHindiNumber(selectedPanchang.calendar.samvat.shakaSamvat)}</p>
            <p><strong>पक्ष:</strong> {selectedTithi?.paksha || '—'}</p>
            <p><strong>तिथि:</strong> {describePanchangItems(selectedPanchang.angas.tithis)}</p>
            <p><strong>नक्षत्र:</strong> {describePanchangItems(selectedPanchang.angas.nakshatras)}</p>
            <p><strong>योग:</strong> {describePanchangItems(selectedPanchang.angas.yogas)}</p>
            <p><strong>करण:</strong> {describePanchangItems(selectedPanchang.angas.karanas)}</p>
            <p>
              <strong>सूर्योदय / सूर्यास्त:</strong> {formatPanchangTime(selectedPanchang.sun.rise)} / {formatPanchangTime(selectedPanchang.sun.set)}
              {' · '}
              <strong>चंद्रोदय / चंद्रास्त:</strong> {formatPanchangTime(selectedPanchang.moon.rise)} / {formatPanchangTime(selectedPanchang.moon.set)}
            </p>
          </>
        )}
      </section>

      {notificationPermission !== 'granted' && (
        <section className="calendar-notifications" aria-live="polite">
          <p>
            {notificationPermission === 'default'
              ? 'कार्यक्रम शुरू होने पर सूचना पाने के लिए ब्राउज़र सूचनाएँ चालू करें।'
              : notificationPermission === 'denied'
                ? 'ब्राउज़र सेटिंग्स में सूचनाएँ बंद हैं।'
                : 'यह ब्राउज़र सिस्टम सूचनाओं का समर्थन नहीं करता।'}
          </p>
          {notificationPermission === 'default' && (
            <button className="calendar-button" onClick={enableNotifications} type="button">
              सूचनाएँ चालू करें
            </button>
          )}
        </section>
      )}
      {notificationPermission === 'granted' && (
        <p className="calendar-notification-status">सूचनाएँ चालू हैं। कार्यक्रम की याद दिलाने के लिए यह पेज खुला रखें।</p>
      )}

      <section className="calendar-selected-events">
        <h2>{selectedDate.toLocaleDateString('hi-IN-u-nu-deva', { day: 'numeric', month: 'long', year: 'numeric' })} के कार्यक्रम</h2>
        {loading && <p>कैलेंडर लोड हो रहा है…</p>}
        {!loading && selectedEvents.length === 0 && <p>इस दिन के लिए कोई कार्यक्रम नहीं है।</p>}
        {selectedEvents.map((event) => (
          <article className="calendar-event" key={event._id}>
            <div className="calendar-event__date">
              <time dateTime={event.startsAt}>{new Date(event.startsAt).toLocaleTimeString('hi-IN', { hour: 'numeric', minute: '2-digit' })}</time>
            </div>
            <div className="calendar-event__details">
              <h3>{event.title}</h3>
              {event.description && <p>{event.description}</p>}
              {event.location && <p>{event.location}</p>}
              <div className="calendar-comments">
                <h4>टिप्पणियाँ</h4>
                {(event.comments || []).length === 0 && <p>अभी तक कोई टिप्पणी नहीं है।</p>}
                {(event.comments || []).map((comment) => (
                  <div className="calendar-comment" key={comment._id}>
                    <strong>{comment.authorName}</strong>
                    <p>{comment.message}</p>
                    <time dateTime={comment.createdAt}>{new Date(comment.createdAt).toLocaleString('hi-IN')}</time>
                  </div>
                ))}
                {token ? (
                  <form className="calendar-comment-form" onSubmit={(submitEvent) => addComment(event, submitEvent)}>
                    <textarea
                      aria-label={`Comment on ${event.title}`}
                      maxLength={1000}
                      onChange={(inputEvent) => setCommentDrafts((current) => ({ ...current, [event._id]: inputEvent.target.value }))}
                      placeholder="इस बैठक या अवसर के बारे में टिप्पणी लिखें…"
                      required
                      rows="2"
                      value={commentDrafts[event._id] || ''}
                    />
                    <button className="calendar-button" type="submit">टिप्पणी जोड़ें</button>
                  </form>
                ) : (
                  <p>टिप्पणी जोड़ने के लिए <Link to="/login">लॉग इन करें</Link>।</p>
                )}
              </div>
            </div>
            {isAdmin && (
              <div className="calendar-event__actions">
                <button className="calendar-button calendar-button--secondary" onClick={() => editEvent(event)} type="button">बदलें</button>
                <button className="calendar-button calendar-button--danger" onClick={() => deleteEvent(event)} type="button">हटाएँ</button>
              </div>
            )}
          </article>
        ))}
      </section>

      {isAdmin && (
        <section className="calendar-panel">
          <h2>{editingId ? 'तारीख अपडेट करें' : 'महत्वपूर्ण तारीख जोड़ें'}</h2>
          <form className="calendar-form" onSubmit={saveEvent}>
            <label>कार्यक्रम का नाम
              <input onChange={(event) => setForm({ ...form, title: event.target.value })} required value={form.title} />
            </label>
            <label>शुरू होने की तारीख और समय
              <input onChange={(event) => setForm({ ...form, startsAt: event.target.value })} required type="datetime-local" value={form.startsAt} />
            </label>
            <label>समाप्ति की तारीख और समय (वैकल्पिक)
              <input onChange={(event) => setForm({ ...form, endsAt: event.target.value })} type="datetime-local" value={form.endsAt} />
            </label>
            <label>स्थान (वैकल्पिक)
              <input onChange={(event) => setForm({ ...form, location: event.target.value })} value={form.location} />
            </label>
            <label>विवरण (वैकल्पिक)
              <textarea onChange={(event) => setForm({ ...form, description: event.target.value })} rows="3" value={form.description} />
            </label>
            <label>स्थिति
              <select onChange={(event) => setForm({ ...form, status: event.target.value })} value={form.status}>
                <option value="published">प्रकाशित</option>
                <option value="draft">मसौदा</option>
              </select>
            </label>
            <div className="calendar-form__actions">
              <button className="calendar-button" disabled={saving} type="submit">
                {saving ? 'सहेजा जा रहा है…' : editingId ? 'बदलाव सहेजें' : 'तारीख जोड़ें'}
              </button>
              {editingId && <button className="calendar-button calendar-button--secondary" onClick={resetForm} type="button">रद्द करें</button>}
            </div>
          </form>
        </section>
      )}
    </main>
  );
}

export default CalendarPage;
