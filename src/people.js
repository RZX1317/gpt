"use strict";
function rolesPage() {
  let tab = S.roleTab || "roles",
    tb = tabs(
      [
        ["roles", "岗位标准"],
        ["people", "人岗匹配"],
        ["matrix", "业务责任与岗位协同"],
      ],
      tab,
      "roleTab",
    );
  let rs = D.roleDefs.map((r) => {
    let p = D.people.filter((p) => p.role === r.name),
      s = D.people.filter((p) => p.secondary === r.name),
      bs = D.businesses.filter((b) => b.role === r.name),
      n = coverage(r);
    return row(
      btn(r.name, "roleDetail(" + js(r.name) + ")", "linklike"),
      E(r.goal),
      E(r.skills),
      p.length + " 主岗 / " + s.length + " 兼岗",
      n +
        " / " +
        r.minimum +
        " " +
        badge(n < r.minimum ? "warn" : "ok", n < r.minimum ? "待核实" : "满足示例"),
      bs.length + " 项",
      btn("维护", "editRole(" + js(r.name) + ")", "small"),
    );
  });
  let pp = D.people.map((p) => {
    let bs = D.businesses.filter((b) => b.ownerID === p.id),
      back = D.businesses.filter((b) => b.backupID === p.id);
    return row(
      pBtn(p.id) + '<div class="tiny">' + E(p.group) + " · " + E(p.function) + "</div>",
      E(p.role) + (p.secondary ? '<div class="tiny">兼岗 ' + E(p.secondary) + "</div>" : ""),
      badge(p.level === "可独立" ? "ok" : p.level === "需支持" ? "warn" : "unknown", p.level),
      bs.length ? bs.map((b) => bBtn(b.id)).join("<br>") : '<span class="tiny">待核实</span>',
      back.length ? back.map((b) => bBtn(b.id)).join("<br>") : '<span class="tiny">待核实</span>',
      E(p.assessmentEvidence),
      btn("查看 / 维护", "personDetail(" + js(p.id) + ")", "small"),
    );
  });
  let matrix = table(
    ["关键业务", "专业岗位要求", "长期主责", "替补", "关键关系"],
    D.businesses.map((b) => {
      let es = allEdges().filter(
        ({ e, f }) => nget(f, e.source)?.business === b.id || nget(f, e.target)?.business === b.id,
      );
      return row(
        bBtn(b.id),
        E(b.role),
        pBtn(b.ownerID),
        pBtn(b.backupID),
        es.length
          ? es
              .slice(0, 3)
              .map(({ e, f }) => btn(e.label, "openFlow(" + js(f.id) + "," + js(e.id) + ")", "linklike"))
              .join("<br>") + (es.length > 3 ? ' <span class="tiny">等 ' + es.length + " 条</span>" : "")
          : '<span class="tiny">待梳理</span>',
      );
    }),
  );
  let rem = table(
    ["发起岗位", "接收岗位", "关联机制", "评价", "查看"],
    allEdges()
      .filter(
        ({ e, f }) => bget(nget(f, e.source)?.business)?.role !== bget(nget(f, e.target)?.business)?.role,
      )
      .map(({ e, f }) =>
        row(
          E(bget(nget(f, e.source)?.business)?.role),
          E(bget(nget(f, e.target)?.business)?.role),
          btn(e.label, "openFlow(" + js(f.id) + "," + js(e.id) + ")", "linklike") +
            '<div class="tiny">' +
            E(f.name) +
            "</div>",
          stBadge(e, f),
          btn("详情", "openFlow(" + js(f.id) + "," + js(e.id) + ")", "small"),
        ),
      ),
  );
  return (
    head(
      "岗位与人员",
      "按业务需要设计岗位与能力标准，观察人员匹配、长期责任覆盖及岗位之间的协同。",
      tab === "people" ? btn("新增人员档案", "editPerson()", "primary") : "",
    ) +
    tb +
    (tab === "roles"
      ? panel(
          "六类专业岗位",
          "岗位有职责，不设岗位管理者；主岗、兼岗及替补按能力匹配。",
          table(["专业岗位", "岗位目标", "能力要求", "匹配人员", "独立覆盖 / 要求", "业务责任", "操作"], rs),
        )
      : tab === "people"
        ? panel(
            "人岗匹配与能力核实",
            "人员姓名、主兼岗及业务责任为设计示例；不记录排班、任务工时及个人绩效。",
            table(["人员档案", "主岗 / 兼岗", "主岗能力", "长期主责", "替补业务", "能力证据", "操作"], pp),
          )
        : panel("业务责任覆盖", "区分专业岗位、长期责任人与替补，按照实际业务需要进行调整。", matrix) +
          panel("跨岗位协同关系", "从同一业务关系模型提取岗位之间需要建立的交接标准。", rem))
  );
}
function roleDetail(name) {
  let r = D.roleDefs.find((r) => r.name === name);
  if (!r) return;
  let ps = D.people.filter((p) => p.role === name || p.secondary === name),
    bs = D.businesses.filter((b) => b.role === name);
  detailModal(
    "专业岗位 · " + name,
    infoGrid([
      ["岗位目标", r.goal],
      ["能力要求", r.skills],
      ["独立覆盖", coverage(r) + " / " + r.minimum + "（示例）"],
      ["核实标准", r.review],
    ]) +
      "<h3>人员匹配</h3>" +
      table(
        ["人员", "匹配方式", "能力状态"],
        ps.map((p) =>
          row(pBtn(p.id), p.role === name ? "主岗" : "兼岗", E(p.role === name ? p.level : "待核实")),
        ),
      ) +
      "<h3>长期业务责任</h3>" +
      table(
        ["业务", "主责", "替补"],
        bs.map((b) => row(bBtn(b.id), pBtn(b.ownerID), pBtn(b.backupID))),
      ),
    btn("维护岗位标准", "editRole(" + js(name) + ")", "primary"),
  );
}
function editRole(name) {
  let r = D.roleDefs.find((r) => r.name === name);
  modal(
    "维护岗位能力标准",
    area("goal", "岗位目标与责任", r.goal, true) +
      area("skills", "专业能力及主动改善要求", r.skills, true) +
      field("minimum", "最低独立主岗覆盖要求（按业务核定）", r.minimum, "number", [], true) +
      area("review", "标准与核实依据", r.review),
    (x) => {
      x.minimum = Number(x.minimum);
      if (!Number.isInteger(x.minimum) || x.minimum < 0) throw Error("覆盖要求应为非负整数");
      Object.assign(r, x);
    },
  );
}
function personDetail(id) {
  let p = pget(id),
    bs = D.businesses.filter((b) => b.ownerID === id || b.backupID === id),
    es = allEdges().filter(({ e, f }) => {
      let a = bget(nget(f, e.source)?.business),
        b = bget(nget(f, e.target)?.business);
      return a?.ownerID === id || a?.backupID === id || b?.ownerID === id || b?.backupID === id;
    });
  detailModal(
    "人员档案 · " + p.name,
    infoGrid([
      ["当前来源 / 职能", p.group + " / " + p.function],
      ["建议主岗 / 兼岗", p.role + " / " + (p.secondary || "待确认")],
      ["主岗能力", p.level],
      ["核实日期", p.assessmentDate],
    ]) +
      "<dl>" +
      dl("能力描述", p.skill) +
      dl("能力核实证据", p.assessmentEvidence) +
      dl("培养 / 匹配建议", p.development) +
      "</dl><h3>长期责任</h3>" +
      table(
        ["业务", "责任"],
        bs.map((b) => row(bBtn(b.id), b.ownerID === id ? "主责" : "替补")),
      ) +
      "<h3>相关协同标准</h3>" +
      table(
        ["交接", "流程", "评价"],
        es.map(({ e, f }) =>
          row(
            btn(e.label, "closeModal();openFlow(" + js(f.id) + "," + js(e.id) + ")", "linklike"),
            E(f.name),
            stBadge(e, f),
          ),
        ),
      ),
    btn("维护人岗匹配", "editPerson(" + js(id) + ")", "primary"),
  );
}
function editPerson(id) {
  let p = pget(id) || {
    name: "",
    group: "部门级",
    function: "",
    role: "待确认",
    secondary: "",
    level: "待核实",
    skill: "",
    assessmentDate: "",
    assessmentEvidence: "",
    development: "",
  };
  modal(
    id ? "维护人员档案" : "新增人员档案",
    txt("name", "人员姓名或匿名编号", p.name, true) +
      selField("group", "当前来源", p.group, options(["部门级", ...D.groups])) +
      txt("function", "部门级职能或说明", p.function, false, true) +
      selField("role", "建议主岗", p.role, [["部门级职能", "部门级职能"], ...roleOpts()], true) +
      selField("secondary", "建议兼岗", p.secondary, [["", "待确认 / 无"], ...options(D.roles)], true) +
      selField("level", "主岗能力认定", p.level, options(["待核实", "需支持", "可独立"])) +
      field("assessmentDate", "能力核实日期", p.assessmentDate, "date") +
      area("skill", "能力与职责匹配说明", p.skill) +
      area("assessmentEvidence", "实际业务产出、表现等核实依据", p.assessmentEvidence) +
      area("development", "培养、匹配或能力建设建议", p.development),
    (x) => {
      if (x.role === x.secondary) throw Error("主岗及兼岗应不同");
      if (id) Object.assign(p, x);
      else
        D.people.push({
          id: uniq(
            "H",
            D.people.map((p) => p.id),
          ),
          ...x,
        });
    },
    null,
    "Overlay 记录岗位要求与能力匹配建议。日常调配、任务进度与个人绩效管理由相应管理职能负责。",
  );
}
