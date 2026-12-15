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
  onAdd,
  onClose,
}) {
  const catOptions = (categories && categories.length > 0
    ? categories
    : CATEGORIES.filter((c) => c !== '全部'));
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [category, setCategory] = useState(catOptions[0] || '工具');
  const [desc, setDesc] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmedName = name.trim();
    let trimmedUrl = url.trim();
    if (!trimmedName || !trimmedUrl) return;
    if (!/^https?:\/\//i.test(trimmedUrl)) {
      trimmedUrl = `https://${trimmedUrl}`;
    }
    onAdd({
      name: trimmedName,
      url: trimmedUrl,
      category,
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
          <label>分类</label>
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            {catOptions.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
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

export function AdminLoginModal({ onSuccess, onClose, showToast }) {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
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
      onSuccess(data.token, data.username);
      onClose();
    } catch {
      showToast('无法连接 Worker 后端，请使用 npm run cf:dev 启动');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ModalShell title="管理员登录" onClose={onClose}>
      <p style={{ margin: '0 0 16px', fontSize: 13.5, color: 'var(--sub)' }}>
        当前为游客访问模式。登录管理员账号后可进入管理后台，并查看仅管理员可见的分类与站点。
      </p>
      <form onSubmit={handleSubmit}>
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
            placeholder="请输入密码（默认 admin123）"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>
        <button type="submit" className="primary-btn" disabled={loading}>
          {loading ? '登录中...' : '登录并进入后台'}
        </button>
      </form>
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
