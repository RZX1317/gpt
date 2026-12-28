"use strict";
function businessPage() {
  let tab = S.bizTab || "overview",
    tabbar = tabs(
      [
        ["overview", "业务全景"],
        ["catalog", "业务标准清单"],
        ["types", "事项类型与处理标准"],
      ],
      tab,
      "bizTab",
    );
  if (tab === "types")
    return (
      head(
        "业务体系",
        "把典型事项归类，明确触发、结果、标准及对应流程。具体工单和任务仍在执行系统中管理。",
        btn("新增事项类型", "editType()", "primary"),
      ) +
      tabbar +
      panel(
        "事项类型与标准",
        "三条流程已建模，其余类型待真实案例补充。",
        body(
          '<div class="std-typegrid">' +
            D.types
              .map(
                (t) =>
                  '<div class="std-card"><div class="op-flex"><code>' +
                  E(t.id) +
                  "</code>" +
                  badge(t.flow ? "blue" : "unknown", t.flow ? "已建模" : "待梳理") +
                  "</div><h3>" +
                  E(t.name) +
                  '</h3><div class="tiny">' +
                  E(bname(t.business)) +
                  "</div><dl>" +
                  dl("触发", t.trigger) +
                  dl("结果", t.result) +
                  dl("处理规范", t.standard) +
                  '</dl><div class="tools">' +
                  btn("编辑类型", "editType(" + js(t.id) + ")", "small") +
                  (t.flow
                    ? btn("查看流程", "openFlow(" + js(t.flow) + ")", "small primary")
                    : btn(
                        "建立流程",
                        "editFlow(null,{name:" +
                          js(t.name) +
                          ",goal:" +
                          js(t.result) +
                          ",typeId:" +
                          js(t.id) +
                          "})",
                        "small primary",
                      )) +
                  "</div></div>",
              )
              .join("") +
            "</div>",
        ),
      )
    );
  let bs = D.businesses.filter(
    (b) =>
      (S.group === "all" || b.group === S.group) &&
      (S.status === "all" || bsState(b) === S.status) &&
      (!S.q || (b.name + " " + b.id + " " + b.role).includes(S.q)),
  );
  let filters =
    '<div class="filters"><input type="search" aria-label="搜索业务" placeholder="业务名称 / 岗位" value="' +
    E(S.q) +
    '" oninput="if(!event.isComposing)searchBiz(this.value)" oncompositionend="searchBiz(this.value)">' +
    select([["all", "全部小组"], ...options(D.groups)], S.group, "filter('group',this.value)") +
    select([["all", "全部评价"], ...Object.entries(businessLabel)], S.status, "filter('status',this.value)") +
    '<span class="count">' +
    bs.length +
    " 项</span></div>";
  let rows = bs.map((b) => {
    let r = currentAt("business", b.id),
      fs = D.flows.filter((f) => f.nodes.some((n) => n.business === b.id));
    return row(
      "<code>" + E(b.id) + "</code><div>" + bBtn(b.id) + '</div><div class="tiny">' + E(b.group) + "</div>",
      E(b.goal),
      pBtn(b.ownerID) + '<div class="tiny">替补 ' + E(pname(b.backupID)) + "</div>",
      E(b.role),
      badge(
        b.stdStatus === "built"
          ? "ok"
          : b.stdStatus === "partial"
            ? "warn"
            : b.stdStatus === "missing"
              ? "bad"
              : "unknown",
        mech[b.stdStatus] || "待核实",
      ) +
        ' <span class="tiny">v' +
        (b.stdVersion || 1) +
        "</span>",
      b.metric ? textcell(b.metric, "目标 " + b.target) : '<span class="tiny">待定义</span>',
      badge(bsState(b), businessLabel[bsState(b)]) +
        '<div class="tiny">' +
        E(r?.actual || "无当前版本证据") +
        "</div>",
      fs.length
        ? fs.map((f) => btn(f.name, "openFlow(" + js(f.id) + ")", "linklike")).join("<br>")
        : '<span class="tiny">待关联</span>',
    );
  });
  let tableBody = panel(
    "部门业务与标准",
    "业务目标、岗位、长期责任、现行规范、评价证据和流程统一关联。",
    filters +
      table(
        ["关键业务", "业务目标", "主责 / 替补", "建议岗位", "标准状态", "指标标准", "运行结果", "关联流程"],
        rows,
      ),
  );
  let groupView =
    '<div class="grid groups">' +
    D.groups
      .map((g, i) => {
        let ls = bs.filter((b) => b.group === g);
        return (
          '<div class="groupcard" style="--gc:' +
          GCOL[i] +
          '"><div class="grouphead">' +
          E(g) +
          " <small>" +
          ls.length +
          ' 项</small></div><div class="groupitems">' +
          ls
            .map(
              (b) =>
                '<div style="display:flex;align-items:center;gap:4px">' +
                btn(b.name, "businessDetail(" + js(b.id) + ")") +
                badge(bsState(b), businessLabel[bsState(b)]) +
                "</div>",
            )
            .join("") +
          "</div></div>"
        );
      })
      .join("") +
    "</div>";
  return (
    head(
      "业务体系",
      "掌握各小组关键业务，以及支撑目标业务所需的岗位、职责、事项类型和结果标准。",
      btn("新增业务", "editBusiness()", "primary"),
    ) +
    tabbar +
    (tab === "overview"
      ? panel("四个小组业务全景", "点击业务即可查看输入输出、责任、评价和改善方案。", body(groupView))
      : "") +
    tableBody
  );
}
function evalHistory(scope, id, flow = "") {
  let rs = evalsFor(scope, id, flow);
  if (!rs.length)
    return (
      '<div class="tiny">暂无评价记录。' +
      btn(
        "录入评价",
        "editReview(null,{scope:" + js(scope) + ",ref:" + js(id) + ",flow:" + js(flow) + "})",
        "linklike",
      ) +
      "</div>"
    );
  return rs
    .map(
      (r) =>
        '<div class="std-record"><div class="op-flex">' +
        badge(
          r.verdict === "符合"
            ? "ok"
            : r.verdict === "未达标"
              ? "bad"
              : r.verdict === "存在差异"
                ? "warn"
                : "unknown",
          r.verdict,
        ) +
        '<span class="tiny">' +
        E(r.date) +
        " · 标准 v" +
        r.version +
        (r.version !== versionOf(scope, id, flow) ? "（历史版本）" : "") +
        " · " +
        E(r.quality) +
        "</span></div><p>" +
        E(r.period) +
        " · " +
        E(r.total ? r.done + "/" + r.total + " 条完整记录" : r.actual || "无定量样本") +
        "</p><p>" +
        E(r.source) +
        '</p><div class="tools">' +
        btn("查看评价", "reviewDetail(" + js(r.id) + ")", "small") +
        "</div></div>",
    )
    .join("");
}
function archiveVersion(scope, id, flow, obj, changed) {
  if (!changed) return;
  D.versions.push({
    id: uniq(
      "V",
      D.versions.map((v) => v.id),
    ),
    scope,
    ref: id,
    flow,
    version: obj.stdVersion || 1,
    date: D.asof,
    value: clone(obj),
  });
  obj.stdVersion = (obj.stdVersion || 1) + 1;
}
function versionHistory(scope, id, flow = "") {
  let ls = D.versions
    .filter((v) => v.scope === scope && v.ref === id && v.flow === flow)
    .slice()
    .reverse();
  return ls.length
    ? '<div class="std-history"><b>历史标准版本</b>' +
        ls
          .map(
            (v) =>
              '<div class="std-record"><div class="tiny">v' +
              v.version +
              " · " +
              E(v.date) +
              "</div><p>" +
              E(v.value.expected || v.value.goal) +
              " </p>" +
              btn("查看旧标准", "versionDetail(" + js(v.id) + ")", "small") +
              "</div>",
          )
          .join("") +
        "</div>"
    : "";
}
function versionDetail(id) {
  let v = D.versions.find((v) => v.id === id);
  if (!v) return;
  let x = v.value;
  detailModal(
    "历史标准 v" + v.version,
    infoGrid([
      ["记录日期", v.date],
      ["对象", rname(v.scope, v.ref, v.flow)],
      ["标准状态", mech[x.mechanism || x.stdStatus]],
      ["要求", x.expected || x.goal],
    ]) +
      "<dl>" +
      dl("流程触发 / 输入", x.trigger || x.input) +
      dl("时间要求", x.timing) +
      dl("反馈与输出", x.feedback || x.output) +
      dl("异常及适用条件", x.exception || x.need) +
      dl("现行机制依据", x.standardSource || x.current) +
      dl("业务评价目标", x.target) +
      "</dl>",
  );
}
function businessDetail(id) {
  let b = bget(id);
  if (!b) return;
  let fs = D.flows.filter((f) => f.nodes.some((n) => n.business === id)),
    ts = D.types.filter((t) => t.business === id),
    pr = D.proposals.filter((p) => p.business === id);
  detailModal(
    "业务详情 · " + id,
    '<div class="tools">' +
      badge(bsState(b), businessLabel[bsState(b)]) +
      badge("blue", "标准 v" + b.stdVersion) +
      '</div><h3 class="detail-title">' +
      E(b.name) +
      "</h3>" +
      infoGrid([
        ["最终业务目标", b.goal],
        ["当前来源", b.group],
        ["建议岗位", b.role],
        ["长期主责 / 替补", pname(b.ownerID) + " / " + pname(b.backupID)],
        ["标准状态", mech[b.stdStatus]],
        ["复核日期", b.nextReview],
      ]) +
      "<dl>" +
      dl("输入与触发", b.input) +
      dl("输出及验收", b.output) +
      dl("评价指标及目标", (b.metric || "待定义") + " / " + (b.target || "待明确")) +
      dl("现行标准依据", b.standardSource) +
      dl("主动发展方向", b.strategy) +
      '</dl><h3>关联流程和事项类型</h3><div class="tools">' +
      fs.map((f) => btn(f.name, "closeModal();openFlow(" + js(f.id) + ")", "small")).join("") +
      ts.map((t) => btn(t.name, "editType(" + js(t.id) + ")", "small")).join("") +
      "</div><h3>运行评价记录</h3>" +
      evalHistory("business", id) +
      versionHistory("business", id) +
      "<h3>关联改善方案</h3>" +
      pr
        .map(
          (p) =>
            '<div class="std-record">' +
            btn(p.title, "proposalDetail(" + js(p.id) + ")", "linklike") +
            " " +
            badge("blue", p.state) +
            "</div>",
        )
        .join(""),
    btn("维护业务及标准", "editBusiness(" + js(id) + ")") +
      btn("录入运行评价", "editReview(null,{scope:'business',ref:" + js(id) + "})", "primary"),
  );
}
function editBiz(id) {
  editBusiness(id);
}
function editBusiness(id) {
  let b = bget(id) || {
    group: S.group !== "all" && D.groups.includes(S.group) ? S.group : D.groups[0],
    name: "",
    goal: "",
    role: "待确认",
    ownerID: "",
    backupID: "",
    criticality: "普通",
    input: "",
    output: "",
    systems: "",
    remark: "",
    stdStatus: "unknown",
    standardSource: "",
    stdVersion: 1,
    status: "unknown",
    metric: "",
    baseline: "",
    target: "",
    nextReview: "",
    strategy: "",
  };
  modal(
    id ? "维护业务及标准 · " + id : "新增业务及标准",
    txt("name", "关键业务名称", b.name, true) +
      selField("group", "当前来源小组", b.group, options(D.groups)) +
      area("goal", "最终业务目标", b.goal, true) +
      selField("role", "建议专业岗位", b.role, roleOpts(), true) +
      selField("ownerID", "长期业务责任人", b.ownerID, pOpts()) +
      selField("backupID", "替补人员", b.backupID, pOpts()) +
      selField("criticality", "业务重要性", b.criticality, options(["关键", "普通"])) +
      field("nextReview", "下次复核日期", b.nextReview, "date") +
      area("input", "触发及输入要求", b.input) +
      area("output", "业务输出及验收标准", b.output) +
      selField("stdStatus", "现行标准机制状态", b.stdStatus, Object.entries(mech), true) +
      area("standardSource", "现行标准依据及制定要求", b.standardSource) +
      txt("systems", "使用系统及证据位置", b.systems) +
      txt("metric", "评价指标", b.metric) +
      txt("baseline", "基准", b.baseline) +
      txt("target", "评价目标", b.target) +
      area("strategy", "主动发展和改善方向", b.strategy) +
      area("remark", "核实说明", b.remark),
    (x) => {
      if (x.ownerID && x.ownerID === x.backupID) throw Error("长期主责与替补须不同");
      if (id) {
        let keys = [
          "name",
          "goal",
          "role",
          "ownerID",
          "backupID",
          "input",
          "output",
          "stdStatus",
          "standardSource",
          "metric",
          "baseline",
          "target",
        ];
        archiveVersion(
          "business",
          id,
          "",
          b,
          keys.some((k) => String(x[k] ?? "") !== String(b[k] ?? "")),
        );
        Object.assign(b, x);
      } else
        D.businesses.push({
          id: uniq(
            String.fromCharCode(65 + D.groups.indexOf(x.group)),
            D.businesses.map((b) => b.id),
          ),
          stdVersion: 1,
          ...x,
          status: "unknown",
          owner: pname(x.ownerID),
          actual: "",
        });
    },
    id
      ? () => {
          if (
            D.flows.some((f) => f.nodes.some((n) => n.business === id)) ||
            D.types.some((t) => t.business === id) ||
            D.reviews.some((r) => r.scope === "business" && r.ref === id) ||
            D.proposals.some((p) => p.business === id)
          )
            throw Error("存在流程、事项类型、评价或方案关联，请先解除关联。");
          D.businesses = D.businesses.filter((b) => b.id !== id);
        }
      : null,
    "业务标准或长期职责发生改变会保存历史版本；新版本需要重新核实运行证据。",
  );
}
function editType(id) {
  let t = D.types.find((t) => t.id === id) || {
    name: "",
    business: "",
    flow: "",
    trigger: "",
    result: "",
    standard: "",
  };
  modal(
    id ? "维护事项类型" : "新增事项类型",
    txt("name", "事项类型名称", t.name, true, true) +
      selField("business", "主要业务", t.business, bOpts(), true) +
      selField(
        "flow",
        "对应业务流程",
        t.flow,
        [["", "待梳理"], ...D.flows.map((f) => [f.id, f.name])],
        true,
      ) +
      area("trigger", "触发及适用范围", t.trigger) +
      area("result", "最终业务结果", t.result, true) +
      area("standard", "处理规范及输出要求", t.standard),
    (x) => {
      x.state = x.flow ? "已建模" : "待梳理";
      if (id) Object.assign(t, x);
      else
        D.types.push({
          id: uniq(
            "T",
            D.types.map((t) => t.id),
          ),
          ...x,
        });
    },
    id
      ? () => {
          D.types = D.types.filter((t) => t.id !== id);
        }
      : null,
    "此处维护可重复执行的事项类别，不记录具体工单或执行任务。",
  );
}
