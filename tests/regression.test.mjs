import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = process.cwd();
const SEED_JS = fs.readFileSync(path.join(ROOT, "src/data/seed-demo.js"), "utf8");
const DATA_SERVICE_JS = fs.readFileSync(path.join(ROOT, "src/assets/js/data-service.js"), "utf8");
const TIDE_CANVAS_JS = fs.readFileSync(path.join(ROOT, "src/assets/js/tide-canvas.js"), "utf8");
const APP_JS = fs.readFileSync(path.join(ROOT, "src/assets/js/app.js"), "utf8");
const INDEX_HTML = fs.readFileSync(path.join(ROOT, "public/index.html"), "utf8");
const STYLES_CSS = fs.readFileSync(path.join(ROOT, "src/assets/css/styles.css"), "utf8");
const SEED_JSON = JSON.parse(fs.readFileSync(path.join(ROOT, "src/data/seed-demo.json"), "utf8"));
const MANIFEST_JSON = JSON.parse(fs.readFileSync(path.join(ROOT, "config/addons-manifest.json"), "utf8"));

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

function loadDataService({
  withSeed = true,
  storageInitial = {},
  storageOptions = {},
  reducedMotion = false,
  locationProtocol = "http:",
  fetchImpl = null
} = {}) {
  const localStorage = createMockStorage(storageInitial, storageOptions);
  const windowObj = {
    matchMedia: () => ({ matches: reducedMotion }),
    location: { protocol: locationProtocol, pathname: "/" }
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
  if (fetchImpl) {
    context.fetch = fetchImpl;
  }
  vm.createContext(context);
  if (withSeed) {
    vm.runInContext(SEED_JS, context);
  }
  vm.runInContext(DATA_SERVICE_JS, context);
  return {
    ds: context.window.BPMDataService,
    seed: context.window.BPM_DEMO_SEED,
    storage: localStorage,
    context
  };
}

/* ==========================================================================
   Harness leve de DOM/UI para executar app.js + tide-canvas.js sem browser
   ========================================================================== */

function decodeHtmlEntities(text) {
  return String(text)
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&middot;/g, "·")
    .replace(/&#8249;/g, "‹")
    .replace(/&#9776;/g, "☰")
    .replace(/&#10005;/g, "✕")
    .replace(/&nbsp;/g, " ");
}

function toKebabCase(prop) {
  return String(prop).replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
}

function toCamelCase(attr) {
  return String(attr).replace(/-([a-z0-9])/g, (_, ch) => ch.toUpperCase());
}

function parseAttributes(attrString) {
  const attrs = new Map();
  const regex = /([:@a-zA-Z0-9_-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
  let match;
  while ((match = regex.exec(attrString)) !== null) {
    const name = match[1].toLowerCase();
    const val = match[2] !== undefined ? match[2] : (match[3] !== undefined ? match[3] : (match[4] !== undefined ? match[4] : ""));
    attrs.set(name, decodeHtmlEntities(val));
  }
  return attrs;
}

const VOID_TAGS = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"]);

function createMockCanvasContext() {
  const gradient = { addColorStop() {} };
  return {
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    lineJoin: "round",
    lineCap: "round",
    setTransform() {},
    clearRect() {},
    fillRect() {},
    createLinearGradient() { return gradient; },
    beginPath() {},
    moveTo() {},
    lineTo() {},
    ellipse() {},
    closePath() {},
    fill() {},
    stroke() {}
  };
}

function splitTopLevelCommas(selector) {
  const parts = [];
  let current = "";
  let depth = 0;
  let quote = null;
  for (let i = 0; i < selector.length; i += 1) {
    const ch = selector[i];
    if (quote) {
      if (ch === quote) quote = null;
      current += ch;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      current += ch;
      continue;
    }
    if (ch === "(" || ch === "[") depth += 1;
    else if (ch === ")" || ch === "]") depth = Math.max(0, depth - 1);
    else if (ch === "," && depth === 0) {
      parts.push(current.trim());
      current = "";
      continue;
    }
    current += ch;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

function matchesSimpleSelector(el, simple) {
  if (!el || el.nodeType !== 1) return false;
  let rest = simple.trim();
  if (!rest) return false;

  const negations = [];
  rest = rest.replace(/:not\(([^)]+)\)/g, (_, inner) => {
    negations.push(inner.trim());
    return "";
  });

  if (rest.includes(":focus") && el.ownerDocument.activeElement !== el) return false;
  rest = rest.replace(/:focus\b/g, "");

  const tagMatch = rest.match(/^([a-zA-Z][a-zA-Z0-9-]*|\*)/);
  if (tagMatch) {
    if (tagMatch[1] !== "*" && el.tagName !== tagMatch[1].toUpperCase()) return false;
    rest = rest.slice(tagMatch[0].length);
  }

  const attrRegex = /\[([a-zA-Z0-9_-]+)(?:(=|\^=|\$=|\*=)(?:"([^"]*)"|'([^']*)'|([^\]]*)))?\]/g;
  let attrMatch;
  while ((attrMatch = attrRegex.exec(rest)) !== null) {
    const attrName = attrMatch[1].toLowerCase();
    const op = attrMatch[2];
    const expected = attrMatch[3] ?? attrMatch[4] ?? attrMatch[5] ?? "";
    if (!el.hasAttribute(attrName)) return false;
    const actual = el.getAttribute(attrName);
    if (op === "=" && actual !== expected) return false;
    if (op === "^=" && !actual.startsWith(expected)) return false;
    if (op === "$=" && !actual.endsWith(expected)) return false;
    if (op === "*=" && !actual.includes(expected)) return false;
  }
  rest = rest.replace(attrRegex, "");

  const idMatches = rest.match(/#[a-zA-Z0-9_-]+/g) || [];
  for (const idToken of idMatches) {
    if (el.id !== idToken.slice(1)) return false;
  }
  rest = rest.replace(/#[a-zA-Z0-9_-]+/g, "");

  const classMatches = rest.match(/\.[a-zA-Z0-9_-]+/g) || [];
  for (const clsToken of classMatches) {
    if (!el.classList.contains(clsToken.slice(1))) return false;
  }

  for (const neg of negations) {
    if (matchesSimpleSelector(el, neg)) return false;
  }
  return true;
}

function matchesSelector(el, selector) {
  const branches = splitTopLevelCommas(selector);
  for (const branch of branches) {
    const tokens = branch.trim().split(/\s+/).filter(Boolean);
    if (!tokens.length) continue;
    let current = el;
    let matched = matchesSimpleSelector(current, tokens[tokens.length - 1]);
    for (let i = tokens.length - 2; i >= 0 && matched; i -= 1) {
      let ancestor = current.parentElement;
      while (ancestor && !matchesSimpleSelector(ancestor, tokens[i])) {
        ancestor = ancestor.parentElement;
      }
      if (!ancestor) {
        matched = false;
      } else {
        current = ancestor;
      }
    }
    if (matched) return true;
  }
  return false;
}

function createDomHarness(htmlString) {
  class MiniEvent {
    constructor(type, init = {}) {
      this.type = type;
      this.bubbles = init.bubbles !== false;
      this.cancelable = init.cancelable !== false;
      this.key = init.key || "";
      this.shiftKey = Boolean(init.shiftKey);
      this.defaultPrevented = false;
      this.target = null;
      this.currentTarget = null;
      this._stopped = false;
    }
    preventDefault() {
      if (this.cancelable) this.defaultPrevented = true;
    }
    stopPropagation() {
      this._stopped = true;
    }
  }

  class MiniElement {
    constructor(tagName, ownerDocument) {
      this.nodeType = 1;
      this.tagName = tagName.toUpperCase();
      this.ownerDocument = ownerDocument;
      this.attributes = new Map();
      this.children = [];
      this.parentNode = null;
      this.listeners = new Map();
      this._textContent = "";
      this._value = "";
      this._checked = false;
      this._styleProps = new Map();
      this.inert = false;
      this._canvasCtx = this.tagName === "CANVAS" ? createMockCanvasContext() : null;

      this.style = {
        setProperty: (name, val) => this._styleProps.set(name, String(val)),
        getPropertyValue: (name) => this._styleProps.get(name) || "",
        removeProperty: (name) => {
          const prev = this._styleProps.get(name) || "";
          this._styleProps.delete(name);
          return prev;
        }
      };

      this.classList = {
        add: (...names) => {
          const set = new Set(this.className.split(/\s+/).filter(Boolean));
          for (const n of names) if (n) set.add(n);
          this.className = Array.from(set).join(" ");
        },
        remove: (...names) => {
          const removeSet = new Set(names);
          const next = this.className.split(/\s+/).filter((c) => c && !removeSet.has(c));
          this.className = next.join(" ");
        },
        contains: (name) => this.className.split(/\s+/).includes(name),
        toggle: (name, force) => {
          const has = this.classList.contains(name);
          const next = force !== undefined ? Boolean(force) : !has;
          if (next) this.classList.add(name);
          else this.classList.remove(name);
          return next;
        }
      };

      this.dataset = new Proxy({}, {
        get: (_target, prop) => {
          if (typeof prop !== "string") return undefined;
          return this.attributes.get(`data-${toKebabCase(prop)}`);
        },
        set: (_target, prop, val) => {
          if (typeof prop === "string") {
            this.attributes.set(`data-${toKebabCase(prop)}`, String(val));
          }
          return true;
        },
        deleteProperty: (_target, prop) => {
          if (typeof prop === "string") {
            this.attributes.delete(`data-${toKebabCase(prop)}`);
          }
          return true;
        }
      });
    }

    get parentElement() { return this.parentNode && this.parentNode.nodeType === 1 ? this.parentNode : null; }
    get id() { return this.attributes.get("id") || ""; }
    set id(val) { this.setAttribute("id", val); }
    get name() { return this.attributes.get("name") || ""; }
    get type() { return this.attributes.get("type") || ""; }
    get disabled() { return this.hasAttribute("disabled"); }
    set disabled(val) { if (val) this.setAttribute("disabled", ""); else this.removeAttribute("disabled"); }
    get className() { return this.attributes.get("class") || ""; }
    set className(val) { this.attributes.set("class", String(val)); }
    get checked() { return this._checked; }
    set checked(val) {
      this._checked = Boolean(val);
      if (this._checked) this.attributes.set("checked", "");
      else this.attributes.delete("checked");
    }
    get value() {
      if (this.tagName === "SELECT" && !this._value) {
        const selected = this.querySelector("option[selected]") || this.querySelector("option");
        return selected ? (selected.getAttribute("value") || selected.textContent) : "";
      }
      return this._value;
    }
    set value(val) {
      this._value = String(val ?? "");
      this.attributes.set("value", this._value);
    }

    get firstChild() { return this.children[0] || null; }

    get textContent() {
      if (!this.children.length) return this._textContent;
      return this._textContent + this.children.map((c) => c.textContent).join("");
    }
    set textContent(val) {
      this.children = [];
      this._textContent = String(val ?? "");
    }

    get innerHTML() {
      return this.children.map((c) => c._serialize()).join("") || this._textContent;
    }
    set innerHTML(html) {
      this.children = [];
      this._textContent = "";
      parseHtmlInto(String(html || ""), this, this.ownerDocument);
    }

    _serialize() {
      const attrs = Array.from(this.attributes.entries())
        .map(([k, v]) => (v === "" ? k : `${k}="${v}"`))
        .join(" ");
      const tag = this.tagName.toLowerCase();
      const open = attrs ? `<${tag} ${attrs}>` : `<${tag}>`;
      if (VOID_TAGS.has(tag)) return open;
      return `${open}${this._textContent}${this.children.map((c) => c._serialize()).join("")}</${tag}>`;
    }

    setAttribute(name, value) {
      const key = String(name).toLowerCase();
      const strVal = String(value ?? "");
      this.attributes.set(key, strVal);
      if (key === "value") this._value = strVal;
      if (key === "checked") this._checked = true;
    }
    getAttribute(name) {
      const key = String(name).toLowerCase();
      return this.attributes.has(key) ? this.attributes.get(key) : null;
    }
    hasAttribute(name) {
      return this.attributes.has(String(name).toLowerCase());
    }
    removeAttribute(name) {
      const key = String(name).toLowerCase();
      this.attributes.delete(key);
      if (key === "checked") this._checked = false;
    }

    appendChild(child) {
      if (child.parentNode) child.parentNode.removeChild(child);
      child.parentNode = this;
      this.children.push(child);
      return child;
    }
    removeChild(child) {
      const idx = this.children.indexOf(child);
      if (idx !== -1) {
        this.children.splice(idx, 1);
        child.parentNode = null;
      }
      return child;
    }
    remove() {
      if (this.parentNode) this.parentNode.removeChild(this);
    }

    querySelector(selector) {
      return this.querySelectorAll(selector)[0] || null;
    }
    querySelectorAll(selector) {
      const results = [];
      const visit = (node) => {
        for (const child of node.children) {
          if (matchesSelector(child, selector)) results.push(child);
          visit(child);
        }
      };
      visit(this);
      return results;
    }
    closest(selector) {
      let cur = this;
      while (cur) {
        if (matchesSelector(cur, selector)) return cur;
        cur = cur.parentElement;
      }
      return null;
    }
    contains(other) {
      let cur = other;
      while (cur) {
        if (cur === this) return true;
        cur = cur.parentNode;
      }
      return false;
    }
    getElementById(id) {
      return this.querySelector(`#${id}`);
    }
    focus() {
      this.ownerDocument.activeElement = this;
    }
    reset() {
      this.querySelectorAll("input, textarea, select").forEach((field) => {
        if (field.tagName === "SELECT") {
          const firstOpt = field.querySelector("option");
          field._value = firstOpt ? (firstOpt.getAttribute("value") || firstOpt.textContent) : "";
        } else if (field.type === "checkbox" || field.type === "radio") {
          field.checked = false;
        } else {
          field._value = "";
          field.attributes.delete("value");
        }
      });
    }
    getClientRects() {
      let cur = this;
      while (cur) {
        if (cur.classList.contains("hidden")) return [];
        cur = cur.parentElement;
      }
      return [{ width: 120, height: 32 }];
    }
    getBoundingClientRect() {
      return { width: 640, height: 332, top: 0, left: 0 };
    }
    getContext(kind) {
      return kind === "2d" ? this._canvasCtx : null;
    }
    addEventListener(type, fn) {
      if (!this.listeners.has(type)) this.listeners.set(type, []);
      this.listeners.get(type).push(fn);
    }
    removeEventListener(type, fn) {
      const list = this.listeners.get(type);
      if (!list) return;
      const idx = list.indexOf(fn);
      if (idx !== -1) list.splice(idx, 1);
    }
    dispatchEvent(evt) {
      const event = typeof evt === "string" ? new MiniEvent(evt) : evt;
      event.target = this;
      let cur = this;
      while (cur && !event._stopped) {
        event.currentTarget = cur;
        const handlers = cur.listeners.get(event.type) || [];
        for (const fn of handlers.slice()) {
          fn.call(cur, event);
        }
        cur = event.bubbles ? cur.parentNode : null;
      }
      return !event.defaultPrevented;
    }
    click() {
      if (this.tagName === "INPUT" && this.type === "checkbox") {
        this.checked = !this.checked;
      }
      this.dispatchEvent(new MiniEvent("click"));
      if (this.tagName === "INPUT" && this.type === "checkbox") {
        this.dispatchEvent(new MiniEvent("change"));
      }
    }
  }

  function parseHtmlInto(html, rootParent, doc) {
    const stack = [rootParent];
    const tokenRegex = /<!--[\s\S]*?-->|<\/([a-zA-Z0-9-]+)\s*>|<([a-zA-Z0-9-]+)([^>]*?)(\/?)\s*>|([^<]+)/g;
    let match;
    while ((match = tokenRegex.exec(html)) !== null) {
      const currentParent = stack[stack.length - 1];
      if (match[1]) {
        const closingTag = match[1].toUpperCase();
        for (let i = stack.length - 1; i >= 1; i -= 1) {
          if (stack[i].tagName === closingTag) {
            stack.length = i;
            break;
          }
        }
      } else if (match[2]) {
        const tag = match[2].toLowerCase();
        if (tag.startsWith("!")) continue;
        const el = new MiniElement(tag, doc);
        const attrs = parseAttributes(match[3] || "");
        for (const [k, v] of attrs.entries()) {
          el.setAttribute(k, v);
        }
        currentParent.appendChild(el);
        const selfClosing = Boolean(match[4]) || VOID_TAGS.has(tag);
        if (!selfClosing) {
          stack.push(el);
        }
      } else if (match[5]) {
        const text = decodeHtmlEntities(match[5]);
        if (text.trim()) {
          currentParent._textContent += text;
        }
      }
    }
  }

  const doc = {
    title: "",
    activeElement: null,
    listeners: new Map(),
    createElement(tag) {
      return new MiniElement(tag, doc);
    },
    addEventListener(type, fn) {
      if (!this.listeners.has(type)) this.listeners.set(type, []);
      this.listeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      const list = this.listeners.get(type);
      if (!list) return;
      const idx = list.indexOf(fn);
      if (idx !== -1) list.splice(idx, 1);
    },
    dispatchEvent(evt) {
      const event = typeof evt === "string" ? new MiniEvent(evt) : evt;
      event.target = doc;
      event.currentTarget = doc;
      for (const fn of (this.listeners.get(event.type) || []).slice()) {
        fn.call(doc, event);
      }
    },
    getElementById(id) {
      return doc.documentElement.getElementById(id);
    },
    querySelector(sel) {
      return doc.documentElement.querySelector(sel);
    },
    querySelectorAll(sel) {
      return doc.documentElement.querySelectorAll(sel);
    }
  };

  doc.documentElement = new MiniElement("html", doc);
  const bodyMatch = htmlString.match(/<body([^>]*)>([\s\S]*?)<\/body>/i);
  const bodyEl = new MiniElement("body", doc);
  if (bodyMatch) {
    for (const [k, v] of parseAttributes(bodyMatch[1]).entries()) {
      bodyEl.setAttribute(k, v);
    }
    parseHtmlInto(bodyMatch[2], bodyEl, doc);
  }
  doc.documentElement.appendChild(bodyEl);
  doc.body = bodyEl;
  doc.activeElement = bodyEl;

  class MiniFormData {
    constructor(form) {
      this._map = new Map();
      form.querySelectorAll("input, select, textarea").forEach((field) => {
        if (!field.name || field.disabled) return;
        if (field.type === "checkbox" || field.type === "radio") {
          if (field.checked) this._map.set(field.name, field.value || "on");
        } else {
          this._map.set(field.name, field.value);
        }
      });
    }
    get(name) {
      return this._map.has(name) ? this._map.get(name) : null;
    }
  }

  return { document: doc, FormData: MiniFormData, Event: MiniEvent };
}

function loadFullApp({
  withSeed = true,
  storageInitial = {},
  reducedMotion = false,
  fetchImpl = null
} = {}) {
  const storage = createMockStorage(storageInitial);
  const { document, FormData, Event } = createDomHarness(INDEX_HTML);
  let rafSeq = 0;
  const rafCallbacks = new Map();

  const windowListeners = new Map();
  const scrollToCalls = [];
  const windowObj = {
    document,
    scrollY: 0,
    location: { protocol: "http:", pathname: "/" },
    matchMedia: () => ({ matches: reducedMotion }),
    scrollTo: (opts) => { scrollToCalls.push(opts); },
    addEventListener: (type, fn) => {
      if (!windowListeners.has(type)) windowListeners.set(type, []);
      windowListeners.get(type).push(fn);
    },
    removeEventListener: (type, fn) => {
      const list = windowListeners.get(type);
      if (!list) return;
      const idx = list.indexOf(fn);
      if (idx !== -1) list.splice(idx, 1);
    },
    requestAnimationFrame: (cb) => {
      rafSeq += 1;
      rafCallbacks.set(rafSeq, cb);
      return rafSeq;
    },
    cancelAnimationFrame: (id) => {
      rafCallbacks.delete(id);
    },
    ResizeObserver: class {
      observe() {}
      disconnect() {}
    }
  };

  const context = {
    window: windowObj,
    document,
    localStorage: storage,
    FormData,
    Event,
    navigator: { language: "pt-BR" },
    Date,
    Math,
    JSON,
    Number,
    String,
    Boolean,
    Array,
    Object,
    Set,
    Map,
    Error,
    RegExp,
    Promise,
    parseInt,
    parseFloat,
    setTimeout: () => 1,
    clearTimeout: () => {},
    requestAnimationFrame: windowObj.requestAnimationFrame,
    cancelAnimationFrame: windowObj.cancelAnimationFrame,
    structuredClone
  };
  if (fetchImpl) {
    context.fetch = fetchImpl;
  }

  vm.createContext(context);
  if (withSeed) vm.runInContext(SEED_JS, context);
  vm.runInContext(DATA_SERVICE_JS, context);
  vm.runInContext(TIDE_CANVAS_JS, context);
  vm.runInContext(APP_JS, context);

  return {
    window: windowObj,
    document,
    ds: context.window.BPMDataService,
    tideCtrl: context.window.BPMTideCanvas,
    storage,
    Event,
    scrollToCalls,
    flushRaf(ts = 16) {
      const entries = Array.from(rafCallbacks.entries());
      rafCallbacks.clear();
      for (const [, cb] of entries) cb(ts);
    }
  };
}

/* ==========================================================================
   Testes unitários e de regressão (0–14 preservados + 15–21 expandidos)
   ========================================================================== */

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
  const escapeMatch = APP_JS.match(/function escapeHtml\(str\)\s*\{[\s\S]*?\n  \}/);
  const phoneMatch = APP_JS.match(/function cleanPhone\(value\)\s*\{[\s\S]*?\n  \}/);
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
  const ids = Array.from(INDEX_HTML.matchAll(/\bid="([^"]+)"/g)).map((m) => m[1]);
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
    const idx = INDEX_HTML.indexOf(token);
    assert.ok(idx > prevIdx, `Ordem ou cache-busting inválido para: ${token}`);
    prevIdx = idx;
    const relPath = token.match(/"([^"?]+)/)[1];
    const resolved = path.resolve(ROOT, "public", relPath);
    assert.ok(fs.existsSync(resolved), `Arquivo referenciado não encontrado em disco: ${relPath}`);
  }
});

test("14. Integridade do redesign Atlas Cívico Costeiro (CSS tokens, contraste suave e hierarquia da Home)", () => {
  const themeIdx = STYLES_CSS.indexOf('body[data-theme="noturno"] {');
  const suaveIdx = STYLES_CSS.indexOf('body[data-theme][data-contrast="suave"]');
  assert.ok(themeIdx > -1 && suaveIdx > themeIdx, "body[data-contrast=\"suave\"] deve prevalecer após o bloco de tokens do tema");
  assert.equal(STYLES_CSS.slice(suaveIdx + 80).includes("--border:"), false, "Nenhuma regra posterior deve redefinir --border após data-contrast=\"suave\"");

  const votedMatch = STYLES_CSS.match(/\.bpm-upvote-btn\.is-voted\s*\{[^}]+\}/);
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
  const renderHomeMatch = APP_JS.match(/function renderHome\(\)\s*\{[\s\S]*?\n  function renderServicesView/);
  assert.ok(renderHomeMatch, "renderHome() não encontrado");
  const homeCode = renderHomeMatch[0];
  for (const cls of expectedHomeOrder) {
    assert.ok(homeCode.includes(cls), `Classe esperada na Home ausente: ${cls}`);
  }
  assert.ok(APP_JS.includes("function renderMobileBottomNav()"));
  assert.ok(APP_JS.includes("protocol-code"));
});

test("15. Paletas adaptam barra lateral e banner (--nav-bg / --nav-bg-alt) e HTML alinha animação de maré", () => {
  assert.ok(INDEX_HTML.includes('data-accent="oceano"'), "Body deve iniciar com paleta institucional oceano");
  assert.ok(INDEX_HTML.includes('data-tide-anim="true"'), "Body deve iniciar com data-tide-anim=\"true\"");
  assert.ok(INDEX_HTML.includes('value="#16838a"'), "Picker livre deve iniciar alinhado com #16838a");
  assert.ok(/class="brand-badge"[^>]*>[\s\S]*?<svg\b/.test(INDEX_HTML), "Marca .brand-badge deve conter símbolo SVG costeiro");

  const suaveIdx = STYLES_CSS.indexOf('body[data-theme][data-contrast="suave"]');
  for (const accent of ["floresta", "oceano", "ambar", "coral", "indigo"]) {
    const ruleRegex = new RegExp(`body\\[data-accent="${accent}"\\]\\s*\\{[^}]*--nav-bg:[^}]*--nav-bg-alt:`);
    const darkRuleRegex = new RegExp(`body\\[data-theme="noturno"\\]\\[data-accent="${accent}"\\]\\s*\\{[^}]*--nav-bg:`);
    assert.ok(ruleRegex.test(STYLES_CSS), `Paleta ${accent} deve definir --nav-bg e --nav-bg-alt`);
    assert.ok(darkRuleRegex.test(STYLES_CSS), `Paleta ${accent} noturna deve definir --nav-bg`);
    const idx = STYLES_CSS.indexOf(`body[data-accent="${accent}"]`);
    assert.ok(idx < suaveIdx, `Paleta ${accent} deve vir antes de data-contrast="suave"`);
  }

  const heroMatch = STYLES_CSS.match(/\.atlas-hero-band\s*\{[^}]+\}/);
  assert.ok(heroMatch && heroMatch[0].includes("var(--nav-bg)") && heroMatch[0].includes("var(--nav-bg-alt)"));
  assert.ok(STYLES_CSS.includes(".tide-wave-horizon"), "Faixa de visualização das ondas .tide-wave-horizon deve existir no CSS");
  assert.equal(MANIFEST_JSON.version, "12.0.0");
  assert.equal(MANIFEST_JSON.schemaVersion, 6);
});

test("16. Animação da maré inicia ativa por padrão e anima mesmo com prefers-reduced-motion no SO", () => {
  const { ds } = loadDataService({ withSeed: true, reducedMotion: true });
  assert.equal(ds.createDefaultPrefs().tideAnimation, true);

  let enabled = true;
  let rafCount = 0;
  let fillCalls = 0;
  let strokeCalls = 0;
  let canvasReady = true;

  const canvasEl = {
    width: 0,
    height: 0,
    getBoundingClientRect: () => ({ width: canvasReady ? 680 : 0, height: canvasReady ? 332 : 0 }),
    getContext: () => ({
      fillStyle: "",
      strokeStyle: "",
      lineWidth: 1,
      lineJoin: "round",
      lineCap: "round",
      setTransform() {},
      clearRect() {},
      fillRect() {},
      createLinearGradient() { return { addColorStop() {} }; },
      beginPath() {},
      moveTo() {},
      lineTo() {},
      ellipse() {},
      closePath() {},
      fill() { fillCalls += 1; },
      stroke() { strokeCalls += 1; }
    })
  };

  let queuedCb = null;
  const rafFn = (cb) => {
    rafCount += 1;
    queuedCb = cb;
    return rafCount;
  };
  const cancelRafFn = () => {
    queuedCb = null;
  };
  const ctx = {
    window: {
      devicePixelRatio: 1,
      matchMedia: () => ({ matches: true }),
      ResizeObserver: class { observe() {} disconnect() {} },
      addEventListener() {},
      removeEventListener() {},
      requestAnimationFrame: rafFn,
      cancelAnimationFrame: cancelRafFn
    },
    document: {
      hidden: false,
      body: { contains: () => true },
      addEventListener() {},
      removeEventListener() {}
    },
    requestAnimationFrame: rafFn,
    cancelAnimationFrame: cancelRafFn,
    setTimeout: () => 1,
    clearTimeout: () => {},
    Math,
    Number,
    Array
  };
  ctx.window.document = ctx.document;
  ctx.ResizeObserver = ctx.window.ResizeObserver;
  vm.createContext(ctx);
  vm.runInContext(TIDE_CANVAS_JS, ctx);

  ctx.window.BPMTideCanvas.start(
    canvasEl,
    null,
    () => ({
      id: "calma",
      levelRatio: 0.49,
      amp1: 11,
      amp2: 7,
      speed1: 0.028,
      rainCount: 0,
      lightning: false,
      skyTop: "#111",
      skyBottom: "#222",
      waveBackTop: "#333",
      waveBackBottom: "#444",
      waveTop: "#555",
      waveFrontTop: "#666",
      waveBottom: "#777",
      crestSoft: "#888",
      crest: "#fff"
    }),
    () => enabled
  );

  assert.ok(rafCount >= 1, "Deve agendar loop de animação quando habilitado");
  assert.ok(queuedCb);
  queuedCb(16);
  queuedCb(32);
  assert.ok(fillCalls >= 4, "Deve desenhar camadas das ondas continuamente");
  assert.ok(strokeCalls >= 2, "Deve desenhar cristas das ondas continuamente");

  enabled = false;
  ctx.window.BPMTideCanvas.drawFrame();
  assert.equal(queuedCb, null, "Deve interromper loop apenas quando usuário desativar");
});

test("17. Restauração atômica de backup executa rollback completo em falha parcial", () => {
  const { ds, storage } = loadDataService({ withSeed: true });
  const baselineState = ds.getState().state;
  const baselineVotes = JSON.stringify({ "BPM-101": { count: 3, userVoted: true } });
  const baselineSort = "popularity";
  storage.setItem(ds.TICKET_VOTES_KEY, baselineVotes);
  storage.setItem(ds.TICKET_SORT_KEY, baselineSort);
  const baselineRaw = storage.getItem(ds.STORAGE_KEY);

  const modifiedState = structuredClone(baselineState);
  modifiedState.tickets.unshift({
    id: "BPM-999",
    categoria: "Água / Rede",
    local: "Orla",
    descricao: "Backup alterado",
    status: "aberto",
    historico: []
  });
  storage.setItem(ds.TICKET_VOTES_KEY, JSON.stringify({ "BPM-999": { count: 9, userVoted: false } }));
  storage.setItem(ds.TICKET_SORT_KEY, "recent");
  const nextBackupJson = ds.exportBackup(modifiedState);

  // Restaurar os valores iniciais antes da tentativa com falha parcial
  storage.setItem(ds.TICKET_VOTES_KEY, baselineVotes);
  storage.setItem(ds.TICKET_SORT_KEY, baselineSort);

  const originalSetItem = storage.setItem.bind(storage);
  let failedOnce = false;
  storage.setItem = (key, value) => {
    if (!failedOnce && key === ds.TICKET_VOTES_KEY) {
      failedOnce = true;
      const err = new Error("QuotaExceededError");
      err.name = "QuotaExceededError";
      throw err;
    }
    return originalSetItem(key, value);
  };

  const res = ds.importBackup(nextBackupJson);
  assert.equal(res.ok, false);
  assert.equal(storage.getItem(ds.STORAGE_KEY), baselineRaw, "Estado principal deve ser revertido integralmente");
  assert.equal(storage.getItem(ds.TICKET_VOTES_KEY), baselineVotes, "Votos devem ser revertidos integralmente");
  assert.equal(storage.getItem(ds.TICKET_SORT_KEY), baselineSort, "Ordenação deve ser revertida integralmente");
});

test("18. Registro dinâmico de módulos preserva addons customizados e reconcilia manifesto", async () => {
  const manifestWithExtra = {
    project: MANIFEST_JSON.project,
    version: "12.0.0",
    schemaVersion: 6,
    addons: [
      ...MANIFEST_JSON.addons,
      {
        id: "defesa-civil-alertas",
        name: "Alertas da Defesa Civil",
        version: "1.1.0",
        enabledByDefault: true,
        entry: "addons/defesa-civil/addon.json",
        description: "Monitoramento comunitário de pontos de atenção costeira.",
        tabs: ["alertas", "abrigos"]
      }
    ]
  };

  const { ds } = loadDataService({
    withSeed: true,
    fetchImpl: async (url) => {
      if (url === "../config/addons-manifest.json" || url === "/config/addons-manifest.json") {
        return {
          ok: true,
          json: async () => manifestWithExtra
        };
      }
      throw new Error(`Unexpected URL: ${url}`);
    }
  });

  const manifestRes = await ds.loadAddonManifest();
  assert.equal(manifestRes.ok, true);
  assert.equal(manifestRes.source, "../config/addons-manifest.json");
  assert.equal(manifestRes.manifest.addons.length, 2);

  const mergedAddons = ds.syncAddonsWithManifest(
    [{ id: "informacoes-servicos", installed: true, enabled: false }],
    manifestRes.manifest
  );
  assert.equal(mergedAddons.length, 2);
  assert.equal(mergedAddons[0].enabled, false, "Preferência existente do usuário no addon padrão deve ser mantida");
  assert.equal(mergedAddons[1].id, "defesa-civil-alertas");
  assert.equal(mergedAddons[1].enabled, true);

  const loadedCustom = loadDataService({
    withSeed: true,
    storageInitial: {
      bpm_state_v6: JSON.stringify({
        schemaVersion: 6,
        activeRoute: "addon:defesa-civil-alertas",
        addons: mergedAddons
      })
    }
  }).ds.getState().state;
  assert.equal(loadedCustom.activeRoute, "addon:defesa-civil-alertas");
  assert.equal(loadedCustom.addons.length, 2);

  // Fallback seguro quando aberto via file://
  const fileMode = loadDataService({ withSeed: true, locationProtocol: "file:" });
  const fallbackRes = await fileMode.ds.loadAddonManifest();
  assert.equal(fallbackRes.ok, true);
  assert.equal(fallbackRes.source, "fallback");
  assert.equal(fallbackRes.manifest.addons[0].id, "informacoes-servicos");
});

test("19. Fluxo interativo DOM/UI: paletas, cor livre, ondas, chamado, voto e módulo dinâmico", async () => {
  const manifestWithExtra = {
    project: MANIFEST_JSON.project,
    version: "12.0.0",
    schemaVersion: 6,
    addons: [
      ...MANIFEST_JSON.addons,
      {
        id: "defesa-civil-alertas",
        name: "Alertas Costeiros",
        version: "1.2.0",
        enabledByDefault: true,
        description: "Avisos locais de maré e abrigos.",
        tabs: ["avisos"]
      }
    ]
  };

  const app = loadFullApp({
    withSeed: true,
    fetchImpl: async () => ({ ok: true, json: async () => manifestWithExtra })
  });
  await new Promise((r) => setImmediate(r));

  const { document, ds, storage, Event, flushRaf } = app;

  // 1) Animação da maré e wave horizon presentes na Home
  assert.equal(document.body.dataset.tideAnim, "true");
  assert.ok(document.querySelector(".tide-wave-horizon"), "Home deve renderizar .tide-wave-horizon");
  const modeTag = document.querySelector(".atlas-mode-tag");
  assert.ok(modeTag && modeTag.textContent.includes("exemplos fictícios"), "Indicador explícito de demo deve aparecer na Home");
  flushRaf(24);

  // 2) Troca de paleta para Oceano e depois cor personalizada
  const oceanoBtn = document.querySelector('[data-pref-accent="oceano"]');
  assert.ok(oceanoBtn);
  oceanoBtn.click();
  assert.equal(document.body.dataset.accent, "oceano");

  const picker = document.getElementById("custom-accent-picker");
  const btnCustom = document.getElementById("btn-use-custom-color");
  picker.value = "#225577";
  btnCustom.click();
  assert.equal(document.body.dataset.accent, "custom");
  assert.ok(document.body.style.getPropertyValue("--nav-bg").startsWith("#"), "Cor customizada deve atualizar --nav-bg");

  // 3) Novo módulo do manifesto aparece na barra lateral e renderiza rota addon:<id>
  const extraNav = document.querySelector('.nav-item[data-route="addon:defesa-civil-alertas"]');
  assert.ok(extraNav, "Módulo dinâmico do manifesto deve aparecer na navegação");
  extraNav.click();
  assert.equal(document.getElementById("page-title").textContent, "Alertas Costeiros");

  // 4) Abertura de chamado pelo formulário + voto comunitário
  document.getElementById("btn-open-chamado").click();
  document.getElementById("chamado-local").value = "Praia da Trincheira";
  document.getElementById("chamado-descricao").value = "Lâmpada queimada no poste central.";
  const form = document.getElementById("form-chamado");
  form.dispatchEvent(new Event("submit"));

  const saved = JSON.parse(storage.getItem(ds.STORAGE_KEY));
  assert.equal(saved.tickets.length, 5);
  assert.equal(saved.tickets[0].id, "BPM-105");
  assert.equal(saved.tickets[0].local, "Praia da Trincheira");

  document.querySelector('.nav-item[data-route="chamados"]').click();
  const upvoteBtn = document.querySelector('[data-upvote-id="BPM-105"]');
  assert.ok(upvoteBtn);
  upvoteBtn.click();
  const votes = JSON.parse(storage.getItem(ds.TICKET_VOTES_KEY));
  assert.equal(votes["BPM-105"].userVoted, true);
  assert.equal(votes["BPM-105"].count, 1);
});

test("20. Persistência transacional na UI faz rollback e evita toast de sucesso falso em erro de gravação", () => {
  const { document, ds, storage, Event } = loadFullApp({ withSeed: true });
  const beforeTickets = JSON.parse(storage.getItem(ds.STORAGE_KEY)).tickets.length;

  storage.setItem = () => {
    const err = new Error("QuotaExceededError");
    err.name = "QuotaExceededError";
    throw err;
  };

  document.getElementById("chamado-local").value = "Centro";
  document.getElementById("chamado-descricao").value = "Bueiro entupido próximo à praça.";
  document.getElementById("form-chamado").dispatchEvent(new Event("submit"));

  const toasts = document.querySelectorAll("#toast-stack .toast");
  const hasSuccessToast = toasts.some((t) => t.classList.contains("toast-success") || t.textContent.includes("registrado com sucesso"));
  const hasErrorToast = toasts.some((t) => t.classList.contains("toast-error") || t.classList.contains("toast-warn"));

  assert.equal(hasSuccessToast, false, "Nunca deve exibir toast de sucesso quando localStorage falhar");
  assert.equal(hasErrorToast, true, "Deve exibir toast de erro ao falhar gravação");

  // Confirmar que estado em memória também sofreu rollback (o chamado não aparece na aba Chamados)
  document.querySelector('.nav-item[data-route="chamados"]').click();
  const ticketCards = document.querySelectorAll(".ticket-card");
  assert.equal(ticketCards.length, beforeTickets);
});

test("21. Integração HTTP real com server.js entrega páginas, CSS, manifestos e fallback SPA", async () => {
  process.env.BPM_SERVER_NO_AUTOSTART = "1";
  process.env.BPM_SERVER_QUIET = "1";
  const { startServer } = await import("../server.js");
  const server = startServer(0, "127.0.0.1");

  await new Promise((resolve) => {
    if (server.listening) return resolve();
    server.once("listening", resolve);
  });

  try {
    const addr = server.address();
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    const homeRes = await fetch(`${baseUrl}/`);
    assert.equal(homeRes.status, 200);
    assert.equal(homeRes.headers.get("x-content-type-options"), "nosniff");
    const homeHtml = await homeRes.text();
    assert.ok(homeHtml.includes("BPM — Baía na Palma da Mão"));
    assert.ok(homeHtml.includes('data-tide-anim="true"'));

    const cssRes = await fetch(`${baseUrl}/src/assets/css/styles.css`);
    assert.equal(cssRes.status, 200);
    const cssText = await cssRes.text();
    assert.ok(cssText.includes("--nav-bg"));
    assert.ok(cssText.includes(".tide-wave-horizon"));

    const manifestRes = await fetch(`${baseUrl}/config/addons-manifest.json`);
    assert.equal(manifestRes.status, 200);
    const manifestData = await manifestRes.json();
    assert.equal(manifestData.version, "12.0.0");
    assert.equal(manifestData.schemaVersion, 6);

    const legacyManifestRes = await fetch(`${baseUrl}/data/addons-manifest.json`);
    assert.equal(legacyManifestRes.status, 200);
    const legacyManifestData = await legacyManifestRes.json();
    assert.deepEqual(legacyManifestData, manifestData);

    const spaRes = await fetch(`${baseUrl}/chamados`);
    assert.equal(spaRes.status, 200);
    const spaHtml = await spaRes.text();
    assert.ok(spaHtml.includes('id="view-container"'));

    const missingRes = await fetch(`${baseUrl}/nao-existe.js`);
    assert.equal(missingRes.status, 404);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("22. Navegação suave real, transição in-place da maré, skip-link e voltar ao topo", () => {
  const { document, scrollToCalls, flushRaf } = loadFullApp({ withSeed: true });
  assert.ok(document.querySelector(".skip-link"), "Skip-link de acessibilidade deve estar presente");
  const scrollTopBtn = document.getElementById("btn-scroll-top");
  assert.ok(scrollTopBtn, "Botão voltar ao topo deve estar presente");

  // Troca de estágio da maré acontece in-place preservando o canvas e sem piscar rota
  const canvasBefore = document.getElementById("tide-canvas");
  document.querySelector('[data-tide-stage="tempestade"]').click();
  const canvasAfter = document.getElementById("tide-canvas");
  assert.equal(canvasBefore, canvasAfter, "Canvas deve permanecer montado para transição contínua das ondas");
  assert.ok(document.querySelector(".tide-feature.stage-tempestade"));
  assert.ok(document.querySelector(".tide-level-badge.tempestade"));
  flushRaf(32);

  // Navegação respeita smoothScroll = true -> behavior: smooth
  document.querySelector('.nav-item[data-route="chamados"]').click();
  assert.equal(scrollToCalls.at(-1).behavior, "smooth");
  assert.ok(document.getElementById("view-container").classList.contains("is-entering"));

  // Botão voltar ao topo usa smooth scroll
  scrollTopBtn.click();
  assert.equal(scrollToCalls.at(-1).behavior, "smooth");

  // Desativar rolagem suave e transições em Personalizar alterna para behavior: auto
  document.querySelector('[data-pref-smooth-scroll="false"]').click();
  assert.equal(document.body.dataset.smoothScroll, "false");
  document.querySelector('.nav-item[data-route="home"]').click();
  assert.equal(scrollToCalls.at(-1).behavior, "auto");
  assert.equal(document.getElementById("view-container").classList.contains("is-entering"), false);

  // Desativar animação contínua mantém renderização estática das ondas no canvas
  document.querySelector('[data-pref-tide-anim="false"]').click();
  assert.equal(document.body.dataset.tideAnim, "false");
  assert.ok(document.getElementById("tide-canvas"), "Canvas estático deve continuar visível quando animação estiver desativada");
});

test("23. Identidade Oceano, ícones lineares, tooltips recolhidos, grid editorial 12 colunas e maré compacta", () => {
  const { document, ds } = loadFullApp({ withSeed: true });

  // 1) Paleta institucional padrão Oceano + marca visível mesmo recolhida
  assert.equal(ds.createDefaultPrefs().accent, "oceano");
  assert.equal(ds.createDefaultPrefs().customAccent, "#16838a");
  assert.equal(document.body.dataset.accent, "oceano");
  assert.ok(document.querySelector(".brand-badge svg"), "Logo costeira em SVG deve existir na sidebar");

  document.getElementById("btn-collapse").click();
  assert.ok(document.getElementById("app-shell").classList.contains("sidebar-collapsed"));
  assert.equal(/\.app-shell\.sidebar-collapsed\s+\.sidebar-top\s+\.brand\s*\{[^}]*display:\s*none/.test(STYLES_CSS), false, "Marca não deve sumir ao recolher a barra lateral");

  // 2) Sidebar com ícones SVG e tooltips + barra móvel com ícones e separação Admin
  const sidebarNavItems = document.querySelectorAll(".sidebar-nav .nav-item");
  assert.ok(sidebarNavItems.length >= 4);
  for (const item of sidebarNavItems) {
    assert.ok(item.querySelector("svg"), "Item da sidebar deve renderizar ícone SVG");
    assert.ok(item.getAttribute("data-tooltip"), "Item da sidebar deve possuir atributo data-tooltip");
  }

  const mobileBtns = document.querySelectorAll(".mobile-bottom-nav .mobile-bottom-btn");
  assert.ok(mobileBtns.length >= 3);
  for (const btn of mobileBtns) {
    assert.ok(btn.querySelector("svg"), "Botão da barra móvel deve renderizar ícone SVG");
  }
  const adminMobileBtn = document.querySelector(".mobile-bottom-btn.is-admin");
  assert.ok(adminMobileBtn, "Aba Admin na barra móvel deve possuir diferenciação visual (.is-admin)");

  // 3) Composição 12 colunas na Home, arte costeira no Hero e maré compacta com detalhes expansíveis
  assert.ok(document.querySelector(".atlas-hero-art svg"), "Hero deve incluir grafismo costeiro em SVG");
  assert.ok(document.querySelector(".atlas-demands-col"), "Coluna de demandas em 7 colunas deve estar montada");
  assert.ok(document.querySelector(".atlas-tide-col"), "Coluna da maré em 5 colunas deve estar montada");
  assert.ok(document.querySelector(".tide-notes-details"), "Notas metodológicas da maré devem ficar recolhíveis");
  assert.ok(STYLES_CSS.includes("grid-template-columns: repeat(12, minmax(0, 1fr))"));
  assert.ok(STYLES_CSS.includes("@media (max-width: 1040px)"));
  assert.ok(/\.tide-feature\s*\{[^}]*min-height:\s*236px/.test(STYLES_CSS));
});

