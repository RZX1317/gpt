"use strict";
function reviewPage() {
  let tab = S.evalTab || "relations",
    tb = tabs(
      [
        ["relations", "协同与机制评价"],
        ["business", "业务结果评价"],
        ["records", "历史评价记录"],
        ["snapshots", "周期复核"],
      ],
      tab,
      "evalTab",
    ),
    es = allEdges(),
    hs = counts(es.map(({ e, f }) => eState(e, f)));
  let ks =
    '<div class="std-kpi">' +
    Object.entries(hs)
      .map(([k, n]) =>
        metric(
          ratingLabel[k],
          n,
          "当前版本关联关系",
          "go('review',{status:'" + k + "'})",
          k === "bad" ? "red" : k === "ok" ? "teal" : "",
        ),
      )
      .join("") +
    "</div>";
  let title =
    head(
      "运行评价",
      "对照现有标准检查真实执行证据和业务结果。通过周期评价识别机制缺失、执行差异及改善效果。",
      btn("录入评价", "editReview()", "primary") + btn("保存评价快照", "snapshot()"),
    ) +
    dateBar() +
    tb;
  if (tab === "relations") {
    let ls = es.filter(
      ({ e, f }) =>
        (S.group === "all" || f.id === S.group) &&
        (S.status === "all" || S.status === eState(e, f)) &&
        (!S.pair || (nGroup(f, e.source) === S.pair[0] && nGroup(f, e.target) === S.pair[1])),
    );
    let rows = ls.map(({ e, f }) => {
      let r = currentAt("edge", e.id, f.id);
      return row(
        btn(e.id + " " + e.label, "openFlow(" + js(f.id) + "," + js(e.id) + ")", "linklike") +
          '<div class="tiny">' +
          E(f.name) +
          " · 标准 v" +
          e.stdVersion +
          "</div>",
        E(nGroup(f, e.source) + " → " + nGroup(f, e.target)),
        E(mech[e.mechanism]),
        E(e.expected),
        r
          ? textcell(r.total ? r.done + " / " + r.total + " 条" : "无定量记录", r.period + " · " + r.quality)
          : '<span class="tiny">当前版本暂无样本</span>',
        stBadge(e, f),
        r ? E(r.actual) + '<div class="tiny">' + E(r.source) + "</div>" : '<span class="tiny">待取证</span>',
        btn(
          "录入评价",
          "editReview(null,{scope:'edge',ref:" + js(e.id) + ",flow:" + js(f.id) + "})",
          "small",
        ) + (r ? " " + btn("详情", "reviewDetail(" + js(r.id) + ")", "small") : ""),
      );
    });
    return (
      title +
      notice() +
      ks +
      panel(
        "交接标准与实际执行",
        "适用案例需要按触发条件确定。完整记录率 = 完整记录数 / 适用样本数；缺少记录不直接判定未执行。",
        '<div class="filters">' +
          select(
            [["all", "全部流程"], ...D.flows.map((f) => [f.id, f.name])],
            S.group,
            "filter('group',this.value)",
          ) +
          select(
            [["all", "全部评价"], ...Object.entries(ratingLabel)],
            S.status,
            "filter('status',this.value)",
          ) +
          (S.pair
            ? '<span class="op-pill">' +
              E(S.pair.join(" → ")) +
              "</span>" +
              btn("清除组间筛选", "filter('pair',null)", "small")
            : "") +
          '<span class="count">' +
          ls.length +
          " 条</span></div>" +
          table(
            [
              "关系 / 流程",
              "发起 / 接收",
              "机制状态",
              "应交付内容",
              "完整 / 适用样本",
              "运行评价",
              "观察结果及证据",
              "操作",
            ],
            rows,
          ),
      )
    );
  }
  if (tab === "business") {
    let ls = D.businesses.filter(
      (b) => (S.group === "all" || b.group === S.group) && (S.status === "all" || bsState(b) === S.status),
    );
    return (
      title +
      panel(
        "业务指标及结果",
        "评价记录必须关联业务标准版本；目标与结果同时可见。",
        '<div class="filters">' +
          select([["all", "全部小组"], ...options(D.groups)], S.group, "filter('group',this.value)") +
          select(
            [["all", "全部评价"], ...Object.entries(businessLabel)],
            S.status,
            "filter('status',this.value)",
          ) +
          "</div>" +
          table(
            ["业务 / 标准版本", "指标", "基准", "目标", "实际结果", "评价 / 证据", "操作"],
            ls.map((b) => {
              let r = currentAt("business", b.id);
              return row(
                bBtn(b.id) + '<div class="tiny">v' + b.stdVersion + "</div>",
                E(b.metric || "待定义"),
                E(b.baseline || "待定义"),
                E(b.target || "待定义"),
                E(r?.actual || "待核实"),
                badge(bsState(b), businessLabel[bsState(b)]) +
                  '<div class="tiny">' +
                  E(r?.source || "暂无样本") +
                  "</div>",
                btn("录入评价", "editReview(null,{scope:'business',ref:" + js(b.id) + "})", "small"),
              );
            }),
          ),
      )
    );
  }
  if (tab === "records") {
    let ls = D.reviews.slice().sort((a, b) => b.date.localeCompare(a.date));
    return (
      title +
      panel(
        "评价证据库",
        "保留历史评价；关联标准变更后旧版证据仍可查阅。",
        table(
          ["评价日期 / 周期", "评价对象", "标准版本", "结果", "记录性质", "来源", "操作"],
          ls.map((r) =>
            row(
              E(r.date) + '<div class="tiny">' + E(r.period) + "</div>",
              btn(rname(r.scope, r.ref, r.flow) || r.ref, "reviewDetail(" + js(r.id) + ")", "linklike"),
              r.version + (r.version !== versionOf(r.scope, r.ref, r.flow) ? "（历史）" : "（当前）"),
              E(r.verdict),
              E(r.quality),
              E(r.source),
              btn("查看 / 编辑", "reviewDetail(" + js(r.id) + ")", "small"),
            ),
          ),
        ),
      )
    );
  }
  let ls = D.snapshots.slice().reverse();
  return (
    title +
    panel(
      "周期运行快照",
      "每周或每月复核后保存快照，观察标准完善度、已评价覆盖及异常变化。",
      ls.length
        ? table(
            [
              "评价日期",
              "关系总数",
              "符合",
              "待改善 / 缺失",
              "待核实",
              "业务已评价",
              "关键长期责任待核实",
              "操作",
            ],
            ls.map((s) =>
              row(
                E(s.date),
                s.edges,
                s.ok,
                s.warn + s.bad,
                s.unknown,
                s.bizRated,
                s.ownerGaps,
                btn("删除", "removeSnapshot(" + js(s.id) + ")", "small danger"),
              ),
            ),
          )
        : body('<div class="emptybox">暂无快照。完成本周期评价后，点击保存评价快照。</div>'),
      btn("保存本次快照", "snapshot()", "small primary"),
    )
  );
}
function editReview(id, preset = {}) {
  let r = D.reviews.find((r) => r.id === id) || {
    scope: preset.scope || "edge",
    ref: preset.ref || D.flows[0]?.edges[0]?.id || D.businesses[0]?.id,
    flow: preset.flow || D.flows[0]?.id || "",
    date: D.asof,
    period: "",
    total: 0,
    done: 0,
    actual: "",
    source: "",
    verdict: "证据不足",
    notes: "",
    quality: "待核实",
  };
  r = { ...r, flow: r.scope === "business" ? "" : r.flow };
  let opts = [
    ...D.flows.flatMap((f) =>
      f.edges.map((e) => [
        "edge|" + f.id + "|" + e.id,
        "协同 / " + f.name + " / " + e.label + "（v" + e.stdVersion + "）",
      ]),
    ),
    ...D.businesses.map((b) => ["business||" + b.id, "业务 / " + b.name + "（v" + b.stdVersion + "）"]),
  ];
  let selected = r.scope + "|" + r.flow + "|" + r.ref;
  if (!opts.some((x) => x[0] === selected)) selected = opts[0]?.[0] || "";
  modal(
    id ? "编辑评价 · " + id : "录入运行评价",
    selField("subject", "评价对象（关联当前标准版本）", selected, opts, true, true) +
      field("date", "评价日期", r.date, "date", [], false, true) +
      txt("period", "样本周期 / 时间范围", r.period, true) +
      selField("quality", "数据性质", r.quality, options(["待核实", "演示样本", "实际已核实"]), true) +
      field("total", "适用样本数（无定量样本填 0）", r.total, "number") +
      field("done", "完整执行记录数", r.done, "number") +
      area("actual", "实际运行表现 / 业务结果", r.actual, true) +
      selField("verdict", "评价结论", r.verdict, options(verdicts), true) +
      area("source", "证据来源、工单编号 / 样本范围", r.source, true) +
      area("notes", "差异、原因判断及核实说明", r.notes),
    (x) => {
      let [scope, flow, ref] = x.subject.split("|");
      delete x.subject;
      x.scope = scope;
      x.flow = flow;
      x.ref = ref;
      x.version =
        id && scope === r.scope && ref === r.ref && flow === r.flow ? r.version : versionOf(scope, ref, flow);
      x.total = Number(x.total || 0);
      x.done = Number(x.done || 0);
      if (
        !Number.isInteger(x.total) ||
        !Number.isInteger(x.done) ||
        x.total < 0 ||
        x.done < 0 ||
        x.done > x.total
      )
        throw Error("完整数不能超过适用样本数，且须为非负整数");
      if (scope === "edge" && x.verdict === "符合" && (!x.total || x.done !== x.total))
        throw Error("若无样本或记录不完整，请选证据不足或存在差异");
      if (id)
        Object.assign(
          D.reviews.find((r) => r.id === id),
          x,
        );
      else
        D.reviews.push({
          id: uniq(
            "R",
            D.reviews.map((r) => r.id),
          ),
          ...x,
        });
    },
    id
      ? () => {
          D.reviews = D.reviews.filter((r) => r.id !== id);
        }
      : null,
    "只录入聚合评价、证据及样本范围，不复刻 Underlay 的工单或任务数据；旧标准的评价继续保留原版本。",
  );
}
function reviewDetail(id) {
  let r = D.reviews.find((r) => r.id === id);
  detailModal(
    "评价证据 · " + id,
    infoGrid([
      ["评价对象", rname(r.scope, r.ref, r.flow)],
      [
        "标准版本",
        "v" + r.version + (r.version !== versionOf(r.scope, r.ref, r.flow) ? "（历史标准）" : "（当前标准）"),
      ],
      ["评价周期", r.period],
      ["评价日期", r.date],
      ["数据性质", r.quality],
      ["结论", r.verdict],
      ["适用样本", r.total],
      ["完整记录", r.done],
    ]) +
      "<dl>" +
      dl("实际运行结果", r.actual) +
      dl("证据与来源", r.source) +
      dl("差异及核实说明", r.notes) +
      "</dl>",
    btn("编辑评价或补充证据", "editReview(" + js(id) + ")", "primary"),
  );
}
function snapshot() {
  let cs = counts(allEdges().map(({ e, f }) => eState(e, f)));
  D.snapshots.push({
    id: uniq(
      "K",
      D.snapshots.map((s) => s.id),
    ),
    date: D.asof,
    edges: allEdges().length,
    ...cs,
    bizRated: D.businesses.filter((b) => bsState(b) !== "unknown").length,
    ownerGaps: D.businesses.filter((b) => b.criticality === "关键" && (!b.ownerID || !b.backupID)).length,
  });
  save();
  toast("已保存当前评价快照");
}
function removeSnapshot(id) {
  if (confirm("删除该历史快照？")) {
    D.snapshots = D.snapshots.filter((s) => s.id !== id);
    save();
  }
}
