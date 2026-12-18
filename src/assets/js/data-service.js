(function () {
  const STORAGE_KEY = "bpm_state_v6";
  const LEGACY_KEYS = ["bpm_state_v5", "bpm_state_v4"];
  const TICKET_VOTES_KEY = "bpm_chamados_votes_v10";
  const TICKET_SORT_KEY = "bpm_chamados_sort_v10";
  const SCHEMA_VERSION = 6;

  function safeGetStorage(key) {
    try {
      return { ok: true, value: localStorage.getItem(key) };
    } catch (error) {
      return { ok: false, value: null, error };
    }
  }

  function safeSetStorage(key, value) {
    try {
      localStorage.setItem(key, value);
      return { ok: true };
    } catch (error) {
      const isQuota = Boolean(
        error && (
          error.name === "QuotaExceededError" ||
          error.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
          error.code === 22 ||
          error.code === 1014
        )
      );
      return {
        ok: false,
        quotaExceeded: isQuota,
        error,
        message: isQuota
          ? "Limite de armazenamento local atingido. Exporte um backup e remova registros antigos."
          : "Armazenamento local indisponível neste navegador."
      };
    }
  }

  function safeRemoveStorage(key) {
    try {
      localStorage.removeItem(key);
      return { ok: true };
    } catch (error) {
      return { ok: false, error };
    }
  }

  function prefersReducedMotion() {
    try {
      return Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    } catch (_) {
      return false;
    }
  }

  function createDefaultPrefs() {
    return {
      theme: "claro",
      bg: "costeiro",
      accent: "floresta",
      customAccent: "#146c35",
      contrast: "forte",
      tideAnimation: !prefersReducedMotion(),
      smoothScroll: !prefersReducedMotion()
    };
  }

  function clone(obj) {
    if (typeof structuredClone === "function") {
      return structuredClone(obj);
    }
    return JSON.parse(JSON.stringify(obj));
  }

  function isDemoMode() {
    return Boolean(window.BPM_DEMO_SEED && window.BPM_DEMO_SEED.demoMode);
  }

  function getTodayISO() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function isExpired(validoAte) {
    if (!validoAte || typeof validoAte !== "string") return false;
    const trimmed = validoAte.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return false;
    return trimmed < getTodayISO();
  }

  function isDateBeforeToday(dateStr) {
    if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr.trim())) return false;
    return dateStr.trim() < getTodayISO();
  }

  function isTideStale(iso) {
    if (!iso) return true;
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) return true;
    const diffHours = (Date.now() - parsed.getTime()) / (1000 * 60 * 60);
    return diffHours > 18;
  }

  function formatDateBR(dateStr) {
    if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr || "";
    const parts = dateStr.split("-");
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }

  function formatDateShortBR(dateStr) {
    if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return { day: "--", month: "" };
    const months = ["JAN", "FEV", "MAR", "ABR", "MAI", "JUN", "JUL", "AGO", "SET", "OUT", "NOV", "DEZ"];
    const parts = dateStr.split("-");
    const idx = Math.max(0, Math.min(11, parseInt(parts[1], 10) - 1));
    return { day: parts[2], month: months[idx] };
  }

  function formatDateTimeBR(iso) {
    if (!iso) return "Sem data registrada";
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return "Sem data registrada";
    const now = new Date();
    const sameDay = dt.getFullYear() === now.getFullYear() && dt.getMonth() === now.getMonth() && dt.getDate() === now.getDate();
    const hh = String(dt.getHours()).padStart(2, "0");
    const mm = String(dt.getMinutes()).padStart(2, "0");
    if (sameDay) {
      return `Hoje às ${hh}:${mm}`;
    }
    const dd = String(dt.getDate()).padStart(2, "0");
    const mo = String(dt.getMonth() + 1).padStart(2, "0");
    return `${dd}/${mo}/${dt.getFullYear()} às ${hh}:${mm}`;
  }

  function computeNextTicketSeq(tickets, currentSeq) {
    let maxNum = 100;
    if (Array.isArray(tickets)) {
      for (const t of tickets) {
        const m = String((t && t.id) || "").match(/BPM-(\d+)/i);
        if (m) {
          const n = parseInt(m[1], 10);
          if (!Number.isNaN(n) && n > maxNum) maxNum = n;
        }
      }
    }
    const seq = Number.isInteger(currentSeq) && currentSeq > 100 ? currentSeq : 101;
    return Math.max(seq, maxNum + 1);
  }

  function createEmergencyContacts() {
    return [
      { id: "cnt-1", nome: "SAMU — Urgência médica", telefone: "192", observacao: "Número nacional gratuito 24h.", oficial: true, systemManaged: true },
      { id: "cnt-2", nome: "Defesa Civil", telefone: "199", observacao: "Riscos climáticos, alagamentos e emergências.", oficial: true, systemManaged: true },
      { id: "cnt-3", nome: "Corpo de Bombeiros", telefone: "193", observacao: "Resgate, salvamento e incêndios.", oficial: true, systemManaged: true },
      { id: "cnt-4", nome: "Polícia Militar", telefone: "190", observacao: "Emergências de segurança pública.", oficial: true, systemManaged: true }
    ];
  }

  function createEmptyServicesData() {
    return {
      saudeUnidades: [],
      acoesComunitarias: [],
      eventosPrefeitura: [],
      coletaLixo: [],
      atendimentos: [],
      contatos: createEmergencyContacts()
    };
  }

  function createDefaultAddon(enabled) {
    return {
      id: "informacoes-servicos",
      name: "Informações e Serviços",
      installed: true,
      enabled: enabled !== false,
      description: "Central de postos de saúde com status atualizado, ações comunitárias, eventos da prefeitura, serviços públicos e contatos diretos."
    };
  }

  function createEmptyState() {
    return {
      schemaVersion: SCHEMA_VERSION,
      demoLoaded: false,
      sidebarCollapsed: false,
      activeRoute: "home",
      servicesTab: "saude",
      adminTab: "saude-servicos",
      isAdminLoggedIn: false,
      prefs: createDefaultPrefs(),
      tide: {
        lowHeight: "—",
        lowTime: "—",
        highHeight: "—",
        highTime: "—",
        stage: "calma",
        atualizadoEm: "",
        fonte: "Sem leitura cadastrada"
      },
      announcements: [],
      nextTicketSeq: 101,
      tickets: [],
      addons: [createDefaultAddon(true)],
      servicesData: createEmptyServicesData()
    };
  }

  function createDemoState() {
    const base = createEmptyState();
    if (!isDemoMode()) return base;
    const seed = clone(window.BPM_DEMO_SEED);
    base.demoLoaded = true;
    base.tide = { ...base.tide, ...(seed.tide || {}) };
    base.announcements = Array.isArray(seed.announcements) ? seed.announcements : [];
    base.tickets = Array.isArray(seed.tickets) ? seed.tickets : [];
    base.nextTicketSeq = computeNextTicketSeq(base.tickets, seed.nextTicketSeq);
    base.servicesData = {
      ...createEmptyServicesData(),
      ...(seed.servicesData || {})
    };
    return base;
  }

  function normalizeTicketStatus(status) {
    const allowed = ["aberto", "em_andamento", "resolvido"];
    return allowed.includes(status) ? status : "aberto";
  }

  function normalizeHealthStatus(status) {
    const allowed = ["aberto", "em_outro_ponto", "urgencia", "fechado"];
    return allowed.includes(status) ? status : "aberto";
  }

  function normalizeAddonList(rawAddons) {
    const obsolete = new Set(["addons-map-baia", "telefones-uteis", "guia-praias", "saude-postos"]);
    let unified = null;
    let legacyHealthEnabled = null;

    if (Array.isArray(rawAddons)) {
      for (const a of rawAddons) {
        if (!a || !a.id) continue;
        if (a.id === "informacoes-servicos") {
          unified = {
            id: "informacoes-servicos",
            name: "Informações e Serviços",
            installed: a.installed !== false,
            enabled: a.enabled !== false,
            description: a.description || createDefaultAddon(true).description
          };
        } else if (a.id === "saude-postos") {
          legacyHealthEnabled = a.installed !== false && a.enabled !== false;
        } else if (obsolete.has(a.id)) {
          continue;
        }
      }
    }

    if (!unified) {
      unified = createDefaultAddon(legacyHealthEnabled === null ? true : legacyHealthEnabled);
    }
    return [unified];
  }

  function normalizeState(parsed) {
    const base = createEmptyState();
    const nowIso = new Date().toISOString();
    const p = parsed && typeof parsed === "object" ? parsed : {};
    const validRoutes = new Set(["home", "chamados", "admin", "addon:informacoes-servicos"]);

    const announcements = Array.isArray(p.announcements)
      ? p.announcements.filter(isPlainObject).map((a, idx) => ({
          id: a.id || `ann-mig-${Date.now()}-${idx}`,
          tipo: a.tipo === "Energia" || a.tipo === "Agua" || a.tipo === "Água" ? (a.tipo === "Agua" ? "Água" : a.tipo) : "Água",
          titulo: String(a.titulo || "Aviso sem título"),
          descricao: String(a.descricao || ""),
          urgente: Boolean(a.urgente),
          validoAte: typeof a.validoAte === "string" ? a.validoAte : "",
          criadoEm: a.criadoEm || nowIso,
          atualizadoEm: a.atualizadoEm || a.criadoEm || nowIso
        }))
      : [];

    const tickets = Array.isArray(p.tickets)
      ? p.tickets.filter(isPlainObject).map((t, idx) => {
          const st = normalizeTicketStatus(t.status);
          const created = t.criadoEm || nowIso;
          const updated = t.atualizadoEm || created;
          const rawHist = Array.isArray(t.historico) ? t.historico.filter(isPlainObject) : [];
          const hist = rawHist.length
            ? rawHist.map((h) => ({
                status: normalizeTicketStatus(h.status),
                em: h.em || updated,
                nota: typeof h.nota === "string" ? h.nota : ""
              }))
            : [{ status: st, em: updated, nota: t.respostaEquipe || "Registro migrado." }];
          const item = {
            id: t.id || `BPM-${101 + idx}`,
            categoria: String(t.categoria || "Geral"),
            local: String(t.local || "Não informado"),
            descricao: String(t.descricao || ""),
            status: st,
            respostaEquipe: typeof t.respostaEquipe === "string" ? t.respostaEquipe : "",
            criadoEm: created,
            atualizadoEm: updated,
            historico: hist
          };
          if (t.votos !== undefined && Number.isFinite(Number(t.votos))) {
            item.votos = Math.max(0, Math.floor(Number(t.votos)));
          }
          return item;
        })
      : [];

    const rawSrv = isPlainObject(p.servicesData) ? p.servicesData : {};
    const saudeUnidades = Array.isArray(rawSrv.saudeUnidades)
      ? rawSrv.saudeUnidades.filter(isPlainObject).map((u, idx) => ({
          id: u.id || `ubs-${Date.now()}-${idx}`,
          nome: String(u.nome || "Unidade de Saúde"),
          setor: String(u.setor || ""),
          status: normalizeHealthStatus(u.status),
          horario: String(u.horario || ""),
          localAlternativo: String(u.localAlternativo || ""),
          observacao: String(u.observacao || ""),
          validoAte: typeof u.validoAte === "string" ? u.validoAte : "",
          atualizadoEm: u.atualizadoEm || nowIso
        }))
      : [];

    const acoesComunitarias = Array.isArray(rawSrv.acoesComunitarias)
      ? rawSrv.acoesComunitarias.filter(isPlainObject).map((a, idx) => ({
          id: a.id || `acao-${Date.now()}-${idx}`,
          titulo: String(a.titulo || "Ação comunitária"),
          data: typeof a.data === "string" ? a.data : "",
          horario: String(a.horario || ""),
          local: String(a.local || ""),
          publico: String(a.publico || ""),
          levar: String(a.levar || ""),
          validoAte: typeof a.validoAte === "string" ? a.validoAte : (typeof a.data === "string" ? a.data : ""),
          atualizadoEm: a.atualizadoEm || nowIso
        }))
      : [];

    const eventosPrefeitura = Array.isArray(rawSrv.eventosPrefeitura)
      ? rawSrv.eventosPrefeitura.filter(isPlainObject).map((e, idx) => ({
          id: e.id || `evt-${Date.now()}-${idx}`,
          categoria: String(e.categoria || "Evento"),
          titulo: String(e.titulo || "Evento"),
          data: typeof e.data === "string" ? e.data : "",
          horario: String(e.horario || ""),
          local: String(e.local || ""),
          descricao: String(e.descricao || ""),
          validoAte: typeof e.validoAte === "string" ? e.validoAte : (typeof e.data === "string" ? e.data : ""),
          atualizadoEm: e.atualizadoEm || nowIso
        }))
      : [];

    const rawPrefs = isPlainObject(p.prefs) ? p.prefs : {};
    const defaultPrefs = createDefaultPrefs();
    const validThemes = new Set(["claro", "papel", "noturno"]);
    const validBgs = new Set(["costeiro", "grade", "liso"]);
    const validAccents = new Set(["floresta", "oceano", "ambar", "coral", "indigo", "custom"]);
    const validContrasts = new Set(["forte", "suave"]);
    const prefs = {
      theme: validThemes.has(rawPrefs.theme) ? rawPrefs.theme : defaultPrefs.theme,
      bg: validBgs.has(rawPrefs.bg) ? rawPrefs.bg : defaultPrefs.bg,
      accent: validAccents.has(rawPrefs.accent) ? rawPrefs.accent : defaultPrefs.accent,
      customAccent: typeof rawPrefs.customAccent === "string" && /^#[0-9a-fA-F]{6}$/.test(rawPrefs.customAccent)
        ? rawPrefs.customAccent
        : defaultPrefs.customAccent,
      contrast: validContrasts.has(rawPrefs.contrast) ? rawPrefs.contrast : defaultPrefs.contrast,
      tideAnimation: typeof rawPrefs.tideAnimation === "boolean" ? rawPrefs.tideAnimation : defaultPrefs.tideAnimation,
      smoothScroll: typeof rawPrefs.smoothScroll === "boolean" ? rawPrefs.smoothScroll : defaultPrefs.smoothScroll
    };

    const routeCandidate = typeof p.activeRoute === "string" ? p.activeRoute : "home";
    const safeRoute = validRoutes.has(routeCandidate) ? routeCandidate : "home";

    return {
      schemaVersion: SCHEMA_VERSION,
      demoLoaded: Boolean(p.demoLoaded),
      sidebarCollapsed: Boolean(p.sidebarCollapsed),
      activeRoute: safeRoute,
      servicesTab: ["saude", "acoes", "eventos", "servicos"].includes(p.servicesTab) ? p.servicesTab : "saude",
      adminTab: ["saude-servicos", "anuncios", "chamados", "addons", "dados"].includes(p.adminTab) ? p.adminTab : "saude-servicos",
      // Nunca restaurar sessão administrativa a partir de localStorage ou backup.
      isAdminLoggedIn: false,
      prefs,
      tide: {
        ...base.tide,
        ...(p.tide || {}),
        atualizadoEm: (p.tide && p.tide.atualizadoEm) ? p.tide.atualizadoEm : ""
      },
      announcements,
      tickets,
      nextTicketSeq: computeNextTicketSeq(tickets, p.nextTicketSeq),
      addons: normalizeAddonList(p.addons),
      servicesData: {
        saudeUnidades,
        acoesComunitarias,
        eventosPrefeitura,
        coletaLixo: Array.isArray(rawSrv.coletaLixo) ? rawSrv.coletaLixo.filter(isPlainObject).map(function (item, idx) {
          return { id: String(item.id || `col-${idx + 1}`), setor: String(item.setor || ""), diasHorario: String(item.diasHorario || "") };
        }) : [],
        atendimentos: Array.isArray(rawSrv.atendimentos) ? rawSrv.atendimentos.filter(isPlainObject).map(function (item, idx) {
          return { id: String(item.id || `atd-${idx + 1}`), orgao: String(item.orgao || ""), horario: String(item.horario || ""), observacao: String(item.observacao || "") };
        }) : [],
        contatos: Array.isArray(rawSrv.contatos) ? rawSrv.contatos.filter(isPlainObject).map(function (item, idx) {
          const telefone = String(item.telefone || "");
          const nationalNumber = telefone.replace(/\D/g, "");
          return {
            id: String(item.id || `cnt-${idx + 1}`),
            nome: String(item.nome || "Contato"),
            telefone,
            observacao: String(item.observacao || ""),
            oficial: Boolean(item.oficial),
            systemManaged: Boolean(item.systemManaged) || ["190", "192", "193", "199"].includes(nationalNumber)
          };
        }) : createEmergencyContacts()
      }
    };
  }

  function loadLegacyState() {
    for (const key of LEGACY_KEYS) {
      const readRes = safeGetStorage(key);
      if (!readRes.ok || !readRes.value) continue;
      try {
        const parsed = JSON.parse(readRes.value);
        if (!isPlainObject(parsed)) continue;
        const migrated = normalizeState(parsed);
        if (isDemoMode() && !migrated.servicesData.saudeUnidades.length) {
          const demo = createDemoState();
          migrated.servicesData = demo.servicesData;
          migrated.demoLoaded = true;
        }
        return { migrated, sourceKey: key };
      } catch (_) {
        continue;
      }
    }
    return null;
  }

  function getState() {
    const readRes = safeGetStorage(STORAGE_KEY);
    if (readRes.ok && readRes.value) {
      try {
        return { state: normalizeState(JSON.parse(readRes.value)), migratedFrom: null, storageError: null };
      } catch (_) {
        safeRemoveStorage(STORAGE_KEY);
      }
    }

    const legacy = loadLegacyState();
    if (legacy) {
      const writeRes = saveState(legacy.migrated);
      return {
        state: legacy.migrated,
        migratedFrom: legacy.sourceKey,
        storageError: writeRes.ok ? null : writeRes.message
      };
    }

    const initial = isDemoMode() ? createDemoState() : createEmptyState();
    const writeRes = saveState(initial);
    return {
      state: initial,
      migratedFrom: null,
      storageError: writeRes.ok ? null : writeRes.message
    };
  }

  function saveState(nextState) {
    const payload = {
      ...nextState,
      isAdminLoggedIn: false,
      schemaVersion: SCHEMA_VERSION
    };
    return safeSetStorage(STORAGE_KEY, JSON.stringify(payload));
  }

  function resetState(useDemo) {
    const fresh = useDemo && isDemoMode() ? createDemoState() : createEmptyState();
    safeRemoveStorage(TICKET_VOTES_KEY);
    saveState(fresh);
    return fresh;
  }

  function readStoredVotes() {
    const readRes = safeGetStorage(TICKET_VOTES_KEY);
    if (!readRes.ok || !readRes.value) return {};
    try {
      const parsed = JSON.parse(readRes.value);
      return isPlainObject(parsed) ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  function readStoredSort() {
    const readRes = safeGetStorage(TICKET_SORT_KEY);
    if (readRes.ok && (readRes.value === "recent" || readRes.value === "popularity")) {
      return readRes.value;
    }
    return "recent";
  }

  function exportBackup(currentState) {
    const clean = clone(currentState);
    clean.isAdminLoggedIn = false;
    return JSON.stringify(
      {
        app: "BPM — Baía na Palma da Mão",
        schemaVersion: SCHEMA_VERSION,
        exportedAt: new Date().toISOString(),
        auxiliary: {
          ticketVotes: readStoredVotes(),
          ticketSort: readStoredSort()
        },
        state: clean
      },
      null,
      2
    );
  }

  function isPlainObject(value) {
    return Boolean(value && typeof value === "object" && !Array.isArray(value));
  }

  function normalizeVotesMap(rawVotes) {
    if (!isPlainObject(rawVotes)) return {};
    const out = {};
    Object.keys(rawVotes).forEach(function (key) {
      const entry = rawVotes[key];
      if (!isPlainObject(entry)) return;
      out[String(key)] = {
        count: Math.max(0, Math.floor(Number(entry.count) || 0)),
        userVoted: Boolean(entry.userVoted)
      };
    });
    return out;
  }

  function validateBackup(jsonText) {
    try {
      if (typeof jsonText !== "string" || jsonText.length > 5 * 1024 * 1024) {
        return { ok: false, message: "O backup excede o limite de 5 MB ou não é texto válido." };
      }
      const parsed = JSON.parse(jsonText);
      if (!isPlainObject(parsed)) return { ok: false, message: "Arquivo JSON inválido para backup do BPM." };
      const hasEnvelope = Object.prototype.hasOwnProperty.call(parsed, "state");
      const rawState = hasEnvelope ? parsed.state : parsed;
      const version = Number(hasEnvelope ? parsed.schemaVersion : rawState && rawState.schemaVersion);
      if (hasEnvelope && parsed.app !== "BPM — Baía na Palma da Mão") {
        return { ok: false, message: "Este arquivo não foi identificado como backup do BPM." };
      }
      if (!isPlainObject(rawState) || !Number.isInteger(version) || version < 4 || version > SCHEMA_VERSION) {
        return { ok: false, message: "Backup sem estado válido ou com versão não suportada." };
      }
      const hasCoreSettings = Object.prototype.hasOwnProperty.call(rawState, "prefs")
        && Object.prototype.hasOwnProperty.call(rawState, "tide");
      const hasAppData = ["announcements", "tickets", "addons", "servicesData"].some(function (key) {
        return Object.prototype.hasOwnProperty.call(rawState, key);
      });
      if (!hasCoreSettings || !hasAppData) {
        return { ok: false, message: "O arquivo não contém as seções principais esperadas de um backup BPM." };
      }
      if (rawState.schemaVersion !== undefined && Number(rawState.schemaVersion) > SCHEMA_VERSION) {
        return { ok: false, message: "O backup foi criado por uma versão mais recente do BPM." };
      }
      if (hasEnvelope && rawState.schemaVersion !== undefined && Number(rawState.schemaVersion) !== version) {
        return { ok: false, message: "A versão do estado não corresponde à versão indicada no backup." };
      }
      ["announcements", "tickets", "addons"].forEach(function (key) {
        if (rawState[key] !== undefined && (!Array.isArray(rawState[key]) || rawState[key].some(function (item) { return !isPlainObject(item); }))) {
          throw new Error(`A coleção ${key} contém dados inválidos.`);
        }
      });
      if (rawState.servicesData !== undefined) {
        if (!isPlainObject(rawState.servicesData)) throw new Error("A seção de serviços do backup é inválida.");
        ["saudeUnidades", "acoesComunitarias", "eventosPrefeitura", "coletaLixo", "atendimentos", "contatos"].forEach(function (key) {
          const list = rawState.servicesData[key];
          if (list !== undefined && (!Array.isArray(list) || list.some(function (item) { return !isPlainObject(item); }))) {
            throw new Error(`A lista de serviços ${key} contém dados inválidos.`);
          }
        });
      }
      if (rawState.prefs !== undefined && !isPlainObject(rawState.prefs)) throw new Error("As preferências do backup são inválidas.");
      if (rawState.tide !== undefined && !isPlainObject(rawState.tide)) throw new Error("Os dados de maré do backup são inválidos.");
      if (Array.isArray(rawState.tickets) && rawState.tickets.some(function (ticket) {
        return ticket.historico !== undefined && (!Array.isArray(ticket.historico) || ticket.historico.some(function (entry) { return !isPlainObject(entry); }));
      })) throw new Error("O histórico de chamados do backup é inválido.");

      let auxiliary = null;
      if (hasEnvelope && parsed.auxiliary !== undefined) {
        if (!isPlainObject(parsed.auxiliary)) throw new Error("Os metadados auxiliares do backup são inválidos.");
        if (parsed.auxiliary.ticketVotes !== undefined && !isPlainObject(parsed.auxiliary.ticketVotes)) {
          throw new Error("Os votos de chamados do backup são inválidos.");
        }
        auxiliary = {
          ticketVotes: parsed.auxiliary.ticketVotes !== undefined ? normalizeVotesMap(parsed.auxiliary.ticketVotes) : null,
          ticketSort: parsed.auxiliary.ticketSort === "popularity" || parsed.auxiliary.ticketSort === "recent"
            ? parsed.auxiliary.ticketSort
            : null
        };
      }

      const normalized = normalizeState(rawState);
      normalized.isAdminLoggedIn = false;
      return { ok: true, state: normalized, auxiliary, message: "Backup BPM validado e pronto para restauração." };
    } catch (error) {
      return { ok: false, message: error && error.message && !String(error.message).includes("JSON") ? error.message : "Não foi possível ler o arquivo JSON enviado." };
    }
  }

  function importBackup(jsonText) {
    const validation = validateBackup(jsonText);
    if (!validation.ok) return validation;
    const writeRes = saveState(validation.state);
    if (!writeRes.ok) {
      return {
        ok: false,
        message: writeRes.message || "Não foi possível gravar o backup. Os dados anteriores foram mantidos."
      };
    }
    if (validation.auxiliary && validation.auxiliary.ticketVotes !== null) {
      safeSetStorage(TICKET_VOTES_KEY, JSON.stringify(validation.auxiliary.ticketVotes));
    } else {
      const validIds = new Set(validation.state.tickets.map(function (t) { return String(t.id); }));
      const existingVotes = readStoredVotes();
      const filteredVotes = {};
      Object.keys(existingVotes).forEach(function (id) {
        if (validIds.has(id)) filteredVotes[id] = existingVotes[id];
      });
      if (Object.keys(filteredVotes).length) {
        safeSetStorage(TICKET_VOTES_KEY, JSON.stringify(filteredVotes));
      } else {
        safeRemoveStorage(TICKET_VOTES_KEY);
      }
    }
    if (validation.auxiliary && validation.auxiliary.ticketSort) {
      safeSetStorage(TICKET_SORT_KEY, validation.auxiliary.ticketSort);
    }
    return { ok: true, state: validation.state, message: "Backup restaurado com sucesso." };
  }

  function validateCredentials(user, pass) {
    if (!isDemoMode() || !window.BPM_DEMO_SEED.demoAuth) {
      return {
        ok: false,
        requiresBackend: true,
        message: "Autenticação real requer conexão com o servidor (API do Ciclo 4)."
      };
    }
    const auth = window.BPM_DEMO_SEED.demoAuth;
    if (user === auth.user && pass === auth.pass) {
      return { ok: true, requiresBackend: false, message: "Acesso administrativo liberado." };
    }
    return { ok: false, requiresBackend: false, message: "Usuário ou senha inválidos." };
  }

  window.BPMDataService = {
    STORAGE_KEY,
    TICKET_VOTES_KEY,
    TICKET_SORT_KEY,
    SCHEMA_VERSION,
    clone,
    isDemoMode,
    prefersReducedMotion,
    createDefaultPrefs,
    getTodayISO,
    isExpired,
    isDateBeforeToday,
    isTideStale,
    formatDateBR,
    formatDateShortBR,
    formatDateTimeBR,
    computeNextTicketSeq,
    safeGetItem: function (key) {
      const res = safeGetStorage(key);
      return res.ok ? res.value : null;
    },
    safeSetItem: safeSetStorage,
    safeRemoveItem: safeRemoveStorage,
    getState,
    saveState,
    resetState,
    exportBackup,
    validateBackup,
    importBackup,
    validateCredentials
  };
})();
