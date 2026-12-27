const API_BASE = (
  process.env.REACT_APP_API_URL || 'https://kursha-event-manager-platform-1.onrender.com'
).replace(/\/$/, '');

export default API_BASE;
