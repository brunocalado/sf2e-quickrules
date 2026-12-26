# SF2e Quick Rules user guide

SF2e Quick Rules is a window that searches every Starfinder 2e rule, and the rules of your own table with them.

- [Install](#install)
- [Open the window](#open-the-window)
- [Search](#search)
- [Browse without searching](#browse-without-searching)
- [Read a page](#read-a-page)
- [Share a rule with the table](#share-a-rule-with-the-table)
- [Add your house rules](#add-your-house-rules)
- [The robot](#the-robot)
- [Settings](#settings)
- [Where the rules come from](#where-the-rules-come-from)
- [For macros and other modules](#for-macros-and-other-modules)
- [Troubleshooting](#troubleshooting)

## Install

You need Foundry VTT v14, the Starfinder 2e system 1.7.2 or later and the SF2e Toolkit module.

1. In Foundry's setup screen, open **Add-on Modules** and click **Install Module**.
2. Paste this link in **Manifest URL** and click **Install**. If Foundry does not install SF2e Toolkit with it, install it the same way from its own link, `https://github.com/brunocalado/sf2e-toolkit/releases/latest/download/module.json`.

```
https://github.com/brunocalado/sf2e-quickrules/releases/latest/download/module.json
```

3. Launch your world, open **Manage Modules** and enable **SF2e Quick Rules**.

There is nothing to import. Players get the window as soon as the module is on.

## Open the window

Any of these opens it, for the GM and the players:

- the robot that floats over the scene
- **Alt+Shift+R**, which you can change in Foundry's **Configure Controls**
- the **Quick Rules** button at the top of the Journal tab
- the book in the Journal Notes controls, on the left of the scene

The window opens on the last page you read, with the cursor in the search box.

## Search

Type one or more words. The results appear while you type.

![A search for cover, with the results on the left and the page of the rule on the right](quick-rules.webp)

| Key | What it does |
| --- | --- |
| **Up**, **Down** | Choose a result |
| **Enter** | Opens it |
| **Escape** | Clears the search. With nothing typed, it closes the window |

The search looks at names first and then at the texts. A rule comes before the feats and items that only mention it. When a page is found by its text, the words are marked and the page scrolls to the first one.

The tabs under the search box limit it to one kind: **Rules**, **GM**, **Conditions**, **Actions**, **Traits**, **Abilities**, **Spells**, **Feats**, **Character**, **Equipment** and **Creatures**. **Table** appears when the GM has added content of the table.

The list shows the first 60 results. If there are more, it says how many. Type another word to narrow it.

## Browse without searching

With the search box empty, the list on the left shows everything by group.

- Your favorites come first.
- Click a group to open it. The longest ones, such as Feats, open in their own tab.
- Spells, feats, equipment and creatures are sorted by level. Character options are sorted by kind, such as ancestries, backgrounds and class features.
- The headings of a page are listed under it, and each one opens the page at that place.

## Read a page

The buttons at the top of the page:

| Button | What it does |
| --- | --- |
| Arrows | Go back and forward through the pages you opened |
| Star | Adds the page to your favorites, or takes it out. Favorites follow your user to any computer |
| **A-**, **A+** | Change the size of the text, from 100% to 160% |
| Speech bubble | Sends the rule to the chat |
| People | Shows the rule to the players. Only the GM has it |
| **Open** | Opens the original sheet or journal page |

Links inside a page open in the same window. Click a trait to read what it means.

A creature, a hazard or a vehicle shows only its name, level and traits. Click **Open** for its sheet.

## Share a rule with the table

**In the chat.** Click the speech bubble. Everyone gets a card with the text and an **Open in Quick Rules** button. A rule that is too long for the chat sends only the button.

![A rule sent to the chat, with its text and a button that opens it in Quick Rules](chat-card.webp)

**On everyone's screen.** The GM clicks the people button, and the rule opens at once for every connected player.

When players cannot see a page, the people button is off and says why. Secrets that only the GM can read never go to the chat.

## Add your house rules

The GM can add journals and compendiums, and they are listed under **This table** and searched with the rules.

1. Open **Game Settings → Configure Settings → SF2e Quick Rules**.
2. Next to **Table content**, click **Choose**.
3. Turn on the journals of the world and the compendiums you want, and click **Save**.

![The Table content window, with a journal of house rules turned on](table-content.webp)

- Nothing is copied. An edit in the journal shows up in the search at once.
- Each heading in a journal page can be found on its own, so use headings in long pages.
- Players find only the pages and compendiums they may already see. To show them a journal, give them the Observer permission in Foundry.
- Compendiums of items and of journals work. Creatures and other kinds do not appear in the list.
- If you delete a journal or turn off the module of a compendium, it stays under **Not found** until you remove it.

## The robot

Click it to open the window. Drag it to where it does not get in the way, and it stays there in that browser. It turns its head to face the middle of the screen, whichever side it is on.

Now and then it looks around, blinks or plays. It also reacts to critical rolls:

| What happens | Your robot |
| --- | --- |
| Your character rolls a critical success | Cheers |
| Your character rolls a critical failure | Gets scared |
| An enemy critically succeeds against your character | Gets scared |
| An enemy critically fails against your character | Cheers |

The GM's robot is on the side of the GM's creatures. It never reacts to a roll that the chat hides from you, and with Dice So Nice it waits for the dice to stop.

## Settings

Open **Game Settings → Configure Settings → SF2e Quick Rules**.

| Setting | Starts as | Who | What it does |
| --- | --- | --- | --- |
| Table content | Empty | GM | Chooses the journals and compendiums that are searched with the rules |
| Floating button | Robot | Each person | **Robot**, **Robot, without animation**, **Icon** or **None** |
| Size of the robot | Medium | Each person | **Small**, **Medium** or **Large** |
| Robot reacts to criticals | On | Each person | Turns the reactions to critical rolls on and off |

If your system asks for reduced motion, the robot stays still.

## Where the rules come from

- Conditions, actions, spells, feats, items and creatures come from the Starfinder 2e system you have installed. When the system is updated, they are too.
- The rules that the system does not have come with the module: 394 pages from the Player Core, the GM Core, the Alien Core and the Tech Core, in the compendium **SF2e Quick Rules**.
- When both have the same rule, the window shows the complete page, once.

Setting, advice for the GM and examples were left out, and so was the conversion from Pathfinder. The [licence notice](../ORC-NOTICE.md) credits each book.

## For macros and other modules

```js
const quickRules = game.modules.get("sf2e-quickrules").api;
await quickRules.open();         // opens the window
await quickRules.open(entryId);  // opens it on a page
const entries = await quickRules.getEntries();
```

The `entryId` is the UUID of the document, `<page uuid>#<heading>` for a heading of a journal page, or `trait:<slug>` for a trait. Each entry has `id`, `name`, `group` and `text`, among others. This macro opens a condition by name:

```js
const quickRules = game.modules.get("sf2e-quickrules").api;
const entries = await quickRules.getEntries();
const entry = entries.find((e) => e.group === "condition" && e.name === "Off-Guard");
quickRules.open(entry?.id);
```

## Troubleshooting

**The robot disappeared.**
Check **Floating button** in the settings. If it is on **Robot**, reload the page, and the robot comes back inside the window.

**The robot does not move.**
It moves only now and then. Click it, and it should answer at once. If it does not, check that **Floating button** is on **Robot** and that your system is not set to reduced motion.

**A player does not find a page of my house rules.**
The player needs the Observer permission on that page or compendium. The search follows Foundry's permissions.

**"This rule is not available to you."**
Someone sent a rule from a compendium that you cannot see. Ask the GM to change its permission.

**The people button is off.**
Hold the pointer over it. It names the players who cannot see that page, or says that its compendium is hidden from them.

**The spells and items appear, but not the rules pages.**
The compendium of the module is missing or hidden. If you copied the module from its source code, its compendiums have to be built first with `npm install` and `npm run pack`. The release already has them.

**"SF2e Quick Rules could not read the rules."**
Press **F12**, open the console and [report](https://github.com/brunocalado/sf2e-quickrules/issues) the message in red.
