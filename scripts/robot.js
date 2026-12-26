/*!
 * SF2e Quick Rules
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { MODULE_ID } from "./constants.js";

// How long each clip takes, in milliseconds. All of them start and end on the pose of still.webp, so that any clip can
// follow any other.
export const CLIPS = {
  "idle-hover": 3000,
  "idle-look": 4000,
  "idle-blink": 1500,
  "idle-play": 3000,
  "eyes-red": 3000,
  "eyes-green": 3000,
  happy: 1167,
  cheer: 2000,
  scared: 2000
};

const REST = "idle-hover";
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

  constructor(img) {
    this.#img = img;
    img.src = pathOf("still");
  }

  /** Rests, and does something every now and then. */
  start() {
    loaded ??= Object.keys(CLIPS).map((clip) => Object.assign(new Image(), { src: pathOf(clip) }));
    this.#rest();
  }

  /** The answer to a click, at once. It does not cut a reaction: the window opens anyway. */
  greet() {
    if (this.#clip && this.#clip !== "happy" && !REACTIONS.includes(this.#clip)) this.#play("happy");
  }

  /** The answer to a critical. It cuts anything but another reaction. */
  react(clip) {
    if (this.#clip && !REACTIONS.includes(this.#clip)) this.#play(clip);
  }

  stop() {
    clearTimeout(this.#timer);
    this.#clip = null;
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
    this.#timer = setTimeout(() => this.#rest(), CLIPS[clip]);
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
