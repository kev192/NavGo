import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  Calendar,
  ChevronDown,
  ChevronRight,
  Compass,
  FolderCog,
  Home,
  LogOut,
  Monitor,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Star,
  Sun,
  Moon,
  User,
  X,
} from 'lucide-react';
import {
  CATEGORIES,
  DAILY_QUOTES,
  DEFAULT_QUICK_IDS,
  SEARCH_ENGINES,
  SITES,
} from './data/sites';
import { formatDateLabel, formatTime } from './utils/calendar';
import SiteIcon from './components/SiteIcon';
import EngineIcon from './components/EngineIcon';
import CalendarPanel from './components/CalendarPanel';
import {
  AddFavoriteModal,
  InfoModal,
  ManageUserCategoriesModal,
  QuickAccessPickerModal,
  RecommendModal,
  SettingsModal,
  SyncMergeModal,
  UnstarConfirmModal,
  UserLoginModal,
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
const USER_TOKEN_KEY = 'navi_user_token';
const LOCAL_QUICK_KEY = 'navi_quick_ids_local';
const SYNCED_USERS_KEY = 'navi_synced_users_v2';

function getUserSyncChoice(userId) {
  try {
    const map = JSON.parse(localStorage.getItem(SYNCED_USERS_KEY) || '{}');
    return map && typeof map === 'object' ? map[userId] || null : null;
  } catch {
    return null;
  }
}

function saveUserSyncChoice(userId, choice) {
  try {
    const map = JSON.parse(localStorage.getItem(SYNCED_USERS_KEY) || '{}');
    const next = map && typeof map === 'object' ? { ...map, [userId]: choice } : { [userId]: choice };
    localStorage.setItem(SYNCED_USERS_KEY, JSON.stringify(next));
  } catch {}
}

export default function App() {
  // 视图状态: 'home' | 'explore' | 'favorites' | 'admin'
  const [view, setView] = useState(() =>
    typeof window !== 'undefined' && window.location.pathname === '/admin' ? 'admin' : 'home'
  );
  const [serverSites, setServerSites] = useState(SITES);
  const [serverCategories, setServerCategories] = useState(() =>
    CATEGORIES.filter((c) => c !== '全部')
  );
  const [siteConfig, setSiteConfig] = useState(() => {
    if (typeof window !== 'undefined' && window.__NAVI_SITE_CONFIG__) {
      return window.__NAVI_SITE_CONFIG__;
    }
    return readStorage('navi_site_config', {
      siteName: 'NavGo',
      siteTitle: 'NavGo · 你的浏览器起始页',
    });
  });
  const [turnstileSiteKey, setTurnstileSiteKey] = useState('');
  const [tagsExpanded, setTagsExpanded] = useState(false);
  const [tagsOverflow, setTagsOverflow] = useState(false);

  // 主题与偏好设置
  const [themeMode, setThemeMode] = useState(() => localStorage.getItem('navi_theme') || 'light');
  const [showClock, setShowClock] = useState(() => readStorage('navi_show_clock', true));
  const [openNewTab, setOpenNewTab] = useState(() => readStorage('navi_new_tab', true));

  // 时间、每日一句、滚动状态
  const [now, setNow] = useState(() => new Date());
  const [quoteIdx, setQuoteIdx] = useState(() => getOrCreateDailyQuoteIdx(new Date()));
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [showBackTop, setShowBackTop] = useState(false);

  // 搜索状态
  const [engineId, setEngineId] = useState(() => localStorage.getItem('navi_engine') || 'google');
  const [engineMenuOpen, setEngineMenuOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [suggestVisible, setSuggestVisible] = useState(false);

  // 本地快速访问与云端快速访问严格隔离（绝不用云端覆盖本地）
  const [localQuickIds, setLocalQuickIds] = useState(() => {
    const saved = readStorage(LOCAL_QUICK_KEY, null);
    if (Array.isArray(saved)) return saved;
    const legacy = readStorage('navi_quick_ids', null);
    return Array.isArray(legacy) ? legacy : DEFAULT_QUICK_IDS;
  });
  const [cloudQuickIds, setCloudQuickIds] = useState(null);

  // 我的收藏（未登录默认为空，必须登录使用）
  const [favoriteIds, setFavoriteIds] = useState([]);
  const [customSites, setCustomSites] = useState([]);
  const [customCategories, setCustomCategories] = useState([]);

  const [editingQuick, setEditingQuick] = useState(false);
  const [draggedQuickId, setDraggedQuickId] = useState(null);
  const [draggedFavId, setDraggedFavId] = useState(null);
  const [replacingQuickId, setReplacingQuickId] = useState(null);
  const [unstarTarget, setUnstarTarget] = useState(null);

  // 分类与筛选状态
  const [homeCategory, setHomeCategory] = useState('全部');
  const [browseCategory, setBrowseCategory] = useState('全部');
  const [browseTag, setBrowseTag] = useState('');
  const [browseQuery, setBrowseQuery] = useState('');

  // 普通用户登录态 & 云端合并提示
  const [userToken, setUserToken] = useState(() => localStorage.getItem(USER_TOKEN_KEY) || '');
  const [userProfile, setUserProfile] = useState(null);
  const [pendingCloudData, setPendingCloudData] = useState(null);
  const syncReadyRef = useRef(false);

  // 管理员登录态（独立于普通用户，仅用于 /admin）
  const [adminToken, setAdminToken] = useState(() => sessionStorage.getItem(ADMIN_TOKEN_KEY) || '');
  const [modal, setModal] = useState(null);
  const [toast, setToast] = useState('');

  const searchRef = useRef(null);
  const calendarRef = useRef(null);
  const engineRef = useRef(null);
  const tagsRef = useRef(null);

  // 当前生效的快速访问 ID 列表（登录态用云端，未登录态用本地）
  const activeQuickIds = userProfile ? cloudQuickIds ?? localQuickIds : localQuickIds;

  const allSites = useMemo(() => [...serverSites, ...customSites], [serverSites, customSites]);
  const presetCategories = useMemo(() => ['全部', ...serverCategories], [serverCategories]);

  // 我的收藏页面站点（未登录默认为空白）
  const myFavoriteSites = useMemo(() => {
    if (!userProfile) return [];
    return favoriteIds.map((id) => allSites.find((s) => s.id === id)).filter(Boolean);
  }, [userProfile, favoriteIds, allSites]);

  // 我的收藏页面左侧分类（按用户自建分类顺序 + 收藏站点所属分类）
  const favoritesCategoryNames = useMemo(() => {
    if (!userProfile) return [];
    const fromFavs = myFavoriteSites.map((s) => s.category).filter(Boolean);
    return Array.from(new Set([...customCategories, ...fromFavs]));
  }, [userProfile, customCategories, myFavoriteSites]);

  const favoritesSideCategories = useMemo(
    () => ['全部', ...favoritesCategoryNames],
    [favoritesCategoryNames]
  );

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? '' : prev));
    }, 2400);
  };

  // 拉取后台配置的默认分类、默认站点与默认快速访问
  useEffect(() => {
    let active = true;
    fetch('/api/sites')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        if (Array.isArray(data.sites)) {
          setServerSites(data.sites);
        }
        if (Array.isArray(data.categories) && data.categories.length > 0) {
          setServerCategories(data.categories.map((c) => c.name));
        }
        if (data.siteConfig) {
          const nextCfg = {
            siteName: data.siteConfig.siteName || 'NavGo',
            siteTitle: data.siteConfig.siteTitle || 'NavGo · 你的浏览器起始页',
          };
          setSiteConfig(nextCfg);
          localStorage.setItem('navi_site_config', JSON.stringify(nextCfg));
        }
        if (typeof data.turnstileSiteKey === 'string') {
          setTurnstileSiteKey(data.turnstileSiteKey);
        }
        // 若本地浏览器从未保存过快速访问，使用管理员配置的默认快速访问
        if (
          Array.isArray(data.defaultQuickIds) &&
          !localStorage.getItem(LOCAL_QUICK_KEY) &&
          !localStorage.getItem('navi_quick_ids')
        ) {
          setLocalQuickIds(data.defaultQuickIds);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [view]);

  // 同步浏览器标签页标题
  useEffect(() => {
    if (siteConfig.siteTitle) {
      document.title = siteConfig.siteTitle;
    }
  }, [siteConfig.siteTitle]);

  // 登录用户的自建分类下卡片数量为空时，自动删除该空自建分类
  useEffect(() => {
    if (!userProfile || !syncReadyRef.current || customCategories.length === 0) return;
    const usedCats = new Set(myFavoriteSites.map((s) => s.category));
    const nonEmpty = customCategories.filter((c) => usedCats.has(c));
    if (nonEmpty.length !== customCategories.length) {
      setCustomCategories(nonEmpty);
      if (browseCategory !== '全部' && !nonEmpty.includes(browseCategory)) {
        setBrowseCategory('全部');
      }
    }
  }, [userProfile, customCategories, myFavoriteSites, browseCategory]);

  // 监听滚动显示回到顶部按钮
  useEffect(() => {
    const onScroll = () => {
      setShowBackTop(window.scrollY > 360);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // 接收 OAuth 登录回调 URL hash (#auth_token=...)
  useEffect(() => {
    const hash = window.location.hash || '';
    if (hash.startsWith('#auth_token=')) {
      const tk = decodeURIComponent(hash.slice('#auth_token='.length));
      localStorage.setItem(USER_TOKEN_KEY, tk);
      setUserToken(tk);
      window.history.replaceState({}, '', window.location.pathname + window.location.search);
    } else if (hash.startsWith('#auth_error=')) {
      showToast('第三方登录授权失败，请重试');
      window.history.replaceState({}, '', window.location.pathname + window.location.search);
    }
  }, []);

  // 登录后拉取云端数据：首次登录提示合并还是仅使用云端（绝不覆盖本地），后续直接静默同步云端
  const syncUserOnLogin = async (tk) => {
    try {
      const res = await fetch('/api/user/data', {
        headers: { Authorization: `Bearer ${tk}` },
      });
      if (res.status === 401) {
        localStorage.removeItem(USER_TOKEN_KEY);
        setUserToken('');
        setUserProfile(null);
        return;
      }
      if (!res.ok) return;
      const { user, data: cloudData } = await res.json();
      setUserProfile(user);

      if (!cloudData) {
        // 云端首次无数据，将当前本地快速访问作为云端初始值上传（本地保持独立）
        await fetch('/api/user/data', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${tk}`,
          },
          body: JSON.stringify({
            quickIds: localQuickIds,
            favorites: [],
            customSites: [],
            customCategories: [],
          }),
        });
        setCloudQuickIds(localQuickIds);
        setFavoriteIds([]);
        setCustomSites([]);
        setCustomCategories([]);
        saveUserSyncChoice(user.id, 'cloud');
        syncReadyRef.current = true;
        showToast(`欢迎回来，${user.name}`);
        return;
      }

      const cloudQuick = Array.isArray(cloudData.quickIds) ? cloudData.quickIds : [];
      const cloudFavs = Array.isArray(cloudData.favorites) ? cloudData.favorites : [];
      const cloudCustomSites = Array.isArray(cloudData.customSites) ? cloudData.customSites : [];
      const cloudCustomCats = Array.isArray(cloudData.customCategories)
        ? cloudData.customCategories
        : [];

      const prevChoice = getUserSyncChoice(user.id);
      const quickDiff = JSON.stringify(localQuickIds) !== JSON.stringify(cloudQuick);

      if (!prevChoice && localQuickIds.length > 0 && cloudQuick.length > 0 && quickDiff) {
        setPendingCloudData(cloudData);
        setModal('syncMerge');
      } else {
        setCloudQuickIds(cloudQuick);
        setFavoriteIds(cloudFavs);
        setCustomSites(cloudCustomSites);
        setCustomCategories(cloudCustomCats);
        if (!prevChoice) saveUserSyncChoice(user.id, 'cloud');
        syncReadyRef.current = true;
      }
    } catch {
      // 忽略网络错误
    }
  };

  useEffect(() => {
    if (userToken) {
      syncUserOnLogin(userToken);
    } else {
      syncReadyRef.current = false;
      setUserProfile(null);
      setCloudQuickIds(null);
    }
  }, [userToken]);

  // 本地快速访问持久化（独立保存，绝不被云端覆盖）
  useEffect(() => {
    localStorage.setItem(LOCAL_QUICK_KEY, JSON.stringify(localQuickIds));
  }, [localQuickIds]);

  // 已登录状态下变更云端数据时自动同步到云端（不动 localQuickIds）
  useEffect(() => {
    if (!userToken || !syncReadyRef.current || cloudQuickIds === null) return;
    const timer = setTimeout(() => {
      fetch('/api/user/data', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userToken}`,
        },
        body: JSON.stringify({
          quickIds: cloudQuickIds,
          favorites: favoriteIds,
          customSites,
          customCategories,
        }),
      }).catch(() => {});
    }, 300);
    return () => clearTimeout(timer);
  }, [cloudQuickIds, favoriteIds, customSites, customCategories, userToken]);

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

  const toggleTheme = () => {
    const order = ['light', 'dark', 'system'];
    const labels = {
      light: '已切换为浅色模式',
      dark: '已切换为深色模式',
      system: '已切换为跟随系统（自动）',
    };
    const next = order[(order.indexOf(themeMode) + 1) % order.length];
    setThemeMode(next);
    showToast(labels[next]);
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
    () => activeQuickIds.map((id) => allSites.find((s) => s.id === id)).filter(Boolean),
    [activeQuickIds, allSites]
  );

  // 精选网站 = 探索的只显示 2 行 8 个版本
  const homeFeaturedSites = useMemo(() => {
    const list =
      homeCategory === '全部'
        ? serverSites
        : serverSites.filter((s) => s.category === homeCategory);
    return list.slice(0, 8);
  }, [homeCategory, serverSites]);

  // 探索 / 我的收藏 数据源
  const browseSourceSites = useMemo(() => {
    if (view === 'favorites') {
      return myFavoriteSites;
    }
    return serverSites;
  }, [view, myFavoriteSites, serverSites]);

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

  // 检测桌面端标签是否超过一行宽度
  useEffect(() => {
    const el = tagsRef.current;
    if (!el) {
      setTagsOverflow(false);
      return;
    }
    const check = () => {
      if (tagsExpanded) {
        setTagsOverflow(el.scrollHeight > 44);
      } else {
        setTagsOverflow(el.scrollHeight > el.clientHeight + 2);
      }
    };
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [availableTags, tagsExpanded, view, browseCategory]);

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

  // 更新当前快速访问列表（登录态改云端，未登录态改本地，互不干扰）
  const updateActiveQuickIds = (updater) => {
    if (userProfile) {
      setCloudQuickIds((prev) => {
        const base = prev ?? localQuickIds;
        return typeof updater === 'function' ? updater(base) : updater;
      });
    } else {
      setLocalQuickIds((prev) =>
        typeof updater === 'function' ? updater(prev) : updater
      );
    }
  };

  // 星标收藏/取消收藏（必须登录）
  const toggleFavorite = (site) => {
    if (!userProfile) {
      showToast('请先登录后再收藏网站');
      setModal('userLogin');
      return;
    }
    const id = typeof site === 'string' ? site : site?.id;
    if (!id) return;
    if (favoriteIds.includes(id)) {
      const targetObj =
        typeof site === 'object' ? site : allSites.find((s) => s.id === id) || { id, name: '该网站' };
      setUnstarTarget(targetObj);
      setModal('unstarConfirm');
      return;
    }
    setFavoriteIds((prev) => [id, ...prev]);
    showToast('已添加到我的收藏');
  };

  const confirmUnstar = (id) => {
    setFavoriteIds((prev) => prev.filter((item) => item !== id));
    setUnstarTarget(null);
    showToast('已取消收藏并从我的收藏移除');
  };

  // 我的收藏：用户自建网站、自建分类与标签
  const handleAddFavoriteSite = (payload) => {
    const id = `fav-${Date.now()}`;
    const newSite = {
      id,
      name: payload.name,
      desc: payload.desc,
      url: payload.url,
      category: payload.category,
      tags: payload.tags || [],
      icon: { type: 'favicon' },
    };
    setCustomSites((prev) => [newSite, ...prev]);
    setFavoriteIds((prev) => [id, ...prev]);
    setCustomCategories((prev) =>
      prev.includes(payload.category) ? prev : [...prev, payload.category]
    );
    showToast(`已添加「${payload.name}」到我的收藏`);
  };

  // 我的收藏页面卡片拖动排序
  const handleDropFavoriteReorder = (targetId) => {
    if (!draggedFavId || draggedFavId === targetId) return;
    setFavoriteIds((prev) => {
      const fromIdx = prev.indexOf(draggedFavId);
      const toIdx = prev.indexOf(targetId);
      if (fromIdx === -1 || toIdx === -1) return prev;
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
    setDraggedFavId(null);
    showToast('收藏排序已更新');
  };

  // 用户自建分类排序、重命名与删除
  const handleReorderUserCategories = (nextCats) => {
    setCustomCategories(nextCats);
  };

  const handleRenameUserCategory = (oldName, newName) => {
    setCustomCategories((prev) =>
      Array.from(new Set(prev.map((c) => (c === oldName ? newName : c))))
    );
    setCustomSites((prev) =>
      prev.map((s) => (s.category === oldName ? { ...s, category: newName } : s))
    );
    if (browseCategory === oldName) setBrowseCategory(newName);
    showToast('自建分类已重命名');
  };

  const handleDeleteUserCategory = (catName) => {
    setCustomCategories((prev) => prev.filter((c) => c !== catName));
    setCustomSites((prev) =>
      prev.map((s) => (s.category === catName ? { ...s, category: '默认收藏' } : s))
    );
    if (browseCategory === catName) setBrowseCategory('全部');
    showToast(`已删除分类「${catName}」`);
  };

  // 快速访问选择/替换
  const handlePickQuickSite = (site) => {
    if (replacingQuickId) {
      updateActiveQuickIds((prev) => {
        if (prev.includes(site.id) && site.id !== replacingQuickId) {
          return prev
            .filter((id) => id !== site.id)
            .map((id) => (id === replacingQuickId ? site.id : id));
        }
        return prev.map((id) => (id === replacingQuickId ? site.id : id));
      });
      setReplacingQuickId(null);
      showToast(`已替换为「${site.name}」`);
      return;
    }

    updateActiveQuickIds((prev) => {
      if (prev.includes(site.id)) {
        showToast(`「${site.name}」已在快速访问中`);
        return prev;
      }
      showToast(`已添加「${site.name}」到快速访问`);
      return [...prev, site.id];
    });
  };

  const removeQuickSite = (id) => {
    updateActiveQuickIds((prev) => prev.filter((item) => item !== id));
    showToast('已从快速访问移除');
  };

  const handleDropQuickReorder = (targetId) => {
    if (!draggedQuickId || draggedQuickId === targetId) return;
    updateActiveQuickIds((prev) => {
      const fromIdx = prev.indexOf(draggedQuickId);
      const toIdx = prev.indexOf(targetId);
      if (fromIdx === -1 || toIdx === -1) return prev;
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
    setDraggedQuickId(null);
  };

  // 合并本地与云端快速访问（仅写回云端，不动本地 localQuickIds）
  const handleMergeCloud = async () => {
    if (!pendingCloudData) return;
    const cloudQuick = Array.isArray(pendingCloudData.quickIds) ? pendingCloudData.quickIds : [];
    const cloudFavs = Array.isArray(pendingCloudData.favorites) ? pendingCloudData.favorites : [];
    const cloudCustomSites = Array.isArray(pendingCloudData.customSites)
      ? pendingCloudData.customSites
      : [];
    const cloudCustomCats = Array.isArray(pendingCloudData.customCategories)
      ? pendingCloudData.customCategories
      : [];

    const mergedQuick = Array.from(new Set([...localQuickIds, ...cloudQuick]));
    setCloudQuickIds(mergedQuick);
    setFavoriteIds(cloudFavs);
    setCustomSites(cloudCustomSites);
    setCustomCategories(cloudCustomCats);
    if (userProfile?.id) saveUserSyncChoice(userProfile.id, 'merged');
    setPendingCloudData(null);
    setModal(null);
    syncReadyRef.current = true;

    await fetch('/api/user/data', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userToken}`,
      },
      body: JSON.stringify({
        quickIds: mergedQuick,
        favorites: cloudFavs,
        customSites: cloudCustomSites,
        customCategories: cloudCustomCats,
      }),
    }).catch(() => {});
    showToast('已合并到云端账号（本地数据独立保留）');
  };

  const handleUseCloudOnly = () => {
    if (!pendingCloudData) return;
    const cloudQuick = Array.isArray(pendingCloudData.quickIds) ? pendingCloudData.quickIds : [];
    setCloudQuickIds(cloudQuick);
    setFavoriteIds(
      Array.isArray(pendingCloudData.favorites) ? pendingCloudData.favorites : []
    );
    setCustomSites(
      Array.isArray(pendingCloudData.customSites) ? pendingCloudData.customSites : []
    );
    setCustomCategories(
      Array.isArray(pendingCloudData.customCategories) ? pendingCloudData.customCategories : []
    );
    if (userProfile?.id) saveUserSyncChoice(userProfile.id, 'cloud');
    setPendingCloudData(null);
    setModal(null);
    syncReadyRef.current = true;
    showToast('已加载云端数据（本地数据独立保留）');
  };

  const handleUserLogout = () => {
    localStorage.removeItem(USER_TOKEN_KEY);
    setUserToken('');
    setUserProfile(null);
    setCloudQuickIds(null);
    syncReadyRef.current = false;
    setFavoriteIds([]);
    setCustomSites([]);
    setCustomCategories([]);
    setBrowseCategory('全部');
    showToast('已退出登录（已切回本地浏览器数据）');
  };

  const handleExportFavorites = () => {
    const data = {
      exportedAt: new Date().toISOString(),
      quickIds: activeQuickIds,
      favorites: favoriteIds,
      customSites,
      customCategories,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'navgo-favorites.json';
    a.click();
    URL.revokeObjectURL(url);
    showToast('数据已导出');
  };

  const handleImportFavorites = (file) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        if (Array.isArray(parsed.quickIds)) updateActiveQuickIds(parsed.quickIds);
        if (userProfile) {
          if (Array.isArray(parsed.favorites)) setFavoriteIds(parsed.favorites);
          if (Array.isArray(parsed.customSites)) setCustomSites(parsed.customSites);
          if (Array.isArray(parsed.customCategories)) setCustomCategories(parsed.customCategories);
        }
        showToast('数据已成功导入');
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

  const currentSideCategories =
    view === 'favorites' ? favoritesSideCategories : presetCategories;

  return (
    <div className="app-shell">
      {/* 顶部山景氛围背景 */}
      <div
        className={`land${view !== 'home' ? ' compact' : ''}`}
        style={{ backgroundImage: 'url(/dawn.webp)' }}
      />

      {/* 管理后台页面隐藏前台顶部导航栏 */}
      {view !== 'admin' && (
        <header className="topbar">
          <a
            href="#home"
            className="brand"
            onClick={(e) => {
              e.preventDefault();
              switchView('home');
            }}
          >
            <img src="/navgo-icon.png" alt={siteConfig.siteName} style={{ borderRadius: 10 }} />
            <span>{siteConfig.siteName}</span>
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
              title={
                themeMode === 'light'
                  ? '当前：浅色（点击切换深色）'
                  : themeMode === 'dark'
                  ? '当前：深色（点击切换跟随系统）'
                  : '当前：跟随系统（点击切换浅色）'
              }
              aria-label="切换主题"
              onClick={toggleTheme}
            >
              {themeMode === 'light' ? (
                <Sun size={19} strokeWidth={1.85} />
              ) : themeMode === 'dark' ? (
                <Moon size={19} strokeWidth={1.85} />
              ) : (
                <Monitor size={19} strokeWidth={1.85} />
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
            {userProfile ? (
              <button
                type="button"
                className="login-btn"
                title="点击退出登录"
                onClick={handleUserLogout}
              >
                {userProfile.avatar ? (
                  <img
                    src={userProfile.avatar}
                    alt=""
                    style={{ width: 20, height: 20, borderRadius: '50%' }}
                  />
                ) : (
                  <User size={16} strokeWidth={1.85} />
                )}
                <span>{userProfile.name}</span>
                <LogOut size={14} style={{ opacity: 0.65 }} />
              </button>
            ) : (
              <button
                type="button"
                className="login-btn"
                onClick={() => setModal('userLogin')}
              >
                <User size={16} strokeWidth={1.85} />
                <span>登录</span>
              </button>
            )}
          </div>
        </header>
      )}

      {/* 主内容区 */}
      <main className="container">
        {view === 'admin' ? (
          <AdminPage
            token={adminToken}
            turnstileSiteKey={turnstileSiteKey}
            onSiteConfigChange={(cfg) => {
              setSiteConfig(cfg);
              localStorage.setItem('navi_site_config', JSON.stringify(cfg));
            }}
            onLoginSuccess={(tk) => {
              sessionStorage.setItem(ADMIN_TOKEN_KEY, tk);
              setAdminToken(tk);
            }}
            onLogout={() => {
              sessionStorage.removeItem(ADMIN_TOKEN_KEY);
              setAdminToken('');
              showToast('已退出管理员登录');
            }}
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

            {/* 快速访问（编辑态仅保留鼠标拖动调序 + 替换 + 删除） */}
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
                  <div
                    key={site.id}
                    className={`shortcut-cell${draggedQuickId === site.id ? ' dragging' : ''}`}
                    draggable={editingQuick}
                    onDragStart={() => setDraggedQuickId(site.id)}
                    onDragOver={(e) => {
                      if (editingQuick) e.preventDefault();
                    }}
                    onDrop={() => handleDropQuickReorder(site.id)}
                    onDragEnd={() => setDraggedQuickId(null)}
                  >
                    {editingQuick && (
                      <>
                        <div className="shortcut-move-bar">
                          <button
                            type="button"
                            className="shortcut-move-btn"
                            title="替换为其他网站"
                            aria-label="替换"
                            onClick={() => {
                              setReplacingQuickId(site.id);
                              setModal('quickPicker');
                            }}
                          >
                            <RefreshCw size={10} />
                          </button>
                        </div>
                        <button
                          type="button"
                          className="shortcut-del"
                          aria-label={`移除 ${site.name}`}
                          onClick={() => removeQuickSite(site.id)}
                        >
                          <X size={13} />
                        </button>
                      </>
                    )}
                    <a
                      href={site.url}
                      target={linkTarget}
                      rel="noopener noreferrer"
                      className="shortcut-item"
                      title={editingQuick ? '拖动调整顺序，点击替换网站' : site.desc || site.name}
                      onClick={(e) => {
                        if (editingQuick) {
                          e.preventDefault();
                          setReplacingQuickId(site.id);
                          setModal('quickPicker');
                        }
                      }}
                    >
                      <SiteIcon site={site} />
                      <span className="title">{site.name}</span>
                    </a>
                  </div>
                ))}

                <button
                  type="button"
                  className="shortcut-item shortcut-add"
                  onClick={() => {
                    setReplacingQuickId(null);
                    setModal('quickPicker');
                  }}
                >
                  <span className="add-box">
                    <Plus size={22} strokeWidth={1.8} />
                  </span>
                  <span className="title">添加</span>
                </button>
              </div>
            </section>

            {/* 精选网站（= 探索的前 8 个版本） */}
            <section className="directory">
              <div className="row">
                <h2>精选网站</h2>
                <div className="chips" role="tablist" aria-label="精选网站分类">
                  {presetCategories.map((cat) => (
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
                  const starred = Boolean(userProfile) && favoriteIds.includes(site.id);
                  return (
                    <article key={site.id} className="card">
                      <a
                        href={site.url}
                        target={linkTarget}
                        rel="noopener noreferrer"
                        className="card-link"
                        title={site.desc}
                      >
                        <SiteIcon site={site} />
                        <div className="card-info">
                          <b>{site.name}</b>
                          <small title={site.desc}>{site.desc}</small>
                        </div>
                      </a>
                      <button
                        type="button"
                        className={`star-btn${starred ? ' gold' : ''}`}
                        aria-label={starred ? '取消收藏' : '收藏'}
                        onClick={() => toggleFavorite(site)}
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
                <h2>{view === 'explore' ? '网站分类' : '我的分类'}</h2>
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
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    {userProfile && customCategories.length > 0 && (
                      <button
                        type="button"
                        className="row-action"
                        onClick={() => setModal('manageUserCategories')}
                      >
                        <FolderCog size={14} />
                        <span>管理分类</span>
                      </button>
                    )}
                    <button
                      type="button"
                      className="row-action"
                      onClick={() => {
                        if (!userProfile) {
                          showToast('请先登录后再添加收藏');
                          setModal('userLogin');
                          return;
                        }
                        setModal('addFavorite');
                      }}
                    >
                      <span>添加收藏</span>
                      <Plus size={14} />
                    </button>
                  </div>
                )}
              </div>

              <div className="content">
                <aside aria-label="分类筛选">
                  {currentSideCategories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      className={browseCategory === cat ? 'on' : ''}
                      onClick={() => {
                        setBrowseCategory(cat);
                        setBrowseTag('');
                        setTagsExpanded(false);
                      }}
                    >
                      {cat}
                    </button>
                  ))}
                </aside>

                <div className="browse-main">
                  {availableTags.length > 0 && (
                    <div className="tags-bar">
                      <div
                        ref={tagsRef}
                        className={`tags${tagsExpanded ? ' expanded' : ''}`}
                      >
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
                      {(tagsOverflow || tagsExpanded) && (
                        <button
                          type="button"
                          className="tags-toggle-btn"
                          onClick={() => setTagsExpanded((v) => !v)}
                        >
                          {tagsExpanded ? '收起标签' : `展开全部 (${availableTags.length})`}
                        </button>
                      )}
                    </div>
                  )}

                  {filteredBrowseSites.length > 0 ? (
                    <div className="cards">
                      {filteredBrowseSites.map((site) => {
                        const starred = Boolean(userProfile) && favoriteIds.includes(site.id);
                        const canDragFav = view === 'favorites' && !browseQuery.trim() && !browseTag;
                        return (
                          <article
                            key={site.id}
                            className="card"
                            draggable={canDragFav}
                            onDragStart={() => {
                              if (canDragFav) setDraggedFavId(site.id);
                            }}
                            onDragOver={(e) => {
                              if (canDragFav) e.preventDefault();
                            }}
                            onDrop={() => {
                              if (canDragFav) handleDropFavoriteReorder(site.id);
                            }}
                            onDragEnd={() => setDraggedFavId(null)}
                            style={
                              draggedFavId === site.id
                                ? { opacity: 0.45 }
                                : canDragFav
                                ? { cursor: 'grab' }
                                : undefined
                            }
                          >
                            <a
                              href={site.url}
                              target={linkTarget}
                              rel="noopener noreferrer"
                              className="card-link"
                              title={site.desc}
                            >
                              <SiteIcon site={site} />
                              <div className="card-info">
                                <b>{site.name}</b>
                                <small title={site.desc}>{site.desc}</small>
                              </div>
                            </a>
                            <button
                              type="button"
                              className={`star-btn${starred ? ' gold' : ''}`}
                              aria-label={starred ? '取消收藏' : '收藏'}
                              onClick={() => toggleFavorite(site)}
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
                          ? userProfile
                            ? '「我的收藏」目前为空。你可以点击右上角「添加收藏」自建网站与分类标签，或在「探索」中点亮星标收藏。'
                            : '「我的收藏」需要登录后使用，登录后可添加网站、自建分类标签并跨设备同步。'
                          : '没有找到匹配的网站，换个关键词或分类试试。'}
                      </p>
                      {view === 'favorites' && (
                        <div style={{ display: 'flex', justifyContent: 'center', gap: 10 }}>
                          <button
                            type="button"
                            className="primary-btn"
                            style={{ width: 140 }}
                            onClick={() => {
                              if (!userProfile) {
                                setModal('userLogin');
                                return;
                              }
                              setModal('addFavorite');
                            }}
                          >
                            {userProfile ? '添加收藏' : '登录并添加'}
                          </button>
                          <button
                            type="button"
                            className="ghost-btn"
                            style={{ width: 140, border: '1px solid var(--edge)' }}
                            onClick={() => switchView('explore')}
                          >
                            去探索网站
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </main>

      {/* 页脚（管理后台页面不渲染前台页脚） */}
      {view !== 'admin' && (
        <footer className="footer">
          <span>© 2026 {siteConfig.siteName}</span>
          <button type="button" onClick={() => setModal('dmca')}>
            版权与 DMCA
          </button>
          <button type="button" onClick={() => setModal('privacy')}>
            隐私政策
          </button>
          <button type="button" onClick={() => setModal('sponsor')}>
            赞助合作
          </button>
          <button type="button" onClick={() => switchView('admin')}>
            管理后台
          </button>
        </footer>
      )}

      {/* 向下滚动时右下角显示回到顶部按钮 */}
      {showBackTop && view !== 'admin' && (
        <button
          type="button"
          className="back-to-top"
          title="回到顶部"
          aria-label="回到顶部"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        >
          <ArrowUp size={18} strokeWidth={2} />
        </button>
      )}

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

      {modal === 'addFavorite' && (
        <AddFavoriteModal
          customCategories={favoritesCategoryNames}
          onAdd={handleAddFavoriteSite}
          onClose={() => setModal(null)}
        />
      )}

      {modal === 'manageUserCategories' && (
        <ManageUserCategoriesModal
          categories={customCategories}
          onReorder={handleReorderUserCategories}
          onRename={handleRenameUserCategory}
          onDelete={handleDeleteUserCategory}
          onClose={() => setModal(null)}
        />
      )}

      {modal === 'quickPicker' && (
        <QuickAccessPickerModal
          title={replacingQuickId ? '替换快速访问网站' : '添加到快速访问'}
          exploreSites={serverSites}
          exploreCategories={serverCategories}
          favoriteSites={myFavoriteSites}
          favoriteCategories={favoritesCategoryNames}
          existingQuickIds={activeQuickIds}
          onSelect={handlePickQuickSite}
          onClose={() => {
            setReplacingQuickId(null);
            setModal(null);
          }}
        />
      )}

      {modal === 'userLogin' && (
        <UserLoginModal
          showToast={showToast}
          onDemoLogin={(tk) => {
            localStorage.setItem(USER_TOKEN_KEY, tk);
            setUserToken(tk);
          }}
          onClose={() => setModal(null)}
        />
      )}

      {modal === 'syncMerge' && pendingCloudData && (
        <SyncMergeModal
          localQuickCount={localQuickIds.length}
          cloudQuickCount={
            Array.isArray(pendingCloudData.quickIds) ? pendingCloudData.quickIds.length : 0
          }
          localCount={favoriteIds.length}
          cloudCount={(pendingCloudData.favorites || []).length}
          onMerge={handleMergeCloud}
          onUseCloud={handleUseCloudOnly}
          onClose={() => {
            if (userProfile?.id) saveUserSyncChoice(userProfile.id, 'cloud');
            setPendingCloudData(null);
            setModal(null);
            syncReadyRef.current = true;
          }}
        />
      )}

      {modal === 'recommend' && (
        <RecommendModal
          turnstileSiteKey={turnstileSiteKey}
          onSubmit={async (payload) => {
            try {
              const res = await fetch('/api/recommend', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
              });
              const data = await res.json().catch(() => ({}));
              if (!res.ok) {
                showToast(data.error || '提交失败，请重试');
                return;
              }
            } catch {}
            showToast('已提交推荐，感谢你的分享！');
          }}
          onClose={() => setModal(null)}
        />
      )}

      {modal === 'unstarConfirm' && unstarTarget && (
        <UnstarConfirmModal
          site={unstarTarget}
          onConfirm={confirmUnstar}
          onClose={() => {
            setUnstarTarget(null);
            setModal(null);
          }}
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
