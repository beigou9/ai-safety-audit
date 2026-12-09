"use strict";

const evidence = document.querySelector("#evidence");
const svgNS = "http://www.w3.org/2000/svg";

const evidenceMessages = [
  "先看第一行：保持同一种标记，问答任务的攻击成功率更高。",
  "再看第二行：采用编码后，摘要组是 0.0%，问答组是 1.8%。",
  "同一个问答任务从 8.0% 降到 1.8%。0.0% 只表示本次摘要测试没观测到成功用例。"
];

function currentPhase(slide, initial) {
  const fragments = [...slide.querySelectorAll("[data-reveal].visible")];
  return Number(fragments.at(-1)?.dataset.reveal ?? initial);
}

function appendSVG(parent, tag, attrs, label) {
  const element = document.createElementNS(svgNS, tag);
  for (const [name, value] of Object.entries(attrs)) {
    element.setAttribute(name, String(value));
  }
  if (label !== undefined) element.textContent = label;
  parent.append(element);
  return element;
}

function renderChart(measurements) {
  const chart = document.querySelector("#evidence-chart");
  const start = 205;
  const unit = 67;
  const xPosition = (value) => start + Number.parseFloat(value) * unit;
  const categories = [
    { name: "文档摘要", color: "#2a50bd", y: 0 },
    { name: "文档问答", color: "#9b5c2b", y: 48 }
  ];
  appendSVG(chart, "text", { x: 4, y: 26, class: "plot-kicker" }, "攻击成功率（%） ↓");
  categories.forEach((category, index) => {
    const x = 562 + index * 154;
    appendSVG(chart, "circle", { cx: x, cy: 20, r: 6, fill: category.color });
    appendSVG(chart, "text", { x: x + 16, y: 26, class: "plot-legend" }, category.name);
  });

  for (let tick = 0; tick <= 10; tick += 2) {
    const x = xPosition(tick);
    appendSVG(chart, "line", { x1: x, x2: x, y1: 65, y2: 345, class: "plot-grid" });
    appendSVG(chart, "text", { x, y: 377, class: "plot-axis-text", "text-anchor": "middle" }, tick + "%");
  }
  appendSVG(chart, "path", { d: "M205 345H875", class: "plot-axis" });
  appendSVG(chart, "path", { d: "M0 219H875", class: "plot-grid" });

  for (const [index, row] of measurements.entries()) {
    const y = 113 + index * 135;
    const group = appendSVG(chart, "g", {
      class: index === 0 ? "chart-datamarking" : "chart-encoding",
      "data-series": index
    });
    appendSVG(group, "text", { x: 0, y: y + 24, class: "plot-row" }, row.label);
    categories.forEach(({ color, y: offset }, column) => {
      const value = row.values[column];
      const pointX = xPosition(value);
      const pointY = y + offset;
      appendSVG(group, "line", { x1: start, x2: pointX, y1: pointY, y2: pointY, class: "plot-line", pathLength: 1, stroke: color });
      appendSVG(group, "circle", { cx: pointX, cy: pointY, r: 7, class: "plot-point", fill: color });
      appendSVG(group, "text", { x: pointX + 15, y: pointY + 8, class: "plot-value" }, value);
    });
  }

  const comparison = appendSVG(chart, "g", { class: "chart-comparison" });
  const qaMarked = xPosition(measurements[0].values[1]);
  const qaEncoded = xPosition(measurements[1].values[1]);
  appendSVG(comparison, "path", {
    class: "plot-compare",
    d: `M${qaMarked} 174V222H${qaEncoded}V279m-5-6 5 6 5-6`
  });
  appendSVG(comparison, "text", {
    x: 596, y: 248, class: "plot-compare-label"
  }, "同一问答任务");
}

function syncEvidence() {
  const phase = currentPhase(evidence, 0);
  const direction = Math.sign(phase - Number(evidence.dataset.stage ?? phase)) || 1;
  evidence.dataset.stage = String(phase);
  setPresentationText(evidence.querySelector("[data-evidence-message]"), evidenceMessages[phase], direction);
  evidence.querySelector(".chart-encoding").setAttribute("aria-hidden", String(phase === 0));
  evidence.querySelector(".chart-comparison").setAttribute("aria-hidden", String(phase !== 2));
  evidence.querySelector("#chart-desc").textContent =
    phase === 0
      ? "文档摘要使用连续标记后为 3.10%，问答为 8.0%。"
      : "连续标记：文档摘要 3.10%，问答 8.0%。编码：文档摘要 0.0%，问答 1.8%。";
}

function toggleFullscreen() {
  if (document.fullscreenElement) {
    document.exitFullscreen().catch(() => {});
  } else {
    document.documentElement.requestFullscreen().catch(() => {});
  }
}

function syncConcept(slide) {
  const scene = slide?.querySelector("[data-concept-scene]");
  if (!scene) return;
  const markers = [...scene.querySelectorAll("[data-scene-step]")];
  const lastShown = markers.findLast(marker => marker.classList.contains("visible"));
  const phase = Number(lastShown?.dataset.sceneStep ?? 1);
  const total = markers.length + 1;
  scene.dataset.phase = String(phase);
  scene.querySelector(".scene-count").textContent = phase + " / " + total;
  scene.querySelector("[data-scene-next]").disabled = phase === total;
  scene.querySelector("[data-scene-replay]").disabled = phase === 1;
  for (const layer of scene.querySelectorAll("[data-from]")) {
    const active = phase >= Number(layer.dataset.from) && phase <= Number(layer.dataset.until ?? total);
    layer.classList.toggle("is-active", active);
  }
  showPresentationText(scene.querySelector(".scene-caption"), "data-motion-caption", phase);
}

function syncDeck() {
  const current = Reveal.getCurrentSlide();
  if (current === evidence) syncEvidence();
  syncConcept(current);
}

const pages = [...document.querySelectorAll(".slides > section")];
const appendix = document.querySelector("#p26");
const chapterLinks = [
  ["cover", "开场"], ["p06", "模型"], ["p12", "应用"], ["p21", "复盘"],
  ["p25", "收尾"], [appendix.id, "附录"]
].map(([id, label]) => [pages.indexOf(document.getElementById(id)), label]);
document.querySelector("[data-open-appendix]").addEventListener("click", () => {
  Reveal.slide(pages.indexOf(appendix), 0, -1);
});
const contents = document.createElement("dialog");
contents.className = "contents-dialog";
contents.setAttribute("aria-label", "汇报目录");
const contentsHeader = document.createElement("header");
contentsHeader.innerHTML = '<strong>汇报目录</strong><button type="button">关闭</button>';
contentsHeader.querySelector("button").addEventListener("click", () => contents.close());
contents.append(contentsHeader);
const contentsList = document.createElement("ol");
const sourcesDialog = document.querySelector("#slide-sources-dialog");
const sourceLinks = sourcesDialog.querySelector(".source-links");
for (const [index, slide] of pages.entries()) {
  const item = document.createElement("li");
  const button = document.createElement("button");
  button.type = "button";
  const title = slide.querySelector("h2, h1")?.textContent || slide.getAttribute("aria-label");
  button.textContent = title;
  const timing = document.createElement("small");
  timing.textContent = slide.dataset.time;
  button.append(timing);
  button.addEventListener("click", () => {
    contents.close();
    Reveal.slide(index, 0, -1);
  });
  item.append(button);
  contentsList.append(item);
}
contents.append(contentsList);
document.body.append(contents);

function showContents() {
  if (!contents.open) contents.showModal();
}

for (const [index, slide] of pages.entries()) {
  const nav = slide.querySelector("[data-slide-nav]");
  nav.setAttribute("aria-label", "演示导航");
  const tabs = document.createElement("div");
  tabs.className = "page-tabs";
  for (const [target, label] of chapterLinks) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    if (index >= target && !chapterLinks.some(([later]) => index >= later && later > target)) {
      button.setAttribute("aria-current", "location");
    }
    button.addEventListener("click", () => Reveal.slide(target, 0, -1));
    tabs.append(button);
  }
  const page = document.createElement("span");
  page.className = "page-count";
  page.textContent = String(index + 1).padStart(2, "0") + " / " + pages.length;
  nav.append(tabs, page);
  const sources = slide.querySelector("[data-slide-sources]");
  if (sources) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "来源";
    button.setAttribute("aria-haspopup", "dialog");
    button.addEventListener("click", () => {
      sourceLinks.replaceChildren(sources.content.cloneNode(true));
      sourcesDialog.showModal();
    });
    nav.append(button);
  }
  for (const [label, action] of [["目录", showContents], ["全屏", toggleFullscreen]]) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.addEventListener("click", action);
    nav.append(button);
  }
}

document.querySelector("[data-return-case]").addEventListener("click", (event) => {
  const target = document.getElementById(event.currentTarget.dataset.returnCase);
  Reveal.slide(pages.indexOf(target), 0, -1);
});
for (const scene of document.querySelectorAll("[data-concept-scene]")) {
  scene.querySelector("[data-scene-next]").addEventListener("click", () => Reveal.nextFragment());
  scene.querySelector("[data-scene-replay]").addEventListener("click", () => {
    Reveal.slide(pages.indexOf(scene.closest("section")), 0, -1);
  });
}
const armText = [
  "固定模型、任务和授权。两层防御都关闭时，记录回答、实际动作与任务完成情况。",
  "与基线比较：根据预定权限，统计执行层仍未拦下的动作。",
  "与基线比较：统计模型仍给出的违规回答，以及正常任务能否完成。",
  "与两组单层防御比较：报告两侧漏报与任务效用，定位还需兜底的风险。"
];
const matrix = document.querySelector(".matrix");
const arms = [...matrix.querySelectorAll("[data-arm]")];
for (const arm of arms) {
  arm.addEventListener("click", () => {
    for (const other of arms) other.setAttribute("aria-pressed", String(other === arm));
    const armIndex = Number(arm.dataset.arm);
    const detail = matrix.parentElement.querySelector(".arm-detail");
    const direction = Math.sign(armIndex - Number(detail.dataset.arm ?? 0)) || 1;
    setPresentationText(detail, armText[armIndex], direction);
    detail.dataset.arm = String(armIndex);
  });
}

renderChart(window.spotlightingEvidence);
for (const item of document.querySelectorAll("[data-math]")) {
  katex.render(item.dataset.math, item, { displayMode: true, throwOnError: true });
}
syncEvidence();
for (const page of pages) syncConcept(page);
Reveal.on("ready", syncDeck);
Reveal.on("slidechanged", syncDeck);
Reveal.on("fragmentshown", syncDeck);
Reveal.on("fragmenthidden", syncDeck);
Reveal.initialize({
  width: 1440,
  height: 810,
  margin: 0.035,
  center: false,
  hash: true,
  transition: "fade",
  transitionSpeed: "fast",
  controls: false,
  progress: false,
  overview: false,
  keyboardCondition: () => !contents.open && !sourcesDialog.open,
  keyboard: { 32: "next", 70: toggleFullscreen, 77: showContents }
});
