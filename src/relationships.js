"use strict";
function relationshipTables() {
  let f = fnow(),
    es = allEdges(),
    cs = counts(es.map(({ e, f }) => eState(e, f))),
    tab = S.relTab || "graph";
  let tb = tabs(
    [
      ["graph", "关联图及流程"],
      ["standards", "交接标准清单"],
      ["matrix", "全局协同矩阵"],
    ],
    tab,
    "relTab",
  );
  if (tab === "standards") {
    let fId = S.group === "all" ? "" : S.group;
    let ls = es.filter(({ f }) => !fId || f.id === fId);
    return (
      head("流程与关联关系", "逐项定义交接触发、输入输出、责任、反馈及异常处理要求。") +
      tb +
      panel(
        "交接标准目录",
        "点击查看现行机制、目标要求、版本和运行评价。",
        '<div class="filters">' +
          select(
            [["all", "全部流程"], ...D.flows.map((f) => [f.id, f.name])],
            S.group,
            "filter('group',this.value)",
          ) +
          '<span class="count">' +
          ls.length +
          " 条关系</span></div>" +
          table(
            [
              "流程 / 交接",
              "发起 / 接收活动",
              "应有交付",
              "时限及反馈标准",
              "现行机制",
              "标准版本",
              "运行评价",
            ],
            ls.map(({ e, f }) =>
              row(
                btn(
                  e.label,
                  "go('rel',{flow:" +
                    js(f.id) +
                    ",selected:" +
                    js(e.id) +
                    ",selectedType:'edge',relTab:'graph'})",
                  "linklike",
                ) +
                  '<div class="tiny">' +
                  E(f.name) +
                  "</div>",
                E(nget(f, e.source)?.name) + " → " + E(nget(f, e.target)?.name),
                E(e.expected),
                E(e.timing) + '<div class="tiny">' + E(e.feedback) + "</div>",
                badge(
                  e.mechanism === "built"
                    ? "ok"
                    : e.mechanism === "partial"
                      ? "warn"
                      : e.mechanism === "missing"
                        ? "bad"
                        : "unknown",
                  mech[e.mechanism],
                ),
                "v" + (e.stdVersion || 1),
                stBadge(e, f),
              ),
            ),
          ),
      )
    );
  }
  if (tab === "matrix")
    return (
      head("流程与关联关系", "按组或岗位观察跨业务交接，发现协作缺失和运行差异。") +
      tb +
      panel("跨组协同矩阵", "符合 / 已建模。未知与未梳理不视为正常。", body(HomeMatrix() + legend())) +
      panel(
        "跨岗位协同",
        "所有岗位关系均从实际业务活动和建议岗位映射得到。",
        table(
          ["发起岗位", "接收岗位", "交付", "机制", "运行结果"],
          es.map(({ e, f }) =>
            row(
              E(bget(nget(f, e.source)?.business)?.role),
              E(bget(nget(f, e.target)?.business)?.role),
              btn(e.label, "openFlow(" + js(f.id) + "," + js(e.id) + ")", "linklike"),
              E(mech[e.mechanism]),
              stBadge(e, f),
            ),
          ),
        ),
      )
    );
}
function openFlow(id, edge, mode = "current") {
  closeModalSafe();
  go("rel", {
    flow: id,
    selected: edge || fget(id)?.edges[0]?.id,
    selectedType: "edge",
    mode,
    relTab: "graph",
  });
}
function closeModalSafe() {
  if ($("modal")?.open) $("modal").close();
}
function relationshipDetails(f) {
  let e = f.edges.find((e) => e.id === S.selected),
    n = f.nodes.find((n) => n.id === S.selected);
  if (S.selectedType === "node" && n) {
    let b = bget(n.business),
      rels = f.edges.filter((e) => e.source === n.id || e.target === n.id);
    return panel(
      "活动标准",
      "点击关联业务查看目标、责任及输出。",
      body(
        "<h3>" +
          E(n.name) +
          "</h3>" +
          badge(n.targetOnly ? "proposed" : "blue", n.targetOnly ? "目标拟补充" : "现状初稿") +
          "<dl>" +
          dl("所属业务", b?.name) +
          dl("建议专业岗位", b?.role) +
          dl("长期业务责任 / 替补", pname(b?.ownerID) + " / " + pname(b?.backupID)) +
          dl("具体活动及标准", n.desc) +
          '</dl><div class="tools">' +
          btn("编辑活动", "editNode(" + js(n.id) + ")", "primary") +
          btn("关联业务", "businessDetail(" + js(n.business) + ")") +
          "</div><h3>上下游关联</h3>" +
          rels
            .map(
              (e) =>
                '<div class="std-record">' +
                btn(e.id + " " + e.label, "setSel('edge'," + js(e.id) + ")", "linklike") +
                " " +
                stBadge(e, f) +
                "</div>",
            )
            .join(""),
      ),
      "",
      "inspector",
    );
  }
  if (!e)
    return panel(
      "关联标准与证据",
      "选择图上的活动或交接关系。",
      body('<div class="emptybox">查看现行机制、目标标准、运行证据和优化方案。</div>'),
      "",
      "inspector",
    );
  let a = nget(f, e.source),
    b = nget(f, e.target),
    r = currentAt("edge", e.id, f.id),
    p = D.proposals.find((p) => p.origin === "edge:" + f.id + ":" + e.id);
  let inner =
    '<div class="tools"><code>' +
    E(e.id) +
    "</code>" +
    stBadge(e, f) +
    badge("blue", "标准 v" + e.stdVersion) +
    '</div><h3 style="margin:10px 0 4px">' +
    E(e.label) +
    '</h3><div class="subtle">' +
    E(nGroup(f, e.source) + " · " + a?.name) +
    " → " +
    E(nGroup(f, e.target) + " · " + b?.name) +
    "</div><dl>" +
    dl(
      "岗位 / 长期业务责任",
      (bget(a?.business)?.role || "待明确") + " → " + (bget(b?.business)?.role || "待明确"),
    ) +
    dl("适用触发", e.trigger) +
    dl("应交付内容", e.expected) +
    dl("时限与反馈", e.timing + "；" + e.feedback) +
    dl("现行做法与机制", e.current + "（" + mech[e.mechanism] + "）") +
    dl("异常处理要求", e.exception) +
    dl("标准依据", e.standardSource) +
    '</dl><div class="tools">' +
    btn("维护标准", "editEdge(" + js(e.id) + ")", "primary") +
    '</div><div class="std-history"><h3>实际运行证据</h3>' +
    (r
      ? '<div class="pair"><div class="cardsmall"><span class="tiny">适用样本</span><div class="ops-num">' +
        r.total +
        '</div></div><div class="cardsmall"><span class="tiny">完整记录率</span><div class="ops-num">' +
        (r.total ? Math.round((r.done / r.total) * 100) + "%" : "—") +
        "</div></div></div><dl>" +
        dl("样本周期 / 状态", r.period + " / " + r.quality) +
        dl("观察结果", r.actual) +
        dl("证据及差异", r.source + "；" + r.notes) +
        "</dl>"
      : '<p class="tiny">当前版本暂无实际评价证据。</p>') +
    '<div class="tools">' +
    btn("录入评价", "editReview(null,{scope:'edge',ref:" + js(e.id) + ",flow:" + js(f.id) + "})", "primary") +
    (r ? btn("评价详情", "reviewDetail(" + js(r.id) + ")") : "") +
    "</div></div>" +
    versionHistory("edge", e.id, f.id) +
    '<div class="std-history"><h3>主动分析与改善</h3>' +
    (p
      ? '<div class="std-record">' +
        btn(p.title, "proposalDetail(" + js(p.id) + ")", "linklike") +
        " " +
        badge("blue", p.state) +
        "</div>"
      : '<p class="tiny">依据实际差异判断是否需要设计新的机制或反馈 Underlay。</p>') +
    btn(p ? "查看改善方案" : "形成改善方案", "issueFromEdge(" + js(e.id) + ")") +
    "</div>";
  return panel("关联详情", "标准、评价与改善方案保持关联。", body(inner), "", "inspector");
}
function editFlow(id, preset = {}) {
  let f = fget(id) || {
    name: preset.name || "",
    goal: preset.goal || "",
    trigger: "",
    completion: preset.goal || "",
    ownerID: "",
    stdStatus: "unknown",
    basis: "",
    stdVersion: 1,
  };
  modal(
    id ? "维护业务流程" : "新建业务流程",
    txt("name", "事项类型 / 流程名称", f.name, true, true) +
      area("goal", "最终业务目标", f.goal, true) +
      area("trigger", "启动条件及适用范围", f.trigger) +
      area("completion", "业务完成条件", f.completion) +
      selField("ownerID", "长期业务责任人（待核实）", f.ownerID, pOpts(), true) +
      selField("stdStatus", "流程机制状态", f.stdStatus, Object.entries(mech), true) +
      area("basis", "现有流程依据及设计说明", f.basis),
    (x) => {
      x.owner = pname(x.ownerID);
      if (id) Object.assign(f, x);
      else {
        let n = {
          id: uniq(
            "F",
            D.flows.map((f) => f.id),
          ),
          ...x,
          stdVersion: 1,
          nodes: [],
          edges: [],
        };
        D.flows.push(n);
        if (preset.typeId) {
          let t = D.types.find((t) => t.id === preset.typeId);
          if (t) {
            t.flow = n.id;
            t.state = "已建模";
          }
        }
        S.page = "rel";
        S.relTab = "graph";
        S.flow = n.id;
        S.selected = "";
        S.selectedType = "node";
      }
    },
    id
      ? () => {
          if (D.flows.length <= 1) throw Error("至少保留一条流程");
          if (
            D.types.some((t) => t.flow === id) ||
            D.reviews.some((r) => r.flow === id) ||
            D.proposals.some((p) => p.origin.startsWith("edge:" + id + ":"))
          )
            throw Error("流程已关联事项类型、运行评价或方案，需先解除引用。");
          D.flows = D.flows.filter((f) => f.id !== id);
          S.flow = D.flows[0].id;
          S.selected = D.flows[0].edges[0]?.id || "";
        }
      : null,
    "这里定义可重复的标准流程方案，不用于发起或执行具体工单。",
  );
}
function editNode(id) {
  let f = fnow(),
    n = nget(f, id) || { name: "", business: D.businesses[0]?.id || "", desc: "", targetOnly: false };
  modal(
    id ? "编辑业务活动" : "新增业务活动",
    txt("name", "活动名称", n.name, true, true) +
      selField(
        "business",
        "关联关键业务",
        n.business,
        D.businesses.map((b) => [b.id, b.group + " / " + b.name]),
        true,
        true,
      ) +
      selField(
        "targetOnly",
        "现状或目标活动",
        String(n.targetOnly),
        [
          ["false", "现状活动（待核实）"],
          ["true", "目标拟补充活动"],
        ],
        true,
      ) +
      field("order", "显示顺序", id ? f.nodes.indexOf(n) + 1 : f.nodes.length + 1, "number", [], true, true) +
      area("desc", "具体工作、条件及责任要求", n.desc),
    (x) => {
      let order = Math.max(1, Math.min(f.nodes.length + (id ? 0 : 1), Number(x.order) || 1));
      let item = {
        id:
          id ||
          uniq(
            "N",
            f.nodes.map((n) => n.id),
          ),
        name: x.name,
        business: x.business,
        desc: x.desc,
        targetOnly: x.targetOnly === "true",
      };
      f.nodes = f.nodes.filter((n) => n.id !== id);
      f.nodes.splice(order - 1, 0, item);
      S.selected = item.id;
      S.selectedType = "node";
    },
    id
      ? () => {
          if (f.edges.some((e) => e.source === id || e.target === id))
            throw Error("存在交接关系，请先删除或调整关联。");
          f.nodes = f.nodes.filter((n) => n.id !== id);
          S.selected = "";
        }
      : null,
    "活动使用关联业务的小组和岗位信息；显示顺序影响图中的节点位置。",
  );
}
function editEdge(id) {
  let f = fnow();
  if (f.nodes.length < 2) {
    toast("先建立至少两个业务活动");
    return;
  }
  let e = f.edges.find((e) => e.id === id) || {
    source: f.nodes[0].id,
    target: f.nodes[1].id,
    label: "",
    kind: "交付",
    need: "必需",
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
  };
  let ns = f.nodes.map((n) => [n.id, nGroup(f, n.id) + " / " + n.name]);
  modal(
    id ? "维护关联及标准 · " + e.id : "新增关联及标准",
    selField("source", "发起业务活动", e.source, ns, false, true) +
      selField("target", "接收业务活动", e.target, ns, false, true) +
      txt("label", "交接、协作或反馈事项", e.label, true, true) +
      selField("kind", "关联类型", e.kind, options(["交付", "协作", "依赖", "反馈"])) +
      selField("need", "必要性及适用条件", e.need, options(["必需", "条件适用", "待核实"])) +
      area("trigger", "具体触发及适用条件", e.trigger) +
      area("expected", "应有交付内容与要求", e.expected, true) +
      area("timing", "标准时限 / 触发顺序", e.timing) +
      area("feedback", "接收确认及反馈要求", e.feedback) +
      area("exception", "异常及上升处理机制", e.exception) +
      area("current", "当前实际机制及协作方式", e.current) +
      selField("mechanism", "现行机制是否建立", e.mechanism, Object.entries(mech), true) +
      area("standardSource", "现行制度、流程依据或设计来源", e.standardSource) +
      area("stdNotes", "补充核实及边界说明", e.stdNotes),
    (x) => {
      if (x.source === x.target) throw Error("发起和接收活动须不同");
      if (id) {
        let keys = [
          "source",
          "target",
          "label",
          "kind",
          "need",
          "trigger",
          "expected",
          "timing",
          "feedback",
          "exception",
          "current",
          "mechanism",
          "standardSource",
        ];
        archiveVersion(
          "edge",
          id,
          f.id,
          e,
          keys.some((k) => String(e[k] ?? "") !== String(x[k] ?? "")),
        );
        Object.assign(e, x);
        S.selected = id;
      } else {
        let n = {
          id: uniq(
            f.id + "R",
            f.edges.map((e) => e.id),
          ),
          ...x,
          stdVersion: 1,
          total: 0,
          done: 0,
          proof: "待核实",
        };
        f.edges.push(n);
        S.selected = n.id;
      }
      S.selectedType = "edge";
    },
    id
      ? () => {
          if (
            D.reviews.some((r) => r.scope === "edge" && r.flow === f.id && r.ref === id) ||
            D.proposals.some((p) => p.origin === "edge:" + f.id + ":" + id)
          )
            throw Error("已关联运行评价或方案，需先处理引用。");
          f.edges = f.edges.filter((u) => u.id !== id);
          S.selected = "";
        }
      : null,
    "此处只维护标准。变更标准将产生新版本，历史评价仍保留；运行情况在“录入评价”单独维护。",
  );
}
function relationshipPage() {
  if ((S.relTab || "graph") !== "graph") return relationshipTables();
  let f = fnow(),
    cs = counts(f.edges.map((e) => eState(e, f))),
    tb = tabs(
      [
        ["graph", "关联图及流程"],
        ["standards", "交接标准清单"],
        ["matrix", "全局协同矩阵"],
      ],
      "graph",
      "relTab",
    );
  let picker =
    '<div class="flowpicker">' +
    select(
      D.flows.map((f) => [f.id, f.name]),
      f.id,
      "selectCanvasFlow(this.value)",
    ) +
    btn("编辑流程", "editFlow(" + js(f.id) + ")") +
    btn("新建流程", "editFlow()") +
    '<div style="flex:1"></div><div class="tabs">' +
    btn("现状与差异", "setMode('current')", S.mode === "current" ? "active" : "") +
    btn("目标设计", "setMode('target')", S.mode === "target" ? "active" : "") +
    "</div></div>";
  let top = panel(
    "流程目标及评价",
    "",
    body(
      '<div class="op-flex"><div style="flex:1;min-width:210px"><b>' +
        E(f.name) +
        '</b><div class="subtle">' +
        E(f.goal) +
        " · 长期业务责任人：" +
        E(pname(f.ownerID)) +
        "</div></div>" +
        badge("ok", cs.ok + " 符合") +
        badge("warn", cs.warn + " 待改善") +
        badge("bad", cs.bad + " 缺失 / 未达标") +
        badge("unknown", cs.unknown + " 待核实") +
        "</div>",
    ),
  );
  let rows = f.edges.map((e) =>
    row(
      btn(e.id + " " + e.label, "locateRelation(" + js(e.id) + ")", "linklike"),
      E(nget(f, e.source)?.name) + " → " + E(nget(f, e.target)?.name),
      E(e.expected),
      E(e.current),
      stBadge(e, f),
      "v" + e.stdVersion,
      E(rate(e)),
      btn("编辑标准", "editEdge(" + js(e.id) + ")", "small"),
    ),
  );
  return (
    head("流程与关联关系", "以画布梳理业务活动、岗位协作与交接标准，基于真实评价持续发现问题。") +
    tb +
    picker +
    top +
    '<div class="canvas-tip">活动与连线对应业务模型和交接标准；自由文本只做说明。改变图形位置不改变业务归属或责任，现状与目标使用同一份关系数据。</div>' +
    canvasEditor(f) +
    panel(
      "关联关系明细",
      "画布连线、标准清单及评价共用同一份数据。",
      table(["关联名称", "发起 / 接收活动", "应有交付", "当前机制", "评价", "版本", "完整率", "操作"], rows),
      select(
        [["", "定位连线"], ...f.edges.map((e) => [e.id, e.id + " " + e.label])],
        "",
        "locateRelation(this.value)",
      ),
      "canvas",
    )
  );
}
