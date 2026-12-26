/*!
 * SF2e Quick Rules
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { GROUPS, MODULE_ID, SETTINGS, TOOLKIT_ID } from "./constants.js";
import { isReadableBy } from "./entries.js";
import { readPage, readSection } from "./pages.js";

// A longer text would push the rest of the chat out of sight: its card has the button alone.
const LONGEST_CARD = 3000;

/** Posts a rule for everyone, with a button that opens it in their own window. */
export async function sendToChat(entry) {
  await ChatMessage.implementation.create({
    content: await makeCard(entry),
    flags: { [MODULE_ID]: { entry: entry.id } }
  });
}

/**
 * The shared chat card with the rule's text.
 * @param {import("./entries.js").Entry} entry
 * @returns {Promise<string>}
 */
export async function makeCard(entry) {
  // Read again, and not taken from the window: the GM's page has the secrets that everyone would get.
  const { kind, html } = await readPage(entry, { secrets: false });
  const { content, length } = readSection(html, entry);
  const isWhole = length > 0 && length <= LONGEST_CARD;
  // The template takes one plain sentence: it is rendered with a marker, and the rule takes the marker's place.
  const marker = "@@RULE@@";
  const card = await foundry.applications.handlebars.renderTemplate(`modules/${TOOLKIT_ID}/templates/sf2e-design/chat-card.hbs`, {
    module: MODULE_ID,
    source: "Quick Rules",
    kind: GROUPS[entry.group].one,
    icon: "fa-solid fa-book-open",
    title: entry.name,
    subtitle: entry.parent ?? (kind === GROUPS[entry.group].one ? null : kind),
    text: isWhole ? marker : null,
    actions: [{ action: "openRule", label: "Open in Quick Rules", icon: "fa-solid fa-book-open" }]
  });
  return card.replace(`<p>${marker}</p>`, () => `<div class="page-body">${content}</div>`);
}

/** Opens the rule on every other client. The server lets only a GM write a world setting, so no client has to check who asks. */
export async function showToPlayers(entry) {
  // Asked again: a player may have joined, or a permission changed, since the page was drawn.
  const reason = await whyHidden(entry);
  if (reason) return ui.notifications.warn(reason);
  // The time makes two requests for the same rule two different values.
  await game.settings.set(MODULE_ID, SETTINGS.shown, { entry: entry.id, time: Date.now() });
  ui.notifications.info(`Showing ${entry.name} to the players.`);
}

/** The sentence that says why the entry cannot be shown to the players; null when it can. */
export async function whyHidden(entry) {
  if (entry.group !== "table") return isForPlayers(entry) ? null : "Players cannot see this rule: its compendium is hidden from them.";
  // The permission of the table's content can be of each user. Who is not there is not shown anything.
  const document = await fromUuid(entry.uuid);
  const names = game.users.filter((user) => user.active && !user.isGM && !isReadableBy(document, user)).map((user) => user.name);
  if (!names.length) return null;
  return `${game.i18n.getListFormatter().format(names)} cannot see this page. Its permission is the journal's or the compendium's.`;
}

/** Whether players may read an entry of the system: some of its packs are the GM's alone. */
export function isForPlayers(entry) {
  if (!entry.uuid) return true;
  const { collection } = foundry.utils.parseUuid(entry.uuid);
  const level = CONST.DOCUMENT_OWNERSHIP_LEVELS[collection.ownership.PLAYER] ?? 0;
  return level >= CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER;
}
