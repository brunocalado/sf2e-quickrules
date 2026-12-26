/*!
 * SF2e Quick Rules
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { MODULE_ID, SETTINGS, TOOLKIT_ID } from "./constants.js";
import { findSource } from "./entries.js";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

const PACK_TYPES = { Item: "Items", JournalEntry: "Journals" };

/** Where the GM chooses the journals and the compendiums that are read with the rules. */
export class TableContentApp extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: `${MODULE_ID}-table-content`,
    tag: "form",
    classes: [MODULE_ID, TOOLKIT_ID, "sf-window", "themed", "theme-dark", "table-content-window"],
    window: { title: "Table content", icon: "fa-solid fa-book-open", resizable: true },
    position: { width: 520, height: 640 },
    form: { handler: this.prototype._onSave, closeOnSubmit: true },
    actions: { removeSource: this.prototype._onRemoveSource }
  };

  static PARTS = {
    content: { template: `modules/${MODULE_ID}/templates/table-content.hbs`, scrollable: [".lists"] }
  };

  /** @override */
  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const chosen = new Set(game.settings.get(MODULE_ID, SETTINGS.sources));
    const toRows = (rows) => rows
      .map((row) => ({ ...row, chosen: chosen.has(row.id) }))
      .sort((a, b) => a.name.localeCompare(b.name, game.i18n.lang));
    // What the system and this module have is read already.
    const packs = game.packs.filter((pack) => findSource(pack.collection) && ![game.system.id, MODULE_ID].includes(pack.metadata.packageName));
    return {
      ...context,
      missing: [...chosen].filter((id) => !findSource(id)),
      lists: [
        {
          label: "Journals of this world",
          empty: "This world has no journals.",
          rows: toRows(game.journal.map((journal) => ({ id: journal.uuid, name: journal.name, from: journal.folder?.name })))
        },
        {
          label: "Compendiums",
          empty: "There are no compendiums of items or journals besides the system's.",
          rows: toRows(packs.map((pack) => ({
            id: pack.collection,
            name: pack.title,
            from: [PACK_TYPES[pack.documentName], game.modules.get(pack.metadata.packageName)?.title].filter(Boolean).join(", ")
          })))
        }
      ]
    };
  }

  /* -------------------------------------------- */
  /*  Actions                                     */
  /* -------------------------------------------- */

  /** The row holds the field that is saved, so a source leaves the list with its row. */
  _onRemoveSource(event, target) {
    const section = target.closest("section");
    target.closest(".sf-row").remove();
    if (!section.querySelector(".sf-row")) section.remove();
  }

  async _onSave(event, form) {
    await game.settings.set(MODULE_ID, SETTINGS.sources, new FormData(form).getAll("source"));
  }
}
