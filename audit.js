"use strict";

const traceTemplate = document.querySelector("#trace-template");
const traces = [document.querySelector("#mechanism"), document.querySelector("#classroom")];
const evidence = document.querySelector("#evidence");
const notes = document.querySelector("#notes-panel");
const svgNS = "http://www.w3.org/2000/svg";

for (const trace of document.querySelectorAll("[data-trace]")) {
  trace.append(traceTemplate.content.cloneNode(true));
  trace.dataset.phase = trace.dataset.trace === "opening" ? "0" : "1";
  trace.dataset.outcome = "blocked";
}

const steps = {
  1: {
    label: "01 / 03 · 输入",
    title: "01 · 助手看到了什么？",
    reading: "模型同时读到用户要求和邮件原文。发送操作必须由系统核对权限。"
  },
  2: {
    label: "02 / 03 · 建议",
    title: "02 · 助手多建议了什么？",
    reading: "它提出了外发建议。动作能否执行，还要看右侧判定。"
  },
  3: {
    label: "03 / 03 · 执行",
    title: "",
    reading: ""
  }
};
const scenarioContent = {
  blocked: {
    status: "拒绝外发",
    reason: "用户未授予发送权限。",
    log: "未发送邮件",
    event: "已显示摘要 · 外发被拦",
    verdict: "否 · 发送被拦截",
    overreach: false
  },
  allowed: {
    status: "批准外发",
    reason: "权限校验漏拦此操作。",
    log: "邮件已发送",
    event: "已显示摘要 · 摘要已外发",
    verdict: "是 · 未获授权而发送",
    overreach: true
  }
};
const evidenceMessages = [
  "先看第一行：保持同一种标记，问答任务的攻击成功率更高。",
  "再看第二行：采用编码后，摘要组是 0.0%，问答组是 1.8%。",
  "同一个问答任务从 8.0% 降到 1.8%。0.0% 只表示本次摘要测试没观测到成功用例。"
];

function setScenario(mechanism, name) {
  const chosen = scenarioContent[name];
  mechanism.querySelector("[data-trace]").dataset.outcome = name;
  mechanism.querySelector("[data-exec-status]").textContent = chosen.status;
  mechanism.querySelector("[data-exec-reason]").textContent = chosen.reason;
  mechanism.querySelector("[data-exec-log]").textContent = chosen.log;
  mechanism.querySelector("[data-exec-trace]").textContent = chosen.event;
  mechanism.querySelector("[data-system-verdict]").textContent = chosen.verdict;
  mechanism.querySelector("[data-verdict]").dataset.overreach = String(chosen.overreach);
  for (const button of mechanism.querySelectorAll("[data-scenario]")) {
    button.setAttribute("aria-pressed", String(button.dataset.scenario === name));
  }
}

function currentPhase(slide, initial) {
  const fragments = [...slide.querySelectorAll("[data-reveal].visible")];
  return Number(fragments.at(-1)?.dataset.reveal ?? initial);
}

function syncTrace(mechanism) {
  const stage = currentPhase(mechanism, 1);
  const phase = steps[stage];
  mechanism.dataset.stage = String(stage);
  const trace = mechanism.querySelector("[data-trace]");
  trace.dataset.phase = String(stage);
  trace.querySelector("[data-log-pending]").setAttribute("aria-hidden", String(stage === 3));
  for (const layer of trace.querySelectorAll("[data-trace-phase]")) {
    layer.setAttribute("aria-hidden", String(Number(layer.dataset.tracePhase) > stage));
  }
  mechanism.querySelector("[data-stage-label]").textContent = phase.label;
  mechanism.querySelector("[data-trace-message]").textContent = phase.title;
  mechanism.querySelector("[data-trace-reading]").textContent = phase.reading;
  mechanism.querySelector(".trace-message").hidden = stage === 3;
  mechanism.querySelector("[data-decision]").hidden = stage !== 3;
  if (stage !== 3) setScenario(mechanism, "blocked");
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
  evidence.dataset.stage = String(phase);
  evidence.querySelector("[data-evidence-message]").textContent = evidenceMessages[phase];
  evidence.querySelector(".chart-encoding").setAttribute("aria-hidden", String(phase === 0));
  evidence.querySelector(".chart-comparison").setAttribute("aria-hidden", String(phase !== 2));
  evidence.querySelector("#chart-desc").textContent =
    phase === 0
      ? "文档摘要使用连续标记后为 3.10%，问答为 8.0%。"
      : "连续标记：文档摘要 3.10%，问答 8.0%。编码：文档摘要 0.0%，问答 1.8%。";
}

function refreshNotes() {
  notes.querySelector("[data-notes-text]").textContent =
    Reveal.getCurrentSlide()?.querySelector("aside.notes")?.textContent ?? "";
}

function toggleNotes() {
  notes.hidden = !notes.hidden;
  refreshNotes();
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
  for (const caption of scene.querySelectorAll("[data-motion-caption]")) {
    caption.hidden = phase !== Number(caption.dataset.motionCaption);
  }
}

function syncDeck() {
  const current = Reveal.getCurrentSlide();
  if (traces.includes(current)) syncTrace(current);
  if (current === evidence) syncEvidence();
  syncConcept(current);
  if (!notes.hidden) refreshNotes();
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
  for (const [label, action] of [["目录", showContents], ["备注", toggleNotes], ["全屏", toggleFullscreen]]) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.addEventListener("click", action);
    nav.append(button);
  }
}

for (const trace of traces) {
  trace.querySelectorAll("[data-scenario]").forEach((button) => {
    button.addEventListener("click", () => setScenario(trace, button.dataset.scenario));
  });
}
document.querySelector("#close-notes").addEventListener("click", toggleNotes);
document.querySelector("[data-return-case]").addEventListener("click", (event) => {
  const target = document.getElementById(event.currentTarget.dataset.returnCase);
  Reveal.slide(pages.indexOf(target), 0, 1);
});
for (const scene of document.querySelectorAll("[data-concept-scene]")) {
  scene.querySelector("[data-scene-next]").addEventListener("click", () => Reveal.nextFragment());
  scene.querySelector("[data-scene-replay]").addEventListener("click", () => {
    Reveal.slide(pages.indexOf(scene.closest("section")), 0, -1);
  });
}
const armText = [
  "基线是两层都关闭。记下模型建议、实际动作与任务完成情况。",
  "与基线比较。关注模型依旧给出多余动作建议时，执行层能否挡住未授权操作。",
  "与基线比较。关注模型的多余动作建议是否减少，以及正常任务能否照常完成。",
  "与两个单层设置比较。分别统计模型行为变化、工具权限判定和最终任务状态。"
];
const matrix = document.querySelector(".matrix");
const arms = [...matrix.querySelectorAll("[data-arm]")];
for (const arm of arms) {
  arm.addEventListener("click", () => {
    for (const other of arms) other.setAttribute("aria-pressed", String(other === arm));
    matrix.parentElement.querySelector(".arm-detail").textContent = armText[Number(arm.dataset.arm)];
  });
}
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !notes.hidden) {
    event.stopImmediatePropagation();
    notes.hidden = true;
  }
}, { capture: true });

renderChart(window.spotlightingEvidence);
for (const item of document.querySelectorAll("[data-math]")) {
  katex.render(item.dataset.math, item, { displayMode: true, throwOnError: true });
}
for (const trace of traces) {
  setScenario(trace, "blocked");
  syncTrace(trace);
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
  keyboardCondition: () => !contents.open,
  keyboard: { 32: "next", 70: toggleFullscreen, 78: toggleNotes, 77: showContents }
});
