import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ArrowUpToLine,
  Check,
  ExternalLink,
  FolderOpen,
  Lock,
  LogOut,
  Pencil,
  Plus,
  Search,
  Trash2,
  User,
  X,
} from 'lucide-react';
import SiteIcon from './SiteIcon';

function AdminSiteModal({ initial, categoryNames, onSave, onClose }) {
  const [name, setName] = useState(initial?.name || '');
  const [url, setUrl] = useState(initial?.url || '');
  const [category, setCategory] = useState(initial?.category || categoryNames[0] || '工具');
  const [desc, setDesc] = useState(initial?.desc || '');
  const [tags, setTags] = useState((initial?.tags || []).join(', '));

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim() || !url.trim()) return;
    onSave({
      id: initial?.id,
      name: name.trim(),
      url: url.trim(),
      category,
      desc: desc.trim(),
      tags: tags
        .split(/[,，\s]+/)
        .map((t) => t.trim())
        .filter(Boolean),
    });
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>{initial ? '编辑网站' : '新增网站'}</h3>
          <button type="button" className="modal-close" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="field">
            <label>网站名称</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="field">
            <label>网站地址</label>
            <input type="url" value={url} onChange={(e) => setUrl(e.target.value)} required />
          </div>
          <div className="field">
            <label>所属分类</label>
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              {categoryNames.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>网站简介</label>
            <input type="text" value={desc} onChange={(e) => setDesc(e.target.value)} />
          </div>
          <div className="field">
            <label>标签（逗号分隔）</label>
            <input
              type="text"
              placeholder="例如：对话, 代码"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
            />
          </div>
          <button type="submit" className="primary-btn">
            保存
          </button>
        </form>
      </div>
    </div>
  );
}

function AdminCategoryModal({ initial, onSave, onClose }) {
  const [name, setName] = useState(initial?.name || '');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave({
      id: initial?.id,
      name: name.trim(),
    });
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>{initial ? '编辑分类' : '新增分类'}</h3>
          <button type="button" className="modal-close" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="field">
            <label>分类名称</label>
            <input
              type="text"
              placeholder="例如：AI 工具"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
          <button type="submit" className="primary-btn">
            保存
          </button>
        </form>
      </div>
    </div>
  );
}

function UserDetailModal({ detail, onClose }) {
  if (!detail) return null;
  const { user, customCategories, customSites, favoriteSites } = detail;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box" style={{ maxWidth: 580 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3 style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {user.avatar ? (
              <img
                src={user.avatar}
                alt=""
                style={{ width: 26, height: 26, borderRadius: '50%' }}
              />
            ) : (
              <User size={20} />
            )}
            <span>{user.name} 的云端数据明细</span>
          </h3>
          <button type="button" className="modal-close" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="field">
          <label>用户 ID / 登录方式</label>
          <div style={{ fontSize: 13.5, color: 'var(--ink)' }}>
            <code>{user.id}</code>（{user.provider === 'google' ? 'Google' : 'GitHub'}）
          </div>
        </div>

        <div className="field">
          <label>自建私有分类（{customCategories.length}）</label>
          {customCategories.length === 0 ? (
            <div style={{ fontSize: 13, color: 'var(--sub)' }}>暂无自建分类</div>
          ) : (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {customCategories.map((c) => (
                <span key={c} className="cat-pill" style={{ fontSize: 12.5, padding: '4px 10px' }}>
                  {c}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="field">
          <label>自建网站（{customSites.length}）</label>
          {customSites.length === 0 ? (
            <div style={{ fontSize: 13, color: 'var(--sub)' }}>暂无自建网站</div>
          ) : (
            <div className="admin-list" style={{ maxHeight: 170, overflowY: 'auto' }}>
              {customSites.map((s) => (
                <div key={s.id} className="admin-row" style={{ padding: '8px 10px' }}>
                  <div className="admin-row-info">
                    <b>
                      {s.name}
                      <span className="cat-pill">{s.category}</span>
                    </b>
                    <a href={s.url} target="_blank" rel="noopener noreferrer" className="url-text">
                      {s.url} <ExternalLink size={11} />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="field">
          <label>全部收藏网站（{favoriteSites.length}）</label>
          {favoriteSites.length === 0 ? (
            <div style={{ fontSize: 13, color: 'var(--sub)' }}>暂无收藏网站</div>
          ) : (
            <div className="admin-list" style={{ maxHeight: 220, overflowY: 'auto' }}>
              {favoriteSites.map((s) => (
                <div key={s.id} className="admin-row" style={{ padding: '8px 10px' }}>
                  <div className="admin-row-info">
                    <b>
                      {s.name}
                      <span className="cat-pill">{s.category}</span>
                    </b>
                    <a href={s.url} target="_blank" rel="noopener noreferrer" className="url-text">
                      {s.url} <ExternalLink size={11} />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <button type="button" className="primary-btn" onClick={onClose}>
          关闭
        </button>
      </div>
    </div>
  );
}

export default function AdminPage({
  token,
  onLoginSuccess,
  onLogout,
  onBackHome,
  showToast,
}) {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const [tab, setTab] = useState('sites'); // 'sites' | 'categories' | 'users' | 'recommendations' | 'account'
  const [sites, setSites] = useState([]);
  const [categories, setCategories] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [users, setUsers] = useState([]);
  const [adminUsername, setAdminUsername] = useState('admin');
  const [kvBound, setKvBound] = useState(false);

  const [catFilter, setCatFilter] = useState('全部');
  const [search, setSearch] = useState('');
  const [editingSite, setEditingSite] = useState(null);
  const [editingCategory, setEditingCategory] = useState(null);
  const [userDetail, setUserDetail] = useState(null);
  const [dragSiteId, setDragSiteId] = useState(null);

  // 修改管理员账号密码表单
  const [currentPassword, setCurrentPassword] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const fetchOverview = async (tk = token) => {
    if (!tk) return;
    setLoading(true);
    try {
      const res = await fetch('/api/admin/overview', {
        headers: { Authorization: `Bearer ${tk}` },
      });
      if (res.status === 401) {
        onLogout();
        showToast('登录已过期，请重新登录');
        return;
      }
      if (!res.ok) throw new Error('请求失败');
      const data = await res.json();
      setSites(data.sites || []);
      setCategories(data.categories || []);
      setRecommendations(data.recommendations || []);
      setUsers(data.users || []);
      setAdminUsername(data.adminUsername || 'admin');
      setNewUsername(data.adminUsername || 'admin');
      setKvBound(Boolean(data.kvBound));
    } catch {
      showToast('当前环境未连接 Worker API（请使用 npm run cf:dev 启动）');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      fetchOverview(token);
    }
  }, [token]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || '管理员账号或密码错误');
        return;
      }
      setPassword('');
      onLoginSuccess(data.token, data.username);
    } catch {
      showToast('无法连接 Worker 后端，请使用 npm run cf:dev 启动');
    } finally {
      setLoading(false);
    }
  };

  const authFetch = async (url, options = {}) => {
    const res = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        ...(options.headers || {}),
      },
    });
    if (res.status === 401) {
      onLogout();
      showToast('登录已过期');
      return null;
    }
    return res;
  };

  const handleSaveSite = async (payload) => {
    const isEdit = Boolean(payload.id);
    const res = await authFetch(
      isEdit ? `/api/admin/sites/${encodeURIComponent(payload.id)}` : '/api/admin/sites',
      {
        method: isEdit ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
      }
    );
    if (res?.ok) {
      showToast(isEdit ? '站点已更新' : '站点已添加');
      setEditingSite(null);
      fetchOverview();
    }
  };

  const persistSiteOrder = async (nextSites) => {
    setSites(nextSites);
    const res = await authFetch('/api/admin/sites/reorder', {
      method: 'POST',
      body: JSON.stringify({ orderedIds: nextSites.map((s) => s.id) }),
    });
    if (res?.ok) {
      showToast('站点排序已更新（前台精选与探索将同步生效）');
    }
  };

  const handleMoveSite = (siteId, action) => {
    const idx = sites.findIndex((s) => s.id === siteId);
    if (idx === -1) return;
    const next = [...sites];

    if (action === 'top') {
      const [moved] = next.splice(idx, 1);
      next.unshift(moved);
      persistSiteOrder(next);
      return;
    }

    const delta = action === 'up' ? -1 : 1;
    // 若在筛选分类中，找同分类的上/下一个站点交换位置；在全部时直接相邻交换
    let targetIdx = idx + delta;
    if (catFilter !== '全部') {
      while (
        targetIdx >= 0 &&
        targetIdx < next.length &&
        next[targetIdx].category !== catFilter
      ) {
        targetIdx += delta;
      }
    }
    if (targetIdx < 0 || targetIdx >= next.length) return;
    const [moved] = next.splice(idx, 1);
    next.splice(targetIdx, 0, moved);
    persistSiteOrder(next);
  };

  const handleDropSite = (targetId) => {
    if (!dragSiteId || dragSiteId === targetId) return;
    const fromIdx = sites.findIndex((s) => s.id === dragSiteId);
    const toIdx = sites.findIndex((s) => s.id === targetId);
    if (fromIdx === -1 || toIdx === -1) return;
    const next = [...sites];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    setDragSiteId(null);
    persistSiteOrder(next);
  };

  const handleDeleteSite = async (id) => {
    const res = await authFetch(`/api/admin/sites/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (res?.ok) {
      showToast('站点已删除');
      fetchOverview();
    }
  };

  const handleSaveCategory = async (payload) => {
    const isEdit = Boolean(payload.id);
    const res = await authFetch(
      isEdit ? `/api/admin/categories/${encodeURIComponent(payload.id)}` : '/api/admin/categories',
      {
        method: isEdit ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
      }
    );
    if (!res) return;
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      showToast(data.error || '操作失败');
      return;
    }
    showToast(isEdit ? '分类已更新' : '分类已新增');
    setEditingCategory(null);
    fetchOverview();
  };

  const handleMoveCategory = async (index, delta) => {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= categories.length) return;
    const next = [...categories];
    const [moved] = next.splice(index, 1);
    next.splice(targetIdx, 0, moved);
    setCategories(next);
    const res = await authFetch('/api/admin/categories/reorder', {
      method: 'POST',
      body: JSON.stringify({ orderedIds: next.map((c) => c.id) }),
    });
    if (res?.ok) {
      showToast('分类排序已更新');
      fetchOverview();
    }
  };

  const handleDeleteCategory = async (id) => {
    const res = await authFetch(`/api/admin/categories/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (res?.ok) {
      showToast('分类已删除');
      fetchOverview();
    }
  };

  const handleViewUserDetail = async (userId) => {
    const res = await authFetch(`/api/admin/users/${encodeURIComponent(userId)}`);
    if (!res?.ok) return;
    const data = await res.json();
    setUserDetail(data);
  };

  const handleDeleteUser = async (user) => {
    if (!window.confirm(`确定要彻底删除用户「${user.name}」的云端收藏与分类数据吗？`)) {
      return;
    }
    const res = await authFetch(`/api/admin/users/${encodeURIComponent(user.id)}`, {
      method: 'DELETE',
    });
    if (res?.ok) {
      showToast(`已删除用户「${user.name}」的云端数据`);
      fetchOverview();
    }
  };

  const handleApproveRec = async (id) => {
    const res = await authFetch(`/api/admin/recommendations/${encodeURIComponent(id)}/approve`, {
      method: 'POST',
    });
    if (res?.ok) {
      showToast('已通过并收录至站点库');
      fetchOverview();
    }
  };

  const handleDeleteRec = async (id) => {
    const res = await authFetch(`/api/admin/recommendations/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (res?.ok) {
      showToast('已删除推荐记录');
      fetchOverview();
    }
  };

  const handleUpdateAccount = async (e) => {
    e.preventDefault();
    if (newPassword && newPassword !== confirmPassword) {
      showToast('两次输入的新密码不一致');
      return;
    }
    const res = await authFetch('/api/admin/account', {
      method: 'POST',
      body: JSON.stringify({
        currentPassword,
        newUsername: newUsername.trim(),
        newPassword: newPassword.trim(),
      }),
    });
    if (!res) return;
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      showToast(data.error || '修改失败');
      return;
    }
    onLoginSuccess(data.token, data.username);
    setAdminUsername(data.username);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    showToast('管理员账号与密码已更新');
  };

  const categoryNames = categories.map((c) => c.name);

  const filteredSites = sites.filter((s) => {
    if (catFilter !== '全部' && s.category !== catFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        s.name.toLowerCase().includes(q) ||
        s.url.toLowerCase().includes(q) ||
        s.desc?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  if (!token) {
    return (
      <div className="admin-login-wrap">
        <div className="modal-box" style={{ maxWidth: 400 }}>
          <div className="modal-head">
            <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Lock size={18} />
              <span>NavGo 管理后台</span>
            </h3>
            <button type="button" className="modal-close" onClick={onBackHome} title="返回前台">
              <ArrowLeft size={18} />
            </button>
          </div>
          <p style={{ margin: '0 0 16px', fontSize: 13.5, color: 'var(--sub)' }}>
            默认账号：<code>admin</code>，默认密码：<code>admin123</code>（登录后可在后台修改）。
          </p>
          <form onSubmit={handleLogin}>
            <div className="field">
              <label>管理员账号</label>
              <input
                type="text"
                placeholder="admin"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label>管理员密码</label>
              <input
                type="password"
                placeholder="请输入管理员密码"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="primary-btn" disabled={loading}>
              {loading ? '验证中...' : '进入管理后台'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-wrap">
      <div className="admin-top">
        <div>
          <h1 style={{ margin: 0, fontSize: 28, fontWeight: 650 }}>管理控制台</h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--sub)' }}>
            当前管理员：{adminUsername} · 存储引擎：
            {kvBound ? 'Cloudflare KV 已绑定（持久化）' : 'Worker 内存模式（开发预览）'}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="login-btn" onClick={onBackHome}>
            <ArrowLeft size={15} />
            <span>返回前台</span>
          </button>
          <button type="button" className="login-btn" onClick={onLogout}>
            <LogOut size={15} />
            <span>退出管理员</span>
          </button>
        </div>
      </div>

      {/* 统计概览 */}
      <div className="admin-stats">
        <div className="stat-card">
          <span>收录网站 / 预设分类</span>
          <b>
            {sites.length} / {categories.length}
          </b>
        </div>
        <div className="stat-card">
          <span>已授权用户</span>
          <b>{users.length}</b>
        </div>
        <div className="stat-card">
          <span>待审核推荐</span>
          <b>{recommendations.filter((r) => r.status === 'pending').length}</b>
        </div>
      </div>

      {/* 后台选项卡 */}
      <div className="admin-tabs">
        <div className="chips">
          <button type="button" className={tab === 'sites' ? 'on' : ''} onClick={() => setTab('sites')}>
            站点管理 ({sites.length})
          </button>
          <button
            type="button"
            className={tab === 'categories' ? 'on' : ''}
            onClick={() => setTab('categories')}
          >
            分类管理 ({categories.length})
          </button>
          <button type="button" className={tab === 'users' ? 'on' : ''} onClick={() => setTab('users')}>
            用户管理 ({users.length})
          </button>
          <button
            type="button"
            className={tab === 'recommendations' ? 'on' : ''}
            onClick={() => setTab('recommendations')}
          >
            推荐审核 ({recommendations.length})
          </button>
          <button
            type="button"
            className={tab === 'account' ? 'on' : ''}
            onClick={() => setTab('account')}
          >
            账号安全
          </button>
        </div>
        {tab === 'sites' && (
          <button
            type="button"
            className="primary-btn"
            style={{
              width: 'auto',
              padding: '0 16px',
              height: 38,
              fontSize: 13.5,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
            }}
            onClick={() => setEditingSite({})}
          >
            <Plus size={15} />
            <span>新增站点</span>
          </button>
        )}
        {tab === 'categories' && (
          <button
            type="button"
            className="primary-btn"
            style={{
              width: 'auto',
              padding: '0 16px',
              height: 38,
              fontSize: 13.5,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
            }}
            onClick={() => setEditingCategory({})}
          >
            <Plus size={15} />
            <span>新增分类</span>
          </button>
        )}
      </div>

      {/* 站点管理列表 */}
      {tab === 'sites' && (
        <div className="admin-panel">
          <div className="admin-toolbar">
            <div className="inner-search" style={{ maxWidth: 320, height: 40 }}>
              <Search size={16} style={{ color: 'var(--sub)' }} />
              <input
                type="text"
                placeholder="筛选站点名称或网址"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className="admin-select"
            >
              <option value="全部">全部分类</option>
              {categoryNames.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="admin-list">
            {filteredSites.map((site, fIdx) => (
              <div
                key={site.id}
                className="admin-row"
                draggable={!search.trim()}
                onDragStart={() => setDragSiteId(site.id)}
                onDragOver={(e) => {
                  if (!search.trim()) e.preventDefault();
                }}
                onDrop={() => handleDropSite(site.id)}
                onDragEnd={() => setDragSiteId(null)}
                style={{
                  opacity: dragSiteId === site.id ? 0.5 : 1,
                  cursor: search.trim() ? 'default' : 'grab',
                }}
              >
                <span
                  style={{
                    width: 30,
                    textAlign: 'center',
                    fontSize: 12,
                    color: 'var(--sub)',
                    fontWeight: 600,
                  }}
                >
                  #{fIdx + 1}
                </span>
                <SiteIcon site={site} />
                <div className="admin-row-info">
                  <b>
                    {site.name}
                    <span className="cat-pill">{site.category}</span>
                  </b>
                  <small>{site.desc}</small>
                  <a href={site.url} target="_blank" rel="noopener noreferrer" className="url-text">
                    {site.url} <ExternalLink size={11} />
                  </a>
                </div>
                <div className="admin-row-actions">
                  <button
                    type="button"
                    className="icon-btn"
                    disabled={fIdx === 0}
                    onClick={() => handleMoveSite(site.id, 'top')}
                    title="置顶"
                  >
                    <ArrowUpToLine size={15} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    disabled={fIdx === 0}
                    onClick={() => handleMoveSite(site.id, 'up')}
                    title="上移"
                  >
                    <ArrowUp size={15} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    disabled={fIdx === filteredSites.length - 1}
                    onClick={() => handleMoveSite(site.id, 'down')}
                    title="下移"
                  >
                    <ArrowDown size={15} />
                  </button>
                  <button type="button" className="icon-btn" onClick={() => setEditingSite(site)} title="编辑">
                    <Pencil size={15} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ color: '#ef4444' }}
                    onClick={() => handleDeleteSite(site.id)}
                    title="删除"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 分类管理 */}
      {tab === 'categories' && (
        <div className="admin-panel">
          <div className="admin-list">
            {categories.map((cat, idx) => {
              const count = sites.filter((s) => s.category === cat.name).length;
              return (
                <div key={cat.id} className="admin-row">
                  <span
                    style={{
                      width: 28,
                      textAlign: 'center',
                      fontSize: 13,
                      color: 'var(--sub)',
                      fontWeight: 600,
                    }}
                  >
                    #{idx + 1}
                  </span>
                  <div className="admin-row-info">
                    <b>
                      {cat.name}
                      <span className="cat-pill">{count} 个站点</span>
                    </b>
                  </div>
                  <div className="admin-row-actions">
                    <button
                      type="button"
                      className="icon-btn"
                      disabled={idx === 0}
                      onClick={() => handleMoveCategory(idx, -1)}
                      title="上移"
                    >
                      <ArrowUp size={15} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      disabled={idx === categories.length - 1}
                      onClick={() => handleMoveCategory(idx, 1)}
                      title="下移"
                    >
                      <ArrowDown size={15} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => setEditingCategory(cat)}
                      title="编辑名称"
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      style={{ color: '#ef4444' }}
                      onClick={() => handleDeleteCategory(cat.id)}
                      title="删除分类"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 用户管理 */}
      {tab === 'users' && (
        <div className="admin-panel">
          {users.length === 0 ? (
            <div className="empty-state">暂无已授权 GitHub 或 Google 登录的用户</div>
          ) : (
            <div className="admin-list">
              {users.map((u) => (
                <div key={u.id} className="admin-row">
                  <span className="logo" style={{ borderRadius: '50%' }}>
                    {u.avatar ? (
                      <img src={u.avatar} alt={u.name} style={{ width: '100%', height: '100%' }} />
                    ) : (
                      <User size={20} style={{ color: 'var(--sub)' }} />
                    )}
                  </span>
                  <div className="admin-row-info">
                    <b>
                      {u.name}
                      <span className="cat-pill">
                        {u.provider === 'google' ? 'Google' : 'GitHub'}
                      </span>
                      <span className="cat-pill">收藏 {u.favoritesCount}</span>
                      <span className="cat-pill">自建分类 {u.customCategoriesCount}</span>
                    </b>
                    <small>
                      ID: {u.id} · 最近登录：
                      {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString('zh-CN') : '-'}
                    </small>
                  </div>
                  <div className="admin-row-actions">
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => handleViewUserDetail(u.id)}
                      title="查看明细"
                    >
                      <FolderOpen size={15} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      style={{ color: '#ef4444' }}
                      onClick={() => handleDeleteUser(u)}
                      title="删除用户数据"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 推荐审核列表 */}
      {tab === 'recommendations' && (
        <div className="admin-panel">
          {recommendations.length === 0 ? (
            <div className="empty-state">暂无用户推荐网站记录</div>
          ) : (
            <div className="admin-list">
              {recommendations.map((rec) => (
                <div key={rec.id} className="admin-row">
                  <div className="admin-row-info">
                    <b>
                      {rec.name}
                      <span className="cat-pill">{rec.category}</span>
                      <span className="cat-pill">
                        {rec.status === 'approved' ? '已收录' : '待审核'}
                      </span>
                    </b>
                    <small>{rec.reason || '无推荐理由'}</small>
                    <span className="url-text">{rec.url}</span>
                  </div>
                  <div className="admin-row-actions">
                    {rec.status === 'pending' && (
                      <button
                        type="button"
                        className="icon-btn"
                        style={{ color: '#16a34a' }}
                        onClick={() => handleApproveRec(rec.id)}
                        title="通过并收录"
                      >
                        <Check size={16} />
                      </button>
                    )}
                    <button
                      type="button"
                      className="icon-btn"
                      style={{ color: '#ef4444' }}
                      onClick={() => handleDeleteRec(rec.id)}
                      title="删除"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 账号安全：修改管理员账号密码 */}
      {tab === 'account' && (
        <div className="admin-panel" style={{ maxWidth: 460 }}>
          <h3 style={{ margin: '0 0 14px', fontSize: 17 }}>修改管理员账号与密码</h3>
          <form onSubmit={handleUpdateAccount}>
            <div className="field">
              <label>当前密码（必填）</label>
              <input
                type="password"
                placeholder="请输入当前管理员密码"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label>新管理员账号</label>
              <input
                type="text"
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label>新密码（留空则仅修改账号）</label>
              <input
                type="password"
                placeholder="至少 4 位"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
            <div className="field">
              <label>确认新密码</label>
              <input
                type="password"
                placeholder="再次输入新密码"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>
            <button type="submit" className="primary-btn">
              保存账号设置
            </button>
          </form>
        </div>
      )}

      {editingSite !== null && (
        <AdminSiteModal
          initial={editingSite.id ? editingSite : null}
          categoryNames={categoryNames}
          onSave={handleSaveSite}
          onClose={() => setEditingSite(null)}
        />
      )}

      {editingCategory !== null && (
        <AdminCategoryModal
          initial={editingCategory.id ? editingCategory : null}
          onSave={handleSaveCategory}
          onClose={() => setEditingCategory(null)}
        />
      )}

      {userDetail && (
        <UserDetailModal detail={userDetail} onClose={() => setUserDetail(null)} />
      )}
    </div>
  );
}
