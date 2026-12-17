import { useEffect, useState } from 'react';

const FAVICON_CACHE_KEY = 'navgo_favicon_cache_v1';
const FAVICON_CACHE_TTL = 7 * 24 * 3600 * 1000;
const FAVICON_FAIL_TTL = 3600 * 1000;
const FAVICON_MAX_ENTRIES = 600;
const FAVICON_COMPRESS_THRESHOLD = 12 * 1024;
const FAVICON_MAX_RAW_BYTES = 128 * 1024;
const MAX_CONCURRENT_FETCHES = 8;

let faviconCache = null;
const inFlightFavicons = new Map();
let activeFetches = 0;
const fetchQueue = [];

function runWithConcurrency(fn) {
  return new Promise((resolve, reject) => {
    const start = () => {
      activeFetches += 1;
      Promise.resolve()
        .then(fn)
        .then(resolve, reject)
        .finally(() => {
          activeFetches -= 1;
          if (fetchQueue.length > 0) {
            const next = fetchQueue.shift();
            next();
          }
        });
    };
    if (activeFetches < MAX_CONCURRENT_FETCHES) {
      start();
    } else {
      fetchQueue.push(start);
    }
  });
}

function loadFaviconCache() {
  if (faviconCache) return faviconCache;
  if (typeof window === 'undefined') {
    faviconCache = {};
    return faviconCache;
  }
  try {
    const raw = localStorage.getItem(FAVICON_CACHE_KEY);
    faviconCache = raw ? JSON.parse(raw) || {} : {};
  } catch {
    faviconCache = {};
  }
  return faviconCache;
}

function saveFaviconCache() {
  if (typeof window === 'undefined' || !faviconCache) return;
  try {
    const entries = Object.entries(faviconCache);
    if (entries.length > FAVICON_MAX_ENTRIES) {
      entries.sort((a, b) => (b[1]?.ts || b[1]?.failAt || 0) - (a[1]?.ts || a[1]?.failAt || 0));
      faviconCache = Object.fromEntries(entries.slice(0, FAVICON_MAX_ENTRIES));
    }
    localStorage.setItem(FAVICON_CACHE_KEY, JSON.stringify(faviconCache));
  } catch {
    // 若超出配额则淘汰最旧一半条目再重试
    try {
      const entries = Object.entries(faviconCache);
      entries.sort((a, b) => (b[1]?.ts || b[1]?.failAt || 0) - (a[1]?.ts || a[1]?.failAt || 0));
      faviconCache = Object.fromEntries(entries.slice(0, Math.floor(entries.length / 2)));
      localStorage.setItem(FAVICON_CACHE_KEY, JSON.stringify(faviconCache));
    } catch {}
  }
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || ''));
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

async function compressBlobToIconDataUrl(blob) {
  try {
    const objUrl = URL.createObjectURL(blob);
    try {
      const img = await new Promise((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = objUrl;
      });
      const size = 64;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) return '';
      ctx.clearRect(0, 0, size, size);
      ctx.drawImage(img, 0, 0, size, size);
      return canvas.toDataURL('image/png');
    } finally {
      URL.revokeObjectURL(objUrl);
    }
  } catch {
    return '';
  }
}

function fetchAndCacheFavicon(cacheKey, domain, customSrc = '') {
  if (!cacheKey) return Promise.resolve({ ok: false });
  if (inFlightFavicons.has(cacheKey)) {
    return inFlightFavicons.get(cacheKey);
  }
  const params = new URLSearchParams();
  if (domain) params.set('domain', domain);
  if (customSrc) params.set('src', customSrc);
  const apiUrl = `/api/favicon?${params.toString()}`;
  const task = runWithConcurrency(async () => {
    try {
      const res = await fetch(apiUrl);
      if (!res.ok) {
        loadFaviconCache()[cacheKey] = { failAt: Date.now() };
        saveFaviconCache();
        return { ok: false };
      }
      const blob = await res.blob();
      if (!blob || blob.size < 16) {
        loadFaviconCache()[cacheKey] = { failAt: Date.now() };
        saveFaviconCache();
        return { ok: false };
      }

      let dataUrl = '';
      if (blob.size > FAVICON_COMPRESS_THRESHOLD && blob.type !== 'image/svg+xml') {
        dataUrl = await compressBlobToIconDataUrl(blob);
      }
      if (!dataUrl && blob.size <= FAVICON_MAX_RAW_BYTES) {
        dataUrl = await blobToDataUrl(blob);
      }

      if (dataUrl && dataUrl.startsWith('data:')) {
        loadFaviconCache()[cacheKey] = { dataUrl, ts: Date.now() };
        saveFaviconCache();
        return { ok: true, src: dataUrl };
      }

      // 极端情况无法转 DataURL 时也在内存缓存 apiUrl，避免切换页面重复请求
      loadFaviconCache()[cacheKey] = { dataUrl: apiUrl, ts: Date.now() };
      return { ok: true, src: apiUrl };
    } catch {
      return { ok: false };
    } finally {
      inFlightFavicons.delete(cacheKey);
    }
  });

  inFlightFavicons.set(cacheKey, task);
  return task;
}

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

const INLINE_IMG_SVGS = {
  '/openai.svg': (
    <svg fill="currentColor" fillRule="evenodd" viewBox="0 0 24 24">
      <path d="M9.205 8.658v-2.26c0-.19.072-.333.238-.428l4.543-2.616c.619-.357 1.356-.523 2.117-.523 2.854 0 4.662 2.212 4.662 4.566 0 .167 0 .357-.024.547l-4.71-2.759a.797.797 0 00-.856 0l-5.97 3.473zm10.609 8.8V12.06c0-.333-.143-.57-.429-.737l-5.97-3.473 1.95-1.118a.433.433 0 01.476 0l4.543 2.617c1.309.76 2.189 2.378 2.189 3.948 0 1.808-1.07 3.473-2.76 4.163zM7.802 12.703l-1.95-1.142c-.167-.095-.239-.238-.239-.428V5.899c0-2.545 1.95-4.472 4.591-4.472 1 0 1.927.333 2.712.928L8.23 5.067c-.285.166-.428.404-.428.737v6.898zM12 15.128l-2.795-1.57v-3.33L12 8.658l2.795 1.57v3.33L12 15.128zm1.796 7.23c-1 0-1.927-.332-2.712-.927l4.686-2.712c.285-.166.428-.404.428-.737v-6.898l1.974 1.142c.167.095.238.238.238.428v5.233c0 2.545-1.974 4.472-4.614 4.472zm-5.637-5.303l-4.544-2.617c-1.308-.761-2.188-2.378-2.188-3.948A4.482 4.482 0 014.21 6.327v5.423c0 .333.143.571.428.738l5.947 3.449-1.95 1.118a.432.432 0 01-.476 0zm-.262 3.9c-2.688 0-4.662-2.021-4.662-4.519 0-.19.024-.38.047-.57l4.686 2.71c.286.167.571.167.856 0l5.97-3.448v2.26c0 .19-.07.333-.237.428l-4.543 2.616c-.619.357-1.356.523-2.117.523zm5.899 2.83a5.947 5.947 0 005.827-4.756C22.287 18.339 24 15.84 24 13.296c0-1.665-.713-3.282-1.998-4.448.119-.5.19-.999.19-1.498 0-3.401-2.759-5.947-5.946-5.947-.642 0-1.26.095-1.88.31A5.962 5.962 0 0010.205 0a5.947 5.947 0 00-5.827 4.757C1.713 5.447 0 7.945 0 10.49c0 1.666.713 3.283 1.998 4.448-.119.5-.19 1-.19 1.499 0 3.401 2.759 5.946 5.946 5.946.642 0 1.26-.095 1.88-.309a5.96 5.96 0 004.162 1.713z" />
    </svg>
  ),
  '/claude-color.svg': (
    <svg viewBox="0 0 24 24">
      <path d="M4.709 15.955l4.72-2.647.08-.23-.08-.128H9.2l-.79-.048-2.698-.073-2.339-.097-2.266-.122-.571-.121L0 11.784l.055-.352.48-.321.686.06 1.52.103 2.278.158 1.652.097 2.449.255h.389l.055-.157-.134-.098-.103-.097-2.358-1.596-2.552-1.688-1.336-.972-.724-.491-.364-.462-.158-1.008.656-.722.881.06.225.061.893.686 1.908 1.476 2.491 1.833.365.304.145-.103.019-.073-.164-.274-1.355-2.446-1.446-2.49-.644-1.032-.17-.619a2.97 2.97 0 01-.104-.729L6.283.134 6.696 0l.996.134.42.364.62 1.414 1.002 2.229 1.555 3.03.456.898.243.832.091.255h.158V9.01l.128-1.706.237-2.095.23-2.695.08-.76.376-.91.747-.492.584.28.48.685-.067.444-.286 1.851-.559 2.903-.364 1.942h.212l.243-.242.985-1.306 1.652-2.064.73-.82.85-.904.547-.431h1.033l.76 1.129-.34 1.166-1.064 1.347-.881 1.142-1.264 1.7-.79 1.36.073.11.188-.02 2.856-.606 1.543-.28 1.841-.315.833.388.091.395-.328.807-1.969.486-2.309.462-3.439.813-.042.03.049.061 1.549.146.662.036h1.622l3.02.225.79.522.474.638-.079.485-1.215.62-1.64-.389-3.829-.91-1.312-.329h-.182v.11l1.093 1.068 2.006 1.81 2.509 2.33.127.578-.322.455-.34-.049-2.205-1.657-.851-.747-1.926-1.62h-.128v.17l.444.649 2.345 3.521.122 1.08-.17.353-.608.213-.668-.122-1.374-1.925-1.415-2.167-1.143-1.943-.14.08-.674 7.254-.316.37-.729.28-.607-.461-.322-.747.322-1.476.389-1.924.315-1.53.286-1.9.17-.632-.012-.042-.14.018-1.434 1.967-2.18 2.945-1.726 1.845-.414.164-.717-.37.067-.662.401-.589 2.388-3.036 1.44-1.882.93-1.086-.006-.158h-.055L4.132 18.56l-1.13.146-.487-.456.061-.746.231-.243 1.908-1.312-.006.006z" fill="#D97757" fillRule="nonzero" />
    </svg>
  ),
  '/deepseek-color.svg': (
    <svg viewBox="0 0 24 24">
      <path d="M23.748 4.482c-.254-.124-.364.113-.512.234-.051.039-.094.09-.137.136-.372.397-.806.657-1.373.626-.829-.046-1.537.214-2.163.848-.133-.782-.575-1.248-1.247-1.548-.352-.156-.708-.311-.955-.65-.172-.241-.219-.51-.305-.774-.055-.16-.11-.323-.293-.35-.2-.031-.278.136-.356.276-.313.572-.434 1.202-.422 1.84.027 1.436.633 2.58 1.838 3.393.137.093.172.187.129.323-.082.28-.18.552-.266.833-.055.179-.137.217-.329.14a5.526 5.526 0 01-1.736-1.18c-.857-.828-1.631-1.742-2.597-2.458a11.365 11.365 0 00-.689-.471c-.985-.957.13-1.743.388-1.836.27-.098.093-.432-.779-.428-.872.004-1.67.295-2.687.684a3.055 3.055 0 01-.465.137 9.597 9.597 0 00-2.883-.102c-1.885.21-3.39 1.102-4.497 2.623C.082 8.606-.231 10.684.152 12.85c.403 2.284 1.569 4.175 3.36 5.653 1.858 1.533 3.997 2.284 6.438 2.14 1.482-.085 3.133-.284 4.994-1.86.47.234.962.327 1.78.397.63.059 1.236-.03 1.705-.128.735-.156.684-.837.419-.961-2.155-1.004-1.682-.595-2.113-.926 1.096-1.296 2.746-2.642 3.392-7.003.05-.347.007-.565 0-.845-.004-.17.035-.237.23-.256a4.173 4.173 0 001.545-.475c1.396-.763 1.96-2.015 2.093-3.517.02-.23-.004-.467-.247-.588zM11.581 18c-2.089-1.642-3.102-2.183-3.52-2.16-.392.024-.321.471-.235.763.09.288.207.486.371.739.114.167.192.416-.113.603-.673.416-1.842-.14-1.897-.167-1.361-.802-2.5-1.86-3.301-3.307-.774-1.393-1.224-2.887-1.298-4.482-.02-.386.093-.522.477-.592a4.696 4.696 0 011.529-.039c2.132.312 3.946 1.265 5.468 2.774.868.86 1.525 1.887 2.202 2.891.72 1.066 1.494 2.082 2.48 2.914.348.292.625.514.891.677-.802.09-2.14.11-3.054-.614zm1-6.44a.306.306 0 01.415-.287.302.302 0 01.2.288.306.306 0 01-.31.307.303.303 0 01-.304-.308zm3.11 1.596c-.2.081-.399.151-.59.16a1.245 1.245 0 01-.798-.254c-.274-.23-.47-.358-.552-.758a1.73 1.73 0 01.016-.588c.07-.327-.008-.537-.239-.727-.187-.156-.426-.199-.688-.199a.559.559 0 01-.254-.078c-.11-.054-.2-.19-.114-.358.028-.054.16-.186.192-.21.356-.202.767-.136 1.146.016.352.144.618.408 1.001.782.391.451.462.576.685.914.176.265.336.537.445.848.067.195-.019.354-.25.452z" fill="#4D6BFE" />
    </svg>
  ),
  '/gemini-color.svg': (
    <svg viewBox="0 0 24 24">
      <path d="M20.616 10.835a14.147 14.147 0 01-4.45-3.001 14.111 14.111 0 01-3.678-6.452.503.503 0 00-.975 0 14.134 14.134 0 01-3.679 6.452 14.155 14.155 0 01-4.45 3.001c-.65.28-1.318.505-2.002.678a.502.502 0 000 .975c.684.172 1.35.397 2.002.677a14.147 14.147 0 014.45 3.001 14.112 14.112 0 013.679 6.453.502.502 0 00.975 0c.172-.685.397-1.351.677-2.003a14.145 14.145 0 013.001-4.45 14.113 14.113 0 016.453-3.678.503.503 0 000-.975 13.245 13.245 0 01-2.003-.678z" fill="#3186FF" />
      <path d="M20.616 10.835a14.147 14.147 0 01-4.45-3.001 14.111 14.111 0 01-3.678-6.452.503.503 0 00-.975 0 14.134 14.134 0 01-3.679 6.452 14.155 14.155 0 01-4.45 3.001c-.65.28-1.318.505-2.002.678a.502.502 0 000 .975c.684.172 1.35.397 2.002.677a14.147 14.147 0 014.45 3.001 14.112 14.112 0 013.679 6.453.502.502 0 00.975 0c.172-.685.397-1.351.677-2.003a14.145 14.145 0 013.001-4.45 14.113 14.113 0 016.453-3.678.503.503 0 000-.975 13.245 13.245 0 01-2.003-.678z" fill="url(#navgo-gemini-0)" />
      <path d="M20.616 10.835a14.147 14.147 0 01-4.45-3.001 14.111 14.111 0 01-3.678-6.452.503.503 0 00-.975 0 14.134 14.134 0 01-3.679 6.452 14.155 14.155 0 01-4.45 3.001c-.65.28-1.318.505-2.002.678a.502.502 0 000 .975c.684.172 1.35.397 2.002.677a14.147 14.147 0 014.45 3.001 14.112 14.112 0 013.679 6.453.502.502 0 00.975 0c.172-.685.397-1.351.677-2.003a14.145 14.145 0 013.001-4.45 14.113 14.113 0 016.453-3.678.503.503 0 000-.975 13.245 13.245 0 01-2.003-.678z" fill="url(#navgo-gemini-1)" />
      <path d="M20.616 10.835a14.147 14.147 0 01-4.45-3.001 14.111 14.111 0 01-3.678-6.452.503.503 0 00-.975 0 14.134 14.134 0 01-3.679 6.452 14.155 14.155 0 01-4.45 3.001c-.65.28-1.318.505-2.002.678a.502.502 0 000 .975c.684.172 1.35.397 2.002.677a14.147 14.147 0 014.45 3.001 14.112 14.112 0 013.679 6.453.502.502 0 00.975 0c.172-.685.397-1.351.677-2.003a14.145 14.145 0 013.001-4.45 14.113 14.113 0 016.453-3.678.503.503 0 000-.975 13.245 13.245 0 01-2.003-.678z" fill="url(#navgo-gemini-2)" />
      <defs>
        <linearGradient gradientUnits="userSpaceOnUse" id="navgo-gemini-0" x1="7" x2="11" y1="15.5" y2="12">
          <stop stopColor="#08B962" />
          <stop offset="1" stopColor="#08B962" stopOpacity="0" />
        </linearGradient>
        <linearGradient gradientUnits="userSpaceOnUse" id="navgo-gemini-1" x1="8" x2="11.5" y1="5.5" y2="11">
          <stop stopColor="#F94543" />
          <stop offset="1" stopColor="#F94543" stopOpacity="0" />
        </linearGradient>
        <linearGradient gradientUnits="userSpaceOnUse" id="navgo-gemini-2" x1="3.5" x2="17.5" y1="13.5" y2="12">
          <stop stopColor="#FABC12" />
          <stop offset=".46" stopColor="#FABC12" stopOpacity="0" />
        </linearGradient>
      </defs>
    </svg>
  ),
  '/google-color.svg': (
    <svg viewBox="0 0 24 24">
      <path d="M23 12.245c0-.905-.075-1.565-.236-2.25h-10.54v4.083h6.186c-.124 1.014-.797 2.542-2.294 3.569l-.021.136 3.332 2.53.23.022C21.779 18.417 23 15.593 23 12.245z" fill="#4285F4" />
      <path d="M12.225 23c3.03 0 5.574-.978 7.433-2.665l-3.542-2.688c-.948.648-2.22 1.1-3.891 1.1a6.745 6.745 0 01-6.386-4.572l-.132.011-3.465 2.628-.045.124C4.043 20.531 7.835 23 12.225 23z" fill="#34A853" />
      <path d="M5.84 14.175A6.65 6.65 0 015.463 12c0-.758.138-1.491.361-2.175l-.006-.147-3.508-2.67-.115.054A10.831 10.831 0 001 12c0 1.772.436 3.447 1.197 4.938l3.642-2.763z" fill="#FBBC05" />
      <path d="M12.225 5.253c2.108 0 3.529.892 4.34 1.638l3.167-3.031C17.787 2.088 15.255 1 12.225 1 7.834 1 4.043 3.469 2.197 7.062l3.63 2.763a6.77 6.77 0 016.398-4.572z" fill="#EB4335" />
    </svg>
  ),
};

export default function SiteIcon({ site, className = 'logo' }) {
  const icon = site?.icon;
  const domain =
    icon?.domain ||
    (() => {
      try {
        return site?.url ? new URL(site.url).hostname.toLowerCase() : '';
      } catch {
        return '';
      }
    })();

  const customUrlSrc =
    icon?.type === 'url' && icon?.src && !icon.src.includes('favicon.im') ? icon.src : '';
  const cacheKey = customUrlSrc ? `url:${customUrlSrc}` : domain;

  const shouldUseFavicon =
    Boolean(icon) &&
    icon.type !== 'img' &&
    !(icon.type === 'svg' && INLINE_SVGS[icon.key]) &&
    Boolean(cacheKey);

  const initialCacheEntry = shouldUseFavicon ? loadFaviconCache()[cacheKey] : null;
  const hasCachedDataUrl = Boolean(initialCacheEntry?.dataUrl);

  const [imgFailed, setImgFailed] = useState(
    () =>
      !hasCachedDataUrl &&
      Boolean(initialCacheEntry?.failAt) &&
      Date.now() - initialCacheEntry.failAt < FAVICON_FAIL_TTL
  );
  const [faviconSrc, setFaviconSrc] = useState(() =>
    hasCachedDataUrl ? initialCacheEntry.dataUrl : ''
  );

  useEffect(() => {
    if (!shouldUseFavicon || !cacheKey) return;
    const entry = loadFaviconCache()[cacheKey];
    const now = Date.now();
    if (entry?.dataUrl && now - (entry.ts || 0) < FAVICON_CACHE_TTL) {
      return;
    }
    if (!entry?.dataUrl && entry?.failAt && now - entry.failAt < FAVICON_FAIL_TTL) {
      return;
    }
    let cancelled = false;
    fetchAndCacheFavicon(cacheKey, domain, customUrlSrc).then((res) => {
      if (cancelled) return;
      if (res.ok && res.src) {
        setFaviconSrc(res.src);
        setImgFailed(false);
      } else if (!entry?.dataUrl) {
        setImgFailed(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [shouldUseFavicon, cacheKey, domain, customUrlSrc]);

  if (!icon) {
    return (
      <span className={`${className} fallback`} style={{ background: '#216ee6', color: '#fff' }}>
        {site?.name?.slice(0, 1)?.toUpperCase() || '?'}
      </span>
    );
  }

  if (icon.type === 'img') {
    const inlineSvg = INLINE_IMG_SVGS[icon.src];
    if (inlineSvg) {
      return (
        <span
          className={`${className} svg-icon`}
          style={{
            ...(icon.bg ? { background: icon.bg } : {}),
            ...(icon.invert ? { color: '#fff' } : {}),
          }}
        >
          {inlineSvg}
        </span>
      );
    }
    return (
      <span
        className={className}
        style={icon.bg ? { background: icon.bg } : undefined}
      >
        <img
          src={icon.src}
          alt={site.name}
          className={icon.invert ? 'invert' : undefined}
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

  if (!imgFailed && cacheKey && faviconSrc) {
    return (
      <span className={className}>
        <img
          src={faviconSrc}
          alt={site.name}
          decoding="sync"
          onError={() => setImgFailed(true)}
        />
      </span>
    );
  }

  if (!imgFailed && cacheKey && !faviconSrc) {
    return <span className={className} aria-hidden="true" />;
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
