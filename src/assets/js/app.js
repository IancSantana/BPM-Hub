(function () {
  const ds = window.BPMDataService;
  const tideCtrl = window.BPMTideCanvas;

  const TIDE_STAGES = {
    calma: {
      id: "calma",
      label: "Calma",
      levelRatio: 0.64,
      amp1: 10,
      amp2: 6.5,
      speed1: 0.03,
      rainCount: 0,
      lightning: false,
      skyTop: "rgba(14, 116, 144, 0.04)",
      skyBottom: "rgba(14, 116, 144, 0.18)",
      waveBackTop: "rgba(45, 212, 191, 0.34)",
      waveBackBottom: "rgba(15, 118, 110, 0.44)",
      waveTop: "rgba(13, 148, 136, 0.52)",
      waveFrontTop: "rgba(14, 116, 144, 0.72)",
      waveBottom: "rgba(15, 41, 66, 0.86)",
      crestSoft: "rgba(255, 255, 255, 0.62)",
      crest: "rgba(255, 255, 255, 0.96)"
    },
    moderada: {
      id: "moderada",
      label: "Moderada",
      levelRatio: 0.6,
      amp1: 12.5,
      amp2: 8,
      speed1: 0.046,
      rainCount: 0,
      lightning: false,
      skyTop: "rgba(14, 96, 115, 0.06)",
      skyBottom: "rgba(15, 41, 66, 0.22)",
      waveBackTop: "rgba(56, 189, 248, 0.34)",
      waveBackBottom: "rgba(14, 96, 115, 0.48)",
      waveTop: "rgba(14, 116, 144, 0.56)",
      waveFrontTop: "rgba(15, 58, 92, 0.72)",
      waveBottom: "rgba(15, 41, 66, 0.88)",
      crestSoft: "rgba(224, 242, 254, 0.62)",
      crest: "rgba(255, 255, 255, 0.96)"
    },
    chuva: {
      id: "chuva",
      label: "Chuva",
      levelRatio: 0.55,
      amp1: 15,
      amp2: 9.5,
      speed1: 0.064,
      rainCount: 68,
      lightning: false,
      skyTop: "rgba(15, 41, 66, 0.14)",
      skyBottom: "rgba(15, 23, 42, 0.30)",
      waveBackTop: "rgba(100, 116, 139, 0.36)",
      waveBackBottom: "rgba(30, 58, 95, 0.54)",
      waveTop: "rgba(30, 64, 115, 0.56)",
      waveFrontTop: "rgba(15, 41, 66, 0.74)",
      waveBottom: "rgba(12, 27, 42, 0.88)",
      crestSoft: "rgba(219, 234, 254, 0.62)",
      crest: "rgba(241, 245, 249, 0.95)"
    },
    tempestade: {
      id: "tempestade",
      label: "Tempestade",
      levelRatio: 0.5,
      amp1: 18,
      amp2: 11.5,
      speed1: 0.092,
      rainCount: 124,
      lightning: true,
      skyTop: "rgba(8, 19, 29, 0.26)",
      skyBottom: "rgba(2, 6, 23, 0.44)",
      waveBackTop: "rgba(71, 85, 105, 0.36)",
      waveBackBottom: "rgba(15, 23, 42, 0.66)",
      waveTop: "rgba(14, 96, 115, 0.56)",
      waveFrontTop: "rgba(15, 41, 66, 0.82)",
      waveBottom: "rgba(6, 16, 25, 0.94)",
      crestSoft: "rgba(226, 232, 240, 0.66)",
      crest: "rgba(248, 250, 252, 0.98)"
    }
  };

  const HEALTH_STATUS_META = {
    aberto: { label: "Aberto", pill: "pill-green" },
    em_outro_ponto: { label: "Em outro ponto", pill: "pill-warn" },
    urgencia: { label: "Apenas urgência", pill: "pill-info" },
    fechado: { label: "Fechado", pill: "pill-danger" }
  };

  const TICKET_STATUS_META = {
    aberto: { label: "Aberto", pill: "pill-warn" },
    em_andamento: { label: "Em andamento", pill: "pill-info" },
    resolvido: { label: "Resolvido", pill: "pill-green" }
  };

  const initialLoad = ds.getState();
  let state = initialLoad.state;
  let loadedManifestInfo = ds.FALLBACK_MANIFEST || null;
  let pendingRouteTransition = true;
  let pendingTabTransition = false;
  let healthFilter = "todos";
  let ticketFilter = "todos";
  let ticketSearch = "";
  const TICKET_VOTES_KEY = ds.TICKET_VOTES_KEY || "bpm_chamados_votes_v10";
  const TICKET_SORT_KEY = ds.TICKET_SORT_KEY || "bpm_chamados_sort_v10";
  let ticketSort = "recent";
  (function syncTicketSortFromStorage() {
    const savedSort = ds.safeGetItem(TICKET_SORT_KEY);
    if (savedSort === "recent" || savedSort === "popularity") {
      ticketSort = savedSort;
    }
  })();

  function loadTicketVotes() {
    try {
      const raw = ds.safeGetItem(TICKET_VOTES_KEY);
      const parsed = JSON.parse(raw || "{}");
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  function saveTicketVotes(votes) {
    const res = ds.safeSetItem(TICKET_VOTES_KEY, JSON.stringify(votes));
    if (res && res.ok === false && typeof showToast === "function") {
      showToast(res.message || "Não foi possível salvar seu apoio localmente.", "error");
    }
    return res;
  }

  function getTicketVoteState(ticket, votesMap) {
    const id = String(ticket.id);
    const baseVotes = Number.isFinite(Number(ticket.votos)) ? Math.max(0, Number(ticket.votos)) : 0;
    const entry = votesMap[id];
    if (entry && typeof entry === "object") {
      return {
        count: Math.max(0, Number(entry.count) || 0),
        userVoted: Boolean(entry.userVoted)
      };
    }
    return { count: baseVotes, userVoted: false };
  }

  function toggleTicketVote(ticketId) {
    const ticket = state.tickets.find(function (item) {
      return String(item.id) === String(ticketId);
    });
    if (!ticket) return;
    const votes = loadTicketVotes();
    const current = getTicketVoteState(ticket, votes);
    const nextVoted = !current.userVoted;
    const nextCount = Math.max(0, current.count + (nextVoted ? 1 : -1));
    votes[String(ticket.id)] = { count: nextCount, userVoted: nextVoted };
    const saveRes = saveTicketVotes(votes);
    if (saveRes && saveRes.ok === false) {
      return;
    }
    if (typeof showToast === "function") {
      showToast(nextVoted ? "Apoio registrado no chamado " + ticket.id + "." : "Apoio removido do chamado " + ticket.id + ".", "info");
    }
    if (state.activeRoute === "chamados") {
      refreshChamadosList();
    } else {
      renderApp();
    }
  }
  const modalFocusStack = {};
  let confirmCallback = null;
  let allowStaleDemoDataForSession = false;

  function save(options) {
    const opts = options || {};
    const res = ds.saveState(state);
    if (res && res.ok === false && !opts.silent) {
      showToast(res.message || "Não foi possível gravar as alterações no armazenamento local.", "error");
    }
    return res;
  }

  function commitStateMutation(mutator, options) {
    const opts = options || {};
    const snapshot = ds.clone(state);
    mutator(state);
    const res = ds.saveState(state);
    if (res && res.ok === false) {
      state = snapshot;
      if (!opts.silent) {
        showToast(res.message || "Não foi possível gravar as alterações. O estado anterior foi mantido.", "error");
      }
      return { ok: false, res };
    }
    return { ok: true, res };
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function renderIcon(name, size) {
    const px = size || 20;
    const icons = {
      home: '<path d="M3 10.5L12 3l9 7.5" /><path d="M5.5 9.5V20h13V9.5" /><path d="M9.5 20v-6h5v6" />',
      services: '<path d="M4 20h16" /><path d="M6 20V6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v14" /><path d="M9.5 9h5" /><path d="M9.5 13h5" /><path d="M12 16v4" />',
      chamados: '<path d="M21 14a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /><path d="M8 8h8" /><path d="M8 12h5" />',
      admin: '<circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.6 1.6 0 0 0 .33 1.8l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.6 1.6 0 0 0-1.8-.33 1.6 1.6 0 0 0-1 1.5V21a2 2 0 0 1-4 0v-.09a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.6 1.6 0 0 0 .33-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 0 1 0-4h.09a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.33-1.8l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.6 1.6 0 0 0 1.8.33H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.09a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.6 1.6 0 0 0-.33 1.8V9c0 .66.4 1.26 1 1.5H21a2 2 0 0 1 0 4h-.09a1.6 1.6 0 0 0-1.5 1z" />',
      addon: '<circle cx="12" cy="12" r="9" /><path d="M15.5 8.5l-2 5-5 2 2-5z" />'
    };
    const body = icons[name] || icons.addon;
    return `<svg viewBox="0 0 24 24" width="${px}" height="${px}" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
  }

  function downloadJsonFile(filename, jsonText) {
    const blob = new Blob([jsonText], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1000);
  }

  function cleanPhone(value) {
    const phone = String(value || "").trim();
    if (!/^\+?[\d\s().-]{3,24}$/.test(phone)) return "";
    const clean = phone.replace(/[^\d+]/g, "");
    const digits = clean.replace(/\D/g, "");
    const minDigits = ["190", "192", "193", "199"].includes(digits) ? 3 : 8;
    return digits.length >= minDigits && digits.length <= 15 ? clean : "";
  }

  function isNationalEmergencyContact(contact) {
    const digits = String(contact && contact.telefone || "").replace(/\D/g, "");
    return ["190", "192", "193", "199"].includes(digits);
  }

  function isInternalNote(value) {
    return /\b(admin|painel|antes de publicar|inserir telefone|atualizar n[uú]mero|n[uú]mero n[aã]o configurado|configurar no admin|confirmar .*rota)\b/i.test(String(value || ""));
  }

  function renderEmergencyFooter() {
    const footer = document.getElementById("bpm-emergency-footer");
    if (!footer) return;
    const contacts = (state.servicesData.contatos || []).filter(function (contact) {
      return contact && contact.oficial && cleanPhone(contact.telefone) && isNationalEmergencyContact(contact);
    });
    footer.classList.toggle("hidden", contacts.length === 0);
    footer.innerHTML = contacts.length ? `
      <div class="bpm-emergency-strip">
        <span class="bpm-emergency-label">Emergência</span>
        ${contacts.map(function (contact) {
          const phone = cleanPhone(contact.telefone);
          return `<a class="bpm-tel-chip urgent" href="tel:${escapeHtml(phone)}"><span>${escapeHtml(contact.nome)}</span><strong>${escapeHtml(phone.replace(/\D/g, ""))}</strong></a>`;
        }).join("")}
      </div>
      <div class="bpm-footer-note">Contatos nacionais oficiais. Telefones municipais publicados aparecem em Informações e Serviços.</div>
    ` : "";
  }

  function announce(text) {
    const el = document.getElementById("sr-announcer");
    if (!el) return;
    el.textContent = "";
    setTimeout(function () {
      el.textContent = text;
    }, 30);
  }

  function showToast(message, type) {
    const stack = document.getElementById("toast-stack");
    if (!stack) return;
    const kind = ["success", "warn", "error", "info"].includes(type) ? type : "info";
    const toast = document.createElement("div");
    toast.className = `toast toast-${kind}`;
    toast.setAttribute("role", "status");
    toast.innerHTML = `<span>${escapeHtml(message)}</span><button type="button" class="toast-close" aria-label="Fechar aviso">&#10005;</button>`;
    const remove = function () {
      if (toast.parentElement) toast.remove();
    };
    toast.querySelector(".toast-close").addEventListener("click", remove);
    stack.appendChild(toast);
    setTimeout(remove, 4000);
  }

  function hexToRgb(hex) {
    const clean = String(hex || "").replace("#", "");
    if (clean.length !== 6) return { r: 20, g: 108, b: 53 };
    return {
      r: parseInt(clean.slice(0, 2), 16),
      g: parseInt(clean.slice(2, 4), 16),
      b: parseInt(clean.slice(4, 6), 16)
    };
  }

  function rgbToHex(r, g, b) {
    const clamp = function (v) {
      return Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
    };
    return `#${clamp(r)}${clamp(g)}${clamp(b)}`;
  }

  function darkenHex(hex, factor) {
    const rgb = hexToRgb(hex);
    return rgbToHex(rgb.r * (1 - factor), rgb.g * (1 - factor), rgb.b * (1 - factor));
  }

  function mixHex(hexA, hexB, ratioA) {
    const a = hexToRgb(hexA);
    const b = hexToRgb(hexB);
    return rgbToHex(
      a.r * ratioA + b.r * (1 - ratioA),
      a.g * ratioA + b.g * (1 - ratioA),
      a.b * ratioA + b.b * (1 - ratioA)
    );
  }

  function getRelativeLuminance(hex) {
    const rgb = hexToRgb(hex);
    const norm = [rgb.r, rgb.g, rgb.b].map(function (c) {
      const s = c / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * norm[0] + 0.7152 * norm[1] + 0.0722 * norm[2];
  }

  function getContrastText(hex) {
    const lum = getRelativeLuminance(hex);
    const lumDark = getRelativeLuminance("#0b1f15");
    const ratioWhite = 1.05 / (lum + 0.05);
    const ratioDark = (lum + 0.05) / (lumDark + 0.05);
    return ratioDark >= ratioWhite ? "#0b1f15" : "#ffffff";
  }

  function applyPreferences() {
    const p = state.prefs || ds.createDefaultPrefs();
    document.body.dataset.theme = p.theme || "claro";
    document.body.dataset.bg = p.bg || "costeiro";
    document.body.dataset.accent = p.accent || "oceano";
    document.body.dataset.contrast = p.contrast || "forte";
    const tideOn = p.tideAnimation !== false;
    document.body.dataset.tideAnim = String(tideOn);
    const smoothOn = p.smoothScroll !== false;
    document.body.dataset.smoothScroll = String(smoothOn);
    document.documentElement.style.scrollBehavior = smoothOn ? "smooth" : "auto";

    if (p.accent === "custom" && p.customAccent && /^#[0-9a-fA-F]{6}$/.test(p.customAccent)) {
      const baseSurface = p.theme === "noturno" ? "#13221b" : (p.theme === "papel" ? "#fcfaf5" : "#ffffff");
      const darkTone = darkenHex(p.customAccent, 0.24);
      const contrastTone = getContrastText(p.customAccent);
      let navBg = mixHex(p.customAccent, "#081217", p.theme === "noturno" ? 0.22 : 0.34);
      let guard = 0;
      while ((1.05 / (getRelativeLuminance(navBg) + 0.05)) < 6.5 && guard < 8) {
        navBg = darkenHex(navBg, 0.22);
        guard += 1;
      }
      const navBgAlt = mixHex(p.customAccent, navBg, 0.26);
      const navMuted = mixHex(p.customAccent, "#e2edf2", 0.22);
      document.body.style.setProperty("--accent", p.customAccent);
      document.body.style.setProperty("--accent-dark", darkTone);
      document.body.style.setProperty("--accent-contrast", contrastTone);
      document.body.style.setProperty("--accent-soft", mixHex(p.customAccent, baseSurface, 0.16));
      document.body.style.setProperty("--accent-border", mixHex(p.customAccent, "#9fc3ae", 0.52));
      document.body.style.setProperty("--nav-bg", navBg);
      document.body.style.setProperty("--nav-bg-alt", navBgAlt);
      document.body.style.setProperty("--nav-text", "#f5f9fb");
      document.body.style.setProperty("--nav-muted", navMuted);
      document.body.style.setProperty("--nav-border", "rgba(255, 255, 255, 0.16)");
    } else {
      document.body.style.removeProperty("--accent");
      document.body.style.removeProperty("--accent-dark");
      document.body.style.removeProperty("--accent-contrast");
      document.body.style.removeProperty("--accent-soft");
      document.body.style.removeProperty("--accent-border");
      document.body.style.removeProperty("--nav-bg");
      document.body.style.removeProperty("--nav-bg-alt");
      document.body.style.removeProperty("--nav-text");
      document.body.style.removeProperty("--nav-muted");
      document.body.style.removeProperty("--nav-border");
    }

    const picker = document.getElementById("custom-accent-picker");
    const hexLabel = document.getElementById("custom-color-hex");
    if (picker && hexLabel) {
      const val = p.customAccent || "#16838a";
      picker.value = val;
      hexLabel.textContent = val;
      hexLabel.style.borderColor = val;
    }

    document.querySelectorAll("[data-pref-tide-anim]").forEach(function (btn) {
      const active = Boolean(p.tideAnimation !== false) === (btn.dataset.prefTideAnim === "true");
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
    document.querySelectorAll("[data-pref-smooth-scroll]").forEach(function (btn) {
      const active = (p.smoothScroll !== false) === (btn.dataset.prefSmoothScroll === "true");
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
    document.querySelectorAll("[data-pref-theme]").forEach(function (btn) {
      const active = btn.dataset.prefTheme === p.theme;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
    document.querySelectorAll("[data-pref-bg]").forEach(function (btn) {
      const active = btn.dataset.prefBg === p.bg;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
    document.querySelectorAll("[data-pref-accent]").forEach(function (btn) {
      const active = btn.dataset.prefAccent === p.accent;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
    document.querySelectorAll("[data-pref-contrast]").forEach(function (btn) {
      const active = btn.dataset.prefContrast === p.contrast;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
  }

  function getAddonById(id) {
    return (state.addons || []).find(function (a) {
      return a.id === id;
    });
  }

  function getActiveAddons() {
    return (state.addons || []).filter(function (a) {
      return a && a.installed && a.enabled;
    });
  }

  function getServicesAddon() {
    return getAddonById("informacoes-servicos");
  }

  function isServicesAddonActive() {
    const addon = getServicesAddon();
    return Boolean(addon && addon.installed && addon.enabled);
  }

  function isServicesAddonInstalled() {
    const addon = getServicesAddon();
    return Boolean(addon && addon.installed);
  }

  function getTideStage() {
    return TIDE_STAGES[state.tide.stage] || TIDE_STAGES.calma;
  }

  function setFieldError(inputEl, errorId, message) {
    const errEl = document.getElementById(errorId);
    if (errEl) {
      errEl.textContent = message || "";
      errEl.classList.toggle("hidden", !message);
    }
    if (inputEl) {
      if (message) inputEl.setAttribute("aria-invalid", "true");
      else inputEl.removeAttribute("aria-invalid");
    }
  }

  function openModal(id, triggerEl) {
    const modal = document.getElementById(id);
    if (!modal) return;
    modalFocusStack[id] = triggerEl || document.activeElement;
    modal.classList.remove("hidden");
    document.getElementById("app-shell").inert = true;
    const focusTarget = modal.querySelector("input, select, textarea, button:not([data-close])");
    if (focusTarget) {
      setTimeout(function () {
        focusTarget.focus();
      }, 20);
    }
  }

  function closeModal(id) {
    const modal = document.getElementById(id);
    if (!modal || modal.classList.contains("hidden")) return;
    modal.classList.add("hidden");
    const anotherModalOpen = Array.from(document.querySelectorAll(".modal")).some(function (item) { return !item.classList.contains("hidden"); });
    if (!anotherModalOpen) document.getElementById("app-shell").inert = false;
    if (id === "modal-confirm") {
      confirmCallback = null;
    }
    if (id === "modal-chamado") {
      setFieldError(document.getElementById("chamado-local"), "err-chamado-local", "");
      setFieldError(document.getElementById("chamado-descricao"), "err-chamado-descricao", "");
    }
    const returnFocusEl = modalFocusStack[id];
    delete modalFocusStack[id];
    if (returnFocusEl && typeof returnFocusEl.focus === "function" && document.body.contains(returnFocusEl)) {
      returnFocusEl.focus();
    }
  }

  function openConfirm(title, message, confirmLabel, onConfirm, triggerEl) {
    document.getElementById("modal-confirm-title").textContent = title;
    document.getElementById("modal-confirm-message").textContent = message;
    document.getElementById("btn-confirm-action").textContent = confirmLabel || "Confirmar";
    confirmCallback = onConfirm;
    openModal("modal-confirm", triggerEl);
  }

  function applySidebarState() {
    const shell = document.getElementById("app-shell");
    const collapsed = Boolean(state.sidebarCollapsed);
    shell.classList.toggle("sidebar-collapsed", collapsed);
    const btn = document.getElementById("btn-collapse");
    btn.setAttribute("aria-expanded", String(!collapsed));
    btn.innerHTML = collapsed ? '<span aria-hidden="true">&#8250;</span>' : '<span aria-hidden="true">&#8249;</span>';
  }

  function closeMobileSidebar() {
    const sidebar = document.getElementById("sidebar");
    const wasOpen = sidebar.classList.contains("mobile-open");
    sidebar.classList.remove("mobile-open");
    document.getElementById("mobile-backdrop").classList.add("hidden");
    const menuButton = document.getElementById("btn-mobile-menu");
    menuButton.setAttribute("aria-expanded", "false");
    sidebar.inert = Boolean(window.matchMedia && window.matchMedia("(max-width: 760px)").matches);
    if (wasOpen && document.body.contains(menuButton)) menuButton.focus();
  }

  function smoothScrollToTop() {
    if (typeof window.scrollTo !== "function") return;
    const smoothOn = !(state.prefs && state.prefs.smoothScroll === false);
    window.scrollTo({ top: 0, behavior: smoothOn ? "smooth" : "auto" });
  }

  function navigateTo(route) {
    const routeChanged = state.activeRoute !== route;
    state.activeRoute = route;
    pendingRouteTransition = routeChanged;
    save({ silent: true });
    closeMobileSidebar();
    renderApp();
    smoothScrollToTop();
    const routeAddon = route.startsWith("addon:") ? getAddonById(route.slice(6)) : null;
    const titles = {
      home: "Início",
      chamados: "Chamados",
      admin: "Admin"
    };
    announce(`Página ${(routeAddon && routeAddon.name) || titles[route] || "Início"} carregada.`);
  }

  function renderSidebar() {
    const nav = document.getElementById("sidebar-nav");
    const activeAddons = getActiveAddons();

    let html = `
      <div class="nav-section-title">Principal</div>
      <button type="button" class="nav-item ${state.activeRoute === "home" ? "active" : ""}" data-route="home" data-tooltip="Início" ${state.activeRoute === "home" ? 'aria-current="page"' : ""}>
        <span class="nav-icon" aria-hidden="true">${renderIcon("home", 20)}</span>
        <span class="nav-label">Início</span>
      </button>
    `;

    activeAddons.forEach(function (addon) {
      const routeId = `addon:${addon.id}`;
      const iconName = addon.id === "informacoes-servicos" ? "services" : "addon";
      html += `
        <button type="button" class="nav-item ${state.activeRoute === routeId ? "active" : ""}" data-route="${escapeHtml(routeId)}" data-tooltip="${escapeHtml(addon.name)}" ${state.activeRoute === routeId ? 'aria-current="page"' : ""}>
          <span class="nav-icon" aria-hidden="true">${renderIcon(iconName, 20)}</span>
          <span class="nav-label">${escapeHtml(addon.name)}</span>
        </button>
      `;
    });

    html += `
      <button type="button" class="nav-item ${state.activeRoute === "chamados" ? "active" : ""}" data-route="chamados" data-tooltip="Chamados" ${state.activeRoute === "chamados" ? 'aria-current="page"' : ""}>
        <span class="nav-icon" aria-hidden="true">${renderIcon("chamados", 20)}</span>
        <span class="nav-label">Chamados</span>
      </button>
      <div class="nav-section-title">Gestão</div>
      <button type="button" class="nav-item ${state.activeRoute === "admin" ? "active" : ""}" data-route="admin" data-tooltip="Admin" ${state.activeRoute === "admin" ? 'aria-current="page"' : ""}>
        <span class="nav-icon" aria-hidden="true">${renderIcon("admin", 20)}</span>
        <span class="nav-label">Admin</span>
      </button>
    `;

    nav.innerHTML = html;
    nav.querySelectorAll(".nav-item").forEach(function (btn) {
      btn.addEventListener("click", function () {
        navigateTo(btn.dataset.route);
      });
    });

    const footer = document.getElementById("sidebar-footer");
    if (state.isAdminLoggedIn) {
      footer.innerHTML = `
        <div class="admin-status-chip">
          <span class="sidebar-footer-text">Sessão: <strong>Admin</strong></span>
          <button type="button" class="btn-ghost btn-sm" id="btn-logout">Sair</button>
        </div>
      `;
      document.getElementById("btn-logout").addEventListener("click", function () {
        state.isAdminLoggedIn = false;
        if (state.activeRoute === "admin") state.activeRoute = "home";
        save();
        showToast("Sessão administrativa encerrada.", "info");
        renderApp();
      });
    } else {
      const demoActive = ds.isDemoMode() || Boolean(state.demoLoaded);
      const modeLabel = demoActive ? "Demo fictício" : "Produção";
      const badgeClass = demoActive ? "pill-warn" : "pill-green";
      footer.innerHTML = `
        <div class="admin-status-chip">
          <span class="sidebar-footer-text">Modo Cidadão</span>
          <span class="pill ${badgeClass} sidebar-badge-demo">${modeLabel}</span>
        </div>
      `;
    }
  }

  function renderMobileBottomNav() {
    const mobileNav = document.getElementById("mobile-bottom-nav");
    if (!mobileNav) return;
    const servicesOn = isServicesAddonActive();
    const items = [
      { route: "home", label: "Início", icon: "home" },
      ...(servicesOn ? [{ route: "addon:informacoes-servicos", label: "Serviços", icon: "services" }] : []),
      { route: "chamados", label: "Chamados", icon: "chamados" },
      { route: "admin", label: "Admin", icon: "admin", isAdmin: true }
    ];
    mobileNav.innerHTML = items.map(function (item) {
      const active = state.activeRoute === item.route;
      return `
        <button type="button" class="mobile-bottom-btn ${item.isAdmin ? "is-admin" : ""} ${active ? "active" : ""}" data-mobile-route="${escapeHtml(item.route)}" ${active ? 'aria-current="page"' : ""}>
          <span class="mobile-nav-icon" aria-hidden="true">${renderIcon(item.icon, 20)}</span>
          <span>${escapeHtml(item.label)}</span>
        </button>
      `;
    }).join("");
    mobileNav.querySelectorAll("[data-mobile-route]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        navigateTo(btn.dataset.mobileRoute);
      });
    });
  }

  function getActiveHighlights() {
    if (!isServicesAddonActive()) return [];
    const items = [];
    const srv = state.servicesData;

    const alertUnits = srv.saudeUnidades.filter(function (u) {
      return u.status !== "aberto" && !ds.isExpired(u.validoAte);
    });
    const priorityOrder = { em_outro_ponto: 0, fechado: 1, urgencia: 2 };
    alertUnits.sort(function (a, b) {
      return (priorityOrder[a.status] ?? 9) - (priorityOrder[b.status] ?? 9);
    });

    for (const u of alertUnits) {
      const meta = HEALTH_STATUS_META[u.status] || HEALTH_STATUS_META.aberto;
      items.push({
        type: "saude",
        statusClass: `status-${u.status}`,
        pillClass: meta.pill,
        kicker: `Saúde — ${meta.label}`,
        title: u.nome,
        desc: u.observacao || u.horario,
        altLocation: u.status === "em_outro_ponto" ? u.localAlternativo : "",
        meta: u.validoAte ? `Previsão até ${ds.formatDateBR(u.validoAte)}` : `Atualizado: ${ds.formatDateTimeBR(u.atualizadoEm)}`
      });
      if (items.length >= 2) break;
    }

    const upcomingActions = srv.acoesComunitarias
      .filter(function (a) { return !ds.isExpired(a.validoAte); })
      .sort(function (a, b) { return String(a.data).localeCompare(String(b.data)); });

    if (upcomingActions.length && items.length < 3) {
      const next = upcomingActions[0];
      items.push({
        type: "acao",
        statusClass: "status-aberto",
        pillClass: "pill-green",
        kicker: "Ação Comunitária",
        title: next.titulo,
        desc: `${ds.formatDateBR(next.data)} • ${next.horario} • ${next.local}`,
        altLocation: "",
        meta: next.publico ? `Público: ${next.publico}` : ""
      });
    }

    if (items.length < 3) {
      const upcomingEvents = srv.eventosPrefeitura
        .filter(function (e) { return !ds.isExpired(e.validoAte); })
        .sort(function (a, b) { return String(a.data).localeCompare(String(b.data)); });
      if (upcomingEvents.length) {
        const evt = upcomingEvents[0];
        items.push({
          type: "evento",
          statusClass: "status-urgencia",
          pillClass: "pill-info",
          kicker: evt.categoria,
          title: evt.titulo,
          desc: `${ds.formatDateBR(evt.data)} • ${evt.horario} • ${evt.local}`,
          altLocation: "",
          meta: evt.descricao
        });
      }
    }

    return items.slice(0, 3);
  }

  function renderHome() {
    const st = getTideStage();
    const animEnabled = state.prefs.tideAnimation !== false;
    const tideStale = ds.isTideStale(state.tide.atualizadoEm);
    const tideHasReading = Boolean(state.tide.atualizadoEm);
    const servicesOn = isServicesAddonActive();
    const srv = state.servicesData;

    const stageButtons = Object.values(TIDE_STAGES).map(function (item) {
      const active = item.id === st.id;
      return `
        <button type="button" class="tide-stage-btn ${active ? "active" : ""}" data-tide-stage="${item.id}" aria-pressed="${String(active)}">
          ${escapeHtml(item.label)}
        </button>
      `;
    }).join("");

    const tideMetaText = state.tide.atualizadoEm
      ? `${tideStale ? "Desatualizado — conferir horário • " : "Atualizado: "}${ds.formatDateTimeBR(state.tide.atualizadoEm)}${state.tide.fonte ? ` • ${state.tide.fonte}` : ""}`
      : "Nenhuma leitura de maré registrada ainda (configure em Admin > Dados e Backup).";

    const activeAnnouncements = state.announcements.filter(function (a) {
      return !ds.isExpired(a.validoAte);
    });
    const expiredAnnouncements = state.announcements.filter(function (a) {
      return ds.isExpired(a.validoAte);
    });

    const urgentAnnouncements = activeAnnouncements.filter(function (a) {
      return Boolean(a.urgente);
    });
    const criticalHealthUnits = servicesOn
      ? srv.saudeUnidades.filter(function (u) {
          return (u.status === "em_outro_ponto" || u.status === "fechado") && !ds.isExpired(u.validoAte);
        })
      : [];

    const urgentSection = (urgentAnnouncements.length || criticalHealthUnits.length)
      ? `
        <section class="atlas-urgent-section" aria-label="Avisos urgentes e alterações críticas">
          <div class="atlas-urgent-head">
            <h2 class="atlas-urgent-title">Avisos urgentes e alterações de atendimento</h2>
            ${criticalHealthUnits.length && servicesOn
              ? `<button type="button" class="btn-outline btn-sm" data-quick-srv-tab="saude">Ver unidades de saúde</button>`
              : ""}
          </div>
          <div class="atlas-urgent-list">
            ${urgentAnnouncements.map(function (a) {
              return `
                <article class="atlas-urgent-item">
                  <div class="bulletin-meta">
                    <span class="pill pill-warn">${escapeHtml(a.tipo)}</span>
                    <span>Aviso ativo</span>
                    ${a.validoAte ? `<span>• Válido até ${escapeHtml(ds.formatDateBR(a.validoAte))}</span>` : ""}
                  </div>
                  <h3>${escapeHtml(a.titulo)}</h3>
                  <p>${escapeHtml(a.descricao)}</p>
                </article>
              `;
            }).join("")}
            ${criticalHealthUnits.map(function (u) {
              const meta = HEALTH_STATUS_META[u.status] || HEALTH_STATUS_META.aberto;
              return `
                <article class="atlas-urgent-item">
                  <div class="bulletin-meta">
                    <span class="pill ${meta.pill}">Saúde — ${escapeHtml(meta.label)}</span>
                    ${u.setor ? `<span>${escapeHtml(u.setor)}</span>` : ""}
                  </div>
                  <h3>${escapeHtml(u.nome)}</h3>
                  <p>${escapeHtml(u.observacao || u.horario || "")}</p>
                  ${u.status === "em_outro_ponto" && u.localAlternativo
                    ? `<div class="alt-location-callout">Onde está atendendo: ${escapeHtml(u.localAlternativo)}</div>`
                    : ""}
                </article>
              `;
            }).join("")}
          </div>
        </section>
      `
      : "";

    const activeAcoesCount = srv.acoesComunitarias.filter(function (a) { return !ds.isExpired(a.validoAte); }).length;
    const activeEventosCount = srv.eventosPrefeitura.filter(function (e) { return !ds.isExpired(e.validoAte); }).length;
    const publicServicesCount = srv.coletaLixo.filter(function (item) {
      return !isInternalNote(item.diasHorario) && !isInternalNote(item.setor);
    }).length + srv.atendimentos.filter(function (item) {
      return !isInternalNote(item.observacao);
    }).length + srv.contatos.filter(function (contact) {
      return contact.oficial && cleanPhone(contact.telefone) && !isNationalEmergencyContact(contact);
    }).length;
    const openDemandsCount = state.tickets.filter(function (t) { return t.status !== "resolvido"; }).length;

    const quickAccessGrid = `
      <section aria-label="Acesso rápido a serviços e chamados">
        <div class="atlas-quick-grid">
          ${servicesOn ? `
            <button type="button" class="atlas-quick-card" data-quick-srv-tab="saude">
              <div class="atlas-quick-top">
                <span class="atlas-quick-kicker">Saúde</span>
                <span class="atlas-quick-count">${srv.saudeUnidades.length}</span>
              </div>
              <span class="atlas-quick-title">Saúde &amp; Unidades</span>
              <span class="atlas-quick-sub">Situação e horários dos postos</span>
            </button>
            <button type="button" class="atlas-quick-card" data-quick-srv-tab="acoes">
              <div class="atlas-quick-top">
                <span class="atlas-quick-kicker">Comunidade</span>
                <span class="atlas-quick-count">${activeAcoesCount}</span>
              </div>
              <span class="atlas-quick-title">Ações Comunitárias</span>
              <span class="atlas-quick-sub">Mutirões e campanhas ativas</span>
            </button>
            <button type="button" class="atlas-quick-card" data-quick-srv-tab="eventos">
              <div class="atlas-quick-top">
                <span class="atlas-quick-kicker">Agenda</span>
                <span class="atlas-quick-count">${activeEventosCount}</span>
              </div>
              <span class="atlas-quick-title">Eventos &amp; Prefeitura</span>
              <span class="atlas-quick-sub">Audiências, avisos e expediente</span>
            </button>
            <button type="button" class="atlas-quick-card" data-quick-srv-tab="servicos">
              <div class="atlas-quick-top">
                <span class="atlas-quick-kicker">Utilidade</span>
                <span class="atlas-quick-count">${publicServicesCount}</span>
              </div>
              <span class="atlas-quick-title">Serviços &amp; Contatos</span>
              <span class="atlas-quick-sub">Coleta, atendimento e telefones</span>
            </button>
          ` : ""}
          <button type="button" class="atlas-quick-card" data-quick-route="chamados">
            <div class="atlas-quick-top">
              <span class="atlas-quick-kicker">Ouvidoria</span>
              <span class="atlas-quick-count">${openDemandsCount}</span>
            </div>
            <span class="atlas-quick-title">Chamados Comunitários</span>
            <span class="atlas-quick-sub">Acompanhar e apoiar demandas</span>
          </button>
        </div>
      </section>
    `;

    const highlights = getActiveHighlights();
    const highlightsCard = servicesOn
      ? `
        <section class="atlas-section-card">
          <div class="doc-heading-row">
            <div>
              <div class="doc-kicker">Utilidade pública</div>
              <h2 class="doc-heading">Destaques ativos</h2>
            </div>
            <button type="button" class="btn-outline btn-sm" id="btn-home-open-services">Ver todos</button>
          </div>
          ${highlights.length
            ? `<div class="highlight-list">
                ${highlights.map(function (h) {
                  return `
                    <article class="highlight-card ${h.statusClass}">
                      <span class="pill ${h.pillClass}">${escapeHtml(h.kicker)}</span>
                      <h3>${escapeHtml(h.title)}</h3>
                      <p>${escapeHtml(h.desc)}</p>
                      ${h.altLocation ? `<div class="alt-location-callout">Onde está atendendo: ${escapeHtml(h.altLocation)}</div>` : ""}
                      ${h.meta ? `<div class="item-timestamp">${escapeHtml(h.meta)}</div>` : ""}
                    </article>
                  `;
                }).join("")}
              </div>`
            : `<div class="empty-state">Nenhum alerta de posto redirecionado, ação comunitária ou evento ativo no momento.</div>`}
        </section>
      `
      : "";

    const bulletinsHtml = activeAnnouncements.length
      ? activeAnnouncements.slice(0, 5).map(function (a) {
          return `
            <article class="bulletin-entry ${a.urgente ? "urgente" : ""}">
              <div class="bulletin-meta">
                <span class="pill ${a.urgente ? "pill-warn" : "pill-info"}">${escapeHtml(a.tipo)}</span>
                <span>${a.urgente ? "Aviso ativo" : "Informativo"}</span>
                ${a.validoAte ? `<span>• Válido até ${escapeHtml(ds.formatDateBR(a.validoAte))}</span>` : ""}
              </div>
              <h3>${escapeHtml(a.titulo)}</h3>
              <p>${escapeHtml(a.descricao)}</p>
              <div class="item-timestamp">Atualizado: ${escapeHtml(ds.formatDateTimeBR(a.atualizadoEm))}</div>
            </article>
          `;
        }).join("")
      : `<div class="empty-state">Sem avisos ativos de água ou energia no momento.</div>`;

    const expiredAnnHtml = expiredAnnouncements.length
      ? `
        <details class="history-details">
          <summary>Ver avisos encerrados (${expiredAnnouncements.length})</summary>
          <div class="bulletin-list">
            ${expiredAnnouncements.map(function (a) {
              return `
                <article class="bulletin-entry encerrado">
                  <div class="bulletin-meta">
                    <span class="pill pill-muted">${escapeHtml(a.tipo)}</span>
                    <span>Encerrado em ${escapeHtml(ds.formatDateBR(a.validoAte))}</span>
                  </div>
                  <h3>${escapeHtml(a.titulo)}</h3>
                  <p>${escapeHtml(a.descricao)}</p>
                </article>
              `;
            }).join("")}
          </div>
        </details>
      `
      : "";

    const bulletinsCard = `
      <section class="atlas-section-card">
        <div class="doc-kicker">Serviços essenciais</div>
        <h2 class="doc-heading">Anúncios de água e energia</h2>
        <div class="bulletin-list">${bulletinsHtml}</div>
        ${expiredAnnHtml}
      </section>
    `;

    const highlightsAndBulletins = servicesOn
      ? `<div class="atlas-two-col">${highlightsCard}${bulletinsCard}</div>`
      : bulletinsCard;

    const votesMap = loadTicketVotes();
    const featuredTickets = state.tickets
      .filter(function (t) { return t.status !== "resolvido"; })
      .slice()
      .sort(function (a, b) {
        const va = getTicketVoteState(a, votesMap).count;
        const vb = getTicketVoteState(b, votesMap).count;
        if (vb !== va) return vb - va;
        return String(b.criadoEm).localeCompare(String(a.criadoEm));
      })
      .slice(0, 3);

    const featuredTicketsHtml = featuredTickets.length
      ? featuredTickets.map(function (t) {
          const meta = TICKET_STATUS_META[t.status] || TICKET_STATUS_META.aberto;
          const voteState = getTicketVoteState(t, votesMap);
          return `
            <article class="doc-line">
              <div class="ticket-card-head">
                <div>
                  <strong><span class="protocol-code">${escapeHtml(t.id)}</span> — ${escapeHtml(t.categoria)} (${escapeHtml(t.local)})</strong>
                  <span class="doc-muted">Aberto: ${escapeHtml(ds.formatDateTimeBR(t.criadoEm))}</span>
                </div>
                <div class="ticket-meta-actions">
                  <button type="button" class="bpm-upvote-btn ${voteState.userVoted ? "is-voted" : ""}" data-upvote-id="${escapeHtml(t.id)}" aria-pressed="${String(voteState.userVoted)}" aria-label="${voteState.userVoted ? "Remover apoio do chamado" : "Apoiar chamado"} ${escapeHtml(t.id)} (${voteState.count} apoios)">
                    <span>${voteState.userVoted ? "▲ Apoiado" : "▲ Apoiar"}</span>
                    <span class="bpm-upvote-count">(${voteState.count})</span>
                  </button>
                  <span class="pill ${meta.pill}">${escapeHtml(meta.label)}</span>
                </div>
              </div>
              <p class="doc-desc">${escapeHtml(t.descricao)}</p>
              ${t.respostaEquipe ? `<div class="team-reply"><strong>Retorno:</strong> ${escapeHtml(t.respostaEquipe)}</div>` : ""}
            </article>
          `;
        }).join("")
      : `<div class="empty-state">Nenhuma demanda aberta ou em andamento no momento.</div>`;

    const resolvedAll = state.tickets
      .filter(function (t) { return t.status === "resolvido"; })
      .sort(function (a, b) { return String(b.atualizadoEm).localeCompare(String(a.atualizadoEm)); });
    const resolvedRecent = resolvedAll.slice(0, 2);

    const resolvedHtml = resolvedRecent.length
      ? resolvedRecent.map(function (t) {
          return `
            <div class="doc-line">
              <strong><span class="protocol-code">${escapeHtml(t.id)}</span> — ${escapeHtml(t.categoria)} (${escapeHtml(t.local)})</strong>
              <span class="doc-muted">Concluído: ${escapeHtml(ds.formatDateTimeBR(t.atualizadoEm))}</span>
              <p class="doc-desc">${escapeHtml(t.descricao)}</p>
              ${t.respostaEquipe ? `<div class="team-reply"><strong>Retorno:</strong> ${escapeHtml(t.respostaEquipe)}</div>` : ""}
            </div>
          `;
        }).join("")
      : `<div class="empty-state">Nenhum chamado resolvido até o momento.</div>`;

    const demoBannerTag = (ds.isDemoMode() || state.demoLoaded)
      ? "Dados demonstrativos locais (exemplos fictícios)"
      : "Modo local sem servidor";

    const tideSummaryLabel = tideHasReading
      ? `Leitura manual · ${state.tide.fonte || "Registro local"}`
      : "Sem leitura cadastrada";

    return `
      <div class="atlas-home">
        <section class="atlas-hero-band" aria-label="Apresentação do portal">
          <div class="atlas-hero-art" aria-hidden="true">
            <svg viewBox="0 0 420 180" preserveAspectRatio="none" fill="none">
              <path d="M40 160c68-54 134-80 218-62 56 12 108 6 162-24" stroke="currentColor" stroke-width="1.6" />
              <path d="M90 175c74-48 148-68 228-46 38 10 72 4 102-14" stroke="currentColor" stroke-width="1.2" opacity="0.7" />
              <path d="M165 180c56-34 126-44 195-24 24 7 44 4 60-6" stroke="currentColor" stroke-width="1" opacity="0.5" />
              <circle cx="332" cy="48" r="22" stroke="currentColor" stroke-width="1.2" opacity="0.4" />
            </svg>
          </div>
          <div class="atlas-hero-main">
            <div class="atlas-hero-eyebrow">Baía da Traição · Paraíba</div>
            <h2 class="atlas-hero-title">Baía na Palma da Mão</h2>
            <p class="atlas-hero-desc">Boletim comunitário com acesso rápido a unidades de saúde, avisos de água e energia, serviços locais e registro de chamados.</p>
          </div>
          <div class="atlas-hero-meta">
            <span class="atlas-mode-tag">${demoBannerTag}</span>
          </div>
        </section>

        ${urgentSection}

        ${quickAccessGrid}

        ${highlightsAndBulletins}

        <div class="atlas-demands-grid">
          <div class="atlas-demands-col">
            <section class="atlas-section-card">
              <div class="doc-kicker">Participação local</div>
              <h2 class="doc-heading">Demandas em destaque</h2>
              <div class="doc-stream">${featuredTicketsHtml}</div>
            </section>

            <section class="atlas-section-card">
              <div class="doc-heading-row">
                <div>
                  <div class="doc-kicker">Registro municipal</div>
                  <h2 class="doc-heading">Chamados resolvidos</h2>
                </div>
                <button type="button" class="btn-outline btn-sm" id="btn-home-open-chamados">Ver todos</button>
              </div>
              <div class="resolved-summary">
                <strong>${resolvedAll.length}</strong>
                <span>ocorrências concluídas</span>
              </div>
              <div class="doc-stream">${resolvedHtml}</div>
            </section>
          </div>

          <section class="atlas-tide-col" aria-label="Condição ilustrativa da maré">
            <div class="doc-kicker">Condição costeira (ilustrativa)</div>
            <h2 class="doc-heading">Maré do dia</h2>
            <div class="tide-feature stage-${st.id}">
              <div class="tide-bg-layer stage-${st.id}${animEnabled ? "" : " is-static"}">
                <canvas id="tide-canvas" class="tide-canvas"></canvas>
                <div id="tide-lightning" class="tide-lightning"></div>
              </div>
              <div class="tide-feature-content">
                <div class="tide-status-bar">
                  <div class="tide-badges-wrap">
                    <span class="tide-level-badge ${st.id}">${tideHasReading ? `Informado: ${escapeHtml(st.label)}` : "Sem leitura cadastrada"}</span>
                    ${!tideHasReading || tideStale ? `<span class="pill pill-warn">Conferir fonte oficial</span>` : `<span class="pill pill-green">Recente</span>`}
                  </div>
                  <div class="tide-stage-controls" role="group" aria-label="Estágio visual da maré">${stageButtons}</div>
                </div>
                <div class="tide-readings">
                  <div class="tide-reading">
                    <strong>${escapeHtml(state.tide.lowHeight)}</strong>
                    <span>Maré baixa às ${escapeHtml(state.tide.lowTime)}</span>
                  </div>
                  <div class="tide-reading">
                    <strong>${escapeHtml(state.tide.highHeight)}</strong>
                    <span>Maré alta às ${escapeHtml(state.tide.highTime)}</span>
                  </div>
                </div>
                <div class="tide-wave-horizon" aria-hidden="true"></div>
                <div class="tide-footer-bar">
                  <details class="tide-notes-details">
                    <summary>${escapeHtml(tideSummaryLabel)}</summary>
                    <div class="tide-notes">
                      <span>${tideHasReading ? "Estágio informado manualmente no painel Admin." : "Nenhuma leitura de maré cadastrada."}</span>
                      <span>Sem integração meteorológica; representação apenas ilustrativa.</span>
                    </div>
                    <div class="tide-meta-time">${escapeHtml(tideMetaText)}</div>
                  </details>
                </div>
              </div>
            </div>
          </section>
        </div>

        <section class="atlas-participation-band" aria-label="Participação cidadã">
          <div class="atlas-participation-copy">
            <div class="doc-kicker">Participação cidadã</div>
            <h2>Registre uma demanda ou apoie chamados do seu bairro</h2>
            <p>Cada ocorrência recebe protocolo local sequencial para acompanhamento de status e retorno da equipe.</p>
          </div>
          <div class="atlas-participation-actions">
            <button type="button" class="btn-primary" id="btn-home-new-chamado">+ Abrir Chamado</button>
            <button type="button" class="btn-outline" id="btn-home-consult-chamados">Consultar Chamados</button>
          </div>
        </section>
      </div>
    `;
  }

  function renderServicesView() {
    if (!isServicesAddonActive()) {
      state.activeRoute = "home";
      save();
      return renderHome();
    }

    const srv = state.servicesData;
    const activeAcoes = srv.acoesComunitarias.filter(function (a) { return !ds.isExpired(a.validoAte); });
    const expiredAcoes = srv.acoesComunitarias.filter(function (a) { return ds.isExpired(a.validoAte); });
    const activeEventos = srv.eventosPrefeitura.filter(function (e) { return !ds.isExpired(e.validoAte); });
    const expiredEventos = srv.eventosPrefeitura.filter(function (e) { return ds.isExpired(e.validoAte); });
    const publicServicesTabCount = srv.coletaLixo.filter(function (item) {
      return !isInternalNote(item.diasHorario) && !isInternalNote(item.setor);
    }).length + srv.atendimentos.filter(function (item) {
      return !isInternalNote(item.observacao);
    }).length + srv.contatos.filter(function (contact) {
      return contact.oficial && cleanPhone(contact.telefone) && !isNationalEmergencyContact(contact);
    }).length;
    const tab = state.servicesTab || "saude";

    let panelHtml = "";

    if (tab === "saude") {
      const units = srv.saudeUnidades.filter(function (u) {
        if (healthFilter === "todos") return true;
        if (healthFilter === "aberto") return u.status === "aberto";
        if (healthFilter === "em_outro_ponto") return u.status === "em_outro_ponto";
        if (healthFilter === "alertas") return u.status === "fechado" || u.status === "urgencia";
        return true;
      });

      const cards = units.length
        ? `<div class="services-grid">
            ${units.map(function (u) {
              const meta = HEALTH_STATUS_META[u.status] || HEALTH_STATUS_META.aberto;
              const expiredNote = u.validoAte && ds.isExpired(u.validoAte);
              return `
                <article class="service-card status-${escapeHtml(u.status)}">
                  <div class="service-card-head">
                    <span class="pill ${meta.pill}">${escapeHtml(meta.label)}</span>
                    ${u.setor ? `<span class="doc-muted">${escapeHtml(u.setor)}</span>` : ""}
                  </div>
                  <h3>${escapeHtml(u.nome)}</h3>
                  <p class="service-detail"><strong>Horário:</strong> ${escapeHtml(u.horario || "Não informado")}</p>
                  ${u.status === "em_outro_ponto" && u.localAlternativo
                    ? `<div class="alt-location-callout">Onde está atendendo: ${escapeHtml(u.localAlternativo)}</div>`
                    : ""}
                  ${u.observacao ? `<p class="service-detail">${escapeHtml(u.observacao)}</p>` : ""}
                  <div class="item-timestamp">
                    Atualizado: ${escapeHtml(ds.formatDateTimeBR(u.atualizadoEm))}
                    ${u.validoAte ? ` • ${expiredNote ? "Previsão vencida em" : "Previsão até"} ${escapeHtml(ds.formatDateBR(u.validoAte))}` : ""}
                  </div>
                </article>
              `;
            }).join("")}
          </div>`
        : `<div class="empty-state">Nenhuma unidade encontrada para o filtro selecionado.</div>`;

      panelHtml = `
        <div role="tabpanel" aria-label="Saúde e Unidades">
          <div class="filter-row" role="group" aria-label="Filtrar unidades por status">
            <button type="button" class="filter-btn ${healthFilter === "todos" ? "active" : ""}" data-health-filter="todos">Todos (${srv.saudeUnidades.length})</button>
            <button type="button" class="filter-btn ${healthFilter === "aberto" ? "active" : ""}" data-health-filter="aberto">Abertos</button>
            <button type="button" class="filter-btn ${healthFilter === "em_outro_ponto" ? "active" : ""}" data-health-filter="em_outro_ponto">Em outro ponto</button>
            <button type="button" class="filter-btn ${healthFilter === "alertas" ? "active" : ""}" data-health-filter="alertas">Fechado / Urgência</button>
          </div>
          ${cards}
        </div>
      `;
    } else if (tab === "acoes") {
      const sorted = activeAcoes.slice().sort(function (a, b) { return String(a.data).localeCompare(String(b.data)); });
      const activeHtml = sorted.length
        ? `<div class="doc-stream">
            ${sorted.map(function (a) {
              const dt = ds.formatDateShortBR(a.data);
              return `
                <article class="action-card">
                  <div class="date-chip"><strong>${escapeHtml(dt.day)}</strong><span>${escapeHtml(dt.month)}</span></div>
                  <div>
                    <h3 style="font-size:1rem;font-weight:800;color:var(--text-strong);margin-bottom:4px;">${escapeHtml(a.titulo)}</h3>
                    <p class="service-detail"><strong>Horário:</strong> ${escapeHtml(a.horario)} • <strong>Local:</strong> ${escapeHtml(a.local)}</p>
                    ${a.publico ? `<p class="service-detail"><strong>Público-alvo:</strong> ${escapeHtml(a.publico)}</p>` : ""}
                    ${a.levar ? `<p class="service-detail"><strong>O que levar:</strong> ${escapeHtml(a.levar)}</p>` : ""}
                    <div class="item-timestamp">Atualizado: ${escapeHtml(ds.formatDateTimeBR(a.atualizadoEm))}</div>
                  </div>
                </article>
              `;
            }).join("")}
          </div>`
        : `<div class="empty-state">Nenhuma ação comunitária agendada no momento.</div>`;

      const expHtml = expiredAcoes.length
        ? `
          <details class="history-details">
            <summary>Ações encerradas (${expiredAcoes.length})</summary>
            <div class="doc-stream">
              ${expiredAcoes.map(function (a) {
                const dt = ds.formatDateShortBR(a.data);
                return `
                  <article class="action-card encerrado">
                    <div class="date-chip"><strong>${escapeHtml(dt.day)}</strong><span>${escapeHtml(dt.month)}</span></div>
                    <div>
                      <span class="pill pill-muted" style="margin-bottom:4px;">Encerrada</span>
                      <h3 style="font-size:0.96rem;font-weight:700;color:var(--text-strong);">${escapeHtml(a.titulo)}</h3>
                      <p class="service-detail">${escapeHtml(a.local)} • ${escapeHtml(a.horario)}</p>
                    </div>
                  </article>
                `;
              }).join("")}
            </div>
          </details>
        `
        : "";

      panelHtml = `<div role="tabpanel" aria-label="Ações Comunitárias">${activeHtml}${expHtml}</div>`;
    } else if (tab === "eventos") {
      const sorted = activeEventos.slice().sort(function (a, b) { return String(a.data).localeCompare(String(b.data)); });
      const activeHtml = sorted.length
        ? `<div class="doc-stream">
            ${sorted.map(function (e) {
              const dt = ds.formatDateShortBR(e.data);
              const badgeCls = e.categoria === "Expediente" ? "pill-warn" : (e.categoria === "Prefeitura" ? "pill-info" : "pill-green");
              return `
                <article class="action-card">
                  <div class="date-chip"><strong>${escapeHtml(dt.day)}</strong><span>${escapeHtml(dt.month)}</span></div>
                  <div>
                    <span class="pill ${badgeCls}" style="margin-bottom:4px;">${escapeHtml(e.categoria)}</span>
                    <h3 style="font-size:1rem;font-weight:800;color:var(--text-strong);margin-bottom:4px;">${escapeHtml(e.titulo)}</h3>
                    <p class="service-detail"><strong>Horário:</strong> ${escapeHtml(e.horario)} • <strong>Local:</strong> ${escapeHtml(e.local)}</p>
                    ${e.descricao ? `<p class="service-detail" style="margin-top:3px;">${escapeHtml(e.descricao)}</p>` : ""}
                    <div class="item-timestamp">Atualizado: ${escapeHtml(ds.formatDateTimeBR(e.atualizadoEm))}</div>
                  </div>
                </article>
              `;
            }).join("")}
          </div>`
        : `<div class="empty-state">Nenhum evento ou aviso da prefeitura agendado.</div>`;

      const expHtml = expiredEventos.length
        ? `
          <details class="history-details">
            <summary>Eventos encerrados (${expiredEventos.length})</summary>
            <div class="doc-stream">
              ${expiredEventos.map(function (e) {
                return `
                  <div class="doc-line">
                    <span class="pill pill-muted">${escapeHtml(e.categoria)} • ${escapeHtml(ds.formatDateBR(e.data))}</span>
                    <strong style="margin-top:4px;">${escapeHtml(e.titulo)}</strong>
                    <p class="doc-desc">${escapeHtml(e.descricao || e.local)}</p>
                  </div>
                `;
              }).join("")}
            </div>
          </details>
        `
        : "";

      panelHtml = `<div role="tabpanel" aria-label="Eventos e Prefeitura">${activeHtml}${expHtml}</div>`;
    } else {
      const publicColeta = srv.coletaLixo.filter(function (item) { return !isInternalNote(item.diasHorario) && !isInternalNote(item.setor); });
      const publicAtendimentos = srv.atendimentos.filter(function (item) { return !isInternalNote(item.observacao); });
      const publicContacts = srv.contatos.filter(function (contact) {
        return contact.oficial && cleanPhone(contact.telefone) && !isNationalEmergencyContact(contact);
      });

      const coletaHtml = publicColeta.length
        ? `<div class="services-grid">
            ${publicColeta.map(function (c) {
              return `
                <article class="service-card">
                  <h3>${escapeHtml(c.setor)}</h3>
                  <p class="service-detail">${escapeHtml(c.diasHorario)}</p>
                </article>
              `;
            }).join("")}
          </div>`
        : `<div class="empty-state">Rotas de coleta ainda não cadastradas.</div>`;

      const atendHtml = publicAtendimentos.length
        ? `<div class="services-grid">
            ${publicAtendimentos.map(function (a) {
              return `
                <article class="service-card">
                  <h3>${escapeHtml(a.orgao)}</h3>
                  <p class="service-detail"><strong>Horário:</strong> ${escapeHtml(a.horario)}</p>
                  ${a.observacao && !isInternalNote(a.observacao) ? `<p class="service-detail">${escapeHtml(a.observacao)}</p>` : ""}
                </article>
              `;
            }).join("")}
          </div>`
        : `<div class="empty-state">Horários de atendimento presencial ainda não cadastrados.</div>`;

      const contatosHtml = publicContacts.length
        ? `<div class="services-grid">
            ${publicContacts.map(function (c) {
              const cleanTel = cleanPhone(c.telefone);
              return `
                <article class="service-card">
                  <div class="service-card-head">
                    <h3>${escapeHtml(c.nome)}</h3>
                    <span class="pill pill-green">Oficial</span>
                  </div>
                  <a class="contact-link" href="tel:${escapeHtml(cleanTel)}">${escapeHtml(c.telefone)}</a>
                  ${c.observacao && !isInternalNote(c.observacao) ? `<p class="service-detail">${escapeHtml(c.observacao)}</p>` : ""}
                </article>
              `;
            }).join("")}
          </div>`
        : `<div class="empty-state">Nenhum contato municipal oficial com telefone publicado no momento.</div>`;

      panelHtml = `
        <div role="tabpanel" aria-label="Serviços e Contatos">
          <h3 class="subsection-title">Coleta de lixo</h3>
          ${coletaHtml}
          <h3 class="subsection-title">Atendimento presencial</h3>
          ${atendHtml}
          <h3 class="subsection-title">Contatos municipais</h3>
          ${contatosHtml}
        </div>
      `;
    }

    return `
      <section class="panel-surface">
        <div class="doc-kicker">Utilidade pública</div>
        <h2 class="doc-heading">Informações e Serviços</h2>
        <div class="tabs-bar" role="tablist" aria-label="Categorias de informações e serviços">
          <button type="button" role="tab" class="tab-btn ${tab === "saude" ? "active" : ""}" aria-selected="${String(tab === "saude")}" data-srv-tab="saude">
            Saúde &amp; Unidades <span class="tab-count">${srv.saudeUnidades.length}</span>
          </button>
          <button type="button" role="tab" class="tab-btn ${tab === "acoes" ? "active" : ""}" aria-selected="${String(tab === "acoes")}" data-srv-tab="acoes">
            Ações Comunitárias <span class="tab-count">${activeAcoes.length}</span>
          </button>
          <button type="button" role="tab" class="tab-btn ${tab === "eventos" ? "active" : ""}" aria-selected="${String(tab === "eventos")}" data-srv-tab="eventos">
            Eventos &amp; Prefeitura <span class="tab-count">${activeEventos.length}</span>
          </button>
          <button type="button" role="tab" class="tab-btn ${tab === "servicos" ? "active" : ""}" aria-selected="${String(tab === "servicos")}" data-srv-tab="servicos">
            Serviços &amp; Contatos <span class="tab-count">${publicServicesTabCount}</span>
          </button>
        </div>
        ${panelHtml}
      </section>
    `;
  }

  function getFilteredSortedTickets() {
    const q = ticketSearch.trim().toLowerCase();
    const filtered = state.tickets.filter(function (t) {
      if (ticketFilter !== "todos" && t.status !== ticketFilter) return false;
      if (!q) return true;
      return (
        String(t.id).toLowerCase().includes(q) ||
        String(t.categoria).toLowerCase().includes(q) ||
        String(t.local).toLowerCase().includes(q) ||
        String(t.descricao).toLowerCase().includes(q)
      );
    });
    const votesMap = loadTicketVotes();
    filtered.sort(function (a, b) {
      if (ticketSort === "popularity") {
        const va = getTicketVoteState(a, votesMap).count;
        const vb = getTicketVoteState(b, votesMap).count;
        if (vb !== va) return vb - va;
      }
      return String(b.criadoEm).localeCompare(String(a.criadoEm));
    });
    return { filtered, votesMap };
  }

  function renderChamadosListHtml() {
    const { filtered, votesMap } = getFilteredSortedTickets();
    if (!filtered.length) {
      return `<div class="empty-state">Nenhum chamado encontrado para este filtro ou busca.</div>`;
    }
    return filtered.map(function (t) {
      const meta = TICKET_STATUS_META[t.status] || TICKET_STATUS_META.aberto;
      const histHtml = Array.isArray(t.historico) && t.historico.length
        ? `
          <details class="history-details" style="margin-top:9px;padding:7px 11px;">
            <summary>Histórico de atualizações (${t.historico.length})</summary>
            <ul class="timeline-list">
              ${t.historico.map(function (h) {
                const hm = TICKET_STATUS_META[h.status] || TICKET_STATUS_META.aberto;
                return `<li><strong>${escapeHtml(hm.label)}</strong> — ${escapeHtml(ds.formatDateTimeBR(h.em))}${h.nota ? `: ${escapeHtml(h.nota)}` : ""}</li>`;
              }).join("")}
            </ul>
          </details>
        `
        : "";
      const voteState = getTicketVoteState(t, votesMap);
      return `
        <article class="doc-line ticket-card" data-ticket-id="${escapeHtml(t.id)}" data-votes="${voteState.count}">
          <div class="ticket-card-head">
            <div>
              <strong><span class="protocol-code">${escapeHtml(t.id)}</span> — ${escapeHtml(t.categoria)} (${escapeHtml(t.local)})</strong>
              <span class="doc-muted">Aberto: ${escapeHtml(ds.formatDateTimeBR(t.criadoEm))} • Atualizado: ${escapeHtml(ds.formatDateTimeBR(t.atualizadoEm))}</span>
            </div>
            <div class="ticket-meta-actions">
              <button type="button" class="bpm-upvote-btn ${voteState.userVoted ? "is-voted" : ""}" data-upvote-id="${escapeHtml(t.id)}" aria-pressed="${String(voteState.userVoted)}" aria-label="${voteState.userVoted ? "Remover apoio do chamado" : "Apoiar chamado"} ${escapeHtml(t.id)} (${voteState.count} apoios)">
                <span>${voteState.userVoted ? "▲ Apoiado" : "▲ Apoiar"}</span>
                <span class="bpm-upvote-count">(${voteState.count})</span>
              </button>
              <span class="pill ${meta.pill}">${escapeHtml(meta.label)}</span>
            </div>
          </div>
          <p class="doc-desc" style="margin-top:6px;">${escapeHtml(t.descricao)}</p>
          ${t.respostaEquipe ? `<div class="team-reply"><strong>Retorno da equipe:</strong> ${escapeHtml(t.respostaEquipe)}</div>` : ""}
          ${histHtml}
        </article>
      `;
    }).join("");
  }

  function bindChamadosVoteButtons() {
    document.querySelectorAll("[data-upvote-id]").forEach(function (btn) {
      btn.addEventListener("click", function (event) {
        event.stopPropagation();
        toggleTicketVote(btn.dataset.upvoteId);
      });
    });
  }

  function refreshChamadosList() {
    const listWrap = document.getElementById("chamados-list-wrap");
    if (!listWrap) return;
    listWrap.innerHTML = renderChamadosListHtml();
    bindChamadosVoteButtons();
    const allCountBtn = document.querySelector('[data-ticket-filter="todos"]');
    if (allCountBtn) {
      allCountBtn.textContent = `Todos (${state.tickets.length})`;
    }
  }

  function renderChamados() {
    return `
      <section class="panel-surface">
        <div class="doc-heading-row">
          <div>
            <div class="doc-kicker">Ouvidoria e zeladoria</div>
            <h2 class="doc-heading">Chamados registrados</h2>
          </div>
          <button type="button" class="btn-primary" id="btn-chamados-novo">+ Novo Chamado</button>
        </div>

        <div class="filter-row">
          <button type="button" class="filter-btn ${ticketFilter === "todos" ? "active" : ""}" data-ticket-filter="todos">Todos (${state.tickets.length})</button>
          <button type="button" class="filter-btn ${ticketFilter === "aberto" ? "active" : ""}" data-ticket-filter="aberto">Abertos</button>
          <button type="button" class="filter-btn ${ticketFilter === "em_andamento" ? "active" : ""}" data-ticket-filter="em_andamento">Em andamento</button>
          <button type="button" class="filter-btn ${ticketFilter === "resolvido" ? "active" : ""}" data-ticket-filter="resolvido">Resolvidos</button>
          <div class="chamados-filter-group">
            <label class="chamados-filter-label" for="bpm-chamados-sort">Ordenar por:</label>
            <select id="bpm-chamados-sort" class="chamados-sort-select" aria-label="Ordenar chamados">
              <option value="recent" ${ticketSort === "recent" ? "selected" : ""}>Mais recentes</option>
              <option value="popularity" ${ticketSort === "popularity" ? "selected" : ""}>Popularidade (votos)</option>
            </select>
          </div>
          <input type="search" class="search-input" id="ticket-search" placeholder="Buscar por protocolo, bairro ou tipo..." value="${escapeHtml(ticketSearch)}" aria-label="Buscar chamados" />
        </div>

        <div class="doc-stream" id="chamados-list-wrap">${renderChamadosListHtml()}</div>
      </section>
    `;
  }

  function renderAdmin() {
    if (!state.isAdminLoggedIn) {
      const modeNotice = ds.isDemoMode()
        ? `<div class="notice-banner">Ambiente de demonstração local ativo. Consulte o <strong>README.md</strong> para o acesso de teste.</div>`
        : `<div class="notice-banner">Modo produção sem servidor: a autenticação administrativa requer a API definida no Ciclo 4.</div>`;

      return `
        <section class="panel-surface admin-login-box">
          <div class="doc-kicker">Acesso restrito</div>
          <h2 class="doc-heading">Login administrativo</h2>
          ${modeNotice}
          <form id="form-admin-login" novalidate>
            <label class="field">
              Usuário
              <input type="text" name="user" id="login-user" autocomplete="username" required />
            </label>
            <label class="field">
              Senha
              <input type="password" name="pass" id="login-pass" autocomplete="current-password" required />
            </label>
            <span class="field-error hidden" id="login-error" role="alert"></span>
            <button type="submit" class="btn-primary">Entrar no Admin</button>
          </form>
        </section>
      `;
    }

    const installed = isServicesAddonInstalled();
    if (state.adminTab === "saude-servicos" && !installed) {
      state.adminTab = "addons";
    }
    const tab = state.adminTab;

    return `
      <section class="panel-surface">
        <div class="doc-kicker">Controle do sistema</div>
        <h2 class="doc-heading">Painel administrativo</h2>

        <div class="tabs-bar" role="tablist" aria-label="Seções administrativas">
          ${installed ? `<button type="button" role="tab" class="tab-btn ${tab === "saude-servicos" ? "active" : ""}" aria-selected="${String(tab === "saude-servicos")}" data-admintab="saude-servicos">Saúde &amp; Serviços</button>` : ""}
          <button type="button" role="tab" class="tab-btn ${tab === "anuncios" ? "active" : ""}" aria-selected="${String(tab === "anuncios")}" data-admintab="anuncios">Anúncios</button>
          <button type="button" role="tab" class="tab-btn ${tab === "chamados" ? "active" : ""}" aria-selected="${String(tab === "chamados")}" data-admintab="chamados">Chamados</button>
          <button type="button" role="tab" class="tab-btn ${tab === "addons" ? "active" : ""}" aria-selected="${String(tab === "addons")}" data-admintab="addons">Addons</button>
          <button type="button" role="tab" class="tab-btn ${tab === "dados" ? "active" : ""}" aria-selected="${String(tab === "dados")}" data-admintab="dados">Dados &amp; Backup</button>
        </div>

        <div id="admin-tab-content">${renderAdminTabContent(tab)}</div>
      </section>
    `;
  }

  function renderAdminTabContent(tab) {
    if (tab === "saude-servicos") {
      const srv = state.servicesData;
      const statusButtons = function (unit) {
        return ["aberto", "em_outro_ponto", "urgencia", "fechado"].map(function (st) {
          const meta = HEALTH_STATUS_META[st];
          const active = unit.status === st;
          return `<button type="button" class="status-btn s-${st} ${active ? "active" : ""}" data-ubs-quick-status="${st}" data-ubs-id="${escapeHtml(unit.id)}">${escapeHtml(meta.label)}</button>`;
        }).join("");
      };

      const ubsHtml = srv.saudeUnidades.length
        ? srv.saudeUnidades.map(function (u) {
            return `
              <div class="admin-block">
                <div class="admin-block-head">
                  <div>
                    <h3>${escapeHtml(u.nome)}</h3>
                    <span class="doc-muted">${escapeHtml(u.setor)} • Atualizado: ${escapeHtml(ds.formatDateTimeBR(u.atualizadoEm))}</span>
                  </div>
                  <div class="status-btn-group">${statusButtons(u)}</div>
                </div>
                <form class="form-ubs-edit" data-ubs-id="${escapeHtml(u.id)}" novalidate>
                  <div class="form-grid-2">
                    <label class="field">
                      Horário do dia
                      <input type="text" name="horario" value="${escapeHtml(u.horario)}" placeholder="07:00 às 17:00" />
                    </label>
                    <label class="field">
                      Status válido até (opcional)
                      <input type="date" name="validoAte" value="${escapeHtml(u.validoAte || "")}" />
                    </label>
                  </div>
                  <label class="field">
                    Local alternativo (obrigatório se "Em outro ponto")
                    <input type="text" name="localAlternativo" value="${escapeHtml(u.localAlternativo || "")}" placeholder="Ex.: Escola Municipal do Centro..." />
                  </label>
                  <label class="field">
                    Observação rápida
                    <input type="text" name="observacao" value="${escapeHtml(u.observacao || "")}" placeholder="Ex.: Sala de vacina aberta normalmente." />
                  </label>
                  <span class="field-error hidden ubs-err"></span>
                  <div class="addon-admin-actions">
                    <button type="submit" class="btn-primary btn-sm">Salvar unidade</button>
                    <button type="button" class="btn-danger btn-sm btn-del-ubs" data-ubs-id="${escapeHtml(u.id)}">Remover</button>
                  </div>
                </form>
              </div>
            `;
          }).join("")
        : `<div class="empty-state">Nenhuma unidade de saúde cadastrada ainda.</div>`;

      const acoesList = srv.acoesComunitarias.map(function (a) {
        const exp = ds.isExpired(a.validoAte);
        return `
          <div class="addon-admin-row">
            <div class="addon-admin-info">
              <strong>${escapeHtml(a.titulo)} ${exp ? '<span class="pill pill-muted">Encerrada</span>' : '<span class="pill pill-green">Ativa</span>'}</strong>
              <span>${escapeHtml(ds.formatDateBR(a.data))} • ${escapeHtml(a.horario)} • ${escapeHtml(a.local)}</span>
            </div>
            <button type="button" class="btn-danger btn-sm btn-del-acao" data-id="${escapeHtml(a.id)}">Remover</button>
          </div>
        `;
      }).join("");

      const evtList = srv.eventosPrefeitura.map(function (e) {
        const exp = ds.isExpired(e.validoAte);
        return `
          <div class="addon-admin-row">
            <div class="addon-admin-info">
              <strong>[${escapeHtml(e.categoria)}] ${escapeHtml(e.titulo)} ${exp ? '<span class="pill pill-muted">Encerrado</span>' : '<span class="pill pill-info">Ativo</span>'}</strong>
              <span>${escapeHtml(ds.formatDateBR(e.data))} • ${escapeHtml(e.horario)} • ${escapeHtml(e.local)}</span>
            </div>
            <button type="button" class="btn-danger btn-sm btn-del-evt" data-id="${escapeHtml(e.id)}">Remover</button>
          </div>
        `;
      }).join("");

      const contatosList = srv.contatos.map(function (c) {
        return `
          <div class="addon-admin-row">
            <div class="addon-admin-info">
              <strong>${escapeHtml(c.nome)} — ${escapeHtml(c.telefone || "Sem número")}</strong>
              <span>${escapeHtml(c.observacao || "")}</span>
            </div>
            ${isNationalEmergencyContact(c) ? '<span class="pill pill-green">Contato nacional fixo</span>' : `<button type="button" class="btn-danger btn-sm btn-del-contato" data-id="${escapeHtml(c.id)}">Remover</button>`}
          </div>
        `;
      }).join("");

      const coletaList = srv.coletaLixo.map(function (c) {
        return `
          <div class="addon-admin-row">
            <div class="addon-admin-info">
              <strong>${escapeHtml(c.setor)}</strong>
              <span>${escapeHtml(c.diasHorario)}</span>
            </div>
            <button type="button" class="btn-danger btn-sm btn-del-coleta" data-id="${escapeHtml(c.id)}">Remover</button>
          </div>
        `;
      }).join("");

      const atendList = srv.atendimentos.map(function (a) {
        return `
          <div class="addon-admin-row">
            <div class="addon-admin-info">
              <strong>${escapeHtml(a.orgao)} — ${escapeHtml(a.horario)}</strong>
              <span>${escapeHtml(a.observacao || "")}</span>
            </div>
            <button type="button" class="btn-danger btn-sm btn-del-atendimento" data-id="${escapeHtml(a.id)}">Remover</button>
          </div>
        `;
      }).join("");

      return `
        <h3 class="subsection-title">Postos de saúde e status informado</h3>
        ${ubsHtml}
        <details class="history-details" style="margin-bottom:16px;">
          <summary>+ Cadastrar nova unidade de saúde</summary>
          <form id="form-new-ubs" novalidate>
            <div class="form-grid-2">
              <label class="field">Nome da unidade<input type="text" name="nome" required placeholder="Ex.: UBS Aldeia..." /></label>
              <label class="field">Setor / Bairro / Aldeia<input type="text" name="setor" required placeholder="Ex.: Setor Norte" /></label>
            </div>
            <div class="form-grid-2">
              <label class="field">Horário<input type="text" name="horario" placeholder="07:00 às 17:00" /></label>
              <label class="field">Status inicial
                <select name="status">
                  <option value="aberto">Aberto</option>
                  <option value="em_outro_ponto">Em outro ponto</option>
                  <option value="urgencia">Apenas urgência</option>
                  <option value="fechado">Fechado</option>
                </select>
              </label>
            </div>
            <label class="field">Local alternativo (se em outro ponto)<input type="text" name="localAlternativo" /></label>
            <label class="field">Observação<input type="text" name="observacao" /></label>
            <span class="field-error hidden" id="err-new-ubs"></span>
            <div><button type="submit" class="btn-primary btn-sm">Adicionar unidade</button></div>
          </form>
        </details>

        <hr class="doc-rule" />
        <h3 class="subsection-title">Ações comunitárias (vacinação, mutirões)</h3>
        <form id="form-new-acao" class="admin-block" novalidate>
          <div class="form-grid-2">
            <label class="field">Título<input type="text" name="titulo" required placeholder="Ex.: Vacinação de cães e gatos" /></label>
            <label class="field">Data<input type="date" name="data" required /></label>
          </div>
          <div class="form-grid-2">
            <label class="field">Horário<input type="text" name="horario" required placeholder="08:00 às 13:00" /></label>
            <label class="field">Local<input type="text" name="local" required placeholder="Praça, escola, CRAS..." /></label>
          </div>
          <div class="form-grid-2">
            <label class="field">Público-alvo<input type="text" name="publico" placeholder="Ex.: Cães e gatos acima de 3 meses" /></label>
            <label class="field">O que levar<input type="text" name="levar" placeholder="Carteira, RG, CPF..." /></label>
          </div>
          <span class="field-error hidden" id="err-new-acao"></span>
          <div><button type="submit" class="btn-primary btn-sm">Publicar ação</button></div>
        </form>
        ${acoesList || `<div class="empty-state">Nenhuma ação comunitária cadastrada.</div>`}

        <hr class="doc-rule" style="margin-top:16px;" />
        <h3 class="subsection-title">Eventos e Prefeitura</h3>
        <form id="form-new-evt" class="admin-block" novalidate>
          <div class="form-grid-3">
            <label class="field">Categoria
              <select name="categoria">
                <option value="Prefeitura">Prefeitura</option>
                <option value="Evento">Evento</option>
                <option value="Expediente">Expediente</option>
              </select>
            </label>
            <label class="field">Data<input type="date" name="data" required /></label>
            <label class="field">Horário<input type="text" name="horario" required placeholder="18:00" /></label>
          </div>
          <div class="form-grid-2">
            <label class="field">Título<input type="text" name="titulo" required /></label>
            <label class="field">Local<input type="text" name="local" required /></label>
          </div>
          <label class="field">Descrição<input type="text" name="descricao" /></label>
          <span class="field-error hidden" id="err-new-evt"></span>
          <div><button type="submit" class="btn-primary btn-sm">Publicar evento</button></div>
        </form>
        ${evtList || `<div class="empty-state">Nenhum evento cadastrado.</div>`}

        <hr class="doc-rule" style="margin-top:16px;" />
        <h3 class="subsection-title">Coleta de lixo, atendimento presencial e contatos</h3>
        <form id="form-new-coleta" class="admin-block" novalidate>
          <div class="form-grid-2">
            <label class="field">Setor / Bairro / Aldeia<input type="text" name="setor" required placeholder="Ex.: Centro" /></label>
            <label class="field">Dias e horário<input type="text" name="diasHorario" required placeholder="Seg, qua e sex — 06:30" /></label>
          </div>
          <div><button type="submit" class="btn-outline btn-sm">Adicionar rota de coleta</button></div>
        </form>
        ${coletaList}

        <form id="form-new-atendimento" class="admin-block" style="margin-top:14px;" novalidate>
          <div class="form-grid-2">
            <label class="field">Órgão / Atendimento presencial<input type="text" name="orgao" required placeholder="Ex.: Prefeitura Municipal" /></label>
            <label class="field">Horário de atendimento<input type="text" name="horario" required placeholder="Seg a sex, 08:00 às 13:00" /></label>
          </div>
          <label class="field">Observação<input type="text" name="observacao" placeholder="Serviços prestados..." /></label>
          <span class="field-error hidden" id="err-new-atendimento"></span>
          <div><button type="submit" class="btn-outline btn-sm">Adicionar atendimento</button></div>
        </form>
        ${atendList}

        <form id="form-new-contato" class="admin-block" style="margin-top:14px;" novalidate>
          <div class="form-grid-2">
            <label class="field">Órgão / Serviço<input type="text" name="nome" required placeholder="Ex.: Ouvidoria Municipal" /></label>
            <label class="field">Telefone<input type="text" name="telefone" placeholder="Ex.: (83) 3296-0000" /></label>
          </div>
          <label class="field">Observação<input type="text" name="observacao" placeholder="Horário ou orientação..." /></label>
          <label class="switch-label"><input type="checkbox" name="oficial" checked /> Número oficial confirmado</label>
          <span class="field-error hidden" id="err-new-contato"></span>
          <div><button type="submit" class="btn-outline btn-sm">Adicionar contato</button></div>
        </form>
        ${contatosList}
      `;
    }

    if (tab === "anuncios") {
      const active = state.announcements.filter(function (a) { return !ds.isExpired(a.validoAte); });
      const expired = state.announcements.filter(function (a) { return ds.isExpired(a.validoAte); });

      const renderAnnRows = function (arr, isExp) {
        return arr.map(function (a) {
          return `
            <div class="addon-admin-row">
              <div class="addon-admin-info">
                <strong>[${escapeHtml(a.tipo)}] ${escapeHtml(a.titulo)} ${isExp ? '<span class="pill pill-muted">Encerrado</span>' : ""}</strong>
                <span>${escapeHtml(a.descricao)}${a.validoAte ? ` • Válido até ${escapeHtml(ds.formatDateBR(a.validoAte))}` : ""}</span>
              </div>
              <button type="button" class="btn-danger btn-sm del-announcement" data-ann-id="${escapeHtml(a.id)}">Remover</button>
            </div>
          `;
        }).join("");
      };

      return `
        <form id="form-new-announcement" class="admin-block" novalidate>
          <div class="form-grid-3">
            <label class="field">Tipo
              <select name="tipo">
                <option value="Água">Água</option>
                <option value="Energia">Energia</option>
              </select>
            </label>
            <label class="field">Válido até (opcional)<input type="date" name="validoAte" id="ann-valido-ate" /></label>
            <label class="field">Título do anúncio<input type="text" name="titulo" id="ann-titulo" required placeholder="Ex.: Manutenção de rede" /></label>
          </div>
          <label class="field">Mensagem<input type="text" name="descricao" id="ann-descricao" required placeholder="Detalhes objetivos para o boletim..." /></label>
          <label class="switch-label"><input type="checkbox" name="urgente" checked /> Marcar como aviso ativo</label>
          <span class="field-error hidden" id="err-new-ann"></span>
          <div><button type="submit" class="btn-primary btn-sm">Publicar anúncio</button></div>
        </form>
        ${active.length ? renderAnnRows(active, false) : `<div class="empty-state">Sem anúncios ativos cadastrados.</div>`}
        ${expired.length
          ? `<details class="history-details"><summary>Histórico de anúncios encerrados (${expired.length})</summary>${renderAnnRows(expired, true)}</details>`
          : ""}
      `;
    }

    if (tab === "chamados") {
      if (!state.tickets.length) {
        return `<div class="empty-state">Nenhum chamado registrado até o momento.</div>`;
      }
      return state.tickets.map(function (t) {
        const meta = TICKET_STATUS_META[t.status] || TICKET_STATUS_META.aberto;
        return `
          <div class="admin-block">
            <div class="admin-block-head">
              <div>
                <h3>${escapeHtml(t.id)} — ${escapeHtml(t.categoria)} (${escapeHtml(t.local)})</h3>
                <span class="doc-muted">Aberto: ${escapeHtml(ds.formatDateTimeBR(t.criadoEm))} • Atualizado: ${escapeHtml(ds.formatDateTimeBR(t.atualizadoEm))}</span>
              </div>
              <span class="pill ${meta.pill}">${escapeHtml(meta.label)}</span>
            </div>
            <p class="service-detail" style="margin-bottom:10px;">${escapeHtml(t.descricao)}</p>
            <form class="form-ticket-update" data-ticket-id="${escapeHtml(t.id)}">
              <div class="form-grid-2">
                <label class="field">Novo status
                  <select name="status">
                    <option value="aberto" ${t.status === "aberto" ? "selected" : ""}>Aberto</option>
                    <option value="em_andamento" ${t.status === "em_andamento" ? "selected" : ""}>Em andamento</option>
                    <option value="resolvido" ${t.status === "resolvido" ? "selected" : ""}>Resolvido</option>
                  </select>
                </label>
                <label class="field">Resposta / nota da equipe
                  <input type="text" name="respostaEquipe" value="${escapeHtml(t.respostaEquipe || "")}" placeholder="Ex.: Equipe substituiu luminária às 15h." />
                </label>
              </div>
              <div class="addon-admin-actions">
                <button type="submit" class="btn-primary btn-sm">Registrar atualização</button>
              </div>
            </form>
          </div>
        `;
      }).join("");
    }

    if (tab === "addons") {
      const addons = state.addons || [];
      if (!addons.length) {
        return `<div class="empty-state">Nenhum módulo registrado no manifesto atual.</div>`;
      }
      const installedRows = addons.map(function (addon) {
        const isServices = addon.id === "informacoes-servicos";
        if (addon.installed) {
          return `
            <div class="addon-admin-row" data-addon-row="${escapeHtml(addon.id)}">
              <div class="addon-admin-info">
                <strong>${escapeHtml(addon.name)} <span class="pill pill-muted">v${escapeHtml(addon.version || "1.0.0")}</span></strong>
                <span>${escapeHtml(addon.description || "Módulo registrado via manifesto.")}</span>
              </div>
              <div class="addon-admin-actions">
                <label class="switch-label">
                  <input type="checkbox" ${isServices ? 'id="chk-addon-services"' : ""} data-addon-toggle="${escapeHtml(addon.id)}" ${addon.enabled ? "checked" : ""} />
                  ${addon.enabled ? "Ativo" : "Desativado"}
                </label>
                <button type="button" class="btn-danger btn-sm" ${isServices ? 'id="btn-delete-services-addon"' : ""} data-addon-remove="${escapeHtml(addon.id)}">Remover módulo</button>
              </div>
            </div>
          `;
        }
        return `
          <div class="empty-state" style="margin-bottom:10px;" data-addon-row="${escapeHtml(addon.id)}">
            <p style="margin-bottom:10px;">O módulo <strong>${escapeHtml(addon.name)}</strong> foi removido da barra lateral.</p>
            <button type="button" class="btn-outline btn-sm" ${isServices ? 'id="btn-reinstall-services-addon"' : ""} data-addon-reinstall="${escapeHtml(addon.id)}">Reinstalar módulo</button>
          </div>
        `;
      }).join("");

      return `
        <p class="doc-muted" style="margin-bottom:12px;">Módulos registrados dinamicamente a partir do manifesto de configuração (${escapeHtml(String((loadedManifestInfo && loadedManifestInfo.version) || ds.PRODUCT_VERSION || "12.0.0"))}). Ao desativar ou remover um módulo, ele sai imediatamente da barra lateral e dos destaques.</p>
        ${installedRows}
      `;
    }

    return `
      <div class="diag-grid">
        <div class="diag-card"><span>Versão / Schema</span><strong>v${escapeHtml(String(ds.PRODUCT_VERSION || "12.0.0"))} · s${ds.SCHEMA_VERSION}</strong></div>
        <div class="diag-card"><span>Ambiente</span><strong>${ds.isDemoMode() || state.demoLoaded ? "Demo local" : "Produção"}</strong></div>
        <div class="diag-card"><span>Chamados</span><strong>${state.tickets.length}</strong></div>
        <div class="diag-card"><span>Próximo protocolo</span><strong>BPM-${state.nextTicketSeq}</strong></div>
      </div>

      <form id="form-tide-update" class="admin-block">
        <div class="admin-block-head">
          <h3>Atualizar leitura da maré</h3>
          <span class="doc-muted">${state.tide.atualizadoEm ? `Última: ${escapeHtml(ds.formatDateTimeBR(state.tide.atualizadoEm))}` : "Sem data"}</span>
        </div>
        <div class="form-grid-2">
          <label class="field">Maré baixa (altura)<input type="text" name="lowHeight" value="${escapeHtml(state.tide.lowHeight)}" required /></label>
          <label class="field">Maré baixa (horário)<input type="text" name="lowTime" value="${escapeHtml(state.tide.lowTime)}" required /></label>
          <label class="field">Maré alta (altura)<input type="text" name="highHeight" value="${escapeHtml(state.tide.highHeight)}" required /></label>
          <label class="field">Maré alta (horário)<input type="text" name="highTime" value="${escapeHtml(state.tide.highTime)}" required /></label>
        </div>
        <div class="form-grid-2">
          <label class="field">Estágio visual
            <select name="stage">
              <option value="calma" ${state.tide.stage === "calma" ? "selected" : ""}>Calma</option>
              <option value="moderada" ${state.tide.stage === "moderada" ? "selected" : ""}>Moderada</option>
              <option value="chuva" ${state.tide.stage === "chuva" ? "selected" : ""}>Chuva</option>
              <option value="tempestade" ${state.tide.stage === "tempestade" ? "selected" : ""}>Tempestade</option>
            </select>
          </label>
          <label class="field">Fonte / referência<input type="text" name="fonte" value="${escapeHtml(state.tide.fonte || "")}" placeholder="Ex.: Tábua de marés local" /></label>
        </div>
        <div><button type="submit" class="btn-primary btn-sm">Salvar maré</button></div>
      </form>

      <div class="admin-block">
        <h3 style="margin-bottom:10px;">Backup e restauração</h3>
        <div class="addon-admin-actions">
          <button type="button" class="btn-outline btn-sm" id="btn-export-backup">Exportar backup JSON</button>
          <label class="btn-outline btn-sm" style="cursor:pointer;">
            Importar backup JSON
            <input type="file" id="input-import-backup" accept=".json,application/json" style="display:none;" />
          </label>
          ${ds.isDemoMode() ? `<button type="button" class="btn-outline btn-sm" id="btn-load-demo">Recarregar dados demo</button>` : ""}
          <button type="button" class="btn-danger btn-sm" id="btn-clear-all-data">Zerar dados (modo limpo)</button>
        </div>
      </div>
    `;
  }

  function bindAdminEvents() {
    const loginForm = document.getElementById("form-admin-login");
    if (loginForm) {
      loginForm.addEventListener("submit", function (e) {
        e.preventDefault();
        const fd = new FormData(e.target);
        const res = ds.validateCredentials(String(fd.get("user") || "").trim(), String(fd.get("pass") || ""));
        const err = document.getElementById("login-error");
        if (res.ok) {
          state.isAdminLoggedIn = true;
          save();
          showToast(res.message, "success");
          renderApp();
        } else {
          err.textContent = res.message;
          err.classList.remove("hidden");
        }
      });
      return;
    }

    enhanceAccessibleTablists();
    document.querySelectorAll("[data-admintab]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.adminTab = btn.dataset.admintab;
        pendingTabTransition = true;
        save({ silent: true });
        renderApp();
      });
    });

    document.querySelectorAll("[data-ubs-quick-status]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const id = btn.dataset.ubsId;
        const st = btn.dataset.ubsQuickStatus;
        const existing = state.servicesData.saudeUnidades.find(function (u) { return u.id === id; });
        if (!existing) return;
        if (st === "em_outro_ponto" && !existing.localAlternativo.trim()) {
          showToast("Informe o local alternativo abaixo antes de marcar 'Em outro ponto'.", "warn");
          const form = Array.from(document.querySelectorAll(".form-ubs-edit")).find(function (f) {
            return f.dataset.ubsId === id;
          });
          const inp = form ? form.querySelector('input[name="localAlternativo"]') : null;
          if (inp) inp.focus();
          return;
        }
        const tx = commitStateMutation(function (draft) {
          const target = draft.servicesData.saudeUnidades.find(function (u) { return u.id === id; });
          if (!target) return;
          target.status = st;
          target.atualizadoEm = new Date().toISOString();
        });
        if (!tx.ok) return;
        showToast(`${existing.nome}: status atualizado para ${HEALTH_STATUS_META[st].label}.`, "success");
        renderApp();
      });
    });

    document.querySelectorAll(".form-ubs-edit").forEach(function (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        const id = form.dataset.ubsId;
        const existing = state.servicesData.saudeUnidades.find(function (u) { return u.id === id; });
        if (!existing) return;
        const fd = new FormData(form);
        const alt = String(fd.get("localAlternativo") || "").trim();
        const err = form.querySelector(".ubs-err");
        if (existing.status === "em_outro_ponto" && alt.length < 3) {
          err.textContent = "O local alternativo é obrigatório quando a unidade está em outro ponto.";
          err.classList.remove("hidden");
          return;
        }
        err.classList.add("hidden");
        const tx = commitStateMutation(function (draft) {
          const target = draft.servicesData.saudeUnidades.find(function (u) { return u.id === id; });
          if (!target) return;
          target.horario = String(fd.get("horario") || "").trim();
          target.validoAte = String(fd.get("validoAte") || "").trim();
          target.localAlternativo = alt;
          target.observacao = String(fd.get("observacao") || "").trim();
          target.atualizadoEm = new Date().toISOString();
        });
        if (!tx.ok) return;
        showToast("Informações da unidade salvas.", "success");
        renderApp();
      });
    });

    document.querySelectorAll(".btn-del-ubs").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const id = btn.dataset.ubsId;
        openConfirm("Remover unidade", "Deseja remover esta unidade de saúde da lista?", "Remover", function () {
          const tx = commitStateMutation(function (draft) {
            draft.servicesData.saudeUnidades = draft.servicesData.saudeUnidades.filter(function (u) { return u.id !== id; });
          });
          if (!tx.ok) return;
          showToast("Unidade removida.", "info");
          renderApp();
        }, btn);
      });
    });

    const newUbsForm = document.getElementById("form-new-ubs");
    if (newUbsForm) {
      newUbsForm.addEventListener("submit", function (e) {
        e.preventDefault();
        const fd = new FormData(e.target);
        const nome = String(fd.get("nome") || "").trim();
        const setor = String(fd.get("setor") || "").trim();
        const status = String(fd.get("status") || "aberto");
        const localAlternativo = String(fd.get("localAlternativo") || "").trim();
        const err = document.getElementById("err-new-ubs");
        if (nome.length < 3 || setor.length < 2) {
          err.textContent = "Preencha nome e setor da unidade.";
          err.classList.remove("hidden");
          return;
        }
        if (status === "em_outro_ponto" && localAlternativo.length < 3) {
          err.textContent = "Informe o local alternativo para unidades em outro ponto.";
          err.classList.remove("hidden");
          return;
        }
        err.classList.add("hidden");
        const tx = commitStateMutation(function (draft) {
          draft.servicesData.saudeUnidades.unshift({
            id: `ubs-${Date.now()}`,
            nome,
            setor,
            status,
            horario: String(fd.get("horario") || "").trim(),
            localAlternativo,
            observacao: String(fd.get("observacao") || "").trim(),
            validoAte: "",
            atualizadoEm: new Date().toISOString()
          });
        });
        if (!tx.ok) return;
        showToast("Unidade de saúde cadastrada.", "success");
        renderApp();
      });
    }

    const newAcaoForm = document.getElementById("form-new-acao");
    if (newAcaoForm) {
      newAcaoForm.addEventListener("submit", function (e) {
        e.preventDefault();
        const fd = new FormData(e.target);
        const titulo = String(fd.get("titulo") || "").trim();
        const data = String(fd.get("data") || "").trim();
        const horario = String(fd.get("horario") || "").trim();
        const local = String(fd.get("local") || "").trim();
        const err = document.getElementById("err-new-acao");
        if (titulo.length < 3 || !data || !horario || !local) {
          err.textContent = "Preencha título, data, horário e local.";
          err.classList.remove("hidden");
          return;
        }
        err.classList.add("hidden");
        const tx = commitStateMutation(function (draft) {
          draft.servicesData.acoesComunitarias.unshift({
            id: `acao-${Date.now()}`,
            titulo,
            data,
            horario,
            local,
            publico: String(fd.get("publico") || "").trim(),
            levar: String(fd.get("levar") || "").trim(),
            validoAte: data,
            atualizadoEm: new Date().toISOString()
          });
        });
        if (!tx.ok) return;
        showToast("Ação comunitária publicada.", "success");
        renderApp();
      });
    }

    document.querySelectorAll(".btn-del-acao").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const id = btn.dataset.id;
        const tx = commitStateMutation(function (draft) {
          draft.servicesData.acoesComunitarias = draft.servicesData.acoesComunitarias.filter(function (a) { return a.id !== id; });
        });
        if (!tx.ok) return;
        showToast("Ação removida.", "info");
        renderApp();
      });
    });

    const newEvtForm = document.getElementById("form-new-evt");
    if (newEvtForm) {
      newEvtForm.addEventListener("submit", function (e) {
        e.preventDefault();
        const fd = new FormData(e.target);
        const titulo = String(fd.get("titulo") || "").trim();
        const data = String(fd.get("data") || "").trim();
        const horario = String(fd.get("horario") || "").trim();
        const local = String(fd.get("local") || "").trim();
        const err = document.getElementById("err-new-evt");
        if (titulo.length < 3 || !data || !horario || !local) {
          err.textContent = "Preencha título, data, horário e local.";
          err.classList.remove("hidden");
          return;
        }
        err.classList.add("hidden");
        const tx = commitStateMutation(function (draft) {
          draft.servicesData.eventosPrefeitura.unshift({
            id: `evt-${Date.now()}`,
            categoria: String(fd.get("categoria") || "Evento"),
            titulo,
            data,
            horario,
            local,
            descricao: String(fd.get("descricao") || "").trim(),
            validoAte: data,
            atualizadoEm: new Date().toISOString()
          });
        });
        if (!tx.ok) return;
        showToast("Evento publicado.", "success");
        renderApp();
      });
    }

    document.querySelectorAll(".btn-del-evt").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const id = btn.dataset.id;
        const tx = commitStateMutation(function (draft) {
          draft.servicesData.eventosPrefeitura = draft.servicesData.eventosPrefeitura.filter(function (ev) { return ev.id !== id; });
        });
        if (!tx.ok) return;
        showToast("Evento removido.", "info");
        renderApp();
      });
    });

    const newColetaForm = document.getElementById("form-new-coleta");
    if (newColetaForm) {
      newColetaForm.addEventListener("submit", function (e) {
        e.preventDefault();
        const fd = new FormData(e.target);
        const setor = String(fd.get("setor") || "").trim();
        const diasHorario = String(fd.get("diasHorario") || "").trim();
        if (!setor || !diasHorario) {
          showToast("Informe o setor e os dias/horários da coleta.", "warn");
          return;
        }
        const tx = commitStateMutation(function (draft) {
          draft.servicesData.coletaLixo.push({ id: `col-${Date.now()}`, setor, diasHorario });
        });
        if (!tx.ok) return;
        showToast("Rota de coleta adicionada.", "success");
        renderApp();
      });
    }

    document.querySelectorAll(".btn-del-coleta").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const id = btn.dataset.id;
        const tx = commitStateMutation(function (draft) {
          draft.servicesData.coletaLixo = draft.servicesData.coletaLixo.filter(function (c) { return c.id !== id; });
        });
        if (!tx.ok) return;
        showToast("Rota removida.", "info");
        renderApp();
      });
    });

    const newAtendimentoForm = document.getElementById("form-new-atendimento");
    if (newAtendimentoForm) {
      newAtendimentoForm.addEventListener("submit", function (e) {
        e.preventDefault();
        const fd = new FormData(e.target);
        const orgao = String(fd.get("orgao") || "").trim();
        const horario = String(fd.get("horario") || "").trim();
        const err = document.getElementById("err-new-atendimento");
        if (orgao.length < 2 || horario.length < 3) {
          if (err) {
            err.textContent = "Informe o órgão e o horário de atendimento.";
            err.classList.remove("hidden");
          }
          return;
        }
        if (err) err.classList.add("hidden");
        const tx = commitStateMutation(function (draft) {
          draft.servicesData.atendimentos.push({
            id: `atd-${Date.now()}`,
            orgao,
            horario,
            observacao: String(fd.get("observacao") || "").trim()
          });
        });
        if (!tx.ok) return;
        showToast("Atendimento presencial adicionado.", "success");
        renderApp();
      });
    }

    document.querySelectorAll(".btn-del-atendimento").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const id = btn.dataset.id;
        const tx = commitStateMutation(function (draft) {
          draft.servicesData.atendimentos = draft.servicesData.atendimentos.filter(function (a) { return a.id !== id; });
        });
        if (!tx.ok) return;
        showToast("Atendimento removido.", "info");
        renderApp();
      });
    });

    const newContatoForm = document.getElementById("form-new-contato");
    if (newContatoForm) {
      newContatoForm.addEventListener("submit", function (e) {
        e.preventDefault();
        const fd = new FormData(e.target);
        const nome = String(fd.get("nome") || "").trim();
        const telefone = String(fd.get("telefone") || "").trim();
        const oficial = Boolean(fd.get("oficial"));
        const err = document.getElementById("err-new-contato");
        if (!nome) {
          if (err) {
            err.textContent = "Informe o nome do órgão ou serviço.";
            err.classList.remove("hidden");
          }
          return;
        }
        if (oficial && !cleanPhone(telefone)) {
          if (err) {
            err.textContent = "Para marcar como número oficial, informe um telefone válido (ex.: (83) 3296-0000).";
            err.classList.remove("hidden");
          }
          return;
        }
        if (err) err.classList.add("hidden");
        const tx = commitStateMutation(function (draft) {
          draft.servicesData.contatos.push({
            id: `cnt-${Date.now()}`,
            nome,
            telefone,
            observacao: String(fd.get("observacao") || "").trim(),
            oficial
          });
        });
        if (!tx.ok) return;
        showToast("Contato adicionado.", "success");
        renderApp();
      });
    }

    document.querySelectorAll(".btn-del-contato").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const id = btn.dataset.id;
        const tx = commitStateMutation(function (draft) {
          draft.servicesData.contatos = draft.servicesData.contatos.filter(function (c) { return c.id !== id; });
        });
        if (!tx.ok) return;
        showToast("Contato removido.", "info");
        renderApp();
      });
    });

    const annForm = document.getElementById("form-new-announcement");
    if (annForm) {
      annForm.addEventListener("submit", function (e) {
        e.preventDefault();
        const fd = new FormData(e.target);
        const titulo = String(fd.get("titulo") || "").trim();
        const descricao = String(fd.get("descricao") || "").trim();
        const validoAte = String(fd.get("validoAte") || "").trim();
        const err = document.getElementById("err-new-ann");
        if (titulo.length < 4 || descricao.length < 6) {
          err.textContent = "Informe um título (mín. 4 caracteres) e uma mensagem (mín. 6 caracteres).";
          err.classList.remove("hidden");
          return;
        }
        if (validoAte && ds.isDateBeforeToday(validoAte)) {
          err.textContent = "A data de validade não pode ser anterior a hoje.";
          err.classList.remove("hidden");
          return;
        }
        err.classList.add("hidden");
        const tx = commitStateMutation(function (draft) {
          const now = new Date().toISOString();
          draft.announcements.unshift({
            id: `ann-${Date.now()}`,
            tipo: String(fd.get("tipo")),
            titulo,
            descricao,
            urgente: Boolean(fd.get("urgente")),
            validoAte,
            criadoEm: now,
            atualizadoEm: now
          });
        });
        if (!tx.ok) return;
        showToast("Anúncio publicado.", "success");
        renderApp();
      });
    }

    document.querySelectorAll(".del-announcement").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const id = btn.dataset.annId;
        const tx = commitStateMutation(function (draft) {
          draft.announcements = draft.announcements.filter(function (a) { return a.id !== id; });
        });
        if (!tx.ok) return;
        showToast("Anúncio removido.", "info");
        renderApp();
      });
    });

    document.querySelectorAll(".form-ticket-update").forEach(function (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        const id = form.dataset.ticketId;
        const existing = state.tickets.find(function (item) { return item.id === id; });
        if (!existing) return;
        const fd = new FormData(form);
        const rawStatus = String(fd.get("status") || "aberto");
        const newStatus = Object.prototype.hasOwnProperty.call(TICKET_STATUS_META, rawStatus) ? rawStatus : "aberto";
        const note = String(fd.get("respostaEquipe") || "").trim();
        const tx = commitStateMutation(function (draft) {
          const t = draft.tickets.find(function (item) { return item.id === id; });
          if (!t) return;
          const now = new Date().toISOString();
          t.status = newStatus;
          t.respostaEquipe = note;
          t.atualizadoEm = now;
          if (!Array.isArray(t.historico)) t.historico = [];
          t.historico.push({
            status: newStatus,
            em: now,
            nota: note || `Status alterado para ${TICKET_STATUS_META[newStatus].label}.`
          });
        });
        if (!tx.ok) return;
        showToast(`${existing.id} atualizado com sucesso.`, "success");
        renderApp();
      });
    });

    document.querySelectorAll("[data-addon-toggle]").forEach(function (chk) {
      chk.addEventListener("change", function (e) {
        const addonId = chk.dataset.addonToggle;
        const nextChecked = Boolean(e.target.checked);
        const tx = commitStateMutation(function (draft) {
          const addon = (draft.addons || []).find(function (a) { return a.id === addonId; });
          if (!addon) return;
          addon.enabled = nextChecked;
          if (!addon.enabled && draft.activeRoute === `addon:${addonId}`) {
            draft.activeRoute = "home";
          }
        });
        if (!tx.ok) {
          e.target.checked = !nextChecked;
          return;
        }
        showToast(nextChecked ? "Módulo ativado na barra lateral." : "Módulo desativado da barra lateral.", "info");
        renderApp();
      });
    });

    document.querySelectorAll("[data-addon-remove]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const addonId = btn.dataset.addonRemove;
        const addonObj = getAddonById(addonId);
        const addonTitle = addonObj ? addonObj.name : addonId;
        openConfirm(
          `Remover módulo ${addonTitle}`,
          "O módulo sairá da barra lateral e dos destaques da tela Início. Os registros só serão apagados se você zerar os dados.",
          "Remover módulo",
          function () {
            const tx = commitStateMutation(function (draft) {
              const addon = (draft.addons || []).find(function (a) { return a.id === addonId; });
              if (addon) {
                addon.installed = false;
                addon.enabled = false;
              }
              if (draft.activeRoute === `addon:${addonId}`) {
                draft.activeRoute = "home";
              }
              draft.adminTab = "addons";
            });
            if (!tx.ok) return;
            showToast("Módulo removido da navegação.", "info");
            renderApp();
          },
          btn
        );
      });
    });

    document.querySelectorAll("[data-addon-reinstall]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const addonId = btn.dataset.addonReinstall;
        const addonObj = getAddonById(addonId);
        const addonTitle = addonObj ? addonObj.name : addonId;
        const tx = commitStateMutation(function (draft) {
          const addon = (draft.addons || []).find(function (a) { return a.id === addonId; });
          if (addon) {
            addon.installed = true;
            addon.enabled = true;
          }
        });
        if (!tx.ok) return;
        showToast(`Módulo ${addonTitle} reativado.`, "success");
        renderApp();
      });
    });

    const tideForm = document.getElementById("form-tide-update");
    if (tideForm) {
      tideForm.addEventListener("submit", function (e) {
        e.preventDefault();
        const fd = new FormData(e.target);
        const tx = commitStateMutation(function (draft) {
          draft.tide = {
            lowHeight: String(fd.get("lowHeight") || "—").trim(),
            lowTime: String(fd.get("lowTime") || "—").trim(),
            highHeight: String(fd.get("highHeight") || "—").trim(),
            highTime: String(fd.get("highTime") || "—").trim(),
            stage: String(fd.get("stage") || "calma"),
            fonte: String(fd.get("fonte") || "").trim(),
            atualizadoEm: new Date().toISOString()
          };
        });
        if (!tx.ok) return;
        showToast("Leitura da maré atualizada.", "success");
        renderApp();
      });
    }

    const exportBtn = document.getElementById("btn-export-backup");
    if (exportBtn) {
      exportBtn.addEventListener("click", function () {
        const json = ds.exportBackup(state);
        downloadJsonFile(`bpm-backup-${ds.getTodayISO()}.json`, json);
        showToast("Backup JSON exportado.", "success");
      });
    }

    const importInput = document.getElementById("input-import-backup");
    if (importInput) {
      importInput.addEventListener("change", function (e) {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        if (file.size > 5 * 1024 * 1024) {
          showToast("O arquivo excede o limite de 5 MB.", "error");
          e.target.value = "";
          return;
        }
        const reader = new FileReader();
        reader.onload = function () {
          const backupText = String(reader.result || "");
          const validation = ds.validateBackup(backupText);
          if (!validation.ok) {
            showToast(validation.message, "error");
            return;
          }
          openConfirm("Restaurar backup", "O backup validado substituirá todos os dados locais atuais. Deseja continuar?", "Restaurar backup", function () {
            const result = ds.importBackup(backupText);
            if (!result.ok) {
              showToast(result.message, "error");
              return;
            }
            state = result.state;
            if (loadedManifestInfo && typeof ds.syncAddonsWithManifest === "function") {
              state.addons = ds.syncAddonsWithManifest(state.addons, loadedManifestInfo);
            }
            state.isAdminLoggedIn = true;
            state.adminTab = "dados";
            const restoredSort = ds.safeGetItem(TICKET_SORT_KEY);
            ticketSort = restoredSort === "popularity" ? "popularity" : "recent";
            showToast(result.message, "success");
            renderApp();
          }, importInput);
        };
        reader.onerror = function () { showToast("Não foi possível ler o arquivo selecionado.", "error"); };
        reader.readAsText(file);
        e.target.value = "";
      });
    }

    const loadDemoBtn = document.getElementById("btn-load-demo");
    if (loadDemoBtn) {
      loadDemoBtn.addEventListener("click", function () {
        openConfirm("Recarregar dados demo", "Isso substituirá os dados locais atuais pelos exemplos de demonstração.", "Recarregar demo", function () {
          const resetRes = ds.tryResetState(true);
          if (!resetRes.ok) {
            showToast(resetRes.message, "error");
            return;
          }
          state = resetRes.state;
          if (loadedManifestInfo && typeof ds.syncAddonsWithManifest === "function") {
            state.addons = ds.syncAddonsWithManifest(state.addons, loadedManifestInfo);
          }
          state.isAdminLoggedIn = true;
          state.adminTab = "dados";
          save({ silent: true });
          showToast("Dados de demonstração recarregados.", "success");
          renderApp();
        }, loadDemoBtn);
      });
    }

    const clearAllBtn = document.getElementById("btn-clear-all-data");
    if (clearAllBtn) {
      clearAllBtn.addEventListener("click", function () {
        openConfirm("Zerar todos os dados", "Remove todos os chamados, anúncios e registros locais, iniciando em modo limpo de produção.", "Zerar tudo", function () {
          const resetRes = ds.tryResetState(false);
          if (!resetRes.ok) {
            showToast(resetRes.message, "error");
            return;
          }
          state = resetRes.state;
          if (loadedManifestInfo && typeof ds.syncAddonsWithManifest === "function") {
            state.addons = ds.syncAddonsWithManifest(state.addons, loadedManifestInfo);
          }
          state.isAdminLoggedIn = true;
          state.adminTab = "dados";
          save({ silent: true });
          showToast("Base local limpa.", "info");
          renderApp();
        }, clearAllBtn);
      });
    }
  }

  function enhanceAccessibleTablists() {
    document.querySelectorAll('[role="tablist"]').forEach(function (tablist, listIdx) {
      const tabs = Array.from(tablist.querySelectorAll('[role="tab"]'));
      if (!tabs.length) return;

      const parentSection = tablist.parentElement;
      const panel = parentSection ? parentSection.querySelector('[role="tabpanel"]') : null;
      let activeTabId = null;

      tabs.forEach(function (tab, tabIdx) {
        const key = tab.dataset.srvTab || tab.dataset.admintab || `tab-${listIdx}-${tabIdx}`;
        const tabId = `bpm-tab-${key}`;
        const panelId = `bpm-panel-${listIdx}`;
        tab.id = tabId;
        const isSelected = tab.getAttribute("aria-selected") === "true";
        tab.setAttribute("tabindex", isSelected ? "0" : "-1");
        if (panel) {
          tab.setAttribute("aria-controls", panelId);
          if (isSelected) activeTabId = tabId;
        }
      });

      if (panel) {
        panel.id = `bpm-panel-${listIdx}`;
        panel.setAttribute("tabindex", "0");
        if (activeTabId) panel.setAttribute("aria-labelledby", activeTabId);
      }

      if (tablist.dataset.bpmTabsBound === "true") return;
      tablist.dataset.bpmTabsBound = "true";

      tablist.addEventListener("keydown", function (event) {
        const currentTabs = Array.from(tablist.querySelectorAll('[role="tab"]'));
        const currentIndex = currentTabs.indexOf(document.activeElement);
        if (currentIndex === -1) return;

        let targetIndex = -1;
        if (event.key === "ArrowRight") {
          targetIndex = (currentIndex + 1) % currentTabs.length;
        } else if (event.key === "ArrowLeft") {
          targetIndex = (currentIndex - 1 + currentTabs.length) % currentTabs.length;
        } else if (event.key === "Home") {
          targetIndex = 0;
        } else if (event.key === "End") {
          targetIndex = currentTabs.length - 1;
        } else {
          return;
        }

        event.preventDefault();
        const target = currentTabs[targetIndex];
        target.focus();
        target.click();
        const selector = target.dataset.srvTab
          ? '[data-srv-tab="' + target.dataset.srvTab + '"]'
          : target.dataset.admintab
            ? '[data-admintab="' + target.dataset.admintab + '"]'
            : null;
        if (selector) {
          requestAnimationFrame(function () {
            const refreshed = document.querySelector(selector);
            if (refreshed) refreshed.focus();
          });
        }
      });
    });
  }

  function renderApp() {
    tideCtrl.stop();
    applyPreferences();
    applySidebarState();
    renderSidebar();
    renderMobileBottomNav();
    renderEmergencyFooter();

    const container = document.getElementById("view-container");
    const titleEl = document.getElementById("page-title");
    const subEl = document.getElementById("page-subtitle");

    if (state.demoLoaded && !ds.isDemoMode() && !allowStaleDemoDataForSession) {
      titleEl.textContent = "Revisar dados locais";
      subEl.textContent = "O armazenamento deste navegador foi iniciado em modo de demonstração";
      container.innerHTML = `
        <section class="panel-surface admin-login-box" role="alert">
          <div class="doc-kicker">Revisão necessária</div>
          <h2 class="doc-heading">Há dados de demonstração neste navegador</h2>
          <p class="service-detail">O arquivo de demonstração foi removido, mas o navegador ainda guarda os registros que foram carregados antes. Eles podem conter exemplos fictícios ou edições locais. Por segurança, o BPM não os exibe automaticamente neste modo.</p>
          <div class="modal-actions">
            <button type="button" class="btn-outline" id="btn-export-stale-demo">Exportar cópia JSON</button>
            <button type="button" class="btn-danger" id="btn-clear-stale-demo">Limpar dados locais</button>
            <button type="button" class="btn-primary" id="btn-continue-stale-demo">Continuar mesmo assim</button>
          </div>
        </section>
      `;
      document.getElementById("btn-export-stale-demo").addEventListener("click", function () {
        downloadJsonFile(`bpm-backup-local-${ds.getTodayISO()}.json`, ds.exportBackup(state));
        showToast("Cópia dos dados locais exportada.", "success");
      });
      document.getElementById("btn-clear-stale-demo").addEventListener("click", function (e) {
        openConfirm("Limpar dados locais antigos", "Isso apagará os dados locais deste navegador e iniciará uma base limpa com telefones nacionais de emergência. Exporte uma cópia antes se precisar preservá-los.", "Limpar dados", function () {
          const resetRes = ds.tryResetState(false);
          if (!resetRes.ok) {
            showToast(resetRes.message, "error");
            return;
          }
          state = resetRes.state;
          allowStaleDemoDataForSession = false;
          showToast("Dados locais removidos. O BPM iniciou em modo limpo.", "success");
          renderApp();
        }, e.currentTarget);
      });
      document.getElementById("btn-continue-stale-demo").addEventListener("click", function () {
        allowStaleDemoDataForSession = true;
        renderApp();
      });
      return;
    }

    const shouldAnimateRoute = pendingRouteTransition && state.prefs.smoothScroll !== false;
    const shouldAnimateTab = pendingTabTransition && state.prefs.smoothScroll !== false;
    pendingRouteTransition = false;
    pendingTabTransition = false;

    container.classList.remove("is-entering");
    if (shouldAnimateRoute) {
      void container.offsetWidth;
      container.classList.add("is-entering");
    }

    function updateTideStageInPlace(nextStage) {
      const stageObj = TIDE_STAGES[nextStage] || TIDE_STAGES.calma;
      const tideCard = document.querySelector(".tide-feature");
      const tideLayer = document.querySelector(".tide-bg-layer");
      const badge = document.querySelector(".tide-level-badge");
      const stageKeys = Object.keys(TIDE_STAGES);

      if (tideCard) {
        stageKeys.forEach(function (k) { tideCard.classList.remove(`stage-${k}`); });
        tideCard.classList.add(`stage-${stageObj.id}`);
      }
      if (tideLayer) {
        stageKeys.forEach(function (k) { tideLayer.classList.remove(`stage-${k}`); });
        tideLayer.classList.add(`stage-${stageObj.id}`);
      }
      if (badge) {
        stageKeys.forEach(function (k) { badge.classList.remove(k); });
        badge.classList.add(stageObj.id);
        const hasReading = Boolean(state.tide && state.tide.atualizadoEm);
        badge.textContent = hasReading ? `Informado: ${stageObj.label}` : "Sem leitura cadastrada";
      }
      document.querySelectorAll("[data-tide-stage]").forEach(function (btn) {
        const isCurrent = btn.dataset.tideStage === stageObj.id;
        btn.classList.toggle("active", isCurrent);
        btn.setAttribute("aria-pressed", String(isCurrent));
      });
      if (state.prefs.tideAnimation !== false && typeof tideCtrl.refreshStage === "function") {
        tideCtrl.refreshStage();
      } else if (typeof tideCtrl.renderStatic === "function") {
        tideCtrl.renderStatic(document.getElementById("tide-canvas"), getTideStage);
      }
    }

    if (state.activeRoute === "home") {
      titleEl.textContent = "Início";
      subEl.textContent = "Maré, serviços públicos, água e energia e chamados resolvidos";
      container.innerHTML = renderHome();

      document.querySelectorAll("[data-tide-stage]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          const nextStage = btn.dataset.tideStage;
          const tx = commitStateMutation(function (draft) {
            draft.tide.stage = nextStage;
          });
          if (!tx.ok) return;
          updateTideStageInPlace(nextStage);
          const refreshed = document.querySelector(`[data-tide-stage="${nextStage}"]`);
          if (refreshed) refreshed.focus();
        });
      });

      document.querySelectorAll("[data-quick-srv-tab]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          state.servicesTab = btn.dataset.quickSrvTab;
          navigateTo("addon:informacoes-servicos");
        });
      });

      document.querySelectorAll("[data-quick-route]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          navigateTo(btn.dataset.quickRoute);
        });
      });

      const btnOpenSrv = document.getElementById("btn-home-open-services");
      if (btnOpenSrv) {
        btnOpenSrv.addEventListener("click", function () {
          navigateTo("addon:informacoes-servicos");
        });
      }

      const btnOpenCham = document.getElementById("btn-home-open-chamados");
      if (btnOpenCham) {
        btnOpenCham.addEventListener("click", function () {
          navigateTo("chamados");
        });
      }

      const btnHomeNewChamado = document.getElementById("btn-home-new-chamado");
      if (btnHomeNewChamado) {
        btnHomeNewChamado.addEventListener("click", function () {
          openModal("modal-chamado", btnHomeNewChamado);
        });
      }

      const btnHomeConsultChamados = document.getElementById("btn-home-consult-chamados");
      if (btnHomeConsultChamados) {
        btnHomeConsultChamados.addEventListener("click", function () {
          navigateTo("chamados");
        });
      }

      bindChamadosVoteButtons();

      tideCtrl.start(
        document.getElementById("tide-canvas"),
        document.getElementById("tide-lightning"),
        getTideStage,
        function () { return state.prefs.tideAnimation !== false; }
      );
    } else if (state.activeRoute === "addon:informacoes-servicos") {
      if (!isServicesAddonActive()) {
        state.activeRoute = "home";
        save({ silent: true });
        renderApp();
        return;
      }
      titleEl.textContent = "Informações e Serviços";
      subEl.textContent = "Postos de saúde, ações comunitárias, eventos e contatos";
      container.innerHTML = renderServicesView();

      enhanceAccessibleTablists();
      document.querySelectorAll("[data-srv-tab]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          state.servicesTab = btn.dataset.srvTab;
          pendingTabTransition = true;
          save({ silent: true });
          renderApp();
        });
      });

      document.querySelectorAll("[data-health-filter]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          healthFilter = btn.dataset.healthFilter;
          renderApp();
        });
      });
    } else if (state.activeRoute && state.activeRoute.startsWith("addon:")) {
      const addonId = state.activeRoute.slice(6);
      const customAddon = getAddonById(addonId);
      if (!customAddon || !customAddon.installed || !customAddon.enabled) {
        state.activeRoute = "home";
        save({ silent: true });
        renderApp();
        return;
      }
      titleEl.textContent = customAddon.name;
      subEl.textContent = customAddon.description || "Módulo registrado no manifesto do portal";
      container.innerHTML = `
        <section class="panel-surface">
          <div class="doc-kicker">Módulo · v${escapeHtml(customAddon.version || "1.0.0")}</div>
          <h2 class="doc-heading">${escapeHtml(customAddon.name)}</h2>
          <p class="service-detail">${escapeHtml(customAddon.description || "Módulo registrado dinamicamente via manifesto.")}</p>
          ${Array.isArray(customAddon.tabs) && customAddon.tabs.length
            ? `<div class="filter-row" style="margin-top:14px;">${customAddon.tabs.map(function (t) { return `<span class="pill pill-info">${escapeHtml(t)}</span>`; }).join("")}</div>`
            : ""}
        </section>
      `;
    } else if (state.activeRoute === "chamados") {
      titleEl.textContent = "Chamados";
      subEl.textContent = "Acompanhamento de ocorrências e histórico";
      container.innerHTML = renderChamados();

      const btnNovo = document.getElementById("btn-chamados-novo");
      if (btnNovo) {
        btnNovo.addEventListener("click", function () {
          openModal("modal-chamado", btnNovo);
        });
      }

      document.querySelectorAll("[data-ticket-filter]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          ticketFilter = btn.dataset.ticketFilter;
          renderApp();
        });
      });

      const sortEl = document.getElementById("bpm-chamados-sort");
      if (sortEl) {
        sortEl.addEventListener("change", function () {
          const prevSort = ticketSort;
          const nextSort = sortEl.value === "popularity" ? "popularity" : "recent";
          const sortRes = ds.safeSetItem(TICKET_SORT_KEY, nextSort);
          if (sortRes && sortRes.ok === false) {
            ticketSort = prevSort;
            sortEl.value = prevSort;
            showToast(sortRes.message || "Não foi possível salvar a preferência de ordenação.", "error");
            return;
          }
          ticketSort = nextSort;
          refreshChamadosList();
        });
      }

      bindChamadosVoteButtons();

      const searchEl = document.getElementById("ticket-search");
      if (searchEl) {
        searchEl.addEventListener("input", function () {
          ticketSearch = searchEl.value;
          refreshChamadosList();
        });
      }
    } else if (state.activeRoute === "admin") {
      titleEl.textContent = "Admin";
      subEl.textContent = "Gestão de saúde, serviços, anúncios, chamados e backup";
      container.innerHTML = renderAdmin();
      bindAdminEvents();
    } else {
      state.activeRoute = "home";
      save({ silent: true });
      renderApp();
    }

    if (shouldAnimateTab) {
      const activePanel = container.querySelector('[role="tabpanel"]');
      if (activePanel) {
        activePanel.classList.add("is-tab-entering");
      }
    }
  }

  const scrollTopBtn = document.getElementById("btn-scroll-top");
  if (scrollTopBtn) {
    const syncScrollTopVisibility = function () {
      const y = typeof window.scrollY === "number" ? window.scrollY : 0;
      scrollTopBtn.classList.toggle("visible", y > 280);
    };
    window.addEventListener("scroll", syncScrollTopVisibility, { passive: true });
    scrollTopBtn.addEventListener("click", function () {
      smoothScrollToTop();
    });
    syncScrollTopVisibility();
  }

  document.getElementById("btn-collapse").addEventListener("click", function () {
    const tx = commitStateMutation(function (draft) {
      draft.sidebarCollapsed = !draft.sidebarCollapsed;
    });
    if (!tx.ok) return;
    applySidebarState();
  });

  document.getElementById("btn-mobile-menu").addEventListener("click", function () {
    const sb = document.getElementById("sidebar");
    const open = sb.classList.toggle("mobile-open");
    document.getElementById("mobile-backdrop").classList.toggle("hidden", !open);
    document.getElementById("btn-mobile-menu").setAttribute("aria-expanded", String(open));
    sb.inert = !open && Boolean(window.matchMedia && window.matchMedia("(max-width: 760px)").matches);
    if (open) {
      const firstItem = sb.querySelector(".nav-item");
      if (firstItem) firstItem.focus();
    } else {
      document.getElementById("btn-mobile-menu").focus();
    }
  });

  window.addEventListener("resize", function () {
    const sidebar = document.getElementById("sidebar");
    if (window.matchMedia && !window.matchMedia("(max-width: 760px)").matches) sidebar.inert = false;
    else if (!sidebar.classList.contains("mobile-open")) sidebar.inert = true;
  });

  if (window.matchMedia && window.matchMedia("(max-width: 760px)").matches) document.getElementById("sidebar").inert = true;
  document.getElementById("mobile-backdrop").addEventListener("click", closeMobileSidebar);

  document.getElementById("btn-open-chamado").addEventListener("click", function (e) {
    openModal("modal-chamado", e.currentTarget);
  });

  document.getElementById("btn-open-personalizar").addEventListener("click", function (e) {
    applyPreferences();
    openModal("modal-personalizar", e.currentTarget);
  });

  document.getElementById("btn-confirm-action").addEventListener("click", function () {
    const cb = confirmCallback;
    closeModal("modal-confirm");
    if (typeof cb === "function") cb();
  });

  document.querySelectorAll("[data-close]").forEach(function (el) {
    el.addEventListener("click", function () {
      closeModal(el.dataset.close);
    });
  });

  document.addEventListener("keydown", function (e) {
    const modals = ["modal-confirm", "modal-personalizar", "modal-chamado"];
    const activeModal = modals.map(function (id) { return document.getElementById(id); }).find(function (modal) { return modal && !modal.classList.contains("hidden"); });
    if (e.key === "Tab" && activeModal) {
      const focusable = Array.from(activeModal.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'))
        .filter(function (item) { return item.getClientRects().length > 0; });
      if (!focusable.length) {
        e.preventDefault();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && (document.activeElement === first || !activeModal.contains(document.activeElement))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (document.activeElement === last || !activeModal.contains(document.activeElement))) {
        e.preventDefault();
        first.focus();
      }
      return;
    }
    if (e.key !== "Escape") return;
    for (const id of modals) {
      const m = document.getElementById(id);
      if (m && !m.classList.contains("hidden")) {
        closeModal(id);
        return;
      }
    }
    closeMobileSidebar();
  });

  document.querySelectorAll("[data-pref-tide-anim]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      const nextAnim = btn.dataset.prefTideAnim === "true";
      const tx = commitStateMutation(function (draft) {
        draft.prefs.tideAnimation = nextAnim;
      });
      if (!tx.ok) return;
      applyPreferences();
      if (state.activeRoute === "home") renderApp();
    });
  });

  document.querySelectorAll("[data-pref-smooth-scroll]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      const nextSmooth = btn.dataset.prefSmoothScroll === "true";
      const tx = commitStateMutation(function (draft) {
        draft.prefs.smoothScroll = nextSmooth;
      });
      if (!tx.ok) return;
      applyPreferences();
    });
  });

  document.querySelectorAll("[data-pref-theme]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      const nextTheme = btn.dataset.prefTheme;
      const tx = commitStateMutation(function (draft) {
        draft.prefs.theme = nextTheme;
      });
      if (!tx.ok) return;
      applyPreferences();
    });
  });

  document.querySelectorAll("[data-pref-bg]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      const nextBg = btn.dataset.prefBg;
      const tx = commitStateMutation(function (draft) {
        draft.prefs.bg = nextBg;
      });
      if (!tx.ok) return;
      applyPreferences();
    });
  });

  document.querySelectorAll("[data-pref-accent]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      const nextAccent = btn.dataset.prefAccent;
      const tx = commitStateMutation(function (draft) {
        draft.prefs.accent = nextAccent;
      });
      if (!tx.ok) return;
      applyPreferences();
    });
  });

  const colorPicker = document.getElementById("custom-accent-picker");
  const colorHexLabel = document.getElementById("custom-color-hex");
  if (colorPicker && colorHexLabel) {
    colorPicker.addEventListener("input", function () {
      colorHexLabel.textContent = colorPicker.value;
      colorHexLabel.style.borderColor = colorPicker.value;
    });
  }

  const btnUseCustomColor = document.getElementById("btn-use-custom-color");
  if (btnUseCustomColor && colorPicker) {
    btnUseCustomColor.addEventListener("click", function () {
      const nextColor = colorPicker.value;
      const tx = commitStateMutation(function (draft) {
        draft.prefs.customAccent = nextColor;
        draft.prefs.accent = "custom";
      });
      if (!tx.ok) return;
      applyPreferences();
      showToast("Cor personalizada aplicada com contraste automático.", "success");
    });
  }

  document.querySelectorAll("[data-pref-contrast]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      const nextContrast = btn.dataset.prefContrast;
      const tx = commitStateMutation(function (draft) {
        draft.prefs.contrast = nextContrast;
      });
      if (!tx.ok) return;
      applyPreferences();
    });
  });

  document.getElementById("btn-reset-prefs").addEventListener("click", function () {
    const tx = commitStateMutation(function (draft) {
      draft.prefs = ds.createDefaultPrefs();
    });
    if (!tx.ok) return;
    applyPreferences();
    showToast("Preferências visuais restauradas ao padrão.", "info");
    if (state.activeRoute === "home") renderApp();
  });

  document.getElementById("form-chamado").addEventListener("submit", function (e) {
    e.preventDefault();
    const localInput = document.getElementById("chamado-local");
    const descInput = document.getElementById("chamado-descricao");
    const local = localInput.value.trim();
    const desc = descInput.value.trim();
    let valid = true;

    if (local.length < 3) {
      setFieldError(localInput, "err-chamado-local", "Informe um local ou bairro com pelo menos 3 caracteres.");
      valid = false;
    } else {
      setFieldError(localInput, "err-chamado-local", "");
    }

    if (desc.length < 6) {
      setFieldError(descInput, "err-chamado-descricao", "Descreva o ocorrido com pelo menos 6 caracteres.");
      valid = false;
    } else {
      setFieldError(descInput, "err-chamado-descricao", "");
    }

    if (!valid) return;

    const fd = new FormData(e.target);
    let createdId = "";
    const tx = commitStateMutation(function (draft) {
      const seq = ds.computeNextTicketSeq(draft.tickets, draft.nextTicketSeq);
      const now = new Date().toISOString();
      createdId = `BPM-${seq}`;
      draft.nextTicketSeq = seq + 1;
      draft.tickets.unshift({
        id: createdId,
        categoria: String(fd.get("categoria")),
        local,
        descricao: desc,
        status: "aberto",
        respostaEquipe: "",
        criadoEm: now,
        atualizadoEm: now,
        historico: [{ status: "aberto", em: now, nota: "Chamado registrado pelo cidadão." }]
      });
    });
    if (!tx.ok) return;
    e.target.reset();
    setFieldError(localInput, "err-chamado-local", "");
    setFieldError(descInput, "err-chamado-descricao", "");
    closeModal("modal-chamado");
    showToast(`Chamado ${createdId} registrado com sucesso.`, "success");
    if (state.activeRoute === "chamados" || state.activeRoute === "home" || state.activeRoute === "admin") {
      renderApp();
    }
  });

  renderApp();
  if (typeof ds.loadAddonManifest === "function") {
    ds.loadAddonManifest().then(function (manifestRes) {
      if (!manifestRes || !manifestRes.ok || !manifestRes.manifest) return;
      loadedManifestInfo = manifestRes.manifest;
      const before = JSON.stringify(state.addons);
      const nextAddons = ds.syncAddonsWithManifest(state.addons, manifestRes.manifest);
      if (JSON.stringify(nextAddons) !== before) {
        state.addons = nextAddons;
        save({ silent: true });
        renderApp();
      }
    });
  }
  if (initialLoad.migratedFrom) {
    showToast(`Dados migrados automaticamente de ${initialLoad.migratedFrom} para v${ds.SCHEMA_VERSION}.`, "info");
  }
  if (initialLoad.storageError) {
    showToast(initialLoad.storageError, "warn");
  }
})();
