/*!
 * SF2e Quick Rules
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { MODULE_ID, SETTINGS } from "./constants.js";
import { reactWithRobot } from "./floating-button.js";

// Only criticals: successes and failures are most rolls, and a robot that never rests is not noticed. Every client has
// the message and judges for itself what its user may see, so nothing is sent between them.
const REACTIONS = {
  criticalSuccess: { mine: "cheer", theirs: "scared" },
  criticalFailure: { mine: "scared", theirs: "cheer" }
};

/** Makes the robot of this client react to a critical, when it is of this user's side or against it. */
export async function reactToCheck(message) {
  if (!message.isCheckRoll || !game.settings.get(MODULE_ID, SETTINGS.robotReactions)) return;
  const clip = clipFor(message);
  if (!clip) return;
  // The dice are still rolling on the screen, and the robot must not tell the result before them.
  await game.dice3d?.waitFor3DAnimationByMessageID(message.id);
  reactWithRobot(clip);
}

/** The clip for this user, or null. Exported for the check. */
export function clipFor(message) {
  // The robot must not give away what the chat hides.
  if (!message.isContentVisible) return null;
  if (!game.user.isGM && !game.pf2e.settings.metagame.results) return null;
  const reaction = REACTIONS[outcomeOf(message)];
  const roller = message.speakerActor;
  if (!reaction || !roller) return null;
  if (isMine(roller)) return reaction.mine;
  const other = opponentOf(message, roller);
  return other && isMine(other) ? reaction.theirs : null;
}

function outcomeOf(message) {
  const outcome = message.flags.sf2e.context?.outcome;
  if (outcome) return outcome;
  // Without a DC the system gives no degree of success, and the die alone says it.
  const natural = message.rolls[0].naturalResult;
  return natural === 20 ? "criticalSuccess" : natural === 1 ? "criticalFailure" : null;
}

/** The actor on the other side of the check, when a character of the players faces one that is not theirs. */
function opponentOf(message, roller) {
  const { origin, target } = message.flags.sf2e.context ?? {};
  // The one who rolls is the origin of an attack and the target of a saving throw.
  const uuid = [origin, target].map((side) => side?.actor).find((id) => id && id !== roller.uuid);
  const actor = uuid ? fromUuidSync(uuid) : null;
  return actor && actor.hasPlayerOwner !== roller.hasPlayerOwner ? actor : null;
}

function isMine(actor) {
  if (game.user.isGM) return !actor.hasPlayerOwner;
  if (!actor.isOwner) return false;
  // At some tables everyone owns every character.
  return game.user.character === actor || !game.users.some((user) => user.character === actor);
}
