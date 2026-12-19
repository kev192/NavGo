import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ArrowUpToLine,
  Check,
  Cloud,
  Download,
  ExternalLink,
  FolderOpen,
  Globe,
  Layers,
  Lock,
  LogOut,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Search,
  Settings,
  Shield,
  Sparkles,
  Trash2,
  User,
  Users,
  X,
  Zap,
} from 'lucide-react';
import SiteIcon from './SiteIcon';
import TurnstileWidget from './TurnstileWidget';
import BrandMark from './BrandMark';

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

function AdminPickQuickModal({ sites, existingIds, onPick, onClose }) {
  const [kw, setKw] = useState('');
  const filtered = sites.filter((s) => {
    if (!kw.trim()) return true;
    const q = kw.trim().toLowerCase();
    return s.name.toLowerCase().includes(q) || s.url.toLowerCase().includes(q);
  });

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box" style={{ maxWidth: 500 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>添加默认快速访问站点</h3>
          <button type="button" className="modal-close" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        <div className="inner-search" style={{ maxWidth: '100%', height: 40, marginBottom: 12 }}>
          <Search size={16} style={{ color: 'var(--sub)' }} />
          <input
            type="text"
            placeholder="搜索默认站点名称或网址"
            value={kw}
            onChange={(e) => setKw(e.target.value)}
          />
        </div>
        <div className="admin-list" style={{ maxHeight: 340, overflowY: 'auto' }}>
          {filtered.slice(0, 60).map((s) => {
            const added = existingIds.includes(s.id);
            return (
              <button
                key={s.id}
                type="button"
                className="admin-row"
                style={{ width: '100%', textAlign: 'left', cursor: 'pointer' }}
                onClick={() => {
                  onPick(s.id);
                  onClose();
                }}
              >
                <SiteIcon site={s} />
                <div className="admin-row-info">
                  <b>
                    {s.name}
                    <span className="cat-pill">{s.category}</span>
                    {added && <span className="cat-pill">已添加</span>}
                  </b>
                  <small>{s.desc}</small>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function getNextBackupTimeText(task) {
  if (!task?.enabled || !task.schedule || task.schedule === 'manual') {
    return '';
  }
  const intervalMap = {
    every12h: 12 * 3600 * 1000,
    daily: 24 * 3600 * 1000,
    weekly: 7 * 24 * 3600 * 1000,
  };
  const interval = intervalMap[task.schedule];
  if (!interval) return '';

  const now = Date.now();
  const nextWholeHour = (ts) => {
    const d = new Date(ts);
    if (d.getMinutes() > 0 || d.getSeconds() > 0 || d.getMilliseconds() > 0) {
      d.setHours(d.getHours() + 1);
    }
    d.setMinutes(0, 0, 0);
    return d.getTime();
  };

  if (!task.lastRunAt) {
    return new Date(nextWholeHour(now + 1000)).toLocaleString('zh-CN');
  }
  const lastTs = new Date(task.lastRunAt).getTime();
  const dueTs = lastTs + interval - 5 * 60 * 1000;
  const triggerTs = dueTs <= now ? nextWholeHour(now + 1000) : nextWholeHour(dueTs);
  return new Date(triggerTs).toLocaleString('zh-CN');
}

function BackupTaskModal({ initial, onSave, onClose }) {
  const [name, setName] = useState(initial?.name || 'Cloudflare R2 备份');
  const [provider, setProvider] = useState(initial?.provider || 'r2');
  const [endpoint, setEndpoint] = useState(
    initial?.endpoint || 'https://<ACCOUNT_ID>.r2.cloudflarestorage.com'
  );
  const [region, setRegion] = useState(initial?.region || 'auto');
  const [bucket, setBucket] = useState(initial?.bucket || '');
  const [accessKeyId, setAccessKeyId] = useState(initial?.accessKeyId || '');
  const [secretAccessKey, setSecretAccessKey] = useState(
    initial?.secretAccessKey ? '******' : ''
  );
  const [prefix, setPrefix] = useState(initial?.prefix || 'navgo-backups/');
  const [schedule, setSchedule] = useState(initial?.schedule || 'daily');
  const [retainCount, setRetainCount] = useState(initial?.retainCount || 10);
  const [enabled, setEnabled] = useState(initial ? Boolean(initial.enabled) : true);

  const handleProviderChange = (val) => {
    setProvider(val);
    if (!initial) {
      if (val === 'r2') {
        setEndpoint('https://<ACCOUNT_ID>.r2.cloudflarestorage.com');
        setRegion('auto');
      } else if (val === 's3') {
        setEndpoint('https://s3.us-east-1.amazonaws.com');
        setRegion('us-east-1');
      } else {
        setEndpoint('https://s3.example.com');
        setRegion('us-east-1');
      }
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave({
      id: initial?.id,
      name: name.trim(),
      provider,
      endpoint: endpoint.trim(),
      region: region.trim(),
      bucket: bucket.trim(),
      accessKeyId: accessKeyId.trim(),
      secretAccessKey: secretAccessKey.trim(),
      prefix: prefix.trim(),
      schedule,
      retainCount: Number(retainCount) || 10,
      enabled,
    });
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box" style={{ maxWidth: 500 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>{initial ? '编辑云端备份任务' : '新增云端备份任务'}</h3>
          <button type="button" className="modal-close" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="field">
            <label>任务名称</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="field">
            <label>存储类型</label>
            <select value={provider} onChange={(e) => handleProviderChange(e.target.value)}>
              <option value="r2">Cloudflare R2</option>
              <option value="s3">AWS S3</option>
              <option value="custom">其他 S3 兼容存储 (MinIO / B2 等)</option>
            </select>
          </div>
          <div className="field">
            <label>Endpoint 地址</label>
            <input
              type="text"
              placeholder="https://<account_id>.r2.cloudflarestorage.com"
              value={endpoint}
              onChange={(e) => setEndpoint(e.target.value)}
              required
            />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div className="field">
              <label>Region（R2 填 auto）</label>
              <input type="text" value={region} onChange={(e) => setRegion(e.target.value)} required />
            </div>
            <div className="field">
              <label>Bucket 名称</label>
              <input type="text" value={bucket} onChange={(e) => setBucket(e.target.value)} required />
            </div>
          </div>
          <div className="field">
            <label>Access Key ID</label>
            <input
              type="text"
              value={accessKeyId}
              onChange={(e) => setAccessKeyId(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label>Secret Access Key</label>
            <input
              type="password"
              value={secretAccessKey}
              onChange={(e) => setSecretAccessKey(e.target.value)}
              required
            />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div className="field">
              <label>备份路径前缀</label>
              <input type="text" value={prefix} onChange={(e) => setPrefix(e.target.value)} />
            </div>
            <div className="field">
              <label>保留最新份数</label>
              <input
                type="text"
                value={retainCount}
                onChange={(e) => setRetainCount(e.target.value)}
              />
            </div>
          </div>
          <div className="field">
            <label>自动定时频率</label>
            <select value={schedule} onChange={(e) => setSchedule(e.target.value)}>
              <option value="manual">仅手动执行</option>
              <option value="every12h">每 12 小时</option>
              <option value="daily">每天自动备份</option>
              <option value="weekly">每周自动备份</option>
            </select>
          </div>
          <label className="check-row" style={{ marginBottom: 16 }}>
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
            />
            <span>启用自动定时备份任务</span>
          </label>
          <button type="submit" className="primary-btn">
            保存任务配置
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
  turnstileSiteKey = '',
  onSiteConfigChange,
  onLoginSuccess,
  onLogout,
  onBackHome,
  showToast,
}) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileError, setTurnstileError] = useState('');
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const [loading, setLoading] = useState(false);

  const [tab, setTab] = useState('sites'); // 'sites' | 'categories' | 'defaultQuick' | 'users' | 'recommendations' | 'siteConfig' | 'account'
  const [sites, setSites] = useState([]);
  const [categories, setCategories] = useState([]);
  const [defaultQuickIds, setDefaultQuickIds] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [users, setUsers] = useState([]);
  const [adminUsername, setAdminUsername] = useState('admin');
  const [kvBound, setKvBound] = useState(false);

  // 站点基础配置
  const [siteName, setSiteName] = useState('NavGo');
  const [siteTitle, setSiteTitle] = useState('NavGo · 你的浏览器起始页');

  // 云端备份状态
  const [backupTasks, setBackupTasks] = useState([]);
  const [backupRecords, setBackupRecords] = useState([]);
  const [editingBackupTask, setEditingBackupTask] = useState(null);
  const [runningBackupId, setRunningBackupId] = useState('');

  const [catFilter, setCatFilter] = useState('全部');
  const [search, setSearch] = useState('');
  const [editingSite, setEditingSite] = useState(null);
  const [editingCategory, setEditingCategory] = useState(null);
  const [pickingDefaultQuick, setPickingDefaultQuick] = useState(false);
  const [userDetail, setUserDetail] = useState(null);
  const [dragSiteId, setDragSiteId] = useState(null);
  const [dragQuickId, setDragQuickId] = useState(null);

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
      setDefaultQuickIds(data.defaultQuickIds || []);
      if (data.siteConfig) {
        setSiteName(data.siteConfig.siteName || 'NavGo');
        setSiteTitle(data.siteConfig.siteTitle || 'NavGo · 你的浏览器起始页');
      }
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

  const fetchBackupData = async (tk = token) => {
    if (!tk) return;
    try {
      const [tRes, rRes] = await Promise.all([
        fetch('/api/admin/backup/tasks', { headers: { Authorization: `Bearer ${tk}` } }),
        fetch('/api/admin/backup/records', { headers: { Authorization: `Bearer ${tk}` } }),
      ]);
      if (tRes.ok) {
        const td = await tRes.json();
        setBackupTasks(td.tasks || []);
      }
      if (rRes.ok) {
        const rd = await rRes.json();
        setBackupRecords(rd.records || []);
      }
    } catch {}
  };

  useEffect(() => {
    if (!token) return;
    const timer = setTimeout(() => {
      fetchOverview(token);
      fetchBackupData(token);
    }, 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const handleLogin = async (e) => {
    e.preventDefault();
    if (turnstileSiteKey && !turnstileToken) {
      const msg = '请先完成人机验证';
      setTurnstileError(msg);
      showToast(msg);
      return;
    }
    setTurnstileError('');
    setLoading(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password, turnstileToken }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data.error || '管理员账号或密码错误';
        setTurnstileError(msg);
        showToast(msg);
        setTurnstileToken('');
        setTurnstileResetKey((k) => k + 1);
        return;
      }
      setPassword('');
      setTurnstileToken('');
      setTurnstileError('');
      onLoginSuccess(data.token, data.username);
    } catch {
      const msg = '无法连接 Worker 后端，请使用 npm run cf:dev 启动';
      setTurnstileError(msg);
      showToast(msg);
      setTurnstileToken('');
      setTurnstileResetKey((k) => k + 1);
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
    const normalized = orderSitesByCategory(nextSites, categories);
    setSites(normalized);
    const res = await authFetch('/api/admin/sites/reorder', {
      method: 'POST',
      body: JSON.stringify({ orderedIds: normalized.map((s) => s.id) }),
    });
    if (res?.ok) {
      showToast('站点排序已更新（前台精选与探索已同步）');
    }
  };

  const handleMoveSite = (siteId, action) => {
    const idx = orderedSites.findIndex((s) => s.id === siteId);
    if (idx === -1) return;
    const currentSite = orderedSites[idx];
    const next = [...orderedSites];

    if (action === 'top') {
      const firstCatIdx = next.findIndex((s) => s.category === currentSite.category);
      if (firstCatIdx === -1 || firstCatIdx === idx) return;
      const [moved] = next.splice(idx, 1);
      next.splice(firstCatIdx, 0, moved);
      persistSiteOrder(next);
      return;
    }

    const delta = action === 'up' ? -1 : 1;
    let targetIdx = idx + delta;
    while (
      targetIdx >= 0 &&
      targetIdx < next.length &&
      next[targetIdx].category !== currentSite.category
    ) {
      targetIdx += delta;
    }
    if (targetIdx < 0 || targetIdx >= next.length) {
      showToast('全部分类按分类顺序排列，跨分类请调整分类顺序');
      return;
    }
    const [moved] = next.splice(idx, 1);
    next.splice(targetIdx, 0, moved);
    persistSiteOrder(next);
  };

  const handleDropSite = (targetId) => {
    if (!dragSiteId || dragSiteId === targetId) return;
    const fromIdx = orderedSites.findIndex((s) => s.id === dragSiteId);
    const toIdx = orderedSites.findIndex((s) => s.id === targetId);
    if (fromIdx === -1 || toIdx === -1) return;
    if (orderedSites[fromIdx].category !== orderedSites[toIdx].category) {
      setDragSiteId(null);
      showToast('全部分类按分类顺序排列，跨分类请调整分类顺序');
      return;
    }
    const next = [...orderedSites];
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

  // 默认快速访问管理
  const persistDefaultQuick = async (nextIds) => {
    setDefaultQuickIds(nextIds);
    const res = await authFetch('/api/admin/default-quick', {
      method: 'PUT',
      body: JSON.stringify({ quickIds: nextIds }),
    });
    if (res?.ok) {
      showToast('默认快速访问已保存（新访客首次打开将使用此列表）');
    }
  };

  const handleAddDefaultQuick = (siteId) => {
    if (defaultQuickIds.includes(siteId)) {
      showToast('该站点已在默认快速访问中');
      return;
    }
    persistDefaultQuick([...defaultQuickIds, siteId]);
  };

  const handleMoveDefaultQuick = (idx, delta) => {
    const target = idx + delta;
    if (target < 0 || target >= defaultQuickIds.length) return;
    const next = [...defaultQuickIds];
    const [m] = next.splice(idx, 1);
    next.splice(target, 0, m);
    persistDefaultQuick(next);
  };

  const handleDropDefaultQuick = (targetId) => {
    if (!dragQuickId || dragQuickId === targetId) return;
    const from = defaultQuickIds.indexOf(dragQuickId);
    const to = defaultQuickIds.indexOf(targetId);
    if (from === -1 || to === -1) return;
    const next = [...defaultQuickIds];
    const [m] = next.splice(from, 1);
    next.splice(to, 0, m);
    setDragQuickId(null);
    persistDefaultQuick(next);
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

  const handleSaveBackupTask = async (payload) => {
    const isEdit = Boolean(payload.id);
    const res = await authFetch(
      isEdit
        ? `/api/admin/backup/tasks/${encodeURIComponent(payload.id)}`
        : '/api/admin/backup/tasks',
      {
        method: isEdit ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
      }
    );
    if (!res) return;
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      showToast(data.error || '保存失败');
      return;
    }
    showToast(isEdit ? '备份任务已更新' : '备份任务已创建');
    setEditingBackupTask(null);
    fetchBackupData();
  };

  const handleRunBackupTask = async (taskId) => {
    setRunningBackupId(taskId);
    try {
      const res = await authFetch(`/api/admin/backup/tasks/${encodeURIComponent(taskId)}/run`, {
        method: 'POST',
      });
      if (!res) return;
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || '备份执行失败');
      } else {
        showToast('云端备份执行成功');
      }
      fetchBackupData();
    } finally {
      setRunningBackupId('');
    }
  };

  const handleDeleteBackupTask = async (taskId) => {
    if (!window.confirm('确定删除该备份任务吗？')) return;
    const res = await authFetch(`/api/admin/backup/tasks/${encodeURIComponent(taskId)}`, {
      method: 'DELETE',
    });
    if (res?.ok) {
      showToast('已删除备份任务');
      fetchBackupData();
    }
  };

  const handleRestoreRecord = async (rec) => {
    if (!window.confirm(`确定从备份「${rec.objectKey}」恢复数据吗？当前线上分类、站点和用户数据将被替换为该快照版本。`)) {
      return;
    }
    const res = await authFetch(`/api/admin/backup/records/${encodeURIComponent(rec.id)}/restore`, {
      method: 'POST',
    });
    if (!res) return;
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      showToast(data.error || '恢复失败');
      return;
    }
    showToast('已从云端备份成功恢复数据');
    fetchOverview();
  };

  const handleDownloadRecord = async (rec) => {
    const res = await fetch(`/api/admin/backup/records/${encodeURIComponent(rec.id)}/download`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      showToast('下载备份失败');
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = rec.objectKey.split('/').pop() || 'navgo-backup.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDeleteRecord = async (recId) => {
    if (!window.confirm('确定删除这条备份记录及云端文件吗？')) return;
    const res = await authFetch(`/api/admin/backup/records/${encodeURIComponent(recId)}`, {
      method: 'DELETE',
    });
    if (res?.ok) {
      showToast('备份记录已删除');
      fetchBackupData();
    }
  };

  const handleUpdateSiteConfig = async (e) => {
    e.preventDefault();
    const res = await authFetch('/api/admin/site-config', {
      method: 'PUT',
      body: JSON.stringify({ siteName: siteName.trim(), siteTitle: siteTitle.trim() }),
    });
    if (!res) return;
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.siteConfig) {
      onSiteConfigChange?.(data.siteConfig);
      showToast('网站名称与浏览器标题已更新');
    } else {
      showToast(data.error || '保存失败');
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
  const orderedSites = orderSitesByCategory(sites, categories);
  const defaultQuickSites = defaultQuickIds
    .map((id) => orderedSites.find((s) => s.id === id))
    .filter(Boolean);

  const filteredSites = orderedSites.filter((s) => {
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
            请使用管理员账号密码登录后台控制台。
          </p>
          <form onSubmit={handleLogin}>
            <div className="field">
              <label>管理员账号</label>
              <input
                type="text"
                placeholder="请输入管理员账号"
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
            <TurnstileWidget
              siteKey={turnstileSiteKey}
              onVerify={(tk) => {
                setTurnstileToken(tk);
                if (tk) setTurnstileError('');
              }}
              onError={(msg) => {
                if (msg) {
                  setTurnstileError(msg);
                  showToast(msg);
                }
              }}
              resetKey={turnstileResetKey}
            />
            {turnstileError && (
              <p style={{ margin: '-4px 0 12px', fontSize: 13, color: '#ef4444', textAlign: 'center' }}>
                {turnstileError}
              </p>
            )}
            <button
              type="submit"
              className="primary-btn"
              disabled={loading}
            >
              {loading ? '验证中...' : '进入管理后台'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const navItems = [
    { id: 'sites', label: '默认站点管理', icon: Globe, badge: sites.length },
    { id: 'categories', label: '默认分类管理', icon: Layers, badge: categories.length },
    { id: 'defaultQuick', label: '默认快速访问', icon: Zap, badge: defaultQuickSites.length },
    { id: 'users', label: '用户管理', icon: Users, badge: users.length },
    {
      id: 'recommendations',
      label: '推荐审核',
      icon: Sparkles,
      badge: recommendations.filter((r) => r.status === 'pending').length,
    },
    { id: 'backup', label: '云端备份', icon: Cloud, badge: backupRecords.length },
    { id: 'siteConfig', label: '站点设置', icon: Settings },
    { id: 'account', label: '账号安全', icon: Shield },
  ];

  return (
    <div className="admin-wrap">
      <div className="admin-top">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <BrandMark alt="NavGo" size={38} />
          <div>
            <h1 style={{ margin: 0, fontSize: 24, fontWeight: 650 }}>NavGo 管理控制台</h1>
            <p style={{ margin: '2px 0 0', fontSize: 12.5, color: 'var(--sub)' }}>
              管理员：{adminUsername} · 存储：
              {kvBound ? 'Cloudflare KV（持久化）' : 'Worker 内存模式'}
            </p>
          </div>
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

      {/* 左侧竖向一级菜单 + 右侧主体 */}
      <div className="admin-layout">
        <aside className="admin-sidebar" aria-label="后台导航">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className={tab === item.id ? 'on' : ''}
                onClick={() => setTab(item.id)}
              >
                <Icon size={16} strokeWidth={1.85} />
                <span style={{ flex: 1, textAlign: 'left' }}>{item.label}</span>
                {typeof item.badge === 'number' && (
                  <span className="admin-badge">{item.badge}</span>
                )}
              </button>
            );
          })}
        </aside>

        <div className="admin-main">
          {/* 顶部统计概览 */}
          <div className="admin-stats">
            <div className="stat-card">
              <span>默认站点 / 分类</span>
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

          {/* 默认站点管理 */}
          {tab === 'sites' && (
            <div className="admin-panel">
              <div className="admin-toolbar">
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', flex: 1 }}>
                  <div className="inner-search" style={{ maxWidth: 260, height: 40 }}>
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
                      className="admin-row-num"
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

          {/* 默认分类管理 */}
          {tab === 'categories' && (
            <div className="admin-panel">
              <div className="admin-toolbar">
                <span style={{ fontSize: 13.5, color: 'var(--sub)' }}>
                  管理平台预设分类与展示顺序（默认均为游客可见）
                </span>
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
              </div>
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

          {/* 默认快速访问管理 */}
          {tab === 'defaultQuick' && (
            <div className="admin-panel">
              <div className="admin-toolbar">
                <span style={{ fontSize: 13.5, color: 'var(--sub)' }}>
                  设置游客首次访问起始页时「快速访问」的初始默认站点与顺序（可拖动排序）
                </span>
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
                  onClick={() => setPickingDefaultQuick(true)}
                >
                  <Plus size={15} />
                  <span>添加初始站点</span>
                </button>
              </div>
              {defaultQuickSites.length === 0 ? (
                <div className="empty-state">暂无默认快速访问站点</div>
              ) : (
                <div className="admin-list">
                  {defaultQuickSites.map((s, idx) => (
                    <div
                      key={s.id}
                      className="admin-row"
                      draggable
                      onDragStart={() => setDragQuickId(s.id)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => handleDropDefaultQuick(s.id)}
                      onDragEnd={() => setDragQuickId(null)}
                      style={{
                        opacity: dragQuickId === s.id ? 0.5 : 1,
                        cursor: 'grab',
                      }}
                    >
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
                      <SiteIcon site={s} />
                      <div className="admin-row-info">
                        <b>
                          {s.name}
                          <span className="cat-pill">{s.category}</span>
                        </b>
                        <small>{s.desc}</small>
                      </div>
                      <div className="admin-row-actions">
                        <button
                          type="button"
                          className="icon-btn"
                          disabled={idx === 0}
                          onClick={() => handleMoveDefaultQuick(idx, -1)}
                          title="上移"
                        >
                          <ArrowUp size={15} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          disabled={idx === defaultQuickSites.length - 1}
                          onClick={() => handleMoveDefaultQuick(idx, 1)}
                          title="下移"
                        >
                          <ArrowDown size={15} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          style={{ color: '#ef4444' }}
                          onClick={() =>
                            persistDefaultQuick(defaultQuickIds.filter((id) => id !== s.id))
                          }
                          title="移除"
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

          {/* 推荐审核 */}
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

          {/* 云端备份 */}
          {tab === 'backup' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="admin-panel">
                <div className="admin-toolbar">
                  <span style={{ fontSize: 14, fontWeight: 600 }}>
                    云端备份任务（支持 Cloudflare R2 / AWS S3 / 兼容存储）
                  </span>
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
                    onClick={() => setEditingBackupTask({})}
                  >
                    <Plus size={15} />
                    <span>新建备份任务</span>
                  </button>
                </div>

                {backupTasks.length === 0 ? (
                  <div className="empty-state">暂无云端备份任务，点击右上角「新建备份任务」开始配置</div>
                ) : (
                  <div className="admin-list">
                    {backupTasks.map((t) => (
                      <div key={t.id} className="admin-row">
                        <div className="admin-row-info">
                          <b>
                            {t.name}
                            <span className="cat-pill">{t.provider.toUpperCase()}</span>
                            <span className="cat-pill">
                              {t.enabled && t.schedule !== 'manual' ? `自动 (${t.schedule})` : '仅手动'}
                            </span>
                            {t.lastStatus && (
                              <span
                                className="cat-pill"
                                style={
                                  t.lastStatus === 'failed'
                                    ? { background: '#fee2e2', color: '#dc2626' }
                                    : undefined
                                }
                              >
                                {t.lastStatus === 'success' ? '上次成功' : '上次失败'}
                              </span>
                            )}
                          </b>
                          <small>
                            Bucket: {t.bucket} · 路径: {t.prefix || '/'} · 保留 {t.retainCount} 份
                            {t.lastRunAt ? ` · 上次执行: ${new Date(t.lastRunAt).toLocaleString('zh-CN')}` : ''}
                            {getNextBackupTimeText(t) ? ` · 下次执行: ${getNextBackupTimeText(t)}` : ''}
                          </small>
                        </div>
                        <div className="admin-row-actions">
                          <button
                            type="button"
                            className="icon-btn"
                            disabled={runningBackupId === t.id}
                            onClick={() => handleRunBackupTask(t.id)}
                            title="立即执行备份"
                          >
                            <Play size={15} />
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            onClick={() => setEditingBackupTask(t)}
                            title="编辑任务"
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            style={{ color: '#ef4444' }}
                            onClick={() => handleDeleteBackupTask(t.id)}
                            title="删除任务"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="admin-panel">
                <div className="admin-toolbar">
                  <span style={{ fontSize: 14, fontWeight: 600 }}>
                    备份记录（{backupRecords.length}）
                  </span>
                </div>
                {backupRecords.length === 0 ? (
                  <div className="empty-state">暂无备份记录</div>
                ) : (
                  <div className="admin-list">
                    {backupRecords.map((rec) => (
                      <div key={rec.id} className="admin-row">
                        <div className="admin-row-info">
                          <b>
                            {rec.taskName}
                            <span
                              className="cat-pill"
                              style={
                                rec.status === 'failed'
                                  ? { background: '#fee2e2', color: '#dc2626' }
                                  : undefined
                              }
                            >
                              {rec.status === 'success' ? '备份成功' : '备份失败'}
                            </span>
                            <span className="cat-pill">
                              {(rec.size / 1024).toFixed(1)} KB
                            </span>
                          </b>
                          <small>
                            对象路径: {rec.objectKey}
                            {rec.summary
                              ? ` · 包含 ${rec.summary.sites} 站点 / ${rec.summary.categories} 分类 / ${rec.summary.users} 用户`
                              : ''}
                          </small>
                          {rec.error ? (
                            <small style={{ color: '#ef4444' }}>错误: {rec.error}</small>
                          ) : (
                            <small>{new Date(rec.createdAt).toLocaleString('zh-CN')}</small>
                          )}
                        </div>
                        <div className="admin-row-actions">
                          {rec.status === 'success' && (
                            <>
                              <button
                                type="button"
                                className="icon-btn"
                                onClick={() => handleRestoreRecord(rec)}
                                title="从此备份恢复"
                              >
                                <RotateCcw size={15} />
                              </button>
                              <button
                                type="button"
                                className="icon-btn"
                                onClick={() => handleDownloadRecord(rec)}
                                title="下载 JSON 备份"
                              >
                                <Download size={15} />
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            className="icon-btn"
                            style={{ color: '#ef4444' }}
                            onClick={() => handleDeleteRecord(rec.id)}
                            title="删除记录"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 站点设置 */}
          {tab === 'siteConfig' && (
            <div className="admin-panel" style={{ maxWidth: 480 }}>
              <h3 style={{ margin: '0 0 14px', fontSize: 17 }}>网站名称与浏览器标题</h3>
              <form onSubmit={handleUpdateSiteConfig}>
                <div className="field">
                  <label>前台左上角网站名称（同步更新页脚版权名称）</label>
                  <input
                    type="text"
                    placeholder="NavGo"
                    value={siteName}
                    onChange={(e) => setSiteName(e.target.value)}
                    required
                  />
                </div>
                <div className="field">
                  <label>浏览器标签页标题（document.title）</label>
                  <input
                    type="text"
                    placeholder="NavGo · 你的浏览器起始页"
                    value={siteTitle}
                    onChange={(e) => setSiteTitle(e.target.value)}
                    required
                  />
                </div>
                <button type="submit" className="primary-btn">
                  保存站点设置
                </button>
              </form>
            </div>
          )}

          {/* 账号安全 */}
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
        </div>
      </div>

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

      {pickingDefaultQuick && (
        <AdminPickQuickModal
          sites={sites}
          existingIds={defaultQuickIds}
          onPick={handleAddDefaultQuick}
          onClose={() => setPickingDefaultQuick(false)}
        />
      )}

      {userDetail && (
        <UserDetailModal detail={userDetail} onClose={() => setUserDetail(null)} />
      )}

      {editingBackupTask !== null && (
        <BackupTaskModal
          initial={editingBackupTask.id ? editingBackupTask : null}
          onSave={handleSaveBackupTask}
          onClose={() => setEditingBackupTask(null)}
        />
      )}
    </div>
  );
}
