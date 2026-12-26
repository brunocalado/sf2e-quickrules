/*!
 * SF2e Quick Rules
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { GROUPS } from "./constants.js";
import { traitName } from "./entries.js";

const { TextEditor } = foundry.applications.ux;

/**
 * What the window shows for an entry.
 * @param {import("./entries.js").Entry} entry
 * @param {object} [options]
 * @param {boolean} [options.secrets]  Whether the text keeps what only the GM may read.
 * @returns {Promise<{kind: string, traits: string[], html: string, openable: boolean}>}
 */
export async function readPage(entry, { secrets = game.user.isGM } = {}) {
  const enricher = TextEditor.implementation;
  if (!entry.uuid) {
    const key = CONFIG.PF2E.traitsDescriptions[entry.id.slice("trait:".length)];
    return { kind: GROUPS.trait.one, traits: [], html: await enricher.enrichHTML(`<p>${game.i18n.localize(key)}</p>`), openable: false };
  }

  const document = await fromUuid(entry.uuid);
  if (!document) throw new Error(`${entry.name} (${entry.uuid}) does not exist any more.`);
  if (document.documentName === "JournalEntryPage") {
    return {
      kind: GROUPS[entry.group].one,
      traits: [],
      // The whole page, and not only the section: half of a rule is usually in the paragraph above.
      html: await enricher.enrichHTML(document.text.content, { relativeTo: document, secrets }),
      openable: true
    };
  }

  const isItem = document.documentName === "Item";
  // The system calls an action an "Ability".
  const type = entry.group === "action" ? GROUPS.action.one : game.i18n.localize(CONFIG[document.documentName].typeLabels[document.type]);
  const level = entry.level === null ? null : `Level ${entry.level}`;
  return {
    kind: [type, level, isItem ? readCost(document) : null].filter(Boolean).join(", "),
    traits: isItem ? readTraits(document) : [],
    // The system's own method: it works out the item's numbers, where enrichHTML alone gives "DC 0".
    html: isItem ? (await document.getDescription({ secrets })).value : "",
    openable: true
  };
}

/** The element of a section's heading in a rendered page. The anchor of a name that repeats ends in "$1", "$2"... */
export function findHeading(root, anchor) {
  const { slugifyHeading } = foundry.documents.JournalEntryPage;
  const [slug, place = 0] = anchor.split("$");
  return [...root.querySelectorAll("h1, h2, h3, h4")].filter((heading) => slugifyHeading(heading) === slug)[place] ?? null;
}

/** The part of a rendered page that belongs to an entry: its heading's text, with the headings under it, or the whole page. */
export function readSection(html, { anchor }) {
  const { body } = new DOMParser().parseFromString(html, "text/html");
  const heading = anchor ? findHeading(body, anchor) : null;
  if (heading) {
    const range = new Range();
    range.setStart(body, 0);
    range.setEndAfter(heading);
    range.deleteContents();
    const next = [...body.children].find((node) => /^H[1-4]$/.test(node.nodeName) && node.nodeName <= heading.nodeName);
    if (next) {
      range.setStartBefore(next);
      range.setEndAfter(body.lastChild);
      range.deleteContents();
    }
  }
  return { content: body.innerHTML.trim(), length: body.textContent.trim().length };
}

/** "2 actions" for an action or a feat. A spell's own description already says it. */
function readCost(item) {
  const cost = item.isOfType("action", "feat") ? item.actionCost : null;
  if (!cost) return null;
  if (cost.type === "action") return cost.value === 1 ? "1 action" : `${cost.value} actions`;
  return { reaction: "reaction", free: "free action" }[cost.type] ?? null;
}

function readTraits(item) {
  const labels = Object.assign({}, ...Object.entries(CONFIG.PF2E)
    .filter(([key, value]) => key.endsWith("Traits") && typeof value === "object")
    .map(([, value]) => value));
  return (item.system.traits?.value ?? []).map((slug) => {
    const label = game.i18n.localize(labels[slug] ?? slug);
    return { label, name: traitName(label) };
  });
}
