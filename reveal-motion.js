"use strict";

for (const table of document.querySelectorAll(".study-table")) {
  const panel = table.closest(".fragment");
  if (panel) panel.classList.add("table-panel-step");
  for (const row of table.rows) {
    if (row.matches(".fragment")) row.classList.add("table-row-step");
    for (const cell of row.cells) {
      if (cell.children.length || !/\d.*→.*\d/.test(cell.textContent)) continue;
      const [baseline, ...values] = cell.textContent.split("→");
      cell.replaceChildren(baseline);
      for (const value of values) {
        const arrow = document.createElement("span");
        arrow.className = "data-change";
        arrow.textContent = "→";
        cell.append(arrow, value);
      }
    }
  }
}

for (const layer of document.querySelectorAll(".motion-layer")) {
  for (const mark of layer.querySelectorAll(":scope > .motion-box, :scope > .motion-dot, :scope > .motion-box-main")) {
    mark.style.setProperty("--plot-lag", "120ms");
  }
}

function syncVisualLogic(slide, step) {
  for (const item of slide.querySelectorAll("[data-logic-at]")) {
    item.hidden = Number(item.dataset.logicAt) !== step;
  }
  for (const item of slide.querySelectorAll("[data-logic-from]")) {
    const shown = step >= Number(item.dataset.logicFrom);
    item.classList.toggle("is-logic-visible", shown);
    item.setAttribute("aria-hidden", String(!shown));
  }
  for (const item of slide.querySelectorAll("[data-method-index]")) {
    const current = Number(item.dataset.methodIndex) === step;
    item.classList.toggle("is-current-method", current);
    if (item.matches("li")) {
      if (current) item.setAttribute("aria-current", "step");
      else item.removeAttribute("aria-current");
    }
  }
}

for (const slide of document.querySelectorAll(".slides > section")) syncVisualLogic(slide, 0);

function refreshVisualLogic() {
  const slide = Reveal.getCurrentSlide();
  if (slide) syncVisualLogic(slide, (Reveal.getIndices().f ?? -1) + 1);
}

let activeMotionSlide;
function prepareSlideMotion(event) {
  const current = event.currentSlide;
  activeMotionSlide?.classList.remove("motion-live");
  activeMotionSlide = current;
  refreshVisualLogic();
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      if (Reveal.getCurrentSlide() === current) current.classList.add("motion-live");
    });
  });
}
Reveal.on("ready", prepareSlideMotion);
Reveal.on("slidechanged", prepareSlideMotion);
Reveal.on("fragmentshown", refreshVisualLogic);
Reveal.on("fragmenthidden", refreshVisualLogic);
