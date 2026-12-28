"use strict";
const $ = (id) => document.getElementById(id),
  key = "overlay_business_architecture_v3";
const clone = (x) => JSON.parse(JSON.stringify(x));
// D 保存可导出的业务数据。S 仅记录当前页面、筛选条件和选中项。
let D = clone(seed),
  storageAvailable = true;

const businessLabel = { ok: "正常", warn: "待改善", bad: "未达标", unknown: "待核实" };
const labels = { ok: "正常", warn: "待改善", bad: "缺失", unknown: "待核实", proposed: "拟调整" };
const mech = { built: "已建立", partial: "不完整", missing: "缺失", unknown: "待核实" };
const stages = ["待分析", "方案设计", "待执行", "执行中", "待效果验证", "已完成"];
const GCOL = ["#3779b8", "#188878", "#8c69b5", "#bd873d"];
let S = {
  page: "home",
  flow: "F02",
  selected: "C08",
  selectedType: "edge",
  mode: "current",
  group: "all",
  q: "",
  status: "all",
  pair: null,
  view: "board",
  planFilter: "all",
};
const E = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (x) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[x],
  );
// 将参数编码为双引号 HTML 属性中的 JavaScript 字面量。
const js = (v) =>
  JSON.stringify(v)
    .replace(/&/g, "\\u0026")
    .replace(/</g, "\\u003c")
    .replace(/'/g, "\\u0027")
    .replace(/"/g, "&quot;");
const bget = (id) => D.businesses.find((b) => b.id === id),
  fget = (id) => D.flows.find((f) => f.id === id),
  fnow = () => fget(S.flow) || D.flows[0],
  nget = (f, id) => f.nodes.find((n) => n.id === id),
  edges = () => D.flows.flatMap((f) => f.edges.map((e) => ({ ...e, flow: f.id })));
const badge = (s, t) => '<span class="badge ' + E(s) + '">' + E(t || labels[s] || s) + "</span>";
const uniq = (prefix, list) => {
  let i = 1;
  while (list.includes(prefix + String(i).padStart(2, "0"))) i++;
  return prefix + String(i).padStart(2, "0");
};
const state = (e) => eState(e, D.flows.find((f) => f.edges.some((x) => x.id === e.id)) || fnow());
const rate = (e) => (e.total > 0 ? Math.round((100 * e.done) / e.total) + "%" : "暂无样本");
const nGroup = (f, id) => bget(nget(f, id)?.business)?.group || "未归属";
const counts = (ls) =>
  Object.fromEntries(["ok", "warn", "bad", "unknown"].map((k) => [k, ls.filter((x) => x === k).length]));
function validBase(d) {
  return (
    d &&
    d.version === 1 &&
    Array.isArray(d.groups) &&
    d.groups.length === 4 &&
    Array.isArray(d.roles) &&
    Array.isArray(d.businesses) &&
    Array.isArray(d.flows) &&
    d.flows.length > 0 &&
    Array.isArray(d.issues) &&
    d.businesses.every(
      (b) => typeof b.id === "string" && typeof b.name === "string" && d.groups.includes(b.group),
    ) &&
    new Set(d.businesses.map((b) => b.id)).size === d.businesses.length &&
    d.flows.every(
      (f) =>
        typeof f.name === "string" &&
        Array.isArray(f.nodes) &&
        Array.isArray(f.edges) &&
        new Set(f.nodes.map((n) => n.id)).size === f.nodes.length &&
        new Set(f.edges.map((e) => e.id)).size === f.edges.length &&
        f.nodes.every((n) => d.businesses.some((b) => b.id === n.business)) &&
        f.edges.every(
          (e) =>
            f.nodes.some((n) => n.id === e.source) &&
            f.nodes.some((n) => n.id === e.target) &&
            e.source !== e.target &&
            Object.keys(mech).includes(e.mechanism) &&
            Number.isInteger(e.total) &&
            Number.isInteger(e.done) &&
            e.done >= 0 &&
            e.done <= e.total,
        ),
    )
  );
}
function save() {
  try {
    localStorage.setItem(key, JSON.stringify(D));
  } catch (e) {
    storageAvailable = false;
  }
  render();
}
const pget = (id) => D.people.find((p) => p.id === id),
  pname = (id) => pget(id)?.name || "待明确",
  bname = (id) => bget(id)?.name || "部门整体";
const verdicts = ["符合", "存在差异", "未达标", "证据不足"];
const propStates = ["待核实", "方案设计", "待授权", "已移交", "待效果复核", "已复核", "继续优化"];
const rname = (scope, ref, flow) =>
  scope === "edge" ? fget(flow)?.edges.find((e) => e.id === ref)?.label : bname(ref);
const objFor = (scope, ref, flow) =>
  scope === "edge" ? fget(flow)?.edges.find((e) => e.id === ref) : bget(ref);
const versionOf = (scope, ref, flow) => objFor(scope, ref, flow)?.stdVersion || 1;
const evalsFor = (scope, ref, flow = "") =>
  D.reviews
    .filter((r) => r.scope === scope && r.ref === ref && (scope !== "edge" || r.flow === flow))
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id, undefined, { numeric: true }))
    .reverse();
const currentEval = (scope, ref, flow = "") =>
  evalsFor(scope, ref, flow).find((r) => r.version === versionOf(scope, ref, flow));
const upToAsOf = (r) => r.date <= D.asof;
const currentAt = (scope, ref, flow = "") =>
  evalsFor(scope, ref, flow).find((r) => r.version === versionOf(scope, ref, flow) && upToAsOf(r));
function eState(e, f) {
  if (e.mechanism === "missing") return "bad";
  if (e.mechanism === "unknown") return "unknown";
  if (e.mechanism === "partial") return "warn";
  let r = currentAt("edge", e.id, f.id);
  if (!r || r.verdict === "证据不足" || r.total === 0) return "unknown";
  return r.verdict === "未达标" ? "bad" : r.verdict === "存在差异" || r.done < r.total ? "warn" : "ok";
}
function bsState(b) {
  let r = currentAt("business", b.id);
  return r
    ? r.verdict === "符合"
      ? "ok"
      : r.verdict === "存在差异"
        ? "warn"
        : r.verdict === "未达标"
          ? "bad"
          : "unknown"
    : "unknown";
}
const ratingLabel = { ok: "符合", warn: "待改善", bad: "未达标 / 缺失", unknown: "待核实" };
const coverage = (r) => D.people.filter((p) => p.role === r.name && p.level === "可独立").length;
const dueReview = (b) => b.nextReview && b.nextReview <= D.asof;
function valid(d) {
  if (
    !validBase(d) ||
    d.schema !== "overlay-v3" ||
    !Array.isArray(d.people) ||
    !Array.isArray(d.roleDefs) ||
    !Array.isArray(d.types) ||
    !Array.isArray(d.reviews) ||
    !Array.isArray(d.proposals) ||
    !Array.isArray(d.signals) ||
    !Array.isArray(d.versions) ||
    !Array.isArray(d.snapshots) ||
    typeof d.asof !== "string"
  )
    return false;
  const unique = (xs) =>
      xs.every((x) => typeof x.id === "string") && new Set(xs.map((x) => x.id)).size === xs.length,
    bs = new Set(d.businesses.map((b) => b.id)),
    ps = new Set(d.people.map((p) => p.id)),
    fs = new Set(d.flows.map((f) => f.id));
  return (
    unique(d.people) &&
    unique(d.types) &&
    unique(d.reviews) &&
    unique(d.proposals) &&
    unique(d.signals) &&
    d.businesses.every((b) => (!b.ownerID || ps.has(b.ownerID)) && (!b.backupID || ps.has(b.backupID))) &&
    d.types.every((t) => (!t.business || bs.has(t.business)) && (!t.flow || fs.has(t.flow))) &&
    d.reviews.every(
      (r) =>
        ["business", "edge"].includes(r.scope) &&
        Number.isInteger(r.version) &&
        typeof r.date === "string" &&
        typeof r.period === "string" &&
        verdicts.includes(r.verdict) &&
        Number.isInteger(r.total) &&
        Number.isInteger(r.done) &&
        r.total >= 0 &&
        r.done >= 0 &&
        r.done <= r.total &&
        (r.scope === "business"
          ? bs.has(r.ref)
          : d.flows.some((f) => f.id === r.flow && f.edges.some((e) => e.id === r.ref))),
    )
  );
}
try {
  let raw = localStorage.getItem(key);
  if (raw) {
    let p = JSON.parse(raw);
    if (valid(p)) D = p;
  }
} catch (e) {
  storageAvailable = false;
}
function syncDerived() {
  for (let f of D.flows)
    for (let e of f.edges) {
      let r = currentAt("edge", e.id, f.id);
      e.total = r?.total || 0;
      e.done = r?.done || 0;
      e.proof = r ? r.source + "；" + r.notes : "当前标准版本无评价样本；待核实";
    }
  for (let b of D.businesses) {
    let r = currentAt("business", b.id);
    b.status = bsState(b);
    b.actual = r?.actual || "";
    b.owner = pname(b.ownerID);
  }
}
function stBadge(e, f) {
  let st = eState(e, f);
  return badge(st, ratingLabel[st]);
}
const allEdges = () => D.flows.flatMap((f) => f.edges.map((e) => ({ e, f })));
