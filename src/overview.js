"use strict";
function alerts() {
  let ls = [];
  const add = (a) => ls.push(a);
  for (let { e, f } of allEdges()) {
    let st = eState(e, f),
      r = currentAt("edge", e.id, f.id);
    if (st === "bad" || st === "warn") {
      add({
        key: "edge:" + f.id + ":" + e.id,
        category:
          e.mechanism === "missing" ? "关联缺失" : e.mechanism === "partial" ? "机制不完整" : "执行差异",
        severity: st,
        title: f.name + " · " + e.label,
        detail:
          "现行机制 " +
          mech[e.mechanism] +
          "；" +
          (r
            ? r.period + "，完整记录 " + r.done + "/" + r.total + "（" + r.quality + "）"
            : "当前版本暂无评价证据"),
        business: nget(f, e.target)?.business || "",
        flow: f.id,
        edge: e.id,
        action:
          e.mechanism === "built"
            ? "核实未执行或未记录；标准明确时反馈 Underlay 纠正，标准有问题则修订。"
            : "核实业务是否需要该交接，确认输入输出、责任、时间及反馈标准。",
        jump: "openFlow(" + js(f.id) + "," + js(e.id) + ")",
      });
    } else if (st === "unknown" && e.mechanism === "built") {
      add({
        key: "edge:" + f.id + ":" + e.id,
        category: "待核实",
        severity: "unknown",
        title: f.name + " · " + e.label + " 缺运行证据",
        detail: "已有机制初稿，当前标准版本没有完整评价。",
        business: nget(f, e.target)?.business || "",
        flow: f.id,
        edge: e.id,
        action: "从 Underlay 或工单中取得适用样本，检查实际执行。",
        jump: "openFlow(" + js(f.id) + "," + js(e.id) + ")",
      });
    }
  }
  for (let b of D.businesses) {
    if (b.criticality === "关键" && (!b.ownerID || !b.backupID))
      add({
        key: "responsibility:" + b.id,
        category: "责任覆盖",
        severity: "warn",
        title: b.name + " · " + (!b.ownerID ? "长期责任待明确" : "替补待明确"),
        detail: "关键业务，实际责任安排需要核实。",
        business: b.id,
        action: "依据业务要求明确长期主责、替补和岗位能力标准。",
        jump: "businessDetail(" + js(b.id) + ")",
      });
    let st = bsState(b);
    if (st === "bad" || st === "warn") {
      let r = currentAt("business", b.id);
      add({
        key: "business:" + b.id,
        category: "业务结果",
        severity: st,
        title: b.name + " · " + (st === "bad" ? "指标未达标" : "指标待改善"),
        detail:
          (b.metric || "业务结果") +
          "，实际 " +
          (r?.actual || "待核实") +
          " / 目标 " +
          (b.target || "待明确") +
          "（" +
          (r?.quality || "缺证据") +
          "）",
        business: b.id,
        action: "分析业务目标、流程及能力情况，必要时设计改善方案。",
        jump: "businessDetail(" + js(b.id) + ")",
      });
    }
  }
  for (let r of D.roleDefs) {
    let n = coverage(r);
    if (n < r.minimum)
      add({
        key: "role:" + r.name,
        category: "岗位能力",
        severity: "warn",
        title: r.name + " · 独立覆盖待核实",
        detail: "示例可独立承担主岗 " + n + " 人 / 要求 " + r.minimum + " 人，兼岗能力尚需验证",
        business: "",
        action: "以业务所需能力为依据核实人岗匹配，提出培养或补齐建议。",
        jump: "roleDetail(" + js(r.name) + ")",
      });
  }
  for (let s of D.signals.filter((s) => s.state !== "已关闭" && s.date <= D.asof))
    add({
      key: "signal:" + s.id,
      category: s.type,
      severity: "proposed",
      title: s.title,
      detail: s.evidence,
      business: s.business,
      action: s.suggestion,
      jump: "editSignal(" + js(s.id) + ")",
    });
  const pri = { bad: 0, warn: 1, proposed: 2, unknown: 3 };
  return ls.sort((a, b) => pri[a.severity] - pri[b.severity]);
}
function linked(a) {
  return D.proposals.find((p) => p.origin === a.key);
}
function alertRow(a) {
  let p = linked(a);
  return (
    '<div class="op-alert">' +
    badge(a.severity, a.category) +
    '<div class="alert-text"><h3>' +
    E(a.title) +
    "</h3><p>" +
    E(a.detail) +
    "</p>" +
    (p ? "<p>已关联 " + E(p.id) + " · " + E(p.state) + "</p>" : "") +
    '</div><div class="tools">' +
    btn("查看依据", a.jump, "small") +
    (p
      ? btn("查看方案", "proposalDetail(" + js(p.id) + ")", "small")
      : btn("形成方案", "alertToProposal(" + js(a.key) + ")", "small primary")) +
    "</div></div>"
  );
}
function HomeMatrix() {
  let es = allEdges(),
    gs = D.groups;
  return table(
    ["发起 / 接收", "AIOC", "运营", "规划", "研发"],
    gs.map(
      (g) =>
        "<tr><th>" +
        E(g) +
        "</th>" +
        gs
          .map((t) => {
            let cells = es.filter(({ e, f }) => nGroup(f, e.source) === g && nGroup(f, e.target) === t);
            if (!cells.length) return '<td class="empty">待梳理</td>';
            let x = counts(cells.map(({ e, f }) => eState(e, f))),
              k = x.bad ? "bad" : x.warn ? "warn" : x.unknown ? "unknown" : "ok";
            return (
              "<td>" +
              btn(x.ok + "/" + cells.length, "go('review',{pair:[" + js(g) + "," + js(t) + "]})", k) +
              "</td>"
            );
          })
          .join("") +
        "</tr>",
    ),
    "matrix",
  );
}
function overviewPage() {
  let es = allEdges(),
    cs = counts(es.map(({ e, f }) => eState(e, f))),
    bs = counts(D.businesses.map(bsState)),
    unowned = D.businesses.filter((b) => b.criticality === "关键" && (!b.ownerID || !b.backupID)).length,
    as = alerts(),
    missing = es.filter(({ e }) => e.mechanism === "missing").length,
    open = D.proposals.filter((p) => p.state !== "已复核");
  let k =
    '<div class="std-kpi">' +
    metric(
      "业务与事项类型",
      D.businesses.length + " / " + D.types.length,
      "实际业务范围及标准梳理",
      "go('biz')",
    ) +
    metric("协同关系", es.length, missing + " 条示例缺失 · " + cs.warn + " 条待改善", "go('rel')", "red") +
    metric(
      "岗位与人员",
      D.roleDefs.length + " / " + D.people.length,
      unowned + " 项关键责任或替补待核实",
      "go('roles')",
      "teal",
    ) +
    metric(
      "待复核改善方案",
      open.length,
      "设计、授权、移交及效果复核",
      "go('plan',{planTab:'proposals'})",
      "teal",
    ) +
    "</div>";
  let flow =
    '<div class="std-flow">' +
    [
      ["梳理", "业务 · 岗位 · 事项类型"],
      ["建立标准", "职责 · 交付 · 反馈机制"],
      ["观察运行", "Underlay / 工单 / 真实样本"],
      ["主动分析", "差异 · 风险 · 发展机会"],
      ["设计优化", "方案移交及效果复核"],
    ]
      .map(([h, t]) => '<div class="ops-node"><b>' + h + "</b><small>" + t + "</small></div>")
      .join("") +
    "</div>";
  let grouped =
    '<div class="grid groups">' +
    D.groups
      .map((g, i) => {
        let bs = D.businesses.filter((b) => b.group === g),
          c = counts(bs.map(bsState));
        return (
          '<div class="groupcard" style="--gc:' +
          GCOL[i] +
          '"><div class="grouphead">' +
          E(g) +
          " <small>" +
          bs.length +
          ' 项</small></div><div class="groupitems">' +
          bs
            .slice(0, 5)
            .map((b) => btn(b.name, "businessDetail(" + js(b.id) + ")"))
            .join("") +
          btn("查看全部", "go('biz',{group:" + js(g) + "})") +
          '</div><div style="padding:0 13px 12px">' +
          bar(bs.map(bsState)) +
          '<div class="tiny">' +
          c.unknown +
          " 项待业务评价</div></div></div>"
        );
      })
      .join("") +
    "</div>";
  let flowRows = D.flows.map((f) => {
    let st = counts(f.edges.map((e) => eState(e, f)));
    return row(
      btn(f.name, "openFlow(" + js(f.id) + ")", "linklike"),
      bar(f.edges.map((e) => eState(e, f))) +
        '<div class="tiny">' +
        st.ok +
        "/" +
        f.edges.length +
        " 条符合</div>",
      badge(
        st.bad ? "bad" : st.warn ? "warn" : st.unknown ? "unknown" : "ok",
        st.bad
          ? st.bad + " 条异常"
          : st.warn
            ? st.warn + " 条待改善"
            : st.unknown
              ? st.unknown + " 条待核实"
              : "符合",
      ),
    );
  });
  let roleRows = D.roleDefs.map((r) =>
    row(
      btn(r.name, "roleDetail(" + js(r.name) + ")", "linklike"),
      coverage(r) + " / " + r.minimum,
      badge(coverage(r) < r.minimum ? "warn" : "ok", coverage(r) < r.minimum ? "待核实" : "满足示例要求"),
    ),
  );
  return (
    head(
      "整体运行总览",
      "通过持续核实标准、运行证据与整体结果，发现业务和组织改善机会。",
      btn("录入运行评价", "editReview()", "primary") + btn("保存评价快照", "snapshot()"),
    ) +
    notice() +
    dateBar() +
    k +
    panel("Overlay 持续运营", "运行和实际交付由 Underlay 负责，Overlay 评价其机制与业务结果。", body(flow)) +
    '<div class="ops-grid">' +
    panel(
      "业务体系及岗位责任",
      "按当前小组查看业务范围，点业务查看责任和标准。",
      body(grouped),
      btn("业务体系", "go('biz')", "small"),
    ) +
    panel(
      "运行与改善重点",
      "按已录入证据识别，需要业务人员确认。",
      as.slice(0, 5).map(alertRow).join(""),
      btn("全部线索", "go('plan')", "small"),
    ) +
    '</div><div class="ops-grid">' +
    panel(
      "跨组关联关系",
      "正常 / 已建模；点击进入运行评价。",
      body(HomeMatrix() + '<div style="margin-top:12px">' + legend() + "</div>"),
    ) +
    panel(
      "关键事项类型运行",
      "通过对应标准流程观察各次交接。",
      table(["流程", "评价分布", "状态"], flowRows),
      btn("查看流程", "go('rel')", "small"),
    ) +
    '</div><div class="ops-grid">' +
    panel(
      "人岗能力覆盖",
      "示例主岗独立覆盖；需用真实产出核实。",
      table(["专业岗位", "覆盖 / 目标", "状态"], roleRows),
    ) +
    panel(
      "标准与评价",
      "当前标准版本的运行证据。",
      body(
        '<div class="std-score">' +
          [
            ["符合", cs.ok],
            ["待改善", cs.warn],
            ["异常/缺失", cs.bad],
            ["待核实", cs.unknown],
          ]
            .map(([t, n]) => "<div><small>" + t + "</small><b>" + n + "</b></div>")
            .join("") +
          '</div><p class="tiny">业务指标：' +
          bs.ok +
          " 项符合，" +
          (bs.warn + bs.bad) +
          " 项需改善，" +
          bs.unknown +
          " 项待核实。</p>" +
          btn("录入样本或指标", "go('review')", "small primary"),
      ),
    ) +
    "</div>"
  );
}
