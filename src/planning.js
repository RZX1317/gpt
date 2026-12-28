"use strict";
function planPage() {
  let tab = S.planTab || "signals",
    tb = tabs(
      [
        ["signals", "主动运营线索"],
        ["proposals", "方案与移交复核"],
      ],
      tab,
      "planTab",
    ),
    as = alerts(),
    cats = [...new Set(as.map((a) => a.category))],
    display = (S.activeCat || "all") === "all" ? as : as.filter((a) => a.category === S.activeCat);
  if (tab === "signals") {
    let cards =
      '<div class="grid groups">' +
      cats
        .map(
          (c) =>
            '<button class="metric" onclick="filter(\'activeCat\',' +
            js(c) +
            ')"><div class="m-title">' +
            E(c) +
            '</div><div class="m-value">' +
            as.filter((a) => a.category === c).length +
            '</div><div class="m-note">查看关联业务与证据</div></button>',
        )
        .join("") +
      "</div>";
    return (
      head(
        "主动运营与规划",
        "以现行标准、运行证据、业务发展与 AI 生产力变化为输入，判断需要改变什么，形成业务设计方案。",
        btn("新增发展 / 改善线索", "editSignal()", "primary"),
      ) +
      tb +
      notice() +
      panel("主动分析方向", "系统基于已录入的数据识别线索。待核实状态不等同于实际业务问题。", body(cards)) +
      panel(
        "问题与规划机会",
        "有具体依据的差异可转成设计或核实方案；已有执行机制的问题反馈 Underlay。",
        '<div class="filters">' +
          select(
            [["all", "全部线索"], ...options(cats)],
            S.activeCat || "all",
            "filter('activeCat',this.value)",
          ) +
          '<span class="count">' +
          display.length +
          " 条</span></div>" +
          display.map(alertRow).join(""),
      ) +
      panel(
        "主动发展线索",
        "来自业务前瞻、架构风险、技术变化、AI 生产力及组织需求。",
        table(
          ["线索", "业务", "来源类型", "依据", "状态", "操作"],
          D.signals.map((s) =>
            row(
              btn(s.title, "editSignal(" + js(s.id) + ")", "linklike"),
              bBtn(s.business),
              E(s.type),
              E(s.evidence),
              E(s.state),
              btn("维护", "editSignal(" + js(s.id) + ")", "small"),
            ),
          ),
        ),
      )
    );
  }
  let ls = D.proposals.filter((p) => S.status === "all" || p.state === S.status);
  return (
    head(
      "主动运营与规划",
      "跟踪 Overlay 自身的业务设计成果、授权移交和复核结论。具体实施任务、人员及交付进度在 Underlay 管理。",
      btn("新增改善方案", "editProposal()", "primary"),
    ) +
    tb +
    panel(
      "方案及成效复核",
      "从发现问题、设计改进、授权移交，到取得实际结果并复核。",
      '<div class="filters">' +
        select([["all", "全部方案状态"], ...options(propStates)], S.status, "filter('status',this.value)") +
        '<span class="count">' +
        ls.length +
        " 个方案</span></div>" +
        table(
          ["方案", "业务", "设计方向", "方案状态", "Underlay 移交引用", "效果复核", "操作"],
          ls.map((p) =>
            row(
              "<code>" +
                E(p.id) +
                "</code><div>" +
                btn(p.title, "proposalDetail(" + js(p.id) + ")", "linklike") +
                "</div>",
              bBtn(p.business),
              E(p.category),
              badge(p.state === "已复核" ? "ok" : "blue", p.state),
              E(p.transferRef || "尚未移交") + '<div class="tiny">' + E(p.transferDate || "") + "</div>",
              E(p.result || "待取得运行反馈") +
                '<div class="tiny">建议复核 ' +
                E(p.nextReview || "待确认") +
                "</div>",
              btn("详情", "proposalDetail(" + js(p.id) + ")", "small"),
            ),
          ),
        ),
    ) +
    panel(
      "Overlay 与 Underlay 协作边界",
      "同一事项的执行进度只在 Underlay 原有计划中维护；Overlay 仅记录设计、移交和效果。",
      body(
        '<div class="ops-flow"><div class="ops-node"><b>普列</b><small>业务目标、方案、优先级、验收要求</small></div><span class="ops-arrow">→</span><div class="ops-node"><b>颜聪</b><small>重大目标、资源取舍及授权</small></div><span class="ops-arrow">→</span><div class="ops-node"><b>耿蒙蒙</b><small>资源、执行主办、时间与交付（外部管理）</small></div><span class="ops-arrow">→</span><div class="ops-node"><b>普列复核</b><small>实际业务效果与标准调整</small></div></div>',
      ),
    )
  );
}
function alertToProposal(key) {
  let a = alerts().find((a) => a.key === key);
  if (!a) {
    toast("线索当前未触发或已关闭");
    return;
  }
  let p = linked(a);
  if (p) {
    proposalDetail(p.id);
    return;
  }
  editProposal(null, {
    origin: key,
    business: a.business || "",
    title: "改善：" + a.title,
    category: a.category,
    reason: a.detail,
    design: a.action,
    target: "明确可用的业务结果及证据口径后验证改善",
  });
}
function issueFromEdge(id) {
  let f = fnow(),
    e = f.edges.find((e) => e.id === id);
  if (!e) return;
  let p = D.proposals.find((p) => p.origin === "edge:" + f.id + ":" + id);
  if (p) {
    proposalDetail(p.id);
    return;
  }
  editProposal(null, {
    origin: "edge:" + f.id + ":" + id,
    business: nget(f, e.target)?.business || "",
    title: "改善：" + e.label,
    category: "协同与标准",
    reason: "现行机制：" + e.current + "；应有要求：" + e.expected,
    design: "核实真实机制和实际证据，必要时完善标准或反馈 Underlay 纠正。",
    target: e.expected,
  });
}
function proposalDetail(id) {
  let p = D.proposals.find((p) => p.id === id);
  detailModal(
    "Overlay 方案 · " + id,
    '<div class="tools">' +
      badge("blue", p.state) +
      badge("blue", p.category) +
      '</div><h3 class="detail-title">' +
      E(p.title) +
      "</h3>" +
      infoGrid([
        ["关联业务", bname(p.business)],
        ["移交引用", p.transferRef],
        ["移交日期", p.transferDate],
        ["预期复核日", p.nextReview],
      ]) +
      "<dl>" +
      dl("问题事实及依据", p.reason) +
      dl("Overlay 业务设计", p.design) +
      dl("目标及验收口径", p.target) +
      dl("决策授权记录", p.decision) +
      dl("Underlay 提供的实际结果 / 工单引用", p.feedback) +
      dl("Overlay 实际效果复核", p.result) +
      "</dl>",
    btn("维护方案与复核", "editProposal(" + js(id) + ")", "primary"),
  );
}
function editProposal(id, preset = {}) {
  let p = D.proposals.find((p) => p.id === id) || {
    origin: "",
    business: "",
    title: "",
    category: "业务优化",
    state: "待核实",
    reason: "",
    design: "",
    target: "",
    decision: "",
    transferRef: "",
    transferDate: "",
    feedback: "",
    result: "",
    nextReview: "",
    ...preset,
  };
  let cats = [
    ...new Set([
      "业务优化",
      "协同与标准",
      "执行偏差分析",
      "业务发展与AI",
      "岗位责任",
      "能力建设",
      p.category,
    ]),
  ];
  modal(
    id ? "维护 Overlay 方案 · " + id : "形成 Overlay 业务方案",
    txt("title", "方案标题", p.title, true, true) +
      selField("business", "关联业务", p.business, bOpts(), true) +
      selField("category", "方案类型", p.category, options(cats)) +
      selField("state", "Overlay 方案阶段", p.state, options(propStates)) +
      area("reason", "事实、问题、机会及证据", p.reason, true) +
      area("design", "整体业务 / 岗位 / 机制设计", p.design, true) +
      area("target", "预期结果与验收标准", p.target) +
      area("decision", "授权及颜聪重大决策记录", p.decision) +
      txt("transferRef", "Underlay 移交记录 / 原看板引用", p.transferRef, false, true) +
      field("transferDate", "移交时间", p.transferDate, "date") +
      field("nextReview", "建议效果复核日期", p.nextReview, "date") +
      area("feedback", "Underlay 实际结果反馈 / 工单或看板引用", p.feedback) +
      area("result", "Overlay 复核实际效果与后续调整", p.result),
    (x) => {
      if (["已移交", "待效果复核", "已复核"].includes(x.state) && !x.transferRef.trim())
        throw Error("请补充实际移交记录引用；执行计划由 Underlay 维护。");
      if (x.state === "已复核" && !x.result.trim()) throw Error("请先填写实际效果复核结论");
      if (id) Object.assign(p, x);
      else
        D.proposals.push({
          id: uniq(
            "O",
            D.proposals.map((p) => p.id),
          ),
          origin: p.origin,
          ...x,
        });
    },
    id
      ? () => {
          D.proposals = D.proposals.filter((p) => p.id !== id);
        }
      : null,
    "记录 Overlay 方案成果及 Underlay 的反馈引用，不建立第二套派单、资源调度或执行进度看板。",
  );
}
function editSignal(id) {
  let s = D.signals.find((s) => s.id === id) || {
    business: "",
    title: "",
    type: "业务发展",
    date: D.asof,
    evidence: "",
    suggestion: "",
    state: "待评估",
  };
  modal(
    id ? "维护主动运营线索" : "新增主动运营线索",
    txt("title", "发展、技术、AI 或改善线索", s.title, true, true) +
      selField("business", "关联业务", s.business, bOpts(), true) +
      selField(
        "type",
        "线索类型",
        s.type,
        options(["业务发展", "生产力变化", "技术与风险", "组织与能力", "协作改善"]),
      ) +
      field("date", "发现 / 分析日期", s.date, "date") +
      selField("state", "分析状态", s.state, options(["待评估", "分析中", "已关闭"]), true) +
      area("evidence", "事实、预测或证据来源", s.evidence, true) +
      area("suggestion", "建议分析或规划方向", s.suggestion),
    (x) => {
      if (id) Object.assign(s, x);
      else
        D.signals.push({
          id: uniq(
            "S",
            D.signals.map((s) => s.id),
          ),
          ...x,
        });
    },
    id
      ? () => {
          if (D.proposals.some((p) => p.origin === "signal:" + id)) throw Error("已关联方案，可关闭线索。");
          D.signals = D.signals.filter((s) => s.id !== id);
        }
      : null,
  );
}
