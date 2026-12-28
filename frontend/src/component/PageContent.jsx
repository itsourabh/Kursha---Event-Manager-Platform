function getVideoEmbedUrl(rawUrl) {
  try {
    const url = new URL(rawUrl);
    const host = url.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      const videoId = url.pathname.split('/').filter(Boolean)[0];
      return videoId ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}` : '';
    }
    if (['youtube.com', 'm.youtube.com', 'youtube-nocookie.com'].includes(host)) {
      const videoId = url.searchParams.get('v') || url.pathname.match(/\/(?:shorts|embed)\/([^/]+)/)?.[1];
      return videoId ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}` : '';
    }
    if (host === 'vimeo.com') {
      const videoId = url.pathname.split('/').filter(Boolean).pop();
      return videoId ? `https://player.vimeo.com/video/${encodeURIComponent(videoId)}` : '';
    }
    if (host === 'player.vimeo.com' && /^\/video\/[\d]+/.test(url.pathname)) {
      return url.href;
    }
  } catch {
    return '';
  }
  return '';
}

function getSafeLinkUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || rawUrl.includes('\\') || rawUrl.split('').some((character) => character.charCodeAt(0) <= 31)) {
    return '';
  }
  if (rawUrl.startsWith('/') && !rawUrl.startsWith('//')) return rawUrl;
  try {
    const url = new URL(rawUrl);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
}

function isDirectVideoUrl(rawUrl) {
  try {
    return /\.(mp4|webm|mov)$/i.test(new URL(rawUrl).pathname);
  } catch {
    return false;
  }
}

function PageSection({ section }) {
  if (section.type === 'heading') {
    const Heading = section.level === 3 ? 'h3' : 'h2';
    return <Heading className="page-content__heading">{section.text}</Heading>;
  }

  if (section.type === 'paragraph') {
    return <p className="page-content__paragraph">{section.text}</p>;
  }

  if (section.type === 'image' || section.type === 'banner') {
    const imageUrl = getSafeLinkUrl(section.url)
      || (section.file?.type?.startsWith('image/') && section.url?.startsWith('blob:') ? section.url : '');
    if (!imageUrl) return null;
    return (
      <figure className={`page-content__image page-content__image--${section.type}`}>
        <img alt={section.altText || ''} src={imageUrl} />
        {section.label && <figcaption>{section.label}</figcaption>}
      </figure>
    );
  }

  if (section.type === 'video') {
    const embedUrl = getVideoEmbedUrl(section.url);
    if (embedUrl) {
      return (
        <div className="page-content__video">
          <iframe
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            loading="lazy"
            src={embedUrl}
            title={section.label || 'Page video'}
          />
        </div>
      );
    }

    if (!isDirectVideoUrl(section.url) && !section.file?.type?.startsWith('video/')) {
      const safeUrl = getSafeLinkUrl(section.url);
      return safeUrl
        ? <p className="page-content__action"><a className="page-content__link" href={safeUrl} rel="noopener noreferrer" target="_blank">{section.label || 'Open video'}</a></p>
        : <p className="page-content__paragraph">Video link is not available.</p>;
    }

    return (
      <video className="page-content__uploaded-video" controls playsInline preload="metadata" src={section.url}>
        Your browser does not support embedded videos.
      </video>
    );
  }

  const safeUrl = getSafeLinkUrl(section.url);
  if (!safeUrl) return <p className="page-content__paragraph">This link is not available.</p>;
  const isInternal = safeUrl.startsWith('/') && !safeUrl.startsWith('//');
  const linkProps = isInternal
    ? { href: safeUrl }
    : { href: safeUrl, rel: 'noopener noreferrer', target: '_blank' };
  const className = section.type === 'button'
    ? 'page-content__button'
    : 'page-content__link';

  return (
    <p className="page-content__action">
      <a className={className} {...linkProps}>{section.label || section.url}</a>
    </p>
  );
}

function PageContent({ page }) {
  const mainSections = page.sections.filter((section) => section.placement !== 'sidebar');
  const sidebarSections = page.sections.filter((section) => section.placement === 'sidebar');

  return (
    <main className={`dynamic-page dynamic-page--${page.layout || 'standard'}`}>
      <div className={`dynamic-page__layout${sidebarSections.length ? ' dynamic-page__layout--sidebar' : ''}`}>
        <h1 className="dynamic-page__title">{page.title}</h1>
        <article className="dynamic-page__content">
          {mainSections.map((section, index) => (
            <PageSection key={section._id || section.localId || index} section={section} />
          ))}
        </article>
        {sidebarSections.length > 0 && (
          <aside aria-label="Additional page content" className="dynamic-page__sidebar">
            {sidebarSections.map((section, index) => (
              <PageSection key={section._id || section.localId || index} section={section} />
            ))}
          </aside>
        )}
      </div>
    </main>
  );
}

export default PageContent;
