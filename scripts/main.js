/*!
 * SF2e Quick Rules
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { MODULE_ID, SETTINGS } from "./constants.js";
import { clearTable, getEntries } from "./entries.js";
import { drawFloatingButton } from "./floating-button.js";
import { QuickRulesApp } from "./quick-rules-app.js";
import { reactToCheck } from "./reactions.js";
import { TableContentApp } from "./table-content-app.js";

// How long after "ready" the rules are read, when nobody opened the window before.
const PRELOAD_DELAY = 5000;

// One edit can call several hooks: an import, or a journal deleted with its pages.
const reloadSoon = foundry.utils.debounce(() => QuickRulesApp.reload(), 100);

Hooks.once("init", () => {
  registerSettings();
  game.keybindings.register(MODULE_ID, "open", {
    name: "Open Quick Rules",
    editable: [{ key: "KeyR", modifiers: ["Alt", "Shift"] }],
    onDown: () => {
      QuickRulesApp.open();
      return true;
    }
  });
  game.modules.get(MODULE_ID).api = {
    open: (entryId) => QuickRulesApp.open(entryId),
    getEntries
  };
});

Hooks.once("ready", () => {
  drawFloatingButton();
  setTimeout(getEntries, PRELOAD_DELAY);
});

// The journals and compendiums that the GM chose are read again when one of them changes, on every client.
for (const type of ["JournalEntry", "JournalEntryPage"]) {
  for (const action of ["create", "update", "delete"]) {
    Hooks.on(`${action}${type}`, (document) => {
      const journal = document.parent ?? document;
      onSourceChange(journal.pack ?? journal.uuid);
    });
  }
}
Hooks.on("updateCompendium", (pack) => onSourceChange(pack.collection));

// Who may see a compendium is in a setting of Foundry's.
for (const action of ["createSetting", "updateSetting"]) {
  Hooks.on(action, ({ key }) => {
    if (key === `core.${foundry.documents.collections.CompendiumCollection.CONFIG_SETTING}`) onTableChange();
  });
}

function onSourceChange(id) {
  if (game.settings.get(MODULE_ID, SETTINGS.sources).includes(id)) onTableChange();
}

function onTableChange() {
  clearTable();
  reloadSoon();
}

Hooks.on("renderChatMessageHTML", (message, html) => {
  const entryId = message.flags[MODULE_ID]?.entry;
  if (!entryId) return;
  html.querySelector(`.${MODULE_ID}.sf-card [data-action=openRule]`)
    ?.addEventListener("click", () => QuickRulesApp.openShared(entryId));
});

Hooks.on("createChatMessage", reactToCheck);

Hooks.on("getSceneControlButtons", (controls) => {
  if (!controls.notes) return;
  controls.notes.tools[MODULE_ID] = {
    name: MODULE_ID,
    title: "Quick Rules",
    icon: "fa-solid fa-book-open",
    button: true,
    order: Object.keys(controls.notes.tools).length,
    onChange: () => QuickRulesApp.open()
  };
});

Hooks.on("renderJournalDirectory", (app, html) => {
  const actions = html.querySelector(".directory-header .header-actions");
  if (!actions || actions.querySelector(`.${MODULE_ID}-open`)) return;
  const button = document.createElement("button");
  button.type = "button";
  button.className = `${MODULE_ID}-open`;
  button.innerHTML = '<i class="fa-solid fa-book-open" inert></i> <span>Quick Rules</span>';
  button.addEventListener("click", () => QuickRulesApp.open());
  actions.append(button);
});

function registerSettings() {
  const { ArrayField, BooleanField, NumberField, StringField } = foundry.data.fields;
  game.settings.registerMenu(MODULE_ID, "tableContent", {
    name: "Table content",
    label: "Choose",
    hint: "Journals of this world and compendiums that are listed and searched with the rules, such as your house rules.",
    icon: "fa-solid fa-book-open",
    type: TableContentApp,
    restricted: true
  });
  game.settings.register(MODULE_ID, SETTINGS.sources, {
    scope: "world",
    config: false,
    type: new ArrayField(new StringField({ required: true, blank: false })),
    default: [],
    onChange: onTableChange
  });
  game.settings.register(MODULE_ID, SETTINGS.floatingButton, {
    name: "Floating button",
    hint: "A button over the canvas that opens the rules. Drag it where it is out of the way.",
    scope: "client",
    config: true,
    type: new StringField({
      required: true,
      choices: { robot: "Robot", "robot-still": "Robot, without animation", icon: "Icon", off: "None" },
      initial: "robot"
    }),
    onChange: drawFloatingButton
  });
  game.settings.register(MODULE_ID, SETTINGS.floatingSize, {
    name: "Size of the robot",
    scope: "client",
    config: true,
    type: new NumberField({ required: true, nullable: false, choices: { 64: "Small", 96: "Medium", 128: "Large" }, initial: 96 }),
    onChange: drawFloatingButton
  });
  game.settings.register(MODULE_ID, SETTINGS.robotReactions, {
    name: "Robot reacts to criticals",
    hint: "The robot cheers or gets scared at critical successes and critical failures, yours or against you.",
    scope: "client",
    config: true,
    type: new BooleanField({ initial: true })
  });
  game.settings.register(MODULE_ID, SETTINGS.floatingPosition, {
    scope: "client",
    config: false,
    type: Object,
    default: { left: 120, top: 120 }
  });
  game.settings.register(MODULE_ID, SETTINGS.textSize, {
    scope: "client",
    config: false,
    type: Number,
    default: 100
  });
  game.settings.register(MODULE_ID, SETTINGS.favorites, {
    scope: "user",
    config: false,
    type: new ArrayField(new StringField({ required: true, blank: false })),
    default: [],
    onChange: () => QuickRulesApp.refresh(["list", "page"])
  });
  // The last rule that a GM put on the players' screens. It is a setting and not a socket message because the server
  // lets only a GM write it: no client has to check who asks. Nothing reads it when the world loads.
  game.settings.register(MODULE_ID, SETTINGS.shown, {
    scope: "world",
    config: false,
    type: Object,
    default: {},
    onChange: ({ entry }, options, userId) => {
      if (entry && userId !== game.userId) QuickRulesApp.openShared(entry);
    }
  });
}
