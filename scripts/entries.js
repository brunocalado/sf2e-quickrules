/*!
 * SF2e Quick Rules
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { COVERED, GROUPS, JOURNALS, MODULE_ID, RULES, SETTINGS } from "./constants.js";

/**
 * One thing a search can return.
 * @typedef {object} Entry
 * @property {string} id       Stable: the document's UUID, `<page uuid>#<heading slug>`, or `trait:<slug>`.
 * @property {string} group    A key of GROUPS.
 * @property {string} name
 * @property {string} text     Plain text, for searching. Never shown as a page.
 * @property {string|null} uuid    The document to open; null for a trait.
 * @property {string|null} anchor  The heading's slug inside its page.
 * @property {string|null} parent  The page's name, for a section.
 * @property {number|null} level
 * @property {{label: string, order: number}|null} shelf  Where it is listed inside its group; null in a group of one list.
 * @property {string[]} replaces  Ids of entries of the system that are not listed because this one has their text.
 */

const TRAITS = "system.traits.value";
const ITEM_FIELDS = ["system.description.value", "system.level.value", TRAITS];
const ACTOR_FIELDS = ["system.details.level.value", TRAITS];

let entries = null;

/** The part that does not change while the world is open. Reading it takes about a second. */
let systemEntries = null;

/**
 * Every entry this user may see. The packs are read once; later callers share the same promise.
 * @returns {Promise<Entry[]>}
 */
export function getEntries() {
  entries ??= read().catch((error) => {
    clearEntries();
    throw error;
  });
  return entries;
}

/** Forgets what was read, so that the next caller reads the packs again. */
export function clearEntries() {
  entries = null;
  systemEntries = null;
}

/** Forgets only the table's content: the next caller gets a new promise, and the system is not read again. */
export function clearTable() {
  entries = null;
}

async function read() {
  systemEntries ??= readSystem();
  return (await Promise.all([readTable(), systemEntries])).flat();
}

async function readSystem() {
  const found = [];
  const rules = await readRules();
  const pages = [...rules.map((entry) => ({ entry })), ...(await readJournals(rules))];
  const replaced = new Set(pages.filter((page) => page.replaces).map((page) => `${page.replaces}:${page.entry.name}`));

  for (const [group, { packs }] of Object.entries(GROUPS)) {
    found.push(...pages.filter((page) => page.entry.group === group).map((page) => page.entry));
    for (const id of packs) {
      for (const document of await readPack(id)) {
        if (replaced.has(`${id}:${document.name}`)) continue;
        const level = document.system?.level?.value ?? document.system?.details?.level?.value ?? null;
        const shelf = shelfOf(group, { pack: id, level, traits: document.system?.traits?.value });
        found.push(entry(group, document.name, { ...readFields(document), level, shelf }));
      }
    }
  }
  return [...found, ...(await readTraits())];
}

function entry(group, name, data) {
  return { id: null, group, name: name.trim(), text: "", uuid: null, anchor: null, parent: null, level: null, shelf: null, replaces: [], ...data };
}

const readFields = ({ uuid, system }) => ({ id: uuid, uuid, text: toPlainText(system?.description?.value) });

/** By level, also for feats: "what can I take at level 4" is the question. A spell's page says "Level", not "Rank". */
function shelfOf(group, { pack, level = null, traits = [] }) {
  const { shelves } = GROUPS[group];
  if (!shelves) return null;
  if (shelves !== "level") return { label: shelves[pack], order: Object.keys(shelves).indexOf(pack) };
  // The system stores a cantrip as level 1.
  if (group === "spell" && traits.includes("cantrip")) return { label: "Cantrips", order: -100 };
  return level === null ? { label: "No level", order: 100 } : { label: `Level ${level}`, order: level };
}

async function readPack(id) {
  const pack = game.packs.get(id);
  if (!pack?.visible) return [];
  return pack.getIndex({ fields: pack.documentName === "Actor" ? ACTOR_FIELDS : ITEM_FIELDS });
}

/* -------------------------------------------- */
/*  The table's content                         */
/* -------------------------------------------- */

/**
 * The journal of the world or the compendium that a source names. Null when it is gone, or is of a type that is not read:
 * a creature is not a rule, and its sheet would show players what is the GM's.
 * @param {string} id  A journal's UUID, or a compendium's id.
 */
export function findSource(id) {
  if (id.startsWith("JournalEntry.")) return game.journal.get(id.slice("JournalEntry.".length)) ?? null;
  const pack = game.packs.get(id);
  return ["Item", "JournalEntry"].includes(pack?.documentName) ? pack : null;
}

/** Read where they are, and not copied, so that who sees what stays Foundry's own permission on the page or the compendium. */
async function readTable() {
  return (await Promise.all(game.settings.get(MODULE_ID, SETTINGS.sources).map(async (id) => {
    try {
      return await readSource(id);
    } catch (error) {
      // A broken compendium of another module does not take the rules away.
      console.error(`${MODULE_ID} | "${id}" could not be read.`, error);
      return [];
    }
  }))).flat();
}

async function readSource(id) {
  const source = findSource(id);
  if (!source) return [];
  const isPack = source instanceof foundry.documents.collections.CompendiumCollection;
  if (isPack && !source.visible) return [];
  if (source.documentName === "Item") {
    const items = await source.getIndex({ fields: ITEM_FIELDS });
    return items.map((item) => entry("table", item.name, { ...readFields(item), level: item.system?.level?.value ?? null }));
  }
  return (isPack ? await source.getDocuments() : [source])
    .flatMap((journal) => journal.pages.contents)
    .filter((page) => page.type === "text" && page.text.content && isReadableBy(page, game.user))
    .flatMap((page) => readSections(page, "table"));
}

/** Both are asked: a page may be hidden in a compendium that is not, and Foundry opens the pages of a LIMITED compendium. */
export function isReadableBy(document, user) {
  const { compendium } = document;
  return (!compendium || compendium.testUserPermission(user, "OBSERVER")) && document.testUserPermission(user, "OBSERVER");
}

/* -------------------------------------------- */
/*  Journals                                    */
/* -------------------------------------------- */

/** This module's own pages, one entry for each heading. */
async function readRules() {
  const pack = game.packs.get(RULES.pack);
  if (!pack?.visible) return [];
  const journals = await pack.getDocuments();
  return journals.filter((journal) => journal.id !== RULES.licence)
    .flatMap((journal) => journal.pages.contents.sort((a, b) => a.sort - b.sort))
    .flatMap((page) => readSections(page, RULES.gm.includes(page.parent.id) ? "gm" : "rule"));
}

/** Notes on our entry which one of the system's it stands for: the heading of the same name, or else the page. */
function replace(old, title, rules) {
  const name = old.name.toLowerCase();
  const same = rules.filter((rule) => rule.name.toLowerCase() === name);
  const ours = same.find((rule) => rule.parent === title) ?? same[0] ?? rules.find((rule) => rule.name === title && !rule.parent);
  ours.replaces.push(old.id);
}

async function readJournals(rules) {
  const pack = game.packs.get(JOURNALS.pack);
  if (!pack?.visible) return [];
  const { pack: _, ...sources } = JOURNALS;
  const wanted = Object.values(sources);
  const journals = await pack.getDocuments({ _id__in: wanted.map((source) => source.id) });
  const classes = new Set(game.packs.get("sf2e.classes")?.index.map((item) => item.name));
  return wanted.flatMap((source) => {
    const pages = journals.find((journal) => journal.id === source.id)?.pages.contents ?? [];
    return pages
      .filter((page) => page.text?.content && page.name !== "Index" && !source.skip?.includes(page.id))
      .sort((a, b) => a.sort - b.sort)
      .flatMap((page) => {
        // Without our pack, the system's page is all there is.
        if (rules.length && COVERED[page.id]) {
          for (const old of readSections(page, source.group)) replace(old, COVERED[page.id], rules);
          return [];
        }
        if (source.sections) return readSections(page, source.group).map((section) => ({ entry: section }));
        const name = source.suffix && classes.has(page.name) ? `${page.name} ${source.suffix}` : page.name;
        const text = toPlainText(page.text.content);
        // Some pages of these journals hold only a picture or a divider.
        if (!text) return [];
        // The classes and ancestries of the journals share the shelf of their pack.
        const shelf = shelfOf(source.group, { pack: source.replaces ?? "archetypes" });
        return [{ entry: entry(source.group, name, { id: page.uuid, uuid: page.uuid, text, shelf }), replaces: source.replaces }];
      });
  });
}

/** The page, and one entry for each of its headings. The text belongs to the nearest heading above it. */
function readSections(page, group) {
  const { body } = new DOMParser().parseFromString(page.text.content, "text/html");
  removeSecrets(body);
  const own = { name: page.name, anchor: null, html: "" };
  const sections = [own];
  let current = own;
  for (const node of body.childNodes) {
    const title = /^H[1-4]$/.test(node.nodeName) ? node.innerHTML : "";
    // "Attack Potency<span>2nd</span>": the span floats to the right, so there is no space between them.
    const name = toPlainText(title.replaceAll("<span", " <span"));
    if (!name) current.html += node.outerHTML ?? foundry.utils.escapeHTML(node.textContent);
    // A heading that repeats the page's name is the page itself.
    else if (name.toLowerCase() === page.name.toLowerCase()) current = own;
    else {
      const slug = foundry.documents.JournalEntryPage.slugifyHeading(toPlainText(title));
      const same = sections.filter((section) => section.slug === slug).length;
      current = { name, slug, anchor: same ? `${slug}$${same}` : slug, html: "" };
      sections.push(current);
    }
  }
  return sections.map(({ name, anchor, html }) => entry(group, name, {
    id: anchor ? `${page.uuid}#${anchor}` : page.uuid,
    uuid: page.uuid,
    text: toPlainText(html),
    anchor,
    parent: anchor ? page.name : null
  }));
}

/* -------------------------------------------- */
/*  Traits                                      */
/* -------------------------------------------- */

/** "Deadly d8" and "Area (Burst 10 ft.)" are one rule each, whatever the number. */
export function traitName(label) {
  return label.replace(/\s*(\(|\+?d?\d).*$/, "").trim();
}

/** The traits that some document of the system uses; the rest of the system's list is Pathfinder's. */
async function readTraits() {
  // The system keeps reload in a field of the weapon and not among its traits.
  const used = new Set(["reload"]);
  // Creature packs are hidden from players, but their traits are rules: only the slugs are taken from them.
  const packs = game.packs.filter((pack) => pack.metadata.packageName === "sf2e"
    && ["Actor", "Item"].includes(pack.documentName));
  for (const pack of packs) {
    for (const document of await pack.getIndex({ fields: [TRAITS] })) {
      for (const trait of document.system?.traits?.value ?? []) used.add(trait);
    }
  }
  const { traitsDescriptions } = CONFIG.PF2E;
  const labels = Object.assign({}, ...Object.entries(CONFIG.PF2E)
    .filter(([key, value]) => key.endsWith("Traits") && typeof value === "object")
    .map(([, value]) => value));
  const found = new Map();
  for (const slug of used) {
    if (!traitsDescriptions[slug]) continue;
    const name = traitName(slug === "reload" ? "Reload" : game.i18n.localize(labels[slug] ?? slug));
    if (found.has(name)) continue;
    const text = toPlainText(game.i18n.localize(traitsDescriptions[slug]));
    found.set(name, entry("trait", name, { id: `trait:${slug}`, text }));
  }
  return [...found.values()];
}

/* -------------------------------------------- */
/*  Text                                        */
/* -------------------------------------------- */

const BLOCK_END = /<\/(p|li|h\d|td|th|tr|div|dt|dd|section|blockquote)>|<br\s*\/?>|<hr\s*\/?>/gi;

/** HTML of the system to plain text, with every enricher replaced by its label. */
export function toPlainText(html) {
  if (!html) return "";
  return strip(html)
    .replace(/@Localize\[([^\]]+)\]/g, (_, key) => strip(game.i18n.localize(key)))
    .replace(/(?:@\w+\[(?:[^[\]]|\[[^\]]*\])*\]|\[\[.*?\]\]+)(?:\{([^}]*)\})?/g, (_, label) => label ?? " ")
    .replace(/\s+/g, " ")
    .trim();
}

function strip(html) {
  // The space keeps the last word of a cell apart from the first of the next.
  const { body } = new DOMParser().parseFromString(html.replace(BLOCK_END, " $&"), "text/html");
  removeSecrets(body);
  return body.textContent;
}

/** What Foundry and the system take out of the page a player reads. A search would give it away: the page is found by it. */
function removeSecrets(root) {
  if (game.user.isGM) return;
  for (const element of root.querySelectorAll("section.secret:not(.revealed), [data-visibility=gm], [data-visibility=owner], [data-visibility=none]")) {
    element.remove();
  }
}
