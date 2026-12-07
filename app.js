/* ==========================================================================
   MOFID MCPI OKR & PRODUCT PORTAL — MAIN APPLICATION LOGIC
   ========================================================================== */
(function () {
  'use strict';

  const STORAGE_KEY = 'MCPI_PORTAL_STATE_V1';
  const SESSION_KEY = 'MCPI_PORTAL_SESSION_V1';

  const PRIORITY_ORDER = { critical: 1, high: 2, medium: 3, low: 4 };
  const PRIORITY_LABELS = {
    critical: 'بحرانی',
    high: 'بالا',
    medium: 'متوسط',
    low: 'پایین'
  };
  const STATUS_LABELS = {
    in_progress: 'در حال انجام',
    done: 'انجام شده',
    not_done: 'وقت نشد'
  };

  let state = null;
  let currentUser = null; // logged-in user object
  let viewAsUsername = null; // admin impersonation
  let activeView = 'dashboard';
  let okrDisplayMode = 'cards';
  let sprintViewMode = 'board';
  let showOnlyUnassigned = false;
  let charts = { status: null, grandObj: null, owner: null };

  // =========================================================================
  // UTILITIES
  // =========================================================================
  const $ = (id) => document.getElementById(id);
  const esc = (str) =>
    String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function nowJalaliStamp() {
    try {
      const d = new Date();
      const dateStr = new Intl.DateTimeFormat('fa-IR-u-nu-latn', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      }).format(d);
      const timeStr = new Intl.DateTimeFormat('fa-IR-u-nu-latn', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      }).format(d);
      return `${dateStr} - ${timeStr}`;
    } catch {
      return new Date().toISOString().slice(0, 16).replace('T', ' ');
    }
  }

  function uid(prefix) {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  }

  function toast(msg, type = 'info') {
    const stack = $('toastStack');
    if (!stack) return;
    const el = document.createElement('div');
    el.className = `toast toast-${type}`;
    el.textContent = msg;
    stack.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
      setTimeout(() => el.remove(), 250);
    }, 3600);
  }

  function parseQuarterTabName(tabName) {
    const s = String(tabName || '').trim();
    const qMatch = s.match(/Q\s*([1-4])/i);
    const quarter = qMatch ? `Q${qMatch[1]}` : 'Q4';
    const y4 = s.match(/(14\d{2}|13\d{2})/);
    const y2 = s.match(/[-_\s/](0[0-9]|9[0-9])$/);
    let year = '1405';
    if (y4) year = y4[1];
    else if (y2) year = y2[1].startsWith('9') ? `13${y2[1]}` : `14${y2[1]}`;
    return { year, quarter };
  }

  function colLetterToIndex(letter) {
    const clean = String(letter || '').trim().toUpperCase();
    let idx = 0;
    for (let i = 0; i < clean.length; i++) {
      idx = idx * 26 + (clean.charCodeAt(i) - 64);
    }
    return Math.max(0, idx - 1);
  }

  function getEffectiveUser() {
    if (!currentUser) return null;
    if (currentUser.role === 'admin' && viewAsUsername && viewAsUsername !== currentUser.username) {
      return state.users.find((u) => u.username === viewAsUsername) || currentUser;
    }
    return currentUser;
  }

  function isEffectiveAdmin() {
    const eff = getEffectiveUser();
    return Boolean(eff && eff.role === 'admin');
  }

  function matchesOwner(itemOwner, user) {
    if (!user) return false;
    const a = String(itemOwner || '').trim().toLowerCase();
    if (!a) return false;
    const candidates = [user.ownerName, user.displayName, user.username, user.email]
      .filter(Boolean)
      .map((x) => x.trim().toLowerCase());
    return candidates.some((c) => a === c || a.includes(c) || c.includes(a));
  }

  // =========================================================================
  // STATE LOAD / SAVE
  // =========================================================================
  function loadState() {
    if (window.MCPI_EXPORTED_STATE) {
      state = deepClone(window.MCPI_EXPORTED_STATE);
      return;
    }
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        state = JSON.parse(raw);
        // Ensure required keys exist
        state.config = Object.assign(deepClone(window.MCPI_SEED.config), state.config || {});
        state.users = state.users || deepClone(window.MCPI_SEED.users);
        state.years = state.years || deepClone(window.MCPI_SEED.years);
        state.quarters = state.quarters || deepClone(window.MCPI_SEED.quarters);
        state.okrs = state.okrs || [];
        state.sprints = state.sprints || [];
        state.tasks = state.tasks || [];
        state.documents = state.documents || [];
        state.standups = state.standups || [];
        state.requests = state.requests || [];
        return;
      }
    } catch (err) {
      console.warn('State parse failed, resetting to seed:', err);
    }
    state = deepClone(window.MCPI_SEED);
    saveState();
  }

  let supabaseSyncTimer = null;

  function getSupabaseCfg() {
    const cfg = window.MCPI_SUPABASE_CONFIG;
    if (!cfg || !cfg.url || !cfg.anonKey) return null;
    return {
      url: String(cfg.url).replace(/\/+$/, ''),
      anonKey: String(cfg.anonKey).trim(),
      table: cfg.table || 'mcpi_portal_state',
      rowId: cfg.rowId || 'main'
    };
  }

  async function pullFromSupabase() {
    const sb = getSupabaseCfg();
    if (!sb) return false;
    try {
      const res = await fetch(
        `${sb.url}/rest/v1/${sb.table}?id=eq.${encodeURIComponent(sb.rowId)}&select=data,updated_at`,
        {
          headers: {
            apikey: sb.anonKey,
            Authorization: `Bearer ${sb.anonKey}`
          }
        }
      );
      if (!res.ok) return false;
      const rows = await res.json();
      if (Array.isArray(rows) && rows.length > 0 && rows[0].data) {
        const remote = rows[0].data;
        state = Object.assign(deepClone(window.MCPI_SEED), remote);
        state.config = Object.assign(deepClone(window.MCPI_SEED.config), remote.config || {});
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        return true;
      }
      // اولین اجرا: ارسال داده‌های اولیه به Supabase
      pushToSupabase(true);
      return false;
    } catch (err) {
      console.warn('Supabase pull error:', err);
      return false;
    }
  }

  function pushToSupabase(immediate) {
    const sb = getSupabaseCfg();
    if (!sb) return;
    const send = async () => {
      try {
        await fetch(`${sb.url}/rest/v1/${sb.table}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            apikey: sb.anonKey,
            Authorization: `Bearer ${sb.anonKey}`,
            Prefer: 'resolution=merge-duplicates'
          },
          body: JSON.stringify({
            id: sb.rowId,
            data: state,
            updated_at: new Date().toISOString()
          })
        });
      } catch (err) {
        console.warn('Supabase push error:', err);
      }
    };
    if (immediate) {
      send();
      return;
    }
    clearTimeout(supabaseSyncTimer);
    supabaseSyncTimer = setTimeout(send, 600);
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.warn('localStorage save error:', err);
    }
    pushToSupabase(false);
  }

  // =========================================================================
  // APPEARANCE & THEME
  // =========================================================================
  function applyAppearance() {
    const cfg = state.config;
    const root = document.documentElement;
    root.setAttribute('data-theme', cfg.theme || 'light');
    root.setAttribute('data-font', cfg.font || 'dana');
    root.setAttribute('data-density', cfg.density || 'comfortable');
    root.style.setProperty('--accent', cfg.accentColor || '#087f80');
    root.style.setProperty('--font-size', `${cfg.fontSize || 14}px`);
    root.style.setProperty('--radius', `${cfg.radius || 16}px`);

    document.body.classList.toggle('no-glass', !cfg.glassEffect);

    const fontLabel = $('authFontLabel');
    if (fontLabel) fontLabel.textContent = cfg.font === 'byekan' ? 'بی یکان (B Yekan)' : 'دانا (Dana)';

    if ($('authBrandTitle')) $('authBrandTitle').textContent = cfg.siteTitle;
    if ($('sidebarSiteTitle')) $('sidebarSiteTitle').textContent = cfg.siteTitle;
    if ($('sidebarSiteSubtitle')) $('sidebarSiteSubtitle').textContent = cfg.siteSubtitle;
    if ($('headerBadgeText')) $('headerBadgeText').textContent = cfg.headerBadge;
    if ($('footerMainText')) $('footerMainText').textContent = cfg.footerText;
    if ($('footerCopyText')) $('footerCopyText').textContent = cfg.footerCopy;

    const logoWrap = $('headerLogoWrap');
    if (logoWrap) logoWrap.classList.toggle('hidden', !cfg.showLogo);

    const header = $('appHeader');
    if (header) {
      header.style.position = cfg.stickyHeader ? 'sticky' : 'relative';
      header.style.background = cfg.headerBg ? cfg.headerBg : '';
    }

    const footer = $('appFooter');
    if (footer) footer.classList.toggle('hidden', !cfg.showFooter);

    const chartsWrap = $('dashboardChartsWrap');
    if (chartsWrap) chartsWrap.classList.toggle('hidden', !cfg.showCharts);
  }

  // =========================================================================
  // AUTHENTICATION
  // =========================================================================
  function renderQuickUserChips() {
    const wrap = $('quickUserChips');
    if (!wrap) return;
    wrap.innerHTML = state.users
      .map(
        (u) =>
          `<button type="button" class="quick-chip" data-user="${esc(u.username)}">${esc(u.username)} ${
            u.role === 'admin' ? '👑' : ''
          }</button>`
      )
      .join('');
    wrap.querySelectorAll('.quick-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        $('loginUsername').value = btn.dataset.user;
        $('loginPassword').focus();
      });
    });
  }

  function showAuthBox(boxId) {
    ['loginBox', 'forceChangeBox', 'recoveryBox'].forEach((id) => {
      const el = $(id);
      if (el) el.classList.toggle('hidden', id !== boxId);
    });
  }

  function completeLogin(user) {
    currentUser = user;
    viewAsUsername = user.username;
    try {
      sessionStorage.setItem(SESSION_KEY, user.username);
    } catch {}
    $('authView').classList.add('hidden');
    $('appShell').classList.remove('hidden');
    initAppWorkspace();
    toast(`خوش آمدید ${user.displayName}`, 'success');
  }

  function logout() {
    currentUser = null;
    viewAsUsername = null;
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch {}
    $('appShell').classList.add('hidden');
    $('authView').classList.remove('hidden');
    showAuthBox('loginBox');
    $('loginPassword').value = '';
  }

  // =========================================================================
  // WORKSPACE INIT & NAVIGATION
  // =========================================================================
  function initAppWorkspace() {
    const eff = getEffectiveUser();
    const admin = isEffectiveAdmin();

    $('userAvatar').textContent = eff.initials || eff.username.slice(0, 2).toUpperCase();
    $('userDisplayName').textContent = eff.displayName;
    $('userRoleBadge').textContent = eff.role === 'admin' ? 'مالک محصول · مدیر کل' : 'عضو تیم MCPI';

    // Admin View-As Switcher (visible only when actual logged-in user is admin)
    const viewAsBox = $('adminViewAsBox');
    if (currentUser.role === 'admin') {
      viewAsBox.classList.remove('hidden');
      const sel = $('viewAsSelect');
      sel.innerHTML = state.users
        .map(
          (u) =>
            `<option value="${esc(u.username)}" ${u.username === viewAsUsername ? 'selected' : ''}>${esc(
              u.displayName
            )} (${u.role === 'admin' ? 'مدیر' : 'عضو'})</option>`
        )
        .join('');
    } else {
      viewAsBox.classList.add('hidden');
    }

    // Role-based visibility
    document.querySelectorAll('.admin-only').forEach((el) => {
      el.classList.toggle('hidden', !admin);
    });

    populateGlobalFilters();
    updateNavBadges();
    switchView(activeView);
  }

  function switchView(viewName) {
    activeView = viewName;
    document.querySelectorAll('.view-section').forEach((sec) => {
      sec.classList.toggle('hidden', sec.id !== `view-${viewName}`);
      sec.classList.toggle('active', sec.id === `view-${viewName}`);
    });
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === viewName);
    });

    const titles = {
      dashboard: ['داشبورد و گزارشات گرافی', 'نمای جامع اهداف فصلی، اسپرینت‌ها و درصد پیشرفت تیم'],
      okr: ['مدیریت OKR ها', 'پایش اهداف، خط مبنا، تارگت، وضعیت و یادداشت‌ها به تفکیک فصل و سال'],
      sprints: ['اسپرینت و بک‌لاگ (Jira)', 'مدیریت تسک‌های اسپرینت فعال، بک‌لاگ و اولویت‌بندی'],
      documents: ['داکیومنت‌ها و دانش تیم', 'مستندات فرآیندی و فنی با کنترل سطح دسترسی'],
      standups: ['جلسات دیلی استندآپ', 'ثبت صورت‌جلسه و ارسال ایمیل خودکار به اعضای تیم'],
      requests: ['درخواست‌ها و گپ و گفت', 'ارتباط مستقیم با مالک محصول (m.haeri@emofid.com)'],
      reports: ['گزارش‌گیری و خروجی', 'خروجی اکسل (قالب OKR-MCPI)، PDF استاندارد و HTML کامل'],
      settings: ['تنظیمات و گوگل شیت', 'شخصی‌سازی ظاهر، فونت، دارک مود و همگام‌سازی گوگل شیت']
    };
    const [t, s] = titles[viewName] || ['پنل OKR مفید', ''];
    $('pageTitle').textContent = t;
    $('pageSubtitle').textContent = s;

    const showFilters = ['dashboard', 'okr', 'sprints', 'reports'].includes(viewName);
    $('globalFilterBar').classList.toggle('hidden', !showFilters);

    // Close mobile sidebar
    $('sidebar').classList.remove('open');
    $('sidebarBackdrop').classList.add('hidden');

    renderCurrentView();
  }

  function renderCurrentView() {
    updateNavBadges();
    if (activeView === 'dashboard') renderDashboard();
    else if (activeView === 'okr') renderOkrView();
    else if (activeView === 'sprints') renderSprintsView();
    else if (activeView === 'documents') renderDocumentsView();
    else if (activeView === 'standups') renderStandupsView();
    else if (activeView === 'requests') renderRequestsView();
    else if (activeView === 'reports') renderReportsView();
    else if (activeView === 'settings') renderSettingsView();
  }

  // =========================================================================
  // GLOBAL FILTERS & SCOPED DATA
  // =========================================================================
  function populateGlobalFilters() {
    const yearSel = $('filterYear');
    const qSel = $('filterQuarter');
    const ownerSel = $('filterOwner');
    const grandSel = $('filterGrandObj');

    const prevYear = yearSel.value || 'all';
    const prevQ = qSel.value || 'all';
    const prevOwner = ownerSel.value || 'all';
    const prevGrand = grandSel.value || 'all';

    const years = Array.from(new Set([...state.years, ...state.okrs.map((o) => o.year).filter(Boolean)])).sort().reverse();
    yearSel.innerHTML = `<option value="all">همه سال‌ها</option>` + years.map((y) => `<option value="${esc(y)}">${esc(y)}</option>`).join('');
    yearSel.value = years.includes(prevYear) ? prevYear : 'all';

    const quarters = ['Q1', 'Q2', 'Q3', 'Q4'];
    qSel.innerHTML = `<option value="all">همه فصل‌ها</option>` + quarters.map((q) => `<option value="${q}">${q}</option>`).join('');
    qSel.value = quarters.includes(prevQ) ? prevQ : 'all';

    const eff = getEffectiveUser();
    const admin = isEffectiveAdmin();
    $('filterOwnerWrap').classList.toggle('hidden', !admin);
    if (admin) {
      const owners = Array.from(
        new Set([
          ...state.users.map((u) => u.ownerName).filter(Boolean),
          ...state.okrs.map((o) => o.owner).filter(Boolean)
        ])
      );
      ownerSel.innerHTML =
        `<option value="all">همه اعضا</option><option value="__unassigned__">★ بدون مسئول</option>` +
        owners.map((o) => `<option value="${esc(o)}">${esc(o)}</option>`).join('');
      ownerSel.value = prevOwner;
    } else {
      ownerSel.innerHTML = `<option value="${esc(eff.ownerName)}">${esc(eff.displayName)}</option>`;
    }

    const grands = Array.from(new Set(state.okrs.map((o) => o.grandObjective).filter(Boolean)));
    grandSel.innerHTML = `<option value="all">همه حوزه‌ها</option>` + grands.map((g) => `<option value="${esc(g)}">${esc(g)}</option>`).join('');
    grandSel.value = grands.includes(prevGrand) ? prevGrand : 'all';
  }

  function getFilteredOkrs() {
    const eff = getEffectiveUser();
    const admin = isEffectiveAdmin();
    const fYear = $('filterYear').value;
    const fQ = $('filterQuarter').value;
    const fOwner = $('filterOwner').value;
    const fGrand = $('filterGrandObj').value;
    const fStatus = $('filterStatus').value;
    const fPrio = $('filterPriority').value;
    const q = ($('filterSearch').value || '').trim().toLowerCase();

    return state.okrs
      .filter((o) => {
        if (!admin && !matchesOwner(o.owner, eff) && !o.visibleToAll) return false;
        if (showOnlyUnassigned && (o.owner || o.visibleToAll)) return false;
        if (fYear !== 'all' && o.year !== fYear) return false;
        if (fQ !== 'all' && o.quarter !== fQ) return false;
        if (admin && fOwner === '__unassigned__' && o.owner) return false;
        if (admin && fOwner !== 'all' && fOwner !== '__unassigned__' && o.owner !== fOwner) return false;
        if (fGrand !== 'all' && o.grandObjective !== fGrand) return false;
        if (fStatus !== 'all' && o.status !== fStatus) return false;
        if (fPrio !== 'all' && o.priority !== fPrio) return false;
        if (q) {
          const hay = `${o.grandObjective} ${o.objectiveTitle} ${o.description} ${o.owner} ${o.note}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => (PRIORITY_ORDER[a.priority] || 9) - (PRIORITY_ORDER[b.priority] || 9));
  }

  function getFilteredTasks() {
    const eff = getEffectiveUser();
    const admin = isEffectiveAdmin();
    const fYear = $('filterYear').value;
    const fQ = $('filterQuarter').value;
    const fOwner = $('filterOwner').value;
    const fStatus = $('filterStatus').value;
    const fPrio = $('filterPriority').value;
    const q = ($('filterSearch').value || '').trim().toLowerCase();

    return state.tasks
      .filter((t) => {
        if (!admin && !matchesOwner(t.owner, eff) && !t.visibleToAll) return false;
        if (fYear !== 'all' && t.year !== fYear) return false;
        if (fQ !== 'all' && t.quarter !== fQ) return false;
        if (admin && fOwner === '__unassigned__' && t.owner) return false;
        if (admin && fOwner !== 'all' && fOwner !== '__unassigned__' && t.owner !== fOwner) return false;
        if (fStatus !== 'all' && t.status !== fStatus) return false;
        if (fPrio !== 'all' && t.priority !== fPrio) return false;
        if (q) {
          const hay = `${t.id} ${t.title} ${t.description} ${t.owner} ${t.note}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => (PRIORITY_ORDER[a.priority] || 9) - (PRIORITY_ORDER[b.priority] || 9));
  }

  function updateNavBadges() {
    const admin = isEffectiveAdmin();
    const unassignedCount = state.okrs.filter((o) => !o.owner && !o.visibleToAll).length;
    const uBadge = $('unassignedNavBadge');
    const uBanner = $('unassignedBanner');
    if (admin && unassignedCount > 0) {
      uBadge.classList.remove('hidden');
      uBadge.textContent = `★ ${unassignedCount}`;
      uBanner.classList.remove('hidden');
      $('unassignedBannerMsg').textContent = `${unassignedCount} هدف (OKR) بدون مسئول (Owner) ثبت شده است. لطفاً مسئول مشخص کنید یا برای کل تیم منتشر نمایید.`;
    } else {
      uBadge.classList.add('hidden');
      uBanner.classList.add('hidden');
    }

    const pendingReqs = state.requests.filter((r) => r.status === 'pending').length;
    const rBadge = $('requestsNavBadge');
    if (pendingReqs > 0) {
      rBadge.classList.remove('hidden');
      rBadge.textContent = pendingReqs;
    } else {
      rBadge.classList.add('hidden');
    }
  }

  // =========================================================================
  // VIEW 1: DASHBOARD & CHARTS
  // =========================================================================
  function renderDashboard() {
    const okrs = getFilteredOkrs();
    const tasks = getFilteredTasks();
    const total = okrs.length;
    const done = okrs.filter((o) => o.status === 'done').length;
    const inProg = okrs.filter((o) => o.status === 'in_progress').length;
    const notDone = okrs.filter((o) => o.status === 'not_done').length;
    const avgProg = total ? Math.round(okrs.reduce((s, o) => s + Number(o.progress || 0), 0) / total) : 0;

    $('dashboardKpis').innerHTML = `
      <div class="kpi-card glass-panel">
        <span class="kpi-label">کل اهداف (OKR)</span>
        <strong class="kpi-val">${total}</strong>
        <small class="muted-text">مطابق فیلتر فعال</small>
      </div>
      <div class="kpi-card glass-panel kpi-success">
        <span class="kpi-label">انجام شده</span>
        <strong class="kpi-val">${done}</strong>
        <small class="muted-text">${total ? Math.round((done / total) * 100) : 0}% از کل</small>
      </div>
      <div class="kpi-card glass-panel kpi-info">
        <span class="kpi-label">در حال انجام</span>
        <strong class="kpi-val">${inProg}</strong>
        <small class="muted-text">میانگین پیشرفت: ${avgProg}%</small>
      </div>
      <div class="kpi-card glass-panel kpi-danger">
        <span class="kpi-label">وقت نشد</span>
        <strong class="kpi-val">${notDone}</strong>
        <small class="muted-text">نیازمند بازبینی در اسپرینت بعد</small>
      </div>
      <div class="kpi-card glass-panel kpi-accent">
        <span class="kpi-label">تسک‌های اسپرینت و بک‌لاگ</span>
        <strong class="kpi-val">${tasks.length}</strong>
        <small class="muted-text">${tasks.filter((t) => t.status === 'done').length} تکمیل‌شده</small>
      </div>
    `;

    if (state.config.showCharts && window.Chart) {
      renderDashboardCharts(okrs, tasks, { done, inProg, notDone });
    }

    renderMemberBreakdown(okrs, tasks);
    renderPrioritySnapshot(okrs);
  }

  function renderDashboardCharts(okrs, tasks, counts) {
    const isDark = state.config.theme === 'dark';
    const textColor = isDark ? '#e2e8f0' : '#1e293b';
    const gridColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)';

    // 1. Status Donut
    if (charts.status) charts.status.destroy();
    const ctx1 = $('statusDonutChart');
    if (ctx1) {
      charts.status = new Chart(ctx1, {
        type: 'doughnut',
        data: {
          labels: ['انجام شده', 'در حال انجام', 'وقت نشد'],
          datasets: [
            {
              data: [counts.done, counts.inProg, counts.notDone],
              backgroundColor: ['#10b981', '#087f80', '#ef4444'],
              borderWidth: 0
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { position: 'bottom', labels: { color: textColor, font: { family: 'inherit' } } } }
        }
      });
    }

    // 2. Grand Objective Bar
    if (charts.grandObj) charts.grandObj.destroy();
    const ctx2 = $('grandObjBarChart');
    if (ctx2) {
      const grandMap = {};
      okrs.forEach((o) => {
        const g = o.grandObjective || 'سایر';
        if (!grandMap[g]) grandMap[g] = [];
        grandMap[g].push(Number(o.progress || 0));
      });
      const labels = Object.keys(grandMap);
      const avgs = labels.map((l) => Math.round(grandMap[l].reduce((a, b) => a + b, 0) / grandMap[l].length));
      charts.grandObj = new Chart(ctx2, {
        type: 'bar',
        data: {
          labels,
          datasets: [
            {
              label: 'میانگین پیشرفت (%)',
              data: avgs,
              backgroundColor: state.config.accentColor || '#087f80',
              borderRadius: 8
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            y: { beginAtZero: true, max: 100, ticks: { color: textColor }, grid: { color: gridColor } },
            x: { ticks: { color: textColor }, grid: { display: false } }
          },
          plugins: { legend: { display: false } }
        }
      });
    }

    // 3. Owner Compare
    if (charts.owner) charts.owner.destroy();
    const ctx3 = $('ownerCompareChart');
    const comparePanel = $('teamComparePanel');
    if (comparePanel) comparePanel.classList.toggle('hidden', !isEffectiveAdmin());
    if (ctx3 && isEffectiveAdmin()) {
      const members = state.users.filter((u) => u.role !== 'admin');
      const labels = members.map((m) => m.ownerName);
      const okrProg = members.map((m) => {
        const mine = okrs.filter((o) => matchesOwner(o.owner, m));
        return mine.length ? Math.round(mine.reduce((s, o) => s + Number(o.progress || 0), 0) / mine.length) : 0;
      });
      const taskProg = members.map((m) => {
        const mine = tasks.filter((t) => matchesOwner(t.owner, m));
        return mine.length ? Math.round(mine.reduce((s, t) => s + Number(t.progress || 0), 0) / mine.length) : 0;
      });
      charts.owner = new Chart(ctx3, {
        type: 'bar',
        data: {
          labels,
          datasets: [
            { label: 'میانگین پیشرفت OKR (%)', data: okrProg, backgroundColor: '#087f80', borderRadius: 6 },
            { label: 'میانگین پیشرفت تسک‌ها (%)', data: taskProg, backgroundColor: '#3b82f6', borderRadius: 6 }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            y: { beginAtZero: true, max: 100, ticks: { color: textColor }, grid: { color: gridColor } },
            x: { ticks: { color: textColor }, grid: { display: false } }
          },
          plugins: { legend: { position: 'bottom', labels: { color: textColor } } }
        }
      });
    }
  }

  function renderMemberBreakdown(okrs, tasks) {
    const grid = $('memberBreakdownGrid');
    const admin = isEffectiveAdmin();
    const eff = getEffectiveUser();
    const members = admin ? state.users.filter((u) => u.role !== 'admin') : [eff];
    $('breakdownTitle').textContent = admin ? 'گزارش تفکیکی فرد به فرد تیم' : `خلاصه عملکرد شما (${eff.displayName})`;

    grid.innerHTML = members
      .map((m) => {
        const mOkrs = okrs.filter((o) => matchesOwner(o.owner, m));
        const mTasks = tasks.filter((t) => matchesOwner(t.owner, m));
        const backlogCount = mTasks.filter((t) => t.sprintId === 'backlog').length;
        const activeCount = mTasks.filter((t) => t.sprintId !== 'backlog').length;
        const doneCount = mOkrs.filter((o) => o.status === 'done').length;
        const avg = mOkrs.length ? Math.round(mOkrs.reduce((s, o) => s + Number(o.progress || 0), 0) / mOkrs.length) : 0;
        return `
          <article class="member-card glass-panel">
            <div class="member-card-head">
              <div class="user-avatar sm">${esc(m.initials || 'U')}</div>
              <div>
                <strong>${esc(m.displayName)}</strong>
                <small class="muted-text">${esc(m.email)}</small>
              </div>
              <span class="badge-pill badge-teal">${avg}%</span>
            </div>
            <div class="progress-track"><div class="progress-fill" style="width:${avg}%"></div></div>
            <div class="member-stats-row">
              <span>🎯 OKR: <strong>${mOkrs.length}</strong> (${doneCount} انجام‌شده)</span>
              <span>⚡ اسپرینت: <strong>${activeCount}</strong></span>
              <span>📥 بک‌لاگ: <strong>${backlogCount}</strong></span>
            </div>
          </article>
        `;
      })
      .join('');
  }

  function renderPrioritySnapshot(okrs) {
    const list = $('prioritySnapshotList');
    if (!okrs.length) {
      list.innerHTML = `<div class="empty-state glass-panel">موردی مطابق فیلترهای فعال یافت نشد.</div>`;
      return;
    }
    list.innerHTML = okrs
      .slice(0, 8)
      .map(
        (o) => `
        <div class="priority-row glass-panel">
          <div class="priority-row-main">
            <span class="prio-badge prio-${esc(o.priority)}">${esc(PRIORITY_LABELS[o.priority] || o.priority)}</span>
            <strong>${esc(o.objectiveTitle)}</strong>
            <span class="muted-text">(${esc(o.grandObjective)} · ${esc(o.owner || '★ بدون مسئول')})</span>
          </div>
          <div class="priority-row-meta">
            <span class="status-badge status-${esc(o.status)}">${esc(STATUS_LABELS[o.status] || o.status)}</span>
            <strong>${Number(o.progress || 0)}%</strong>
          </div>
        </div>
      `
      )
      .join('');
  }

  // =========================================================================
  // VIEW 2: OKR MANAGEMENT
  // =========================================================================
  function renderOkrView() {
    const okrs = getFilteredOkrs();
    $('okrCountBadge').textContent = `${okrs.length} هدف`;
    const container = $('okrContainer');
    const admin = isEffectiveAdmin();

    if (!okrs.length) {
      container.innerHTML = `<div class="empty-state glass-panel">هیچ OKR ای مطابق فیلترهای انتخابی یافت نشد.</div>`;
      return;
    }

    if (okrDisplayMode === 'table') {
      container.innerHTML = `
        <div class="panel glass-panel table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>فصل / سال</th>
                <th>حوزه هدف</th>
                <th>عنوان هدف و شرح نتیجه</th>
                <th>خط مبنا (Baseline)</th>
                <th>هدف (Target)</th>
                <th>مسئول</th>
                <th>وضعیت</th>
                <th>پیشرفت</th>
                <th>یادداشت</th>
                <th>عملیات</th>
              </tr>
            </thead>
            <tbody>
              ${okrs
                .map(
                  (o) => `
                <tr>
                  <td>${esc(o.quarter)} - ${esc(o.year)}</td>
                  <td><span class="badge-pill badge-info">${esc(o.grandObjective)}</span></td>
                  <td><strong>${esc(o.objectiveTitle)}</strong><div class="muted-text small-pre">${esc(o.description)}</div></td>
                  <td>${esc(o.baseline)}</td>
                  <td>${esc(o.target)}</td>
                  <td>${o.owner ? esc(o.owner) : '<span class="star-tag">★ بدون مسئول</span>'}</td>
                  <td><span class="status-badge status-${esc(o.status)}">${esc(STATUS_LABELS[o.status])}</span></td>
                  <td><strong>${Number(o.progress || 0)}%</strong></td>
                  <td>${esc(o.note || '—')}</td>
                  <td>
                    <button type="button" class="btn btn-ghost btn-xs" data-okr-detail="${esc(o.id)}">جزئیات / کامنت</button>
                  </td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      `;
    } else {
      container.innerHTML = `<div class="okr-cards-grid">${okrs
        .map(
          (o) => `
          <article class="okr-card glass-panel ${!o.owner && !o.visibleToAll ? 'unassigned-card' : ''}">
            <div class="okr-card-top">
              <div class="okr-tags">
                <span class="badge-pill badge-teal">${esc(o.quarter)} · ${esc(o.year)}</span>
                <span class="badge-pill badge-info">${esc(o.grandObjective)}</span>
                <span class="prio-badge prio-${esc(o.priority)}">${esc(PRIORITY_LABELS[o.priority] || o.priority)}</span>
              </div>
              <span class="status-badge status-${esc(o.status)}">${esc(STATUS_LABELS[o.status])}</span>
            </div>
            <h3 class="okr-title">${esc(o.objectiveTitle)}</h3>
            <p class="okr-desc">${esc(o.description)}</p>
            <div class="okr-metrics">
              <div><small>خط مبنا (Baseline):</small><span>${esc(o.baseline || '—')}</span></div>
              <div><small>مقدار هدف (Target):</small><span>${esc(o.target || '—')}</span></div>
            </div>
            <div class="okr-progress-row">
              <span>پیشرفت: <strong>${Number(o.progress || 0)}%</strong></span>
              <div class="progress-track"><div class="progress-fill" style="width:${Number(o.progress || 0)}%"></div></div>
            </div>
            ${o.note ? `<div class="okr-note">📝 <strong>یادداشت:</strong> ${esc(o.note)}</div>` : ''}
            <div class="okr-card-foot">
              <span class="owner-pill">👤 ${o.owner ? esc(o.owner) : '★ بدون مسئول'} ${o.visibleToAll ? '(عمومی)' : ''}</span>
              <div class="btn-row">
                <button type="button" class="btn btn-outline btn-xs" data-okr-detail="${esc(o.id)}">
                  💬 کامنت و فیدبک (${(o.comments || []).length + (o.feedbacks || []).length})
                </button>
                ${
                  admin
                    ? `<button type="button" class="btn btn-ghost btn-xs" data-okr-edit="${esc(o.id)}">✏️ ویرایش</button>`
                    : ''
                }
              </div>
            </div>
          </article>
        `
        )
        .join('')}</div>`;
    }

    container.querySelectorAll('[data-okr-detail]').forEach((btn) => {
      btn.addEventListener('click', () => openOkrDetailModal(btn.dataset.okrDetail));
    });
    container.querySelectorAll('[data-okr-edit]').forEach((btn) => {
      btn.addEventListener('click', () => openOkrFormModal(btn.dataset.okrEdit));
    });
  }

  function openOkrDetailModal(okrId) {
    const o = state.okrs.find((x) => x.id === okrId);
    if (!o) return;
    const admin = isEffectiveAdmin();
    const eff = getEffectiveUser();

    const html = `
      <div class="stack-md">
        <div class="okr-metrics">
          <div><small>حوزه هدف:</small><strong>${esc(o.grandObjective)}</strong></div>
          <div><small>مسئول:</small><strong>${esc(o.owner || 'بدون مسئول')}</strong></div>
          <div><small>خط مبنا:</small><span>${esc(o.baseline || '—')}</span></div>
          <div><small>هدف:</small><span>${esc(o.target || '—')}</span></div>
        </div>

        <form id="okrQuickUpdateForm" class="sub-box stack-sm">
          <h4>به‌روزرسانی وضعیت، پیشرفت و یادداشت</h4>
          <div class="grid-2">
            <div class="field">
              <label>وضعیت</label>
              <select id="mOkrStatus">
                <option value="in_progress" ${o.status === 'in_progress' ? 'selected' : ''}>در حال انجام</option>
                <option value="done" ${o.status === 'done' ? 'selected' : ''}>انجام شده</option>
                <option value="not_done" ${o.status === 'not_done' ? 'selected' : ''}>وقت نشد</option>
              </select>
            </div>
            <div class="field">
              <label>درصد پیشرفت (<span id="mOkrProgVal">${Number(o.progress || 0)}</span>%)</label>
              <input id="mOkrProg" type="range" min="0" max="100" step="5" value="${Number(o.progress || 0)}" />
            </div>
          </div>
          <div class="field">
            <label>یادداشت (ستون M)</label>
            <textarea id="mOkrNote" rows="2">${esc(o.note || '')}</textarea>
          </div>
          <button type="submit" class="btn btn-primary btn-sm">ذخیره تغییرات</button>
        </form>

        <div class="sub-box stack-sm">
          <h4>فیدبک مدیر و پاسخ فرد (${(o.feedbacks || []).length})</h4>
          ${
            (o.feedbacks || []).length
              ? o.feedbacks
                  .map(
                    (fb) => `
              <div class="feedback-item">
                <div class="fb-head"><strong>👑 ${esc(fb.author)}</strong><small>${esc(fb.createdAt)}</small></div>
                <p>${esc(fb.text)}</p>
                ${(fb.replies || [])
                  .map(
                    (r) =>
                      `<div class="fb-reply"><strong>↩️ ${esc(r.author)}</strong> <small>${esc(r.createdAt)}</small><p>${esc(
                        r.text
                      )}</p></div>`
                  )
                  .join('')}
                <div class="input-with-btn">
                  <input type="text" class="fb-reply-input" data-fb-id="${esc(fb.id)}" placeholder="پاسخ به فیدبک..." />
                  <button type="button" class="btn btn-outline btn-xs fb-reply-btn" data-fb-id="${esc(fb.id)}">ارسال پاسخ</button>
                </div>
              </div>
            `
                  )
                  .join('')
              : '<p class="muted-text">هنوز فیدبکی ثبت نشده است.</p>'
          }
          ${
            admin
              ? `<div class="input-with-btn">
                  <input type="text" id="newFeedbackInput" placeholder="ثبت فیدبک مدیریتی جدید..." />
                  <button type="button" class="btn btn-accent btn-xs" id="addFeedbackBtn">ثبت فیدبک</button>
                </div>`
              : ''
          }
        </div>

        <div class="sub-box stack-sm">
          <h4>کامنت‌های پیگیری (${(o.comments || []).length})</h4>
          ${
            (o.comments || []).length
              ? o.comments
                  .map(
                    (c) =>
                      `<div class="comment-item"><strong>${esc(c.author)}</strong> <small>${esc(c.createdAt)}</small><p>${esc(
                        c.text
                      )}</p></div>`
                  )
                  .join('')
              : '<p class="muted-text">کامنتی ثبت نشده است.</p>'
          }
          <div class="input-with-btn">
            <input type="text" id="newCommentInput" placeholder="نوشتن کامنت جدید..." />
            <button type="button" class="btn btn-outline btn-xs" id="addCommentBtn">ارسال کامنت</button>
          </div>
        </div>
      </div>
    `;

    openModal(o.objectiveTitle, html);

    $('mOkrProg').addEventListener('input', (e) => {
      $('mOkrProgVal').textContent = e.target.value;
    });

    $('okrQuickUpdateForm').addEventListener('submit', (e) => {
      e.preventDefault();
      o.status = $('mOkrStatus').value;
      o.progress = Number($('mOkrProg').value);
      o.note = $('mOkrNote').value.trim();
      saveState();
      renderCurrentView();
      toast('وضعیت و یادداشت OKR ذخیره شد.', 'success');
      closeModal();
    });

    const addFbBtn = $('addFeedbackBtn');
    if (addFbBtn) {
      addFbBtn.addEventListener('click', () => {
        const txt = $('newFeedbackInput').value.trim();
        if (!txt) return;
        o.feedbacks = o.feedbacks || [];
        o.feedbacks.push({ id: uid('fb'), author: eff.username, text: txt, createdAt: nowJalaliStamp(), replies: [] });
        saveState();
        openOkrDetailModal(okrId);
      });
    }

    document.querySelectorAll('.fb-reply-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const fbId = btn.dataset.fbId;
        const inp = document.querySelector(`.fb-reply-input[data-fb-id="${fbId}"]`);
        const txt = inp ? inp.value.trim() : '';
        if (!txt) return;
        const fb = (o.feedbacks || []).find((x) => x.id === fbId);
        if (fb) {
          fb.replies = fb.replies || [];
          fb.replies.push({ author: eff.displayName, text: txt, createdAt: nowJalaliStamp() });
          saveState();
          openOkrDetailModal(okrId);
        }
      });
    });

    $('addCommentBtn').addEventListener('click', () => {
      const txt = $('newCommentInput').value.trim();
      if (!txt) return;
      o.comments = o.comments || [];
      o.comments.push({ id: uid('c'), author: eff.displayName, authorUser: eff.username, text: txt, createdAt: nowJalaliStamp() });
      saveState();
      openOkrDetailModal(okrId);
    });
  }

  function openOkrFormModal(okrId = null) {
    const existing = okrId ? state.okrs.find((x) => x.id === okrId) : null;
    const o = existing || {
      year: state.years[0] || '1405',
      quarter: 'Q4',
      grandObjective: 'workflow',
      objectiveTitle: '',
      description: '',
      baseline: '',
      target: '',
      owner: '',
      visibleToAll: false,
      status: 'in_progress',
      progress: 0,
      priority: 'medium',
      note: ''
    };
    const ownerOpts =
      `<option value="">★ بدون مسئول</option>` +
      state.users
        .map((u) => `<option value="${esc(u.ownerName)}" ${o.owner === u.ownerName ? 'selected' : ''}>${esc(u.displayName)}</option>`)
        .join('');

    const html = `
      <form id="okrEditForm" class="stack-md">
        <div class="grid-2">
          <div class="field"><label>سال</label><input id="fOkrYear" value="${esc(o.year)}" required /></div>
          <div class="field"><label>فصل</label>
            <select id="fOkrQuarter">
              ${['Q1', 'Q2', 'Q3', 'Q4'].map((q) => `<option value="${q}" ${o.quarter === q ? 'selected' : ''}>${q}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="grid-2">
          <div class="field"><label>حوزه هدف (Grand Objective)</label><input id="fOkrGrand" value="${esc(o.grandObjective)}" required /></div>
          <div class="field"><label>اولویت</label>
            <select id="fOkrPrio">
              ${Object.entries(PRIORITY_LABELS)
                .map(([k, v]) => `<option value="${k}" ${o.priority === k ? 'selected' : ''}>${v}</option>`)
                .join('')}
            </select>
          </div>
        </div>
        <div class="field"><label>عنوان هدف</label><input id="fOkrTitle" value="${esc(o.objectiveTitle)}" required /></div>
        <div class="field"><label>شرح دقیق نتیجه</label><textarea id="fOkrDesc" rows="3">${esc(o.description)}</textarea></div>
        <div class="grid-2">
          <div class="field"><label>خط مبنا (Baseline)</label><input id="fOkrBase" value="${esc(o.baseline)}" /></div>
          <div class="field"><label>مقدار هدف (Target)</label><input id="fOkrTarget" value="${esc(o.target)}" /></div>
        </div>
        <div class="grid-2">
          <div class="field"><label>مسئول (Owner)</label><select id="fOkrOwner">${ownerOpts}</select></div>
          <div class="field"><label>وضعیت</label>
            <select id="fOkrStatus">
              <option value="in_progress" ${o.status === 'in_progress' ? 'selected' : ''}>در حال انجام</option>
              <option value="done" ${o.status === 'done' ? 'selected' : ''}>انجام شده</option>
              <option value="not_done" ${o.status === 'not_done' ? 'selected' : ''}>وقت نشد</option>
            </select>
          </div>
        </div>
        <label class="switch-row"><input type="checkbox" id="fOkrVisAll" ${o.visibleToAll ? 'checked' : ''} /> قابل مشاهده برای کل تیم</label>
        <div class="field"><label>یادداشت</label><textarea id="fOkrNote" rows="2">${esc(o.note || '')}</textarea></div>
        <div class="btn-row">
          <button type="submit" class="btn btn-primary">${existing ? 'ذخیره تغییرات' : 'ایجاد OKR'}</button>
          ${existing ? `<button type="button" class="btn btn-danger-outline" id="deleteOkrBtn">حذف این OKR</button>` : ''}
        </div>
      </form>
    `;
    openModal(existing ? 'ویرایش OKR' : 'افزودن OKR جدید', html);

    $('okrEditForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const payload = {
        year: $('fOkrYear').value.trim(),
        quarter: $('fOkrQuarter').value,
        grandObjective: $('fOkrGrand').value.trim(),
        objectiveTitle: $('fOkrTitle').value.trim(),
        description: $('fOkrDesc').value.trim(),
        baseline: $('fOkrBase').value.trim(),
        target: $('fOkrTarget').value.trim(),
        owner: $('fOkrOwner').value,
        visibleToAll: $('fOkrVisAll').checked,
        status: $('fOkrStatus').value,
        priority: $('fOkrPrio').value,
        note: $('fOkrNote').value.trim()
      };
      if (existing) {
        Object.assign(existing, payload);
      } else {
        state.okrs.unshift(
          Object.assign(
            {
              id: uid('okr'),
              sheetTab: `${payload.quarter} - ${payload.year.slice(-2)}`,
              progress: payload.status === 'done' ? 100 : 0,
              comments: [],
              feedbacks: []
            },
            payload
          )
        );
      }
      saveState();
      populateGlobalFilters();
      renderCurrentView();
      closeModal();
      toast('OKR با موفقیت ذخیره شد.', 'success');
    });

    const delBtn = $('deleteOkrBtn');
    if (delBtn && existing) {
      delBtn.addEventListener('click', () => {
        if (!confirm('آیا از حذف این OKR مطمئن هستید؟')) return;
        state.okrs = state.okrs.filter((x) => x.id !== existing.id);
        saveState();
        renderCurrentView();
        closeModal();
        toast('OKR حذف شد.', 'info');
      });
    }
  }

  // =========================================================================
  // VIEW 3: SPRINTS & BACKLOG
  // =========================================================================
  function renderSprintsView() {
    const sel = $('activeSprintSelect');
    const prev = sel.value;
    sel.innerHTML = state.sprints
      .map((s) => `<option value="${esc(s.id)}">${esc(s.name)} ${s.active ? '(فعال)' : ''}</option>`)
      .join('');
    if (prev && state.sprints.some((s) => s.id === prev)) sel.value = prev;
    else {
      const act = state.sprints.find((s) => s.active) || state.sprints[0];
      if (act) sel.value = act.id;
    }

    const sprint = state.sprints.find((s) => s.id === sel.value);
    const allTasks = getFilteredTasks();
    const sprintTasks = sprint ? allTasks.filter((t) => t.sprintId === sprint.id) : [];
    const backlogTasks = allTasks.filter((t) => t.sprintId === 'backlog');

    $('sprintMetaBanner').innerHTML = sprint
      ? `<div><strong>${esc(sprint.name)}</strong> <span class="badge-pill badge-teal">${esc(sprint.startDate)} تا ${esc(
          sprint.endDate
        )}</span><p class="muted-text">هدف اسپرینت: ${esc(sprint.goal)}</p></div>
         <div><strong>${sprintTasks.length}</strong> تسک در اسپرینت | <strong>${backlogTasks.length}</strong> تسک در بک‌لاگ</div>`
      : `<div>اسپرینتی تعریف نشده است.</div>`;

    $('kanbanBoard').classList.toggle('hidden', sprintViewMode !== 'board');
    $('backlogListView').classList.toggle('hidden', sprintViewMode !== 'backlog');

    if (sprintViewMode === 'board') {
      const cols = [
        { key: 'in_progress', title: 'در حال انجام' },
        { key: 'done', title: 'انجام شده' },
        { key: 'not_done', title: 'وقت نشد' }
      ];
      $('kanbanBoard').innerHTML = cols
        .map((c) => {
          const items = sprintTasks.filter((t) => t.status === c.key);
          return `
            <div class="kanban-col glass-panel">
              <div class="kanban-col-head">
                <strong>${c.title}</strong>
                <span class="badge-pill badge-info">${items.length}</span>
              </div>
              <div class="kanban-cards">
                ${
                  items.length
                    ? items
                        .map(
                          (t) => `
                    <article class="task-card">
                      <div class="task-card-top">
                        <span class="task-key">${esc(t.id)}</span>
                        <span class="prio-badge prio-${esc(t.priority)}">${esc(PRIORITY_LABELS[t.priority])}</span>
                      </div>
                      <h4>${esc(t.title)}</h4>
                      <p class="muted-text">${esc(t.description)}</p>
                      <div class="progress-track"><div class="progress-fill" style="width:${Number(t.progress || 0)}%"></div></div>
                      <div class="task-card-foot">
                        <span>👤 ${esc(t.owner || 'عمومی')} · ${Number(t.progress || 0)}%</span>
                        <div class="btn-row">
                          ${
                            c.key !== 'done'
                              ? `<button type="button" class="btn btn-ghost btn-xs" data-task-done="${esc(t.id)}" title="تکمیل شد">✓</button>`
                              : ''
                          }
                          <button type="button" class="btn btn-outline btn-xs" data-task-open="${esc(t.id)}">جزئیات</button>
                        </div>
                      </div>
                    </article>
                  `
                        )
                        .join('')
                    : '<p class="muted-text empty-col">تسکی در این ستون نیست</p>'
                }
              </div>
            </div>
          `;
        })
        .join('');
    } else {
      const admin = isEffectiveAdmin();
      $('backlogListView').innerHTML = `
        <div class="panel glass-panel stack-sm">
          <h3>لیست بک‌لاگ (${backlogTasks.length})</h3>
          ${
            backlogTasks.length
              ? backlogTasks
                  .map(
                    (t) => `
              <div class="priority-row">
                <div class="priority-row-main">
                  <span class="task-key">${esc(t.id)}</span>
                  <span class="prio-badge prio-${esc(t.priority)}">${esc(PRIORITY_LABELS[t.priority])}</span>
                  <strong>${esc(t.title)}</strong>
                  <span class="muted-text">(${esc(t.owner || 'عمومی')})</span>
                </div>
                <div class="btn-row">
                  ${
                    admin && sprint
                      ? `<button type="button" class="btn btn-primary btn-xs" data-move-sprint="${esc(t.id)}">انتقال به اسپرینت</button>`
                      : ''
                  }
                  <button type="button" class="btn btn-outline btn-xs" data-task-open="${esc(t.id)}">جزئیات</button>
                </div>
              </div>
            `
                  )
                  .join('')
              : '<p class="muted-text">بک‌لاگ خالی است.</p>'
          }
        </div>
      `;
    }

    document.querySelectorAll('[data-task-done]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const t = state.tasks.find((x) => x.id === btn.dataset.taskDone);
        if (t) {
          t.status = 'done';
          t.progress = 100;
          saveState();
          renderSprintsView();
          toast(`تسک ${t.id} به «انجام شده» منتقل شد.`, 'success');
        }
      });
    });

    document.querySelectorAll('[data-move-sprint]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const t = state.tasks.find((x) => x.id === btn.dataset.moveSprint);
        if (t && sprint) {
          t.sprintId = sprint.id;
          t.status = 'in_progress';
          saveState();
          renderSprintsView();
          toast(`تسک ${t.id} به ${sprint.name} منتقل شد.`, 'success');
        }
      });
    });

    document.querySelectorAll('[data-task-open]').forEach((btn) => {
      btn.addEventListener('click', () => openTaskDetailModal(btn.dataset.taskOpen));
    });
  }

  function openTaskDetailModal(taskId) {
    const t = state.tasks.find((x) => x.id === taskId);
    if (!t) return;
    const html = `
      <form id="taskUpdateForm" class="stack-md">
        <p>${esc(t.description)}</p>
        <div class="grid-2">
          <div class="field">
            <label>وضعیت</label>
            <select id="tStatus">
              <option value="in_progress" ${t.status === 'in_progress' ? 'selected' : ''}>در حال انجام</option>
              <option value="done" ${t.status === 'done' ? 'selected' : ''}>انجام شده</option>
              <option value="not_done" ${t.status === 'not_done' ? 'selected' : ''}>وقت نشد</option>
            </select>
          </div>
          <div class="field">
            <label>پیشرفت (<span id="tProgVal">${Number(t.progress || 0)}</span>%)</label>
            <input id="tProg" type="range" min="0" max="100" step="5" value="${Number(t.progress || 0)}" />
          </div>
        </div>
        <div class="field"><label>یادداشت</label><textarea id="tNote" rows="2">${esc(t.note || '')}</textarea></div>
        <button type="submit" class="btn btn-primary">ذخیره تغییرات تسک</button>
      </form>
    `;
    openModal(`${t.id} — ${t.title}`, html);
    $('tProg').addEventListener('input', (e) => ($('tProgVal').textContent = e.target.value));
    $('taskUpdateForm').addEventListener('submit', (e) => {
      e.preventDefault();
      t.status = $('tStatus').value;
      t.progress = Number($('tProg').value);
      t.note = $('tNote').value.trim();
      saveState();
      renderSprintsView();
      closeModal();
      toast('تسک به‌روزرسانی شد.', 'success');
    });
  }

  // =========================================================================
  // VIEW 4: DOCUMENTS
  // =========================================================================
  function renderDocumentsView() {
    const eff = getEffectiveUser();
    const admin = isEffectiveAdmin();
    const q = ($('docSearchInput').value || '').trim().toLowerCase();
    const docs = state.documents.filter((d) => {
      if (!admin && d.visibility !== 'all' && !(d.allowedUsers || []).includes(eff.username)) return false;
      if (q && !`${d.title} ${d.category} ${d.content}`.toLowerCase().includes(q)) return false;
      return true;
    });

    $('documentsGrid').innerHTML = docs.length
      ? docs
          .map(
            (d) => `
          <article class="panel glass-panel doc-card">
            <div class="panel-head">
              <span class="badge-pill badge-teal">${esc(d.category)}</span>
              <small class="muted-text">${esc(d.updatedAt)}</small>
            </div>
            <h3>${esc(d.title)}</h3>
            <p class="small-pre">${esc(d.content)}</p>
            <div class="doc-foot muted-text">
              <span>نویسنده: ${esc(d.author)}</span>
              <span>دسترسی: ${d.visibility === 'all' ? 'کل تیم' : 'محدود'}</span>
            </div>
          </article>
        `
          )
          .join('')
      : '<div class="empty-state glass-panel">داکیومنتی یافت نشد.</div>';
  }

  // =========================================================================
  // VIEW 5: DAILY STANDUPS
  // =========================================================================
  function renderStandupsView() {
    const list = $('standupsList');
    list.innerHTML = state.standups.length
      ? state.standups
          .map(
            (s) => `
          <article class="panel glass-panel">
            <div class="panel-head">
              <h3>📅 ${esc(s.title)}</h3>
              <span class="badge-pill badge-teal">${esc(s.date)} · ساعت ${esc(s.time)}</span>
            </div>
            <p>${esc(s.agenda)}</p>
            <div class="btn-row">
              ${s.link ? `<a href="${esc(s.link)}" target="_blank" rel="noopener" class="btn btn-primary btn-xs">ورود به لینک جلسه ↗</a>` : ''}
              <span class="muted-text">دعوت‌شدگان: ${s.sendToAll ? 'کل تیم' : (s.recipients || []).join('، ')}</span>
            </div>
          </article>
        `
          )
          .join('')
      : '<div class="empty-state glass-panel">هنوز جلسه دیلی استندآپی ثبت نشده است.</div>';
  }

  // =========================================================================
  // VIEW 6: REQUESTS & 1-ON-1 CHAT WITH PO
  // =========================================================================
  function renderRequestsView() {
    const eff = getEffectiveUser();
    const admin = isEffectiveAdmin();
    const reqs = admin ? state.requests : state.requests.filter((r) => r.fromUser === eff.username);
    $('requestsCountLabel').textContent = `${reqs.length} مورد`;
    $('requestsList').innerHTML = reqs.length
      ? reqs
          .map(
            (r) => `
          <article class="req-item">
            <div class="req-item-head">
              <strong>${r.type === 'chat' ? '☕' : '📩'} ${esc(r.subject)}</strong>
              <span class="badge-pill ${r.status === 'resolved' ? 'badge-teal' : 'badge-warn'}">${
              r.status === 'resolved' ? 'پاسخ داده شد' : 'در انتظار بررسی'
            }</span>
            </div>
            <small class="muted-text">از: ${esc(r.fromName)} (${esc(r.fromEmail)}) · ${esc(r.createdAt)}</small>
            ${r.preferredDate ? `<small class="muted-text">زمان پیشنهادی: ${esc(r.preferredDate)} ${esc(r.preferredTime)}</small>` : ''}
            <p>${esc(r.body)}</p>
            ${r.adminReply ? `<div class="fb-reply"><strong>پاسخ مالک محصول:</strong> ${esc(r.adminReply)}</div>` : ''}
            ${
              admin && r.status !== 'resolved'
                ? `<div class="input-with-btn">
                    <input type="text" class="req-reply-inp" data-req-id="${esc(r.id)}" placeholder="پاسخ مالک محصول..." />
                    <button type="button" class="btn btn-primary btn-xs req-reply-btn" data-req-id="${esc(r.id)}">ثبت پاسخ</button>
                  </div>`
                : ''
            }
          </article>
        `
          )
          .join('')
      : '<p class="muted-text">درخواستی ثبت نشده است.</p>';

    document.querySelectorAll('.req-reply-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.reqId;
        const inp = document.querySelector(`.req-reply-inp[data-req-id="${id}"]`);
        const req = state.requests.find((x) => x.id === id);
        if (req && inp && inp.value.trim()) {
          req.adminReply = inp.value.trim();
          req.status = 'resolved';
          saveState();
          renderRequestsView();
          updateNavBadges();
          toast('پاسخ ثبت شد.', 'success');
        }
      });
    });
  }

  // =========================================================================
  // VIEW 7: REPORTS & EXPORTS (EXCEL, PDF, HTML)
  // =========================================================================
  function renderReportsView() {
    const okrs = getFilteredOkrs();
    $('reportPreviewMeta').textContent = `${okrs.length} ردیف OKR`;
    $('reportPreviewTableWrap').innerHTML = `
      <table class="data-table">
        <thead>
          <tr><th>فصل</th><th>حوزه هدف</th><th>عنوان هدف</th><th>خط مبنا</th><th>هدف</th><th>مسئول</th><th>وضعیت</th><th>پیشرفت</th><th>یادداشت</th></tr>
        </thead>
        <tbody>
          ${okrs
            .map(
              (o) => `<tr>
                <td>${esc(o.quarter)}-${esc(o.year)}</td>
                <td>${esc(o.grandObjective)}</td>
                <td>${esc(o.objectiveTitle)}</td>
                <td>${esc(o.baseline)}</td>
                <td>${esc(o.target)}</td>
                <td>${esc(o.owner || '—')}</td>
                <td>${esc(STATUS_LABELS[o.status])}</td>
                <td>${Number(o.progress || 0)}%</td>
                <td>${esc(o.note || '')}</td>
              </tr>`
            )
            .join('')}
        </tbody>
      </table>
    `;
  }

  function exportExcel(googleFormat = false) {
    if (!window.XLSX) {
      toast('کتابخانه SheetJS بارگذاری نشده است (نیاز به اینترنت).', 'error');
      return;
    }
    const okrs = getFilteredOkrs();
    const wb = XLSX.utils.book_new();

    if (googleFormat) {
      const rows = [
        [
          'ردیف',
          'Grand Objective - حوزه هدف',
          'فصل / سال',
          'عنوان هدف',
          'Descriptions - شرح دقیق نتیجه',
          'Baseline point',
          'Target point',
          'Owner',
          'در حال انجام',
          'انجام شده',
          'وقت نشد',
          'درصد پیشرفت',
          'یادداشت'
        ]
      ];
      okrs.forEach((o, i) => {
        rows.push([
          i + 1,
          o.grandObjective,
          `${o.quarter} - ${o.year.slice(-2)}`,
          o.objectiveTitle,
          o.description,
          o.baseline,
          o.target,
          o.owner,
          o.status === 'in_progress' ? '✓' : '',
          o.status === 'done' ? '✓' : '',
          o.status === 'not_done' ? '✓' : '',
          `${Number(o.progress || 0)}%`,
          o.note || ''
        ]);
      });
      const ws = XLSX.utils.aoa_to_sheet(rows);
      XLSX.utils.book_append_sheet(wb, ws, 'Q4 - 05');
    } else {
      const rows = [
        ['Grand Objective', 'Objective Title', 'Descriptions', 'Baseline', 'Target', 'Owner', 'Status', 'Progress %', 'Priority', 'Note']
      ];
      okrs.forEach((o) => {
        rows.push([
          o.grandObjective,
          o.objectiveTitle,
          o.description,
          o.baseline,
          o.target,
          o.owner,
          STATUS_LABELS[o.status] || o.status,
          Number(o.progress || 0),
          PRIORITY_LABELS[o.priority] || o.priority,
          o.note || ''
        ]);
      });
      const ws = XLSX.utils.aoa_to_sheet(rows);
      XLSX.utils.book_append_sheet(wb, ws, 'DIMA Q4');

      const tRows = [['ID', 'Title', 'Sprint', 'Owner', 'Status', 'Progress %', 'Priority', 'Note']];
      getFilteredTasks().forEach((t) => {
        tRows.push([t.id, t.title, t.sprintId, t.owner, STATUS_LABELS[t.status], Number(t.progress || 0), PRIORITY_LABELS[t.priority], t.note || '']);
      });
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(tRows), 'Sprints & Backlog');
    }

    XLSX.writeFile(wb, googleFormat ? 'MCPI-OKR-GoogleSheet.xlsx' : 'OKR-MCPI-Export.xlsx');
    toast('فایل اکسل با موفقیت دانلود شد.', 'success');
  }

  function exportPdfReport() {
    const okrs = getFilteredOkrs();
    const tasks = getFilteredTasks();
    const root = $('printReportRoot');
    const incSummary = $('pdfIncludeSummary').checked;
    const incOkrs = $('pdfIncludeOkrs').checked;
    const incSprints = $('pdfIncludeSprints').checked;

    const avg = okrs.length ? Math.round(okrs.reduce((s, o) => s + Number(o.progress || 0), 0) / okrs.length) : 0;
    let html = `
      <div class="print-header">
        <h1>${esc(state.config.siteTitle)}</h1>
        <p>تاریخ گزارش: ${esc(nowJalaliStamp())} | تعداد OKR: ${okrs.length} | میانگین پیشرفت: ${avg}%</p>
      </div>
    `;
    if (incSummary) {
      html += `<div class="print-kpis">
        <span>انجام شده: ${okrs.filter((o) => o.status === 'done').length}</span>
        <span>در حال انجام: ${okrs.filter((o) => o.status === 'in_progress').length}</span>
        <span>وقت نشد: ${okrs.filter((o) => o.status === 'not_done').length}</span>
      </div>`;
    }
    if (incOkrs) {
      html += `<h2>جدول OKR ها</h2>
        <table class="print-table">
          <thead><tr><th style="width:9%">حوزه</th><th style="width:24%">عنوان و شرح</th><th style="width:14%">خط مبنا</th><th style="width:13%">هدف</th><th style="width:10%">مسئول</th><th style="width:10%">وضعیت</th><th style="width:20%">یادداشت</th></tr></thead>
          <tbody>
            ${okrs
              .map(
                (o) => `<tr>
                  <td>${esc(o.grandObjective)}</td>
                  <td><strong>${esc(o.objectiveTitle)}</strong><br/>${esc(o.description)}</td>
                  <td>${esc(o.baseline)}</td>
                  <td>${esc(o.target)}</td>
                  <td>${esc(o.owner || '—')}</td>
                  <td>${esc(STATUS_LABELS[o.status])} (${Number(o.progress || 0)}%)</td>
                  <td>${esc(o.note || '')}</td>
                </tr>`
              )
              .join('')}
          </tbody>
        </table>`;
    }
    if (incSprints) {
      html += `<h2>گزارش اسپرینت و بک‌لاگ</h2>
        <table class="print-table">
          <thead><tr><th style="width:12%">کد</th><th style="width:36%">عنوان تسک</th><th style="width:15%">مسئول</th><th style="width:15%">وضعیت</th><th style="width:22%">یادداشت</th></tr></thead>
          <tbody>
            ${tasks
              .map(
                (t) => `<tr><td>${esc(t.id)}</td><td>${esc(t.title)}</td><td>${esc(t.owner || '—')}</td><td>${esc(
                  STATUS_LABELS[t.status]
                )} (${Number(t.progress || 0)}%)</td><td>${esc(t.note || '')}</td></tr>`
              )
              .join('')}
          </tbody>
        </table>`;
    }
    root.innerHTML = html;
    window.print();
  }

  function exportFullHtml() {
    const stateScript = `<script>window.MCPI_EXPORTED_STATE = ${JSON.stringify(state).replace(/<\/script>/gi, '<\\/script>')};</script>`;
    const docHtml = '<!DOCTYPE html>\n' + document.documentElement.outerHTML.replace('</head>', `${stateScript}\n</head>`);
    const blob = new Blob([docHtml], { type: 'text/html;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `MCPI-OKR-Portal-Snapshot.html`;
    a.click();
    toast('خروجی HTML کامل با تمام تغییرات دانلود شد.', 'success');
  }

  // =========================================================================
  // VIEW 8: SETTINGS & GOOGLE SHEET SYNC
  // =========================================================================
  function renderSettingsView() {
    const cfg = state.config;
    $('setTheme').value = cfg.theme;
    $('setFont').value = cfg.font;
    $('setAccentColor').value = cfg.accentColor;
    $('setFontSize').value = cfg.fontSize;
    $('fontSizeVal').textContent = cfg.fontSize;
    $('setRadius').value = cfg.radius;
    $('radiusVal').textContent = cfg.radius;
    $('setDensity').value = cfg.density;
    $('setGlassEffect').checked = Boolean(cfg.glassEffect);
    $('setShowLogo').checked = Boolean(cfg.showLogo);
    $('setStickyHeader').checked = Boolean(cfg.stickyHeader);
    $('setShowCharts').checked = Boolean(cfg.showCharts);
    $('setShowFooter').checked = Boolean(cfg.showFooter);

    $('setSiteTitle').value = cfg.siteTitle;
    $('setSiteSubtitle').value = cfg.siteSubtitle;
    $('setHeaderBadge').value = cfg.headerBadge;
    $('setHeaderBg').value = cfg.headerBg || '';
    $('setFooterText').value = cfg.footerText;
    $('setFooterCopy').value = cfg.footerCopy;

    $('setSheetId').value = cfg.sheetId;
    $('setSheetTabs').value = (cfg.sheetTabs || []).join(', ');
    $('setColumnMap').value = cfg.columnMap;
    $('setAppsScriptUrl').value = cfg.appsScriptUrl || '';

    // Users list for admin
    if (isEffectiveAdmin()) {
      $('usersManagementList').innerHTML = state.users
        .map(
          (u) => `
          <div class="priority-row">
            <div><strong>${esc(u.displayName)}</strong> <small class="muted-text">(${esc(u.username)} · Owner: ${esc(u.ownerName)})</small></div>
            <span class="badge-pill ${u.role === 'admin' ? 'badge-teal' : 'badge-info'}">${u.role === 'admin' ? 'مدیر' : 'عضو'}</span>
          </div>
        `
        )
        .join('');
    }
  }

  async function syncFromGoogleSheet() {
    const cfg = state.config;
    const tabs = (cfg.sheetTabs || ['Q4 - 05']).map((t) => t.trim()).filter(Boolean);
    const cols = (cfg.columnMap || 'B,D,E,F,G,H,I,J,K,M').split(',').map(colLetterToIndex);
    let importedCount = 0;

    toast('در حال اتصال به گوگل شیت...', 'info');
    for (const tab of tabs) {
      const url = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(cfg.sheetId)}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(tab)}`;
      try {
        const res = await fetch(url);
        if (!res.ok) continue;
        const csv = await res.text();
        if (!csv || csv.startsWith('<!DOCTYPE')) continue;
        const rows = parseCsvSimple(csv);
        const { year, quarter } = parseQuarterTabName(tab);
        rows.slice(1).forEach((r, idx) => {
          const title = (r[cols[1]] || '').trim();
          const desc = (r[cols[2]] || '').trim();
          if (!title && !desc) return;
          const inP = (r[cols[6]] || '').trim();
          const dn = (r[cols[7]] || '').trim();
          const nd = (r[cols[8]] || '').trim();
          let status = 'in_progress';
          if (dn && dn !== 'FALSE' && dn !== '0') status = 'done';
          else if (nd && nd !== 'FALSE' && nd !== '0') status = 'not_done';

          const id = `gs-${tab}-${idx}`;
          const existing = state.okrs.find((x) => x.id === id);
          const item = {
            id,
            sheetTab: tab,
            year,
            quarter,
            grandObjective: (r[cols[0]] || 'عمومی').trim(),
            objectiveTitle: title || desc.slice(0, 60),
            description: desc,
            baseline: (r[cols[3]] || '').trim(),
            target: (r[cols[4]] || '').trim(),
            owner: (r[cols[5]] || '').trim(),
            visibleToAll: false,
            status,
            progress: status === 'done' ? 100 : existing ? existing.progress : 50,
            priority: existing ? existing.priority : 'medium',
            note: (r[cols[9]] || '').trim(),
            comments: existing ? existing.comments : [],
            feedbacks: existing ? existing.feedbacks : []
          };
          if (existing) Object.assign(existing, item);
          else state.okrs.push(item);
          importedCount++;
        });
      } catch (err) {
        console.warn('Sheet tab fetch failed:', tab, err);
      }
    }

    if (importedCount > 0) {
      saveState();
      populateGlobalFilters();
      renderCurrentView();
      $('lastSyncInfo').textContent = `آخرین همگام‌سازی موفق: ${nowJalaliStamp()} (${importedCount} ردیف)`;
      toast(`${importedCount} ردیف از گوگل شیت همگام‌سازی شد.`, 'success');
    } else {
      toast('دسترسی مستقیم به گوگل شیت امکان‌پذیر نبود (احتمالاً شیت خصوصی است). می‌توانید فایل اکسل را ایمپورت کنید یا شیت را روی حالت Anyone with link قرار دهید.', 'error');
    }
  }

  function parseCsvSimple(text) {
    const rows = [];
    let row = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (inQuotes) {
        if (ch === '"' && text[i + 1] === '"') {
          cur += '"';
          i++;
        } else if (ch === '"') inQuotes = false;
        else cur += ch;
      } else {
        if (ch === '"') inQuotes = true;
        else if (ch === ',') {
          row.push(cur);
          cur = '';
        } else if (ch === '\n' || ch === '\r') {
          if (ch === '\r' && text[i + 1] === '\n') i++;
          row.push(cur);
          rows.push(row);
          row = [];
          cur = '';
        } else cur += ch;
      }
    }
    if (cur.length || row.length) {
      row.push(cur);
      rows.push(row);
    }
    return rows;
  }

  function handleExcelImport(file) {
    if (!window.XLSX) {
      toast('کتابخانه SheetJS بارگذاری نشده است.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const wb = XLSX.read(new Uint8Array(e.target.result), { type: 'array' });
        let count = 0;
        wb.SheetNames.forEach((name) => {
          const rows = XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: '' });
          const { year, quarter } = parseQuarterTabName(name);
          rows.slice(1).forEach((r, idx) => {
            if (!r.some((cell) => String(cell).trim())) return;
            const title = String(r[1] || r[3] || '').trim();
            const desc = String(r[2] || r[4] || '').trim();
            if (!title && !desc) return;
            state.okrs.push({
              id: uid(`imp-${idx}`),
              sheetTab: name,
              year,
              quarter,
              grandObjective: String(r[0] || r[1] || 'عمومی').trim(),
              objectiveTitle: title || desc.slice(0, 60),
              description: desc,
              baseline: String(r[3] || r[5] || '').trim(),
              target: String(r[4] || r[6] || '').trim(),
              owner: String(r[5] || r[7] || '').trim(),
              visibleToAll: false,
              status: 'in_progress',
              progress: 0,
              priority: 'medium',
              note: String(r[9] || r[12] || '').trim(),
              comments: [],
              feedbacks: []
            });
            count++;
          });
        });
        saveState();
        populateGlobalFilters();
        renderCurrentView();
        toast(`${count} ردیف از فایل اکسل وارد شد.`, 'success');
      } catch (err) {
        toast('خطا در خواندن فایل اکسل.', 'error');
      }
    };
    reader.readAsArrayBuffer(file);
  }

  // =========================================================================
  // MODAL HELPERS
  // =========================================================================
  function openModal(title, bodyHtml) {
    $('modalTitle').textContent = title;
    $('modalBody').innerHTML = bodyHtml;
    $('modalBackdrop').classList.remove('hidden');
  }

  function closeModal() {
    $('modalBackdrop').classList.add('hidden');
    $('modalBody').innerHTML = '';
  }

  // =========================================================================
  // EVENT BINDINGS
  // =========================================================================
  function bindEvents() {
    // Auth toggles
    $('authThemeToggle').addEventListener('click', () => {
      state.config.theme = state.config.theme === 'dark' ? 'light' : 'dark';
      saveState();
      applyAppearance();
    });
    $('authFontToggle').addEventListener('click', () => {
      state.config.font = state.config.font === 'dana' ? 'byekan' : 'dana';
      saveState();
      applyAppearance();
    });
    $('toggleLoginPass').addEventListener('click', () => {
      const inp = $('loginPassword');
      inp.type = inp.type === 'password' ? 'text' : 'password';
    });

    // Login submit
    let pendingUser = null;
    $('loginForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const uname = $('loginUsername').value.trim().toLowerCase();
      const pass = $('loginPassword').value;
      const errBox = $('loginError');
      const user = state.users.find((u) => u.username.toLowerCase() === uname);
      if (!user || user.password !== pass) {
        errBox.textContent = 'نام کاربری یا رمز عبور اشتباه است.';
        errBox.classList.remove('hidden');
        return;
      }
      errBox.classList.add('hidden');
      if (user.mustChangePassword) {
        pendingUser = user;
        $('forceChangeGreeting').textContent = `کاربر گرامی ${user.displayName}، لطفاً برای ورود اول رمز عبور جدید تعیین کنید.`;
        showAuthBox('forceChangeBox');
      } else {
        completeLogin(user);
      }
    });

    $('forceChangeForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const p1 = $('newPass1').value;
      const p2 = $('newPass2').value;
      const err = $('forceChangeError');
      if (p1.length < 6 || p1 !== p2) {
        err.textContent = 'رمز عبور باید حداقل ۶ کاراکتر و با تکرار آن یکسان باشد.';
        err.classList.remove('hidden');
        return;
      }
      err.classList.add('hidden');
      if (pendingUser) {
        pendingUser.password = p1;
        pendingUser.mustChangePassword = false;
        saveState();
        completeLogin(pendingUser);
      }
    });

    $('cancelForceChangeBtn').addEventListener('click', () => showAuthBox('loginBox'));
    $('openRecoveryBtn').addEventListener('click', () => showAuthBox('recoveryBox'));
    $('backToLoginBtn').addEventListener('click', () => showAuthBox('loginBox'));

    $('recoveryForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const u = $('recoveryUsername').value.trim();
      const email = $('recoveryEmail').value.trim();
      const msg = $('recoveryMessage');
      if (!email.toLowerCase().endsWith('@emofid.com')) {
        msg.className = 'alert-box alert-danger';
        msg.textContent = 'فقط ایمیل سازمانی با دامنه @emofid.com مجاز است.';
        msg.classList.remove('hidden');
        return;
      }
      const subject = encodeURIComponent(`بازیابی رمز عبور سامانه MCPI — ${u}`);
      const body = encodeURIComponent(`درخواست بازیابی رمز عبور برای نام کاربری: ${u}\nایمیل سازمانی: ${email}`);
      window.location.href = `mailto:${state.config.recoveryAdminEmail}?subject=${subject}&body=${body}`;
      msg.className = 'alert-box alert-success';
      msg.textContent = `درخواست بازیابی به ${state.config.recoveryAdminEmail} آماده ارسال شد.`;
      msg.classList.remove('hidden');
    });

    // Sidebar & Navigation
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });
    document.querySelectorAll('[data-goto]').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.goto));
    });
    $('openSidebarBtn').addEventListener('click', () => {
      $('sidebar').classList.add('open');
      $('sidebarBackdrop').classList.remove('hidden');
    });
    $('closeSidebarBtn').addEventListener('click', () => {
      $('sidebar').classList.remove('open');
      $('sidebarBackdrop').classList.add('hidden');
    });
    $('sidebarBackdrop').addEventListener('click', () => {
      $('sidebar').classList.remove('open');
      $('sidebarBackdrop').classList.add('hidden');
    });
    $('logoutBtn').addEventListener('click', logout);

    $('viewAsSelect').addEventListener('change', (e) => {
      viewAsUsername = e.target.value;
      initAppWorkspace();
    });

    // Header actions
    $('themeToggleBtn').addEventListener('click', () => {
      state.config.theme = state.config.theme === 'dark' ? 'light' : 'dark';
      saveState();
      applyAppearance();
      if (activeView === 'dashboard') renderDashboard();
    });
    $('quickSettingsBtn').addEventListener('click', () => switchView('settings'));
    $('quickExportHeaderBtn').addEventListener('click', () => switchView('reports'));
    $('syncSheetHeaderBtn').addEventListener('click', syncFromGoogleSheet);

    // Quick Chat Request button
    $('quickChatRequestBtn').addEventListener('click', () => {
      switchView('requests');
      $('reqTypeInput').value = 'chat';
      $('reqSubjectInput').value = 'درخواست گپ و گفت';
      $('reqBodyInput').focus();
    });

    // Filters
    ['filterYear', 'filterQuarter', 'filterOwner', 'filterGrandObj', 'filterStatus', 'filterPriority'].forEach((id) => {
      $(id).addEventListener('change', () => {
        showOnlyUnassigned = false;
        renderCurrentView();
      });
    });
    $('filterSearch').addEventListener('input', renderCurrentView);
    $('resetFiltersBtn').addEventListener('click', () => {
      $('filterYear').value = 'all';
      $('filterQuarter').value = 'all';
      if (isEffectiveAdmin()) $('filterOwner').value = 'all';
      $('filterGrandObj').value = 'all';
      $('filterStatus').value = 'all';
      $('filterPriority').value = 'all';
      $('filterSearch').value = '';
      showOnlyUnassigned = false;
      renderCurrentView();
    });
    $('showUnassignedBtn').addEventListener('click', () => {
      showOnlyUnassigned = true;
      switchView('okr');
    });

    // OKR view buttons
    $('okrDisplayToggle').querySelectorAll('.seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        $('okrDisplayToggle').querySelectorAll('.seg-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        okrDisplayMode = btn.dataset.mode;
        renderOkrView();
      });
    });
    $('addOkrBtn').addEventListener('click', () => openOkrFormModal(null));
    $('addQuarterBtn').addEventListener('click', () => {
      const y = prompt('سال شمسی را وارد کنید (مثلاً 1406):', '1406');
      if (!y) return;
      if (!state.years.includes(y.trim())) state.years.unshift(y.trim());
      saveState();
      populateGlobalFilters();
      toast(`سال ${y} اضافه شد.`, 'success');
    });
    $('importExcelInput').addEventListener('change', (e) => {
      if (e.target.files[0]) handleExcelImport(e.target.files[0]);
      e.target.value = '';
    });

    // Sprints view buttons
    $('activeSprintSelect').addEventListener('change', renderSprintsView);
    $('sprintViewToggle').querySelectorAll('.seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        $('sprintViewToggle').querySelectorAll('.seg-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        sprintViewMode = btn.dataset.mode;
        renderSprintsView();
      });
    });
    $('addSprintBtn').addEventListener('click', () => {
      const name = prompt('نام اسپرینت جدید (مثلاً اسپرینت ۱۶):');
      if (!name) return;
      state.sprints.unshift({
        id: uid('sp'),
        name: name.trim(),
        quarterId: 'Q4 - 05',
        year: '1405',
        quarter: 'Q4',
        startDate: nowJalaliStamp().split(' ')[0],
        endDate: '1405/10/15',
        goal: 'اهداف اسپرینت جدید',
        active: true
      });
      saveState();
      renderSprintsView();
      toast('اسپرینت جدید اضافه شد.', 'success');
    });
    $('addTaskBtn').addEventListener('click', () => {
      const title = prompt('عنوان تسک جدید:');
      if (!title) return;
      state.tasks.unshift({
        id: `MCPI-${100 + state.tasks.length + 1}`,
        title: title.trim(),
        description: '',
        sprintId: $('activeSprintSelect').value || 'backlog',
        year: '1405',
        quarter: 'Q4',
        owner: getEffectiveUser().ownerName,
        visibleToAll: true,
        status: 'in_progress',
        progress: 0,
        priority: 'medium',
        points: 3,
        note: '',
        comments: [],
        feedbacks: []
      });
      saveState();
      renderSprintsView();
      toast('تسک جدید اضافه شد.', 'success');
    });

    // Documents
    $('docSearchInput').addEventListener('input', renderDocumentsView);
    $('addDocBtn').addEventListener('click', () => {
      const title = prompt('عنوان داکیومنت جدید:');
      if (!title) return;
      const content = prompt('متن داکیومنت:') || '';
      state.documents.unshift({
        id: uid('doc'),
        title: title.trim(),
        category: 'مستندات تیم',
        content,
        visibility: 'all',
        allowedUsers: [],
        author: currentUser.username,
        updatedAt: nowJalaliStamp().split(' ')[0]
      });
      saveState();
      renderDocumentsView();
      toast('داکیومنت ثبت شد.', 'success');
    });

    // Standups
    $('addStandupBtn').addEventListener('click', () => {
      const title = prompt('عنوان جلسه دیلی استندآپ:', 'دیلی استندآپ تیم MCPI');
      if (!title) return;
      const agenda = prompt('دستور جلسه:') || 'مرور تسک‌های روزانه';
      const st = {
        id: uid('st'),
        title: title.trim(),
        date: nowJalaliStamp().split(' ')[0],
        time: '10:00',
        link: 'https://meet.emofid.com/mcpi-daily',
        agenda,
        sendToAll: true,
        recipients: state.users.filter((u) => u.role !== 'admin').map((u) => u.username),
        createdBy: currentUser.username,
        createdAt: nowJalaliStamp()
      };
      state.standups.unshift(st);
      saveState();
      renderStandupsView();
      const emails = state.users.filter((u) => u.role !== 'admin').map((u) => u.email).join(',');
      window.location.href = `mailto:${emails}?subject=${encodeURIComponent(st.title)}&body=${encodeURIComponent(
        `تاریخ: ${st.date} ساعت ${st.time}\nلینک: ${st.link}\nدستور جلسه: ${st.agenda}`
      )}`;
      toast('جلسه ثبت و ایمیل دعوت‌نامه آماده شد.', 'success');
    });

    // Requests
    $('presetChatMeetingBtn').addEventListener('click', () => {
      $('reqTypeInput').value = 'chat';
      $('reqSubjectInput').value = 'درخواست گپ و گفت';
      $('reqBodyInput').focus();
    });
    $('presetGeneralReqBtn').addEventListener('click', () => {
      $('reqTypeInput').value = 'general';
      $('reqSubjectInput').value = '';
      $('reqSubjectInput').focus();
    });
    $('poRequestForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const eff = getEffectiveUser();
      const req = {
        id: uid('req'),
        type: $('reqTypeInput').value,
        subject: $('reqSubjectInput').value.trim() || 'درخواست گپ و گفت',
        fromUser: eff.username,
        fromName: eff.displayName,
        fromEmail: eff.email,
        toEmail: state.config.productOwnerEmail || 'm.haeri@emofid.com',
        preferredDate: $('reqPreferredDate').value.trim(),
        preferredTime: $('reqPreferredTime').value.trim(),
        body: $('reqBodyInput').value.trim(),
        status: 'pending',
        adminReply: '',
        createdAt: nowJalaliStamp()
      };
      state.requests.unshift(req);
      saveState();
      renderRequestsView();
      updateNavBadges();
      const mailBody = `فرستنده: ${req.fromName} (${req.fromEmail})\nتاریخ پیشنهادی: ${req.preferredDate || '-'} ${req.preferredTime || ''}\n\n${req.body}`;
      window.location.href = `mailto:${req.toEmail}?subject=${encodeURIComponent(req.subject)}&body=${encodeURIComponent(mailBody)}`;
      $('poRequestForm').reset();
      toast(`درخواست ثبت و ایمیل به ${req.toEmail} آماده ارسال شد.`, 'success');
    });

    // Reports & Exports
    $('exportExcelTemplateBtn').addEventListener('click', () => exportExcel(false));
    $('exportExcelGoogleFormatBtn').addEventListener('click', () => exportExcel(true));
    $('exportPdfBtn').addEventListener('click', exportPdfReport);
    $('exportHtmlBtn').addEventListener('click', exportFullHtml);

    // Settings
    $('setFontSize').addEventListener('input', (e) => ($('fontSizeVal').textContent = e.target.value));
    $('setRadius').addEventListener('input', (e) => ($('radiusVal').textContent = e.target.value));
    document.querySelectorAll('.swatch').forEach((sw) => {
      sw.addEventListener('click', () => {
        $('setAccentColor').value = sw.dataset.color;
      });
    });
    $('clearHeaderBgBtn').addEventListener('click', () => ($('setHeaderBg').value = ''));

    $('saveAppearanceBtn').addEventListener('click', () => {
      Object.assign(state.config, {
        theme: $('setTheme').value,
        font: $('setFont').value,
        accentColor: $('setAccentColor').value,
        fontSize: Number($('setFontSize').value),
        radius: Number($('setRadius').value),
        density: $('setDensity').value,
        glassEffect: $('setGlassEffect').checked,
        showLogo: $('setShowLogo').checked,
        stickyHeader: $('setStickyHeader').checked,
        showCharts: $('setShowCharts').checked,
        showFooter: $('setShowFooter').checked,
        siteTitle: $('setSiteTitle').value.trim(),
        siteSubtitle: $('setSiteSubtitle').value.trim(),
        headerBadge: $('setHeaderBadge').value.trim(),
        headerBg: $('setHeaderBg').value.trim(),
        footerText: $('setFooterText').value.trim(),
        footerCopy: $('setFooterCopy').value.trim()
      });
      saveState();
      applyAppearance();
      toast('تنظیمات ظاهری ذخیره و اعمال شد.', 'success');
    });

    $('saveSheetSettingsBtn').addEventListener('click', () => {
      state.config.sheetId = $('setSheetId').value.trim();
      state.config.sheetTabs = $('setSheetTabs')
        .value.split(',')
        .map((x) => x.trim())
        .filter(Boolean);
      state.config.columnMap = $('setColumnMap').value.trim();
      state.config.appsScriptUrl = $('setAppsScriptUrl').value.trim();
      saveState();
      syncFromGoogleSheet();
    });

    $('testAppsScriptBtn').addEventListener('click', () => {
      const url = $('setAppsScriptUrl').value.trim();
      if (!url) return toast('ابتدا آدرس Google Apps Script را وارد کنید.', 'error');
      fetch(url)
        .then((r) => toast(r.ok ? 'اتصال به Apps Script برقرار است.' : 'پاسخ نامعتبر از Apps Script.', r.ok ? 'success' : 'error'))
        .catch(() => toast('خطا در اتصال به Apps Script.', 'error'));
    });

    $('selfChangePassBtn').addEventListener('click', () => {
      const p1 = $('selfNewPass1').value;
      const p2 = $('selfNewPass2').value;
      if (p1.length < 6 || p1 !== p2) return toast('رمز جدید باید حداقل ۶ کاراکتر و با تکرارش یکسان باشد.', 'error');
      currentUser.password = p1;
      saveState();
      $('selfNewPass1').value = '';
      $('selfNewPass2').value = '';
      toast('رمز عبور با موفقیت تغییر یافت.', 'success');
    });

    $('exportJsonBackupBtn').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'mcpi-okr-backup.json';
      a.click();
    });

    $('importJsonBackupInput').addEventListener('change', (e) => {
      const f = e.target.files[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = (ev) => {
        try {
          state = JSON.parse(ev.target.result);
          saveState();
          applyAppearance();
          initAppWorkspace();
          toast('بکاپ JSON با موفقیت بازیابی شد.', 'success');
        } catch {
          toast('فایل JSON معتبر نیست.', 'error');
        }
      };
      r.readAsText(f);
      e.target.value = '';
    });

    $('resetDemoDataBtn').addEventListener('click', () => {
      if (!confirm('تمام تغییرات محلی پاک و داده‌های پیش‌فرض بازنشانی شوند؟')) return;
      localStorage.removeItem(STORAGE_KEY);
      state = deepClone(window.MCPI_SEED);
      saveState();
      applyAppearance();
      initAppWorkspace();
      toast('داده‌های پیش‌فرض بازنشانی شد.', 'info');
    });

    // Modal close
    $('modalCloseBtn').addEventListener('click', closeModal);
    $('modalBackdrop').addEventListener('click', (e) => {
      if (e.target === $('modalBackdrop')) closeModal();
    });
  }

  // =========================================================================
  // BOOTSTRAP
  // =========================================================================
  document.addEventListener('DOMContentLoaded', async () => {
    loadState();
    applyAppearance();
    renderQuickUserChips();
    bindEvents();

    const restoreSession = () => {
      try {
        const savedUser = sessionStorage.getItem(SESSION_KEY);
        if (savedUser) {
          const u = state.users.find((x) => x.username === savedUser);
          if (u) completeLogin(u);
        }
      } catch {}
    };

    restoreSession();

    // همگام‌سازی خودکار با Supabase در صورت تنظیم بودن
    if (getSupabaseCfg()) {
      const updated = await pullFromSupabase();
      if (updated) {
        applyAppearance();
        renderQuickUserChips();
        if (currentUser) {
          const refreshed = state.users.find((x) => x.username === currentUser.username);
          if (refreshed) currentUser = refreshed;
          initAppWorkspace();
        } else {
          restoreSession();
        }
      }
    }
  });
})();
