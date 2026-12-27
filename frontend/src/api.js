const API_BASE = (
  process.env.REACT_APP_API_URL || 'https://kursha-event-manager-platform-1.onrender.com'
).replace(/\/$/, '');

export const resolveAssetUrl = (url) => {
  if (typeof url !== 'string' || !url.trim()) return '';
  const assetUrl = url.trim();

  if (/^(?:https?:)?\/\//i.test(assetUrl)) {
    return assetUrl.startsWith('//') ? `https:${assetUrl}` : assetUrl;
  }
  if (/^(?:data|blob):/i.test(assetUrl)) return assetUrl;

  return `${API_BASE}/${assetUrl.replace(/^\/+/, '')}`;
};

export default API_BASE;
