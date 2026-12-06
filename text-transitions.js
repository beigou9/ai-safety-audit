"use strict";

const textRevealDuration = 440;
const reducedTextMotion = matchMedia("(prefers-reduced-motion: reduce)");
const activeTextSwaps = new WeakMap();

function textRevealFrames(direction) {
  const clipLeft = "inset(0 0 0 100%)";
  const clipRight = "inset(0 100% 0 0)";
  const open = "inset(0 0 0 0)";
  const entry = direction > 0 ? clipRight : clipLeft;
  const exit = direction > 0 ? clipLeft : clipRight;
  return {
    incoming: [{ opacity: 0.35, clipPath: entry }, { opacity: 1, clipPath: open }],
    outgoing: [{ opacity: 0.9, clipPath: open }, { opacity: 0, clipPath: exit }]
  };
}

function clearTextMotion(host) {
  const current = activeTextSwaps.get(host);
  if (!current) return;
  activeTextSwaps.delete(host);
  for (const animation of current.animations) animation.cancel();
  current.copy?.remove();
}

function swapPresentationText(host, previous, update, direction = 1) {
  clearTextMotion(host);
  host.classList.add("text-swap-host");
  const slide = host.closest(".slides > section");
  const animate = !reducedTextMotion.matches &&
    (!slide || slide.classList.contains("motion-live")) && host.getClientRects().length > 0;
  let copy;
  if (animate && previous?.getClientRects().length) {
    copy = previous.cloneNode(true);
    for (const name of ["id", "aria-live", "data-motion-caption", "data-logic-at"]) copy.removeAttribute(name);
    for (const element of copy.querySelectorAll("[id]")) element.removeAttribute("id");
    copy.setAttribute("aria-hidden", "true");
    copy.inert = true;
    copy.classList.add("text-swap-out");
    copy.style.left = previous.offsetLeft + "px";
    copy.style.top = previous.offsetTop + "px";
    copy.style.width = previous.offsetWidth + "px";
  }
  const incoming = update();
  if (!animate || !incoming) return;

  const frames = textRevealFrames(direction);
  const animations = [incoming.animate(frames.incoming, {
    duration: textRevealDuration, easing: "cubic-bezier(.24,.64,.28,1)"
  })];
  if (copy) {
    host.append(copy);
    animations.push(copy.animate(frames.outgoing, {
      duration: Math.round(textRevealDuration * .92),
      easing: "cubic-bezier(.48,.08,.64,1)", fill: "forwards"
    }));
  }
  const active = { animations, copy };
  activeTextSwaps.set(host, active);
  Promise.allSettled(animations.map(animation => animation.finished)).then(() => {
    if (activeTextSwaps.get(host) === active) clearTextMotion(host);
  });
}

function showPresentationText(group, attribute, nextIndex) {
  const children = [...group.children].filter(node => node.hasAttribute(attribute));
  const previous = children.find(node => !node.hidden);
  const incoming = children.find(node => Number(node.getAttribute(attribute)) === nextIndex);
  if (incoming === previous) return;
  const direction = Math.sign(nextIndex - Number(previous?.getAttribute(attribute) ?? nextIndex)) || 1;
  swapPresentationText(group, previous, () => {
    for (const child of children) child.hidden = child !== incoming;
    return incoming;
  }, direction);
}

function setPresentationText(host, value, direction = 1) {
  let current = host.querySelector(":scope > .text-swap-value");
  if (!current && host.textContent === value) return;
  if (!current) {
    current = document.createElement("span");
    current.className = "text-swap-value";
    current.textContent = host.textContent;
    host.replaceChildren(current);
  }
  if (current.textContent === value) return;
  swapPresentationText(host, current, () => {
    current.textContent = value;
    return current;
  }, direction);
}
