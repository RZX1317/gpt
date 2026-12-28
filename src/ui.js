"use strict";
let toastTimer;
function toast(s) {
  $("toast").textContent = s;
  $("toast").style.display = "block";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("toast").style.display = "none"), 3000);
}
function selectFlow(id) {
  S.flow = id;
  let f = fnow();
  S.selectedType = "edge";
  S.selected = f.edges[0]?.id || f.nodes[0]?.id || "";
  if (!f.edges.length) S.selectedType = "node";
  S.pair = null;
  render();
}
function legacySetSel(type, id) {
  S.selectedType = type;
  S.selected = id;
  let sc = document.querySelector(".svgscroll");
  let pos = sc?.scrollTop || 0;
  render();
  sc = document.querySelector(".svgscroll");
  if (sc) sc.scrollTop = pos;
  if (window.innerWidth < 1050)
    document.querySelector(".inspector")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
}
function setMode(m) {
  S.mode = m;
  render();
}
function legacyLocateRelation(id) {
  if (!id) return;
  setSel("edge", id);
  let svg = document.querySelector(".svgscroll svg"),
    el = svg?.querySelector("[data-edge=" + CSS.escape(id) + "]");
  if (el) {
    let box = el.getBBox(),
      sc = document.querySelector(".svgscroll"),
      scale = svg.getBoundingClientRect().height / svg.viewBox.baseVal.height;
    sc.scrollTop = Math.max(0, (box.y + box.height / 2) * scale - sc.clientHeight / 2);
  }
}
function filter(k, v) {
  S[k] = v;
  render();
}
function table(head, rows, cls = "") {
  return (
    '<div class="tablewrap"><table class="' +
    cls +
    '"><thead><tr>' +
    head.map((h) => "<th>" + E(h) + "</th>").join("") +
    "</tr></thead><tbody>" +
    rows.join("") +
    "</tbody></table></div>"
  );
}
const row = (...cells) => "<tr>" + cells.map((c) => "<td>" + c + "</td>").join("") + "</tr>";
const textcell = (t, sub) => "<b>" + E(t) + "</b>" + (sub ? '<div class="subtle">' + E(sub) + "</div>" : "");
function btn(t, action, cls = "") {
  return '<button class="' + cls + '" onclick="' + action + '">' + E(t) + "</button>";
}
const opt = (value, text, selected) =>
  '<option value="' + E(value) + '" ' + (value === selected ? "selected" : "") + ">" + E(text) + "</option>";
function select(values, cur, action) {
  return '<select onchange="' + action + '">' + values.map(([v, t]) => opt(v, t, cur)).join("") + "</select>";
}
function head(title, desc, extra = "") {
  return (
    '<div class="pagehead"><div><h1>' +
    title +
    "</h1><p>" +
    desc +
    '</p></div><div class="tools">' +
    extra +
    "</div></div>"
  );
}
function panel(title, desc, body, extra = "", cls = "") {
  return (
    '<section class="panel ' +
    cls +
    '"><div class="panel-head"><div><h2>' +
    title +
    "</h2>" +
    (desc ? "<p>" + desc + "</p>" : "") +
    '</div><div class="tools">' +
    extra +
    "</div></div>" +
    body +
    "</section>"
  );
}
const body = (x) => '<div class="panel-body">' + x + "</div>";
const bar = (ls) => {
  let c = counts(ls);
  return (
    '<div class="bar" aria-label="' +
    E(
      Object.entries(c)
        .map(([k, v]) => labels[k] + " " + v)
        .join("、"),
    ) +
    '">' +
    Object.keys(c)
      .map(
        (k) =>
          '<span class="' + k + '" style="width:' + (ls.length ? (100 * c[k]) / ls.length : 0) + '%"></span>',
      )
      .join("") +
    "</div>"
  );
};
const legend = () =>
  '<div class="legend">' + ["ok", "warn", "bad", "unknown"].map((k) => badge(k)).join("") + "</div>";
function metric(label, value, note, act, cls = "") {
  return (
    '<button class="metric" onclick="' +
    act +
    '"><div class="m-title">' +
    label +
    '</div><div class="m-value ' +
    cls +
    '">' +
    value +
    '</div><div class="m-note">' +
    note +
    "</div></button>"
  );
}
function searchBiz(s) {
  S.q = s;
  render();
  let i = document.querySelector("input[type=search]");
  if (i) {
    i.focus();
    i.setSelectionRange(s.length, s.length);
  }
}
const escSvg = E;
function dl(k, v) {
  return "<dt>" + E(k) + "</dt><dd>" + E(v || "待补充") + "</dd>";
}
function field(n, label, value, kind = "text", options = [], full = false, required = false) {
  const attr = ' name="' + E(n) + '" ' + (required ? "required" : "") + " ";
  let inp =
    kind === "select"
      ? "<select" + attr + ">" + options.map(([v, t]) => opt(v, t, value)).join("") + "</select>"
      : kind === "textarea"
        ? "<textarea" + attr + ">" + E(value) + "</textarea>"
        : "<input" +
          attr +
          'type="' +
          kind +
          '" value="' +
          E(value) +
          '" ' +
          (kind === "number" ? 'min="0" step="1"' : "") +
          ">";
  return (
    '<label class="field ' +
    (full ? "full" : "") +
    '"><span>' +
    E(label) +
    (required ? " *" : "") +
    "</span>" +
    inp +
    "</label>"
  );
}
const selField = (n, l, v, ops, full = false, req = false) => field(n, l, v, "select", ops, full, req);
const txt = (n, l, v, req = false, full = false) => field(n, l, v, "text", [], full, req);
const area = (n, l, v, req = false) => field(n, l, v, "textarea", [], true, req);
const options = (ls) => ls.map((l) => [l, l]);
let onSubmit = null,
  onDelete = null;
function modal(title, fields, submit, deleteFn = null, hint = "") {
  onSubmit = submit;
  onDelete = deleteFn;
  $("modal").innerHTML =
    '<form id="editform"><div class="modalhead"><h2>' +
    E(title) +
    "</h2>" +
    btn("关闭", "closeModal()", "ghost") +
    '</div><div class="modalbody">' +
    (hint ? '<div class="notice">' + E(hint) + "</div>" : "") +
    '<div class="formgrid">' +
    fields +
    '</div><div class="error" id="formerror"></div></div><div class="modalfoot">' +
    (deleteFn ? '<button type="button" class="danger" onclick="removeModal()">删除</button>' : "") +
    '<div class="fill"></div><button type="button" onclick="closeModal()">取消</button><button class="primary" type="submit">保存</button></div></form>';
  $("modal")
    .querySelectorAll("button[onclick]")
    .forEach((b) => (b.type = "button"));
  $("editform").onsubmit = (ev) => {
    ev.preventDefault();
    try {
      let x = Object.fromEntries(new FormData(ev.currentTarget));
      onSubmit(x);
      closeModal();
      save();
      toast("已保存" + (storageAvailable ? "" : "（仅本次会话，请导出）"));
    } catch (e) {
      $("formerror").textContent = e.message || String(e);
    }
  };
  if (!$("modal").open) $("modal").showModal();
}
function closeModal() {
  $("modal").close();
}
function removeModal() {
  if (!onDelete) return;
  if (confirm("删除此条记录？")) {
    try {
      onDelete();
      closeModal();
      save();
      toast("已删除");
    } catch (e) {
      $("formerror").textContent = e.message;
    }
  }
}
const bBtn = (id) =>
  id ? btn(bname(id), "businessDetail(" + js(id) + ")", "linklike") : '<span class="subtle">部门整体</span>';
const pBtn = (id) =>
  id ? btn(pname(id), "personDetail(" + js(id) + ")", "linklike") : '<span class="subtle">待明确</span>';
const pOpts = () => [["", "待明确"], ...D.people.map((p) => [p.id, p.name + " · " + p.group])];
const bOpts = () => [["", "部门整体"], ...D.businesses.map((b) => [b.id, b.group + " / " + b.name])];
const roleOpts = () => [["待确认", "待确认"], ...options(D.roles)];
function tabs(list, cur, keyName) {
  return (
    '<div class="ops-subhead"><div class="tabs">' +
    list
      .map(([k, l]) => btn(l, "filter('" + keyName + "'," + js(k) + ")", k === cur ? "active" : ""))
      .join("") +
    "</div></div>"
  );
}
function detailModal(title, content, actions = "") {
  $("modal").innerHTML =
    '<div class="modalhead"><h2>' +
    E(title) +
    "</h2>" +
    btn("关闭", "closeModal()", "ghost") +
    '</div><div class="modalbody">' +
    content +
    '</div><div class="modalfoot"><div class="fill"></div>' +
    actions +
    btn("返回", "closeModal()") +
    "</div>";
  if (!$("modal").open) $("modal").showModal();
}
function infoGrid(ls) {
  return (
    '<div class="detail-list">' +
    ls
      .map(([k, v]) => "<div><small>" + E(k) + "</small><strong>" + E(v || "待核实") + "</strong></div>")
      .join("") +
    "</div>"
  );
}
function notice() {
  return (
    '<div class="notice op-notice"><b>原型 · 证据待核实</b><span>业务范围源于讨论，人员匹配、标准及运行评价为示例或待核实数据；执行信息由 Underlay 或业务系统提供。' +
    (!storageAvailable ? " 浏览器存储不可用，请导出备份。" : "") +
    "</span>" +
    btn("使用说明", "guide()", "small") +
    "</div>"
  );
}
function dateBar() {
  return (
    '<div class="opsbar"><label>评价观察日期 <input type="date" aria-label="评价观察日期" value="' +
    E(D.asof) +
    '" onchange="changeDate(this.value)"></label><span class="push tiny">展示截至该日期、与当前标准版本一致的最近评价</span></div>'
  );
}
function changeDate(v) {
  if (v) {
    D.asof = v;
    save();
  }
}
