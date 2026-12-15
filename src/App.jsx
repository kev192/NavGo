import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  ChevronDown,
  ChevronRight,
  Compass,
  Home,
  MessageSquare,
  Pencil,
  Plus,
  Search,
  Settings,
  SlidersHorizontal,
  Star,
  Sun,
  Moon,
  X,
} from 'lucide-react';
import {
  CATEGORIES,
  DAILY_QUOTES,
  DEFAULT_QUICK_IDS,
  FEATURED_ALL_IDS,
  SEARCH_ENGINES,
  SITES,
} from './data/sites';
import { formatDateLabel, formatTime } from './utils/calendar';
import SiteIcon from './components/SiteIcon';
import EngineIcon from './components/EngineIcon';
import CalendarPanel from './components/CalendarPanel';
import {
  AddShortcutModal,
  AdminLoginModal,
  FeedbackModal,
  InfoModal,
  RecommendModal,
  SettingsModal,
} from './components/Modals';
import AdminPage from './components/AdminPage';

function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function getTodayKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getOrCreateDailyQuoteIdx(date) {
  const todayKey = getTodayKey(date);
  try {
    const saved = JSON.parse(localStorage.getItem('navi_daily_quote') || 'null');
    if (saved && saved.date === todayKey && typeof saved.index === 'number') {
      return saved.index % DAILY_QUOTES.length;
    }
    const prevIdx = saved?.index;
    let nextIdx = Math.floor(Math.random() * DAILY_QUOTES.length);
    if (DAILY_QUOTES.length > 1 && nextIdx === prevIdx) {
      nextIdx = (nextIdx + 1) % DAILY_QUOTES.length;
    }
    localStorage.setItem('navi_daily_quote', JSON.stringify({ date: todayKey, index: nextIdx }));
    return nextIdx;
  } catch {
    return 0;
  }
}

const ADMIN_TOKEN_KEY = 'navi_admin_token';

export default function App() {
  // 视图状态: 'home' | 'explore' | 'favorites' | 'admin'
  const [view, setView] = useState(() =>
    typeof window !== 'undefined' && window.location.pathname === '/admin' ? 'admin' : 'home'
  );
  const [serverSites, setServerSites] = useState(SITES);
  const [serverCategories, setServerCategories] = useState(() =>
    CATEGORIES.filter((c) => c !== '全部')
  );

  // 主题与偏好设置
  const [themeMode, setThemeMode] = useState(() => localStorage.getItem('navi_theme') || 'light');
  const [showClock, setShowClock] = useState(() => readStorage('navi_show_clock', true));
  const [openNewTab, setOpenNewTab] = useState(() => readStorage('navi_new_tab', true));

  // 时间与每日一句（每天 0 点后随机生成）
  const [now, setNow] = useState(() => new Date());
  const [quoteIdx, setQuoteIdx] = useState(() => getOrCreateDailyQuoteIdx(new Date()));
  const [calendarOpen, setCalendarOpen] = useState(false);

  // 搜索状态
  const [engineId, setEngineId] = useState(() => localStorage.getItem('navi_engine') || 'google');
  const [engineMenuOpen, setEngineMenuOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [suggestVisible, setSuggestVisible] = useState(false);

  // 站点、快捷访问、收藏数据
  const [customSites, setCustomSites] = useState(() => readStorage('navi_custom_sites', []));
  const [quickIds, setQuickIds] = useState(() => readStorage('navi_quick_ids', DEFAULT_QUICK_IDS));
  const [favoriteIds, setFavoriteIds] = useState(() => readStorage('navi_favorites', []));
  const [editingQuick, setEditingQuick] = useState(false);

  // 分类与筛选状态
  const [homeCategory, setHomeCategory] = useState('全部');
  const [browseCategory, setBrowseCategory] = useState('全部');
  const [browseTag, setBrowseTag] = useState('');
  const [browseQuery, setBrowseQuery] = useState('');

  // 管理员登录态（默认游客访问） & 弹窗
  const [adminToken, setAdminToken] = useState(() => sessionStorage.getItem(ADMIN_TOKEN_KEY) || '');
  const [modal, setModal] = useState(null); // 'settings' | 'addShortcut' | 'addFavorite' | 'recommend' | 'feedback' | 'adminLogin' | 'dmca' | 'privacy' | 'sponsor'
  const [toast, setToast] = useState('');

  const searchRef = useRef(null);
  const calendarRef = useRef(null);
  const engineRef = useRef(null);

  const allSites = useMemo(() => [...serverSites, ...customSites], [serverSites, customSites]);
  const categories = useMemo(() => ['全部', ...serverCategories], [serverCategories]);

  // 启动或切换视图/登录态时从 Cloudflare Worker /api/sites 拉取最新分类与站点（自动按游客可见性过滤）
  useEffect(() => {
    let active = true;
    const headers = adminToken ? { Authorization: `Bearer ${adminToken}` } : {};
    fetch('/api/sites', { headers })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        if (Array.isArray(data.sites)) {
          setServerSites(data.sites);
        }
        if (Array.isArray(data.categories) && data.categories.length > 0) {
          setServerCategories(data.categories.map((c) => c.name));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [view, adminToken]);

  // 同步主题到 documentElement
  useEffect(() => {
    localStorage.setItem('navi_theme', themeMode);
    const apply = () => {
      const dark =
        themeMode === 'dark' ||
        (themeMode === 'system' &&
          window.matchMedia('(prefers-color-scheme: dark)').matches);
      if (dark) {
        document.documentElement.setAttribute('data-theme', 'dark');
      } else {
        document.documentElement.removeAttribute('data-theme');
      }
    };
    apply();
    if (themeMode === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', apply);
      return () => mq.removeEventListener('change', apply);
    }
  }, [themeMode]);

  // 持久化其他设置
  useEffect(() => {
    localStorage.setItem('navi_show_clock', JSON.stringify(showClock));
  }, [showClock]);

  useEffect(() => {
    localStorage.setItem('navi_new_tab', JSON.stringify(openNewTab));
  }, [openNewTab]);

  useEffect(() => {
    localStorage.setItem('navi_engine', engineId);
  }, [engineId]);

  useEffect(() => {
    localStorage.setItem('navi_quick_ids', JSON.stringify(quickIds));
  }, [quickIds]);

  useEffect(() => {
    localStorage.setItem('navi_favorites', JSON.stringify(favoriteIds));
  }, [favoriteIds]);

  useEffect(() => {
    localStorage.setItem('navi_custom_sites', JSON.stringify(customSites));
  }, [customSites]);

  // 时钟每 15 秒更新，并在跨过 0 点时自动随机刷新每日一句
  useEffect(() => {
    const timer = setInterval(() => {
      const current = new Date();
      setNow((prev) => {
        if (getTodayKey(prev) !== getTodayKey(current)) {
          setQuoteIdx(getOrCreateDailyQuoteIdx(current));
        }
        return current;
      });
    }, 15000);
    return () => clearInterval(timer);
  }, []);

  // 点击外部关闭浮层
  useEffect(() => {
    const onDocClick = (e) => {
      if (calendarRef.current && !calendarRef.current.contains(e.target)) {
        setCalendarOpen(false);
      }
      if (engineRef.current && !engineRef.current.contains(e.target)) {
        setEngineMenuOpen(false);
      }
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setSuggestVisible(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? '' : prev));
    }, 2400);
  };

  const isDarkActive =
    themeMode === 'dark' ||
    (themeMode === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  const toggleTheme = () => {
    setThemeMode(isDarkActive ? 'light' : 'dark');
  };

  const nextQuote = () => {
    setQuoteIdx((prev) => {
      const next = (prev + 1) % DAILY_QUOTES.length;
      try {
        localStorage.setItem(
          'navi_daily_quote',
          JSON.stringify({ date: getTodayKey(now), index: next })
        );
      } catch {}
      return next;
    });
  };

  const currentEngine =
    SEARCH_ENGINES.find((e) => e.id === engineId) || SEARCH_ENGINES[0];

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    if (/^https?:\/\//i.test(q) || /^[a-z0-9-]+(\.[a-z]{2,})+(\/.*)?$/i.test(q)) {
      const targetUrl = /^https?:\/\//i.test(q) ? q : `https://${q}`;
      window.open(targetUrl, openNewTab ? '_blank' : '_self', 'noopener,noreferrer');
      return;
    }
    const url = `${currentEngine.url}${encodeURIComponent(q)}`;
    window.open(url, openNewTab ? '_blank' : '_self', 'noopener,noreferrer');
  };

  // 搜索框站内联想
  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return allSites
      .filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.url.toLowerCase().includes(q) ||
          s.desc.toLowerCase().includes(q) ||
          s.tags?.some((t) => t.toLowerCase().includes(q))
      )
      .slice(0, 6);
  }, [query, allSites]);

  // 快速访问列表
  const quickSites = useMemo(
    () => quickIds.map((id) => allSites.find((s) => s.id === id)).filter(Boolean),
    [quickIds, allSites]
  );

  // 首页精选网站列表
  const homeFeaturedSites = useMemo(() => {
    if (homeCategory === '全部') {
      return FEATURED_ALL_IDS.map((id) => allSites.find((s) => s.id === id)).filter(Boolean);
    }
    return allSites.filter((s) => s.category === homeCategory).slice(0, 8);
  }, [homeCategory, allSites]);

  // 探索/我的收藏 列表计算
  const browseSourceSites = useMemo(() => {
    if (view === 'favorites') {
      return allSites.filter((s) => favoriteIds.includes(s.id));
    }
    return allSites;
  }, [view, allSites, favoriteIds]);

  const browseCategorySites = useMemo(() => {
    if (browseCategory === '全部') return browseSourceSites;
    return browseSourceSites.filter((s) => s.category === browseCategory);
  }, [browseSourceSites, browseCategory]);

  const availableTags = useMemo(() => {
    const set = new Set();
    browseCategorySites.forEach((s) => {
      s.tags?.forEach((t) => set.add(t));
    });
    return Array.from(set);
  }, [browseCategorySites]);

  const filteredBrowseSites = useMemo(() => {
    let list = browseCategorySites;
    if (browseTag) {
      list = list.filter((s) => s.tags?.includes(browseTag));
    }
    const q = browseQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.url.toLowerCase().includes(q) ||
          s.desc.toLowerCase().includes(q) ||
          s.tags?.some((t) => t.toLowerCase().includes(q))
      );
    }
    return list;
  }, [browseCategorySites, browseTag, browseQuery]);

  const toggleFavorite = (id) => {
    setFavoriteIds((prev) => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter((item) => item !== id) : [...prev, id];
      showToast(exists ? '已取消收藏' : '已添加到我的收藏');
      return next;
    });
  };

  const handleAddShortcut = (payload) => {
    const id = `custom-${Date.now()}`;
    const newSite = {
      id,
      name: payload.name,
      desc: payload.desc,
      url: payload.url,
      category: payload.category,
      tags: [],
      icon: { type: 'favicon' },
    };
    setCustomSites((prev) => [...prev, newSite]);
    setQuickIds((prev) => [...prev, id]);
    showToast(`已添加「${payload.name}」到快速访问`);
  };

  const handleAddFavorite = (payload) => {
    const id = `fav-${Date.now()}`;
    const newSite = {
      id,
      name: payload.name,
      desc: payload.desc,
      url: payload.url,
      category: payload.category,
      tags: [],
      icon: { type: 'favicon' },
    };
    setCustomSites((prev) => [...prev, newSite]);
    setFavoriteIds((prev) => [id, ...prev]);
    showToast(`已添加「${payload.name}」到我的收藏`);
  };

  const handleAdminLoginSuccess = (token) => {
    sessionStorage.setItem(ADMIN_TOKEN_KEY, token);
    setAdminToken(token);
  };

  const handleAdminLogout = () => {
    sessionStorage.removeItem(ADMIN_TOKEN_KEY);
    setAdminToken('');
    showToast('已退出管理员模式');
  };

  const removeShortcut = (id) => {
    setQuickIds((prev) => prev.filter((item) => item !== id));
    showToast('已从快速访问移除');
  };

  const handleExportFavorites = () => {
    const data = {
      exportedAt: new Date().toISOString(),
      favorites: favoriteIds,
      quickIds,
      customSites,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'navi-favorites.json';
    a.click();
    URL.revokeObjectURL(url);
    showToast('收藏数据已导出');
  };

  const handleImportFavorites = (file) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        if (Array.isArray(parsed.favorites)) setFavoriteIds(parsed.favorites);
        if (Array.isArray(parsed.quickIds)) setQuickIds(parsed.quickIds);
        if (Array.isArray(parsed.customSites)) setCustomSites(parsed.customSites);
        showToast('收藏数据已成功导入');
      } catch {
        showToast('JSON 文件格式无效');
      }
    };
    reader.readAsText(file);
  };

  const linkTarget = openNewTab ? '_blank' : '_self';

  const switchView = (nextView, category = '全部') => {
    setView(nextView);
    setBrowseCategory(category);
    setBrowseTag('');
    setBrowseQuery('');
    const targetPath = nextView === 'admin' ? '/admin' : '/';
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    const onPop = () => {
      setView(window.location.pathname === '/admin' ? 'admin' : 'home');
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  return (
    <div className="app-shell">
      {/* 顶部山景氛围背景 */}
      <div
        className={`land${view !== 'home' ? ' compact' : ''}`}
        style={{ backgroundImage: 'url(/dawn.webp)' }}
      />

      {/* 顶部导航栏 */}
      <header className="topbar">
        <a
          href="#home"
          className="brand"
          onClick={(e) => {
            e.preventDefault();
            switchView('home');
          }}
        >
          <img src="/navgo-icon.png" alt="NavGo" style={{ borderRadius: 10 }} />
          <span>NavGo</span>
        </a>

        <nav className="pill-nav" aria-label="主导航">
          <button
            type="button"
            className={view === 'home' ? 'on' : ''}
            onClick={() => switchView('home')}
          >
            <Home size={16} strokeWidth={1.9} />
            <span>起始页</span>
          </button>
          <button
            type="button"
            className={view === 'explore' ? 'on' : ''}
            onClick={() => switchView('explore')}
          >
            <Compass size={16} strokeWidth={1.9} />
            <span>探索</span>
          </button>
          <button
            type="button"
            className={view === 'favorites' ? 'on' : ''}
            onClick={() => switchView('favorites')}
          >
            <Star size={16} strokeWidth={1.9} />
            <span>我的收藏</span>
          </button>
        </nav>

        <div className="actions">
          <button
            type="button"
            className="icon-btn"
            title="推荐网站"
            aria-label="推荐网站"
            onClick={() => setModal('recommend')}
          >
            <Plus size={19} strokeWidth={1.85} />
          </button>
          <button
            type="button"
            className="icon-btn"
            title={isDarkActive ? '切换为浅色' : '切换为深色'}
            aria-label="切换主题"
            onClick={toggleTheme}
          >
            {isDarkActive ? (
              <Moon size={19} strokeWidth={1.85} />
            ) : (
              <Sun size={19} strokeWidth={1.85} />
            )}
          </button>
          <button
            type="button"
            className="icon-btn"
            title="偏好设置"
            aria-label="偏好设置"
            onClick={() => setModal('settings')}
          >
            <SlidersHorizontal size={19} strokeWidth={1.85} />
          </button>
          <button
            type="button"
            className="icon-btn"
            title={adminToken ? '进入管理后台' : '管理员登录'}
            aria-label={adminToken ? '进入管理后台' : '管理员登录'}
            onClick={() => {
              if (adminToken) {
                switchView('admin');
              } else {
                setModal('adminLogin');
              }
            }}
          >
            <Settings size={19} strokeWidth={1.85} />
          </button>
        </div>
      </header>

      {/* 主内容区 */}
      <main className="container">
        {view === 'admin' ? (
          <AdminPage
            token={adminToken}
            onLoginSuccess={handleAdminLoginSuccess}
            onLogout={handleAdminLogout}
            onBackHome={() => switchView('home')}
            showToast={showToast}
          />
        ) : view === 'home' ? (
          <>
            {/* Hero 区域 */}
            <section className={`hero${showClock ? '' : ' no-clock'}`}>
              {showClock && (
                <>
                  <div className="clock">
                    <h1>{formatTime(now)}</h1>
                  </div>
                  <div className="calendar-wrap" ref={calendarRef}>
                    <button
                      type="button"
                      className="calendar-btn"
                      onClick={() => setCalendarOpen((v) => !v)}
                    >
                      <Calendar size={15} strokeWidth={1.85} />
                      <span>{formatDateLabel(now)}</span>
                      <ChevronDown size={15} strokeWidth={1.85} />
                    </button>
                    {calendarOpen && (
                      <CalendarPanel today={now} onClose={() => setCalendarOpen(false)} />
                    )}
                  </div>
                  <div>
                    <button type="button" className="daily-line" onClick={nextQuote}>
                      {DAILY_QUOTES[quoteIdx]}
                    </button>
                  </div>
                </>
              )}

              {/* 搜索框 */}
              <div className="search-wrap" ref={searchRef}>
                <form className="search" onSubmit={handleSearchSubmit}>
                  <div className="engine-wrap" ref={engineRef}>
                    <button
                      type="button"
                      className="engine-btn"
                      aria-label="切换搜索引擎"
                      onClick={() => setEngineMenuOpen((v) => !v)}
                    >
                      <EngineIcon id={currentEngine.id} size={20} />
                      <ChevronDown size={14} strokeWidth={2} />
                    </button>

                    {engineMenuOpen && (
                      <div className="engine-menu">
                        {SEARCH_ENGINES.map((eng) => (
                          <button
                            key={eng.id}
                            type="button"
                            className={eng.id === engineId ? 'on' : ''}
                            onClick={() => {
                              setEngineId(eng.id);
                              setEngineMenuOpen(false);
                            }}
                          >
                            <EngineIcon id={eng.id} size={18} />
                            <span>{eng.name}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <input
                    type="text"
                    placeholder="搜索网页或输入网址"
                    value={query}
                    onFocus={() => setSuggestVisible(true)}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setSuggestVisible(true);
                    }}
                  />

                  <button type="submit" className="search-submit" aria-label="搜索">
                    <Search size={21} strokeWidth={1.9} />
                  </button>
                </form>

                {suggestVisible && suggestions.length > 0 && (
                  <div className="suggest">
                    {suggestions.map((site) => (
                      <a
                        key={site.id}
                        href={site.url}
                        target={linkTarget}
                        rel="noopener noreferrer"
                        className="suggest-item"
                        onClick={() => setSuggestVisible(false)}
                      >
                        <SiteIcon site={site} />
                        <div className="s-meta">
                          <b>{site.name}</b>
                          <small>{site.desc}</small>
                        </div>
                      </a>
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* 快速访问 */}
            <section className="shortcuts">
              <div className="row">
                <h2>快速访问</h2>
                <button
                  type="button"
                  className="row-action"
                  onClick={() => setEditingQuick((v) => !v)}
                >
                  <Pencil size={14} strokeWidth={1.9} />
                  <span>{editingQuick ? '完成' : '编辑'}</span>
                </button>
              </div>

              <div className="shortcuts-grid">
                {quickSites.map((site) => (
                  <div key={site.id} style={{ position: 'relative' }}>
                    {editingQuick && (
                      <button
                        type="button"
                        className="shortcut-del"
                        aria-label={`移除 ${site.name}`}
                        onClick={() => removeShortcut(site.id)}
                      >
                        <X size={13} />
                      </button>
                    )}
                    <a
                      href={site.url}
                      target={linkTarget}
                      rel="noopener noreferrer"
                      className="shortcut-item"
                    >
                      <SiteIcon site={site} />
                      <span className="title">{site.name}</span>
                    </a>
                  </div>
                ))}

                <button
                  type="button"
                  className="shortcut-item shortcut-add"
                  onClick={() => setModal('addShortcut')}
                >
                  <span className="add-box">
                    <Plus size={22} strokeWidth={1.8} />
                  </span>
                  <span className="title">添加</span>
                </button>
              </div>
            </section>

            {/* 精选网站 */}
            <section className="directory">
              <div className="row">
                <h2>精选网站</h2>
                <div className="chips" role="tablist" aria-label="精选网站分类">
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      role="tab"
                      aria-selected={homeCategory === cat}
                      className={homeCategory === cat ? 'on' : ''}
                      onClick={() => setHomeCategory(cat)}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className="row-action"
                  onClick={() => switchView('explore', homeCategory)}
                >
                  <span>查看全部</span>
                  <ChevronRight size={15} />
                </button>
              </div>

              <div className="cards">
                {homeFeaturedSites.map((site) => {
                  const starred = favoriteIds.includes(site.id);
                  return (
                    <article key={site.id} className="card">
                      <a
                        href={site.url}
                        target={linkTarget}
                        rel="noopener noreferrer"
                        className="card-link"
                      >
                        <SiteIcon site={site} />
                        <div className="card-info">
                          <b>{site.name}</b>
                          <small>{site.desc}</small>
                        </div>
                      </a>
                      <button
                        type="button"
                        className={`star-btn${starred ? ' gold' : ''}`}
                        aria-label={starred ? '取消收藏' : '收藏'}
                        onClick={() => toggleFavorite(site.id)}
                      >
                        <Star size={16} strokeWidth={1.8} />
                      </button>
                    </article>
                  );
                })}
              </div>
            </section>
          </>
        ) : (
          /* 探索 & 我的收藏 子视图 */
          <>
            <div className="inner">
              <h1>{view === 'explore' ? '探索' : '我的收藏'}</h1>
              <div className="inner-search">
                <input
                  type="text"
                  placeholder="搜索名称、网址或标签"
                  value={browseQuery}
                  onChange={(e) => setBrowseQuery(e.target.value)}
                />
                {browseQuery ? (
                  <button
                    type="button"
                    aria-label="清空"
                    onClick={() => setBrowseQuery('')}
                    style={{ color: 'var(--sub)' }}
                  >
                    <X size={16} />
                  </button>
                ) : (
                  <Search size={18} style={{ color: 'var(--sub)' }} />
                )}
              </div>
            </div>

            <div className="browse">
              <div className="browse-head">
                <h2>网站分类</h2>
                {view === 'explore' ? (
                  <button
                    type="button"
                    className="row-action"
                    onClick={() => setModal('recommend')}
                  >
                    <span>推荐网站</span>
                    <Plus size={14} />
                  </button>
                ) : (
                  <button
                    type="button"
                    className="row-action"
                    onClick={() => setModal('addFavorite')}
                  >
                    <span>添加收藏</span>
                    <Plus size={14} />
                  </button>
                )}
              </div>

              <div className="content">
                <aside aria-label="分类筛选">
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      className={browseCategory === cat ? 'on' : ''}
                      onClick={() => {
                        setBrowseCategory(cat);
                        setBrowseTag('');
                      }}
                    >
                      {cat}
                    </button>
                  ))}
                </aside>

                <div className="browse-main">
                  {availableTags.length > 0 && (
                    <div className="tags">
                      {availableTags.map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          className={browseTag === tag ? 'on' : ''}
                          onClick={() => setBrowseTag((prev) => (prev === tag ? '' : tag))}
                        >
                          # {tag}
                        </button>
                      ))}
                    </div>
                  )}

                  {filteredBrowseSites.length > 0 ? (
                    <div className="cards">
                      {filteredBrowseSites.map((site) => {
                        const starred = favoriteIds.includes(site.id);
                        return (
                          <article key={site.id} className="card">
                            <a
                              href={site.url}
                              target={linkTarget}
                              rel="noopener noreferrer"
                              className="card-link"
                            >
                              <SiteIcon site={site} />
                              <div className="card-info">
                                <b>{site.name}</b>
                                <small>{site.desc}</small>
                              </div>
                            </a>
                            <button
                              type="button"
                              className={`star-btn${starred ? ' gold' : ''}`}
                              aria-label={starred ? '取消收藏' : '收藏'}
                              onClick={() => toggleFavorite(site.id)}
                            >
                              <Star size={16} strokeWidth={1.8} />
                            </button>
                          </article>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="empty-state">
                      <Star size={28} style={{ opacity: 0.45 }} />
                      <p>
                        {view === 'favorites'
                          ? '你还没有收藏任何网站，点击卡片右上角的星标即可加入收藏。'
                          : '没有找到匹配的网站，换个关键词或分类试试。'}
                      </p>
                      {view === 'favorites' && (
                        <button
                          type="button"
                          className="primary-btn"
                          style={{ width: 160 }}
                          onClick={() => switchView('explore')}
                        >
                          去探索网站
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </main>

      {/* 页脚 */}
      <footer className="footer">
        <span>© 2026 NavGo</span>
        <button type="button" onClick={() => setModal('dmca')}>
          版权与 DMCA
        </button>
        <button type="button" onClick={() => setModal('privacy')}>
          隐私政策
        </button>
        <button type="button" onClick={() => setModal('sponsor')}>
          赞助合作
        </button>
      </footer>

      {/* 右下角悬浮反馈按钮 */}
      <button
        type="button"
        className="feedback"
        title="意见反馈"
        aria-label="意见反馈"
        onClick={() => setModal('feedback')}
      >
        <MessageSquare size={20} strokeWidth={1.85} />
      </button>

      {/* 弹窗 */}
      {modal === 'settings' && (
        <SettingsModal
          themeMode={themeMode}
          setThemeMode={setThemeMode}
          showClock={showClock}
          setShowClock={setShowClock}
          openNewTab={openNewTab}
          setOpenNewTab={setOpenNewTab}
          onExport={handleExportFavorites}
          onImport={handleImportFavorites}
          onClose={() => setModal(null)}
        />
      )}

      {modal === 'addShortcut' && (
        <AddShortcutModal
          title="添加快速访问"
          categories={serverCategories}
          onAdd={handleAddShortcut}
          onClose={() => setModal(null)}
        />
      )}

      {modal === 'addFavorite' && (
        <AddShortcutModal
          title="添加收藏网站"
          categories={serverCategories}
          onAdd={handleAddFavorite}
          onClose={() => setModal(null)}
        />
      )}

      {modal === 'recommend' && (
        <RecommendModal
          onSubmit={async (payload) => {
            try {
              await fetch('/api/recommend', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
              });
            } catch {}
            showToast('已提交推荐，感谢你的分享！');
          }}
          onClose={() => setModal(null)}
        />
      )}

      {modal === 'feedback' && (
        <FeedbackModal
          onSubmit={async (payload) => {
            try {
              await fetch('/api/feedback', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
              });
            } catch {}
            showToast('感谢反馈，我们已收到你的建议！');
          }}
          onClose={() => setModal(null)}
        />
      )}

      {modal === 'adminLogin' && (
        <AdminLoginModal
          showToast={showToast}
          onSuccess={(token) => {
            handleAdminLoginSuccess(token);
            switchView('admin');
          }}
          onClose={() => setModal(null)}
        />
      )}

      {(modal === 'dmca' || modal === 'privacy' || modal === 'sponsor') && (
        <InfoModal type={modal} onClose={() => setModal(null)} />
      )}

      {/* Toast */}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
