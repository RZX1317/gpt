"use strict";
// Direct-manipulation canvas: positions and free text are separate from business standards.
const NW = 218,
  NH = 104;
let canvasZoom = {},
  canvasExpanded = false,
  canvasLink = false,
  linkFrom = "",
  dragState = null,
  clickAfter = 0,
  paletteType = "";
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)),
  num = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d);
const graphPage = () => ["rel", "flow"].includes(S.page) && (S.relTab || "graph") === "graph";
const zoomOf = (f) => canvasZoom[f.id] || 0.85;
function defaultPositions(f) {
  let out = {},
    counts = {};
  for (const n of f.nodes) {
    let g = Math.max(0, D.groups.indexOf(nGroup(f, n.id))),
      i = counts[g] || 0;
    out[n.id] = { x: 42 + g * 270, y: 66 + i * 145 };
    counts[g] = i + 1;
  }
  return out;
}
function canvasLayout(f) {
  let def = defaultPositions(f);
  if (!f.canvas || typeof f.canvas !== "object" || Array.isArray(f.canvas)) f.canvas = {};
  let c = f.canvas;
  if (!c.positions || typeof c.positions !== "object" || Array.isArray(c.positions)) c.positions = {};
  for (let n of f.nodes) {
    let p = c.positions[n.id];
    if (!p || typeof p !== "object") p = def[n.id];
    c.positions[n.id] = {
      x: clamp(num(p.x, def[n.id].x), 12, 12000),
      y: clamp(num(p.y, def[n.id].y), 45, 12000),
    };
  }
  for (let id of Object.keys(c.positions)) if (!nget(f, id)) delete c.positions[id];
  if (!Array.isArray(c.notes)) c.notes = [];
  c.notes = c.notes
    .filter((n) => n && typeof n.id === "string")
    .map((n) => ({
      id: n.id,
      x: clamp(num(n.x, 50), 12, 12000),
      y: clamp(num(n.y, 80), 45, 12000),
      w: clamp(num(n.w, 230), 145, 900),
      h: clamp(num(n.h, 140), 90, 750),
      text: String(n.text ?? ""),
    }));
  return c;
}
function canvasSize(f) {
  let c = canvasLayout(f),
    w = 1130,
    h = 700;
  for (let p of Object.values(c.positions)) {
    w = Math.max(w, p.x + NW + 72);
    h = Math.max(h, p.y + NH + 75);
  }
  for (let n of c.notes) {
    w = Math.max(w, n.x + n.w + 50);
    h = Math.max(h, n.y + n.h + 50);
  }
  return { w, h };
}
function persistCanvas() {
  try {
    localStorage.setItem(key, JSON.stringify(D));
    storageAvailable = true;
  } catch (e) {
    storageAvailable = false;
  }
  let el = $("canvasStatus");
  if (el) el.textContent = storageAvailable ? "已保存到本地" : "本地保存失败，请导出备份";
}
function canvasPos(f, id) {
  return canvasLayout(f).positions[id];
}
const edgeColors = {
  ok: "#22977d",
  warn: "#c2882d",
  bad: "#c45d5d",
  unknown: "#8297ab",
  proposed: "#9474c3",
};
function edgeGeometry(f, e) {
  let a = canvasPos(f, e.source),
    b = canvasPos(f, e.target);
  if (!a || !b) return { d: "", x: 0, y: 0 };
  let ax = a.x + NW / 2,
    ay = a.y + NH / 2,
    bx = b.x + NW / 2,
    by = b.y + NH / 2,
    dx = bx - ax,
    dy = by - ay;
  // Orthogonal routes attach to the facing sides. Local lanes are only visual guides.
  if (Math.abs(dx) > Math.abs(dy) * 0.7 && Math.abs(dx) > NW - 15) {
    let s = ax + (Math.sign(dx) * NW) / 2,
      t = bx - (Math.sign(dx) * NW) / 2,
      m = (s + t) / 2;
    return { d: "M " + s + " " + ay + " H " + m + " V " + by + " H " + t, x: m, y: (ay + by) / 2 - 11 };
  }
  if (Math.abs(dy) > NH + 15) {
    let sign = Math.sign(dy),
      s = ay + (sign * NH) / 2,
      t = by - (sign * NH) / 2,
      m = (s + t) / 2;
    if (Math.abs(dx) < NW * 0.65 && Math.abs(dy) > NH + 190) {
      let rail = Math.max(a.x, b.x) + NW + 22 + (f.edges.indexOf(e) % 3) * 9;
      return {
        d: "M " + (a.x + NW) + " " + ay + " H " + rail + " V " + by + " H " + (b.x + NW),
        x: rail,
        y: (ay + by) / 2 - 11,
      };
    }
    return { d: "M " + ax + " " + s + " V " + m + " H " + bx + " V " + t, x: (ax + bx) / 2, y: m - 10 };
  }
  let rail = Math.max(a.x, b.x) + NW + 20;
  return {
    d: "M " + (a.x + NW) + " " + ay + " H " + rail + " V " + by + " H " + (b.x + NW),
    x: rail,
    y: (ay + by) / 2 - 10,
  };
}
function edgeSvg(f) {
  let c = canvasLayout(f),
    defs =
      "<defs>" +
      Object.entries(edgeColors)
        .map(
          ([k, col]) =>
            '<marker id="ce-arr-' +
            k +
            '" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto" markerUnits="strokeWidth"><path d="M0 0 L8 4 L0 8z" fill="' +
            col +
            '"/></marker>',
        )
        .join("") +
      "</defs>";
  return (
    defs +
    f.edges
      .map((e) => {
        let g = edgeGeometry(f, e),
          st = eState(e, f),
          k = S.mode === "target" && st !== "ok" ? "proposed" : st,
          col = edgeColors[k],
          sel = S.selectedType === "edge" && S.selected === e.id,
          txt = e.id + " " + (e.label || "新关联"),
          short = txt.length > 17 ? txt.slice(0, 16) + "…" : txt,
          w = Math.max(51, short.length * 9.5 + 12);
        return (
          '<g tabindex="0" role="button" aria-label="' +
          E(txt) +
          '" class="graph-edge ' +
          (sel ? "selected" : "") +
          '" data-edge-id="' +
          E(e.id) +
          "\" onclick=\"canvasSelect('edge'," +
          js(e.id) +
          ")\" onkeydown=\"if(event.key==='Enter'){canvasSelect('edge'," +
          js(e.id) +
          ')}" ><title>' +
          E(txt + " · " + (ratingLabel[st] || st)) +
          '</title><path class="hit" d="' +
          g.d +
          '"/><path d="' +
          g.d +
          '" fill="none" stroke="' +
          col +
          '" stroke-width="' +
          (sel ? 3 : 2) +
          '" ' +
          (k === "unknown" || k === "proposed" ? 'stroke-dasharray="6 4"' : "") +
          ' marker-end="url(#ce-arr-' +
          k +
          ')"/><rect x="' +
          (g.x - w / 2) +
          '" y="' +
          (g.y - 10) +
          '" width="' +
          w +
          '" height="21" rx="6" fill="white" stroke="' +
          col +
          '"/><text x="' +
          g.x +
          '" y="' +
          (g.y + 4) +
          '" font-size="11.5" font-weight="' +
          (sel ? 700 : 600) +
          '" fill="' +
          col +
          '" text-anchor="middle">' +
          E(short) +
          "</text></g>"
        );
      })
      .join("") +
    '<path id="canvasGhost" fill="none" stroke="#269284" stroke-width="2.5" stroke-dasharray="5 4" marker-end="url(#ce-arr-ok)"/>'
  );
}
function nodeHtml(f, n) {
  let p = canvasPos(f, n.id),
    b = bget(n.business),
    group = b?.group || "待明确",
    col = GCOL[Math.max(0, D.groups.indexOf(group))],
    sel = S.selectedType === "node" && S.selected === n.id;
  return (
    '<div class="design-node ' +
    (sel ? "selected " : "") +
    (n.targetOnly ? "target " : "") +
    (linkFrom === n.id ? "link-source" : "") +
    '" data-node-id="' +
    E(n.id) +
    '" style="left:' +
    p.x +
    "px;top:" +
    p.y +
    "px;width:" +
    NW +
    "px;height:" +
    NH +
    "px;border-top:3px solid " +
    col +
    '" onclick="canvasNodeClick(event,' +
    js(n.id) +
    ')"><div class="node-top" onpointerdown="canvasMoveStart(event,\'node\',' +
    js(n.id) +
    ')"><span class="grip">⠿</span><span class="node-group">' +
    E(group) +
    '</span><span class="tiny">' +
    E(n.id) +
    '</span></div><textarea aria-label="活动名称" spellcheck="false" onfocus="canvasSelect(\'node\',' +
    js(n.id) +
    ')" onchange="renameNode(' +
    js(n.id) +
    ',this.value,this)" placeholder="输入活动名称">' +
    E(n.name) +
    '</textarea><div class="node-footer" title="' +
    E(b?.name + " / " + b?.role) +
    "\" onpointerdown=\"canvasMoveStart(event,'node'," +
    js(n.id) +
    ')">' +
    E(b?.name || "待关联业务") +
    " · " +
    E(b?.role || "待明确岗位") +
    '</div><button class="graph-port" aria-label="从此活动拖出关联" title="拖到另一活动建立关联" onpointerdown="canvasConnectStart(event,' +
    js(n.id) +
    ',\'right\')" onclick="event.stopPropagation()"></button><button class="graph-port bottom-port" aria-label="从此活动向下拖出关联" title="拖到另一活动建立关联" onpointerdown="canvasConnectStart(event,' +
    js(n.id) +
    ',\'bottom\')" onclick="event.stopPropagation()"></button></div>'
  );
}
function noteHtml(n) {
  return (
    '<div data-note-id="' +
    E(n.id) +
    '" class="design-note ' +
    (S.selectedType === "note" && S.selected === n.id ? "selected" : "") +
    '" style="left:' +
    n.x +
    "px;top:" +
    n.y +
    "px;width:" +
    n.w +
    "px;height:" +
    n.h +
    "px\" onclick=\"canvasSelect('note'," +
    js(n.id) +
    ')"><div class="node-top" onpointerdown="canvasMoveStart(event,\'note\',' +
    js(n.id) +
    ')"><span class="grip">⠿</span>自由文本</div><textarea aria-label="自由文本" placeholder="在此直接编写说明、机制或分析…" onfocus="canvasSelect(\'note\',' +
    js(n.id) +
    ')" oninput="updateNoteText(' +
    js(n.id) +
    ',this.value)">' +
    E(n.text) +
    '</textarea><div class="resize-note" title="拖动调整大小" onpointerdown="canvasResizeStart(event,' +
    js(n.id) +
    ')"></div></div>'
  );
}
function qField(k, label, v, type = "input", opts = []) {
  let input =
    type === "area"
      ? '<textarea name="' + k + '">' + E(v) + "</textarea>"
      : type === "select"
        ? '<select name="' + k + '">' + opts.map(([id, t]) => opt(id, t, v)).join("") + "</select>"
        : '<input name="' + k + '" value="' + E(v) + '" required>';
  return "<label>" + E(label) + input + "</label>";
}
function canvasInspector(f) {
  let c = canvasLayout(f),
    n = S.selectedType === "node" ? nget(f, S.selected) : null,
    e = S.selectedType === "edge" ? f.edges.find((e) => e.id === S.selected) : null,
    t = S.selectedType === "note" ? c.notes.find((n) => n.id === S.selected) : null;
  if (t)
    return (
      '<div class="quick-edit"><h3>自由文本框</h3><p class="note-tip">直接在画布中编写、拖动和调整大小。仅用于图上说明，不计入业务关系及运行评价。</p><div class="tools">' +
      btn("删除文本框", "canvasDeleteSelected()", "small") +
      "</div></div>"
    );
  if (n) {
    let q =
      '<div class="quick-edit"><h3>编辑业务活动</h3><form onsubmit="saveQuickNode(event,' +
      js(n.id) +
      ')">' +
      qField("name", "活动名称", n.name) +
      qField(
        "business",
        "所属关键业务",
        n.business,
        "select",
        D.businesses.map((b) => [b.id, b.group + " / " + b.name]),
      ) +
      qField("targetOnly", "现状 / 目标", String(!!n.targetOnly), "select", [
        ["false", "现状活动"],
        ["true", "目标拟补充"],
      ]) +
      qField("desc", "工作内容及责任标准", n.desc, "area") +
      '<div class="tools"><button type="submit" class="primary small">保存活动</button><button type="button" class="small" onclick="canvasDeleteSelected()">删除</button></div></form></div>';
    return q + relationshipDetails(f);
  }
  if (e) {
    let q =
      '<div class="quick-edit"><h3>编辑关联及交接标准</h3><p class="note-tip">' +
      E(nget(f, e.source)?.name) +
      " → " +
      E(nget(f, e.target)?.name) +
      '</p><form onsubmit="saveQuickEdge(event,' +
      js(e.id) +
      ')">' +
      qField("label", "关联名称", e.label) +
      qField("kind", "关联类型", e.kind, "select", options(["交付", "协作", "依赖", "反馈"])) +
      qField("trigger", "触发条件", e.trigger, "area") +
      qField("expected", "交付内容及要求", e.expected, "area") +
      qField("timing", "时限", e.timing, "area") +
      qField("feedback", "反馈标准", e.feedback, "area") +
      qField("current", "当前实际机制", e.current, "area") +
      qField("mechanism", "机制状态", e.mechanism, "select", Object.entries(mech)) +
      '<div class="tools"><button type="submit" class="primary small">保存标准</button><button type="button" class="small" onclick="canvasDeleteSelected()">删除</button></div><p class="note-tip">标准变更将形成新版本，既有评价保留。</p></form></div>';
    return q + relationshipDetails(f);
  }
  return '<div class="quick-edit"><h3>流程编辑</h3><p class="note-tip">拖入活动与文本框。从活动边缘圆形端口拖到另一活动，点击连线后维护交接标准。选择活动可查看业务及岗位归属。</p></div>';
}
function canvasEditor(f) {
  let c = canvasLayout(f),
    sz = canvasSize(f),
    z = zoomOf(f),
    lanes = c.lanes !== false;
  let control =
    '<div class="edittools"><button class="dragtool" draggable="true" ondragstart="paletteDrag(event,\'node\')" ondragend="paletteEnd()" onclick="addCanvasItem(\'node\')">▣ 业务活动</button><button class="dragtool texttool" draggable="true" ondragstart="paletteDrag(event,\'note\')" ondragend="paletteEnd()" onclick="addCanvasItem(\'note\')">T 文本框</button><button class="' +
    (canvasLink ? "linkActive" : "") +
    '" id="linkToggle" onclick="toggleCanvasLink()">↗ 连线</button><span class="twosep"></span>' +
    btn("−", "changeZoom(-0.1)") +
    '<span class="zoomread">' +
    Math.round(z * 100) +
    "%</span>" +
    btn("+", "changeZoom(0.1)") +
    btn("适应宽度", "fitCanvas()") +
    btn(lanes ? "隐藏泳道" : "显示泳道", "toggleLanes()") +
    '<span class="flexgrow"></span>' +
    btn("恢复排版", "resetCanvasLayout()") +
    btn(canvasExpanded ? "退出全屏" : "展开画布", "toggleCanvasExpand()") +
    "</div>";
  let bg = lanes
    ? D.groups
        .map(
          (g, i) =>
            '<div class="lane-bg" style="left:' +
            (22 + i * 270) +
            "px;top:10px;width:258px;height:" +
            (sz.h - 20) +
            'px"><div class="lane-title" style="color:' +
            GCOL[i] +
            '">' +
            E(g) +
            "</div></div>",
        )
        .join("")
    : "";
  return (
    '<section id="designer" class="designer ' +
    (canvasExpanded ? "expanded" : "") +
    '">' +
    control +
    '<div class="designer-body"><div class="designer-main"><div id="canvasScroll" data-flow="' +
    E(f.id) +
    '" class="canvas-scroll" ondragover="canvasDragOver(event)" ondragleave="canvasDragLeave(event)" ondrop="canvasDrop(event)"><div id="canvasSpace" class="canvas-space" style="width:' +
    sz.w * z +
    "px;height:" +
    sz.h * z +
    'px"><div id="canvasStage" class="edit-stage" style="width:' +
    sz.w +
    "px;height:" +
    sz.h +
    "px;transform:scale(" +
    z +
    ')" onclick="canvasBackground(event)">' +
    bg +
    '<svg id="canvasEdges" class="canvas-svg" width="' +
    sz.w +
    '" height="' +
    sz.h +
    '" viewBox="0 0 ' +
    sz.w +
    " " +
    sz.h +
    '">' +
    edgeSvg(f) +
    "</svg>" +
    f.nodes.map((n) => nodeHtml(f, n)).join("") +
    c.notes.map(noteHtml).join("") +
    (!f.nodes.length && !c.notes.length
      ? '<div class="canvas-empty">拖入业务活动或文本框，开始设计流程</div>'
      : "") +
    '</div></div></div></div><aside class="designer-inspector" id="canvasInspector">' +
    canvasInspector(f) +
    '</aside></div><div class="designer-bottom"><span>拖入两类元素 · 拖动顶部移动 · 从圆形端口拉线 · 文本直接编辑 · 点击连线编辑标准</span><span class="canvas-status" id="canvasStatus">本地保存</span></div></section>'
  );
}
function canvasSelect(type, id) {
  S.selectedType = type;
  S.selected = id;
  let f = fnow(),
    stage = document.querySelector("#canvasStage");
  if (!stage) return;
  for (let el of stage.querySelectorAll("[data-node-id],[data-note-id]")) {
    el.classList.toggle(
      "selected",
      (type === "node" && el.dataset.nodeId === id) || (type === "note" && el.dataset.noteId === id),
    );
    el.classList.toggle("link-source", el.dataset.nodeId === linkFrom && !!linkFrom);
  }
  for (let el of stage.querySelectorAll("[data-edge-id]"))
    el.classList.toggle("selected", type === "edge" && el.dataset.edgeId === id);
  // Do not replace the currently focused input or the node/notes during direct text editing.
  $("canvasInspector").innerHTML = canvasInspector(f);
}
function setSel(type, id) {
  if (graphPage()) canvasSelect(type, id);
  else legacySetSel(type, id);
}
function locateRelation(id) {
  if (!id) return;
  if (!graphPage()) {
    legacyLocateRelation(id);
    return;
  }
  let f = fnow(),
    e = f.edges.find((e) => e.id === id);
  if (!e) return;
  canvasSelect("edge", id);
  let sc = document.querySelector("#canvasScroll");
  if (sc) {
    let g = edgeGeometry(f, e),
      z = zoomOf(f);
    sc.scrollLeft = Math.max(0, g.x * z - sc.clientWidth / 2);
    sc.scrollTop = Math.max(0, g.y * z - sc.clientHeight / 2);
    $("designer").scrollIntoView({ block: "nearest", behavior: "smooth" });
  }
}
function selectCanvasFlow(id) {
  canvasLink = false;
  linkFrom = "";
  selectFlow(id);
}
function redrawEdges() {
  let svg = document.querySelector("#canvasEdges");
  if (svg) svg.innerHTML = edgeSvg(fnow());
}
function changeZoom(d) {
  let f = fnow();
  canvasZoom[f.id] = clamp(Math.round((zoomOf(f) + d) * 100) / 100, 0.4, 1.6);
  render();
}
function fitCanvas() {
  let sc = document.querySelector("#canvasScroll");
  if (sc) {
    let f = fnow();
    canvasZoom[f.id] = clamp((sc.clientWidth - 10) / canvasSize(f).w, 0.3, 1.35);
    render();
    $("canvasScroll").scrollLeft = 0;
  }
}
function toggleCanvasExpand() {
  canvasExpanded = !canvasExpanded;
  render();
}
function toggleLanes() {
  let c = canvasLayout(fnow());
  c.lanes = c.lanes === false;
  persistCanvas();
  render();
}
function resetCanvasLayout() {
  if (!confirm("仅恢复活动节点排版，保留业务关系、标准和文本框。确定？")) return;
  canvasLayout(fnow()).positions = defaultPositions(fnow());
  save();
}
function canvasPoint(ev) {
  let el = document.querySelector("#canvasStage"),
    z = zoomOf(fnow()),
    r = el?.getBoundingClientRect();
  return r ? { x: (ev.clientX - r.left) / z, y: (ev.clientY - r.top) / z } : { x: 60, y: 100 };
}
function paletteDrag(ev, type) {
  paletteType = type;
  ev.dataTransfer.effectAllowed = "copy";
  ev.dataTransfer.setData("text/plain", "overlay-canvas:" + type);
}
function paletteEnd() {
  paletteType = "";
  document.querySelector("#canvasScroll")?.classList.remove("drop-ready");
}
function canvasDragOver(ev) {
  if (!paletteType) return;
  ev.preventDefault();
  ev.dataTransfer.dropEffect = "copy";
  $("canvasScroll").classList.add("drop-ready");
}
function canvasDragLeave(ev) {
  if (!ev.currentTarget.contains(ev.relatedTarget)) ev.currentTarget.classList.remove("drop-ready");
}
function canvasDrop(ev) {
  let type = paletteType || ev.dataTransfer.getData("text/plain").replace("overlay-canvas:", "");
  if (!["node", "note"].includes(type)) return;
  ev.preventDefault();
  let p = canvasPoint(ev);
  paletteEnd();
  addCanvasItem(type, p);
}
function addCanvasItem(type, p) {
  let f = fnow(),
    c = canvasLayout(f),
    sc = document.querySelector("#canvasScroll"),
    z = zoomOf(f);
  if (!p) {
    p = sc
      ? {
          x: (sc.scrollLeft + sc.clientWidth / 2) / z - 110,
          y: (sc.scrollTop + sc.clientHeight / 2) / z - 52,
        }
      : { x: 65, y: 90 };
    let avoid = 0;
    while (
      Object.values(c.positions).some((q) => Math.abs(q.x - p.x) < NW && Math.abs(q.y - p.y) < NH) &&
      avoid++ < 8
    )
      p.y += NH + 18;
  }
  p = { x: Math.max(12, Math.round(p.x)), y: Math.max(45, Math.round(p.y)) };
  if (type === "node") {
    if (!D.businesses.length) {
      toast("请先建立关键业务");
      return;
    }
    let g = D.groups[clamp(Math.floor((p.x - 22) / 270), 0, D.groups.length - 1)],
      b = D.businesses.find((b) => b.group === g) || D.businesses[0],
      id = uniq(
        "N",
        f.nodes.map((n) => n.id),
      );
    f.nodes.push({ id, business: b.id, name: "新业务活动", desc: "", targetOnly: S.mode === "target" });
    c.positions[id] = p;
    S.selectedType = "node";
    S.selected = id;
  } else {
    let id = uniq(
      "TXT",
      c.notes.map((n) => n.id),
    );
    c.notes.push({ id, ...p, w: 235, h: 145, text: "" });
    S.selectedType = "note";
    S.selected = id;
  }
  save();
  let area = canvasElement(type, S.selected)?.querySelector("textarea");
  if (area) {
    area.focus();
    area.select();
  }
}
function canvasElement(type, id) {
  let attr = type === "note" ? "noteId" : "nodeId",
    sel = type === "note" ? "[data-note-id]" : "[data-node-id]";
  return [...(document.querySelector("#canvasStage")?.querySelectorAll(sel) || [])].find(
    (el) => el.dataset[attr] === id,
  );
}
function renameNode(id, name, el) {
  let n = nget(fnow(), id);
  if (!n) return;
  name = String(name).trim();
  if (!name) {
    if (el) el.value = n.name;
    return;
  }
  n.name = name;
  persistCanvas();
  if (graphPage() && document.querySelector("#canvasStage")) {
    canvasSelect("node", id);
    redrawEdges();
  }
}
function updateNoteText(id, v) {
  let n = canvasLayout(fnow()).notes.find((n) => n.id === id);
  if (n) {
    n.text = String(v);
    persistCanvas();
  }
}
function canvasNodeClick(ev, id) {
  if (Date.now() < clickAfter || ev.target.closest("textarea,button")) return;
  if (canvasLink) {
    if (!linkFrom) {
      linkFrom = id;
      canvasSelect("node", id);
      if ($("canvasStatus")) $("canvasStatus").textContent = "请选择接收活动";
    } else if (linkFrom !== id) {
      let from = linkFrom;
      canvasLink = false;
      linkFrom = "";
      createCanvasEdge(from, id);
    } else {
      linkFrom = "";
      canvasSelect("node", id);
    }
  } else canvasSelect("node", id);
}
function canvasBackground(ev) {
  if (ev.target === ev.currentTarget) {
    linkFrom = "";
    canvasSelect("", "");
  }
}
function toggleCanvasLink() {
  canvasLink = !canvasLink;
  linkFrom = "";
  render();
  if ($("canvasStatus"))
    $("canvasStatus").textContent = canvasLink ? "依次点击发起和接收活动" : "连线模式已关闭";
}
function createCanvasEdge(from, to) {
  let f = fnow();
  if (from === to || !nget(f, from) || !nget(f, to)) return false;
  let id = uniq(
    f.id + "R",
    f.edges.map((e) => e.id),
  );
  f.edges.push({
    id,
    source: from,
    target: to,
    label: "新关联",
    kind: "交付",
    need: "待核实",
    expected: "",
    current: "",
    mechanism: "unknown",
    trigger: "",
    timing: "",
    feedback: "",
    exception: "",
    standardSource: "",
    stdNotes: "",
    stdVersion: 1,
    total: 0,
    done: 0,
    proof: "待核实",
  });
  S.selectedType = "edge";
  S.selected = id;
  canvasLink = false;
  linkFrom = "";
  save();
  document.querySelector('#canvasInspector input[name="label"]')?.focus();
  return id;
}
function canvasMoveStart(ev, type, id) {
  if (ev.button !== 0) return;
  ev.stopPropagation();
  ev.preventDefault();
  canvasSelect(type, id);
  let p = type === "node" ? canvasPos(fnow(), id) : canvasLayout(fnow()).notes.find((n) => n.id === id);
  if (!p) return;
  dragState = {
    type: "move",
    kind: type,
    id,
    x: ev.clientX,
    y: ev.clientY,
    ox: p.x,
    oy: p.y,
    moved: false,
    pointer: ev.pointerId,
  };
}
function canvasResizeStart(ev, id) {
  if (ev.button !== 0) return;
  ev.stopPropagation();
  ev.preventDefault();
  canvasSelect("note", id);
  let n = canvasLayout(fnow()).notes.find((n) => n.id === id);
  dragState = {
    type: "resize",
    kind: "note",
    id,
    x: ev.clientX,
    y: ev.clientY,
    w: n.w,
    h: n.h,
    moved: false,
    pointer: ev.pointerId,
  };
}
function canvasConnectStart(ev, id, port) {
  if (ev.button !== 0) return;
  ev.stopPropagation();
  ev.preventDefault();
  let p = canvasPos(fnow(), id);
  if (!p) return;
  linkFrom = id;
  canvasSelect("node", id);
  dragState = {
    type: "link",
    id,
    ax: p.x + (port === "right" ? NW : NW / 2),
    ay: p.y + (port === "right" ? NH / 2 : NH),
    pointer: ev.pointerId,
  };
  canvasPointerMove(ev);
}
function canvasPointerMove(ev) {
  let d = dragState;
  if (!d || (d.pointer != null && ev.pointerId !== d.pointer)) return;
  ev.preventDefault();
  let f = fnow(),
    z = zoomOf(f);
  if (d.type === "link") {
    let p = canvasPoint(ev),
      g = $("canvasGhost");
    if (g)
      g.setAttribute("d", "M " + d.ax + " " + d.ay + " H " + (d.ax + p.x) / 2 + " V " + p.y + " H " + p.x);
    let over = document.elementFromPoint?.(ev.clientX, ev.clientY)?.closest("[data-node-id]");
    for (let el of document.querySelectorAll?.("[data-node-id]") || [])
      el.classList.toggle("connection-hover", el === over && el.dataset.nodeId !== d.id);
    return;
  }
  let dx = (ev.clientX - d.x) / z,
    dy = (ev.clientY - d.y) / z;
  if (Math.abs(dx) + Math.abs(dy) > 3) d.moved = true;
  if (!d.moved) return;
  let obj = d.kind === "node" ? canvasPos(f, d.id) : canvasLayout(f).notes.find((n) => n.id === d.id),
    el = canvasElement(d.kind, d.id);
  if (!obj) return;
  if (d.type === "move") {
    obj.x = clamp(Math.round(d.ox + dx), 12, 12000);
    obj.y = clamp(Math.round(d.oy + dy), 45, 12000);
    if (el) {
      el.style.left = obj.x + "px";
      el.style.top = obj.y + "px";
    }
  } else {
    obj.w = clamp(Math.round(d.w + dx), 145, 900);
    obj.h = clamp(Math.round(d.h + dy), 90, 750);
    if (el) {
      el.style.width = obj.w + "px";
      el.style.height = obj.h + "px";
    }
  }
  if (d.kind === "node") redrawEdges();
}
function canvasPointerUp(ev, cancel = false) {
  let d = dragState;
  if (!d || (d.pointer != null && ev.pointerId !== d.pointer)) return;
  dragState = null;
  if (d.type === "link") {
    let target =
      !cancel &&
      document.elementFromPoint?.(ev.clientX, ev.clientY)?.closest("[data-node-id]")?.dataset.nodeId;
    linkFrom = "";
    clickAfter = Date.now() + 250;
    for (let el of document.querySelectorAll?.(".connection-hover,.link-source") || []) {
      el.classList.remove("connection-hover", "link-source");
    }
    if (target && target !== d.id) createCanvasEdge(d.id, target);
    else {
      redrawEdges();
      if ($("canvasStatus")) $("canvasStatus").textContent = "拖到其他活动建立关联";
    }
    return;
  }
  if (d.moved) {
    clickAfter = Date.now() + 250;
    persistCanvas();
    render();
  }
}
function saveQuickNode(ev, id) {
  ev.preventDefault();
  let n = nget(fnow(), id);
  if (!n) return;
  let x = Object.fromEntries(new FormData(ev.currentTarget));
  if (!x.name.trim() || !bget(x.business)) {
    toast("请填写活动名称及所属业务");
    return;
  }
  Object.assign(n, x, { name: x.name.trim(), targetOnly: x.targetOnly === "true" });
  save();
  toast("活动已保存");
}
function applyEdgePatch(id, x) {
  let f = fnow(),
    e = f.edges.find((e) => e.id === id);
  if (!e || !String(x.label || "").trim()) return false;
  x.label = x.label.trim();
  let keys = ["label", "kind", "trigger", "expected", "timing", "feedback", "current", "mechanism"];
  let patch = Object.fromEntries(
    keys.filter((k) => Object.prototype.hasOwnProperty.call(x, k)).map((k) => [k, x[k]]),
  );
  archiveVersion(
    "edge",
    id,
    f.id,
    e,
    keys.some((k) => k in patch && String(e[k] ?? "") !== String(patch[k] ?? "")),
  );
  Object.assign(e, patch);
  save();
  return true;
}
function saveQuickEdge(ev, id) {
  ev.preventDefault();
  if (applyEdgePatch(id, Object.fromEntries(new FormData(ev.currentTarget)))) toast("交接标准已保存");
  else toast("请输入关联名称");
}
function canvasDeleteSelected() {
  let f = fnow(),
    id = S.selected,
    t = S.selectedType;
  if (t === "node" && f.edges.some((e) => e.source === id || e.target === id)) {
    toast("存在业务关联，请先调整或移除连线");
    return;
  }
  if (
    t === "edge" &&
    (D.reviews.some((r) => r.scope === "edge" && r.flow === f.id && r.ref === id) ||
      D.proposals.some((p) => p.origin === "edge:" + f.id + ":" + id))
  ) {
    toast("关联已有评价或改善方案，请先处理引用");
    return;
  }
  if (
    !confirm("确认删除选中的" + ({ node: "业务活动", edge: "关联关系", note: "文本框" }[t] || "对象") + "？")
  )
    return;
  if (t === "note") {
    let c = canvasLayout(f);
    c.notes = c.notes.filter((n) => n.id !== id);
  } else if (t === "node") f.nodes = f.nodes.filter((n) => n.id !== id);
  else if (t === "edge") f.edges = f.edges.filter((e) => e.id !== id);
  S.selected = "";
  save();
}
