import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  ArrowUpRight,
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
  LogoutConfirmModal,
  ManageUserCategoriesModal,
  QuickAccessPickerModal,
  RecommendModal,
  SettingsModal,
  SyncMergeModal,
  UnstarConfirmModal,
  UserLoginModal,
} from './components/Modals';
import AdminPage from './components/AdminPage';
import BrandMark from './components/BrandMark';

function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function pickRandomQuoteIdx() {
  try {
    const prev = Number(localStorage.getItem('navi_last_quote_idx'));
    let next = Math.floor(Math.random() * DAILY_QUOTES.length);
    if (DAILY_QUOTES.length > 1 && next === prev) {
      next = (next + 1 + Math.floor(Math.random() * (DAILY_QUOTES.length - 1))) % DAILY_QUOTES.length;
    }
    localStorage.setItem('navi_last_quote_idx', String(next));
    return next;
  } catch {
    return Math.floor(Math.random() * DAILY_QUOTES.length);
  }
}

const ADMIN_TOKEN_KEY = 'navi_admin_token';
const USER_TOKEN_KEY = 'navi_user_token';
const USER_CACHE_KEY = 'navi_user_cache';
const LOCAL_QUICK_KEY = 'navi_quick_ids_local';
const LOCAL_FAVS_KEY = 'navi_favorites_local';
const LOCAL_CUSTOM_SITES_KEY = 'navi_custom_sites_local';
const LOCAL_CUSTOM_CATS_KEY = 'navi_custom_categories_local';
const SYNCED_USERS_KEY = 'navi_synced_users_v3';

function getBootstrapData() {
  if (typeof window !== 'undefined' && window.__NAVI_BOOTSTRAP__) {
    return window.__NAVI_BOOTSTRAP__;
  }
  return null;
}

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
  const boot = getBootstrapData();
  const [serverSites, setServerSites] = useState(() =>
    Array.isArray(boot?.sites) && boot.sites.length > 0 ? boot.sites : SITES
  );
  const [serverCategories, setServerCategories] = useState(() =>
    Array.isArray(boot?.categories) && boot.categories.length > 0
      ? boot.categories.map((c) => c.name)
      : CATEGORIES.filter((c) => c !== '全部')
  );
  const [siteConfig, setSiteConfig] = useState(() => {
    if (boot?.siteConfig) return boot.siteConfig;
    if (typeof window !== 'undefined' && window.__NAVI_SITE_CONFIG__) {
      return window.__NAVI_SITE_CONFIG__;
    }
    return readStorage('navi_site_config', {
      siteName: 'NavGo',
      siteTitle: 'NavGo · 你的浏览器起始页',
    });
  });
  const [turnstileSiteKey, setTurnstileSiteKey] = useState(() => boot?.turnstileSiteKey || '');
  const [tagsExpanded, setTagsExpanded] = useState(false);
  const [tagsOverflow, setTagsOverflow] = useState(false);

  // 主题与偏好设置
  const [themeMode, setThemeMode] = useState(() => localStorage.getItem('navi_theme') || 'light');
  const [wallpaperMode, setWallpaperMode] = useState(
    () => localStorage.getItem('navi_wallpaper') || 'dawn'
  );
  const [showClock, setShowClock] = useState(() => readStorage('navi_show_clock', true));
  const [showDate, setShowDate] = useState(() => readStorage('navi_show_date', true));
  const [showQuote, setShowQuote] = useState(() => readStorage('navi_show_quote', true));
  const [showSearch, setShowSearch] = useState(() => readStorage('navi_show_search', true));
  const [showQuick, setShowQuick] = useState(() => readStorage('navi_show_quick', true));
  const [showFeatured, setShowFeatured] = useState(() => readStorage('navi_show_featured', true));
  const [openNewTab, setOpenNewTab] = useState(() => readStorage('navi_new_tab', true));

  // 时间、每日一言（每次打开或刷新随机抽取一句，点击可切换）、滚动状态
  const [now, setNow] = useState(() => new Date());
  const [quoteIdx, setQuoteIdx] = useState(() => pickRandomQuoteIdx());
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [showBackTop, setShowBackTop] = useState(false);

  // 搜索状态
  const [engineId, setEngineId] = useState(() => localStorage.getItem('navi_engine') || 'google');
  const [engineMenuOpen, setEngineMenuOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [suggestVisible, setSuggestVisible] = useState(false);
  const [activeSuggestIdx, setActiveSuggestIdx] = useState(-1);
  const searchInputRef = useRef(null);

  // 本地数据与云端数据严格隔离（绝不用云端覆盖本地）
  const [localQuickIds, setLocalQuickIds] = useState(() => {
    const saved = readStorage(LOCAL_QUICK_KEY, null);
    if (Array.isArray(saved)) return saved;
    const legacy = readStorage('navi_quick_ids', null);
    if (Array.isArray(legacy)) return legacy;
    return Array.isArray(boot?.defaultQuickIds) ? boot.defaultQuickIds : DEFAULT_QUICK_IDS;
  });
  const [localFavoriteIds, setLocalFavoriteIds] = useState(() =>
    readStorage(LOCAL_FAVS_KEY, [])
  );
  const [localCustomSites, setLocalCustomSites] = useState(() =>
    readStorage(LOCAL_CUSTOM_SITES_KEY, [])
  );
  const [localCustomCategories, setLocalCustomCategories] = useState(() =>
    readStorage(LOCAL_CUSTOM_CATS_KEY, [])
  );

  // 普通用户登录态 & 云端缓存（刷新首帧同步恢复，消除闪烁）
  const [userToken, setUserToken] = useState(() => {
    if (typeof window !== 'undefined') {
      const hash = window.location.hash || '';
      if (hash.startsWith('#auth_token=')) {
        const tk = decodeURIComponent(hash.slice('#auth_token='.length));
        localStorage.setItem(USER_TOKEN_KEY, tk);
        return tk;
      }
    }
    return localStorage.getItem(USER_TOKEN_KEY) || '';
  });
  const initialUserCache = useMemo(() => {
    const tk = typeof window !== 'undefined' ? localStorage.getItem(USER_TOKEN_KEY) : '';
    if (!tk) return null;
    const cached = readStorage(USER_CACHE_KEY, null);
    return cached && cached.token === tk ? cached : null;
  }, []);

  const [userProfile, setUserProfile] = useState(() => initialUserCache?.user || null);
  const [cloudQuickIds, setCloudQuickIds] = useState(() =>
    initialUserCache ? initialUserCache.quickIds ?? null : null
  );
  const [cloudFavoriteIds, setCloudFavoriteIds] = useState(
    () => initialUserCache?.favorites || []
  );
  const [cloudCustomSites, setCloudCustomSites] = useState(
    () => initialUserCache?.customSites || []
  );
  const [cloudCustomCategories, setCloudCustomCategories] = useState(
    () => initialUserCache?.customCategories || []
  );

  const [editingQuick, setEditingQuick] = useState(false);
  const [draggedQuickId, setDraggedQuickId] = useState(null);
  const [dragOverQuickId, setDragOverQuickId] = useState(null);
  const [draggedFavId, setDraggedFavId] = useState(null);
  const [dragOverFavId, setDragOverFavId] = useState(null);
  const [replacingQuickId, setReplacingQuickId] = useState(null);
  const [editingFavoriteSite, setEditingFavoriteSite] = useState(null);
  const [favContextMenu, setFavContextMenu] = useState(null);
  const [unstarTarget, setUnstarTarget] = useState(null);

  // 分类与筛选状态
  const [homeCategory, setHomeCategory] = useState('全部');
  const [browseCategory, setBrowseCategory] = useState('全部');
  const [browseTag, setBrowseTag] = useState('');
  const [browseQuery, setBrowseQuery] = useState('');

  const [pendingCloudData, setPendingCloudData] = useState(null);
  const syncReadyRef = useRef(false);

  // 关闭收藏卡片右键菜单
  useEffect(() => {
    if (!favContextMenu) return;
    const close = () => setFavContextMenu(null);
    const onKey = (e) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('click', close);
    window.addEventListener('scroll', close, true);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('click', close);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('keydown', onKey);
    };
  }, [favContextMenu]);

  // 管理员登录态（独立于普通用户，仅用于 /admin）
  const [adminToken, setAdminToken] = useState(() => sessionStorage.getItem(ADMIN_TOKEN_KEY) || '');
  const [modal, setModal] = useState(null);
  const [toast, setToast] = useState('');

  const searchRef = useRef(null);
  const calendarRef = useRef(null);
  const engineRef = useRef(null);
  const tagsRef = useRef(null);

  // 当前生效的数据（只要已持 userToken 即优先用云端，绝不拿本地数据闪现）
  const isLoggedIn = Boolean(userProfile || userToken);
  const activeQuickIds = useMemo(
    () => (isLoggedIn ? cloudQuickIds ?? [] : localQuickIds),
    [isLoggedIn, cloudQuickIds, localQuickIds]
  );
  const activeFavoriteIds = isLoggedIn ? cloudFavoriteIds : localFavoriteIds;
  const activeCustomSites = isLoggedIn ? cloudCustomSites : localCustomSites;
  const activeCustomCategories = isLoggedIn ? cloudCustomCategories : localCustomCategories;

  const allSites = useMemo(
    () => [...serverSites, ...activeCustomSites],
    [serverSites, activeCustomSites]
  );
  const presetCategories = useMemo(() => ['全部', ...serverCategories], [serverCategories]);

  // 我的收藏页面站点（支持未登录本地 + 登录后云端）
  const myFavoriteSites = useMemo(
    () => activeFavoriteIds.map((id) => allSites.find((s) => s.id === id)).filter(Boolean),
    [activeFavoriteIds, allSites]
  );

  // 我的收藏页面左侧分类（按当前自建分类顺序 + 收藏站点所属分类）
  const favoritesCategoryNames = useMemo(() => {
    const fromFavs = myFavoriteSites.map((s) => s.category).filter(Boolean);
    return Array.from(new Set([...activeCustomCategories, ...fromFavs]));
  }, [activeCustomCategories, myFavoriteSites]);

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

  const prevViewRef = useRef(null);

  // 拉取后台配置的默认分类、默认站点与默认快速访问（仅首屏挂载或从后台返回时刷新）
  useEffect(() => {
    const prevView = prevViewRef.current;
    prevViewRef.current = view;
    if (prevView !== null && !(prevView === 'admin' && view !== 'admin')) {
      return;
    }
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

  // 自建分类下卡片数量为空时，自动删除该空自建分类
  useEffect(() => {
    if (userProfile && !syncReadyRef.current) return;
    if (activeCustomCategories.length === 0) return;
    const usedCats = new Set(myFavoriteSites.map((s) => s.category));
    const nonEmpty = activeCustomCategories.filter((c) => usedCats.has(c));
    if (nonEmpty.length !== activeCustomCategories.length) {
      const timer = setTimeout(() => {
        if (userProfile) {
          setCloudCustomCategories(nonEmpty);
        } else {
          setLocalCustomCategories(nonEmpty);
        }
        if (browseCategory !== '全部' && !nonEmpty.includes(browseCategory)) {
          setBrowseCategory('全部');
        }
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [userProfile, activeCustomCategories, myFavoriteSites, browseCategory]);

  // 监听滚动显示回到顶部按钮
  useEffect(() => {
    const onScroll = () => {
      setShowBackTop(window.scrollY > 360);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // 清理 OAuth 登录回调 URL hash
  useEffect(() => {
    const hash = window.location.hash || '';
    if (hash.startsWith('#auth_token=')) {
      window.history.replaceState({}, '', window.location.pathname + window.location.search);
    } else if (hash.startsWith('#auth_error=')) {
      const timer = setTimeout(() => showToast('第三方登录授权失败，请重试'), 0);
      window.history.replaceState({}, '', window.location.pathname + window.location.search);
      return () => clearTimeout(timer);
    }
  }, []);

  const localSnapshotRef = useRef({
    localQuickIds,
    localFavoriteIds,
    localCustomSites,
    localCustomCategories,
  });
  useEffect(() => {
    localSnapshotRef.current = {
      localQuickIds,
      localFavoriteIds,
      localCustomSites,
      localCustomCategories,
    };
  }, [localQuickIds, localFavoriteIds, localCustomSites, localCustomCategories]);

  // 登录后拉取云端数据：首次登录提示合并还是仅使用云端（绝不覆盖本地），后续直接静默同步云端
  useEffect(() => {
    if (!userToken) {
      localStorage.removeItem(USER_CACHE_KEY);
      syncReadyRef.current = false;
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/user/data', {
          headers: { Authorization: `Bearer ${userToken}` },
        });
        if (cancelled) return;
        if (res.status === 401) {
          localStorage.removeItem(USER_TOKEN_KEY);
          localStorage.removeItem(USER_CACHE_KEY);
          setUserToken('');
          setUserProfile(null);
          return;
        }
        if (!res.ok) return;
        const { user, data: cloudData } = await res.json();
        if (cancelled) return;
        setUserProfile(user);

        const {
          localQuickIds: lQuick,
          localFavoriteIds: lFavs,
          localCustomSites: lCSites,
          localCustomCategories: lCCats,
        } = localSnapshotRef.current;

        if (!cloudData) {
          await fetch('/api/user/data', {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${userToken}`,
            },
            body: JSON.stringify({
              quickIds: lQuick,
              favorites: lFavs,
              customSites: lCSites,
              customCategories: lCCats,
            }),
          });
          if (cancelled) return;
          setCloudQuickIds(lQuick);
          setCloudFavoriteIds(lFavs);
          setCloudCustomSites(lCSites);
          setCloudCustomCategories(lCCats);
          saveUserSyncChoice(user.id, 'cloud');
          syncReadyRef.current = true;
          showToast(`欢迎回来，${user.name}`);
          return;
        }

        const cloudQuick = Array.isArray(cloudData.quickIds) ? cloudData.quickIds : [];
        const cloudFavs = Array.isArray(cloudData.favorites) ? cloudData.favorites : [];
        const cloudCSites = Array.isArray(cloudData.customSites) ? cloudData.customSites : [];
        const cloudCCats = Array.isArray(cloudData.customCategories)
          ? cloudData.customCategories
          : [];

        const prevChoice = getUserSyncChoice(user.id);
        const hasLocalAny =
          lQuick.length > 0 ||
          lFavs.length > 0 ||
          lCSites.length > 0 ||
          lCCats.length > 0;
        const hasCloudAny =
          cloudQuick.length > 0 ||
          cloudFavs.length > 0 ||
          cloudCSites.length > 0 ||
          cloudCCats.length > 0;
        const isDiff =
          JSON.stringify(lQuick) !== JSON.stringify(cloudQuick) ||
          JSON.stringify(lFavs) !== JSON.stringify(cloudFavs) ||
          JSON.stringify(lCSites) !== JSON.stringify(cloudCSites) ||
          JSON.stringify(lCCats) !== JSON.stringify(cloudCCats);

        if (!prevChoice && hasLocalAny && hasCloudAny && isDiff) {
          setPendingCloudData(cloudData);
          setModal('syncMerge');
        } else {
          setCloudQuickIds(cloudQuick);
          setCloudFavoriteIds(cloudFavs);
          setCloudCustomSites(cloudCSites);
          setCloudCustomCategories(cloudCCats);
          if (!prevChoice) saveUserSyncChoice(user.id, 'cloud');
          syncReadyRef.current = true;
        }
      } catch {
        // 忽略网络错误
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [userToken]);

  // 本地浏览器数据持久化（独立保存，绝不被云端覆盖）
  useEffect(() => {
    localStorage.setItem(LOCAL_QUICK_KEY, JSON.stringify(localQuickIds));
    localStorage.setItem(LOCAL_FAVS_KEY, JSON.stringify(localFavoriteIds));
    localStorage.setItem(LOCAL_CUSTOM_SITES_KEY, JSON.stringify(localCustomSites));
    localStorage.setItem(LOCAL_CUSTOM_CATS_KEY, JSON.stringify(localCustomCategories));
  }, [localQuickIds, localFavoriteIds, localCustomSites, localCustomCategories]);

  // 缓存已登录用户的云端镜像（用于刷新首帧零闪烁，退出登录即清除）
  useEffect(() => {
    if (!userToken || !userProfile || cloudQuickIds === null) return;
    try {
      localStorage.setItem(
        USER_CACHE_KEY,
        JSON.stringify({
          token: userToken,
          user: userProfile,
          quickIds: cloudQuickIds,
          favorites: cloudFavoriteIds,
          customSites: cloudCustomSites,
          customCategories: cloudCustomCategories,
        })
      );
    } catch {}
  }, [
    userToken,
    userProfile,
    cloudQuickIds,
    cloudFavoriteIds,
    cloudCustomSites,
    cloudCustomCategories,
  ]);

  // 已登录状态下变更云端数据时自动同步到云端（不动本地数据）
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
          favorites: cloudFavoriteIds,
          customSites: cloudCustomSites,
          customCategories: cloudCustomCategories,
        }),
      }).catch(() => {});
    }, 300);
    return () => clearTimeout(timer);
  }, [cloudQuickIds, cloudFavoriteIds, cloudCustomSites, cloudCustomCategories, userToken]);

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
    localStorage.setItem('navi_wallpaper', wallpaperMode);
  }, [wallpaperMode]);

  useEffect(() => {
    localStorage.setItem('navi_show_clock', JSON.stringify(showClock));
  }, [showClock]);

  useEffect(() => {
    localStorage.setItem('navi_show_date', JSON.stringify(showDate));
  }, [showDate]);

  useEffect(() => {
    localStorage.setItem('navi_show_quote', JSON.stringify(showQuote));
  }, [showQuote]);

  useEffect(() => {
    localStorage.setItem('navi_show_search', JSON.stringify(showSearch));
  }, [showSearch]);

  useEffect(() => {
    localStorage.setItem('navi_show_quick', JSON.stringify(showQuick));
  }, [showQuick]);

  useEffect(() => {
    localStorage.setItem('navi_show_featured', JSON.stringify(showFeatured));
  }, [showFeatured]);

  // 全局键盘快捷键：/ 或 Ctrl+K 聚焦搜索框，1/2/3 快速切换视图
  useEffect(() => {
    const onGlobalKey = (e) => {
      if (modal || view === 'admin') return;
      const tag = document.activeElement?.tagName;
      const isEditing =
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        document.activeElement?.isContentEditable;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        if (!showSearch) return;
        e.preventDefault();
        if (view !== 'home') setView('home');
        setTimeout(() => {
          searchInputRef.current?.focus();
          setSuggestVisible(true);
        }, 20);
        return;
      }

      if (isEditing || e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === '/') {
        if (!showSearch) return;
        e.preventDefault();
        if (view !== 'home') setView('home');
        setTimeout(() => {
          searchInputRef.current?.focus();
          setSuggestVisible(true);
        }, 20);
      } else if (e.key === '1') {
        setView('home');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (e.key === '2') {
        setView('explore');
        setBrowseCategory('全部');
        setBrowseTag('');
        setBrowseQuery('');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (e.key === '3') {
        setView('favorites');
        setBrowseCategory('全部');
        setBrowseTag('');
        setBrowseQuery('');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };
    window.addEventListener('keydown', onGlobalKey);
    return () => window.removeEventListener('keydown', onGlobalKey);
  }, [modal, view, showSearch]);

  useEffect(() => {
    localStorage.setItem('navi_new_tab', JSON.stringify(openNewTab));
  }, [openNewTab]);

  useEffect(() => {
    localStorage.setItem('navi_engine', engineId);
  }, [engineId]);

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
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
        localStorage.setItem('navi_last_quote_idx', String(next));
      } catch {}
      return next;
    });
  };

  const currentQuoteText = DAILY_QUOTES[quoteIdx] || DAILY_QUOTES[0];

  const currentEngine =
    SEARCH_ENGINES.find((e) => e.id === engineId) || SEARCH_ENGINES[0];

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (suggestVisible && activeSuggestIdx >= 0 && suggestions[activeSuggestIdx]) {
      const target = suggestions[activeSuggestIdx];
      window.open(target.url, openNewTab ? '_blank' : '_self', 'noopener,noreferrer');
      setSuggestVisible(false);
      setActiveSuggestIdx(-1);
      return;
    }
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

  const trimmedQuery = query.trim().toLowerCase();
  const suggestions = !trimmedQuery
    ? []
    : allSites
        .filter(
          (s) =>
            s.name.toLowerCase().includes(trimmedQuery) ||
            s.url.toLowerCase().includes(trimmedQuery) ||
            s.desc.toLowerCase().includes(trimmedQuery) ||
            s.tags?.some((t) => t.toLowerCase().includes(trimmedQuery))
        )
        .slice(0, 6);

  // 快速访问列表
  const quickSites = useMemo(
    () => activeQuickIds.map((id) => allSites.find((s) => s.id === id)).filter(Boolean),
    [activeQuickIds, allSites]
  );

  // 前台默认站点也按后台分类顺序排列，确保与后台全部分类保持一致
  const orderedServerSites = useMemo(() => {
    const ordered = [];
    const usedIds = new Set();
    for (const cat of serverCategories) {
      for (const s of serverSites) {
        if (s.category === cat && !usedIds.has(s.id)) {
          ordered.push(s);
          usedIds.add(s.id);
        }
      }
    }
    for (const s of serverSites) {
      if (!usedIds.has(s.id)) ordered.push(s);
    }
    return ordered;
  }, [serverSites, serverCategories]);

  // 精选网站 = 探索的只显示 2 行 8 个版本
  const homeFeaturedSites = useMemo(() => {
    const list =
      homeCategory === '全部'
        ? orderedServerSites
        : orderedServerSites.filter((s) => s.category === homeCategory);
    return list.slice(0, 8);
  }, [homeCategory, orderedServerSites]);

  // 我的收藏页面站点（支持未登录本地 + 登录后云端，全部分类按分类顺序依次排列）
  const orderedFavoriteSites = useMemo(() => {
    const ordered = [];
    const usedIds = new Set();
    for (const cat of favoritesCategoryNames) {
      for (const s of myFavoriteSites) {
        if (s.category === cat && !usedIds.has(s.id)) {
          ordered.push(s);
          usedIds.add(s.id);
        }
      }
    }
    for (const s of myFavoriteSites) {
      if (!usedIds.has(s.id)) {
        ordered.push(s);
      }
    }
    return ordered;
  }, [myFavoriteSites, favoritesCategoryNames]);

  // 探索 / 我的收藏 数据源
  const browseSourceSites = useMemo(() => {
    if (view === 'favorites') {
      return orderedFavoriteSites;
    }
    return orderedServerSites;
  }, [view, orderedFavoriteSites, orderedServerSites]);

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

  const updateActiveFavoriteIds = (updater) => {
    if (userProfile) {
      setCloudFavoriteIds((prev) => (typeof updater === 'function' ? updater(prev) : updater));
    } else {
      setLocalFavoriteIds((prev) => (typeof updater === 'function' ? updater(prev) : updater));
    }
  };

  const updateActiveCustomSites = (updater) => {
    if (userProfile) {
      setCloudCustomSites((prev) => (typeof updater === 'function' ? updater(prev) : updater));
    } else {
      setLocalCustomSites((prev) => (typeof updater === 'function' ? updater(prev) : updater));
    }
  };

  const updateActiveCustomCategories = (updater) => {
    if (userProfile) {
      setCloudCustomCategories((prev) => (typeof updater === 'function' ? updater(prev) : updater));
    } else {
      setLocalCustomCategories((prev) => (typeof updater === 'function' ? updater(prev) : updater));
    }
  };

  // 星标收藏/取消收藏（未登录存本地，已登录存云端；已收藏时弹出确认框）
  const toggleFavorite = (site) => {
    const id = typeof site === 'string' ? site : site?.id;
    if (!id) return;
    if (activeFavoriteIds.includes(id)) {
      const targetObj =
        typeof site === 'object' ? site : allSites.find((s) => s.id === id) || { id, name: '该网站' };
      setUnstarTarget(targetObj);
      setModal('unstarConfirm');
      return;
    }
    updateActiveFavoriteIds((prev) => [id, ...prev]);
    showToast('已添加到我的收藏');
  };

  const confirmUnstar = (id) => {
    updateActiveFavoriteIds((prev) => prev.filter((item) => item !== id));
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
    updateActiveCustomSites((prev) => [newSite, ...prev]);
    updateActiveFavoriteIds((prev) => [id, ...prev]);
    updateActiveCustomCategories((prev) =>
      prev.includes(payload.category) ? prev : [...prev, payload.category]
    );
    showToast(`已添加「${payload.name}」到我的收藏`);
  };

  // 我的收藏：右键编辑卡片信息（支持本地与登录状态）
  const handleUpdateFavoriteSite = (targetSite, payload) => {
    const isCustom = activeCustomSites.some((s) => s.id === targetSite.id);
    if (isCustom) {
      updateActiveCustomSites((prev) =>
        prev.map((s) =>
          s.id === targetSite.id
            ? {
                ...s,
                name: payload.name,
                url: payload.url,
                category: payload.category,
                tags: payload.tags || [],
                desc: payload.desc,
              }
            : s
        )
      );
    } else {
      // 若编辑的是从「探索」收藏来的系统预设站点，转为个人自建副本，避免影响全局预设
      const newId = `fav-${Date.now()}`;
      const customCopy = {
        ...targetSite,
        id: newId,
        name: payload.name,
        url: payload.url,
        category: payload.category,
        tags: payload.tags || [],
        desc: payload.desc,
      };
      updateActiveCustomSites((prev) => [customCopy, ...prev]);
      updateActiveFavoriteIds((prev) =>
        prev.map((id) => (id === targetSite.id ? newId : id))
      );
      if (activeQuickIds.includes(targetSite.id)) {
        updateActiveQuickIds((prev) =>
          prev.map((id) => (id === targetSite.id ? newId : id))
        );
      }
    }
    updateActiveCustomCategories((prev) =>
      prev.includes(payload.category) ? prev : [...prev, payload.category]
    );
    setEditingFavoriteSite(null);
    showToast(`已更新「${payload.name}」`);
  };

  // 我的收藏页面卡片拖动排序
  const handleDropFavoriteReorder = (targetId) => {
    if (!draggedFavId || draggedFavId === targetId) return;
    if (browseCategory === '全部') {
      const fromSite = myFavoriteSites.find((s) => s.id === draggedFavId);
      const toSite = myFavoriteSites.find((s) => s.id === targetId);
      if (fromSite && toSite && fromSite.category !== toSite.category) {
        setDraggedFavId(null);
        showToast('全部分类按分类顺序排列，跨分类请使用「管理分类」调整');
        return;
      }
    }
    updateActiveFavoriteIds((prev) => {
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
    updateActiveCustomCategories(nextCats);
  };

  const handleRenameUserCategory = (oldName, newName) => {
    updateActiveCustomCategories((prev) =>
      Array.from(new Set(prev.map((c) => (c === oldName ? newName : c))))
    );
    updateActiveCustomSites((prev) =>
      prev.map((s) => (s.category === oldName ? { ...s, category: newName } : s))
    );
    if (browseCategory === oldName) setBrowseCategory(newName);
    showToast('自建分类已重命名');
  };

  const handleDeleteUserCategory = (catName) => {
    updateActiveCustomCategories((prev) => prev.filter((c) => c !== catName));
    updateActiveCustomSites((prev) =>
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

  // 合并本地与云端数据（仅写回云端，不动本地 local* 数据）
  const handleMergeCloud = async () => {
    if (!pendingCloudData) return;
    const cloudQuick = Array.isArray(pendingCloudData.quickIds) ? pendingCloudData.quickIds : [];
    const cloudFavs = Array.isArray(pendingCloudData.favorites) ? pendingCloudData.favorites : [];
    const cloudCSites = Array.isArray(pendingCloudData.customSites)
      ? pendingCloudData.customSites
      : [];
    const cloudCCats = Array.isArray(pendingCloudData.customCategories)
      ? pendingCloudData.customCategories
      : [];

    const mergedQuick = Array.from(new Set([...localQuickIds, ...cloudQuick]));
    const mergedFavs = Array.from(new Set([...localFavoriteIds, ...cloudFavs]));
    const siteMap = new Map();
    [...localCustomSites, ...cloudCSites].forEach((s) => {
      if (s?.id && !siteMap.has(s.id)) siteMap.set(s.id, s);
    });
    const mergedSites = Array.from(siteMap.values());
    const mergedCats = Array.from(new Set([...localCustomCategories, ...cloudCCats]));

    setCloudQuickIds(mergedQuick);
    setCloudFavoriteIds(mergedFavs);
    setCloudCustomSites(mergedSites);
    setCloudCustomCategories(mergedCats);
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
    showToast('已合并到云端账号（本地数据独立保留）');
  };

  const handleUseCloudOnly = () => {
    if (!pendingCloudData) return;
    const cloudQuick = Array.isArray(pendingCloudData.quickIds) ? pendingCloudData.quickIds : [];
    setCloudQuickIds(cloudQuick);
    setCloudFavoriteIds(
      Array.isArray(pendingCloudData.favorites) ? pendingCloudData.favorites : []
    );
    setCloudCustomSites(
      Array.isArray(pendingCloudData.customSites) ? pendingCloudData.customSites : []
    );
    setCloudCustomCategories(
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
    localStorage.removeItem(USER_CACHE_KEY);
    setUserToken('');
    setUserProfile(null);
    setCloudQuickIds(null);
    setCloudFavoriteIds([]);
    setCloudCustomSites([]);
    setCloudCustomCategories([]);
    syncReadyRef.current = false;
    setBrowseCategory('全部');
    showToast('已退出登录（已切回本地浏览器数据）');
  };

  const handleExportFavorites = () => {
    const data = {
      exportedAt: new Date().toISOString(),
      quickIds: activeQuickIds,
      favorites: activeFavoriteIds,
      customSites: activeCustomSites,
      customCategories: activeCustomCategories,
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
        if (Array.isArray(parsed.favorites)) updateActiveFavoriteIds(parsed.favorites);
        if (Array.isArray(parsed.customSites)) updateActiveCustomSites(parsed.customSites);
        if (Array.isArray(parsed.customCategories))
          updateActiveCustomCategories(parsed.customCategories);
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
      {/* 顶部山景 / 极简氛围背景 */}
      <div
        className={`land bg-${wallpaperMode}${view !== 'home' ? ' compact' : ''}`}
        style={
          wallpaperMode === 'dawn'
            ? { backgroundImage: 'url(/dawn.webp)' }
            : wallpaperMode === 'minimal'
            ? { backgroundImage: 'url(/mist.jpg)' }
            : wallpaperMode === 'starry'
            ? { backgroundImage: 'url(/starry.jpg)' }
            : wallpaperMode === 'bing'
            ? { backgroundImage: 'url(/api/wallpaper/bing)' }
            : undefined
        }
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
            <BrandMark alt={siteConfig.siteName} />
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
                title="账号信息 / 退出登录"
                onClick={() => setModal('logoutConfirm')}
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
            {(showClock || showDate || showQuote || showSearch) && (
              <section
                className={`hero${!(showClock || showDate || showQuote) ? ' no-clock' : ''}`}
              >
                {showClock && (
                  <div className="clock">
                    {(() => {
                      const [hh, mm] = formatTime(now).split(':');
                      return (
                        <h1>
                          <span>{hh}</span>
                          <span className="clock-colon">:</span>
                          <span>{mm}</span>
                        </h1>
                      );
                    })()}
                  </div>
                )}
                {showDate && (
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
                )}
                {showQuote && (
                  <div>
                    <button
                      type="button"
                      className="daily-line"
                      onClick={nextQuote}
                      title="点击切换下一句"
                    >
                      <span key={currentQuoteText} className="daily-line-text">
                        {currentQuoteText}
                      </span>
                    </button>
                  </div>
                )}

                {/* 搜索框 */}
                {showSearch && (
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
                        ref={searchInputRef}
                        type="text"
                        placeholder="搜索网页或输入网址"
                        value={query}
                        onFocus={() => setSuggestVisible(true)}
                        onChange={(e) => {
                          setQuery(e.target.value);
                          setSuggestVisible(true);
                          setActiveSuggestIdx(-1);
                        }}
                        onKeyDown={(e) => {
                          if (!suggestVisible || suggestions.length === 0) {
                            if (e.key === 'Escape') {
                              setSuggestVisible(false);
                              e.currentTarget.blur();
                            }
                            return;
                          }
                          if (e.key === 'ArrowDown') {
                            e.preventDefault();
                            setActiveSuggestIdx((prev) => (prev + 1) % suggestions.length);
                          } else if (e.key === 'ArrowUp') {
                            e.preventDefault();
                            setActiveSuggestIdx((prev) =>
                              prev <= 0 ? suggestions.length - 1 : prev - 1
                            );
                          } else if (e.key === 'Escape') {
                            setSuggestVisible(false);
                            setActiveSuggestIdx(-1);
                            e.currentTarget.blur();
                          }
                        }}
                      />

                      {!query && <kbd className="search-kbd">/</kbd>}

                      <button type="submit" className="search-submit" aria-label="搜索">
                        <Search size={21} strokeWidth={1.9} />
                      </button>
                    </form>

                    {suggestVisible && suggestions.length > 0 && (
                      <div className="suggest">
                        {suggestions.map((site, sIdx) => (
                          <a
                            key={site.id}
                            href={site.url}
                            target={linkTarget}
                            rel="noopener noreferrer"
                            className={`suggest-item${sIdx === activeSuggestIdx ? ' active' : ''}`}
                            onMouseEnter={() => setActiveSuggestIdx(sIdx)}
                            onClick={() => {
                              setSuggestVisible(false);
                              setActiveSuggestIdx(-1);
                            }}
                          >
                            <SiteIcon site={site} />
                            <div className="s-meta">
                              <b>{site.name}</b>
                              <small>{site.desc}</small>
                            </div>
                            {site.category && <span className="s-cat">{site.category}</span>}
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </section>
            )}

            {/* 快速访问（编辑态仅保留鼠标拖动调序 + 替换 + 删除） */}
            {showQuick && (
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
                    className={`shortcut-cell${draggedQuickId === site.id ? ' dragging' : ''}${
                      dragOverQuickId === site.id && draggedQuickId !== site.id ? ' drag-over' : ''
                    }`}
                    draggable={editingQuick}
                    onDragStart={() => setDraggedQuickId(site.id)}
                    onDragEnter={() => {
                      if (editingQuick && draggedQuickId && draggedQuickId !== site.id) {
                        setDragOverQuickId(site.id);
                      }
                    }}
                    onDragLeave={() => {
                      if (dragOverQuickId === site.id) setDragOverQuickId(null);
                    }}
                    onDragOver={(e) => {
                      if (editingQuick) e.preventDefault();
                    }}
                    onDrop={() => {
                      setDragOverQuickId(null);
                      handleDropQuickReorder(site.id);
                    }}
                    onDragEnd={() => {
                      setDraggedQuickId(null);
                      setDragOverQuickId(null);
                    }}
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
            )}

            {/* 精选站点（= 探索的前 8 个版本） */}
            {showFeatured && (
            <section className="directory">
              <div className="row">
                <h2>精选站点</h2>
                <div className="chips" role="tablist" aria-label="精选站点分类">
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
                  const starred = activeFavoriteIds.includes(site.id);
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
                        <ArrowUpRight className="card-ext-icon" size={14} strokeWidth={2} />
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
            )}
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
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                  <h2>{view === 'explore' ? '站点分类' : '我的分类'}</h2>
                  <span className="browse-count">共 {filteredBrowseSites.length} 项</span>
                </div>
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
                    {activeCustomCategories.length > 0 && (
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
                      onClick={() => setModal('addFavorite')}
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
                        const starred = activeFavoriteIds.includes(site.id);
                        const canDragFav = view === 'favorites' && !browseQuery.trim() && !browseTag;
                        return (
                          <article
                            key={site.id}
                            className={`card${
                              dragOverFavId === site.id && draggedFavId !== site.id
                                ? ' drag-over'
                                : ''
                            }`}
                            draggable={canDragFav}
                            onDragStart={() => {
                              if (canDragFav) setDraggedFavId(site.id);
                            }}
                            onDragEnter={() => {
                              if (canDragFav && draggedFavId && draggedFavId !== site.id) {
                                setDragOverFavId(site.id);
                              }
                            }}
                            onDragLeave={() => {
                              if (dragOverFavId === site.id) setDragOverFavId(null);
                            }}
                            onDragOver={(e) => {
                              if (canDragFav) e.preventDefault();
                            }}
                            onDrop={() => {
                              setDragOverFavId(null);
                              if (canDragFav) handleDropFavoriteReorder(site.id);
                            }}
                            onDragEnd={() => {
                              setDraggedFavId(null);
                              setDragOverFavId(null);
                            }}
                            onContextMenu={(e) => {
                              if (view === 'favorites') {
                                e.preventDefault();
                                const x = Math.min(e.clientX, window.innerWidth - 176);
                                const y = Math.min(e.clientY, window.innerHeight - 64);
                                setFavContextMenu({ x, y, site });
                              }
                            }}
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
                              <ArrowUpRight className="card-ext-icon" size={14} strokeWidth={2} />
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
                          ? '「我的收藏」目前为空。你可以点击右上角「添加收藏」自建网站与分类标签，或在「探索」中点亮星标收藏。'
                          : '没有找到匹配的网站，换个关键词或分类试试。'}
                      </p>
                      {view === 'favorites' && (
                        <div style={{ display: 'flex', justifyContent: 'center', gap: 10 }}>
                          <button
                            type="button"
                            className="primary-btn"
                            style={{ width: 140 }}
                            onClick={() => setModal('addFavorite')}
                          >
                            添加收藏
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
            版权声明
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
          wallpaperMode={wallpaperMode}
          setWallpaperMode={setWallpaperMode}
          showClock={showClock}
          setShowClock={setShowClock}
          showDate={showDate}
          setShowDate={setShowDate}
          showQuote={showQuote}
          setShowQuote={setShowQuote}
          showSearch={showSearch}
          setShowSearch={setShowSearch}
          showQuick={showQuick}
          setShowQuick={setShowQuick}
          showFeatured={showFeatured}
          setShowFeatured={setShowFeatured}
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

      {modal === 'editFavorite' && editingFavoriteSite && (
        <AddFavoriteModal
          initialSite={editingFavoriteSite}
          customCategories={favoritesCategoryNames}
          onAdd={(payload) => handleUpdateFavoriteSite(editingFavoriteSite, payload)}
          onClose={() => {
            setEditingFavoriteSite(null);
            setModal(null);
          }}
        />
      )}

      {modal === 'manageUserCategories' && (
        <ManageUserCategoriesModal
          categories={activeCustomCategories}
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
          siteName={siteConfig.siteName}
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
          localCount={localFavoriteIds.length}
          cloudCount={(pendingCloudData.favorites || []).length}
          onMerge={handleMergeCloud}
          onUseCloud={handleUseCloudOnly}
          onClose={handleUseCloudOnly}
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

      {modal === 'logoutConfirm' && userProfile && (
        <LogoutConfirmModal
          user={userProfile}
          onConfirm={handleUserLogout}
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

      {favContextMenu && (
        <div
          role="menu"
          className="fav-ctx-menu"
          onClick={(e) => e.stopPropagation()}
          onContextMenu={(e) => e.preventDefault()}
          style={{
            left: favContextMenu.x,
            top: favContextMenu.y,
          }}
        >
          <button
            type="button"
            role="menuitem"
            className="fav-ctx-item"
            onClick={() => {
              const target = favContextMenu.site;
              setFavContextMenu(null);
              setEditingFavoriteSite(target);
              setModal('editFavorite');
            }}
          >
            <Pencil size={14} />
            <span>编辑卡片信息</span>
          </button>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="toast">
          <span className="toast-dot" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
