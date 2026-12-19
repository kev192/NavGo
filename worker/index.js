import { CATEGORIES, DEFAULT_QUICK_IDS, SITES } from '../src/data/sites.js';
import { s3DeleteObject, s3GetObject, s3PutObject } from './s3.js';

const DEFAULT_CATEGORIES = CATEGORIES.filter((c) => c !== '全部').map((name, idx) => ({
  id: `cat-${idx + 1}`,
  name,
  order: idx,
  guestVisible: true,
}));

const DEFAULT_SITE_CONFIG = {
  siteName: 'NavGo',
  siteTitle: 'NavGo · 你的浏览器起始页',
};

// 本地未绑定 KV 时的内存回退存储
const memoryStore = {
  sites: null,
  categories: null,
  defaultQuickIds: null,
  siteConfig: null,
  recommendations: [],
  adminAuth: null,
  usersIndex: [],
  users: {},
  backupTasks: [],
  backupRecords: [],
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

async function readStore(env, key, fallback) {
  if (env.NAVI_KV) {
    const raw = await env.NAVI_KV.get(key);
    if (raw) {
      try {
        return JSON.parse(raw);
      } catch {
        return fallback;
      }
    }
    return fallback;
  }
  if (key.startsWith('userData:')) {
    return memoryStore.users[key] ?? fallback;
  }
  return memoryStore[key] ?? fallback;
}

async function writeStore(env, key, value) {
  if (env.NAVI_KV) {
    await env.NAVI_KV.put(key, JSON.stringify(value));
  } else if (key.startsWith('userData:')) {
    memoryStore.users[key] = value;
  } else {
    memoryStore[key] = value;
  }
}

async function deleteStore(env, key) {
  if (env.NAVI_KV) {
    await env.NAVI_KV.delete(key);
  } else if (key.startsWith('userData:')) {
    delete memoryStore.users[key];
  } else {
    delete memoryStore[key];
  }
}

async function upsertUserIndex(env, userObj) {
  if (!userObj?.id) return;
  const list = await readStore(env, 'usersIndex', []);
  const now = new Date().toISOString();
  const idx = list.findIndex((u) => u.id === userObj.id);
  const entry = {
    id: userObj.id,
    provider: userObj.provider || 'github',
    name: userObj.name || '用户',
    avatar: userObj.avatar || '',
    lastLoginAt: now,
    createdAt: idx >= 0 ? list[idx].createdAt || now : now,
  };
  if (idx >= 0) {
    list[idx] = entry;
  } else {
    list.unshift(entry);
  }
  await writeStore(env, 'usersIndex', list);
}

async function getAdminAuth(env) {
  const stored = await readStore(env, 'adminAuth', null);
  return {
    username: stored?.username || env.ADMIN_USERNAME || 'admin',
    password: stored?.password || env.ADMIN_PASSWORD || 'admin123',
  };
}

async function getCategories(env) {
  const stored = await readStore(env, 'categories', null);
  if (Array.isArray(stored) && stored.length > 0) {
    return [...stored].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  }
  return DEFAULT_CATEGORIES;
}

function orderSitesByCategory(siteList, catList) {
  const catNames = (catList || []).map((c) => c.name);
  const ordered = [];
  const used = new Set();
  for (const catName of catNames) {
    for (const s of siteList) {
      if (s.category === catName && !used.has(s.id)) {
        ordered.push(s);
        used.add(s.id);
      }
    }
  }
  for (const s of siteList) {
    if (!used.has(s.id)) ordered.push(s);
  }
  return ordered;
}

async function getSites(env) {
  const stored = await readStore(env, 'sites', null);
  if (Array.isArray(stored) && stored.length > 0) {
    return stored;
  }
  return SITES;
}

async function getDefaultQuickIds(env) {
  const stored = await readStore(env, 'defaultQuickIds', null);
  if (Array.isArray(stored)) {
    return stored;
  }
  return DEFAULT_QUICK_IDS;
}

async function getSiteConfig(env) {
  const stored = await readStore(env, 'siteConfig', null);
  return {
    siteName: stored?.siteName || DEFAULT_SITE_CONFIG.siteName,
    siteTitle: stored?.siteTitle || DEFAULT_SITE_CONFIG.siteTitle,
  };
}

async function verifyTurnstile(token, env, request) {
  if (!env.TURNSTILE_SITE_KEY || !env.TURNSTILE_SECRET_KEY) {
    return { ok: true };
  }
  if (!token) {
    return { ok: false, error: '请先完成人机验证' };
  }
  const form = new URLSearchParams();
  form.set('secret', env.TURNSTILE_SECRET_KEY);
  form.set('response', token);
  const ip = request.headers.get('CF-Connecting-IP');
  if (ip) form.set('remoteip', ip);

  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: form,
    });
    const data = await res.json();
    return data.success ? { ok: true } : { ok: false, error: '人机验证未通过，请重试' };
  } catch {
    return { ok: false, error: '人机验证服务暂不可用' };
  }
}

function timingSafeEqualStr(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function isValidHttpUrl(raw) {
  try {
    const u = new URL(String(raw || '').trim());
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

const ADMIN_TOKEN_TTL_SEC = 7 * 24 * 3600;
const USER_TOKEN_TTL_MS = 30 * 24 * 3600 * 1000;

async function hmacSign(payload, secret) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function signAdminToken(username, secret) {
  const payload = `${username}:${Math.floor(Date.now() / 1000)}`;
  const hex = await hmacSign(payload, secret);
  return `${payload}.${hex}`;
}

async function verifyAdminToken(token, username, secret) {
  if (!token || !token.includes('.')) return false;
  const idx = token.lastIndexOf('.');
  const payload = token.slice(0, idx);
  const hex = token.slice(idx + 1);
  if (!payload || !hex || !payload.startsWith(`${username}:`)) return false;
  const ts = Number(payload.slice(username.length + 1));
  const nowSec = Math.floor(Date.now() / 1000);
  if (!Number.isFinite(ts) || nowSec - ts > ADMIN_TOKEN_TTL_SEC || ts > nowSec + 60) {
    return false;
  }
  const expected = await hmacSign(payload, secret);
  return timingSafeEqualStr(hex, expected);
}

async function isAdminRequest(request, env) {
  const auth = request.headers.get('Authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token) return false;
  const admin = await getAdminAuth(env);
  return verifyAdminToken(token, admin.username, admin.password);
}

function toBase64Url(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  bytes.forEach((b) => {
    bin += String.fromCharCode(b);
  });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64) {
  const norm = b64.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(norm);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

async function signUserToken(userObj, env) {
  const secret = env.USER_JWT_SECRET || env.ADMIN_PASSWORD || 'navgo-user-secret';
  const payload = toBase64Url(JSON.stringify({ ...userObj, iat: Date.now() }));
  const hex = await hmacSign(payload, secret);
  return `${payload}.${hex}`;
}

async function verifyUserToken(request, env) {
  const auth = request.headers.get('Authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token || !token.includes('.')) return null;
  const [payload, hex] = token.split('.');
  if (!payload || !hex) return null;
  const secret = env.USER_JWT_SECRET || env.ADMIN_PASSWORD || 'navgo-user-secret';
  const expected = await hmacSign(payload, secret);
  if (!timingSafeEqualStr(hex, expected)) return null;
  try {
    const user = JSON.parse(fromBase64Url(payload));
    if (
      !user ||
      typeof user.iat !== 'number' ||
      Date.now() - user.iat > USER_TOKEN_TTL_MS
    ) {
      return null;
    }
    return user;
  } catch {
    return null;
  }
}

function getCookieValue(request, name) {
  const raw = request.headers.get('Cookie') || '';
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    if (k === name) return decodeURIComponent(part.slice(idx + 1).trim());
  }
  return '';
}

function oauthStateCookie(value, urlObj, maxAge = 600) {
  const secure = urlObj.protocol === 'https:' ? '; Secure' : '';
  return `navgo_oauth_state=${encodeURIComponent(
    value
  )}; Path=/api/auth/callback; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

function redirectWithCookies(location, cookies = []) {
  const headers = new Headers({ Location: location });
  for (const c of cookies) headers.append('Set-Cookie', c);
  return new Response(null, { status: 302, headers });
}

async function buildBackupSnapshot(env) {
  const [sites, categories, defaultQuickIds, siteConfig, recommendations, usersIndex] =
    await Promise.all([
      getSites(env),
      getCategories(env),
      getDefaultQuickIds(env),
      getSiteConfig(env),
      readStore(env, 'recommendations', []),
      readStore(env, 'usersIndex', []),
    ]);

  const usersData = {};
  for (const u of usersIndex) {
    const ud = await readStore(env, `userData:${u.id}`, null);
    if (ud) usersData[u.id] = ud;
  }

  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    sites,
    categories,
    defaultQuickIds,
    siteConfig,
    recommendations,
    usersIndex,
    usersData,
  };
}

async function runBackupTask(env, task) {
  const snapshot = await buildBackupSnapshot(env);
  const bodyText = JSON.stringify(snapshot, null, 2);
  const ts = new Date().toISOString().replace(/[:.]/g, '-');
  const rawPrefix = String(task.prefix || 'navgo-backups/').replace(/^\/+/, '');
  const prefix = rawPrefix && !rawPrefix.endsWith('/') ? `${rawPrefix}/` : rawPrefix;
  const objectKey = `${prefix}navgo-backup-${ts}.json`;

  const recordId = `rec-${Date.now()}`;
  let status = 'success';
  let error = '';

  try {
    await s3PutObject(task, objectKey, bodyText);
  } catch (err) {
    status = 'failed';
    error = err?.message || '上传失败';
  }

  const record = {
    id: recordId,
    taskId: task.id,
    taskName: task.name,
    objectKey,
    size: bodyText.length,
    status,
    error,
    createdAt: new Date().toISOString(),
    summary: {
      sites: snapshot.sites.length,
      categories: snapshot.categories.length,
      users: snapshot.usersIndex.length,
    },
  };

  const records = await readStore(env, 'backupRecords', []);
  let nextRecords = [record, ...records];

  // 按 retainCount 清理该任务超出保留数的旧成功记录
  const retain = Math.max(1, Number(task.retainCount) || 10);
  const taskSuccess = nextRecords.filter((r) => r.taskId === task.id && r.status === 'success');
  if (taskSuccess.length > retain) {
    const toRemove = taskSuccess.slice(retain);
    for (const oldRec of toRemove) {
      try {
        await s3DeleteObject(task, oldRec.objectKey);
      } catch {}
    }
    const removeIds = new Set(toRemove.map((r) => r.id));
    nextRecords = nextRecords.filter((r) => !removeIds.has(r.id));
  }

  await writeStore(env, 'backupRecords', nextRecords);

  const tasks = await readStore(env, 'backupTasks', []);
  await writeStore(
    env,
    'backupTasks',
    tasks.map((t) =>
      t.id === task.id
        ? { ...t, lastRunAt: record.createdAt, lastStatus: status }
        : t
    )
  );

  return record;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export default {
  async scheduled(event, env, ctx) {
    const tasks = await readStore(env, 'backupTasks', []);
    const now = Date.now();
    const intervalMap = {
      every12h: 12 * 3600 * 1000,
      daily: 24 * 3600 * 1000,
      weekly: 7 * 24 * 3600 * 1000,
    };
    const dueTasks = tasks.filter((task) => {
      if (!task.enabled || !intervalMap[task.schedule]) return false;
      const last = task.lastRunAt ? new Date(task.lastRunAt).getTime() : 0;
      return now - last >= intervalMap[task.schedule] - 5 * 60 * 1000;
    });
    if (dueTasks.length > 0) {
      ctx.waitUntil(
        (async () => {
          for (const task of dueTasks) {
            await runBackupTask(env, task);
          }
        })()
      );
    }
  },

  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const { pathname } = url;

    if (!pathname.startsWith('/api/')) {
      const assetRes = await env.ASSETS.fetch(request);
      const ct = assetRes.headers.get('content-type') || '';
      if (ct.includes('text/html')) {
        const [siteConfig, allSites, allCategories, defaultQuickIds] = await Promise.all([
          getSiteConfig(env),
          getSites(env),
          getCategories(env),
          getDefaultQuickIds(env),
        ]);
        const bootstrap = {
          siteConfig,
          sites: allSites,
          categories: allCategories,
          defaultQuickIds,
          turnstileSiteKey: env.TURNSTILE_SITE_KEY || '',
        };
        let html = await assetRes.text();
        html = html.replace(
          /<title>[\s\S]*?<\/title>/i,
          `<title>${escapeHtml(siteConfig.siteTitle)}</title>`
        );
        const injectScript = `<script>window.__NAVI_SITE_CONFIG__=${JSON.stringify(siteConfig).replace(/</g, '\\u003c')};window.__NAVI_BOOTSTRAP__=${JSON.stringify(bootstrap).replace(/</g, '\\u003c')};</script>`;
        html = html.replace('</head>', `  ${injectScript}\n  </head>`);
        const headers = new Headers(assetRes.headers);
        headers.set('Cache-Control', 'no-store');
        return new Response(html, { status: assetRes.status, headers });
      }
      return assetRes;
    }

    const method = request.method.toUpperCase();

    // 健康检查
    if (pathname === '/api/health' && method === 'GET') {
      return json({
        ok: true,
        runtime: 'cloudflare-workers',
        kvBound: Boolean(env.NAVI_KV),
      });
    }

    // 公开：同域图标代理（解决中国大陆无代理环境下 Google Favicon 无法访问的问题）
    if (pathname === '/api/favicon' && method === 'GET') {
      const domain = String(url.searchParams.get('domain') || '')
        .trim()
        .toLowerCase();
      const rawSrc = String(url.searchParams.get('src') || '').trim();
      const validDomain =
        Boolean(domain) &&
        domain.length <= 253 &&
        !domain.includes('..') &&
        /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(domain);

      let validSrc = '';
      if (rawSrc && isValidHttpUrl(rawSrc)) {
        try {
          const srcHost = new URL(rawSrc).hostname.toLowerCase();
          if (
            srcHost &&
            !srcHost.includes('..') &&
            /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(srcHost) &&
            !/^\d+\.\d+\.\d+\.\d+$/.test(srcHost) &&
            srcHost !== 'favicon.im'
          ) {
            validSrc = rawSrc;
          }
        } catch {}
      }

      if (!validDomain && !validSrc) {
        return new Response(null, { status: 400 });
      }

      const cache = caches.default;
      const cacheKey = new Request(url.toString(), { method: 'GET' });
      const cached = await cache.match(cacheKey);
      if (cached) return cached;

      const candidates = [];
      if (validSrc) candidates.push(validSrc);
      if (validDomain) {
        candidates.push(
          `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`,
          `https://icons.duckduckgo.com/ip3/${encodeURIComponent(domain)}.ico`,
          `https://${domain}/favicon.ico`
        );
      }

      for (const target of candidates) {
        try {
          const upstream = await fetch(target, {
            headers: { 'User-Agent': 'NavGo-Favicon-Proxy/1.0' },
            cf: { cacheTtl: 604800, cacheEverything: true },
          });
          if (!upstream.ok) continue;
          const ct = (upstream.headers.get('content-type') || '').toLowerCase();
          if (!ct.includes('image') && !ct.includes('icon')) continue;
          const buf = await upstream.arrayBuffer();
          if (!buf || buf.byteLength < 16) continue;

          const resp = new Response(buf, {
            status: 200,
            headers: {
              'Content-Type': ct,
              'Cache-Control': 'public, max-age=604800, s-maxage=604800',
              'X-Favicon-Source': new URL(target).hostname,
            },
          });
          if (ctx?.waitUntil) {
            ctx.waitUntil(cache.put(cacheKey, resp.clone()));
          }
          return resp;
        } catch {
          // 尝试下一个图标源
        }
      }
      return new Response(null, {
        status: 404,
        headers: { 'Cache-Control': 'public, max-age=3600' },
      });
    }

    // 公开：必应每日壁纸代理（缓存 6 小时，避免前端跨域与直接暴露外链）
    if (pathname === '/api/wallpaper/bing' && method === 'GET') {
      const cache = caches.default;
      const cacheKey = new Request(url.toString(), { method: 'GET' });
      const cached = await cache.match(cacheKey);
      if (cached) return cached;

      try {
        const apiRes = await fetch(
          'https://cn.bing.com/HPImageArchive.aspx?format=js&idx=0&n=1&mkt=zh-CN',
          {
            headers: { 'User-Agent': 'NavGo-Wallpaper-Proxy/1.0' },
            cf: { cacheTtl: 21600, cacheEverything: true },
          }
        );
        if (!apiRes.ok) {
          return new Response(null, { status: 502 });
        }
        const data = await apiRes.json();
        const imgPath = data?.images?.[0]?.url;
        if (!imgPath) {
          return new Response(null, { status: 404 });
        }
        const imgUrl = imgPath.startsWith('http') ? imgPath : `https://cn.bing.com${imgPath}`;
        const imgRes = await fetch(imgUrl, {
          headers: { 'User-Agent': 'NavGo-Wallpaper-Proxy/1.0' },
          cf: { cacheTtl: 21600, cacheEverything: true },
        });
        if (!imgRes.ok) {
          return new Response(null, { status: 502 });
        }
        const ct = imgRes.headers.get('content-type') || 'image/jpeg';
        const buf = await imgRes.arrayBuffer();
        const resp = new Response(buf, {
          status: 200,
          headers: {
            'Content-Type': ct,
            'Cache-Control': 'public, max-age=21600, s-maxage=21600',
          },
        });
        if (ctx?.waitUntil) {
          ctx.waitUntil(cache.put(cacheKey, resp.clone()));
        }
        return resp;
      } catch {
        return new Response(null, { status: 502 });
      }
    }

    // 公开：获取分类、站点列表、默认快速访问与站点基础配置
    if (pathname === '/api/sites' && method === 'GET') {
      const [allSites, allCategories, defaultQuickIds, siteConfig] = await Promise.all([
        getSites(env),
        getCategories(env),
        getDefaultQuickIds(env),
        getSiteConfig(env),
      ]);

      return json({
        categories: allCategories,
        sites: allSites,
        defaultQuickIds,
        siteConfig,
        turnstileSiteKey: env.TURNSTILE_SITE_KEY || '',
      });
    }

    // ========== 普通用户登录与云端同步 ==========
    if (pathname === '/api/auth/providers' && method === 'GET') {
      return json({
        github: Boolean(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET),
        google: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
      });
    }

    if (pathname === '/api/auth/github' && method === 'GET') {
      if (!env.GITHUB_CLIENT_ID) {
        return json({ error: '未配置 GITHUB_CLIENT_ID' }, 400);
      }
      const state = crypto.randomUUID();
      const redirectUri = `${url.origin}/api/auth/callback/github`;
      const ghUrl = `https://github.com/login/oauth/authorize?client_id=${encodeURIComponent(
        env.GITHUB_CLIENT_ID
      )}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=read:user&state=${encodeURIComponent(
        state
      )}&prompt=select_account`;
      return redirectWithCookies(ghUrl, [oauthStateCookie(state, url)]);
    }

    if (pathname === '/api/auth/callback/github' && method === 'GET') {
      const code = url.searchParams.get('code');
      const state = url.searchParams.get('state');
      const expectedState = getCookieValue(request, 'navgo_oauth_state');
      const clearCookie = oauthStateCookie('', url, 0);
      if (!state || !expectedState || state !== expectedState) {
        return redirectWithCookies(`${url.origin}/#auth_error=github_state`, [clearCookie]);
      }
      if (!code || !env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) {
        return redirectWithCookies(`${url.origin}/#auth_error=github_failed`, [clearCookie]);
      }
      const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          client_id: env.GITHUB_CLIENT_ID,
          client_secret: env.GITHUB_CLIENT_SECRET,
          code,
        }),
      });
      const tokenData = await tokenRes.json();
      if (!tokenData.access_token) {
        return redirectWithCookies(`${url.origin}/#auth_error=github_token`, [clearCookie]);
      }
      const userRes = await fetch('https://api.github.com/user', {
        headers: {
          Authorization: `Bearer ${tokenData.access_token}`,
          'User-Agent': 'NavGo-Worker',
        },
      });
      const ghUser = await userRes.json();
      const userObj = {
        id: `github:${ghUser.id}`,
        provider: 'github',
        name: ghUser.name || ghUser.login || 'GitHub 用户',
        avatar: ghUser.avatar_url || '',
      };
      await upsertUserIndex(env, userObj);
      const jwt = await signUserToken(userObj, env);
      return redirectWithCookies(`${url.origin}/#auth_token=${encodeURIComponent(jwt)}`, [
        clearCookie,
      ]);
    }

    if (pathname === '/api/auth/google' && method === 'GET') {
      if (!env.GOOGLE_CLIENT_ID) {
        return json({ error: '未配置 GOOGLE_CLIENT_ID' }, 400);
      }
      const state = crypto.randomUUID();
      const redirectUri = `${url.origin}/api/auth/callback/google`;
      const gUrl = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${encodeURIComponent(
        env.GOOGLE_CLIENT_ID
      )}&redirect_uri=${encodeURIComponent(
        redirectUri
      )}&response_type=code&scope=${encodeURIComponent('openid profile email')}&state=${encodeURIComponent(
        state
      )}&prompt=select_account`;
      return redirectWithCookies(gUrl, [oauthStateCookie(state, url)]);
    }

    if (pathname === '/api/auth/callback/google' && method === 'GET') {
      const code = url.searchParams.get('code');
      const state = url.searchParams.get('state');
      const expectedState = getCookieValue(request, 'navgo_oauth_state');
      const clearCookie = oauthStateCookie('', url, 0);
      if (!state || !expectedState || state !== expectedState) {
        return redirectWithCookies(`${url.origin}/#auth_error=google_state`, [clearCookie]);
      }
      if (!code || !env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
        return redirectWithCookies(`${url.origin}/#auth_error=google_failed`, [clearCookie]);
      }
      const redirectUri = `${url.origin}/api/auth/callback/google`;
      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: env.GOOGLE_CLIENT_ID,
          client_secret: env.GOOGLE_CLIENT_SECRET,
          redirect_uri: redirectUri,
          grant_type: 'authorization_code',
        }),
      });
      const tokenData = await tokenRes.json();
      if (!tokenData.access_token) {
        return redirectWithCookies(`${url.origin}/#auth_error=google_token`, [clearCookie]);
      }
      const userRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      });
      const gUser = await userRes.json();
      const userObj = {
        id: `google:${gUser.id}`,
        provider: 'google',
        name: gUser.name || gUser.email || 'Google 用户',
        avatar: gUser.picture || '',
      };
      await upsertUserIndex(env, userObj);
      const jwt = await signUserToken(userObj, env);
      return redirectWithCookies(`${url.origin}/#auth_token=${encodeURIComponent(jwt)}`, [
        clearCookie,
      ]);
    }

    // 演示登录（未配置 OAuth 时兜底）
    if (pathname === '/api/auth/demo' && method === 'POST') {
      const body = await request.json().catch(() => null);
      const provider = body?.provider === 'google' ? 'google' : 'github';
      const userObj = {
        id: `${provider}:demo-user`,
        provider,
        name: provider === 'google' ? 'Google 用户' : 'GitHub 用户',
        avatar: '',
      };
      await upsertUserIndex(env, userObj);
      const token = await signUserToken(userObj, env);
      return json({ ok: true, token, user: userObj });
    }

    // 获取当前用户云端收藏与自定义分类
    if (pathname === '/api/user/data' && method === 'GET') {
      const user = await verifyUserToken(request, env);
      if (!user) return json({ error: '未登录' }, 401);
      await upsertUserIndex(env, user);
      const data = await readStore(env, `userData:${user.id}`, null);
      return json({ ok: true, user, data });
    }

    // 保存当前用户云端收藏、快速访问与自定义分类
    if (pathname === '/api/user/data' && method === 'PUT') {
      const user = await verifyUserToken(request, env);
      if (!user) return json({ error: '未登录' }, 401);
      await upsertUserIndex(env, user);
      const body = await request.json().catch(() => null);
      const payload = {
        quickIds: Array.isArray(body?.quickIds) ? body.quickIds : [],
        favorites: Array.isArray(body?.favorites) ? body.favorites : [],
        customSites: Array.isArray(body?.customSites) ? body.customSites : [],
        customCategories: Array.isArray(body?.customCategories) ? body.customCategories : [],
        updatedAt: new Date().toISOString(),
      };
      await writeStore(env, `userData:${user.id}`, payload);
      return json({ ok: true, data: payload });
    }

    // ========== 公开投稿 ==========
    if (pathname === '/api/recommend' && method === 'POST') {
      const body = await request.json().catch(() => null);
      const ts = await verifyTurnstile(body?.turnstileToken, env, request);
      if (!ts.ok) {
        return json({ error: ts.error }, 403);
      }
      if (!body?.name || !body?.url) {
        return json({ error: '请填写网站名称和地址' }, 400);
      }
      if (!isValidHttpUrl(body.url)) {
        return json({ error: '请输入有效的 http/https 网址' }, 400);
      }
      const list = await readStore(env, 'recommendations', []);
      const item = {
        id: `rec-${Date.now()}`,
        name: String(body.name).trim(),
        url: String(body.url).trim(),
        category: String(body.category || '工具').trim(),
        reason: String(body.reason || '').trim(),
        status: 'pending',
        createdAt: new Date().toISOString(),
      };
      await writeStore(env, 'recommendations', [item, ...list]);
      return json({ ok: true, item }, 201);
    }

    // ========== 管理员后台 ==========
    if (pathname === '/api/admin/login' && method === 'POST') {
      const body = await request.json().catch(() => null);
      const ts = await verifyTurnstile(body?.turnstileToken, env, request);
      if (!ts.ok) {
        return json({ error: ts.error }, 403);
      }
      const admin = await getAdminAuth(env);
      const inputUser = body?.username ? String(body.username).trim() : admin.username;
      if (inputUser !== admin.username || !body?.password || body.password !== admin.password) {
        return json({ error: '管理员账号或密码错误' }, 401);
      }
      const token = await signAdminToken(admin.username, admin.password);
      return json({ ok: true, token, username: admin.username });
    }

    if (pathname.startsWith('/api/admin/')) {
      const ok = await isAdminRequest(request, env);
      if (!ok) {
        return json({ error: '未授权或登录已过期' }, 401);
      }

      if (pathname === '/api/admin/sync-defaults' && method === 'POST') {
        await Promise.all([
          writeStore(env, 'categories', DEFAULT_CATEGORIES),
          writeStore(env, 'sites', SITES),
        ]);
        return json({
          ok: true,
          categoriesCount: DEFAULT_CATEGORIES.length,
          sitesCount: SITES.length,
        });
      }

      if (pathname === '/api/admin/overview' && method === 'GET') {
        const [sites, categories, defaultQuickIds, siteConfig, recommendations, usersIndex, admin] =
          await Promise.all([
            getSites(env),
            getCategories(env),
            getDefaultQuickIds(env),
            getSiteConfig(env),
            readStore(env, 'recommendations', []),
            readStore(env, 'usersIndex', []),
            getAdminAuth(env),
          ]);

        const users = await Promise.all(
          usersIndex.map(async (u) => {
            const uData = await readStore(env, `userData:${u.id}`, null);
            return {
              ...u,
              favoritesCount: Array.isArray(uData?.favorites) ? uData.favorites.length : 0,
              customSitesCount: Array.isArray(uData?.customSites) ? uData.customSites.length : 0,
              customCategoriesCount: Array.isArray(uData?.customCategories)
                ? uData.customCategories.length
                : 0,
              updatedAt: uData?.updatedAt || u.lastLoginAt,
            };
          })
        );

        return json({
          sites,
          categories,
          defaultQuickIds,
          siteConfig,
          recommendations,
          users,
          adminUsername: admin.username,
          kvBound: Boolean(env.NAVI_KV),
        });
      }

      // 后台：更新站点名称与浏览器标题配置
      if (pathname === '/api/admin/site-config' && method === 'PUT') {
        const body = await request.json().catch(() => null);
        const siteName = String(body?.siteName || '').trim() || DEFAULT_SITE_CONFIG.siteName;
        const siteTitle = String(body?.siteTitle || '').trim() || DEFAULT_SITE_CONFIG.siteTitle;
        const nextConfig = { siteName, siteTitle };
        await writeStore(env, 'siteConfig', nextConfig);
        return json({ ok: true, siteConfig: nextConfig });
      }

      // 后台：更新默认快速访问站点列表
      if (pathname === '/api/admin/default-quick' && method === 'PUT') {
        const body = await request.json().catch(() => null);
        const ids = Array.isArray(body?.quickIds) ? body.quickIds.map(String) : [];
        await writeStore(env, 'defaultQuickIds', ids);
        return json({ ok: true, defaultQuickIds: ids });
      }

      // 用户管理：查看指定用户明细
      const userMatch = pathname.match(/^\/api\/admin\/users\/([^/]+)$/);
      if (userMatch) {
        const userId = decodeURIComponent(userMatch[1]);
        const usersIndex = await readStore(env, 'usersIndex', []);
        const userInfo = usersIndex.find((u) => u.id === userId);
        if (!userInfo) return json({ error: '用户不存在' }, 404);

        if (method === 'GET') {
          const [uData, presetSites] = await Promise.all([
            readStore(env, `userData:${userId}`, null),
            getSites(env),
          ]);
          const customSites = Array.isArray(uData?.customSites) ? uData.customSites : [];
          const customCategories = Array.isArray(uData?.customCategories)
            ? uData.customCategories
            : [];
          const favoriteIds = Array.isArray(uData?.favorites) ? uData.favorites : [];
          const sitePool = [...presetSites, ...customSites];
          const favoriteSites = favoriteIds
            .map((id) => sitePool.find((s) => s.id === id))
            .filter(Boolean);

          return json({
            user: userInfo,
            customCategories,
            customSites,
            favoriteSites,
            updatedAt: uData?.updatedAt || userInfo.lastLoginAt,
          });
        }

        if (method === 'DELETE') {
          await Promise.all([
            deleteStore(env, `userData:${userId}`),
            writeStore(
              env,
              'usersIndex',
              usersIndex.filter((u) => u.id !== userId)
            ),
          ]);
          return json({ ok: true });
        }
      }

      if (pathname === '/api/admin/account' && method === 'POST') {
        const body = await request.json().catch(() => null);
        const admin = await getAdminAuth(env);
        if (!body?.currentPassword || body.currentPassword !== admin.password) {
          return json({ error: '原密码不正确' }, 400);
        }
        const nextUser = String(body.newUsername || admin.username).trim();
        const nextPass = String(body.newPassword || '').trim() || admin.password;
        if (!nextUser) {
          return json({ error: '管理员账号不能为空' }, 400);
        }
        if (nextPass.length < 4) {
          return json({ error: '新密码长度至少 4 位' }, 400);
        }
        await writeStore(env, 'adminAuth', { username: nextUser, password: nextPass });
        const token = await signAdminToken(nextUser, nextPass);
        return json({ ok: true, token, username: nextUser });
      }

      if (pathname === '/api/admin/categories/reorder' && method === 'POST') {
        const body = await request.json().catch(() => null);
        const orderedIds = Array.isArray(body?.orderedIds) ? body.orderedIds : [];
        const categories = await getCategories(env);
        const map = new Map(categories.map((c) => [c.id, c]));
        const reordered = [];
        orderedIds.forEach((id, idx) => {
          const item = map.get(id);
          if (item) {
            reordered.push({ ...item, order: idx });
            map.delete(id);
          }
        });
        for (const rest of map.values()) {
          reordered.push({ ...rest, order: reordered.length });
        }
        await writeStore(env, 'categories', reordered);
        const currentSites = await getSites(env);
        const nextSites = orderSitesByCategory(currentSites, reordered);
        await writeStore(env, 'sites', nextSites);
        return json({ ok: true, categories: reordered, sites: nextSites });
      }

      if (pathname === '/api/admin/categories' && method === 'POST') {
        const body = await request.json().catch(() => null);
        const name = String(body?.name || '').trim();
        if (!name || name === '全部') {
          return json({ error: '分类名称无效' }, 400);
        }
        const categories = await getCategories(env);
        if (categories.some((c) => c.name === name)) {
          return json({ error: '分类名称已存在' }, 400);
        }
        const newCat = {
          id: `cat-${Date.now()}`,
          name,
          order: categories.length,
          guestVisible: body?.guestVisible !== false,
        };
        const next = [...categories, newCat];
        await writeStore(env, 'categories', next);
        return json({ ok: true, category: newCat }, 201);
      }

      const catMatch = pathname.match(/^\/api\/admin\/categories\/([^/]+)$/);
      if (catMatch) {
        const catId = decodeURIComponent(catMatch[1]);
        const categories = await getCategories(env);
        const target = categories.find((c) => c.id === catId);
        if (!target) return json({ error: '分类不存在' }, 404);

        if (method === 'PUT') {
          const body = await request.json().catch(() => null);
          const nextName = body?.name !== undefined ? String(body.name).trim() : target.name;
          if (!nextName || nextName === '全部') {
            return json({ error: '分类名称无效' }, 400);
          }
          if (categories.some((c) => c.id !== catId && c.name === nextName)) {
            return json({ error: '分类名称已存在' }, 400);
          }
          const next = categories.map((c) =>
            c.id === catId
              ? {
                  ...c,
                  name: nextName,
                  guestVisible:
                    body?.guestVisible !== undefined ? Boolean(body.guestVisible) : c.guestVisible,
                }
              : c
          );
          await writeStore(env, 'categories', next);
          if (nextName !== target.name) {
            const sites = await getSites(env);
            await writeStore(
              env,
              'sites',
              sites.map((s) => (s.category === target.name ? { ...s, category: nextName } : s))
            );
          }
          return json({ ok: true });
        }

        if (method === 'DELETE') {
          const next = categories
            .filter((c) => c.id !== catId)
            .map((c, idx) => ({ ...c, order: idx }));
          await writeStore(env, 'categories', next);
          const fallbackCat = next[0]?.name || '工具';
          const sites = await getSites(env);
          if (sites.some((s) => s.category === target.name)) {
            await writeStore(
              env,
              'sites',
              sites.map((s) => (s.category === target.name ? { ...s, category: fallbackCat } : s))
            );
          }
          return json({ ok: true });
        }
      }

      if (pathname === '/api/admin/sites/reorder' && method === 'POST') {
        const body = await request.json().catch(() => null);
        const orderedIds = Array.isArray(body?.orderedIds) ? body.orderedIds : [];
        const sites = await getSites(env);
        const map = new Map(sites.map((s) => [s.id, s]));
        const reordered = [];
        orderedIds.forEach((id) => {
          const item = map.get(id);
          if (item) {
            reordered.push(item);
            map.delete(id);
          }
        });
        for (const rest of map.values()) {
          reordered.push(rest);
        }
        const categories = await getCategories(env);
        const normalized = orderSitesByCategory(reordered, categories);
        await writeStore(env, 'sites', normalized);
        return json({ ok: true, sites: normalized });
      }

      if (pathname === '/api/admin/sites' && method === 'POST') {
        const body = await request.json().catch(() => null);
        if (!body?.name || !body?.url) {
          return json({ error: '名称和网址不能为空' }, 400);
        }
        const sites = await getSites(env);
        const newSite = {
          id: `site-${Date.now()}`,
          name: String(body.name).trim(),
          desc: String(body.desc || '').trim() || '精选网站',
          url: String(body.url).trim(),
          category: String(body.category || '工具'),
          tags: Array.isArray(body.tags)
            ? body.tags
            : String(body.tags || '')
                .split(/[,，\s]+/)
                .map((t) => t.trim())
                .filter(Boolean),
          icon: { type: 'favicon' },
        };
        const categories = await getCategories(env);
        const next = orderSitesByCategory([newSite, ...sites], categories);
        await writeStore(env, 'sites', next);
        return json({ ok: true, site: newSite }, 201);
      }

      const siteMatch = pathname.match(/^\/api\/admin\/sites\/([^/]+)$/);
      if (siteMatch) {
        const targetId = decodeURIComponent(siteMatch[1]);
        const sites = await getSites(env);

        if (method === 'PUT') {
          const body = await request.json().catch(() => null);
          const next = sites.map((s) =>
            s.id === targetId
              ? {
                  ...s,
                  name: body?.name?.trim() || s.name,
                  desc: body?.desc?.trim() ?? s.desc,
                  url: body?.url?.trim() || s.url,
                  category: body?.category || s.category,
                  tags: Array.isArray(body?.tags)
                    ? body.tags
                    : typeof body?.tags === 'string'
                    ? body.tags
                        .split(/[,，\s]+/)
                        .map((t) => t.trim())
                        .filter(Boolean)
                    : s.tags,
                }
              : s
          );
          const categories = await getCategories(env);
          const orderedNext = orderSitesByCategory(next, categories);
          await writeStore(env, 'sites', orderedNext);
          return json({ ok: true });
        }

        if (method === 'DELETE') {
          const next = sites.filter((s) => s.id !== targetId);
          await writeStore(env, 'sites', next);
          const quickIds = await getDefaultQuickIds(env);
          if (quickIds.includes(targetId)) {
            await writeStore(
              env,
              'defaultQuickIds',
              quickIds.filter((id) => id !== targetId)
            );
          }
          return json({ ok: true });
        }
      }

      const approveMatch = pathname.match(/^\/api\/admin\/recommendations\/([^/]+)\/approve$/);
      if (approveMatch && method === 'POST') {
        const recId = decodeURIComponent(approveMatch[1]);
        const recs = await readStore(env, 'recommendations', []);
        const target = recs.find((r) => r.id === recId);
        if (!target) return json({ error: '记录不存在' }, 404);

        const sites = await getSites(env);
        const newSite = {
          id: `site-${Date.now()}`,
          name: target.name,
          desc: target.reason || '用户推荐收录',
          url: target.url,
          category: target.category || '工具',
          tags: [],
          icon: { type: 'favicon' },
        };
        await writeStore(env, 'sites', [newSite, ...sites]);
        await writeStore(
          env,
          'recommendations',
          recs.map((r) => (r.id === recId ? { ...r, status: 'approved' } : r))
        );
        return json({ ok: true, site: newSite });
      }

      const recMatch = pathname.match(/^\/api\/admin\/recommendations\/([^/]+)$/);
      if (recMatch && method === 'DELETE') {
        const recId = decodeURIComponent(recMatch[1]);
        const recs = await readStore(env, 'recommendations', []);
        await writeStore(
          env,
          'recommendations',
          recs.filter((r) => r.id !== recId)
        );
        return json({ ok: true });
      }

      // ========== 云端备份任务与记录 ==========
      if (pathname === '/api/admin/backup/tasks' && method === 'GET') {
        const tasks = await readStore(env, 'backupTasks', []);
        const safeTasks = tasks.map((t) => ({
          ...t,
          secretAccessKey: t.secretAccessKey ? '******' : '',
        }));
        return json({ tasks: safeTasks });
      }

      if (pathname === '/api/admin/backup/tasks' && method === 'POST') {
        const body = await request.json().catch(() => null);
        if (!body?.name || !body?.endpoint || !body?.bucket || !body?.accessKeyId || !body?.secretAccessKey) {
          return json({ error: '请填写完整的存储与密钥信息' }, 400);
        }
        const tasks = await readStore(env, 'backupTasks', []);
        const newTask = {
          id: `bkt-${Date.now()}`,
          name: String(body.name).trim(),
          provider: String(body.provider || 'r2'),
          endpoint: String(body.endpoint).trim(),
          region: String(body.region || 'auto').trim() || 'auto',
          bucket: String(body.bucket).trim(),
          accessKeyId: String(body.accessKeyId).trim(),
          secretAccessKey: String(body.secretAccessKey).trim(),
          prefix: String(body.prefix || 'navgo-backups/').trim(),
          schedule: String(body.schedule || 'daily'),
          enabled: Boolean(body.enabled),
          retainCount: Math.max(1, Number(body.retainCount) || 10),
          lastRunAt: null,
          lastStatus: null,
          createdAt: new Date().toISOString(),
        };
        await writeStore(env, 'backupTasks', [newTask, ...tasks]);
        return json({ ok: true, task: { ...newTask, secretAccessKey: '******' } }, 201);
      }

      const bktRunMatch = pathname.match(/^\/api\/admin\/backup\/tasks\/([^/]+)\/run$/);
      if (bktRunMatch && method === 'POST') {
        const taskId = decodeURIComponent(bktRunMatch[1]);
        const tasks = await readStore(env, 'backupTasks', []);
        const task = tasks.find((t) => t.id === taskId);
        if (!task) return json({ error: '备份任务不存在' }, 404);
        const record = await runBackupTask(env, task);
        if (record.status === 'failed') {
          return json({ error: record.error || '备份失败', record }, 500);
        }
        return json({ ok: true, record });
      }

      const bktMatch = pathname.match(/^\/api\/admin\/backup\/tasks\/([^/]+)$/);
      if (bktMatch) {
        const taskId = decodeURIComponent(bktMatch[1]);
        const tasks = await readStore(env, 'backupTasks', []);
        const existing = tasks.find((t) => t.id === taskId);
        if (!existing) return json({ error: '备份任务不存在' }, 404);

        if (method === 'PUT') {
          const body = await request.json().catch(() => null);
          const updated = {
            ...existing,
            name: body?.name?.trim() || existing.name,
            provider: body?.provider || existing.provider,
            endpoint: body?.endpoint?.trim() || existing.endpoint,
            region: body?.region?.trim() || existing.region,
            bucket: body?.bucket?.trim() || existing.bucket,
            accessKeyId: body?.accessKeyId?.trim() || existing.accessKeyId,
            secretAccessKey:
              body?.secretAccessKey && body.secretAccessKey !== '******'
                ? body.secretAccessKey.trim()
                : existing.secretAccessKey,
            prefix: body?.prefix !== undefined ? String(body.prefix).trim() : existing.prefix,
            schedule: body?.schedule || existing.schedule,
            enabled: body?.enabled !== undefined ? Boolean(body.enabled) : existing.enabled,
            retainCount:
              body?.retainCount !== undefined
                ? Math.max(1, Number(body.retainCount) || 10)
                : existing.retainCount,
          };
          await writeStore(
            env,
            'backupTasks',
            tasks.map((t) => (t.id === taskId ? updated : t))
          );
          return json({ ok: true });
        }

        if (method === 'DELETE') {
          await writeStore(
            env,
            'backupTasks',
            tasks.filter((t) => t.id !== taskId)
          );
          return json({ ok: true });
        }
      }

      if (pathname === '/api/admin/backup/records' && method === 'GET') {
        const taskId = url.searchParams.get('taskId');
        const records = await readStore(env, 'backupRecords', []);
        return json({
          records: taskId ? records.filter((r) => r.taskId === taskId) : records,
        });
      }

      const recRestoreMatch = pathname.match(/^\/api\/admin\/backup\/records\/([^/]+)\/restore$/);
      if (recRestoreMatch && method === 'POST') {
        const recId = decodeURIComponent(recRestoreMatch[1]);
        const [records, tasks] = await Promise.all([
          readStore(env, 'backupRecords', []),
          readStore(env, 'backupTasks', []),
        ]);
        const rec = records.find((r) => r.id === recId);
        if (!rec) return json({ error: '备份记录不存在' }, 404);
        const task = tasks.find((t) => t.id === rec.taskId);
        if (!task) return json({ error: '关联的备份任务配置不存在' }, 404);

        let snap;
        try {
          const rawJson = await s3GetObject(task, rec.objectKey);
          snap = JSON.parse(rawJson);
        } catch (err) {
          return json({ error: `读取或解析备份文件失败: ${err?.message || '未知错误'}` }, 502);
        }
        if (!snap || typeof snap !== 'object') {
          return json({ error: '备份文件格式无效' }, 400);
        }

        const writes = [];
        if (Array.isArray(snap.sites)) writes.push(writeStore(env, 'sites', snap.sites));
        if (Array.isArray(snap.categories))
          writes.push(writeStore(env, 'categories', snap.categories));
        if (Array.isArray(snap.defaultQuickIds))
          writes.push(writeStore(env, 'defaultQuickIds', snap.defaultQuickIds));
        if (snap.siteConfig) writes.push(writeStore(env, 'siteConfig', snap.siteConfig));
        if (Array.isArray(snap.recommendations))
          writes.push(writeStore(env, 'recommendations', snap.recommendations));
        if (Array.isArray(snap.usersIndex))
          writes.push(writeStore(env, 'usersIndex', snap.usersIndex));
        if (snap.usersData && typeof snap.usersData === 'object') {
          for (const [uid, ud] of Object.entries(snap.usersData)) {
            writes.push(writeStore(env, `userData:${uid}`, ud));
          }
        }
        await Promise.all(writes);
        return json({ ok: true });
      }

      const recDownloadMatch = pathname.match(/^\/api\/admin\/backup\/records\/([^/]+)\/download$/);
      if (recDownloadMatch && method === 'GET') {
        const recId = decodeURIComponent(recDownloadMatch[1]);
        const [records, tasks] = await Promise.all([
          readStore(env, 'backupRecords', []),
          readStore(env, 'backupTasks', []),
        ]);
        const rec = records.find((r) => r.id === recId);
        if (!rec) return json({ error: '备份记录不存在' }, 404);
        const task = tasks.find((t) => t.id === rec.taskId);
        if (!task) return json({ error: '关联的备份任务配置不存在' }, 404);

        const rawJson = await s3GetObject(task, rec.objectKey);
        const fileName = rec.objectKey.split('/').pop() || 'navgo-backup.json';
        return new Response(rawJson, {
          status: 200,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Content-Disposition': `attachment; filename="${fileName}"`,
          },
        });
      }

      const bktRecMatch = pathname.match(/^\/api\/admin\/backup\/records\/([^/]+)$/);
      if (bktRecMatch && method === 'DELETE') {
        const recId = decodeURIComponent(bktRecMatch[1]);
        const [records, tasks] = await Promise.all([
          readStore(env, 'backupRecords', []),
          readStore(env, 'backupTasks', []),
        ]);
        const rec = records.find((r) => r.id === recId);
        if (rec) {
          const task = tasks.find((t) => t.id === rec.taskId);
          if (task) {
            try {
              await s3DeleteObject(task, rec.objectKey);
            } catch {}
          }
          await writeStore(
            env,
            'backupRecords',
            records.filter((r) => r.id !== recId)
          );
        }
        return json({ ok: true });
      }
    }

    return json({ error: 'Not Found' }, 404);
  },
};
