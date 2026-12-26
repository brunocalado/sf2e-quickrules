/*!
 * SF2e Quick Rules
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { GROUPS, MODULE_ID, SETTINGS, TEXT_SIZE, TOOLKIT_ID } from "./constants.js";
import { getEntries } from "./entries.js";
import { findHeading, readPage } from "./pages.js";
import { highlighter, prepare, search } from "./search.js";
import { sendToChat, showToPlayers, whyHidden } from "./share.js";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

const TEMPLATES = `modules/${MODULE_ID}/templates`;
const FAVORITES = "favorites";
const SEARCH_DELAY = 150;
const MAX_RESULTS = 60;

// The groups listed inside the All tab, which is an index: it has every group, and the tabs do the listing.
// The others are too long to be opened there, so their head opens their tab.
const BROWSABLE = new Set(["table", "rule", "condition", "action", "trait"]);

export class QuickRulesApp extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: MODULE_ID,
    classes: [MODULE_ID, TOOLKIT_ID, "sf-window", "themed", "theme-dark", "rules-window"],
    window: { title: "SF2e Quick Rules", icon: "fa-solid fa-book-open", resizable: true },
    position: { width: 1000, height: 740 },
    actions: {
      openEntry: this.prototype._onOpenEntry,
      back: this.prototype._onBack,
      forward: this.prototype._onForward,
      toggleFavorite: this.prototype._onToggleFavorite,
      changeTextSize: this.prototype._onChangeTextSize,
      openDocument: this.prototype._onOpenDocument,
      sendToChat: this.prototype._onSendToChat,
      showToPlayers: this.prototype._onShowToPlayers,
      toggleGroup: this.prototype._onToggleGroup,
      filterGroup: this.prototype._onFilterGroup
    }
  };

  static PARTS = {
    search: { template: `${TEMPLATES}/search.hbs` },
    list: { template: `${TEMPLATES}/list.hbs`, scrollable: [""] },
    page: { template: `${TEMPLATES}/page.hbs`, scrollable: [".page-body"] }
  };

  static #instance = null;

  /**
   * Opens the client's one rules window, or brings it to the front.
   * @param {string|null} entryId  The entry to show; null keeps the page that was open.
   */
  static async open(entryId = null) {
    const app = (this.#instance ??= new this());
    // The table's content may have changed a moment ago. The page that was open may be gone, and drawing it would fail.
    if (app.state > ApplicationV2.RENDER_STATES.NONE) await app.#catchUp();
    // Without entries the window shows up at once, with its loading line.
    else if (app.#isStale) app.#entries = null;
    await app.render({ force: true });
    app.bringToFront();
    if (entryId) await app.#show(entryId);
    else app.#input.select();
    return app;
  }

  /** Opens an entry that another client named. This user may not have it: some packs are the GM's alone. */
  static async openShared(entryId) {
    const entries = await getEntries();
    if (entries.some((entry) => entry.id === entryId || entry.replaces.includes(entryId))) await this.open(entryId);
    else ui.notifications.warn("This rule is not available to you.");
  }

  /** Draws again what depends on the settings, if the window is open. */
  static refresh(parts) {
    if (this.#instance?.rendered) this.#instance.render({ parts });
  }

  /** Reads the entries again, after the table's content changed. What the user typed, opened and scrolled to stays. */
  static async reload() {
    const app = this.#instance;
    // By its parts and not by "rendered", which is false while a page is being drawn. A closed window reads when it opens.
    if (app?.parts.search) await app.#catchUp();
  }

  /** @type {Map<string, import("./entries.js").Entry> | null} Null while the packs are being read. */
  #entries = null;

  /** The id of our entry for each entry of the system that it stands for. */
  #replaced = new Map();

  /** The promise of getEntries that the entries came from. There is another one as soon as the table's content changes. */
  #reading = null;

  /** The last reading that was started; null when it failed. */
  #loading = null;

  /** Ids of the pages that were opened, oldest first, and which of them is on screen. */
  #history = [];
  #position = -1;

  #openGroups = new Set([FAVORITES, "rule"]);

  /** The searchable form of the entries. */
  #index = [];

  #query = "";

  /** The only group that is listed; null for all of them. */
  #filter = null;

  /** What the search found, best first, and which of the listed ones Enter opens. */
  #results = [];
  #cursor = 0;

  #searchSoon = foundry.utils.debounce(() => this.#search(), SEARCH_DELAY);

  /** The entry whose page was scrolled into place, so that drawing it again leaves the scroll alone. */
  #placed = null;

  get #input() {
    return this.parts.search.querySelector("input");
  }

  #find(id) {
    return this.#entries.get(this.#replaced.get(id) ?? id) ?? null;
  }

  get #isStale() {
    return this.#reading !== getEntries();
  }

  get #current() {
    return this.#entries?.get(this.#history[this.#position]) ?? null;
  }

  /* -------------------------------------------- */
  /*  Rendering                                   */
  /* -------------------------------------------- */

  /** @override */
  async _onFirstRender(context, options) {
    await super._onFirstRender(context, options);
    // Not awaited, so that the window shows up at once with its loading line.
    if (this.#isStale) this.#loading = this.#load();
  }

  /** @override The window opens again on the same page, with nothing searched. */
  _onClose(options) {
    super._onClose(options);
    this.#query = "";
    this.#filter = null;
    this.#results = [];
  }

  /** Reads the entries again if the table's content changed since: main.js waits a moment before it asks for that. */
  async #catchUp() {
    await this.#loading;
    if (this.#isStale) await (this.#loading = this.#load());
  }

  async #load() {
    try {
      let reading;
      let entries;
      do {
        reading = getEntries();
        entries = await reading;
        // The table's content may have changed in the meantime, and then there is another promise.
      } while (reading !== getEntries());
      // Nothing to draw them on: the window was closed, or is about to appear and then reads them.
      if (!this.parts.search) return;
      this.#reading = reading;
      this.#entries = new Map(entries.map((entry) => [entry.id, entry]));
      this.#replaced = new Map(entries.flatMap((entry) => entry.replaces.map((id) => [id, entry.id])));
      this.#index = prepare(entries);
    } catch (error) {
      this.#loading = null;
      ui.notifications.error("SF2e Quick Rules could not read the rules. The console has the details.");
      throw error;
    }
    this.#pruneHistory();
    // Not the search part: the user may be typing in it already.
    this.#showTableTab();
    this.#findResults();
    this.#cursor = Math.clamp(this.#cursor, 0, Math.max(Math.min(this.#results.length, MAX_RESULTS) - 1, 0));
    await this.render({ parts: ["list"] });
    if (this.rendered) await this.render({ parts: ["page"] });
  }

  /** A page that is gone leaves the history, and a heading that is gone gives its place to its page. */
  #pruneHistory() {
    const kept = [];
    let position = -1;
    for (const [i, id] of this.#history.entries()) {
      const known = [id, id.split("#")[0]].find((id) => this.#entries.has(id));
      if (known && known !== kept.at(-1)) kept.push(known);
      if (i <= this.#position) position = kept.length - 1;
    }
    this.#history = kept;
    this.#position = position;
  }

  #showTableTab() {
    this.parts.search.querySelector("[data-group=table]").hidden = !hasTable();
    if (this.#filter === "table" && !hasTable()) this.#selectTab("");
  }

  /** @override */
  async _preparePartContext(partId, context, options) {
    context = await super._preparePartContext(partId, context, options);
    if (partId === "search") return { ...context, ...this.#prepareSearch() };
    return { ...context, ...(partId === "list" ? this.#prepareList() : await this.#preparePage()) };
  }

  #prepareSearch() {
    const groups = Object.entries(GROUPS).map(([key, { label, tab }]) => ({
      key,
      label: tab ?? label.split(/[ ,]/)[0],
      hidden: key === "table" && !hasTable()
    }));
    return {
      query: this.#query,
      groups: [{ key: "", label: "All" }, ...groups].map((group) => ({ ...group, selected: group.key === (this.#filter ?? "") }))
    };
  }

  #prepareList() {
    if (!this.#entries) return { loading: true };
    if (this.#query) return this.#prepareResults();
    const byGroup = Object.groupBy(this.#entries.values(), (entry) => entry.group);
    const favorites = [...new Set(game.settings.get(MODULE_ID, SETTINGS.favorites).map((id) => this.#find(id)))].filter(Boolean);
    const groups = [
      { key: FAVORITES, label: "Favorites", entries: sortByName(favorites) },
      ...Object.entries(GROUPS).map(([key, { label }]) => ({ key, label, entries: byGroup[key] ?? [] }))
        .filter(({ key }) => key !== "table" || hasTable())
    ];
    const current = this.#current?.id;
    const toRow = (entry, key) => ({
      id: entry.id,
      name: entry.name,
      section: key !== FAVORITES && !!entry.parent,
      from: key === FAVORITES ? entry.parent : null,
      selected: entry.id === current
    });
    return {
      groups: groups.filter(({ key }) => !this.#filter || key === this.#filter).map(({ key, label, entries }) => {
        // A chosen tab lists all of its group; the All tab is an index, where only some groups are listed.
        const inTab = this.#filter === key;
        const toggle = !inTab && (key === FAVORITES || BROWSABLE.has(key));
        const jump = !inTab && !toggle;
        const open = toggle && this.#openGroups.has(key);
        const shelved = inTab && !!GROUPS[key].shelves;
        const listed = open || (inTab && !shelved);
        return {
          key, label, toggle, jump, open,
          count: entries.length,
          empty: inTab && !entries.length,
          rows: !listed ? [] : (key === FAVORITES ? entries : nest(entries)).map((entry) => toRow(entry, key)),
          shelves: !shelved ? [] : byShelf(entries).map((shelf) => {
            const { label } = shelf[0].shelf;
            const id = `${key}:${label}`;
            const isOpen = this.#openGroups.has(id);
            return {
              key: id, label,
              count: shelf.length,
              open: isOpen,
              rows: !isOpen ? [] : nest(shelf).map((entry) => toRow(entry, key))
            };
          })
        };
      })
    };
  }

  #prepareResults() {
    const current = this.#current?.id;
    return {
      results: this.#results.slice(0, MAX_RESULTS).map(({ entry }, i) => ({
        id: entry.id,
        name: entry.name,
        from: [GROUPS[entry.group].one, entry.parent].filter(Boolean).join(", "),
        selected: entry.id === current,
        cursor: i === this.#cursor
      })),
      query: this.#query,
      more: Math.max(this.#results.length - MAX_RESULTS, 0)
    };
  }

  async #preparePage() {
    const entry = this.#current;
    if (!entry) return { loading: !this.#entries };
    const { kind, traits, html, openable } = await readPage(entry);
    return {
      entry, kind, html, openable,
      title: entry.parent ?? entry.name,
      traits: traits.map(({ label, name }) => ({ label, id: this.#findTrait(name) })),
      favorite: game.settings.get(MODULE_ID, SETTINGS.favorites).some((id) => this.#find(id) === entry),
      canGoBack: this.#position > 0,
      canGoForward: this.#position < this.#history.length - 1,
      isGM: game.user.isGM,
      whyHidden: game.user.isGM ? await whyHidden(entry) : null
    };
  }

  #findTrait(name) {
    for (const entry of this.#entries.values()) if (entry.group === "trait" && entry.name === name) return entry.id;
    return null;
  }

  /** @override */
  async _onRender(context, options) {
    await super._onRender(context, options);
    if (options.parts.includes("search")) {
      this.#input.addEventListener("input", this.#searchSoon);
      this.#input.addEventListener("keydown", this.#onSearchKey.bind(this));
    }
    if (!options.parts.includes("page")) return;
    const { page } = this.parts;
    page.addEventListener("click", this.#onClickLink.bind(this));
    this.#applyTextSize();
    this.#highlight();
    this.#markHeading();
    if (this.#current && this.#placed !== this.#current.id) {
      this.#placed = this.#current.id;
      this.#placePage();
    }
  }

  /** On every drawing, unlike the scroll: a new page element has lost the mark. Placing the page again would move the reader. */
  #markHeading() {
    if (!this.#current?.anchor) return;
    findHeading(this.parts.page.querySelector(".page-body"), this.#current.anchor)?.classList.add("is-target");
  }

  /** Scrolls to the first word that was searched for, or else to the entry's heading, or to the top. */
  #placePage() {
    const body = this.parts.page.querySelector(".page-body");
    const heading = body.querySelector(".is-target");
    const marks = [...body.querySelectorAll("mark")];
    const isBelow = (mark) => heading.compareDocumentPosition(mark) & Node.DOCUMENT_POSITION_FOLLOWING;
    const mark = heading ? marks.find(isBelow) : marks[0];
    const offset = (element) => element.getBoundingClientRect().top - body.getBoundingClientRect().top;
    body.scrollTop = 0;
    if (heading) body.scrollTop += offset(heading);
    // The heading stays in sight when the word is close to it.
    if (mark && offset(mark) > body.clientHeight * 0.75) body.scrollTop += offset(mark) - body.clientHeight / 3;
  }

  /** Marks the words searched for, on a page that was found by its text and not by its name. */
  #highlight() {
    const body = this.parts.page.querySelector(".page-body");
    const found = this.#query && this.#results.find(({ entry, inText }) => inText && entry.id === this.#current?.id);
    const pattern = found && highlighter(this.#query, found.entry.text);
    if (!pattern) return;
    const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const node of nodes) {
      // A captured group puts the matches at the odd places.
      const parts = node.nodeValue.split(pattern);
      if (parts.length === 1) continue;
      node.replaceWith(...parts.map((part, i) => {
        if (i % 2 === 0) return part;
        const mark = document.createElement("mark");
        mark.textContent = part;
        return mark;
      }));
    }
  }

  #clearHighlight() {
    const body = this.parts.page.querySelector(".page-body");
    for (const mark of body.querySelectorAll("mark")) mark.replaceWith(mark.textContent);
    body.normalize();
  }

  #applyTextSize() {
    const size = game.settings.get(MODULE_ID, SETTINGS.textSize);
    this.parts.page.style.setProperty("--page-size", size / 100);
    this.parts.page.querySelectorAll("[data-action=changeTextSize]").forEach((button) => {
      button.disabled = clampSize(size + Number(button.dataset.step)) === size;
    });
  }

  /* -------------------------------------------- */
  /*  Searching                                   */
  /* -------------------------------------------- */

  async #search() {
    // The window may have been closed while the search waited for the typing to stop. While a page is being drawn it is
    // not "rendered" either, and what was typed then still has to be searched.
    if (!this.parts.search) return;
    this.#findResults();
    this.#cursor = 0;
    if (!this.#query) this.#clearHighlight();
    await this.render({ parts: ["list"] });
    if (this.parts.list) this.parts.list.scrollTop = 0;
  }

  #findResults() {
    this.#query = this.#input.value.trim();
    this.#results = search(this.#index, this.#query)
      .filter(({ entry }) => !this.#filter || entry.group === this.#filter);
  }

  async #onSearchKey(event) {
    if (event.isComposing) return;
    if (event.key === "Escape" && this.#input.value) {
      event.preventDefault();
      // Foundry would close the window.
      event.stopPropagation();
      this.#input.value = "";
      await this.#search();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      this.#moveCursor(event.key === "ArrowDown" ? 1 : -1);
    } else if (event.key === "Enter") {
      event.preventDefault();
      await this.#loading;
      // Typed faster than the search waits.
      if (this.#input.value.trim() !== this.#query) await this.#search();
      const result = this.#results[this.#cursor];
      if (result) await this.#show(result.entry.id);
    }
  }

  #moveCursor(step) {
    const rows = this.parts.list.querySelectorAll("[data-result]");
    if (!rows.length) return;
    rows[this.#cursor].classList.remove("is-cursor");
    this.#cursor = Math.clamp(this.#cursor + step, 0, rows.length - 1);
    rows[this.#cursor].classList.add("is-cursor");
    rows[this.#cursor].scrollIntoView({ block: "nearest" });
  }

  /* -------------------------------------------- */
  /*  Pages                                       */
  /* -------------------------------------------- */

  async #show(id) {
    await this.#catchUp();
    const entry = this.#find(id);
    if (!entry) return;
    if (this.#current === entry) {
      this.#placePage();
      return;
    }
    this.#history.length = this.#position + 1;
    this.#history.push(entry.id);
    await this.#move(1);
  }

  async #move(step) {
    this.#position += step;
    this.#placed = null;
    await this.render({ parts: ["list", "page"] });
  }

  /** A link to something that has an entry opens here. Any other link does what Foundry does with it. */
  #onClickLink(event) {
    const link = event.target.closest("a[data-link][data-uuid]");
    if (!link) return;
    const { uuid, hash } = link.dataset;
    const id = [`${uuid}#${hash}`, uuid].find((id) => this.#find(id));
    if (!id) return;
    event.preventDefault();
    // Foundry listens on the body, and would open the sheet as well.
    event.stopPropagation();
    this.#show(id);
  }

  /* -------------------------------------------- */
  /*  Actions                                     */
  /* -------------------------------------------- */

  _onOpenEntry(event, target) {
    if ("result" in target.dataset) this.#cursor = Number(target.dataset.result);
    return this.#show(target.dataset.entryId);
  }

  _onBack() {
    return this.#move(-1);
  }

  _onForward() {
    return this.#move(1);
  }

  async _onToggleFavorite() {
    const favorites = game.settings.get(MODULE_ID, SETTINGS.favorites);
    const others = favorites.filter((id) => this.#find(id) !== this.#current);
    const changed = others.length < favorites.length ? others : [...favorites, this.#current.id];
    await game.settings.set(MODULE_ID, SETTINGS.favorites, changed);
  }

  async _onChangeTextSize(event, target) {
    const size = game.settings.get(MODULE_ID, SETTINGS.textSize);
    await game.settings.set(MODULE_ID, SETTINGS.textSize, clampSize(size + Number(target.dataset.step)));
    this.#applyTextSize();
  }

  async _onOpenDocument() {
    const { uuid, anchor } = this.#current;
    const document = await fromUuid(uuid);
    if (document.documentName !== "JournalEntryPage") return document.sheet.render({ force: true });
    return document.parent.sheet.render({ force: true, pageId: document.id, anchor });
  }

  _onSendToChat() {
    return sendToChat(this.#current);
  }

  _onShowToPlayers() {
    return showToPlayers(this.#current);
  }

  _onToggleGroup(event, target) {
    const { group } = target.dataset;
    if (!this.#openGroups.delete(group)) this.#openGroups.add(group);
    return this.render({ parts: ["list"] });
  }

  _onFilterGroup(event, target) {
    this.#selectTab(target.dataset.group);
    this.#input.focus();
    return this.#search();
  }

  #selectTab(group) {
    this.#filter = group || null;
    for (const button of this.parts.search.querySelectorAll("[data-action=filterGroup]")) {
      // By key and not by button: the head of a group in the list leads to a tab too.
      const selected = button.dataset.group === group;
      button.ariaSelected = String(selected);
      // The row of tabs scrolls sideways.
      if (selected) button.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }
}

/** Whether the GM chose anything. A user who may see none of it still gets the tab, which says so. */
const hasTable = () => game.settings.get(MODULE_ID, SETTINGS.sources).length > 0;

const clampSize = (size) => Math.clamp(size, TEXT_SIZE.min, TEXT_SIZE.max);

const sortByName = (entries) => entries.toSorted((a, b) => a.name.localeCompare(b.name, game.i18n.lang));

/**
 * The entries of a shelved group, one array for each shelf, in the order of the shelves. Only open shelves are drawn:
 * the list is drawn again on every page opened, and one list of all the feats would be thousands of buttons each time.
 */
const byShelf = (entries) => Object.values(Object.groupBy(entries, (entry) => entry.shelf.label))
  .sort((a, b) => a[0].shelf.order - b[0].shelf.order);

/** Pages in alphabetical order, each followed by its sections in the order they are read. */
function nest(entries) {
  const sections = Object.groupBy(entries.filter((entry) => entry.parent), (entry) => entry.uuid);
  return sortByName(entries.filter((entry) => !entry.parent)).flatMap((page) => [page, ...(sections[page.uuid] ?? [])]);
}
