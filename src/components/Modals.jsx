import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Pencil, Search, Trash2, X } from 'lucide-react';
import { CATEGORIES } from '../data/sites';
import SiteIcon from './SiteIcon';
import BrandMark from './BrandMark';
import TurnstileWidget from './TurnstileWidget';

let openModalCount = 0;
let prevBodyOverflow = '';
let prevHtmlOverflow = '';

function useLockBodyScroll() {
  useEffect(() => {
    if (openModalCount === 0) {
      prevBodyOverflow = document.body.style.overflow;
      prevHtmlOverflow = document.documentElement.style.overflow;
      document.body.style.overflow = 'hidden';
      document.documentElement.style.overflow = 'hidden';
    }
    openModalCount += 1;
    return () => {
      openModalCount = Math.max(0, openModalCount - 1);
      if (openModalCount === 0) {
        document.body.style.overflow = prevBodyOverflow;
        document.documentElement.style.overflow = prevHtmlOverflow;
      }
    };
  }, []);
}

function ModalShell({ title, onClose, children }) {
  useLockBodyScroll();
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="modal-head">
          <h3>{title}</h3>
          <button type="button" className="modal-close" onClick={onClose} aria-label="关闭">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function SettingsModal({
  themeMode,
  setThemeMode,
  wallpaperMode,
  setWallpaperMode,
  showClock,
  setShowClock,
  showDate,
  setShowDate,
  showQuote,
  setShowQuote,
  showSearch,
  setShowSearch,
  showQuick,
  setShowQuick,
  showFeatured,
  setShowFeatured,
  openNewTab,
  setOpenNewTab,
  onExport,
  onImport,
  onClose,
}) {
  const [fileName, setFileName] = useState('未选择任何文件');
  const fileRef = useRef(null);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    onImport(file);
  };

  const moduleSwitches = [
    { label: '显示时钟', checked: showClock, onChange: setShowClock },
    { label: '显示日期', checked: showDate, onChange: setShowDate },
    { label: '显示每日一言', checked: showQuote, onChange: setShowQuote },
    { label: '显示搜索栏', checked: showSearch, onChange: setShowSearch },
    { label: '显示快速访问', checked: showQuick, onChange: setShowQuick },
    { label: '显示精选站点', checked: showFeatured, onChange: setShowFeatured },
  ];

  return (
    <ModalShell title="偏好设置" onClose={onClose}>
      <div className="field">
        <label htmlFor="theme-select">外观主题</label>
        <select
          id="theme-select"
          value={themeMode}
          onChange={(e) => setThemeMode(e.target.value)}
        >
          <option value="system">跟随系统</option>
          <option value="light">浅色</option>
          <option value="dark">深色</option>
        </select>
      </div>

      <div className="field">
        <label>壁纸氛围</label>
        <div className="seg-group four">
          {[
            { id: 'dawn', label: '晨曦山峦' },
            { id: 'minimal', label: '云海晨峰' },
            { id: 'starry', label: '暮霞雪峰' },
            { id: 'bing', label: '必应每日' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              className={`seg-btn${wallpaperMode === item.id ? ' on' : ''}`}
              onClick={() => setWallpaperMode(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="field">
        <label>起始页模块显示</label>
        <div className="settings-switch-grid">
          {moduleSwitches.map((item) => (
            <label key={item.label} className="check-row compact">
              <input
                type="checkbox"
                checked={item.checked}
                onChange={(e) => item.onChange(e.target.checked)}
              />
              <span>{item.label}</span>
            </label>
          ))}
        </div>
      </div>

      <label className="check-row">
        <input
          type="checkbox"
          checked={openNewTab}
          onChange={(e) => setOpenNewTab(e.target.checked)}
        />
        <span>在新标签页打开网站</span>
      </label>

      <div className="field" style={{ marginTop: 8 }}>
        <label>导出 JSON 收藏</label>
        <div className="file-box">
          <button
            type="button"
            onClick={onExport}
            style={{ color: 'var(--blue)', fontWeight: 500, flexShrink: 0 }}
          >
            导出文件
          </button>
          <span style={{ color: 'var(--sub)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            备份快速访问与我的收藏
          </span>
        </div>
      </div>

      <div className="field">
        <label>导入 JSON 收藏</label>
        <div className="file-box">
          <label htmlFor="import-json-input">选择文件</label>
          <span style={{ color: 'var(--sub)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {fileName}
          </span>
          <input
            ref={fileRef}
            id="import-json-input"
            type="file"
            accept=".json,application/json"
            style={{ display: 'none' }}
            onChange={handleFileChange}
          />
        </div>
      </div>

      <button type="button" className="primary-btn" onClick={onClose} style={{ marginTop: 6 }}>
        完成
      </button>
    </ModalShell>
  );
}

export function AddFavoriteModal({
  customCategories = [],
  initialSite = null,
  onAdd,
  onClose,
}) {
  const isEdit = Boolean(initialSite);
  const initialCat = initialSite?.category || customCategories[0] || '';
  const hasInitialCat = initialCat && customCategories.includes(initialCat);
  const [name, setName] = useState(initialSite?.name || '');
  const [url, setUrl] = useState(initialSite?.url || '');
  const [creatingCat, setCreatingCat] = useState(
    isEdit ? !hasInitialCat : customCategories.length === 0
  );
  const [category, setCategory] = useState(hasInitialCat ? initialCat : customCategories[0] || '');
  const [customCatName, setCustomCatName] = useState(hasInitialCat ? '' : initialCat);
  const [tagsInput, setTagsInput] = useState(
    Array.isArray(initialSite?.tags) ? initialSite.tags.join(', ') : ''
  );
  const [desc, setDesc] = useState(initialSite?.desc || '');

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmedName = name.trim();
    let trimmedUrl = url.trim();
    if (!trimmedName || !trimmedUrl) return;
    if (!/^https?:\/\//i.test(trimmedUrl)) {
      trimmedUrl = `https://${trimmedUrl}`;
    }
    const finalCat = (creatingCat ? customCatName : category).trim() || '我的收藏';
    const tags = tagsInput
      .split(/[,，\s]+/)
      .map((t) => t.trim())
      .filter(Boolean);

    onAdd({
      name: trimmedName,
      url: trimmedUrl,
      category: finalCat,
      tags,
      desc: desc.trim() || '个人收藏网站',
    });
    onClose();
  };

  return (
    <ModalShell title={isEdit ? '编辑收藏网站' : '添加收藏网站'} onClose={onClose}>
      <form onSubmit={handleSubmit}>
        <div className="field">
          <label>网站名称</label>
          <input
            type="text"
            placeholder="例如：GitHub"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>
        <div className="field">
          <label>网站地址</label>
          <input
            type="text"
            placeholder="https://example.com"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            required
          />
        </div>
        <div className="field">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <label style={{ margin: 0 }}>自建分类</label>
            {customCategories.length > 0 && (
              <button
                type="button"
                style={{ fontSize: 12, color: 'var(--blue)', fontWeight: 500 }}
                onClick={() => setCreatingCat((v) => !v)}
              >
                {creatingCat ? '选择已有自建分类' : '+ 新建分类'}
              </button>
            )}
          </div>
          {creatingCat || customCategories.length === 0 ? (
            <input
              type="text"
              placeholder="输入分类名称（例如：常用工具）"
              value={customCatName}
              onChange={(e) => setCustomCatName(e.target.value)}
              required
            />
          ) : (
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              {customCategories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          )}
        </div>
        <div className="field">
          <label>标签（逗号或空格分隔，可选）</label>
          <input
            type="text"
            placeholder="例如：AI, 写作"
            value={tagsInput}
            onChange={(e) => setTagsInput(e.target.value)}
          />
        </div>
        <div className="field">
          <label>简介（可选）</label>
          <input
            type="text"
            placeholder="一句话描述该网站"
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
          />
        </div>
        <button type="submit" className="primary-btn">
          {isEdit ? '保存修改' : '保存到我的收藏'}
        </button>
      </form>
    </ModalShell>
  );
}

export function QuickAccessPickerModal({
  title = '添加快速访问',
  exploreSites = [],
  exploreCategories = [],
  favoriteSites = [],
  favoriteCategories = [],
  existingQuickIds = [],
  onSelect,
  onClose,
}) {
  const [source, setSource] = useState('explore'); // 'explore' | 'favorites'
  const [cat, setCat] = useState('全部');
  const [kw, setKw] = useState('');

  const curSites = source === 'explore' ? exploreSites : favoriteSites;
  const curCats =
    source === 'explore'
      ? ['全部', ...exploreCategories]
      : ['全部', ...favoriteCategories];

  const filtered = curSites.filter((s) => {
    if (cat !== '全部' && s.category !== cat) return false;
    if (kw.trim()) {
      const q = kw.trim().toLowerCase();
      return (
        s.name.toLowerCase().includes(q) ||
        s.url.toLowerCase().includes(q) ||
        s.desc?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button type="button" className="modal-close" onClick={onClose} aria-label="关闭">
            <X size={18} />
          </button>
        </div>

        <div className="segmented" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <button
            type="button"
            className={source === 'explore' ? 'on' : ''}
            onClick={() => {
              setSource('explore');
              setCat('全部');
            }}
          >
            从「探索」选择 ({exploreSites.length})
          </button>
          <button
            type="button"
            className={source === 'favorites' ? 'on' : ''}
            onClick={() => {
              setSource('favorites');
              setCat('全部');
            }}
          >
            从「我的收藏」选择 ({favoriteSites.length})
          </button>
        </div>

        <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
          <div className="inner-search" style={{ flex: 1, height: 38, padding: '0 12px' }}>
            <Search size={15} style={{ color: 'var(--sub)' }} />
            <input
              type="text"
              placeholder="搜索网站名称或网址"
              value={kw}
              onChange={(e) => setKw(e.target.value)}
            />
          </div>
          <select
            value={cat}
            onChange={(e) => setCat(e.target.value)}
            className="admin-select"
            style={{ height: 38 }}
          >
            {curCats.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="admin-list" style={{ maxHeight: 340, overflowY: 'auto' }}>
          {filtered.length === 0 ? (
            <div className="empty-state" style={{ padding: '28px 16px' }}>
              {source === 'favorites' && favoriteSites.length === 0
                ? '「我的收藏」暂无网站，请先去添加或收藏网站。'
                : '没有匹配的网站'}
            </div>
          ) : (
            filtered.map((site) => {
              const alreadyAdded = existingQuickIds.includes(site.id);
              return (
                <button
                  key={site.id}
                  type="button"
                  className="admin-row"
                  style={{ width: '100%', textAlign: 'left', cursor: 'pointer' }}
                  onClick={() => {
                    onSelect(site);
                    onClose();
                  }}
                >
                  <SiteIcon site={site} />
                  <div className="admin-row-info">
                    <b>
                      {site.name}
                      <span className="cat-pill">{site.category}</span>
                      {alreadyAdded && <span className="cat-pill">已在快捷栏</span>}
                    </b>
                    <small>{site.desc}</small>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

export function RecommendModal({ turnstileSiteKey = '', onSubmit, onClose }) {
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [category, setCategory] = useState('AI 工具');
  const [reason, setReason] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [tsError, setTsError] = useState('');
  const [tsResetKey, setTsResetKey] = useState(0);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim() || !url.trim()) return;
    if (turnstileSiteKey && !turnstileToken) {
      setTsError('请先完成上方人机验证后再提交');
      return;
    }
    onSubmit({
      name: name.trim(),
      url: url.trim(),
      category,
      reason: reason.trim(),
      turnstileToken,
    });
    onClose();
  };

  return (
    <ModalShell title="推荐网站" onClose={onClose}>
      <form onSubmit={handleSubmit}>
        <div className="field">
          <label>网站名称</label>
          <input
            type="text"
            placeholder="输入网站名称"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>
        <div className="field">
          <label>网站地址</label>
          <input
            type="url"
            placeholder="https://"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            required
          />
        </div>
        <div className="field">
          <label>所属分类</label>
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            {CATEGORIES.filter((c) => c !== '全部').map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label>推荐理由</label>
          <textarea
            rows={3}
            placeholder="简述推荐原因或适用场景"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </div>
        <TurnstileWidget
          siteKey={turnstileSiteKey}
          onVerify={(tk) => {
            setTurnstileToken(tk);
            if (tk) setTsError('');
          }}
          onError={(msg) => {
            if (msg) {
              setTsError(msg);
              setTsResetKey((k) => k + 1);
            }
          }}
          resetKey={tsResetKey}
        />
        {tsError && (
          <p style={{ margin: '-4px 0 12px', fontSize: 13, color: '#ef4444', textAlign: 'center' }}>
            {tsError}
          </p>
        )}
        <button type="submit" className="primary-btn">
          提交审核
        </button>
      </form>
    </ModalShell>
  );
}

export function UserLoginModal({ siteName = 'NavGo', onDemoLogin, onClose, showToast }) {
  useLockBodyScroll();
  const [loading, setLoading] = useState('');

  const startLogin = async (provider) => {
    setLoading(provider);
    try {
      const pRes = await fetch('/api/auth/providers');
      const providers = pRes.ok ? await pRes.json() : {};
      if (providers[provider]) {
        window.location.href = `/api/auth/${provider}`;
        return;
      }
      const res = await fetch('/api/auth/demo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || '登录失败');
        return;
      }
      onDemoLogin(data.token, data.user);
      onClose();
    } catch {
      showToast('无法连接 Worker 后端，请使用 npm run cf:dev 启动');
    } finally {
      setLoading('');
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box login-modal-box" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <button
          type="button"
          className="modal-close login-close"
          onClick={onClose}
          aria-label="关闭"
        >
          <X size={18} />
        </button>

        <div className="login-hero">
          <BrandMark alt={siteName} />
          <h3>登录 {siteName}</h3>
          <p>收藏随你走，在每台设备接着用</p>
        </div>

        <div className="login-providers">
          <button
            type="button"
            className="login-provider"
            disabled={Boolean(loading)}
            onClick={() => startLogin('github')}
          >
            <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
            </svg>
            <span>{loading === 'github' ? '正在跳转 GitHub...' : '使用 GitHub 登录'}</span>
          </button>
          <button
            type="button"
            className="login-provider"
            disabled={Boolean(loading)}
            onClick={() => startLogin('google')}
          >
            <img src="/google-color.svg" alt="" style={{ width: 19, height: 19 }} />
            <span>{loading === 'google' ? '正在跳转 Google...' : '使用 Google 登录'}</span>
          </button>
        </div>

        <p className="login-note">
          登录后可跨设备同步快速访问、我的收藏与自建分类；未登录时，快速访问、我的收藏等个人数据仅保存在当前浏览器本地。
        </p>
      </div>
    </div>
  );
}

export function SyncMergeModal({
  localQuickCount = 0,
  cloudQuickCount = 0,
  localCount = 0,
  cloudCount = 0,
  onMerge,
  onUseCloud,
  onClose,
}) {
  return (
    <ModalShell title="同步云端数据" onClose={onClose}>
      <p style={{ margin: '0 0 16px', fontSize: 14, color: 'var(--sub)', lineHeight: 1.6 }}>
        检测到本地浏览器（快速访问 {localQuickCount} 项、我的收藏 {localCount} 项）与云端账号（快速访问 {cloudQuickCount} 项、我的收藏 {cloudCount} 项）均有数据。云端与本地相互隔离，选择「仅使用云端」不会覆盖本地数据：
      </p>
      <button type="button" className="primary-btn" onClick={onMerge} style={{ marginBottom: 10 }}>
        合并本地与云端数据（推荐）
      </button>
      <button type="button" className="ghost-btn" onClick={onUseCloud}>
        仅使用云端数据（保留本地独立）
      </button>
    </ModalShell>
  );
}

export function ManageUserCategoriesModal({
  categories = [],
  onReorder,
  onRename,
  onDelete,
  onClose,
}) {
  const [editingCat, setEditingCat] = useState(null);
  const [editVal, setEditVal] = useState('');
  const [dragCat, setDragCat] = useState(null);

  const move = (idx, delta) => {
    const target = idx + delta;
    if (target < 0 || target >= categories.length) return;
    const next = [...categories];
    const [m] = next.splice(idx, 1);
    next.splice(target, 0, m);
    onReorder(next);
  };

  const handleDrop = (targetCat) => {
    if (!dragCat || dragCat === targetCat) return;
    const from = categories.indexOf(dragCat);
    const to = categories.indexOf(targetCat);
    if (from === -1 || to === -1) return;
    const next = [...categories];
    const [m] = next.splice(from, 1);
    next.splice(to, 0, m);
    setDragCat(null);
    onReorder(next);
  };

  return (
    <ModalShell title="管理自建分类" onClose={onClose}>
      {categories.length === 0 ? (
        <p style={{ margin: '0 0 16px', fontSize: 13.5, color: 'var(--sub)' }}>
          你还没有自建分类，在「添加收藏」时可随时创建。
        </p>
      ) : (
        <div className="admin-list" style={{ maxHeight: 340, overflowY: 'auto', marginBottom: 14 }}>
          {categories.map((cat, idx) => (
            <div
              key={cat}
              className="admin-row"
              draggable={editingCat !== cat}
              onDragStart={() => setDragCat(cat)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => handleDrop(cat)}
              onDragEnd={() => setDragCat(null)}
              style={{
                padding: '9px 12px',
                opacity: dragCat === cat ? 0.5 : 1,
                cursor: editingCat === cat ? 'default' : 'grab',
              }}
            >
              <span style={{ fontSize: 12, color: 'var(--sub)', width: 22 }}>#{idx + 1}</span>
              <div className="admin-row-info">
                {editingCat === cat ? (
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input
                      type="text"
                      value={editVal}
                      onChange={(e) => setEditVal(e.target.value)}
                      style={{
                        flex: 1,
                        padding: '5px 9px',
                        borderRadius: 8,
                        border: '1px solid var(--edge)',
                        background: 'var(--card)',
                        fontSize: 13.5,
                      }}
                    />
                    <button
                      type="button"
                      className="primary-btn"
                      style={{ width: 'auto', height: 30, padding: '0 10px', fontSize: 12.5, borderRadius: 8 }}
                      onClick={() => {
                        const nextName = editVal.trim();
                        if (nextName && nextName !== cat) onRename(cat, nextName);
                        setEditingCat(null);
                      }}
                    >
                      确定
                    </button>
                  </div>
                ) : (
                  <b>{cat}</b>
                )}
              </div>
              {editingCat !== cat && (
                <div className="admin-row-actions">
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ minWidth: 30, height: 30 }}
                    disabled={idx === 0}
                    onClick={() => move(idx, -1)}
                    title="上移"
                  >
                    <ArrowUp size={14} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ minWidth: 30, height: 30 }}
                    disabled={idx === categories.length - 1}
                    onClick={() => move(idx, 1)}
                    title="下移"
                  >
                    <ArrowDown size={14} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ minWidth: 30, height: 30 }}
                    onClick={() => {
                      setEditingCat(cat);
                      setEditVal(cat);
                    }}
                    title="重命名"
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ minWidth: 30, height: 30, color: '#ef4444' }}
                    onClick={() => {
                      if (window.confirm(`确定删除自建分类「${cat}」吗？（该分类下的收藏将归入「默认收藏」）`)) {
                        onDelete(cat);
                      }
                    }}
                    title="删除分类"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      <button type="button" className="primary-btn" onClick={onClose}>
        完成
      </button>
    </ModalShell>
  );
}

export function LogoutConfirmModal({ user, onConfirm, onClose }) {
  if (!user) return null;
  const providerLabel = user.provider === 'google' ? 'Google' : 'GitHub';
  return (
    <ModalShell title="退出登录" onClose={onClose}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
        {user.avatar ? (
          <img
            src={user.avatar}
            alt=""
            style={{ width: 40, height: 40, borderRadius: '50%', objectFit: 'cover' }}
          />
        ) : null}
        <div>
          <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--ink)' }}>{user.name}</div>
          <div style={{ fontSize: 12.5, color: 'var(--sub)' }}>已通过 {providerLabel} 登录</div>
        </div>
      </div>
      <p style={{ margin: '0 0 18px', fontSize: 13.5, color: 'var(--sub)', lineHeight: 1.65 }}>
        确定退出当前账号吗？退出后将切回当前浏览器的本地数据，云端账号数据会安全保留，互不覆盖。
      </p>
      <div style={{ display: 'flex', gap: 10 }}>
        <button
          type="button"
          className="ghost-btn"
          style={{ border: '1px solid var(--edge)' }}
          onClick={onClose}
        >
          取消
        </button>
        <button
          type="button"
          className="primary-btn"
          style={{ background: '#ef4444' }}
          onClick={() => {
            onConfirm();
            onClose();
          }}
        >
          确认退出
        </button>
      </div>
    </ModalShell>
  );
}

export function UnstarConfirmModal({ site, onConfirm, onClose }) {
  if (!site) return null;
  return (
    <ModalShell title="取消收藏" onClose={onClose}>
      <p style={{ margin: '0 0 18px', fontSize: 14, color: 'var(--sub)', lineHeight: 1.65 }}>
        确定要取消收藏「<b style={{ color: 'var(--ink)' }}>{site.name}</b>」吗？取消收藏后将会从「我的收藏」页面删除。
      </p>
      <div style={{ display: 'flex', gap: 10 }}>
        <button
          type="button"
          className="ghost-btn"
          style={{ border: '1px solid var(--edge)' }}
          onClick={onClose}
        >
          再想想
        </button>
        <button
          type="button"
          className="primary-btn"
          style={{ background: '#ef4444' }}
          onClick={() => {
            onConfirm(site.id);
            onClose();
          }}
        >
          确认取消收藏
        </button>
      </div>
    </ModalShell>
  );
}

export function InfoModal({ type, onClose }) {
  const contentMap = {
    dmca: {
      title: '版权声明',
      body: 'NavGo 收录的所有第三方网站名称、徽标与链接均归各自权利人所有。若您认为页面中存在侵权或不当链接，请发送邮件至站长邮箱联系我们处理。',
      showEmail: true,
    },
    privacy: {
      title: '隐私政策',
      body: '本导航页优先将您的个人偏好与快速访问保存在本地浏览器（localStorage）中；仅在您主动登录 GitHub / Google 账号后，将个人收藏与快速访问加密同步至云端。',
      showEmail: false,
    },
    sponsor: {
      title: '赞助合作',
      body: '欢迎优质效率工具、AI 产品与开发者服务与我们探讨导航收录与合作推广。',
      showEmail: true,
    },
  };
  const info = contentMap[type] || contentMap.dmca;

  return (
    <ModalShell title={info.title} onClose={onClose}>
      <p style={{ margin: '0 0 14px', fontSize: 14, color: 'var(--sub)', lineHeight: 1.7 }}>
        {info.body}
      </p>
      {info.showEmail && (
        <p style={{ margin: '0 0 18px', fontSize: 14, color: 'var(--ink)' }}>
          站长联系邮箱：
          <a
            href="mailto:hello@678345.xyz"
            style={{ color: 'var(--blue)', fontWeight: 500, textDecoration: 'underline' }}
          >
            hello@678345.xyz
          </a>
        </p>
      )}
      <button type="button" className="primary-btn" onClick={onClose}>
        我知道了
      </button>
    </ModalShell>
  );
}
