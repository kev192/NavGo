import { useRef, useState } from 'react';
import { X } from 'lucide-react';
import { CATEGORIES } from '../data/sites';

function ModalShell({ title, onClose, children }) {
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
  showClock,
  setShowClock,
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

  return (
    <ModalShell title="偏好设置" onClose={onClose}>
      <div className="field">
        <label htmlFor="theme-select">外观</label>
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

      <label className="check-row">
        <input
          type="checkbox"
          checked={showClock}
          onChange={(e) => setShowClock(e.target.checked)}
        />
        <span>显示日期与时间</span>
      </label>

      <label className="check-row">
        <input
          type="checkbox"
          checked={openNewTab}
          onChange={(e) => setOpenNewTab(e.target.checked)}
        />
        <span>在新标签页打开网站</span>
      </label>

      <button type="button" className="ghost-btn" onClick={onExport} style={{ margin: '6px 0 12px' }}>
        导出收藏
      </button>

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

export function AddShortcutModal({
  title = '添加快速访问',
  categories,
  customCategories = [],
  allowCustomCategory = true,
  onAdd,
  onClose,
}) {
  const defaultCats =
    categories && categories.length > 0
      ? categories
      : CATEGORIES.filter((c) => c !== '全部');
  const mergedOptions = Array.from(new Set([...defaultCats, ...customCategories]));

  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [creatingCat, setCreatingCat] = useState(false);
  const [category, setCategory] = useState(mergedOptions[0] || '工具');
  const [customCatName, setCustomCatName] = useState('');
  const [desc, setDesc] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmedName = name.trim();
    let trimmedUrl = url.trim();
    if (!trimmedName || !trimmedUrl) return;
    if (!/^https?:\/\//i.test(trimmedUrl)) {
      trimmedUrl = `https://${trimmedUrl}`;
    }
    const finalCat = creatingCat ? customCatName.trim() || '自定义' : category;
    const isCustomCategory =
      !defaultCats.includes(finalCat);
    onAdd({
      name: trimmedName,
      url: trimmedUrl,
      category: finalCat,
      isCustomCategory,
      desc: desc.trim() || '自定义收藏网站',
    });
    onClose();
  };

  return (
    <ModalShell title={title} onClose={onClose}>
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
            <label style={{ margin: 0 }}>分类</label>
            {allowCustomCategory && (
              <button
                type="button"
                style={{ fontSize: 12, color: 'var(--blue)', fontWeight: 500 }}
                onClick={() => setCreatingCat((v) => !v)}
              >
                {creatingCat ? '选择已有分类' : '+ 新建私有分类'}
              </button>
            )}
          </div>
          {creatingCat ? (
            <input
              type="text"
              placeholder="输入新分类名称（仅登录后在我的收藏中显示）"
              value={customCatName}
              onChange={(e) => setCustomCatName(e.target.value)}
              required
            />
          ) : (
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              {mergedOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          )}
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
          保存
        </button>
      </form>
    </ModalShell>
  );
}

export function RecommendModal({ onSubmit, onClose }) {
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [category, setCategory] = useState('AI 工具');
  const [reason, setReason] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim() || !url.trim()) return;
    onSubmit({ name: name.trim(), url: url.trim(), category, reason: reason.trim() });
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
        <button type="submit" className="primary-btn">
          提交审核
        </button>
      </form>
    </ModalShell>
  );
}

export function FeedbackModal({ onSubmit, onClose }) {
  const [type, setType] = useState('建议');
  const [content, setContent] = useState('');
  const [fileName, setFileName] = useState('未选择截图（PNG/JPEG/WebP，限 3 MB）');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!content.trim()) return;
    onSubmit({ type, content: content.trim() });
    onClose();
  };

  return (
    <ModalShell title="意见反馈" onClose={onClose}>
      <form onSubmit={handleSubmit}>
        <div className="segmented">
          {['建议', '失效链接', '问题'].map((item) => (
            <button
              key={item}
              type="button"
              className={type === item ? 'on' : ''}
              onClick={() => setType(item)}
            >
              {item}
            </button>
          ))}
        </div>

        <div className="field">
          <label>详细说明</label>
          <textarea
            rows={4}
            placeholder="请描述你遇到的问题或改进建议..."
            value={content}
            onChange={(e) => setContent(e.target.value)}
            required
          />
        </div>

        <div className="field">
          <label>附带截图（可选）</label>
          <div className="file-box">
            <label htmlFor="feedback-img">选择图片</label>
            <span style={{ color: 'var(--sub)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {fileName}
            </span>
            <input
              id="feedback-img"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              style={{ display: 'none' }}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) setFileName(f.name);
              }}
            />
          </div>
        </div>

        <button type="submit" className="primary-btn">
          提交反馈
        </button>
      </form>
    </ModalShell>
  );
}

export function UserLoginModal({ onDemoLogin, onClose, showToast }) {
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
    <ModalShell title="登录 NavGo" onClose={onClose}>
      <p style={{ margin: '0 0 16px', fontSize: 13.5, color: 'var(--sub)' }}>
        收藏随你走，在每台设备接着用。登录后可同步快速访问、我的收藏及个人自定义分类。
      </p>
      <button
        type="button"
        className="login-provider"
        disabled={Boolean(loading)}
        onClick={() => startLogin('github')}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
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
        <img src="/google-color.svg" alt="" style={{ width: 18, height: 18 }} />
        <span>{loading === 'google' ? '正在跳转 Google...' : '使用 Google 登录'}</span>
      </button>
      <p style={{ margin: '10px 0 0', fontSize: 12, color: 'var(--sub)', textAlign: 'center' }}>
        未配置 OAuth 密钥时将自动使用本地云端演示账号同步数据。
      </p>
    </ModalShell>
  );
}

export function SyncMergeModal({ localCount, cloudCount, onMerge, onUseCloud, onClose }) {
  return (
    <ModalShell title="同步云端收藏数据" onClose={onClose}>
      <p style={{ margin: '0 0 16px', fontSize: 14, color: 'var(--sub)', lineHeight: 1.6 }}>
        检测到本地浏览器（{localCount} 项收藏）与云端账号（{cloudCount} 项收藏）均有数据，请选择处理方式：
      </p>
      <button type="button" className="primary-btn" onClick={onMerge} style={{ marginBottom: 10 }}>
        合并本地与云端数据（推荐）
      </button>
      <button type="button" className="ghost-btn" onClick={onUseCloud}>
        仅使用云端数据（覆盖本地）
      </button>
    </ModalShell>
  );
}

export function InfoModal({ type, onClose }) {
  const contentMap = {
    dmca: {
      title: '版权与 DMCA',
      body: 'NavGo 收录的所有第三方网站名称、徽标与链接均归各自权利人所有。若您认为页面中存在侵权或不当链接，请通过右下角意见反馈入口联系我们处理。',
    },
    privacy: {
      title: '隐私政策',
      body: '本导航页优先将您的个人偏好、快速访问与收藏数据保存在本地浏览器（localStorage）中，不会主动收集您的搜索记录或个人身份信息。',
    },
    sponsor: {
      title: '赞助合作',
      body: '欢迎优质效率工具、AI 产品与开发者服务与我们探讨导航收录与合作推广。',
    },
  };
  const info = contentMap[type] || contentMap.dmca;

  return (
    <ModalShell title={info.title} onClose={onClose}>
      <p style={{ margin: '0 0 18px', fontSize: 14, color: 'var(--sub)', lineHeight: 1.7 }}>
        {info.body}
      </p>
      <button type="button" className="primary-btn" onClick={onClose}>
        我知道了
      </button>
    </ModalShell>
  );
}
