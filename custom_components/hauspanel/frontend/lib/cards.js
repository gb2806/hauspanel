// Lovelace cards on your own pages, on Home, Rooms and the other screens (add-on).
//
// A screen can show any Home Assistant card (built-in or custom, like Mushroom or Mini Graph) above its
// tiles. In edit mode every screen has "Add card"; the cards are written as YAML (or JSON). For own pages
// the same text is in Settings → Navigation → the card icon next to the page. They are built with Home
// Assistant's own card helpers, so they behave exactly as on a normal dashboard.
//
// Kept in one file on purpose: the rest of HausPanel only calls cardsView(), cardsGroups(), tabCards()
// and openCardsEditor() (see hauspanel.js and settings.js), so an update of HausPanel rarely collides.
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
    add: "Karte hinzufügen",
    narrower: "Schmaler",
    wider: "Breiter",
    edit: "Karte bearbeiten",
    remove: "Karte entfernen",
    up: "Nach vorn",
    down: "Nach hinten",
    removeQ: "Diese Karte von der Seite entfernen?",
    oneTitle: "Karte",
    oneSub: "Die Karte als YAML oder JSON, so wie im Code-Editor von Home Assistant. Mehrere Karten als Liste gehen auch.",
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
    add: "Add card",
    narrower: "Narrower",
    wider: "Wider",
    edit: "Edit card",
    remove: "Remove card",
    up: "Move earlier",
    down: "Move later",
    removeQ: "Remove this card from the page?",
    oneTitle: "Card",
    oneSub: "The card as YAML or JSON, as in Home Assistant's code editor. A list of several cards works too.",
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
.hp-lc-root { container-type: inline-size; }
.hp-lc-grid { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: 14px; margin: 0 0 14px; align-items: start; }
.hp-lc-grid:empty { display: none; }
/* Three cards in a row on a wide screen, two on a middle one, one on a narrow one; "columns" (1 to 12) or "full" in grid_options set it by hand. */
.hp-lc { position: relative; display: flex; flex-direction: column; gap: 14px; grid-column: span var(--hp-span, 4); }
@container (max-width: 900px) { .hp-lc { grid-column: span var(--hp-span-m, 6); } }
@container (max-width: 560px) { .hp-lc { grid-column: 1 / -1; } }
.hp-lc > * { min-width: 0; }
.hp-lc { --hp-pop: var(--hp-sheet, #1e1a1f); }
.hp-root.light-bg .hp-lc { --hp-pop: #fbf7f4; }
/* The card itself is glass like the tiles. Windows a card opens (more info, details) get a solid colour:
   the glass is almost see-through, and the cards behind would shine through. */
.hp-lc { --ha-card-background: var(--hp-glass); --card-background-color: var(--hp-pop);
  --ha-dialog-surface-background: var(--hp-pop); --mdc-theme-surface: var(--hp-pop);
  --primary-background-color: var(--hp-pop); --secondary-background-color: var(--hp-pop);
  --ha-card-border-radius: var(--hp-radius, 18px); --ha-card-border-width: 1px; --ha-card-border-color: var(--hp-border);
  --primary-text-color: var(--hp-text); --secondary-text-color: var(--hp-sub); --ha-card-box-shadow: none; }
.hp-lc-err { padding: 12px 14px; border-radius: var(--hp-radius, 18px); border: 1px dashed var(--hp-border); color: var(--hp-sub); font-size: 13px; }
/* Edit mode: a bar on every card; the card itself does not react to taps. */
.hp-lc-bar { display: none; position: absolute; top: 6px; right: 6px; z-index: 5; gap: 2px; padding: 3px; border-radius: 999px;
  background: var(--hp-sheet, #1e1a1f); border: 1px solid var(--hp-border); color: #f7efe9; }
.editing .hp-lc-bar { display: flex; flex-wrap: wrap; justify-content: flex-end; max-width: calc(100% - 12px); }
.hp-lc-bar .hp-round { width: 34px; height: 34px; }
/* Room around the "add card" button, so it neither sticks to the cards above nor to the tiles below. */
.hp-lc-root > .hp-edit-tools { margin: 22px 0 24px; }
.editing .hp-lc-grid { margin-bottom: 0; }
.editing .hp-lc-grid:empty { display: none; }
.hp-lc-bar .hp-round[disabled] { opacity: .3; }
.editing .hp-lc { min-height: 56px; outline: 1.5px dashed var(--hp-border); outline-offset: 3px; border-radius: var(--hp-radius, 18px); }
.editing .hp-lc > :not(.hp-lc-bar) { pointer-events: none; }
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

/** One card (or one wrapper with a `cards:` list) of text, as it is stored. JSON is kept on one line. */
const oneLine = (v) => JSON.stringify(v);

/**
 * The stored text as one text per card. A YAML list is cut at its top-level dashes, so each card keeps its
 * own comments and layout; a JSON list is cut into its cards; anything else is one card.
 */
export function splitCards(text) {
  const src = String(text || "").replace(/\t/g, "  ").replace(/\r\n?/g, "\n");
  if (!src.trim()) return [];
  if (/^\s*[[{]/.test(src)) {
    try {
      const data = JSON.parse(src);
      if (Array.isArray(data)) return data.map(oneLine);
      if (data && typeof data === "object") return [oneLine(data)];
    } catch { /* it is YAML in flow style: handled as text below */ }
  }
  const lines = src.split("\n");
  const first = lines.find((l) => /\S/.test(l) && !/^\s*#/.test(l));
  if (!first || !/^-(\s|$)/.test(first)) return [src.trim()];
  const out = [];
  let cur = null;
  let pre = []; // comments and blank lines before the next dash go with that card
  for (const line of lines) {
    if (/^-(\s|$)/.test(line)) {
      if (cur) out.push(cur);
      cur = [...pre, line];
      pre = [];
    } else if (cur && (/^\s/.test(line))) {
      // belongs to the current card (indented or blank inside it)
      cur.push(line);
    } else if (!/\S/.test(line) || /^\s*#/.test(line)) {
      if (cur) cur.push(line);
      else pre.push(line);
    } else {
      cur?.push(line);
    }
  }
  if (cur) out.push(cur);
  return out.map((chunk) => {
    const k = chunk.findIndex((l) => /^-(\s|$)/.test(l));
    const m = /^-(\s*)/.exec(chunk[k]);
    const col = m[1].length ? 1 + m[1].length : 2;
    const body = chunk.map((l, j) => {
      if (j < k) return l.replace(/^#\s?/, "# ");
      if (j === k) return l.slice(Math.min(col, l.length));
      return l.slice(0, col).trim() === "" ? l.slice(col) : l;
    });
    return body.join("\n").trim();
  }).filter(Boolean);
}

/** The reverse of splitCards: the texts of all cards as one YAML list. */
export function joinCards(items) {
  return items.map((text) => text.split("\n").map((l, k) => (k === 0 ? `- ${l}` : /\S/.test(l) ? `  ${l}` : l)).join("\n")).join("\n");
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
// The width of a card (grid_options.columns in its own text)
// ---------------------------------------------------------------------------------------------

/** The steps of the width buttons, in twelfths of the row. */
const WIDTHS = [3, 4, 6, 8, 12];

/** The text of one card with grid_options.columns set to n (the rest of the text stays as it is). */
export function withColumns(text, n) {
  const src = String(text || "").trim();
  if (/^[[{]/.test(src)) {
    try {
      const d = JSON.parse(src);
      if (d && typeof d === "object" && !Array.isArray(d)) {
        d.grid_options = { ...(d.grid_options || {}), columns: n };
        return JSON.stringify(d);
      }
    } catch { /* YAML in flow style: handled below */ }
  }
  const lines = src.split("\n");
  const at = lines.findIndex((l) => /^grid_options\s*:/.test(l));
  if (at < 0) return `${src}\ngrid_options:\n  columns: ${n}`;
  let end = at + 1;
  while (end < lines.length && (!/\S/.test(lines[end]) || /^\s/.test(lines[end]))) end++;
  const inline = lines[at].replace(/^grid_options\s*:/, "").trim();
  if (inline && inline[0] !== "#") {
    // grid_options: { columns: 6, rows: 2 } on one line
    let obj = {};
    try { obj = parseYaml(`x: ${inline}`).x || {}; } catch { obj = {}; }
    const body = Object.entries({ ...obj, columns: n }).map(([k, v]) => `  ${k}: ${JSON.stringify(v)}`);
    lines.splice(at, 1, "grid_options:", ...body);
    return lines.join("\n");
  }
  const block = lines.slice(at + 1, end);
  const ci = block.findIndex((l) => /^\s+columns\s*:/.test(l));
  if (ci >= 0) {
    const row = at + 1 + ci;
    lines[row] = lines[row].replace(/(columns\s*:).*$/, `$1 ${n}`);
  } else {
    const ind = (block.find((l) => /\S/.test(l))?.match(/^\s+/) || ["  "])[0];
    lines.splice(at + 1, 0, `${ind}columns: ${n}`);
  }
  return lines.join("\n");
}

// ---------------------------------------------------------------------------------------------
// On the page
// ---------------------------------------------------------------------------------------------

/** The width of a card in the 12 column grid: "full" or a number in grid_options.columns, else null (automatic). */
function spanOf(configs) {
  for (const c of configs) {
    const col = c?.grid_options?.columns;
    if (col === "full") return 12;
    if (Number.isFinite(Number(col)) && Number(col) >= 1) return Math.min(12, Math.round(Number(col)));
  }
  return null;
}

/** A card that says nothing about its width: a single one fills the row, two share it, more go three across. */
const defaultSpan = (n) => (n <= 1 ? 12 : n === 2 ? 6 : 4);
const defaultSpanMid = (n) => (n <= 1 ? 12 : 6);

// Where the cards of a screen are kept: an own page keeps them with itself (cardsText), Home, Rooms and the
// other screens in settings.tabCards, under the name of the screen. Those are given as { id: "tab:home" }.
const tabKey = (page) => (String(page?.id).startsWith("tab:") ? String(page.id).slice(4) : null);
const textOf = (ctx, page) => {
  const k = tabKey(page);
  if (k) return ctx.settings.s.tabCards?.[k] || "";
  return (ctx.settings.s.pages.find((x) => x.id === page.id) || page).cardsText || "";
};
const cardsOf = (ctx, page) => splitCards(textOf(ctx, page));

/** The cards of a screen, built with Home Assistant's card helpers. In edit mode: with their buttons and "Add card". */
export function cardsView(ctx, page) {
  const items = cardsOf(ctx, page);
  if (!items.length && !ctx.editing) return null;
  const root = h("div", { class: "hp-lc-root" }, h("style", {}));
  root.firstChild.textContent = CSS;
  const grid = h("div", { class: "hp-lc-grid" });
  root.append(grid);
  const els = [];
  const hassNow = () => ctx._hass || ctx.hass;
  const jobs = [];

  items.forEach((text, k) => {
    const wrap = h("div", { class: "hp-lc" });
    grid.append(wrap);
    let configs = [];
    try {
      configs = parseCards(text, ctx);
    } catch (e) {
      wrap.append(errBox(`${tx(ctx, "error")}: ${e.message}${e.line ? ` (${tx(ctx, "line")} ${e.line})` : ""}`));
    }
    const own = spanOf(configs);
    const span = own ?? defaultSpan(items.length);
    wrap.style.setProperty("--hp-span", String(span));
    wrap.style.setProperty("--hp-span-m", String(own ?? defaultSpanMid(items.length)));
    if (ctx.editing) wrap.append(cardBar(ctx, page, items, k, span));
    if (configs.length) jobs.push({ wrap, configs });
  });

  if (ctx.editing) {
    root.append(h("div", { class: "hp-edit-tools" },
      h("button", { class: "hp-chip", onclick: () => openCardEditor(ctx, page, null) }, icon("mdi:plus"), tx(ctx, "add"))));
  }

  if (jobs.length) {
    (async () => {
      let helpers = null;
      try {
        helpers = await cardHelpers();
      } catch { /* handled below */ }
      for (const { wrap, configs } of jobs) {
        if (!helpers) {
          wrap.prepend(errBox(tx(ctx, "noHelpers")));
          continue;
        }
        for (const cfg of configs) {
          try {
            const el = await helpers.createCardElement(cfg);
            el.hass = hassNow();
            wrap.prepend(el);
            els.push(el);
          } catch (e) {
            wrap.prepend(errBox(`${tx(ctx, "cardError")}: ${e?.message || e}`));
          }
        }
      }
    })();
  }
  root.update = (hass) => {
    for (const el of els) el.hass = hass;
  };
  ctx.live.push(root);
  return root;
}

/**
 * The tile groups of an own page. A page that has cards and no tiles shows only the cards (no "nothing
 * here" under them); in edit mode the group stays, so tiles can still be added.
 */
export function cardsGroups(ctx, container, page, groups) {
  if (!cardsOf(ctx, page).length || ctx.editing) return groups;
  return ctx.settings.cont(container).added?.length ? groups : [];
}

const TAB_CARDS = new Set(["home", "rooms", "media", "energy", "security"]);

/**
 * Cards on Home, Rooms, Media, Energy and Security: put above the content of the finished view. The Security and
 * Focus layouts and a single room on a phone have their own arrangement and are left as they are.
 */
export function tabCards(ctx, view, tab, layout) {
  if (!TAB_CARDS.has(tab) || layout === "security" || layout === "focus" || ctx.phoneRoom) return view;
  const sel = ".hp-side-main, .hp-layout";
  const host = view?.matches?.(sel) ? view : view?.querySelector?.(sel);
  if (!host) return view;
  const box = cardsView(ctx, { id: `tab:${tab}` });
  if (!box) return view;
  const title = host.querySelector(":scope > .hp-side-title");
  if (title) title.after(box);
  else host.prepend(box);
  return view;
}

// ---------------------------------------------------------------------------------------------
// Changing the cards
// ---------------------------------------------------------------------------------------------

/** Stores the cards of a screen (one text per card). */
function save(ctx, page, items) {
  const text = items.length ? joinCards(items) : "";
  ctx.settings.update((s) => {
    const k = tabKey(page);
    if (k) {
      s.tabCards = { ...(s.tabCards || {}) };
      if (text) s.tabCards[k] = text;
      else delete s.tabCards[k];
      if (!Object.keys(s.tabCards).length) delete s.tabCards;
      return;
    }
    const p = s.pages.find((x) => x.id === page.id);
    if (!p) return;
    if (text) p.cardsText = text;
    else delete p.cardsText;
  });
  ctx.rerender?.();
}

function cardBar(ctx, page, items, k, span) {
  const move = (to) => {
    const list = cardsOf(ctx, page);
    [list[k], list[to]] = [list[to], list[k]];
    save(ctx, page, list);
  };
  const width = (dir) => {
    const to = dir < 0 ? [...WIDTHS].reverse().find((w) => w < span) : WIDTHS.find((w) => w > span);
    if (!to) return;
    const list = cardsOf(ctx, page);
    list[k] = withColumns(list[k], to);
    save(ctx, page, list);
  };
  const btn = (name, label, onclick, disabled) => h("button", { class: "hp-round ghost", "aria-label": label, title: label, disabled, onclick }, icon(name));
  return h("div", { class: "hp-lc-bar" },
    btn("mdi:arrow-left", tx(ctx, "up"), () => move(k - 1), k === 0),
    btn("mdi:arrow-right", tx(ctx, "down"), () => move(k + 1), k === items.length - 1),
    btn("mdi:arrow-collapse-horizontal", tx(ctx, "narrower"), () => width(-1), span <= WIDTHS[0]),
    btn("mdi:arrow-expand-horizontal", tx(ctx, "wider"), () => width(1), span >= 12),
    btn("mdi:pencil", tx(ctx, "edit"), () => openCardEditor(ctx, page, k)),
    btn("mdi:delete-outline", tx(ctx, "remove"), () => ctx.confirm({
      title: tx(ctx, "remove"), text: tx(ctx, "removeQ"), ok: tx(ctx, "remove"), danger: true,
      onOk: () => {
        const list = cardsOf(ctx, page);
        list.splice(k, 1);
        save(ctx, page, list);
      },
    })));
}

/** The window to write a card in. A text with several cards becomes several. */
function editorSheet(ctx, { title, subtitle, text, onSave, onClear }) {
  const sheet = openSheet(ctx, { title, subtitle });
  const field = h("textarea", { class: "hp-lc-text", spellcheck: false, placeholder: EXAMPLE });
  field.value = text;
  const msg = h("div", { class: "hp-lc-msg" });
  const check = () => {
    try {
      if (field.value.trim()) parseCards(field.value, ctx);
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
    h("style", {}),
    field,
    msg,
    h("div", { class: "hp-sheet-actions" },
      onClear ? h("button", { class: "hp-btn ghost danger", onclick: () => { sheet.close(); onClear(); } }, tx(ctx, "clear")) : null,
      h("button", { class: "hp-btn ghost", onclick: () => sheet.close() }, tx(ctx, "cancel")),
      h("button", { class: "hp-btn primary", onclick: () => { if (check()) { sheet.close(); onSave(field.value); } } }, tx(ctx, "save"))));
  sheet.body.firstChild.textContent = CSS;
  setTimeout(() => field.focus(), 60);
  return sheet;
}

/** Add a card (index null) or edit the one at `index`, from the buttons on the screen. */
export function openCardEditor(ctx, page, index) {
  const list = cardsOf(ctx, page);
  return editorSheet(ctx, {
    title: tx(ctx, index === null ? "add" : "edit"),
    subtitle: tx(ctx, "oneSub"),
    text: index === null ? "" : list[index] || "",
    onSave: (text) => {
      const now = cardsOf(ctx, page);
      const parts = splitCards(text);
      if (index === null) now.push(...parts);
      else now.splice(index, 1, ...parts);
      save(ctx, page, now);
    },
  });
}

/** Settings → Navigation: all cards of the page as one text. */
export function openCardsEditor(ctx, page, store, onDone) {
  const list = cardsOf(ctx, page);
  return editorSheet(ctx, {
    title: `${tx(ctx, "title")}: ${page.title}`,
    subtitle: tx(ctx, "sub"),
    text: joinCards(list),
    onSave: (text) => {
      save(ctx, page, splitCards(text));
      onDone?.();
    },
    onClear: list.length ? () => { save(ctx, page, []); onDone?.(); } : null,
  });
}
