/*!
 * SF2e Quick Rules
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { MODULE_ID } from "./constants.js";

// How long each clip takes, in milliseconds. All of them start and end on the pose of still.webp, so that any clip can
// follow any other. Only turn.webp ends on its mirror image.
export const CLIPS = {
  "idle-hover": 3000,
  "idle-look": 4000,
  "idle-blink": 1500,
  "idle-play": 3000,
  "eyes-red": 3000,
  "eyes-green": 3000,
  happy: 1167,
  cheer: 2000,
  scared: 2000,
  turn: 833
};

const REST = "idle-hover";
const TURN = "turn";
const ANTICS = ["idle-look", "idle-blink", "idle-play"];
const RARE_ANTICS = ["eyes-red", "eyes-green"];
const RARE_CHANCE = 0.25;
// Neither cuts the other: several saving throws can come at once.
const REACTIONS = ["cheer", "scared"];
const ANTIC_WAIT = { min: 20000, max: 45000 };

const pathOf = (clip) => `modules/${MODULE_ID}/assets/robot/${clip}.webp`;

// Kept, so that no change of clip shows an empty image.
let loaded = null;

/** Chooses the clip that an <img> shows. The browser plays an animated WebP from the start each time the source changes. */
export class Robot {
  #img;
  #timer = null;
  #clip = null;
  #lastAntic = null;
  /** The clips look to the left. Mirrored, the robot looks to the right. */
  #isMirrored = false;
  #wantsMirrored = false;
  #waiting = null;

  constructor(img) {
    this.#img = img;
    // Mirroring and the next clip have to reach the screen together, or the robot looks back for an instant.
    img.decoding = "sync";
    img.src = pathOf("still");
  }

  /** Rests, and does something every now and then. */
  start() {
    loaded ??= Object.keys(CLIPS).map((clip) => Object.assign(new Image(), { src: pathOf(clip) }));
    this.#rest();
  }

  /** Looks to the right or to the left. It turns its head, or changes at once when it is not animated. */
  face(isRight) {
    this.#wantsMirrored = isRight;
    if (!this.#clip) this.#mirror(isRight);
    else if (isRight !== this.#isMirrored && this.#clip !== TURN && !REACTIONS.includes(this.#clip)) this.#play(TURN);
  }

  /** The answer to a click, at once. It does not cut a reaction: the window opens anyway. */
  greet() {
    if (this.#clip && !["happy", TURN].includes(this.#clip) && !REACTIONS.includes(this.#clip)) this.#play("happy");
  }

  /** The answer to a critical. It cuts anything but another reaction, and waits for the end of a turn. */
  react(clip) {
    if (this.#clip === TURN) this.#waiting ??= clip;
    else if (this.#clip && !REACTIONS.includes(this.#clip)) this.#play(clip);
  }

  stop() {
    clearTimeout(this.#timer);
    this.#clip = null;
    this.#waiting = null;
    this.#mirror(this.#wantsMirrored);
    this.#img.src = pathOf("still");
  }

  #rest() {
    this.#show(REST);
    const wait = ANTIC_WAIT.min + Math.random() * (ANTIC_WAIT.max - ANTIC_WAIT.min);
    // At the end of a turn, where the pose is the one that every clip starts on.
    this.#timer = setTimeout(() => this.#play(this.#pickAntic()), Math.ceil(wait / CLIPS[REST]) * CLIPS[REST]);
  }

  #play(clip) {
    this.#show(clip);
    this.#timer = setTimeout(() => this.#next(), CLIPS[clip]);
  }

  #next() {
    if (this.#clip === TURN) this.#mirror(!this.#isMirrored);
    const reaction = this.#waiting;
    this.#waiting = null;
    if (reaction) this.#play(reaction);
    // It was taken to the other side during the clip.
    else if (this.#isMirrored !== this.#wantsMirrored) this.#play(TURN);
    else this.#rest();
  }

  #mirror(isMirrored) {
    this.#isMirrored = isMirrored;
    this.#img.classList.toggle("is-mirrored", isMirrored);
  }

  #show(clip) {
    clearTimeout(this.#timer);
    this.#clip = clip;
    this.#img.src = pathOf(clip);
  }

  #pickAntic() {
    const kind = Math.random() < RARE_CHANCE ? RARE_ANTICS : ANTICS;
    const choices = kind.filter((clip) => clip !== this.#lastAntic);
    return (this.#lastAntic = choices[Math.floor(Math.random() * choices.length)]);
  }
}
