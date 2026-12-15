import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Compass,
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

  // 1) 快速访问（独立保存于 localStorage / 云端，支持从探索或我的收藏挑选、编辑替换及拖动排序）
  const [quickIds, setQuickIds] = useState(() =>
    readStorage('navi_quick_ids', DEFAULT_QUICK_IDS)
  );
  // 2) 我的收藏（默认为空，不显示系统默认分类与默认网站）
  const [favoriteIds, setFavoriteIds] = useState(() => readStorage('navi_favorites_v2', []));
  const [customSites, setCustomSites] = useState(() => readStorage('navi_custom_sites_v2', []));
  const [customCategories, setCustomCategories] = useState(() =>
    readStorage('navi_custom_categories_v2', [])
  );

  const [editingQuick, setEditingQuick] = useState(false);
  const [draggedId, setDraggedId] = useState(null);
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

  const allSites = useMemo(() => [...serverSites, ...customSites], [serverSites, customSites]);
  // 系统预设分类（用于首页精选网站 & 探索页）
  const presetCategories = useMemo(() => ['全部', ...serverCategories], [serverCategories]);

  // 我的收藏页面站点（未登录默认为空白，仅在登录状态下展示云端收藏）
  const myFavoriteSites = useMemo(() => {
    if (!userProfile) return [];
    return favoriteIds.map((id) => allSites.find((s) => s.id === id)).filter(Boolean);
  }, [userProfile, favoriteIds, allSites]);

  // 我的收藏页面左侧分类（未登录时仅显示「全部」）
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

  // 拉取系统预设分类与站点（所有分类默认游客可见，排序完全由管理后台控制）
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
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [view]);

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

  // 拉取云端用户数据：仅第一次登录提示合并，记住选择后每次登录不再弹窗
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
        await fetch('/api/user/data', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${tk}`,
          },
          body: JSON.stringify({
            quickIds,
            favorites: favoriteIds,
            customSites,
            customCategories,
          }),
        });
        saveUserSyncChoice(user.id, 'cloud');
        syncReadyRef.current = true;
        showToast(`欢迎回来，${user.name}（已同步本地数据至云端）`);
        return;
      }

      const cloudQuick = Array.isArray(cloudData.quickIds) ? cloudData.quickIds : quickIds;
      const cloudFavs = Array.isArray(cloudData.favorites) ? cloudData.favorites : [];
      const cloudCustomSites = Array.isArray(cloudData.customSites) ? cloudData.customSites : [];
      const cloudCustomCats = Array.isArray(cloudData.customCategories)
        ? cloudData.customCategories
        : [];

      const prevChoice = getUserSyncChoice(user.id);
      const hasLocalData =
        quickIds.length > 0 ||
        favoriteIds.length > 0 ||
        customSites.length > 0 ||
        customCategories.length > 0;
      const hasCloudData =
        (Array.isArray(cloudData.quickIds) && cloudQuick.length > 0) ||
        cloudFavs.length > 0 ||
        cloudCustomSites.length > 0 ||
        cloudCustomCats.length > 0;
      const isDifferent =
        JSON.stringify(quickIds) !== JSON.stringify(cloudQuick) ||
        JSON.stringify(favoriteIds) !== JSON.stringify(cloudFavs) ||
        JSON.stringify(customSites) !== JSON.stringify(cloudCustomSites) ||
        JSON.stringify(customCategories) !== JSON.stringify(cloudCustomCats);

      if (!prevChoice && hasLocalData && hasCloudData && isDifferent) {
        setPendingCloudData(cloudData);
        setModal('syncMerge');
      } else {
        setQuickIds(cloudQuick);
        setFavoriteIds(cloudFavs);
        setCustomSites(cloudCustomSites);
        setCustomCategories(cloudCustomCats);
        if (!prevChoice) saveUserSyncChoice(user.id, 'cloud');
        syncReadyRef.current = true;
        if (!prevChoice) {
          showToast(`已同步 ${user.name} 的云端数据`);
        }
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
    }
  }, [userToken]);

  // 本地持久化 & 已登录自动同步云端
  useEffect(() => {
    localStorage.setItem('navi_quick_ids', JSON.stringify(quickIds));
    localStorage.setItem('navi_favorites_v2', JSON.stringify(favoriteIds));
    localStorage.setItem('navi_custom_sites_v2', JSON.stringify(customSites));
    localStorage.setItem('navi_custom_categories_v2', JSON.stringify(customCategories));

    if (!userToken || !syncReadyRef.current) return;
    const timer = setTimeout(() => {
      fetch('/api/user/data', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userToken}`,
        },
        body: JSON.stringify({
          quickIds,
          favorites: favoriteIds,
          customSites,
          customCategories,
        }),
      }).catch(() => {});
    }, 300);
    return () => clearTimeout(timer);
  }, [quickIds, favoriteIds, customSites, customCategories, userToken]);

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
    () => quickIds.map((id) => allSites.find((s) => s.id === id)).filter(Boolean),
    [quickIds, allSites]
  );

  // 精选网站 = 探索的只显示 2 行 8 个的版本，排序完全参照探索（serverSites 顺序）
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

  // 星标收藏/取消收藏（必须先登录；已收藏时弹出确认框，防止误删）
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

  // 我的收藏：用户自己添加网站、自建分类与标签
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

  // 快速访问：从探索或我的收藏选择网站添加或替换
  const handlePickQuickSite = (site) => {
    if (replacingQuickId) {
      setQuickIds((prev) => {
        if (prev.includes(site.id) && site.id !== replacingQuickId) {
          // 若目标已存在且不是当前位置，先移除旧位置再替换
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

    setQuickIds((prev) => {
      if (prev.includes(site.id)) {
        showToast(`「${site.name}」已在快速访问中`);
        return prev;
      }
      showToast(`已添加「${site.name}」到快速访问`);
      return [...prev, site.id];
    });
  };

  const removeQuickSite = (id) => {
    setQuickIds((prev) => prev.filter((item) => item !== id));
    showToast('已从快速访问移除');
  };

  const moveQuickOrder = (id, delta) => {
    setQuickIds((prev) => {
      const idx = prev.indexOf(id);
      const target = idx + delta;
      if (idx === -1 || target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const handleDropQuickReorder = (targetId) => {
    if (!draggedId || draggedId === targetId) return;
    setQuickIds((prev) => {
      const fromIdx = prev.indexOf(draggedId);
      const toIdx = prev.indexOf(targetId);
      if (fromIdx === -1 || toIdx === -1) return prev;
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
    setDraggedId(null);
  };

  // 合并本地与云端数据（仅第一次登录提示确认）
  const handleMergeCloud = async () => {
    if (!pendingCloudData) return;
    const cloudQuick = Array.isArray(pendingCloudData.quickIds)
      ? pendingCloudData.quickIds
      : quickIds;
    const cloudFavs = Array.isArray(pendingCloudData.favorites) ? pendingCloudData.favorites : [];
    const cloudCustomSites = Array.isArray(pendingCloudData.customSites)
      ? pendingCloudData.customSites
      : [];
    const cloudCustomCats = Array.isArray(pendingCloudData.customCategories)
      ? pendingCloudData.customCategories
      : [];

    const mergedQuick = Array.from(new Set([...quickIds, ...cloudQuick]));
    const mergedFavs = Array.from(new Set([...favoriteIds, ...cloudFavs]));
    const siteMap = new Map();
    [...customSites, ...cloudCustomSites].forEach((s) => {
      if (s?.id && !siteMap.has(s.id)) siteMap.set(s.id, s);
    });
    const mergedSites = Array.from(siteMap.values());
    const mergedCats = Array.from(new Set([...customCategories, ...cloudCustomCats]));

    setQuickIds(mergedQuick);
    setFavoriteIds(mergedFavs);
    setCustomSites(mergedSites);
    setCustomCategories(mergedCats);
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
        favorites: mergedFavs,
        customSites: mergedSites,
        customCategories: mergedCats,
      }),
    }).catch(() => {});
    showToast('已合并本地与云端数据（后续登录将自动同步）');
  };

  const handleUseCloudOnly = () => {
    if (!pendingCloudData) return;
    if (Array.isArray(pendingCloudData.quickIds)) setQuickIds(pendingCloudData.quickIds);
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
    showToast('已应用云端数据（后续登录将自动同步）');
  };

  const handleUserLogout = () => {
    localStorage.removeItem(USER_TOKEN_KEY);
    setUserToken('');
    setUserProfile(null);
    syncReadyRef.current = false;
    setFavoriteIds([]);
    setCustomSites([]);
    setCustomCategories([]);
    setBrowseCategory('全部');
    showToast('已退出登录');
  };

  const handleExportFavorites = () => {
    const data = {
      exportedAt: new Date().toISOString(),
      quickIds,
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
    showToast('收藏数据已导出');
  };

  const handleImportFavorites = (file) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        if (Array.isArray(parsed.quickIds)) setQuickIds(parsed.quickIds);
        if (Array.isArray(parsed.favorites)) setFavoriteIds(parsed.favorites);
        if (Array.isArray(parsed.customSites)) setCustomSites(parsed.customSites);
        if (Array.isArray(parsed.customCategories)) setCustomCategories(parsed.customCategories);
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

  const currentSideCategories =
    view === 'favorites' ? favoritesSideCategories : presetCategories;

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

      {/* 主内容区 */}
      <main className="container">
        {view === 'admin' ? (
          <AdminPage
            token={adminToken}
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

            {/* 快速访问（支持从探索/我的收藏选取、编辑态替换与拖动/按钮调序） */}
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
                {quickSites.map((site, idx) => (
                  <div
                    key={site.id}
                    className={`shortcut-cell${draggedId === site.id ? ' dragging' : ''}`}
                    draggable={editingQuick}
                    onDragStart={() => setDraggedId(site.id)}
                    onDragOver={(e) => {
                      if (editingQuick) e.preventDefault();
                    }}
                    onDrop={() => handleDropQuickReorder(site.id)}
                    onDragEnd={() => setDraggedId(null)}
                  >
                    {editingQuick && (
                      <>
                        <div className="shortcut-move-bar">
                          <button
                            type="button"
                            className="shortcut-move-btn"
                            disabled={idx === 0}
                            aria-label="前移"
                            onClick={() => moveQuickOrder(site.id, -1)}
                          >
                            <ChevronLeft size={12} />
                          </button>
                          <button
                            type="button"
                            className="shortcut-move-btn"
                            disabled={idx === quickSites.length - 1}
                            aria-label="后移"
                            onClick={() => moveQuickOrder(site.id, 1)}
                          >
                            <ChevronRight size={12} />
                          </button>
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

            {/* 精选网站（= 探索的前 8 个版本，排序完全参照探索） */}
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
                        const starred = Boolean(userProfile) && favoriteIds.includes(site.id);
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

      {/* 页脚（单独放置管理后台入口） */}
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
        <button type="button" onClick={() => switchView('admin')}>
          管理后台
        </button>
      </footer>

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

      {modal === 'quickPicker' && (
        <QuickAccessPickerModal
          title={replacingQuickId ? '替换快速访问网站' : '添加到快速访问'}
          exploreSites={serverSites}
          exploreCategories={serverCategories}
          favoriteSites={myFavoriteSites}
          favoriteCategories={favoritesCategoryNames}
          existingQuickIds={quickIds}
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
          localQuickCount={quickIds.length}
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
