/*!
 * SF2e Quick Rules
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { MODULE_ID, SETTINGS, TOOLKIT_ID } from "./constants.js";
import { QuickRulesApp } from "./quick-rules-app.js";
import { Robot } from "./robot.js";

const BUTTON_ID = `${MODULE_ID}-button`;

// How far the pointer moves before a press becomes a drag, and the least space left to the window's edges.
const DRAG_THRESHOLD = 4;
const MARGIN = 10;
// How far past the middle of the window the robot goes before it turns, so that it does not flicker when dragged along it.
const TURN_SLACK = 40;

/** The robot on the button, when the button has one, and what ends its timers and listeners. */
let robot = null;
let drawn = null;

/** Adds or removes the button, by the settings of this client. */
export function drawFloatingButton() {
  document.getElementById(BUTTON_ID)?.remove();
  drawn?.abort();
  robot?.stop();
  robot = null;
  const style = game.settings.get(MODULE_ID, SETTINGS.floatingButton);
  if (style === "off") return;

  const button = document.createElement("button");
  button.type = "button";
  button.id = BUTTON_ID;
  button.className = `${MODULE_ID} ${TOOLKIT_ID}`;
  button.ariaLabel = "Open Quick Rules";
  button.dataset.tooltip = "Quick Rules";
  if (style === "icon") button.innerHTML = '<i class="fa-solid fa-book-open" inert></i>';
  else addRobot(button, style === "robot");
  document.body.append(button);
  // The browser window may be smaller than when the button was last moved.
  place(button, game.settings.get(MODULE_ID, SETTINGS.floatingPosition));
  // It appears already on its side, without being seen turning.
  for (const turn of button.getAnimations({ subtree: true })) turn.finish();
  makeDraggable(button);
}

/** Does nothing when the button has no robot. */
export function reactWithRobot(clip) {
  robot?.react(clip);
}

function addRobot(button, isAnimated) {
  const size = game.settings.get(MODULE_ID, SETTINGS.floatingSize);
  button.classList.add("is-robot");
  button.style.setProperty("--robot-size", `${size}px`);
  const img = document.createElement("img");
  img.alt = "";
  // The browser's own dragging of images would take the pointer from the button's.
  img.draggable = false;
  button.append(img);
  robot = new Robot(img);
  if (!isAnimated) return;
  button.classList.add("is-animated");
  drawn = new AbortController();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const animate = () => (reduced.matches ? robot.stop() : robot.start());
  reduced.addEventListener("change", animate, { signal: drawn.signal });
  animate();
}

function place(button, { left, top }) {
  const clamp = (value, size, space) => Math.max(MARGIN, Math.min(value, space - size - MARGIN));
  const position = {
    left: clamp(left, button.offsetWidth, window.innerWidth),
    top: clamp(top, button.offsetHeight, window.innerHeight)
  };
  button.style.left = `${position.left}px`;
  button.style.top = `${position.top}px`;
  // The clips look to the left: on the left half they are mirrored, and the robot always looks at the scene.
  const offCenter = position.left + button.offsetWidth / 2 - window.innerWidth / 2;
  if (Math.abs(offCenter) > TURN_SLACK) button.classList.toggle("is-mirrored", offCenter < 0);
  return position;
}

function makeDraggable(button) {
  let start = null;
  let position = null;

  button.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    const { left, top } = button.getBoundingClientRect();
    start = { x: event.clientX - left, y: event.clientY - top, clientX: event.clientX, clientY: event.clientY };
    position = null;
    button.setPointerCapture(event.pointerId);
  });
  button.addEventListener("pointermove", (event) => {
    if (!start) return;
    const distance = Math.hypot(event.clientX - start.clientX, event.clientY - start.clientY);
    if (!position && distance < DRAG_THRESHOLD) return;
    position = place(button, { left: event.clientX - start.x, top: event.clientY - start.y });
  });
  button.addEventListener("pointerup", () => {
    start = null;
    if (position) game.settings.set(MODULE_ID, SETTINGS.floatingPosition, position);
  });
  button.addEventListener("pointercancel", () => (start = null));
  button.addEventListener("click", () => {
    // The click that ends a drag is not a press.
    if (!position) {
      robot?.greet();
      QuickRulesApp.open();
    }
    position = null;
  });
}
