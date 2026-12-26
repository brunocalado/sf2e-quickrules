/*!
 * SF2e Quick Rules
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

export const MODULE_ID = "sf2e-quickrules";

// The module that carries the shared SF2e look. Its class goes on every root beside this module's own.
export const TOOLKIT_ID = "sf2e-toolkit";

// In display order; "one" is what an entry of the group is called, and "tab" is its tab, when that is not the first word
// of the label. A pack that is missing, or that this user may not see, is skipped.
// "shelves" splits the list of a group: by level, or by the pack an entry comes from. Without it, it is one list.
export const GROUPS = {
  // What the GM chose, in SETTINGS.sources. It is not listed while nothing is chosen.
  table: { label: "This table", one: "Table content", tab: "Table", packs: [] },
  rule: { label: "Rules", one: "Rule", packs: [] },
  gm: { label: "GM rules", one: "GM rule", packs: [] },
  condition: { label: "Conditions", one: "Condition", packs: ["sf2e.conditions"] },
  action: { label: "Actions", one: "Action", packs: ["sf2e.actions"] },
  trait: { label: "Traits", one: "Trait", packs: [] },
  ability: { label: "Abilities", one: "Ability", packs: ["sf2e.bestiary-ability-glossary-srd", "sf2e.familiar-abilities"] },
  spell: { label: "Spells", one: "Spell", packs: ["sf2e.spells"], shelves: "level" },
  feat: { label: "Feats", one: "Feat", packs: ["sf2e.feats"], shelves: "level" },
  character: {
    label: "Character options",
    one: "Character option",
    // The packs, in the order their shelves are shown. "archetypes" is a journal, and has no pack.
    packs: [
      "sf2e.ancestries", "sf2e.ancestry-features", "sf2e.heritages", "sf2e.backgrounds", "sf2e.classes",
      "sf2e.class-features", "sf2e.deities"
    ],
    shelves: {
      "sf2e.ancestries": "Ancestries", "sf2e.ancestry-features": "Ancestry features", "sf2e.heritages": "Heritages",
      "sf2e.backgrounds": "Backgrounds", "sf2e.classes": "Classes", "sf2e.class-features": "Class features",
      archetypes: "Archetypes", "sf2e.deities": "Deities"
    }
  },
  gear: { label: "Equipment", one: "Equipment", packs: ["sf2e.equipment"], shelves: "level" },
  stat: {
    label: "Creatures, hazards and vehicles",
    one: "Creature, hazard or vehicle",
    packs: ["sf2e.rulebook-bestiaries", "sf2e.alien-core-bestiary"],
    shelves: "level"
  }
};

// The system's journals. "sections" makes an entry of every heading, and not only of every page.
export const JOURNALS = {
  pack: "sf2e.journals",
  screen: {
    id: "S55aqwWIzpQRFhcq",
    group: "rule",
    sections: true,
    // Pages that only list links to the others.
    skip: ["5BusDmtal9AuGPL9", "a7RGk2IiPaC3bLkf", "l4hGoem1vtSEruPv", "4UWkvpoPam213lQH", "5rIVjk40flfrxU77"]
  },
  classes: { id: "kzxu2dI7tFxv6Ix6", group: "character", replaces: "sf2e.classes" },
  ancestries: { id: "Cf6Ej0OgFpqg2VoF", group: "character", replaces: "sf2e.ancestries" },
  // Six of its pages are named like a class.
  archetypes: { id: "vx5FGEG34AxI2dow", group: "character", suffix: "archetype" }
};

// This module's own journals: the rules of the books that the system does not have. All of them are read by heading.
export const RULES = {
  pack: `${MODULE_ID}.rules`,
  // Procedures for the GM. They are a group of their own, below the rules of play.
  gm: ["MA9Ab7FMFXzhdtyN", "LpebHCEbfSuOy8fW", "7sRIXL1FX4Xc30iU", "ClhGN9ABG3Il8MI0"],
  licence: "YOLcIh1O3BdEPGzh"
};

// Pages of the GM Screen whose rules are whole in a page of this module, and that page's name. They are not listed, and
// a favorite or a link to one opens ours.
export const COVERED = {
  "9e26SSQNYcyizEQ2": "Checks",
  "z68vgV2XWhi1KYEP": "Tactical Movement",
  "CfYcefv7nOP0H5H6": "Tactical Movement",
  "QnqlEgRJdEsrdM9q": "Movement",
  "E4Q7EiSG18sIvFwg": "Counteracting",
  "pW3Q267nqiRu4h38": "Perception and Detection",
  "q2chuQ4Am5puc9Cc": "Perception and Detection",
  "qGZwh7wge4Z5iR0a": "Perception and Detection",
  "lq9onil5mhl9UGQT": "Perception and Detection",
  "DUOb8QrlC5t0adkL": "Exploration Mode",
  "iufSTIPL6F63UTCv": "Hero Points",
  "OiRwxbfLNUniLg15": "Special Battles",
  "KCtjphOgwTWcfBks": "Bulk",
  "gtuHju901L1UYe9B": "Improving Equipment",
  "lfqjXVxMhxKrzIJD": "Services",
  "oKTxJegLqJezOVEe": "Environment",
  "HM9LqMsbqeRGhKo5": "Urban Environments",
  "tjuR9WvTxFNXQbwv": "Climate",
  "4hahgIx6iZfRMpT8": "Difficulty Classes",
  "7zHsWW9q6YqiMIwy": "Difficulty Classes",
  "oEyx39yADr2OjfTz": "Creature Identification",
  "ZcddTU02joqYuuoV": "Experience Points",
  "Dae8LHdXZuBv06Jk": "Treasure",
  "qbFZJybp6aFvj1VR": "Exploration Mode",
  "O357iNXwHotbecK1": "Resting",
  "I5V4dZlNV1R6KOQM": "Tasks and Events",
  "or9dAZfXyd01A8dS": "Tasks and Events",
  "WZgFEMDSP9TvYc4u": "Encounter Budget",
  "jcRaFZEXoq7gtfBu": "Creature Adjustments",
  "GvJVd2Yj3Lk2zM6r": "Automatic Bonus Progression",
  "LfRm7SNxoGyzBfOI": "Free Archetype",
  "EgFKC3mPAUuccald": "Proficiency without Level",
  "j9m0NWNpeKNFwUhg": "Level 0 Characters",
  "EBWqgmHdFUYBTD0a": "Victory Points",
  "ARVOEu4oeL3BKEOH": "Influence",
  "zkQJzslkiNQuUuKd": "Research",
  "HSg7h1jm5oASbXao": "Chases",
  "14gM2CIUCwZvxr3W": "Infiltration",
  "GMRQwFnChvxIjIiP": "Hacking",
  "09Jpj4cCKYClyAE7": "Cinematic Starship Scenes",
  "VN5qHkiYJpwjhyIB": "Versatile Heritages",
  "mQYhkosteTG2N9Hp": "Standardized Ancestry Feats",
  "qPVOjyJxsof1qL0N": "Archetypes",
  "ddYZx5lrWcBxo5xk": "Archetypes",
  "a6OpvookVlJDubSg": "Archetypes",
  "7gznjrW74f35EGz1": "Archetypes",
  "DOc3Pf8wmVxanTIv": "Archetypes",
  "s7yMOPsFEu9qDuCB": "Archetypes",
  "hRwljfc61s3nmHe4": "Archetypes"
};

// Settings. Favorites belong to the user and follow them to any browser; "sources" and "shown" are the world's; the rest
// is of this client.
export const SETTINGS = {
  favorites: "favorites",
  textSize: "textSize",
  floatingButton: "floatingButton",
  floatingSize: "floatingButtonSize",
  floatingPosition: "floatingButtonPosition",
  robotReactions: "robotReactions",
  shown: "shown",
  sources: "sources"
};

export const TEXT_SIZE = { min: 100, max: 160, step: 10 };
