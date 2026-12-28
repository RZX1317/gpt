"use strict";
function exportData() {
  let url = URL.createObjectURL(new Blob([JSON.stringify(D, null, 2)], { type: "application/json" }));
  let a = document.createElement("a");
  a.href = url;
  a.download = "Overlay_业务数据_" + new Date().toISOString().slice(0, 10) + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast("已准备数据导出");
}
function guide() {
  detailModal(
    "Overlay 工作台使用说明",
    '<div class="guide"><p><b>实际运营方式</b></p><ol><li>先按关键业务、事项类型、岗位及长期责任确认当前模式，核实现有业务输入输出。</li><li>在流程与关联关系上定义应有交接、时限、反馈、异常机制和依据。当前机制及目标要求可以同时记录。</li><li>通过 Underlay 提供的运行数据及 ITSM 等现有记录开展抽样，录入对应标准版本的评价证据。区分缺失机制、执行差异、证据不足和业务结果偏差。</li><li>每次业务复核时维护主动发展线索、依据及整体优化方案。需授权的重大取舍交颜聪决定；耿蒙蒙统筹执行，平台技术问题由夏长凯评估。</li><li>接收实际交付与运行结果，复核改善效果，必要时更新业务、岗位或交接标准，保留历史版本。</li></ol><p><b>角色边界</b>：此工作台仅管理业务模型、标准、岗位与责任、运行评价、规划方案及复核。日常执行、人员调配、派单与排期在 Underlay 管理。</p><p><b>原型说明</b>：所有人岗匹配、标准和运行数值为演示或待核实数据。无实际系统连接、自动采集或多人权限；使用当前浏览器本地存储，JSON 导入导出为 V3 独立结构。请通过真实案例替换示例，并定期备份。</p>' +
      btn("恢复初始演示数据", "resetDemo()", "danger") +
      "</div>",
  );
}
function resetDemo() {
  if (confirm("恢复初始演示数据将覆盖当前本地记录，确认已有备份？")) {
    D = clone(seed);
    closeModalSafe();
    go("home");
    save();
    toast("已恢复演示数据");
  }
}
async function importData(input) {
  let file = input.files[0];
  if (!file) return;
  try {
    let d = JSON.parse(await file.text());
    if (!valid(d)) throw Error("仅支持结构完整的 V3 数据。");
    if (confirm("导入会替换当前本地数据，请确认已备份。")) {
      D = d;
      go("home");
      save();
      toast("导入成功");
    }
  } catch (e) {
    toast(e.message || "导入失败");
  } finally {
    input.value = "";
  }
}
const navigation = [
  ["home", "整体运行总览", "M3 3h7v7H3z M14 3h7v4h-7z M14 11h7v10h-7z M3 14h7v7H3z"],
  ["biz", "业务体系", "M5 4h14v16H5z M8 8h8 M8 12h8 M8 16h5"],
  ["roles", "岗位与人员", "M3 9h18v11H3z M8 9V5h8v4 M3 13h18 M10 11h4v4h-4z"],
  [
    "rel",
    "流程与关联关系",
    "M6 5a3 3 0 1 0 0 .1 M18 5a3 3 0 1 0 0 .1 M12 18a3 3 0 1 0 0 .1 M8 7l3 8 M16 7l-3 8 M9 5h6",
  ],
  ["review", "运行评价", "M4 19h16 M6 15V9 M12 15V4 M18 15V7"],
  ["plan", "主动运营与规划", "M3 20h18 M5 16l5-6 4 3 6-9 M15 4h5v5"],
];
function go(page, opts = {}) {
  S.page = page;
  S.q = "";
  S.group = "all";
  S.status = "all";
  S.pair = null;
  S.bizTab = "overview";
  S.roleTab = "roles";
  S.relTab = "graph";
  S.evalTab = "relations";
  S.planTab = "signals";
  S.activeCat = "all";
  Object.assign(S, opts);
  render();
  window.scrollTo(0, 0);
}
function renderPage() {
  syncDerived();
  let pg = S.page === "flow" ? "rel" : S.page;
  let name = navigation.find((x) => x[0] === pg)?.[1] || "整体运行总览";
  $("crumb").textContent = name;
  $("nav").innerHTML = navigation
    .map(
      ([id, n, path]) =>
        '<button class="navbutton ' +
        (pg === id ? "active" : "") +
        '" onclick="go(\'' +
        id +
        '\')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round"><path d="' +
        path +
        '"/></svg>' +
        n +
        "</button>",
    )
    .join("");
  let out = "";
  if (pg === "home") out = overviewPage();
  if (pg === "biz") out = businessPage();
  if (pg === "roles") out = rolesPage();
  if (pg === "rel") out = relationshipPage();
  if (pg === "review") out = reviewPage();
  if (pg === "plan") out = planPage();
  $("main").innerHTML = out;
}
function render() {
  let old = document.querySelector("#canvasScroll"),
    pos = old ? { flow: old.dataset.flow, x: old.scrollLeft, y: old.scrollTop } : null;
  if (!graphPage()) {
    canvasExpanded = false;
    canvasLink = false;
    linkFrom = "";
  }
  renderPage();
  let sc = document.querySelector("#canvasScroll");
  if (sc && pos && sc.dataset.flow === pos.flow) {
    sc.scrollLeft = pos.x;
    sc.scrollTop = pos.y;
  }
  document.body?.classList.toggle("canvas-expanded", canvasExpanded && !!sc);
}
if (document.addEventListener) {
  document.addEventListener("pointermove", canvasPointerMove, { passive: false });
  document.addEventListener("pointerup", canvasPointerUp);
  document.addEventListener("pointercancel", (ev) => canvasPointerUp(ev, true));
  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape" && !$("modal")?.open) {
      if (canvasLink || linkFrom) {
        canvasLink = false;
        linkFrom = "";
        render();
      } else if (canvasExpanded) toggleCanvasExpand();
    }
  });
}
render();
