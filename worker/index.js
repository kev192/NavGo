import { CATEGORIES, DEFAULT_QUICK_IDS, SITES } from '../src/data/sites.js';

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
  const expected = await hmacSign(payload, secret);
  return hex === expected;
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
  if (hex !== expected) return null;
  try {
    return JSON.parse(fromBase64Url(payload));
  } catch {
    return null;
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname } = url;

    if (!pathname.startsWith('/api/')) {
      return env.ASSETS.fetch(request);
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
      const redirectUri = `${url.origin}/api/auth/callback/github`;
      const ghUrl = `https://github.com/login/oauth/authorize?client_id=${encodeURIComponent(
        env.GITHUB_CLIENT_ID
      )}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=read:user&prompt=select_account`;
      return Response.redirect(ghUrl, 302);
    }

    if (pathname === '/api/auth/callback/github' && method === 'GET') {
      const code = url.searchParams.get('code');
      if (!code || !env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) {
        return Response.redirect(`${url.origin}/#auth_error=github_failed`, 302);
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
        return Response.redirect(`${url.origin}/#auth_error=github_token`, 302);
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
      return Response.redirect(`${url.origin}/#auth_token=${encodeURIComponent(jwt)}`, 302);
    }

    if (pathname === '/api/auth/google' && method === 'GET') {
      if (!env.GOOGLE_CLIENT_ID) {
        return json({ error: '未配置 GOOGLE_CLIENT_ID' }, 400);
      }
      const redirectUri = `${url.origin}/api/auth/callback/google`;
      const gUrl = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${encodeURIComponent(
        env.GOOGLE_CLIENT_ID
      )}&redirect_uri=${encodeURIComponent(
        redirectUri
      )}&response_type=code&scope=${encodeURIComponent('openid profile email')}&prompt=select_account`;
      return Response.redirect(gUrl, 302);
    }

    if (pathname === '/api/auth/callback/google' && method === 'GET') {
      const code = url.searchParams.get('code');
      if (!code || !env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
        return Response.redirect(`${url.origin}/#auth_error=google_failed`, 302);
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
        return Response.redirect(`${url.origin}/#auth_error=google_token`, 302);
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
      return Response.redirect(`${url.origin}/#auth_token=${encodeURIComponent(jwt)}`, 302);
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
        quickIds: Array.isArray(body?.quickIds) ? body.quickIds : null,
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
        return json({ ok: true, categories: reordered });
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
        await writeStore(env, 'sites', reordered);
        return json({ ok: true, sites: reordered });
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
        const next = [newSite, ...sites];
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
          await writeStore(env, 'sites', next);
          return json({ ok: true });
        }

        if (method === 'DELETE') {
          const next = sites.filter((s) => s.id !== targetId);
          await writeStore(env, 'sites', next);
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
    }

    return json({ error: 'Not Found' }, 404);
  },
};
