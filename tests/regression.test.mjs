import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = process.cwd();
const SEED_JS = fs.readFileSync(path.join(ROOT, "src/data/seed-demo.js"), "utf8");
const DATA_SERVICE_JS = fs.readFileSync(path.join(ROOT, "src/assets/js/data-service.js"), "utf8");
const SEED_JSON = JSON.parse(fs.readFileSync(path.join(ROOT, "src/data/seed-demo.json"), "utf8"));

function createMockStorage(initial = {}, options = {}) {
  const store = new Map(Object.entries(initial));
  return {
    _store: store,
    getItem(key) {
      if (options.throwOnRead) throw new Error("SecurityError: storage blocked");
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      if (options.throwOnWrite) {
        const err = new Error("QuotaExceededError");
        err.name = "QuotaExceededError";
        throw err;
      }
      store.set(key, String(value));
    },
    removeItem(key) {
      if (options.throwOnRemove) throw new Error("SecurityError: remove blocked");
      store.delete(key);
    }
  };
}

function loadDataService({ withSeed = true, storageInitial = {}, storageOptions = {}, reducedMotion = false } = {}) {
  const localStorage = createMockStorage(storageInitial, storageOptions);
  const windowObj = {
    matchMedia: () => ({ matches: reducedMotion })
  };
  const context = {
    window: windowObj,
    localStorage,
    Date,
    Math,
    JSON,
    Number,
    String,
    Boolean,
    Array,
    Object,
    Set,
    Error,
    RegExp,
    parseInt,
    structuredClone
  };
  vm.createContext(context);
  if (withSeed) {
    vm.runInContext(SEED_JS, context);
  }
  vm.runInContext(DATA_SERVICE_JS, context);
  return {
    ds: context.window.BPMDataService,
    seed: context.window.BPM_DEMO_SEED,
    storage: localStorage
  };
}

test("0. seed-demo.js e seed-demo.json são idênticos", () => {
  const { seed } = loadDataService({ withSeed: true });
  assert.deepEqual(JSON.parse(JSON.stringify(seed)), SEED_JSON);
});

test("1. Primeira abertura sem dados salvos e sem seed inicia estado limpo com contatos nacionais", () => {
  const { ds, storage } = loadDataService({ withSeed: false });
  const res = ds.getState();
  assert.equal(res.migratedFrom, null);
  assert.equal(res.state.schemaVersion, 6);
  assert.equal(res.state.demoLoaded, false);
  assert.equal(res.state.tickets.length, 0);
  const phones = Array.from(res.state.servicesData.contatos.map((c) => c.telefone)).sort();
  assert.deepEqual(phones, ["190", "192", "193", "199"]);
  assert.ok(storage.getItem(ds.STORAGE_KEY));
});

test("2. Inicialização com dados demonstrativos carrega seed completo", () => {
  const { ds } = loadDataService({ withSeed: true });
  const res = ds.getState();
  assert.equal(res.state.demoLoaded, true);
  assert.equal(res.state.tickets.length, 4);
  assert.equal(res.state.nextTicketSeq, 105);
  assert.equal(res.state.servicesData.saudeUnidades.length, 4);
});

test("3. Carregamento de estado v6 existente preserva registros e nunca restaura sessão Admin", () => {
  const v6State = {
    schemaVersion: 6,
    demoLoaded: false,
    activeRoute: "chamados",
    isAdminLoggedIn: true,
    prefs: { theme: "papel", bg: "grade", accent: "oceano", contrast: "suave", tideAnimation: false, smoothScroll: false },
    tide: { lowHeight: "0.3 m", lowTime: "10:00", highHeight: "2.2 m", highTime: "16:20", stage: "moderada", atualizadoEm: "2026-12-17T08:00:00Z" },
    announcements: [],
    tickets: [{ id: "BPM-110", categoria: "Água / Rede", local: "Centro", descricao: "Teste", status: "em_andamento", votos: 7 }],
    nextTicketSeq: 111,
    addons: [{ id: "informacoes-servicos", installed: true, enabled: true }],
    servicesData: { saudeUnidades: [], acoesComunitarias: [], eventosPrefeitura: [], coletaLixo: [], atendimentos: [], contatos: [] }
  };
  const { ds } = loadDataService({
    withSeed: true,
    storageInitial: { bpm_state_v6: JSON.stringify(v6State) }
  });
  const res = ds.getState();
  assert.equal(res.state.isAdminLoggedIn, false);
  assert.equal(res.state.prefs.theme, "papel");
  assert.equal(res.state.prefs.contrast, "suave");
  assert.equal(res.state.prefs.smoothScroll, false);
  assert.equal(res.state.tickets[0].votos, 7);
  assert.equal(res.state.nextTicketSeq, 111);
});

test("4. Migração de amostra v5 converte addons obsoletos e preserva chamados", () => {
  const v5State = {
    schemaVersion: 5,
    activeRoute: "home",
    prefs: { theme: "noturno", tideAnimation: true },
    tide: { stage: "chuva" },
    announcements: [{ tipo: "Agua", titulo: "Aviso v5", descricao: "Desc v5" }],
    tickets: [{ id: "BPM-108", categoria: "Via", local: "Orla", descricao: "Buraco", status: "aberto" }],
    addons: [{ id: "saude-postos", installed: true, enabled: false }, { id: "guia-praias", installed: true, enabled: true }],
    servicesData: { saudeUnidades: [{ nome: "UBS Teste", status: "aberto" }] }
  };
  const { ds, storage } = loadDataService({
    withSeed: true,
    storageInitial: { bpm_state_v5: JSON.stringify(v5State) }
  });
  const res = ds.getState();
  assert.equal(res.migratedFrom, "bpm_state_v5");
  assert.equal(res.state.schemaVersion, 6);
  assert.equal(res.state.announcements[0].tipo, "Água");
  assert.equal(res.state.tickets[0].id, "BPM-108");
  assert.equal(res.state.nextTicketSeq, 109);
  assert.equal(res.state.addons.length, 1);
  assert.equal(res.state.addons[0].id, "informacoes-servicos");
  assert.equal(res.state.addons[0].enabled, false);
  assert.ok(storage.getItem("bpm_state_v6"));
});

test("5. Migração de amostra v4 com elementos nulos/incompletos não quebra", () => {
  const v4State = {
    schemaVersion: 4,
    activeRoute: "rota-inexistente",
    prefs: { theme: "invalido" },
    tide: {},
    announcements: [null, { titulo: "Aviso v4" }],
    tickets: [null, { id: "BPM-102", status: "status-desconhecido", historico: [null] }],
    servicesData: { saudeUnidades: [null, { nome: "Posto v4" }] }
  };
  const { ds } = loadDataService({
    withSeed: false,
    storageInitial: { bpm_state_v4: JSON.stringify(v4State) }
  });
  const res = ds.getState();
  assert.equal(res.migratedFrom, "bpm_state_v4");
  assert.equal(res.state.activeRoute, "home");
  assert.equal(res.state.prefs.theme, "claro");
  assert.equal(res.state.announcements.length, 1);
  assert.equal(res.state.tickets.length, 1);
  assert.equal(res.state.tickets[0].status, "aberto");
  assert.equal(res.state.servicesData.saudeUnidades.length, 1);
});

test("6. Recuperação de JSON corrompido no localStorage", () => {
  const { ds, storage } = loadDataService({
    withSeed: true,
    storageInitial: { bpm_state_v6: "{json_quebrado:::" }
  });
  const res = ds.getState();
  assert.equal(res.state.schemaVersion, 6);
  assert.equal(res.state.demoLoaded, true);
  assert.ok(JSON.parse(storage.getItem(ds.STORAGE_KEY)));
});

test("7. Exportação e reimportação de backup válido preserva estado, votos e ordenação", () => {
  const { ds, storage } = loadDataService({ withSeed: true });
  const initial = ds.getState().state;
  storage.setItem(ds.TICKET_VOTES_KEY, JSON.stringify({ "BPM-104": { count: 5, userVoted: true } }));
  storage.setItem(ds.TICKET_SORT_KEY, "popularity");

  const exported = ds.exportBackup(initial);
  const parsedExport = JSON.parse(exported);
  assert.equal(parsedExport.state.isAdminLoggedIn, false);
  assert.equal(parsedExport.auxiliary.ticketSort, "popularity");
  assert.equal(parsedExport.auxiliary.ticketVotes["BPM-104"].count, 5);

  ds.resetState(false);
  assert.equal(storage.getItem(ds.TICKET_VOTES_KEY), null);

  const imported = ds.importBackup(exported);
  assert.equal(imported.ok, true);
  assert.equal(imported.state.tickets.length, 4);
  assert.equal(JSON.parse(storage.getItem(ds.TICKET_VOTES_KEY))["BPM-104"].count, 5);
  assert.equal(storage.getItem(ds.TICKET_SORT_KEY), "popularity");
});

test("8. Rejeição de backups inválidos, acima de 5 MB ou versões não suportadas", () => {
  const { ds } = loadDataService({ withSeed: true });
  assert.equal(ds.validateBackup("nao eh json").ok, false);
  assert.equal(ds.validateBackup("x".repeat(5 * 1024 * 1024 + 1)).ok, false);
  assert.equal(ds.validateBackup(JSON.stringify({ app: "Outro App", schemaVersion: 6, state: {} })).ok, false);
  assert.equal(ds.validateBackup(JSON.stringify({ app: "BPM — Baía na Palma da Mão", schemaVersion: 99, state: { schemaVersion: 99, prefs: {}, tide: {}, tickets: [] } })).ok, false);
  assert.equal(ds.validateBackup(JSON.stringify({ app: "BPM — Baía na Palma da Mão", schemaVersion: 3, state: { schemaVersion: 3, prefs: {}, tide: {}, tickets: [] } })).ok, false);
  assert.equal(ds.validateBackup(JSON.stringify({ app: "BPM — Baía na Palma da Mão", schemaVersion: 6, state: { schemaVersion: 6, prefs: {}, tide: {}, tickets: ["bad"] } })).ok, false);
});

test("9. Falha de gravação (QuotaExceededError) não apaga estado anterior", () => {
  const { ds, storage } = loadDataService({ withSeed: true });
  const current = ds.getState().state;
  const originalRaw = storage.getItem(ds.STORAGE_KEY);
  assert.ok(originalRaw);
  const brokenBackup = ds.exportBackup(current);

  // Simular falha de escrita no próximo setItem
  storage.setItem = () => {
    const err = new Error("QuotaExceededError");
    err.name = "QuotaExceededError";
    throw err;
  };
  const writeRes = ds.saveState(ds.getState().state);
  assert.equal(writeRes.ok, false);
  assert.equal(writeRes.quotaExceeded, true);

  const importRes = ds.importBackup(brokenBackup);
  assert.equal(importRes.ok, false);
  assert.equal(storage.getItem(ds.STORAGE_KEY), originalRaw);
});

test("10. Acesso bloqueado ao localStorage na inicialização não derruba a aplicação", () => {
  const { ds } = loadDataService({
    withSeed: true,
    storageOptions: { throwOnRead: true, throwOnWrite: true, throwOnRemove: true }
  });
  const res = ds.getState();
  assert.equal(res.state.tickets.length, 4);
  assert.ok(res.storageError);
});

test("11. Protocolo sequencial, validade de datas e autenticação demo", () => {
  const { ds } = loadDataService({ withSeed: true });
  const seq = ds.computeNextTicketSeq([{ id: "BPM-104" }, { id: "BPM-120" }], 105);
  assert.equal(seq, 121);
  assert.equal(ds.isExpired("2000-01-01"), true);
  assert.equal(ds.isExpired("2099-12-31"), false);
  assert.equal(ds.validateCredentials("admin", "bpm123").ok, true);
  assert.equal(ds.validateCredentials("admin", "errada").ok, false);

  const prod = loadDataService({ withSeed: false });
  assert.equal(prod.ds.validateCredentials("admin", "bpm123").requiresBackend, true);
});

test("12. Sanitização e segurança: escapeHtml e cleanPhone neutralizam XSS e javascript:", () => {
  const appSource = fs.readFileSync(path.join(ROOT, "src/assets/js/app.js"), "utf8");
  const escapeMatch = appSource.match(/function escapeHtml\(str\)\s*\{[\s\S]*?\n  \}/);
  const phoneMatch = appSource.match(/function cleanPhone\(value\)\s*\{[\s\S]*?\n  \}/);
  assert.ok(escapeMatch && phoneMatch);

  const sandbox = {};
  vm.createContext(sandbox);
  vm.runInContext(escapeMatch[0] + "\n" + phoneMatch[0], sandbox);

  const xss = `<img src=x onerror="alert('xss')">`;
  const escaped = sandbox.escapeHtml(xss);
  assert.equal(escaped.includes("<"), false);
  assert.equal(escaped.includes(">"), false);
  assert.equal(escaped.includes('"'), false);
  assert.equal(escaped.includes("'"), false);

  assert.equal(sandbox.cleanPhone("javascript:alert(1)"), "");
  assert.equal(sandbox.cleanPhone("192"), "192");
  assert.equal(sandbox.cleanPhone("(83) 3296-1234"), "8332961234");
});

test("13. Integridade do HTML, ordem dos scripts, cache-busting v12 e IDs únicos", () => {
  const html = fs.readFileSync(path.join(ROOT, "public/index.html"), "utf8");
  const ids = Array.from(html.matchAll(/\bid="([^"]+)"/g)).map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length, "IDs duplicados encontrados em public/index.html");

  for (const requiredId of [
    "app-shell", "sidebar", "sidebar-nav", "sidebar-footer", "mobile-bottom-nav",
    "view-container", "bpm-emergency-footer", "modal-chamado", "modal-personalizar", "modal-confirm"
  ]) {
    assert.ok(ids.includes(requiredId), `ID obrigatório ausente: ${requiredId}`);
  }

  const order = [
    'href="../src/assets/css/styles.css?v=12"',
    'src="../src/data/seed-demo.js?v=12"',
    'src="../src/assets/js/data-service.js?v=12"',
    'src="../src/assets/js/tide-canvas.js?v=12"',
    'src="../src/assets/js/app.js?v=12"'
  ];
  let prevIdx = -1;
  for (const token of order) {
    const idx = html.indexOf(token);
    assert.ok(idx > prevIdx, `Ordem ou cache-busting inválido para: ${token}`);
    prevIdx = idx;
    const relPath = token.match(/"([^"?]+)/)[1];
    const resolved = path.resolve(ROOT, "public", relPath);
    assert.ok(fs.existsSync(resolved), `Arquivo referenciado não encontrado em disco: ${relPath}`);
  }
});

test("14. Integridade do redesign Atlas Cívico Costeiro (CSS tokens, contraste suave e hierarquia da Home)", () => {
  const css = fs.readFileSync(path.join(ROOT, "src/assets/css/styles.css"), "utf8");
  const appSource = fs.readFileSync(path.join(ROOT, "src/assets/js/app.js"), "utf8");

  const themeIdx = css.indexOf('body[data-theme="noturno"] {');
  const suaveIdx = css.indexOf('body[data-theme][data-contrast="suave"]');
  assert.ok(themeIdx > -1 && suaveIdx > themeIdx, "body[data-contrast=\"suave\"] deve prevalecer após o bloco de tokens do tema");
  assert.equal(css.slice(suaveIdx + 80).includes("--border:"), false, "Nenhuma regra posterior deve redefinir --border após data-contrast=\"suave\"");

  const votedMatch = css.match(/\.bpm-upvote-btn\.is-voted\s*\{[^}]+\}/);
  assert.ok(votedMatch && votedMatch[0].includes("var(--accent-contrast)"), ".bpm-upvote-btn.is-voted deve usar var(--accent-contrast)");

  const expectedHomeOrder = [
    "atlas-hero-band",
    "atlas-urgent-section",
    "atlas-quick-grid",
    "atlas-two-col",
    "tide-feature",
    "atlas-demands-grid",
    "atlas-participation-band"
  ];
  const renderHomeMatch = appSource.match(/function renderHome\(\)\s*\{[\s\S]*?\n  function renderServicesView/);
  assert.ok(renderHomeMatch, "renderHome() não encontrado");
  const homeCode = renderHomeMatch[0];
  for (const cls of expectedHomeOrder) {
    assert.ok(homeCode.includes(cls), `Classe esperada na Home ausente: ${cls}`);
  }
  assert.ok(appSource.includes("function renderMobileBottomNav()"));
  assert.ok(appSource.includes("protocol-code"));
});

