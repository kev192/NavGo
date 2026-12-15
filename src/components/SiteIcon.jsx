import { useState } from 'react';

const INLINE_SVGS = {
  github: (
    <svg viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
    </svg>
  ),
  youtube: (
    <svg viewBox="0 0 24 24" fill="currentColor">
      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814ZM9.545 15.568V8.432L15.818 12l-6.273 3.568Z" />
    </svg>
  ),
  notion: (
    <svg viewBox="0 0 24 24" fill="currentColor">
      <path d="M4.459 4.208c.746.606 1.026.56 2.428.466l13.215-.793c.28 0 .047-.28-.046-.326L17.86 1.968c-.42-.326-.98-.7-2.055-.607L3.01 2.295c-.466.046-.56.28-.374.466l1.823 1.447Zm.793 3.08v13.904c0 .747.373 1.027 1.214.98l14.523-.84c.841-.046.935-.56.935-1.166V6.354c0-.606-.233-.933-.748-.886l-15.177.887c-.56.047-.747.327-.747.933Zm14.337.745c.093.42 0 .84-.42.888l-.7.14v10.264c-.608.327-1.168.514-1.635.514-.748 0-.935-.234-1.495-.933l-4.577-7.186v6.952l1.448.327s0 .84-1.168.84l-3.22.186c-.094-.186 0-.653.327-.746l.84-.233V9.854L7.822 9.76c-.094-.42.14-1.026.793-1.073l3.456-.233 4.764 7.279v-6.44l-1.215-.14c-.093-.514.28-.886.747-.933l3.22-.187ZM2.87 1.13 15.945.197c1.635-.14 2.055.047 2.848.606l3.876 2.753c.654.466.84.747.84 1.353v15.49c0 .98-.373 1.54-1.634 1.633l-15.458.933c-.934.047-1.4-.093-1.914-.746l-3.175-4.107c-.467-.607-.654-1.073-.654-1.773V2.763c0-.793.374-1.493 1.216-1.633Z" />
    </svg>
  ),
  figma: (
    <svg viewBox="0 0 24 24" fill="none">
      <path d="M8.5 2h3.5v6.5H8.5a3.25 3.25 0 1 1 0-6.5Z" fill="#F24E1E" />
      <path d="M12 2h3.5a3.25 3.25 0 1 1 0 6.5H12V2Z" fill="#FF7262" />
      <path d="M12 11.75a3.25 3.25 0 1 1 6.5 0 3.25 3.25 0 0 1-6.5 0Z" fill="#1ABCFE" />
      <path d="M5.25 18.25A3.25 3.25 0 0 1 8.5 15H12v3.25a3.25 3.25 0 1 1-6.75 0Z" fill="#0ACF83" />
      <path d="M5.25 11.75A3.25 3.25 0 0 1 8.5 8.5H12V15H8.5a3.25 3.25 0 0 1-3.25-3.25Z" fill="#A259FF" />
    </svg>
  ),
  gmail: (
    <svg viewBox="0 0 24 24" fill="none">
      <path d="M2 6.5V18a1.5 1.5 0 0 0 1.5 1.5h3v-8.2L2 8V6.5Z" fill="#4285F4" />
      <path d="M22 6.5V18a1.5 1.5 0 0 1-1.5 1.5h-3v-8.2L22 8V6.5Z" fill="#34A853" />
      <path d="M17.5 11.3V5.8L12 9.9 6.5 5.8v5.5L12 15.4l5.5-4.1Z" fill="#EA4335" />
      <path d="M2 6.5A1.5 1.5 0 0 1 4.4 5.3L6.5 6.8v4.5L2 8V6.5Z" fill="#C5221F" />
      <path d="M22 6.5a1.5 1.5 0 0 0-2.4-1.2l-2.1 1.5v4.5L22 8V6.5Z" fill="#FBBC04" />
    </svg>
  ),
  perplexity: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2v20M4.5 6.5l7.5 5.5 7.5-5.5M4.5 17.5l7.5-5.5 7.5 5.5" />
      <path d="M4.5 6.5v11h15v-11h-15Z" />
      <path d="M7.5 2.5L12 6.5l4.5-4" />
    </svg>
  ),
  dribbble: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <path d="M19.13 5.09C15.22 9.14 10 10.44 2.25 10.94" />
      <path d="M21.75 12.84c-6.62-1.41-12.14 1-16.38 6.32" />
      <path d="M8.56 2.75c4.37 6 6 9.42 8 17.72" />
    </svg>
  ),
  unsplash: (
    <svg viewBox="0 0 24 24" fill="currentColor">
      <path d="M7.5 6.75V2h9v4.75h-9Zm9 3.75H22V22H2V10.5h5.5v4.75h9V10.5Z" />
    </svg>
  ),
  vercel: (
    <svg viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 3 22 20H2L12 3Z" />
    </svg>
  ),
  bilibili: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M7 3l3 3M17 3l-3 3" />
      <rect x="3" y="6" width="18" height="14" rx="4" />
      <path d="M8.5 12v1.5M15.5 12v1.5M10 16c1.2.8 2.8.8 4 0" />
    </svg>
  ),
  spotify: (
    <svg viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm4.58 14.42a.62.62 0 0 1-.86.21c-2.35-1.44-5.31-1.76-8.8-.96a.62.62 0 1 1-.28-1.21c3.82-.87 7.1-.5 9.73 1.11.3.18.39.56.21.85Zm1.22-2.72a.78.78 0 0 1-1.07.26c-2.69-1.65-6.79-2.13-9.97-1.17a.78.78 0 0 1-.45-1.49c3.63-1.1 8.15-.57 11.24 1.33.36.22.48.7.25 1.07Zm.1-2.83c-3.22-1.91-8.54-2.09-11.62-1.16a.93.93 0 1 1-.54-1.78c3.54-1.08 9.42-.87 13.13 1.33a.93.93 0 0 1-.97 1.61Z" />
    </svg>
  ),
  mdn: (
    <svg viewBox="0 0 24 24" fill="currentColor">
      <path d="m2 3 3 18h3l-3-18H2Zm6.5 0 3 18h3l-3-18h-3ZM15 3l3 18h3l-3-18h-3Z" />
    </svg>
  ),
  v2ex: (
    <svg viewBox="0 0 24 24" fill="currentColor">
      <path d="M3 6h3.2l3.8 9.2L13.8 6H17l-5.4 12H8.4L3 6Zm15.5 0H21l-3.2 12h-2.5L18.5 6Z" />
    </svg>
  ),
  wikipedia: (
    <svg viewBox="0 0 24 24" fill="currentColor">
      <path d="M3 5h4.2v1.3H5.8l4.1 9.8 2.2-5.3-1.9-4.5H8.8V5h4.4v1.3h-1.3l1.2 2.9 1.3-2.9h-1.1V5h4v1.3h-1.4l-2.1 4.8 2 4.9 4.2-9.7h-1.5V5H22v1.3h-1.3l-5.5 12.7h-1.1l-2.1-5.1-2.2 5.1H8.7L3.4 6.3H2V5h1Z" />
    </svg>
  ),
  coursera: (
    <svg viewBox="0 0 24 24" fill="currentColor">
      <path d="M12.5 5a7 7 0 1 0 5.9 10.75l-2.35-1.5a4.2 4.2 0 1 1 0-4.5l2.35-1.5A6.98 6.98 0 0 0 12.5 5Z" />
    </svg>
  ),
  midjourney: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 17c3-4 6-8 8-12 1 4 4 8 8 12" />
      <path d="M3 19c4-1 8-1 18 0" />
      <path d="M10 15c1.5-2.5 2.5-5 3-7.5" />
    </svg>
  ),
  cursor: (
    <svg viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2 3.5 7v10L12 22l8.5-5V7L12 2Zm0 2.3 6.3 3.7-6.3 3.6-6.3-3.6L12 4.3ZM5.5 9.8l5.5 3.1v6.4l-5.5-3.2V9.8Zm7.5 9.5v-6.4l5.5-3.1v6.3L13 19.3Z" />
    </svg>
  ),
};

export default function SiteIcon({ site, className = 'logo' }) {
  const [imgFailed, setImgFailed] = useState(false);
  const icon = site?.icon;

  if (!icon) {
    return (
      <span className={`${className} fallback`} style={{ background: '#216ee6', color: '#fff' }}>
        {site?.name?.slice(0, 1)?.toUpperCase() || '?'}
      </span>
    );
  }

  if (icon.type === 'img') {
    return (
      <span
        className={className}
        style={icon.bg ? { background: icon.bg } : undefined}
      >
        <img
          src={icon.src}
          alt={site.name}
          className={icon.invert ? 'invert' : undefined}
          loading="lazy"
        />
      </span>
    );
  }

  if (icon.type === 'svg' && INLINE_SVGS[icon.key]) {
    return (
      <span
        className={`${className} svg-icon`}
        style={icon.color ? { color: icon.color } : undefined}
      >
        {INLINE_SVGS[icon.key]}
      </span>
    );
  }

  if (icon.type === 'url' && icon.src && !imgFailed) {
    return (
      <span className={className}>
        <img
          src={icon.src}
          alt={site.name}
          loading="lazy"
          onError={() => setImgFailed(true)}
        />
      </span>
    );
  }

  const domain =
    icon.domain ||
    (() => {
      try {
        return new URL(site.url).hostname;
      } catch {
        return '';
      }
    })();

  if (!imgFailed && domain) {
    return (
      <span className={className}>
        <img
          src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`}
          alt={site.name}
          loading="lazy"
          onError={() => setImgFailed(true)}
        />
      </span>
    );
  }

  return (
    <span
      className={`${className} fallback`}
      style={{ background: icon.bg || '#216ee6', color: '#fff' }}
    >
      {site?.name?.slice(0, 1)?.toUpperCase() || '?'}
    </span>
  );
}
