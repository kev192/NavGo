import { CATEGORIES, SITES } from '../src/data/sites.js';

const DEFAULT_CATEGORIES = CATEGORIES.filter((c) => c !== '全部').map((name, idx) => ({
  id: `cat-${idx + 1}`,
  name,
  order: idx,
  guestVisible: true,
}));

// 本地未绑定 KV 时的内存回退存储
const memoryStore = {
  sites: null,
  categories: null,
  recommendations: [],
  feedbacks: [],
  adminAuth: null,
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
  return memoryStore[key] ?? fallback;
}

async function writeStore(env, key, value) {
  if (env.NAVI_KV) {
    await env.NAVI_KV.put(key, JSON.stringify(value));
  } else {
    memoryStore[key] = value;
  }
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

async function signToken(username, secret) {
  const payload = `${username}:${Math.floor(Date.now() / 1000)}`;
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  const hex = Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `${payload}.${hex}`;
}

async function verifyToken(token, username, secret) {
  if (!token || !token.includes('.')) return false;
  const idx = token.lastIndexOf('.');
  const payload = token.slice(0, idx);
  const hex = token.slice(idx + 1);
  if (!payload || !hex || !payload.startsWith(`${username}:`)) return false;
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  const expected = Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return hex === expected;
}

async function isAdminRequest(request, env) {
  const auth = request.headers.get('Authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token) return false;
  const admin = await getAdminAuth(env);
  return verifyToken(token, admin.username, admin.password);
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

    // 公开：获取分类与站点列表（自动按游客可见性过滤）
    if (pathname === '/api/sites' && method === 'GET') {
      const [allSites, allCategories, isAdmin] = await Promise.all([
        getSites(env),
        getCategories(env),
        isAdminRequest(request, env),
      ]);

      const visibleCategories = isAdmin
        ? allCategories
        : allCategories.filter((c) => c.guestVisible !== false);
      const visibleNames = new Set(visibleCategories.map((c) => c.name));
      const visibleSites = isAdmin
        ? allSites
        : allSites.filter((s) => visibleNames.has(s.category));

      return json({
        isAdmin,
        categories: visibleCategories,
        sites: visibleSites,
      });
    }

    // 公开：提交推荐网站
    if (pathname === '/api/recommend' && method === 'POST') {
      const body = await request.json().catch(() => null);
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

    // 公开：提交意见反馈
    if (pathname === '/api/feedback' && method === 'POST') {
      const body = await request.json().catch(() => null);
      if (!body?.content) {
        return json({ error: '请填写反馈内容' }, 400);
      }
      const list = await readStore(env, 'feedbacks', []);
      const item = {
        id: `fb-${Date.now()}`,
        type: String(body.type || '建议'),
        content: String(body.content).trim(),
        status: 'open',
        createdAt: new Date().toISOString(),
      };
      await writeStore(env, 'feedbacks', [item, ...list]);
      return json({ ok: true, item }, 201);
    }

    // 后台：管理员登录
    if (pathname === '/api/admin/login' && method === 'POST') {
      const body = await request.json().catch(() => null);
      const admin = await getAdminAuth(env);
      const inputUser = body?.username ? String(body.username).trim() : admin.username;
      if (inputUser !== admin.username || !body?.password || body.password !== admin.password) {
        return json({ error: '管理员账号或密码错误' }, 401);
      }
      const token = await signToken(admin.username, admin.password);
      return json({ ok: true, token, username: admin.username });
    }

    // 以下 /api/admin/* 均需管理员鉴权
    if (pathname.startsWith('/api/admin/')) {
      const ok = await isAdminRequest(request, env);
      if (!ok) {
        return json({ error: '未授权或登录已过期' }, 401);
      }

      if (pathname === '/api/admin/overview' && method === 'GET') {
        const [sites, categories, recommendations, feedbacks, admin] = await Promise.all([
          getSites(env),
          getCategories(env),
          readStore(env, 'recommendations', []),
          readStore(env, 'feedbacks', []),
          getAdminAuth(env),
        ]);
        return json({
          sites,
          categories,
          recommendations,
          feedbacks,
          adminUsername: admin.username,
          kvBound: Boolean(env.NAVI_KV),
        });
      }

      // 修改管理员账号密码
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
        const token = await signToken(nextUser, nextPass);
        return json({ ok: true, token, username: nextUser });
      }

      // 分类管理：排序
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

      // 分类管理：新增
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

      // 分类管理：编辑 / 删除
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
          // 若修改了分类名，同步更新站点中的 category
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

      // 新增站点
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

      // 更新/删除站点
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

      // 审核通过推荐站点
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

      // 驳回/删除推荐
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

      // 处理/删除反馈
      const fbMatch = pathname.match(/^\/api\/admin\/feedbacks\/([^/]+)$/);
      if (fbMatch) {
        const fbId = decodeURIComponent(fbMatch[1]);
        const fbs = await readStore(env, 'feedbacks', []);
        if (method === 'PATCH') {
          await writeStore(
            env,
            'feedbacks',
            fbs.map((f) => (f.id === fbId ? { ...f, status: 'resolved' } : f))
          );
          return json({ ok: true });
        }
        if (method === 'DELETE') {
          await writeStore(
            env,
            'feedbacks',
            fbs.filter((f) => f.id !== fbId)
          );
          return json({ ok: true });
        }
      }
    }

    return json({ error: 'Not Found' }, 404);
  },
};
