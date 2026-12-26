/*!
 * SF2e Quick Rules
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

/** @typedef {import("./entries.js").Entry} Entry */

// What a group adds to the score of a match. It does one job: a rule that only mentions the word (200 + 185)
// stays below a feat named after it (500 + 20), and above a feat that mentions it too (200 + 20).
const GROUP_WEIGHT = {
  // Of two entries with the same name, the table's comes first.
  table: 195,
  condition: 190, rule: 185, action: 180, trait: 175, ability: 150, gm: 140, spell: 30, feat: 20, character: 10, stat: 5, gear: 0
};

// What people type, and the name the system gives it. Only names that a search does not find by itself.
const ALIASES = {
  "flat-footed": "off-guard",
  "attack of opportunity": "reactive strike",
  "map": "multiple attack penalty",
  "dc by level": "dcs by level",
  "level-based dcs": "dcs by level",
  "fall damage": "falling",
  "suffocation": "drowning and suffocating",
  "bonuses and penalties": "bonuses",
  "range increment": "range",
  "greater cover": "cover",
  "lesser cover": "cover",
  "zero-g": "zero gravity",
  "microgravity": "zero gravity",
  "encounter roles": "creature xp and role"
};

/** The entries with their searchable form worked out, once. */
export function prepare(entries) {
  return entries.map((entry) => {
    const name = entry.name.toLowerCase();
    // "deity" has to find "Deities", which does not start with it.
    const words = split(name).flatMap((word) => (word.endsWith("ies") ? [word, `${word.slice(0, -3)}y`] : word));
    return { entry, name, words, text: entry.text.toLowerCase() };
  });
}

/**
 * The entries that match, best first.
 * @param {ReturnType<typeof prepare>} index
 * @param {string} query
 * @returns {{entry: Entry, inText: boolean}[]}  "inText" says that the name alone would not have matched.
 */
export function search(index, query) {
  const wanted = parse(query);
  if (!wanted.words.length) return [];
  const found = [];
  for (const item of index) {
    const score = match(item, wanted);
    if (score) found.push({ ...item, inText: score < 500, score: score + GROUP_WEIGHT[item.entry.group] });
  }
  return found
    .sort((a, b) => b.score - a.score || a.name.length - b.name.length || a.name.localeCompare(b.name))
    .map(({ entry, inText }) => ({ entry, inText }));
}

/** What to mark in a text that matched: the whole query where it appears, or else each of its words. */
export function highlighter(query, text) {
  const { escaped, phrase, words } = parse(query);
  if (!words.length) return null;
  return phrase.test(text.toLowerCase())
    ? new RegExp(`\\b(${escaped})`, "gi")
    : new RegExp(`\\b((?:${words.join("|")})\\w*)`, "gi");
}

function match({ entry, name, words, text }, wanted) {
  // Of two rules with the name that was typed, the page comes before the heading inside another page.
  // A class comes between the two: "envoy" means the class, not what an envoy does on a starship.
  if (name === wanted.query) return entry.group === "character" ? 1174 : entry.parent ? 998 : 1000;
  // An adjustment of creatures goes by its first word: "weak" is one, and not only the start of "Weakness".
  if (name === `${wanted.query} adjustments`) return 998;
  if (wanted.words.every((word) => words.some((own) => own.startsWith(word)))) return name.startsWith(wanted.query) ? 540 : 500;
  const times = text.match(wanted.phrases)?.length ?? 0;
  if (times) return 200 + 8 * Math.min(times, 5);
  return wanted.tests.every((test) => test.test(name) || test.test(text)) ? 100 : 0;
}

function parse(typed) {
  const cleaned = typed.toLowerCase().trim().replace(/\s+/g, " ");
  const query = ALIASES[cleaned] ?? cleaned;
  const words = split(query).map(stem);
  const escaped = RegExp.escape(query);
  return {
    query, words, escaped,
    phrase: new RegExp(`\\b${escaped}`),
    phrases: new RegExp(`\\b${escaped}`, "g"),
    tests: words.map((word) => new RegExp(`\\b${word}`))
  };
}

const split = (text) => text.split(/[^a-z0-9]+/).filter(Boolean);

/** "hacking" and "hacks" find what "hack" finds. */
const stem = (word) => (word.length > 4 ? word.replace(/(ings?|ed|es|s)$/, "") : word);
