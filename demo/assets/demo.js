(function () {
  var D = window.DT_DATA, I = window.DT_I18N;
  var STYLE_FILES = { a: 'style-a-neutral.html', b: 'style-b-material.html', c: 'style-c-darkops.html' };

  var state = {
    lang: localStorage.getItem('dt.lang') || 'en',
    vp: localStorage.getItem('dt.vp') || 'auto',
    view: 'dashboard',
    ws: 1,
    tab: '',
    itemId: 'i1',
    filters: { status: '', dept: '', q: '', sort: 'deadline' },
    more: false,
    sheet: false,
    bDrawer: false,
    bSheet: false,
    cGroup: 'g-overview',
    cParent: 'p-daily',
    cTabs: (function () {
      try {
        var a = JSON.parse(localStorage.getItem('dt.c.tabs') || 'null');
        if (a && Array.isArray(a) && a.length) return a;
      } catch (e) {}
      return ['dashboard'];
    })(),
    theme: localStorage.getItem('dt.theme') || 'system',
    toast: null,
    modal: null,
    open: (function () {
      try {
        var saved = JSON.parse(localStorage.getItem('dt.open') || 'null');
        if (saved && typeof saved === 'object') return saved;
      } catch (e) {}
      return { 'g-overview': true, 'p-daily': true, 'g-items': true, 'p-records': true };
    })(),
    style: document.body.getAttribute('data-style') || 'a'
  };

  function ws() { return D.workspaces.filter(function (w) { return w.id === state.ws; })[0] || D.workspaces[0]; }
  function t(k, p) {
    var s = (I[state.lang] && I[state.lang][k]) || I.en[k] || k;
    if (p) Object.keys(p).forEach(function (key) { s = s.split('{{' + key + '}}').join(p[key]); });
    return s;
  }
  function L(o) {
    if (o == null) return '';
    if (typeof o === 'string') return o;
    var alias = { 'zh-CN': 'zh', en: 'en' };
    return o[state.lang] || o[alias[state.lang]] || o.en || '';
  }
  function localeOptions() {
    return (window.DT_LOCALES || []).map(function (l) { return [l.code, l.native]; });
  }
  function isMobileA() {
    return state.style === 'a' && document.body.classList.contains('vp-mobile');
  }
  function isDesktopLayout() { return !document.body.classList.contains('vp-mobile'); }
  function applyTheme() {
    var root = document.documentElement;
    if (state.style !== 'a') { root.classList.remove('theme-light', 'theme-dark'); return; }
    var dark = state.theme === 'dark' ||
      (state.theme === 'system' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    root.classList.toggle('theme-dark', dark);
    root.classList.toggle('theme-light', !dark);
  }
  function themeSelect() {
    return '<select class="select" data-theme-select aria-label="' + esc(t('ui.theme')) + '">' +
      [['light', 'ui.themeLight'], ['dark', 'ui.themeDark'], ['system', 'ui.themeSystem']].map(function (x) {
        return '<option value="' + x[0] + '"' + (state.theme === x[0] ? ' selected' : '') + '>' + esc(t(x[1])) + '</option>';
      }).join('') + '</select>';
  }
  function syncC(view) {
    var path = LEAF_PATHS[view] || LEAF_PATHS[view === 'item-detail' ? 'items' : 'dashboard'] || ['g-overview', 'p-daily'];
    state.cGroup = path[0];
    state.cParent = path[1];
  }
  function saveCTabs() {
    try { localStorage.setItem('dt.c.tabs', JSON.stringify(state.cTabs)); } catch (e) {}
  }
  function commonControls(unread, avatarCls) {
    return langSelect() +
      '<button class="ws-switch" data-act="ws" title="' + esc(t('ui.workspace')) + '">◈ ' + esc(ws().name) + ' ▾</button>' +
      '<div class="seg"><button data-act="vp" data-v="auto" class="' + (state.vp === 'auto' ? 'on' : '') + '">Auto</button><button data-act="vp" data-v="desktop" class="' + (state.vp === 'desktop' ? 'on' : '') + '">Web</button><button data-act="vp" data-v="mobile" class="' + (state.vp === 'mobile' ? 'on' : '') + '">Mobile</button></div>' +
      styleSeg() +
      '<button class="bell" data-act="notify" title="' + esc(t('nav.notifications')) + '">◷' + (unread ? '<i></i>' : '') + '</button>' +
      '<div class="' + avatarCls + '" title="Ava Chen">AC</div>';
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmtDate(s) {
    if (!s || s === '—' || s === '-') return '—';
    var p = String(s).split('-');
    if (p.length !== 3) return s;
    return ws().dateFormat === 'MM/DD/YYYY' ? p[1] + '/' + p[2] + '/' + p[0] : s;
  }
  function fmtDT(iso) {
    if (!iso) return '—';
    try { return new Intl.DateTimeFormat(state.lang || 'en', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }).format(new Date(iso)) + ' UTC'; } catch (e) { return iso; }
  }
  function tone(s) {
    return { COMPLETED: 'ok', IN_PROGRESS: 'info', PENDING_REVIEW: 'purple', NOT_STARTED: 'info', DRAFT: 'neutral', CANCELLED: 'neutral', ARCHIVED: 'neutral', OVERDUE: 'danger', DUE_SOON: 'warn', UNASSIGNED: 'purple', ON_TRACK: 'ok', ACTIVE: 'ok', PLANNED: 'info', SENT: 'ok', FAILED: 'danger', SUPERSEDED: 'neutral', SKIPPED: 'neutral', INVITED: 'warn', DISABLED: 'neutral', LOCKED: 'danger', DELETED: 'neutral' }[s] || 'neutral';
  }
  function badgeText(text, val) {
    return '<span class="badge" data-tone="' + tone(val) + '"><span class="dot"></span>' + esc(text) + '</span>';
  }
  function badge(k, val) { return badgeText(t(k), val); }
  function statusBadge(s) { return badge('status.' + s, s); }
  function riskBadge(s) { return badge('risk.' + s, s); }
  function btn(labelKey, act, cls, v) { return '<button type="button" class="btn ' + (cls || '') + '" data-act="' + act + '"' + (v != null ? ' data-v="' + esc(v) + '"' : '') + '>' + esc(t(labelKey)) + '</button>'; }
  function iconBtn(sym, act, v, title) { return '<button type="button" class="btn sm" data-act="' + act + '" data-v="' + esc(v) + '" title="' + esc(title || '') + '">' + sym + '</button>'; }
  function card(titleKey, body, subKey) {
    return '<div class="card"><div class="section-title">' + esc(t(titleKey)) + (subKey ? ' <span class="sub">' + esc(t(subKey)) + '</span>' : '') + '</div>' + body + '</div>';
  }
  function pageHead(titleKey, subKey, actions) {
    return '<div class="page-head"><div><h1>' + esc(t(titleKey)) + '</h1>' + (subKey ? '<div class="sub">' + esc(t(subKey)) + '</div>' : '') + '</div><div class="spacer"></div><div class="page-actions">' + (actions || '') + '</div></div>';
  }
  function kv(rows) {
    return '<div class="kv">' + rows.map(function (r) { return '<div>' + esc(r[0]) + '</div><div>' + r[1] + '</div>'; }).join('') + '</div>';
  }
  function field(labelKey, input, full) {
    return '<div class="field' + (full ? ' full' : '') + '"><label>' + esc(t(labelKey)) + '</label>' + input + '</div>';
  }
  function inputEl(name, val, type, extra) { return '<input class="input" name="' + name + '" type="' + (type || 'text') + '" value="' + esc(val || '') + '" ' + (extra || '') + '>'; }
  function selectEl(name, options, current, extra) {
    return '<select class="select" name="' + name + '" ' + (extra || '') + '>' + options.map(function (o) {
      return '<option value="' + esc(o[0]) + '"' + (o[0] === current ? ' selected' : '') + '>' + esc(o[1]) + '</option>';
    }).join('') + '</select>';
  }
  function cListBlock(grid, rows) {
    var f = state.filters;
    var statuses = [['', t('common.all')]].concat(['DRAFT', 'NOT_STARTED', 'IN_PROGRESS', 'PENDING_REVIEW', 'COMPLETED', 'CANCELLED', 'ARCHIVED'].map(function (s) { return [s, t('status.' + s)]; }));
    var depts = [['', t('common.all')]].concat(D.departments.filter(function (d) { return d.status === 'ACTIVE'; }).map(function (d) { return [d.name, d.name]; }));
    var search = '<form class="c-search-form">' +
      '<label><span>' + esc(t('c.keyword')) + '</span><input class="input" data-filter="q" value="' + esc(f.q) + '" placeholder="' + esc(t('common.search')) + '"></label>' +
      '<label><span>' + esc(t('c.status')) + '</span><select class="select" data-filter="status">' + statuses.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (f.status === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select></label>' +
      '<label><span>' + esc(t('c.dept')) + '</span><select class="select" data-filter="dept">' + depts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (f.dept === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select></label>' +
      '<div class="c-search-actions">' + btn('c.search', 'act-preview', 'sm primary') + btn('c.reset', 'clear-filters', 'sm') + '</div></form>';
    var toolbar = '<div class="c-table-toolbar">' +
      '<label><input type="checkbox"> ' + esc(t('c.selectAll')) + '</label>' +
      '<span class="c-sep"></span><span class="small">' + esc(t('c.bulk')) + '</span>' +
      btn('common.edit', 'act-edit-user', 'sm') + btn('common.delete', 'act-archive', 'sm') +
      '<span class="spacer"></span>' +
      btn('c.columns', 'act-preview', 'sm') + btn('c.density', 'act-preview', 'sm') + btn('c.filter', 'clear-filters', 'sm') + btn('c.export', 'act-export', 'sm primary') + '</div>';
    var pager = '<div class="c-pager"><span>' + esc(t('c.total')) + ' ' + rows.length + ' ' + esc(t('c.records')) + '</span>' +
      '<span class="spacer"></span>' +
      '<select class="select c-pagesize" aria-label="' + esc(t('c.perPage')) + '">' +
      ['10', '20', '50'].map(function (n) { return '<option>' + n + ' ' + esc(t('c.perPage')) + '</option>'; }).join('') + '</select>' +
      '<div class="c-pager-btns"><button type="button" class="on">1</button><button type="button" data-act="act-preview">2</button><button type="button" data-act="act-preview">3</button><button type="button" data-act="act-preview">›</button></div></div>';
    return '<div class="c-list">' + search +
      '<div class="c-protable">' + toolbar +
      '<div class="c-table-wrap">' + grid + '</div>' + pager + '</div></div>';
  }
  function table(cols, rows, cardFn) {
    var th = cols.map(function (c) { return '<th class="' + (c.cls || '') + '">' + esc(t(c.label)) + '</th>'; }).join('');
    var tb = rows.map(function (r, i) { return '<tr>' + cols.map(function (c) { return '<td class="' + (c.cls || '') + '">' + (c.render ? c.render(r, i) : esc(r[c.key])) + '</td>'; }).join('') + '</tr>'; }).join('');
    if (!rows.length) return '<div class="empty"><span class="big">◌</span>' + esc(t('common.noResults')) + '</div>';
    var listFn = isMobileA() ? function (r) { return richCard(cols, r); } : (cardFn || defaultCard);
    var grid = '<div class="table-wrap"><table><thead><tr>' + th + '</tr></thead><tbody>' + tb + '</tbody></table></div>';
    if (isDesktopLayout() && state.style === 'b') {
      grid = '<div class="b-datagrid">' + grid +
        '<div class="b-grid-footer"><span>' + esc(t('b.gridRows')) + ': ' + rows.length + '</span>' +
        '<div class="b-grid-pager"><button type="button" class="on">1</button><button type="button" data-act="act-preview">2</button><button type="button" data-act="act-preview">›</button></div></div></div>';
    } else if (isDesktopLayout() && state.style === 'c') {
      grid = cListBlock(grid, rows);
    }
    return grid + '<div class="card-list">' + rows.map(listFn).join('') + '</div>';
  }
  function richCard(cols, r) {
    var title = L(r.title || r.name || r.email || r.no || r.item || r.action || r.fn || r.period || r.label || r.id) || '';
    var badges = r.status ? statusBadge(r.status) : '';
    if (r.risk && r.risk !== 'ON_TRACK') badges += riskBadge(r.risk);
    var fields = cols.filter(function (c) {
      return c.label !== 'common.actions' && c.label !== 'items.status' && c.label !== 'common.status';
    }).slice(0, 4).map(function (c) {
      var value = c.render ? c.render(r) : esc(r[c.key]);
      return '<div class="m-card-field"><span>' + esc(t(c.label)) + '</span><b>' + value + '</b></div>';
    }).join('');
    return '<article class="m-card">' + (badges ? '<div class="m-card-badges">' + badges + '</div>' : '') +
      '<div class="m-card-title">' + esc(title) + '</div>' +
      '<div class="m-card-fields">' + fields + '</div></article>';
  }
  function defaultCard(r) {
    return '<div class="item-card"><div class="top"><span class="title">' + esc(L(r.title || r.name || r.email)) + '</span></div><div class="kv-line">' +
      Object.keys(r).slice(0, 3).map(function (k) { return '<span>' + esc(k) + ': <b>' + esc(r[k]) + '</b></span>'; }).join('') + '</div></div>';
  }
  function itemCard(it) {
    return '<div class="item-card" data-act="item" data-v="' + it.id + '"><div class="top">' +
      statusBadge(it.status) + (it.risk !== 'ON_TRACK' ? riskBadge(it.risk) : '') + '<span class="title">' + esc(L(it.title)) + '</span></div>' +
      '<div class="kv-line"><span>' + esc(t('items.actionDeadline')) + ': <b>' + esc(fmtDate(it.deadline)) + '</b></span>' +
      '<span>' + esc(t('items.owner')) + ': <b>' + esc(it.owner || '—') + '</b></span>' +
      '<span>' + esc(it.dept) + '</span></div></div>';
  }
  function appItemCard(it) { return itemCard(it); }
  function emptyCard(textKey) { return '<div class="empty"><span class="big">◌</span>' + esc(t(textKey)) + '</div>'; }

  var MENU_TREE = [
    { id: 'g-overview', label: 'nav.overviewGroup', icon: '◈', children: [
      { id: 'p-daily', label: 'nav.dashboard', icon: '▦', children: [
        { label: 'nav.dashboard', view: 'dashboard' },
        { label: 'nav.myWork', view: 'my-work' }
      ] },
      { id: 'p-inbox', label: 'nav.reminderGroup', icon: '◷', children: [
        { label: 'nav.notifications', view: 'notifications' },
        { label: 'nav.reminderRules', view: 'reminders' }
      ] }
    ] },
    { id: 'g-items', label: 'nav.itemGroup', icon: '▤', children: [
      { id: 'p-records', label: 'nav.items', icon: '▤', children: [
        { label: 'nav.items', view: 'items' },
        { label: 'nav.newItem', view: 'new-item' },
        { label: 'nav.archive', view: 'archive' }
      ] },
      { id: 'p-config', label: 'nav.itemConfigGroup', icon: '⚙', children: [
        { label: 'nav.categories', view: 'categories' }
      ] },
      { id: 'p-schedules', label: 'nav.recurringGroup', icon: '⟳', children: [
        { label: 'nav.recurring', view: 'recurring' }
      ] }
    ] },
    { id: 'g-org', label: 'nav.org', icon: '◍', children: [
      { id: 'p-identity', label: 'nav.identityGroup', icon: '⚿', children: [
        { label: 'nav.users', view: 'users' },
        { label: 'nav.roles', view: 'roles' }
      ] },
      { id: 'p-structure', label: 'nav.structureGroup', icon: '▣', children: [
        { label: 'nav.departments', view: 'departments' },
        { label: 'nav.members', view: 'members' },
        { label: 'nav.handovers', view: 'handovers' }
      ] }
    ] },
    { id: 'g-data', label: 'nav.data', icon: '↥', children: [
      { id: 'p-csv', label: 'nav.csvGroup', icon: '↧', children: [
        { label: 'nav.import', view: 'import' },
        { label: 'nav.export', view: 'export' }
      ] },
      { id: 'p-integration', label: 'nav.integrationGroup', icon: '◇', children: [
        { label: 'nav.extensions', view: 'p1' }
      ] }
    ] },
    { id: 'g-admin', label: 'nav.adminGroup', icon: '⚙', children: [
      { id: 'p-workspace', label: 'nav.settings', icon: '⚙', children: [
        { label: 'nav.workspace', view: 'settings' }
      ] },
      { id: 'p-account', label: 'nav.accountGroup', icon: '◌', children: [
        { label: 'nav.account', view: 'account' },
        { label: 'auth.signIn', view: 'login' }
      ] }
    ] }
  ];

  var LABEL_BY_VIEW = {}, LEAF_PATHS = {}, ALL_NODES = [];
  (function indexTree() {
    MENU_TREE.forEach(function (g) {
      ALL_NODES.push(g.id);
      g.children.forEach(function (p) {
        ALL_NODES.push(p.id);
        p.children.forEach(function (leaf) {
          LABEL_BY_VIEW[leaf.view] = leaf.label;
          LEAF_PATHS[leaf.view] = [g.id, p.id];
        });
      });
    });
  })();
  LABEL_BY_VIEW['item-detail'] = 'nav.items';
  var BOTTOM = [['dashboard', 'nav.dashboard', '▦'], ['items', 'nav.items', '▤'], ['notifications', 'nav.notifications', '◷'], ['my-work', 'nav.myWork', '◉']];

  function saveOpen() { try { localStorage.setItem('dt.open', JSON.stringify(state.open)); } catch (e) {} }
  function openPath(view) {
    (LEAF_PATHS[view] || []).forEach(function (id) { state.open[id] = true; });
    saveOpen();
  }

  function treeHtml() {
    var activeView = state.style === 'c' && state.view === 'item-detail' ? 'items' : state.view;
    return MENU_TREE.map(function (g) {
      var gOpen = !!state.open[g.id];
      var parents = g.children.map(function (p) {
        var pOpen = !!state.open[p.id];
        var leaves = p.children.map(function (leaf) {
          var unread = leaf.view === 'notifications' ? D.notifications.filter(function (n) { return !n.read; }).length : 0;
          return '<button type="button" class="nav-link l3' + (activeView === leaf.view ? ' active' : '') + '" data-view="' + leaf.view + '">' +
            '<span class="nav-ico">·</span><span>' + esc(t(leaf.label)) + '</span>' +
            (unread ? '<span class="nav-badge">' + unread + '</span>' : '') + '</button>';
        }).join('');
        return '<button type="button" class="nav-link l2 nav-parent" data-act="nav-toggle" data-v="' + p.id + '">' +
          '<span class="nav-ico">' + p.icon + '</span><span>' + esc(t(p.label)) + '</span>' +
          '<span class="caret">' + (pOpen ? '▾' : '▸') + '</span></button>' +
          '<div class="nav-sub' + (pOpen ? '' : ' collapsed') + '">' + leaves + '</div>';
      }).join('');
      return '<button type="button" class="nav-link l1 nav-parent" data-act="nav-toggle" data-v="' + g.id + '">' +
        '<span class="nav-ico">' + g.icon + '</span><span>' + esc(t(g.label)) + '</span>' +
        '<span class="caret">' + (gOpen ? '▾' : '▸') + '</span></button>' +
        '<div class="nav-sub' + (gOpen ? '' : ' collapsed') + '">' + parents + '</div>';
    }).join('');
  }
  function navTools() {
    return '<div class="nav-tools">' +
      '<button type="button" data-act="nav-expand-all">' + esc(t('nav.expand')) + '</button>' +
      '<button type="button" data-act="nav-collapse-all">' + esc(t('nav.collapse')) + '</button></div>';
  }
  function navLinks() {
    return navTools() + treeHtml() + '<div class="language-note">' + esc(t('ui.languageNote')) + '</div>';
  }
  function moreDrawer() {
    if (!state.more) return '';
    return '<div class="card mobile-drawer mobile-only"><div class="section-title">' + esc(t('nav.more')) + '</div>' +
      navTools() + treeHtml() + '</div>';
  }
  function langSelect() {
    var html = (window.DT_LOCALES || []).map(function (l) {
      var text = l.native + (l.native !== l.label ? ' · ' + l.label : '');
      return '<option value="' + esc(l.code) + '"' + (state.lang === l.code ? ' selected' : '') + '>' + esc(text) + '</option>';
    }).join('');
    var planned = window.DT_PLANNED_LOCALES || [];
    if (planned.length) {
      html += '<optgroup label="' + esc(t('ui.plannedLanguages')) + '">' + planned.map(function (l) {
        return '<option value="' + esc(l.code) + '" disabled>' + esc(l.native) + ' · ' + esc(l.label) + '</option>';
      }).join('') + '</optgroup>';
    }
    return '<select class="select lang-select" data-lang-select aria-label="' + esc(t('ui.language')) + '" title="' + esc(t('ui.languageHint')) + '">' + html + '</select>';
  }
  function styleSeg() {
    return '<div class="seg hide-mobile" title="' + esc(t('ui.style')) + '">' +
      ['a', 'b', 'c'].map(function (s) { return '<button data-act="style" data-v="' + s + '" class="' + (state.style === s ? 'on' : '') + '">' + s.toUpperCase() + '</button>'; }).join('') + '</div>';
  }

  function mobileTreeHtml() {
    return MENU_TREE.map(function (g) {
      var gOpen = !!state.open[g.id];
      var parents = g.children.map(function (p) {
        var pOpen = !!state.open[p.id];
        var leaves = p.children.map(function (leaf) {
          var unread = leaf.view === 'notifications' ? D.notifications.filter(function (n) { return !n.read; }).length : 0;
          return '<button type="button" class="m-leaf' + (state.view === leaf.view ? ' active' : '') + '" data-view="' + leaf.view + '">' +
            '<span class="m-leaf-dot"></span><span class="m-leaf-label">' + esc(t(leaf.label)) + '</span>' +
            (unread ? '<span class="m-leaf-badge">' + unread + '</span>' : '') + '</button>';
        }).join('');
        return '<div class="m-parent"><button type="button" class="m-parent-btn' + (pOpen ? ' open' : '') + '" data-act="nav-toggle" data-v="' + p.id + '">' +
          '<span class="m-parent-ico">' + p.icon + '</span><span>' + esc(t(p.label)) + '</span>' +
          '<span class="m-caret">' + (pOpen ? '−' : '+') + '</span></button>' +
          '<div class="m-leaves' + (pOpen ? '' : ' collapsed') + '">' + leaves + '</div></div>';
      }).join('');
      return '<section class="m-group"><button type="button" class="m-group-btn' + (gOpen ? ' open' : '') + '" data-act="nav-toggle" data-v="' + g.id + '">' +
        '<span class="m-group-ico">' + g.icon + '</span><span class="m-group-label">' + esc(t(g.label)) + '</span>' +
        '<span class="m-caret">' + (gOpen ? '−' : '+') + '</span></button>' +
        '<div class="m-parents' + (gOpen ? '' : ' collapsed') + '">' + parents + '</div></section>';
    }).join('');
  }
  function mobileTopA(unread) {
    return '<header class="topbar m-topbar">' +
      '<button type="button" class="m-icon-btn" data-act="more" aria-label="' + esc(t('nav.more')) + '"><span class="m-burger"><i></i><i></i><i></i></span></button>' +
      '<div class="m-top-title">' + esc(t(LABEL_BY_VIEW[state.view] || 'nav.dashboard')) + '</div>' +
      '<div class="spacer"></div>' +
      '<button type="button" class="m-icon-btn" data-act="notify" aria-label="' + esc(t('nav.notifications')) + '">◷' + (unread ? '<i class="m-dot"></i>' : '') + '</button>' +
      '<button type="button" class="m-icon-btn" data-act="mobile-settings" aria-label="' + esc(t('ui.settings')) + '">⚙</button>' +
      '</header>';
  }
  function mobileBottomA(unread) {
    var tabs = BOTTOM.map(function (b) {
      var un = b[0] === 'notifications' ? unread : 0;
      return '<button type="button" data-view="' + b[0] + '" class="' + (state.view === b[0] ? 'on' : '') + '">' +
        '<span class="m-tab-ico">' + b[2] + (un ? '<i class="m-tab-badge">' + un + '</i>' : '') + '</span>' +
        '<span class="m-tab-label">' + esc(t(b[1])) + '</span></button>';
    }).join('');
    return '<nav class="bottom-nav m-bottom-nav">' + tabs +
      '<button type="button" data-act="more"><span class="m-tab-ico">···</span><span class="m-tab-label">' + esc(t('nav.more')) + '</span></button></nav>';
  }
  function mobileNavA() {
    if (!state.more) return '';
    return '<div class="m-nav-layer"><div class="m-nav-scrim" data-act="nav-close"></div><div class="m-nav-panel">' +
      '<div class="m-nav-head"><div class="m-nav-brand"><span class="m-brand-mark">D</span><span>' + esc(t('app.name')) + '</span></div>' +
      '<button type="button" class="m-icon-btn" data-act="nav-close" aria-label="' + esc(t('common.close')) + '">✕</button></div>' +
      '<button type="button" class="m-nav-ws" data-act="ws"><span>◈ ' + esc(ws().name) + '</span><span class="muted small">' + esc(ws().timezone) + '</span></button>' +
      '<div class="m-nav-tools">' + navTools() + '</div>' +
      '<div class="m-nav-scroll">' + mobileTreeHtml() + '</div>' +
      '<div class="m-nav-foot">' + esc(t('ui.demoNote')) + '</div></div></div>';
  }
  function mobileSheetA() {
    if (!state.sheet) return '';
    function seg(items, current, act) {
      return '<div class="m-seg">' + items.map(function (x) {
        return '<button type="button" data-act="' + act + '" data-v="' + x[0] + '" class="' + (current === x[0] ? 'on' : '') + '">' + esc(x[1]) + '</button>';
      }).join('') + '</div>';
    }
    return '<div class="m-sheet-layer"><div class="m-sheet-scrim" data-act="sheet-close"></div><div class="m-sheet">' +
      '<div class="m-sheet-grip"></div><div class="m-sheet-head"><h3>' + esc(t('ui.settings')) + '</h3>' +
      '<button type="button" class="m-icon-btn" data-act="sheet-close" aria-label="' + esc(t('common.close')) + '">✕</button></div>' +
      '<div class="m-sheet-row"><div class="m-sheet-label">' + esc(t('ui.workspace')) + '</div>' +
      '<button type="button" class="m-sheet-value" data-act="ws">◈ ' + esc(ws().name) + ' <span class="muted small">' + esc(ws().timezone) + '</span></button></div>' +
      '<div class="m-sheet-row"><div class="m-sheet-label">' + esc(t('ui.language')) + '</div>' + langSelect() + '</div>' +
      '<div class="m-sheet-row"><div class="m-sheet-label">' + esc(t('ui.viewport')) + '</div>' + seg([['auto', 'Auto'], ['desktop', 'Web'], ['mobile', 'Mobile']], state.vp, 'vp') + '</div>' +
      '<div class="m-sheet-row"><div class="m-sheet-label">' + esc(t('ui.style')) + '</div>' + seg([['a', 'A'], ['b', 'B'], ['c', 'C']], state.style, 'style') + '</div>' +
      '<p class="m-sheet-hint">' + esc(t('ui.languageNote')) + ' ' + esc(t('ui.languageHint')) + '</p></div></div>';
  }
  function overlays() {
    return (state.toast ? '<div class="toast" data-act="toast-close">' + esc(t(state.toast)) + '</div>' : '') +
      (state.modal ? '<div class="modal-backdrop" data-act="modal-close"><div class="modal"><h3>' + esc(t('modal.title')) + '</h3><p>' + esc(t(state.modal.body || 'modal.body')) + '</p><div class="actions">' + btn('common.cancel', 'modal-close') + btn('common.confirm', 'modal-confirm', 'primary') + '</div></div></div>' : '');
  }
  function shellB(body) {
    var unread = D.notifications.filter(function (n) { return !n.read; }).length;
    var drawer = '';
    if (state.bDrawer) {
      drawer = '<div class="b-drawer-layer"><div class="b-drawer-scrim" data-act="b-drawer-close"></div>' +
        '<aside class="b-drawer"><div class="b-drawer-head"><span>' + esc(t('app.name')) + '</span>' +
        '<button type="button" class="b-menu-btn" data-act="b-drawer-close" aria-label="' + esc(t('common.close')) + '">✕</button></div>' +
        '<div class="nav-tools">' + navTools() + '</div><div class="b-drawer-scroll">' + treeHtml() + '</div>' +
        '<div class="b-drawer-foot">' + esc(t('ui.demoNote')) + '</div></aside></div>';
    }
    var sheet = '';
    if (state.bSheet) {
      var templates = D.templates.map(function (tpl) {
        return '<button type="button" class="b-template" data-act="b-quick-create"><span class="ico">▤</span><span>' +
          esc(L(tpl.name)) + '<span class="sub">' + esc(tpl.rrule) + '</span></span></button>';
      }).join('') + '<button type="button" class="b-template" data-act="b-quick-create"><span class="ico">＋</span><span>' + esc(t('b.blankItem')) + '</span></button>';
      sheet = '<div class="b-sheet-layer"><div class="b-sheet-scrim" data-act="b-sheet-close"></div>' +
        '<aside class="b-sheet"><div class="b-sheet-head"><h3>' + esc(t('b.quickCreate')) + '</h3>' +
        '<button type="button" class="b-menu-btn" data-act="b-sheet-close" aria-label="' + esc(t('common.close')) + '">✕</button></div>' +
        '<div class="b-sheet-body"><div class="b-sheet-label">' + esc(t('b.templates')) + '</div>' + templates + '</div></aside></div>';
    }
    var appbar = '<header class="b-appbar">' +
      '<button type="button" class="b-menu-btn" data-act="b-drawer-open" aria-label="' + esc(t('b.openNav')) + '">☰</button>' +
      '<div class="b-brand"><span class="b-brand-mark">D</span>' + esc(t('app.name')) + '</div>' +
      '<input class="b-search" placeholder="' + esc(t('b.search')) + '">' +
      '<div class="spacer"></div><div class="b-appbar-actions">' + commonControls(unread, 'b-avatar') + '</div></header>';
    return '<div class="b-shell">' + appbar + '<div class="b-body"><main class="b-content">' + body + '</main></div>' +
      '<button type="button" class="b-fab" data-act="b-sheet-open" title="' + esc(t('b.quickCreate')) + '">＋</button>' +
      '<div class="footer-note">' + esc(t('ui.demoNote')) + ' · ' + esc(t('ui.zeroDep')) + '</div>' +
      drawer + sheet + overlays() + '</div>';
  }
  function cTabsHtml() {
    return '<div class="c-tabs" aria-label="' + esc(t('c.tabs')) + '">' + state.cTabs.map(function (v) {
      return '<div class="c-tab' + (state.view === v ? ' active' : '') + '">' +
        '<button type="button" class="c-tab-label" data-act="c-tab-open" data-v="' + v + '">' + esc(t(LABEL_BY_VIEW[v] || 'nav.dashboard')) + '</button>' +
        (state.cTabs.length > 1 ? '<button type="button" class="c-tab-close" data-act="c-tab-close" data-v="' + v + '" aria-label="' + esc(t('c.closeTab')) + '">×</button>' : '') +
        '</div>';
    }).join('') + '</div>';
  }
  function shellC(body) {
    var unread = D.notifications.filter(function (n) { return !n.read; }).length;
    var currentG = MENU_TREE.filter(function (g) { return g.id === state.cGroup; })[0] || MENU_TREE[0];
    var currentP = currentG.children.filter(function (p) { return p.id === state.cParent; })[0] || currentG.children[0];
    var crumbs = '<div class="c-crumbs">' + esc(t(currentG.label)) + ' <span class="sep">/</span> ' +
      esc(t(currentP.label)) + ' <span class="sep">/</span> <b>' + esc(t(LABEL_BY_VIEW[state.view] || 'nav.dashboard')) + '</b></div>';
    var navbar = '<header class="c-navbar">' +
      '<div class="c-brand"><span class="c-brand-mark">D</span>' + esc(t('app.name')) + '</div>' +
      crumbs + '<div class="spacer"></div>' +
      '<input class="c-global-search" placeholder="' + esc(t('b.search')) + '">' +
      '<div class="c-navbar-tools">' + commonControls(unread, 'c-avatar') + '</div></header>';
    var sidebar = '<aside class="c-sidebar" aria-label="' + esc(t('c.sideNav')) + '">' +
      '<div class="c-sidebar-brand"><span class="c-sidebar-mark">D</span><span>' + esc(t('app.name')) + '</span></div>' +
      '<div class="c-sidebar-tools">' + navTools() + '</div>' +
      '<nav class="c-sidebar-nav">' + treeHtml() + '</nav></aside>';
    return '<div class="c-shell">' + navbar +
      '<div class="c-body">' + sidebar +
      '<div class="c-main">' + cTabsHtml() + '<main class="c-content">' + body + '</main></div></div>' +
      overlays() + '</div>';
  }
  function shell(body) {
    if (isDesktopLayout()) {
      if (state.style === 'b') return shellB(body);
      if (state.style === 'c') return shellC(body);
    }
    var unread = D.notifications.filter(function (n) { return !n.read; }).length;
    var mA = isMobileA();
    var side = mA ? '' : '<aside class="sidebar"><div class="brand"><div class="brand-mark">D</div><div><div class="brand-name">' + esc(t('app.name')) + '</div><div class="brand-sub">' + esc(t('app.tagline')) + '</div></div></div>' + navLinks() + '</aside>';
    var desktopTop = '<header class="topbar">' +
      '<button type="button" class="btn sm mobile-only" data-act="more" title="' + esc(t('nav.more')) + '">☰</button>' +
      '<div class="top-title desktop-only">' + esc(t(LABEL_BY_VIEW[state.view] || 'nav.dashboard')) + '</div>' +
      '<div class="spacer"></div>' +
      '<button class="ws-switch" data-act="ws" title="' + esc(t('ui.workspace')) + '">◈ ' + esc(ws().name) + ' ▾</button>' +
      langSelect() +
      (state.style === 'a' ? themeSelect() : '') +
      '<div class="seg"><button data-act="vp" data-v="auto" class="' + (state.vp === 'auto' ? 'on' : '') + '">Auto</button><button data-act="vp" data-v="desktop" class="' + (state.vp === 'desktop' ? 'on' : '') + '">Web</button><button data-act="vp" data-v="mobile" class="' + (state.vp === 'mobile' ? 'on' : '') + '">Mobile</button></div>' +
      styleSeg() +
      '<button class="bell" data-act="notify" title="' + esc(t('nav.notifications')) + '">◷' + (unread ? '<i></i>' : '') + '</button>' +
      '<div class="avatar" title="Ava Chen">AC</div></header>';
    var desktopBottom = '<nav class="bottom-nav">' + BOTTOM.map(function (b) {
      var un = b[0] === 'notifications' ? unread : 0;
      return '<button data-view="' + b[0] + '" class="' + (state.view === b[0] ? 'on' : '') + '"><span class="ico">' + b[2] + '</span>' + esc(t(b[1])) + (un ? '<span class="nav-badge">' + un + '</span>' : '') + '</button>';
    }).join('') + '</nav>';
    var top = mA ? mobileTopA(unread) : desktopTop;
    var bottom = mA ? mobileBottomA(unread) : desktopBottom;
    var drawer = mA ? mobileNavA() : moreDrawer();
    var toastHtml = state.toast ? '<div class="toast" data-act="toast-close">' + esc(t(state.toast)) + '</div>' : '';
    var modalHtml = state.modal ? '<div class="modal-backdrop" data-act="modal-close"><div class="modal"><h3>' + esc(t('modal.title')) + '</h3><p>' + esc(t(state.modal.body || 'modal.body')) + '</p><div class="actions">' + btn('common.cancel', 'modal-close') + btn('common.confirm', 'modal-confirm', 'primary') + '</div></div></div>' : '';
    return '<div id="viewport"><div class="app-shell">' + side + '<div class="main">' + top +
      '<main class="content">' + drawer + body + '</main>' + bottom + '</div></div>' +
      '<div class="footer-note">' + esc(t('ui.demoNote')) + ' · ' + esc(t('ui.zeroDep')) + '</div></div>' +
      toastHtml + modalHtml + (mA ? mobileSheetA() : '');
  }

  function vDashboard() {
    var s = D.stats;
    var stats = [
      ['dashboard.total', s.total, 'neutral'], ['dashboard.dueSoon', s.dueSoon, 'warn'], ['dashboard.overdue', s.overdue, 'danger'],
      ['dashboard.awaitingMe', s.awaitingMe, 'info'], ['dashboard.pendingReview', s.pendingReview, 'purple'], ['dashboard.completedMonth', s.completedMonth, 'ok']
    ];
    var cards = stats.map(function (x) {
      return '<div class="stat" data-tone="' + x[2] + '" data-view="items"><div class="label"><span class="dot" style="width:6px;height:6px;border-radius:50%;background:currentColor"></span>' + esc(t(x[0])) + '</div><div class="value">' + x[1] + '</div><div class="hint">' + esc(t('dashboard.statHint')) + '</div></div>';
    }).join('');
    var todos = D.items.filter(function (i) { return i.status !== 'ARCHIVED' && i.status !== 'COMPLETED'; })
      .sort(function (a, b) { return (a.risk === 'OVERDUE' ? -1 : 0) - (b.risk === 'OVERDUE' ? -1 : 0); }).slice(0, 5);
    var todoCols = [
      { label: 'items.status', render: function (r) { return statusBadge(r.status); } },
      { label: 'items.name', render: function (r) { return '<span class="link" data-act="item" data-v="' + r.id + '">' + esc(L(r.title)) + '</span>'; } },
      { label: 'items.actionDeadline', cls: 'num', render: function (r) { return esc(fmtDate(r.deadline)); } },
      { label: 'items.owner', render: function (r) { return esc(r.owner || '—'); } },
      { label: 'items.risk', render: function (r) { return riskBadge(r.risk); } }
    ];
    var dist = s.deptDistribution.map(function (d) { return '<div class="dept-bar"><span class="name">' + esc(d.name) + '</span><span class="track"><i style="width:' + (d.value / 14 * 100) + '%"></i></span><span class="v">' + d.value + '</span></div>'; }).join('');
    var recent = D.notifications.slice(0, 3).map(function (n) { return notifRow(n); }).join('');
    return pageHead('dashboard.title', 'dashboard.statHint', btn('common.refresh', 'refresh') + btn('dashboard.viewAll', 'view-items', 'primary', 'items')) +
      '<div class="stat-grid">' + cards + '</div>' +
      '<div class="grid-2"><div class="stack">' +
      card('dashboard.todos', table(todoCols, todos, appItemCard), 'common.viewAll') +
      card('dashboard.recentNotifications', recent || emptyCard('notif.empty'), 'notif.mandatory') +
      '</div><div class="stack">' +
      card('dashboard.deptDistribution', dist, 'dashboard.completionRate') +
      card('dashboard.completionRate', '<div class="kv"><div>' + esc(t('dashboard.completedMonth')) + '</div><div class="mono">12</div><div>' + esc(t('dashboard.completionRate')) + '</div><div class="mono">71%</div></div><div class="bar" style="margin-top:10px"><i style="width:71%"></i></div>', 'common.result') +
      '</div></div>';
  }

  function filteredItems() {
    var f = state.filters;
    return D.items.filter(function (i) {
      if (f.status && i.status !== f.status) return false;
      if (f.dept && i.dept !== f.dept) return false;
      if (f.q && (L(i.title) + ' ' + i.no + ' ' + (i.owner || '')).toLowerCase().indexOf(f.q.toLowerCase()) < 0) return false;
      return true;
    }).sort(function (a, b) {
      if (f.sort === 'expiry') return String(a.expiry || '9').localeCompare(String(b.expiry || '9'));
      if (f.sort === 'created') return a.no.localeCompare(b.no);
      return String(a.deadline || '9').localeCompare(String(b.deadline || '9'));
    });
  }
  function vItems() {
    var f = state.filters;
    var statuses = [['', t('common.all')]].concat(['DRAFT', 'NOT_STARTED', 'IN_PROGRESS', 'PENDING_REVIEW', 'COMPLETED', 'CANCELLED', 'ARCHIVED'].map(function (s) { return [s, t('status.' + s)]; }));
    var depts = [['', t('common.all')]].concat(D.departments.filter(function (d) { return d.status === 'ACTIVE'; }).map(function (d) { return [d.name, d.name]; }));
    var sorts = [['deadline', t('items.sortDeadline')], ['expiry', t('items.sortExpiry')], ['created', t('items.sortCreated')]];
    var toolbar = '<div class="toolbar">' +
      '<input class="input search" data-filter="q" value="' + esc(f.q) + '" placeholder="' + esc(t('common.search')) + '">' +
      '<select class="select" data-filter="status">' + statuses.map(function (o) { return '<option value="' + o[0] + '"' + (f.status === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>' +
      '<select class="select" data-filter="dept">' + depts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (f.dept === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>' +
      '<select class="select" data-filter="sort">' + sorts.map(function (o) { return '<option value="' + o[0] + '"' + (f.sort === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>' +
      btn('common.clear', 'clear-filters') + btn('items.bulkArchive', 'bulk-archive') + btn('items.exportSelected', 'export-selected') + '</div>';
    var cols = [
      { label: 'items.status', render: function (r) { return statusBadge(r.status); } },
      { label: 'items.name', render: function (r) { return '<span class="link" data-act="item" data-v="' + r.id + '">' + esc(L(r.title)) + '</span><div class="small muted mono">' + r.no + '</div>'; } },
      { label: 'items.actionDeadline', cls: 'num', render: function (r) { return esc(fmtDate(r.deadline)); } },
      { label: 'items.expiryDate', cls: 'num', render: function (r) { return esc(fmtDate(r.expiry)); } },
      { label: 'items.owner', render: function (r) { return esc(r.owner || '—'); } },
      { label: 'items.dept', render: function (r) { return esc(r.dept); } },
      { label: 'items.risk', render: function (r) { return riskBadge(r.risk); } },
      { label: 'common.actions', cls: 'actions', render: function (r) { return iconBtn('›', 'item', r.id, t('common.view')) + ' ' + iconBtn('✎', 'edit-item', r.id, t('common.edit')); } }
    ];
    return pageHead('items.title', '', btn('items.new', 'view-new', 'primary')) + toolbar +
      '<div class="row" style="margin-bottom:10px"><span class="small muted">' + esc(filteredItems().length + ' ' + t('common.items')) + '</span></div>' +
      table(cols, filteredItems(), appItemCard);
  }

  function vItemDetail() {
    var it = D.items.filter(function (x) { return x.id === state.itemId; })[0] || D.items[0];
    var acts = [btn('items.start', 'act-start', '', it.id), btn('items.updateProgress', 'act-progress', '', it.id), btn('items.submit', 'act-submit', 'primary', it.id), btn('items.confirm', 'act-confirm', '', it.id), btn('items.reject', 'act-reject', 'danger', it.id)];
    var dual = '<div class="grid-2"><div class="card"><div class="section-title">' + esc(t('items.expiryDate')) + '</div><div class="mono" style="font-size:19px;font-weight:700">' + esc(fmtDate(it.expiry)) + '</div><div class="small muted" style="margin-top:4px">' + esc(t('items.validFrom')) + ': ' + esc(fmtDate(it.validFrom)) + '</div></div>' +
      '<div class="card"><div class="section-title">' + esc(t('items.actionDeadline')) + '</div><div class="mono" style="font-size:19px;font-weight:700">' + esc(fmtDate(it.deadline)) + '</div><div class="small muted" style="margin-top:4px">' + esc(t('items.noticePeriod')) + ': ' + it.notice + '</div></div></div>' +
      '<div class="hint accent" style="margin-top:10px">' + esc(t('items.dualDateHint')) + '</div>' +
      '<div class="kv" style="margin-top:10px">' +
      '<div>' + esc(t('items.autoCalculated')) + '</div><div>' + esc(t('items.deadlineHint')) + '</div>' +
      '<div>' + esc(t('items.daysLeft')) + '</div><div class="mono">' + (it.risk === 'OVERDUE' ? '−' : '') + '12</div></div>' +
      '<div class="row" style="margin-top:10px">' + btn('items.editDates', 'act-recalculate') + btn('items.editOwner', 'act-handover-view') + '</div>';
    var resp = kv([
      [t('items.owner'), esc(it.owner || t('risk.UNASSIGNED'))], [t('items.backup'), esc(it.backup)],
      [t('items.reviewer'), esc(it.reviewer)], [t('items.watchers'), String(it.watchers)], [t('items.dept'), esc(it.dept)], [t('items.category'), esc(L((D.categories.filter(function (c) { return c.id === it.category; })[0] || {}).name))]
    ]);
    var plans = D.reminderPlans.slice(0, 4).map(function (p) {
      return '<div class="notif-item"><div class="ico">◷</div><div style="flex:1"><div class="title mono">' + esc(p.item) + ' · ' + esc(fmtDT(p.at)) + '</div><div class="meta">' + esc(p.targets) + ' · ' + esc(p.channel) + (p.error ? ' · <span style="color:var(--danger)">' + esc(p.error) + '</span>' : '') + '</div></div>' + badgeText(p.status, p.status) + '</div>';
    }).join('');
    var attach = '<div class="kv"><div>contract_signed.pdf</div><div class="small">PDF · 240 KB · ' + esc(t('items.attachmentSection')) + '</div><div>notice_draft.docx</div><div class="small">DOCX · 38 KB</div></div>' +
      '<div class="row" style="margin-top:10px">' + btn('common.upload', 'act-upload') + btn('common.download', 'act-download') + '</div>';
    var timeline = D.activities.filter(function (a) { return a.item === it.id; }).map(function (a) {
      return '<div class="timeline-item"><div><b>' + esc(a.actor) + '</b> · ' + esc(a.action) + '</div><div class="meta">' + esc(fmtDT(a.at)) + (a.remark ? ' · ' + esc(a.remark) : '') + '</div><div class="change">' + esc(a.before) + ' → ' + esc(a.after) + '</div></div>';
    }).join('') || emptyCard('common.noData');
    var processing = '<div class="kv"><div>' + esc(t('items.status')) + '</div><div>' + statusBadge(it.status) + '</div><div>' + esc(t('items.risk')) + '</div><div>' + riskBadge(it.risk) + '</div><div>' + esc(t('items.tags')) + '</div><div>' + esc((it.tags || []).join(', ')) + '</div><div>' + esc(t('items.location')) + '</div><div>' + esc(it.location) + '</div></div>' +
      '<div class="section-title" style="margin-top:14px">' + esc(t('items.updateProgress')) + '</div><div class="bar"><i style="width:' + it.progress + '%"></i></div><div class="small muted" style="margin-top:6px">' + it.progress + '%</div>' +
      '<div class="hint" style="margin-top:12px">' + esc(L(it.notes)) + '</div>' +
      '<div class="row" style="margin-top:12px">' + btn('items.reject', 'act-reject', 'danger') + btn('items.cancelItem', 'act-cancel', 'danger') + btn('items.archiveItem', 'act-archive') + '</div>';
    return pageHead('items.detail', '', '<span class="mono small muted">' + it.no + '</span>' + statusBadge(it.status) + riskBadge(it.risk) + acts.join('')) +
      '<div class="grid-2"><div class="stack">' +
      card('items.dates', dual, 'items.dualDateHint') +
      card('items.responsibility', resp) +
      card('items.reminderPlan', plans, 'items.reminderPreviewHint') +
      card('items.attachmentSection', attach) +
      card('items.timeline', '<div class="timeline">' + timeline + '</div>', 'common.showHistory') +
      '</div><div class="stack">' + card('items.processing', processing) +
      card('items.predecessor', kv([[t('items.predecessor'), '—'], [t('items.successor'), it.id === 'i8' ? 'DT-1009' : '—'], [t('items.template'), esc(L((D.templates.filter(function (x) { return x.id === it.template; })[0] || {}).name))]])) +
      '</div></div>';
  }

  function vItemNew() {
    var cats = D.categories.map(function (c) { return [c.id, L(c.name)]; });
    var depts = D.departments.filter(function (d) { return d.status === 'ACTIVE'; }).map(function (d) { return [d.name, d.name]; });
    var owners = D.users.map(function (u) { return [u.name, u.name]; });
    var templates = D.templates.map(function (x) { return '<button type="button" class="chip' + (state.tab === x.id ? ' on' : '') + '" data-act="tab" data-v="' + x.id + '">' + esc(L(x.name)) + '</button>'; }).join('');
    return pageHead('items.new', 'items.templateHint', btn('items.saveDraft', 'act-save') + btn('items.createItem', 'act-create-item', 'primary')) +
      '<form id="item-form"><div class="stack">' +
      card('items.template', '<div class="chips">' + templates + '</div><div class="hint" style="margin-top:10px">' + esc(t('items.templateHint')) + '</div>') +
      card('items.basic', '<div class="form-grid">' +
        field('items.name', inputEl('title', 'Office Software Service Contract Renewal'), true) +
        field('items.category', selectEl('category', cats, 'c1')) +
        field('items.dept', selectEl('dept', depts, 'Procurement')) +
        field('items.description', inputEl('description', ''), true) +
        field('items.location', inputEl('location', 'New York Office')) +
        field('items.tags', inputEl('tags', 'contract, renewal')) +
        '</div>') +
      card('items.dates', '<div class="hint accent">' + esc(t('items.dualDateHint')) + '</div><div class="form-grid" style="margin-top:12px">' +
        field('items.validFrom', inputEl('validFrom', '2026-04-01', 'date')) +
        field('items.expiryDate', inputEl('expiry', '2027-04-01', 'date')) +
        field('items.noticePeriod', inputEl('notice', '90', 'number')) +
        field('items.actionDeadline', inputEl('deadline', '2027-01-01', 'date')) +
        field('items.autoCalc', '<label class="row small"><input type="checkbox" checked> ' + esc(t('items.autoCalculated')) + '</label>') +
        field('items.autoRenew', '<label class="row small"><input type="checkbox" checked> ' + esc(t('items.autoRenew')) + '</label>') +
        field('items.changeReason', inputEl('reason', ''), true) +
        '</div>') +
      card('items.responsibility', '<div class="form-grid">' +
        field('items.owner', selectEl('owner', owners, 'Noah Weber')) +
        field('items.backup', selectEl('backup', owners, 'Ava Chen')) +
        field('items.reviewer', selectEl('reviewer', owners, 'Ava Chen')) +
        field('items.watchers', inputEl('watchers', 'Mia Rodriguez')) +
        '</div>') +
      card('items.reminders', '<div class="form-grid">' +
        field('items.reminderNodes', inputEl('nodes', '-60, -30, -7, 0')) +
        field('items.reminderTargets', inputEl('targets', 'OWNER, BACKUP, WATCHER')) +
        field('items.overdueRepeat', inputEl('repeat', '3', 'number')) +
        field('items.previewReminders', '<button type="button" class="btn" data-act="act-preview">' + esc(t('common.preview')) + '</button>') +
        '</div><div class="hint" style="margin-top:10px">' + esc(t('items.previewResult')) + ' ' + esc(t('items.reminderPreviewHint')) + '</div>') +
      card('items.attachmentSection', '<div class="hint">' + esc(t('ui.demoNote')) + '</div><div class="row" style="margin-top:10px">' + btn('common.upload', 'act-upload') + '</div>') +
      '</div></form>';
  }

  function vRecurring() {
    var tab = state.tab || 'templates';
    var tabs = '<div class="tabs">' +
      '<button class="tab' + (tab === 'templates' ? ' on' : '') + '" data-act="tab" data-v="templates">' + esc(t('recurring.templates')) + '</button>' +
      '<button class="tab' + (tab === 'occurrences' ? ' on' : '') + '" data-act="tab" data-v="occurrences">' + esc(t('recurring.occurrences')) + '</button></div>';
    if (tab === 'occurrences') {
      var oc = D.occurrences.map(function (o) {
        return '<div class="item-card"><div class="top">' + statusBadge(o.status) + '<span class="title mono">' + o.period + '</span></div><div class="kv-line"><span>' + esc(t('items.dueDate')) + ': <b>' + esc(fmtDate(o.due)) + '</b></span><span>' + esc(t('items.owner')) + ': <b>' + esc(o.owner) + '</b></span><span>' + esc(t('recurring.evidence')) + ': <b>' + esc(o.evidence ? t('common.yes') : t('common.no')) + '</b></span></div><div class="row" style="margin-top:10px">' + btn('common.view', 'act-view-occurrence', 'sm') + btn('recurring.skip', 'act-skip', 'sm danger') + '</div></div>';
      }).join('');
      return pageHead('recurring.title', 'recurring.historyHint', btn('recurring.generate', 'act-generate', 'primary')) + tabs +
        card('recurring.occurrences', oc, 'recurring.rolling') + '<div class="hint" style="margin-top:12px">' + esc(t('recurring.historyHint')) + '</div>';
    }
    var tplCols = [
      { label: 'common.name', render: function (r) { return '<b>' + esc(L(r.name)) + '</b><div class="small muted">' + esc(L(r.desc)) + '</div>'; } },
      { label: 'recurring.rrule', cls: 'mono', render: function (r) { return esc(r.rrule); } },
      { label: 'items.owner', render: function (r) { return esc(r.owner); } },
      { label: 'recurring.next', cls: 'num', render: function (r) { return esc(fmtDate(r.next)); } },
      { label: 'recurring.evidence', render: function (r) { return esc(r.evidence ? t('common.yes') : t('common.no')); } },
      { label: 'common.actions', cls: 'actions', render: function (r) { return btn('common.view', 'tab', 'sm', 'occurrences') + ' ' + btn('recurring.pause', 'act-pause', 'sm'); } }
    ];
    return pageHead('recurring.title', 'recurring.rolling', btn('common.create', 'act-create') + btn('recurring.generate', 'act-generate', 'primary')) + tabs +
      table(tplCols, D.templates, function (r) { return '<div class="item-card"><div class="top"><span class="title">' + esc(L(r.name)) + '</span>' + badgeText('ACTIVE', 'ok') + '</div><div class="kv-line"><span>' + esc(t('recurring.rrule')) + ': <b>' + esc(r.rrule) + '</b></span><span>' + esc(t('items.owner')) + ': <b>' + esc(r.owner) + '</b></span></div></div>'; }) +
      '<div class="hint" style="margin-top:12px">' + esc(t('recurring.historyHint')) + '</div>';
  }

  function notifParams(n) {
    var p = {}; Object.keys(n.params || {}).forEach(function (k) { p[k] = n.params[k]; });
    if (p.itemTitle) {
      var it = D.items.filter(function (x) { return x.title.en === p.itemTitle || x.title.zh === p.itemTitle; })[0];
      if (it) p.itemTitle = L(it.title);
    }
    return p;
  }
  function notifRow(n) {
    return '<div class="notif-item' + (n.read ? '' : ' unread') + '" data-act="read-one" data-v="' + n.id + '">' +
      '<div class="ico">' + (n.type === 'REMINDER_FAILED' ? '!' : '◷') + '</div><div style="flex:1">' +
      '<div class="title">' + esc(t(n.i18nKey, notifParams(n))) + '</div>' +
      '<div class="meta">' + esc(t('notif.types.' + n.type)) + ' · ' + esc(fmtDT(n.at)) + (n.read ? '' : ' · ' + esc(t('common.unread'))) + '</div>' +
      (n.errorCode ? '<div class="fail">' + esc(t('notif.failedReason')) + ': ' + esc(n.errorCode) + ' — SMTP timeout</div>' : '') +
      '</div>' + (n.read ? '' : '<span class="dot" style="width:7px;height:7px;border-radius:50%;background:var(--accent)"></span>') + '</div>';
  }
  function vNotifications() {
    var unread = D.notifications.filter(function (n) { return !n.read; }).length;
    return pageHead('notif.title', 'notif.mandatory', btn('notif.allRead', 'read-all', 'primary')) +
      '<div class="row" style="margin-bottom:12px">' + badgeText(unread + ' ' + t('notif.unread'), 'INVITED') + '</div>' +
      card('notif.title', D.notifications.map(notifRow).join('') || emptyCard('notif.empty'), 'notif.mandatory') +
      '<div class="hint" style="margin-top:12px">' + esc(t('notif.mandatory')) + '</div>';
  }

  function vMyWork() {
    var tab = state.tab || 'assigned';
    var tabs = [['assigned', 'my.assigned'], ['watching', 'my.watching'], ['reviewing', 'my.reviewing'], ['pending', 'my.pending']].map(function (x) {
      return '<button class="tab' + (tab === x[0] ? ' on' : '') + '" data-act="tab" data-v="' + x[0] + '">' + esc(t(x[1])) + '</button>';
    }).join('');
    var rows = D.items.filter(function (i) {
      if (tab === 'assigned') return i.owner === 'Ava Chen';
      if (tab === 'pending') return i.status === 'PENDING_REVIEW';
      if (tab === 'reviewing') return i.reviewer === 'Ava Chen';
      return i.watchers > 0;
    });
    var cols = [
      { label: 'items.status', render: function (r) { return statusBadge(r.status); } },
      { label: 'items.name', render: function (r) { return '<span class="link" data-act="item" data-v="' + r.id + '">' + esc(L(r.title)) + '</span>'; } },
      { label: 'items.actionDeadline', cls: 'num', render: function (r) { return esc(fmtDate(r.deadline)); } },
      { label: 'items.risk', render: function (r) { return riskBadge(r.risk); } }
    ];
    return pageHead('my.title', '', '') + '<div class="tabs">' + tabs + '</div>' + table(cols, rows, appItemCard);
  }

  function userActions(u) {
    return iconBtn('✎', 'act-edit-user', u.id, t('common.edit')) +
      (u.status === 'LOCKED' ? iconBtn('○', 'act-unlock', u.id, t('users.unlock')) : '') +
      (u.status === 'ACTIVE' ? iconBtn('⊘', 'act-disable', u.id, t('users.disable')) : (u.status === 'DISABLED' ? iconBtn('✓', 'act-enable', u.id, t('users.enable')) : '')) +
      (u.status === 'INVITED' ? iconBtn('↻', 'act-resend', u.id, t('users.resend')) : '') +
      iconBtn('⌑', 'act-reset-password', u.id, t('users.reset')) +
      iconBtn('⌫', 'act-delete-user', u.id, t('users.delete'));
  }
  function vUsers() {
    var cols = [
      { label: 'users.displayName', render: function (r) { return '<b>' + esc(r.name) + '</b><div class="small muted">' + esc(r.email) + '</div>'; } },
      { label: 'users.status', render: function (r) { return badge('users.status.' + r.status, r.status); } },
      { label: 'common.role', render: function (r) { return esc(t('roles.key')) + ': ' + esc(r.role); } },
      { label: 'common.department', render: function (r) { return esc(r.dept); } },
      { label: 'users.activeItems', cls: 'num', render: function (r) { return r.activeItems; } },
      { label: 'common.lastLogin', cls: 'num', render: function (r) { return esc(r.lastLogin ? fmtDT(r.lastLogin) : '—'); } },
      { label: 'common.actions', cls: 'actions', render: function (r) { return userActions(r); } }
    ];
    return pageHead('users.title', 'users.subtitle', btn('users.invite', 'act-invite', 'primary') + btn('users.export', 'act-export')) +
      '<div class="hint" style="margin-bottom:12px">' + esc(t('users.deleteHint')) + '</div>' +
      table(cols, D.users, function (u) {
        return '<div class="item-card"><div class="top">' + badge('users.status.' + u.status, u.status) + '<span class="title">' + esc(u.name) + '</span></div>' +
          '<div class="kv-line"><span>' + esc(u.email) + '</span><span>' + esc(u.role) + '</span><span>' + esc(u.dept) + '</span><span>' + esc(t('users.activeItems')) + ': <b>' + u.activeItems + '</b></span></div>' +
          '<div class="row" style="margin-top:10px">' + userActions(u) + '</div></div>';
      });
  }
  function vDepartments() {
    var cols = [
      { label: 'dept.name', render: function (r) { return '<b>' + esc(r.name) + '</b><div class="small muted mono">' + esc(r.code) + '</div>'; } },
      { label: 'dept.manager', render: function (r) { return esc(r.manager); } },
      { label: 'dept.defaultReviewer', render: function (r) { return esc(r.defaultReviewer); } },
      { label: 'common.members', cls: 'num', render: function (r) { return r.members; } },
      { label: 'common.items', cls: 'num', render: function (r) { return r.items; } },
      { label: 'common.status', render: function (r) { return badge(r.status === 'ACTIVE' ? 'users.status.ACTIVE' : 'status.ARCHIVED', r.status); } },
      { label: 'common.actions', cls: 'actions', render: function (r) { return btn('dept.viewMembers', 'view-members', 'sm') + ' ' + btn(r.status === 'ACTIVE' ? 'dept.archive' : 'dept.restore', 'act-archive-dept', 'sm'); } }
    ];
    return pageHead('dept.title', 'dept.modeHint', btn('dept.create', 'act-create', 'primary')) +
      table(cols, D.departments, function (d) {
        return '<div class="item-card"><div class="top"><span class="title">' + esc(d.name) + '</span>' + badge(d.status === 'ACTIVE' ? 'users.status.ACTIVE' : 'status.ARCHIVED', d.status) + '</div>' +
          '<div class="kv-line"><span>' + esc(t('dept.manager')) + ': <b>' + esc(d.manager) + '</b></span><span>' + esc(t('common.members')) + ': <b>' + d.members + '</b></span><span>' + esc(t('common.items')) + ': <b>' + d.items + '</b></span></div>' +
          '<div class="row" style="margin-top:10px">' + btn('dept.viewMembers', 'view-members', 'sm') + btn('dept.viewItems', 'view-items', 'sm') + '</div></div>';
      }) + '<div class="hint" style="margin-top:12px">' + esc(t('dept.modeHint')) + '</div>';
  }
  function vRoles() {
    var cards = D.roles.map(function (r) {
      return '<div class="card"><div class="row">' + badgeText(L(r.name), 'ACTIVE') + (r.system ? '<span class="small muted">' + esc(t('roles.system')) + '</span>' : '') + '</div>' +
        '<div class="small muted" style="margin:8px 0">' + esc(L(r.desc)) + '</div>' +
        kv([[t('roles.scope'), esc(t('roles.scope.' + r.scope))], [t('roles.members'), '<span class="mono">' + r.members + '</span>'], [t('roles.exportAllowed'), esc(r.exportAllowed ? t('common.yes') : t('common.no'))]]) +
        '<div class="row" style="margin-top:10px">' + btn('roles.assignMembers', 'view-members', 'sm') + btn('roles.toggleExport', 'act-toggle-export', 'sm') + '</div></div>';
    }).join('');
    var mCols = [
      { label: 'roles.key', cls: 'mono', render: function (r) { return esc(r.fn); } },
      { label: 'roles.permissions', render: function (r) { return esc(L(r.label)); } },
      { label: 'roles.scope.WORKSPACE', cls: 'mono', render: function (r) { return esc(r.admin); } },
      { label: 'nav.departments', cls: 'mono', render: function (r) { return esc(r.manager); } },
      { label: 'common.members', cls: 'mono', render: function (r) { return esc(r.member); } },
      { label: 'roles.exportAllowed', cls: 'mono', render: function (r) { return esc(r.viewer); } }
    ];
    return pageHead('roles.title', 'roles.subtitle', btn('roles.customP1', 'act-p1') + btn('roles.viewMatrix', 'act-save', 'primary')) +
      '<div class="grid-4">' + cards + '</div><div style="height:14px"></div>' +
      card('roles.viewMatrix', table(mCols, D.permissionRows, function (r) { return '<div class="item-card"><div class="top"><span class="title">' + esc(L(r.label)) + '</span><span class="mono small">' + esc(r.fn) + '</span></div><div class="kv-line"><span>Admin: <b>' + esc(r.admin) + '</b></span><span>Manager: <b>' + esc(r.manager) + '</b></span><span>Member: <b>' + esc(r.member) + '</b></span><span>Viewer: <b>' + esc(r.viewer) + '</b></span></div></div>'; }), 'roles.matrixHint') +
      '<div class="hint" style="margin-top:12px">' + esc(t('roles.matrixHint')) + ' · ' + esc(t('roles.subtitle')) + '</div>';
  }
  function vMembers() {
    var cols = [
      { label: 'users.displayName', render: function (r) { return '<b>' + esc(r.name) + '</b><div class="small muted">' + esc(r.email) + '</div>'; } },
      { label: 'common.role', render: function (r) { return esc(r.role); } },
      { label: 'common.department', render: function (r) { return esc(r.dept); } },
      { label: 'common.status', render: function (r) { return badge('users.status.' + r.status, r.status); } },
      { label: 'members.activeItems', cls: 'num', render: function (r) { return r.activeItems; } },
      { label: 'common.actions', cls: 'actions', render: function (r) { return btn('members.changeRole', 'act-change-role', 'sm') + btn('members.changeDept', 'act-change-dept', 'sm') + btn('members.remove', 'act-remove-member', 'sm danger'); } }
    ];
    return pageHead('members.title', 'members.removeHint', btn('members.invite', 'act-invite', 'primary')) +
      table(cols, D.users, function (u) { return '<div class="item-card"><div class="top"><span class="title">' + esc(u.name) + '</span>' + badge('users.status.' + u.status, u.status) + '</div><div class="kv-line"><span>' + esc(u.role) + '</span><span>' + esc(u.dept) + '</span><span>' + esc(t('members.activeItems')) + ': <b>' + u.activeItems + '</b></span></div><div class="row" style="margin-top:10px">' + btn('members.remove', 'act-remove-member', 'sm danger') + '</div></div>'; });
  }
  function vHandovers() {
    var users = D.users.map(function (u) { return [u.name, u.name]; });
    var form = '<div class="form-grid">' +
      field('handover.from', selectEl('from', users, 'Noah Weber')) +
      field('handover.to', selectEl('to', users, 'Ava Chen')) +
      field('handover.reason', inputEl('reason', 'Role change'), true) +
      '</div><div class="hint" style="margin-top:10px">' + esc(t('handover.affected')) + ': <b>3</b> — DT-1001, DT-1007, DT-1005</div>' +
      '<div class="row" style="margin-top:12px">' + btn('handover.submit', 'act-handover', 'primary') + btn('handover.confirmTakeover', 'act-takeover') + '</div>';
    var cols = [
      { label: 'handover.from', render: function (r) { return esc(r.from); } },
      { label: 'handover.to', render: function (r) { return esc(r.to); } },
      { label: 'handover.reason', render: function (r) { return esc(r.reason); } },
      { label: 'handover.affected', cls: 'num', render: function (r) { return r.items; } },
      { label: 'handover.notified', render: function (r) { return esc(r.notified ? t('common.yes') : t('common.no')); } },
      { label: 'common.created', cls: 'num', render: function (r) { return esc(fmtDT(r.at)); } }
    ];
    return pageHead('handover.title', '', btn('handover.new', 'act-handover', 'primary')) +
      card('handover.new', form) + '<div style="height:14px"></div>' +
      card('io.history', table(cols, D.handovers, function (r) { return '<div class="item-card"><div class="top"><span class="title">' + esc(r.from) + ' → ' + esc(r.to) + '</span></div><div class="kv-line"><span>' + esc(r.reason) + '</span><span>' + esc(t('handover.affected')) + ': <b>' + r.items + '</b></span></div></div>'; }));
  }
  function vImport() {
    var errCols = [
      { label: 'io.row', cls: 'num', render: function (r) { return r.row; } },
      { label: 'io.errorCode', cls: 'mono', render: function (r) { return esc(r.code); } },
      { label: 'io.reason', render: function (r) { return esc(L(r.reason)); } }
    ];
    var histCols = [
      { label: 'io.file', render: function (r) { return esc(r.file); } },
      { label: 'io.successRows', cls: 'num', render: function (r) { return r.success; } },
      { label: 'io.failedRows', cls: 'num', render: function (r) { return '<span style="color:var(--danger)">' + r.failed + '</span>'; } },
      { label: 'common.status', render: function (r) { return badge('status.' + r.status, r.status); } },
      { label: 'common.created', cls: 'num', render: function (r) { return esc(fmtDT(r.at)); } }
    ];
    return pageHead('io.importTitle', 'io.templateHint', btn('io.downloadTemplate', 'act-download', 'primary') + btn('io.errorReport', 'act-download')) +
      '<div class="grid-2"><div class="stack">' +
      card('io.importTitle', '<div class="hint accent">' + esc(t('io.templateHint')) + '</div>' +
        '<div class="row" style="margin-top:12px"><input class="input" value="items_nov_2026.csv" readonly> ' + btn('io.upload', 'act-upload') + ' ' + btn('io.startImport', 'act-import', 'primary') + '</div>' +
        kv([[t('io.successRows'), '<span class="mono">22</span>'], [t('io.failedRows'), '<span class="mono" style="color:var(--danger)">2</span>'], [t('common.status'), badge('status.COMPLETED', 'COMPLETED')]]) ) +
      card('io.errorReport', table(errCols, D.importErrors, function (r) { return '<div class="item-card"><div class="top"><span class="title mono">' + esc(r.code) + '</span></div><div class="kv-line"><span>' + esc(t('io.row')) + ': <b>' + r.row + '</b></span></div><div class="small" style="margin-top:6px">' + esc(L(r.reason)) + '</div></div>'; }), 'io.reason') +
      '</div><div class="stack">' +
      card('io.history', table(histCols, D.importTasks, function (r) { return '<div class="item-card"><div class="top"><span class="title">' + esc(r.file) + '</span></div><div class="kv-line"><span>' + esc(t('io.successRows')) + ': <b>' + r.success + '</b></span><span>' + esc(t('io.failedRows')) + ': <b>' + r.failed + '</b></span></div></div>'; })) +
      card('io.stableColumns', '<div class="small mono muted">item_no, title, category, department, status, owner, expiry_date, action_deadline, notice_period_days, completed_at</div><div class="hint" style="margin-top:10px">' + esc(t('io.stableHint')) + '</div>') +
      '</div></div>';
  }
  function vExport() {
    var scopes = [['WORKSPACE', 'io.scopeWorkspace'], ['DEPARTMENT', 'io.scopeDept'], ['ITEM', 'io.scopeItem']].map(function (s) {
      return '<label class="row small" style="margin-bottom:8px"><input type="radio" name="scope" ' + (s[0] === 'WORKSPACE' ? 'checked' : '') + '> ' + esc(t(s[1])) + '</label>';
    }).join('');
    var histCols = [
      { label: 'io.scope', cls: 'mono', render: function (r) { return esc(r.scope); } },
      { label: 'common.items', cls: 'num', render: function (r) { return r.rows; } },
      { label: 'settings.locale', cls: 'mono', render: function (r) { return esc(r.locale); } },
      { label: 'common.created', cls: 'num', render: function (r) { return esc(fmtDT(r.at)); } }
    ];
    return pageHead('io.exportTitle', 'io.stableHint', btn('io.generateCsv', 'act-export', 'primary')) +
      '<div class="grid-2"><div class="stack">' + card('io.scope', scopes +
        '<label class="row small" style="margin-top:10px"><input type="checkbox"> ' + esc(t('io.includeArchived')) + '</label>' +
        '<div class="row" style="margin-top:12px">' + btn('io.generateCsv', 'act-export', 'primary') + '</div>') +
      card('io.stableColumns', '<div class="small mono muted">item_no, title, category, department, status, owner, backup_owner, reviewer, valid_from, expiry_date, action_deadline, notice_period_days, due_date, template_id, period_key, completed_at</div><div class="hint" style="margin-top:10px">' + esc(t('io.stableHint')) + '</div>') +
      '</div><div class="stack">' + card('io.history', table(histCols, D.exportTasks, function (r) { return '<div class="item-card"><div class="top"><span class="title mono">' + esc(r.scope) + '</span></div><div class="kv-line"><span>' + esc(t('common.items')) + ': <b>' + r.rows + '</b></span><span>' + esc(r.locale) + '</span></div></div>'; })) +
      card('io.columns', '<div class="hint">' + esc(t('io.templateHint')) + '</div>') + '</div></div>';
  }
  function vSettings() {
    var tab = state.tab || 'workspace';
    var tabs = [['workspace', 'settings.workspace'], ['security', 'settings.security'], ['audit', 'settings.audit']].map(function (x) {
      return '<button class="tab' + (tab === x[0] ? ' on' : '') + '" data-act="tab" data-v="' + x[0] + '">' + esc(t(x[1])) + '</button>';
    }).join('');
    var body = '';
    if (tab === 'workspace') {
      body = '<div class="form-grid">' +
        field('common.name', inputEl('name', ws().name), true) +
        field('settings.timezone', inputEl('tz', ws().timezone)) +
        field('settings.locale', selectEl('locale', localeOptions(), ws().locale)) +
        field('settings.dateFormat', selectEl('dateFormat', [['MM/DD/YYYY', 'MM/DD/YYYY'], ['YYYY-MM-DD', 'YYYY-MM-DD']], ws().dateFormat)) +
        field('settings.weekStart', selectEl('weekStart', [['MONDAY', 'Monday'], ['SUNDAY', 'Sunday']], ws().weekStart)) +
        field('settings.mode', selectEl('mode', [['MULTI_DEPT', t('settings.modeMulti')], ['SINGLE_DEPT', t('settings.modeSingle')]], ws().mode)) +
        '</div><div class="hint accent" style="margin-top:12px">' + esc(t('settings.tzHint')) + '</div>' +
        '<div class="row" style="margin-top:12px">' + btn('settings.save', 'act-save', 'primary') + btn('settings.changeTimezone', 'act-change-tz', 'danger') + '</div>';
    } else if (tab === 'security') {
      body = kv([
        [t('settings.pwdMin'), '<span class="mono">12</span>'], [t('settings.pwdAlgo'), '<span class="mono">Argon2id</span>'],
        [t('settings.sessionIdle'), '<span class="mono">30</span>'], [t('settings.maxFailed'), '<span class="mono">5</span>'],
        [t('settings.lockDuration'), '<span class="mono">15</span>'], [t('settings.csrf'), '<span class="mono">true</span>'],
        [t('settings.cors'), '<span class="mono">same-origin</span>'], [t('settings.swagger'), '<span class="mono">false</span>'],
        [t('settings.actuator'), '<span class="mono">health, info</span>'], [t('settings.rateLimit'), '<span class="mono">10</span>']
      ]) + '<div class="hint" style="margin-top:12px">' + esc(t('settings.hint')) + '</div>' + '<div class="row" style="margin-top:12px">' + btn('settings.save', 'act-save', 'primary') + '</div>';
    } else {
      var cols = [
        { label: 'settings.actor', render: function (r) { return esc(r.actor); } },
        { label: 'settings.action', cls: 'mono', render: function (r) { return esc(r.action); } },
        { label: 'settings.target', render: function (r) { return esc(r.target); } },
        { label: 'settings.ip', cls: 'mono', render: function (r) { return esc(r.ip); } },
        { label: 'settings.at', cls: 'num', render: function (r) { return esc(fmtDT(r.at)); } }
      ];
      body = table(cols, D.auditLogs, function (r) { return '<div class="item-card"><div class="top"><span class="title mono">' + esc(r.action) + '</span></div><div class="kv-line"><span>' + esc(r.actor) + '</span><span>' + esc(r.target) + '</span><span>' + esc(fmtDT(r.at)) + '</span></div></div>'; });
    }
    return pageHead('nav.settings', '', '') + '<div class="tabs">' + tabs + '</div>' + card(tab === 'audit' ? 'settings.audit' : (tab === 'security' ? 'settings.security' : 'settings.workspace'), body);
  }
  function vAccount() {
    return pageHead('account.title', 'account.hint', btn('account.save', 'act-save', 'primary')) +
      '<div class="grid-2"><div class="stack">' +
      card('account.profile', '<div class="form-grid">' +
        field('users.displayName', inputEl('displayName', 'Ava Chen')) +
        field('common.email', inputEl('email', 'ava.chen@example.com', 'email')) +
        field('account.language', selectEl('lang', localeOptions(), state.lang, 'data-lang-select')) +
        field('account.dateFormat', selectEl('df', [['MM/DD/YYYY', 'MM/DD/YYYY'], ['YYYY-MM-DD', 'YYYY-MM-DD']], ws().dateFormat)) +
        '</div><div class="row" style="margin-top:12px">' + btn('account.save', 'act-save', 'primary') + '</div>') +
      '</div><div class="stack">' +
      card('account.changePassword', '<div class="form-grid">' +
        field('account.current', inputEl('cur', '', 'password'), true) +
        field('account.new', inputEl('new', '', 'password')) +
        field('account.confirmNew', inputEl('confirm', '', 'password')) +
        '</div><div class="row" style="margin-top:12px">' + btn('common.save', 'act-save') + '</div>') +
      card('account.hint', '<div class="hint">' + esc(t('account.hint')) + '</div>') +
      '</div></div>';
  }
  function vLogin() {
    return '<div class="grid-2" style="align-items:center;min-height:60vh"><div class="card"><h1 style="font-size:24px">' + esc(t('app.name')) + '</h1><div class="hint accent" style="margin-top:10px">' + esc(t('auth.subtitle')) + '</div><div class="kv" style="margin-top:16px"><div>' + esc(t('common.items')) + '</div><div>' + esc(t('dashboard.statHint')) + '</div><div>' + esc(t('items.timeline')) + '</div><div>' + esc(t('notif.mandatory')) + '</div></div></div>' +
      '<div class="card"><div class="section-title">' + esc(t('auth.signIn')) + '</div><div class="form-grid">' +
      field('auth.email', inputEl('email', 'ava.chen@example.com', 'email'), true) +
      field('auth.password', inputEl('password', '', 'password'), true) +
      '</div><div class="row" style="margin-top:12px"><label class="small"><input type="checkbox"> ' + esc(t('auth.remember')) + '</label><span class="spacer" style="flex:1"></span><span class="link small">' + esc(t('auth.forgot')) + '</span></div>' +
      '<div class="row" style="margin-top:14px">' + btn('auth.button', 'act-sign-in', 'primary') + '</div>' +
      '<div class="hint" style="margin-top:14px">' + esc(t('ui.demoNote')) + '</div></div></div>';
  }
  function vP1() {
    return pageHead('p1.title', '', '') + card('p1.title', '<div class="empty"><span class="big">◇</span>' + esc(t('p1.text')) + '<div style="margin-top:12px">' + badge('common.comingSoon', 'INVITED') + '</div></div>');
  }
  function vCategories() {
    var cols = [
      { label: 'categories.name', render: function (r) { return '<span class="badge" data-tone="neutral"><span class="dot" style="background:' + esc(r.color) + '"></span>' + esc(L(r.name)) + '</span>'; } },
      { label: 'categories.i18nKey', cls: 'mono', render: function (r) { return esc('item.category.' + r.id); } },
      { label: 'categories.color', cls: 'mono', render: function (r) { return esc(r.color); } },
      { label: 'categories.system', render: function (r) { return esc(t('common.yes')); } },
      { label: 'categories.tags', render: function (r) { return esc(D.items.filter(function (i) { return i.category === r.id; }).length + ' ' + t('nav.items')); } }
    ];
    return pageHead('categories.title', 'categories.subtitle', btn('common.create', 'act-create', 'primary')) +
      table(cols, D.categories, function (r) { return '<div class="item-card"><div class="top"><span class="title">' + esc(L(r.name)) + '</span></div><div class="kv-line"><span class="mono">' + esc(r.id) + '</span><span>' + esc(r.color) + '</span></div></div>'; });
  }
  function vArchive() {
    var rows = D.items.filter(function (i) { return i.status === 'ARCHIVED' || i.status === 'CANCELLED' || i.status === 'COMPLETED'; });
    var cols = [
      { label: 'items.name', render: function (r) { return '<span class="link" data-act="item" data-v="' + r.id + '">' + esc(L(r.title)) + '</span>'; } },
      { label: 'items.status', render: function (r) { return statusBadge(r.status); } },
      { label: 'items.owner', render: function (r) { return esc(r.owner || '—'); } },
      { label: 'items.actionDeadline', cls: 'num', render: function (r) { return esc(fmtDate(r.deadline)); } },
      { label: 'common.actions', cls: 'actions', render: function (r) { return btn('common.restore', 'act-restore', 'sm'); } }
    ];
    return pageHead('archive.title', 'archive.subtitle', '') +
      table(cols, rows, function (r) { return '<div class="item-card"><div class="top">' + statusBadge(r.status) + '<span class="title">' + esc(L(r.title)) + '</span></div><div class="kv-line"><span>' + esc(fmtDate(r.deadline)) + '</span></div></div>'; }) +
      '<div class="hint" style="margin-top:12px">' + esc(t('ui.demoNote')) + '</div>';
  }
  function vReminders() {
    var tab = state.tab || 'rules';
    var tabs = '<div class="tabs">' +
      '<button type="button" class="tab' + (tab === 'rules' ? ' on' : '') + '" data-act="tab" data-v="rules">' + esc(t('reminders.rulesTab')) + '</button>' +
      '<button type="button" class="tab' + (tab === 'logs' ? ' on' : '') + '" data-act="tab" data-v="logs">' + esc(t('reminders.logsTab')) + '</button></div>';
    if (tab === 'logs') {
      var cols = [
        { label: 'items.name', cls: 'mono', render: function (r) { return esc(r.item); } },
        { label: 'reminders.preview', cls: 'num', render: function (r) { return esc(fmtDT(r.at)); } },
        { label: 'reminders.targets', render: function (r) { return esc(r.targets); } },
        { label: 'common.status', render: function (r) { return badgeText(r.status, r.status); } },
        { label: 'common.result', render: function (r) { return esc(r.error || '—'); } }
      ];
      return pageHead('reminders.title', 'reminders.hint', btn('common.retry', 'act-generate')) + tabs +
        card('reminders.plans', table(cols, D.reminderPlans, function (r) { return '<div class="item-card"><div class="top">' + badgeText(r.status, r.status) + '<span class="title mono">' + esc(r.item) + '</span></div><div class="kv-line"><span>' + esc(fmtDT(r.at)) + '</span></div></div>'; }));
    }
    var rules = kv([
      [t('reminders.scope'), esc(ws().name)],
      [t('reminders.nodes'), '<span class="mono">D-60 / D-30 / D-7 / D-1</span>'],
      [t('reminders.targets'), 'Owner, Backup, Reviewer'],
      [t('reminders.repeat'), '<span class="mono">3</span>'],
      [t('reminders.preview'), '<span class="mono">2026-11-12 · 2026-12-02 · 2026-12-25</span>']
    ]);
    return pageHead('reminders.title', 'reminders.hint', btn('common.save', 'act-save', 'primary')) + tabs +
      card('reminders.rules', rules) + '<div class="hint" style="margin-top:12px">' + esc(t('reminders.hint')) + '</div>';
  }

  var VIEWS = {
    dashboard: vDashboard, items: vItems, 'item-detail': vItemDetail, 'new-item': vItemNew,
    recurring: vRecurring, notifications: vNotifications, 'my-work': vMyWork, users: vUsers,
    departments: vDepartments, roles: vRoles, members: vMembers, handovers: vHandovers,
    import: vImport, export: vExport, settings: vSettings, account: vAccount, login: vLogin, p1: vP1,
    categories: vCategories, archive: vArchive, reminders: vReminders
  };

  var ACTION_TOAST = {
    'refresh': 'toast.demoOnly', 'view-items': null, 'view-new': null, 'view-members': null, 'view-occurrence': null,
    'clear-filters': null, 'edit-item': null, 'tab': null, 'item': null, 'read-one': null,
    'act-start': 'toast.updated', 'act-progress': 'toast.progress', 'act-submit': 'toast.submitted',
    'act-confirm': 'toast.confirmed', 'act-reject': 'toast.rejected', 'act-cancel': 'toast.updated',
    'act-archive': 'toast.archived', 'act-restore': 'toast.restored', 'act-save': 'toast.saved',
    'act-create': 'toast.created', 'act-create-item': 'toast.itemCreated', 'act-preview': 'toast.demoOnly',
    'act-recalculate': 'toast.recalculated', 'act-handover-view': null, 'act-upload': 'toast.blocked',
    'act-download': 'toast.blocked', 'act-generate': 'toast.created', 'act-pause': 'toast.updated',
    'act-skip': 'toast.skipped', 'act-view-occurrence': 'toast.demoOnly',
    'act-invite': 'toast.invited', 'act-resend': 'toast.invited', 'act-disable': 'toast.updated',
    'act-enable': 'toast.updated', 'act-unlock': 'toast.unlocked', 'act-reset-password': 'toast.passwordReset',
    'act-delete-user': 'toast.blocked', 'act-edit-user': 'toast.demoOnly', 'act-change-role': 'toast.demoOnly',
    'act-change-dept': 'toast.demoOnly', 'act-remove-member': 'toast.demoOnly', 'act-toggle-export': 'toast.toggled',
    'act-archive-dept': 'toast.archived', 'act-handover': 'toast.handover', 'act-takeover': 'toast.takeover',
    'act-import': 'toast.imported', 'act-export': 'toast.exported', 'export-selected': 'toast.exported',
    'bulk-archive': 'toast.archived', 'act-change-tz': 'toast.recalculated', 'act-sign-in': 'toast.demoOnly',
    'act-p1': 'toast.blocked'
  };

  function toast(k) { state.toast = k || 'toast.demoOnly'; render(); clearTimeout(toast._t); toast._t = setTimeout(function () { state.toast = null; render(); }, 2800); }
  function applyViewport() {
    var auto = window.innerWidth < 640;
    var mobile = state.vp === 'mobile' || (state.vp === 'auto' && auto);
    document.body.classList.toggle('vp-mobile', mobile);
    document.body.classList.toggle('manual-mobile', state.vp === 'mobile' && !auto);
  }
  function render() {
    applyViewport();
    applyTheme();
    syncC(state.view);
    if (state.style === 'c' && isDesktopLayout()) {
      if (state.cTabs.indexOf(state.view) < 0) { state.cTabs.push(state.view); saveCTabs(); }
      var cp = LEAF_PATHS[state.view];
      if (cp && (!state.open[cp[0]] || !state.open[cp[1]])) openPath(state.view);
    }
    document.documentElement.lang = state.lang;
    document.getElementById('app').innerHTML = shell((VIEWS[state.view] || vDashboard)());
  }
  function go(view) {
    state.view = view; state.tab = ''; state.more = false; state.sheet = false;
    state.bDrawer = false; state.bSheet = false;
    openPath(view); render();
  }

  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-view], [data-act]');
    if (!el) return;
    if (e.target.closest('.modal') && el.dataset.act === 'modal-close') return;
    if (el.dataset.view) { go(el.dataset.view); return; }
    var act = el.dataset.act, v = el.dataset.v;
    switch (act) {
      case 'nav-toggle': state.open[v] = !state.open[v]; saveOpen(); render(); return;
      case 'nav-expand-all': ALL_NODES.forEach(function (id) { state.open[id] = true; }); saveOpen(); render(); return;
      case 'nav-collapse-all': ALL_NODES.forEach(function (id) { state.open[id] = false; }); saveOpen(); render(); return;
      case 'lang': state.lang = v; localStorage.setItem('dt.lang', v); toast('toast.langChanged'); return;
      case 'vp': state.vp = v; state.sheet = false; localStorage.setItem('dt.vp', v); render(); return;
      case 'ws': state.ws = state.ws === 1 ? 2 : 1; render(); return;
      case 'style': location.href = STYLE_FILES[v]; return;
      case 'more': state.more = !state.more; state.sheet = false; render(); return;
      case 'nav-close': state.more = false; render(); return;
      case 'mobile-settings': state.sheet = true; state.more = false; render(); return;
      case 'sheet-close': state.sheet = false; render(); return;
      case 'b-drawer-open': state.bDrawer = true; state.bSheet = false; render(); return;
      case 'b-drawer-close': state.bDrawer = false; render(); return;
      case 'b-sheet-open': state.bSheet = true; state.bDrawer = false; render(); return;
      case 'b-sheet-close': state.bSheet = false; render(); return;
      case 'b-quick-create': state.bSheet = false; go('new-item'); return;
      case 'c-tab-open': go(v); return;
      case 'c-tab-close':
        var ci = state.cTabs.indexOf(v);
        if (ci >= 0 && state.cTabs.length > 1) {
          state.cTabs.splice(ci, 1); saveCTabs();
          if (state.view === v) go(state.cTabs[Math.max(0, ci - 1)]);
          else render();
        }
        return;
      case 'notify': go('notifications'); return;
      case 'item': state.itemId = v; go('item-detail'); return;
      case 'edit-item': state.itemId = v; go('item-detail'); return;
      case 'view-new': go('new-item'); return;
      case 'view-items': go('items'); return;
      case 'view-members': go('members'); return;
      case 'act-handover-view': go('handovers'); return;
      case 'tab': state.tab = v; render(); return;
      case 'clear-filters': state.filters = { status: '', dept: '', q: '', sort: 'deadline' }; render(); return;
      case 'toast-close': state.toast = null; render(); return;
      case 'modal-close': state.modal = null; render(); return;
      case 'modal-confirm': state.modal = null; toast('toast.demoOnly'); return;
      case 'read-all': D.notifications.forEach(function (n) { n.read = true; }); toast('toast.markedRead'); return;
      case 'read-one': var n = D.notifications.filter(function (x) { return x.id === v; })[0]; if (n) n.read = true; toast('toast.markedRead'); return;
      case 'act-disable': case 'act-enable': case 'act-unlock': case 'act-toggle-export': case 'act-handover': case 'act-takeover':
        if (act === 'act-toggle-export') D.roles[3].exportAllowed = !D.roles[3].exportAllowed;
        if (v) { var u = D.users.filter(function (x) { return x.id === v; })[0]; if (u) u.status = act === 'act-disable' ? 'DISABLED' : 'ACTIVE'; }
        toast(ACTION_TOAST[act]); return;
      case 'act-delete-user': state.modal = { body: 'users.confirmDelete' }; render(); return;
      default:
        var k = ACTION_TOAST[act];
        if (k) { toast(k); return; }
        if (act === 'view-occurrence') { toast('toast.demoOnly'); return; }
        toast('toast.demoOnly');
    }
  });
  document.addEventListener('change', function (e) {
    var el = e.target;
    if (el.hasAttribute && el.hasAttribute('data-lang-select')) {
      state.lang = el.value;
      localStorage.setItem('dt.lang', state.lang);
      toast('toast.langChanged');
      return;
    }
    if (el.hasAttribute && el.hasAttribute('data-theme-select')) {
      state.theme = el.value;
      localStorage.setItem('dt.theme', state.theme);
      applyTheme();
      return;
    }
    if (!el.dataset.filter) return;
    state.filters[el.dataset.filter] = el.value;
    render();
  });
  document.addEventListener('submit', function (e) { e.preventDefault(); toast('toast.created'); });
  window.addEventListener('resize', function () {
    var was = document.body.classList.contains('vp-mobile');
    applyViewport();
    if (was !== document.body.classList.contains('vp-mobile')) render();
  });
  if (window.matchMedia) {
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    if (mq.addEventListener) mq.addEventListener('change', function () { if (state.theme === 'system') applyTheme(); });
  }

  render();
})();
