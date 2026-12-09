// Lovelace cards on your own pages (add-on).
//
// A page of your own can show any Home Assistant card (built-in or custom, like Mushroom or
// Mini Graph) above its tiles. The cards are written as YAML (or JSON) in Settings → Navigation →
// the card icon next to the page. They are built with Home Assistant's own card helpers, so they
// behave exactly as on a normal dashboard.
//
// Kept in one file on purpose: the rest of HausPanel only calls cardsView(), cardsGroups() and
// openCardsEditor() (see hauspanel.js and settings.js), so an update of HausPanel rarely collides.
import { h, icon } from "./util.js";
import { openSheet } from "./dialogs.js";

// The texts live here and not in i18n.js, which needs every key in every language.
const TEXT = {
  de: {
    title: "Karten dieser Seite",
    sub: "Home-Assistant-Karten als YAML oder JSON, so wie im Code-Editor einer Karte. Eine Karte oder eine Liste von Karten.",
    save: "Speichern",
    cancel: "Abbrechen",
    clear: "Alle entfernen",
    btn: "Karten",
    error: "Das lässt sich nicht lesen",
    line: "Zeile",
    noHelpers: "Die Kartenhilfen von Home Assistant sind hier nicht verfügbar.",
    cardError: "Diese Karte lässt sich nicht anzeigen",
    needType: "Jede Karte braucht eine Zeile „type:“",
  },
  en: {
    title: "Cards on this page",
    sub: "Home Assistant cards as YAML or JSON, as in a card's code editor. One card or a list of cards.",
    save: "Save",
    cancel: "Cancel",
    clear: "Remove all",
    btn: "Cards",
    error: "This can't be read",
    line: "Line",
    noHelpers: "Home Assistant's card helpers are not available here.",
    cardError: "This card can't be shown",
    needType: "Every card needs a \"type:\" line",
  },
};
const tx = (ctx, k) => {
  const lang = (ctx.hass?.language || "en").slice(0, 2);
  return (TEXT[lang] || TEXT.en)[k];
};

export const cardsLabel = (ctx) => tx(ctx, "btn");

const EXAMPLE = `- type: markdown
  content: Hallo!
- type: custom:mushroom-entity-card
  entity: light.wohnzimmer
  grid_options:
    columns: full`;

const CSS = `
.hp-lc-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 320px), 1fr)); gap: 14px; margin: 0 0 14px; align-items: start; }
.hp-lc { --hp-pop: var(--hp-sheet, #1e1a1f); }
.hp-root.light-bg .hp-lc { --hp-pop: #fbf7f4; }
/* The card itself is glass like the tiles. Windows a card opens (more info, details) get a solid colour:
   the glass is almost see-through, and the cards behind would shine through. */
.hp-lc { min-width: 0; --ha-card-background: var(--hp-glass); --card-background-color: var(--hp-pop);
  --ha-dialog-surface-background: var(--hp-pop); --mdc-theme-surface: var(--hp-pop);
  --primary-background-color: var(--hp-pop); --secondary-background-color: var(--hp-pop);
  --ha-card-border-radius: var(--hp-radius, 18px); --ha-card-border-width: 1px; --ha-card-border-color: var(--hp-border);
  --primary-text-color: var(--hp-text); --secondary-text-color: var(--hp-sub); --ha-card-box-shadow: none; }
.hp-lc.full { grid-column: 1 / -1; }
.hp-lc-err { padding: 12px 14px; border-radius: var(--hp-radius, 18px); border: 1px dashed var(--hp-border); color: var(--hp-sub); font-size: 13px; }
.hp-lc-text { width: 100%; min-height: 260px; resize: vertical; box-sizing: border-box; border-radius: 12px; border: 1px solid var(--hp-border);
  background: rgba(255,255,255,.06); color: var(--hp-text); padding: 12px 14px; font: 13px/1.45 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  outline: none; user-select: text; -webkit-user-select: text; white-space: pre; tab-size: 2; }
.hp-lc-msg { color: #ff8a80; font-size: 13px; margin-top: 8px; min-height: 1.2em; white-space: pre-wrap; }
`;

// ---------------------------------------------------------------------------------------------
// A small reader for the YAML that Home Assistant's card editor produces: nested maps and lists,
// quoted or plain values, [flow] and {flow} lists and maps, | and > text blocks, comments.
// No anchors, no tags, one document. JSON is YAML too, so it is tried first.
// ---------------------------------------------------------------------------------------------
class YamlError extends Error {
  constructor(message, line) {
    super(message);
    this.line = line;
  }
}

const KEY = /^("(?:[^"\\]|\\.)*"|'(?:[^']|'')*'|[^\s#'"[\]{},&*!|>%@`-][^#]*?|-[^\s#][^#]*?)\s*:(?:\s+|$)/;

function stripComment(s) {
  let q = null;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      if (c === "\\" && q === '"') i++;
      else if (c === q) {
        if (q === "'" && s[i + 1] === "'") i++;
        else q = null;
      }
    } else if (c === '"' || c === "'") {
      // a quote only opens a string at the start of a value, not inside a word like don't
      if (i === 0 || /[\s[{,:]/.test(s[i - 1])) q = c;
    } else if (c === "#" && (i === 0 || /\s/.test(s[i - 1]))) return s.slice(0, i).trimEnd();
  }
  return s.trimEnd();
}

function plain(s, line) {
  const v = s.trim();
  if (v === "") return null;
  if (v[0] === '"') {
    try { return JSON.parse(v); } catch { throw new YamlError("bad quoted text", line); }
  }
  if (v[0] === "'") {
    if (v.length < 2 || v.at(-1) !== "'") throw new YamlError("bad quoted text", line);
    return v.slice(1, -1).replace(/''/g, "'");
  }
  if (v === "~" || /^null$/i.test(v)) return null;
  if (/^(true)$/i.test(v)) return true;
  if (/^(false)$/i.test(v)) return false;
  if (/^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(v) && !/^[-+]?0\d/.test(v)) return Number(v);
  if (v[0] === "&" || v[0] === "*" || v[0] === "!") throw new YamlError("anchors, aliases and tags are not supported", line);
  return v;
}

function flow(src, line) {
  let i = 0;
  const ws = () => { while (i < src.length && /\s/.test(src[i])) i++; };
  const scalar = (stops) => {
    ws();
    if (src[i] === '"' || src[i] === "'") {
      const q = src[i];
      let j = i + 1;
      while (j < src.length) {
        if (src[j] === "\\" && q === '"') j += 2;
        else if (src[j] === q) {
          if (q === "'" && src[j + 1] === "'") j += 2;
          else break;
        } else j++;
      }
      const out = plain(src.slice(i, j + 1), line);
      i = j + 1;
      return out;
    }
    let j = i;
    while (j < src.length && !stops.includes(src[j])) j++;
    const out = plain(src.slice(i, j), line);
    i = j;
    return out;
  };
  const value = () => {
    ws();
    if (src[i] === "[") {
      i++;
      const out = [];
      for (;;) {
        ws();
        if (src[i] === "]") { i++; break; }
        out.push(value());
        ws();
        if (src[i] === ",") i++;
        else if (src[i] !== "]") throw new YamlError("expected , or ]", line);
      }
      return out;
    }
    if (src[i] === "{") {
      i++;
      const out = {};
      for (;;) {
        ws();
        if (src[i] === "}") { i++; break; }
        const k = scalar([":", ",", "}"]);
        ws();
        if (src[i] === ":") {
          i++;
          out[String(k)] = value();
        } else out[String(k)] = null;
        ws();
        if (src[i] === ",") i++;
        else if (src[i] !== "}") throw new YamlError("expected , or }", line);
      }
      return out;
    }
    return scalar([",", "]", "}"]);
  };
  const out = value();
  ws();
  if (i < src.length) throw new YamlError("unexpected text after the list", line);
  return out;
}

function inlineValue(s, line) {
  const v = stripComment(s).trim();
  if (v[0] === "[" || v[0] === "{") return flow(v, line);
  return plain(v, line);
}

export function parseYaml(src) {
  const lines = String(src).replace(/\t/g, "  ").split(/\r?\n/);
  let i = 0;
  const indentOf = (l) => l.length - l.trimStart().length;
  const blank = (l) => /^\s*(#.*)?$/.test(l);
  const skip = () => { while (i < lines.length && blank(lines[i])) i++; };

  function block(ind) {
    skip();
    if (i >= lines.length || indentOf(lines[i]) < ind) return null;
    const cur = indentOf(lines[i]);
    const body = lines[i].trim();
    if (/^-(\s|$)/.test(body)) return seq(cur);
    if (KEY.test(body)) return map(cur);
    i++;
    return inlineValue(body, i);
  }

  function textBlock(style, ind) {
    const keepAll = style.includes("+");
    const strip = style.includes("-");
    const got = [];
    let min = Infinity;
    while (i < lines.length && (blank(lines[i]) && !/\S/.test(lines[i]) || indentOf(lines[i]) > ind)) {
      got.push(lines[i]);
      if (/\S/.test(lines[i])) min = Math.min(min, indentOf(lines[i]));
      i++;
    }
    while (got.length && !/\S/.test(got.at(-1)) && !keepAll) got.pop();
    const body = got.map((l) => (/\S/.test(l) ? l.slice(min) : ""));
    let out;
    if (style[0] === "|") out = body.join("\n");
    else {
      out = "";
      body.forEach((l, k) => {
        if (k === 0) out = l;
        else if (l === "" ) out += "\n";
        else if (body[k - 1] === "" ) out += l;
        else out += ` ${l}`;
      });
    }
    return strip ? out : `${out}\n`;
  }

  function after(rest, ind, lineNo) {
    // What follows "key:" or "-": a value on the same line, a text block, or a block below.
    const r = stripComment(rest).trim();
    if (/^[|>][-+0-9]*$/.test(r)) return textBlock(r, ind);
    if (r !== "") return inlineValue(r, lineNo);
    skip();
    if (i < lines.length) {
      const nextInd = indentOf(lines[i]);
      if (nextInd > ind) return block(nextInd);
      // a list may stand at the same indent as its key
      if (nextInd === ind && /^-(\s|$)/.test(lines[i].trim())) return seq(ind);
    }
    return null;
  }

  function map(ind) {
    const out = {};
    for (;;) {
      skip();
      if (i >= lines.length) break;
      const line = lines[i];
      const cur = indentOf(line);
      if (cur < ind) break;
      if (cur > ind) throw new YamlError("unexpected indent", i + 1);
      const body = line.trim();
      const m = KEY.exec(body);
      if (!m) {
        if (/^-(\s|$)/.test(body)) break;
        throw new YamlError("expected key: value", i + 1);
      }
      let key = m[1];
      if (key[0] === '"' || key[0] === "'") key = plain(key, i + 1);
      const no = i + 1;
      i++;
      out[key] = after(body.slice(m[0].length), ind, no);
    }
    return out;
  }

  function seq(ind) {
    const out = [];
    for (;;) {
      skip();
      if (i >= lines.length) break;
      const line = lines[i];
      if (indentOf(line) !== ind || !/^-(\s|$)/.test(line.trim())) {
        if (indentOf(line) > ind) throw new YamlError("unexpected indent", i + 1);
        break;
      }
      const dash = line.indexOf("-");
      const rest = line.slice(dash + 1);
      const content = rest.trimStart();
      const col = dash + 1 + (rest.length - content.length);
      const no = i + 1;
      if (content === "" || content[0] === "#") {
        i++;
        out.push(after("", ind, no));
      } else if (/^-(\s|$)/.test(content)) {
        lines[i] = " ".repeat(col) + content;
        out.push(seq(col));
      } else if (KEY.test(content) && content[0] !== "[" && content[0] !== "{" && content[0] !== '"' || /^("[^"]*"|'[^']*')\s*:(\s|$)/.test(content)) {
        lines[i] = " ".repeat(col) + content;
        out.push(map(col));
      } else {
        i++;
        const r = stripComment(content).trim();
        out.push(/^[|>][-+0-9]*$/.test(r) ? textBlock(r, ind) : inlineValue(r, no));
      }
    }
    return out;
  }

  const result = block(0);
  skip();
  if (i < lines.length) throw new YamlError("unexpected text", i + 1);
  return result;
}

/** The text as a list of card configs; throws an Error (with .line for YAML) when it can't be read. */
export function parseCards(text, ctx) {
  const src = String(text || "").trim();
  if (!src) return [];
  let data;
  try {
    data = JSON.parse(src);
  } catch {
    data = parseYaml(src);
  }
  if (data && !Array.isArray(data) && typeof data === "object" && !data.type && Array.isArray(data.cards)) data = data.cards;
  const list = Array.isArray(data) ? data : data ? [data] : [];
  for (const c of list) {
    if (!c || typeof c !== "object" || typeof c.type !== "string") throw new Error(tx(ctx || {}, "needType"));
  }
  return list;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let helpersLoading = null;

/**
 * Home Assistant's card helpers. They only exist once its dashboard code has been loaded, which is not
 * the case when HausPanel is the first thing opened. Then the dashboard code is asked for, the way
 * other custom cards do it, and the helpers are waited for.
 */
function cardHelpers() {
  helpersLoading ||= (async () => {
    if (!window.loadCardHelpers) {
      try {
        await Promise.race([customElements.whenDefined("partial-panel-resolver"), sleep(5000)]);
        const resolver = document.createElement("partial-panel-resolver");
        resolver.hass = { panels: [{ url_path: "hp-tmp", component_name: "lovelace" }] };
        resolver._updateRoutes?.();
        await resolver.routerOptions?.routes?.["hp-tmp"]?.load?.();
      } catch { /* the wait below decides */ }
      for (let k = 0; k < 40 && !window.loadCardHelpers; k++) await sleep(150);
    }
    return window.loadCardHelpers ? window.loadCardHelpers() : null;
  })().then((helpers) => {
    if (!helpers) helpersLoading = null; // try again on the next draw
    return helpers;
  });
  return helpersLoading;
}

const errBox = (text) => h("div", { class: "hp-lc-err" }, icon("mdi:alert-circle-outline"), " ", text);

// ---------------------------------------------------------------------------------------------
// On the page
// ---------------------------------------------------------------------------------------------

/** The cards of an own page, built with Home Assistant's card helpers; null when the page has none. */
export function cardsView(ctx, page) {
  if (!page?.cardsText?.trim()) return null;
  const box = h("div", { class: "hp-lc-grid" }, h("style", {}, CSS));
  let list;
  try {
    list = parseCards(page.cardsText, ctx);
  } catch (e) {
    box.append(errBox(`${tx(ctx, "error")}: ${e.message}${e.line ? ` (${tx(ctx, "line")} ${e.line})` : ""}`));
    return box;
  }
  const els = [];
  const hassNow = () => ctx._hass || ctx.hass;
  (async () => {
    let helpers = null;
    try {
      helpers = await cardHelpers();
    } catch { /* handled below */ }
    // Wrappers first, in order: the cards load one after the other and must not swap places.
    const wraps = list.map((cfg) => {
      const w = h("div", { class: `hp-lc${cfg.grid_options?.columns === "full" ? " full" : ""}` });
      box.append(w);
      return w;
    });
    if (!helpers) {
      wraps[0]?.append(errBox(tx(ctx, "noHelpers")));
      return;
    }
    for (let k = 0; k < list.length; k++) {
      try {
        const el = await helpers.createCardElement(list[k]);
        el.hass = hassNow();
        wraps[k].append(el);
        els.push(el);
      } catch (e) {
        wraps[k].append(errBox(`${tx(ctx, "cardError")}: ${e?.message || e}`));
      }
    }
  })();
  box.update = (hass) => {
    for (const el of els) el.hass = hass;
  };
  ctx.live.push(box);
  return box;
}

/**
 * The tile groups of an own page. A page that has cards and no tiles shows only the cards (no "nothing
 * here" under them); in edit mode the group stays, so tiles can still be added.
 */
export function cardsGroups(ctx, container, page, groups) {
  if (!page?.cardsText?.trim() || ctx.editing) return groups;
  return ctx.settings.cont(container).added?.length ? groups : [];
}

// ---------------------------------------------------------------------------------------------
// The window to write them in (Settings → Navigation)
// ---------------------------------------------------------------------------------------------

export function openCardsEditor(ctx, page, store, onDone) {
  const sheet = openSheet(ctx, { title: `${tx(ctx, "title")}: ${page.title}`, subtitle: tx(ctx, "sub") });
  const field = h("textarea", { class: "hp-lc-text", spellcheck: false, placeholder: EXAMPLE }, page.cardsText || "");
  const msg = h("div", { class: "hp-lc-msg" });
  const save = (text) => {
    store.update((s) => {
      const p = s.pages.find((x) => x.id === page.id);
      if (!p) return;
      if (text.trim()) p.cardsText = text;
      else delete p.cardsText;
    });
    sheet.close();
    ctx.rerender?.();
    onDone?.();
  };
  const check = () => {
    try {
      parseCards(field.value, ctx);
    } catch (e) {
      msg.textContent = `${tx(ctx, "error")}: ${e.message}${e.line ? ` (${tx(ctx, "line")} ${e.line})` : ""}`;
      return false;
    }
    msg.textContent = "";
    return true;
  };
  // Tab inserts two spaces instead of leaving the field.
  field.addEventListener("keydown", (e) => {
    if (e.key !== "Tab") return;
    e.preventDefault();
    const { selectionStart: a, selectionEnd: b } = field;
    field.setRangeText("  ", a, b, "end");
  });
  sheet.body.append(
    h("style", {}, CSS),
    field,
    msg,
    h("div", { class: "hp-sheet-actions" },
      page.cardsText ? h("button", { class: "hp-btn ghost danger", onclick: () => save("") }, tx(ctx, "clear")) : null,
      h("button", { class: "hp-btn ghost", onclick: () => sheet.close() }, tx(ctx, "cancel")),
      h("button", { class: "hp-btn primary", onclick: () => { if (check()) save(field.value); } }, tx(ctx, "save"))));
  setTimeout(() => field.focus(), 60);
  return sheet;
}
