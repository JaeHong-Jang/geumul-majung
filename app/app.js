// 그물마중 모바일 앱 (iOS SwiftUI 앱의 웹 버전). 계산·검증은 ../model.js 공유.
(function () {
  "use strict";
  const M = window.NetModel;
  const KEY = "geumulmajung:app:v1";
  const $ = (s) => document.querySelector(s);
  const esc = (v) =>
    String(v ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
  const NAMES = {
    registered: "협의 중",
    confirmed: "출발 준비",
    settled: "완료",
  };

  // ── 저장소 ──
  let items,
    warn = false,
    online = false, // 서버(gm-api.js)에 붙었는지. 아니면 기기 저장소
    aiOn = { stt: false, vision: false }; // 서버의 AI 기능 사용 가능 여부(/ai/status)
  const checkCache = {}; // 반출번호 → 법·현장 점검 결과(화면을 다시 그려도 유지)
  try {
    items = JSON.parse(localStorage.getItem(KEY) || "null");
    items?.forEach(M.verify);
  } catch {
    items = null;
    warn = true;
  }
  if (!Array.isArray(items)) items = M.seed();
  const persist = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(items));
    } catch {}
  };
  const find = (id) => items.find((r) => r.id === id);
  function save(r) {
    M.verify(r);
    const old = find(r.id);
    const i = items.findIndex((x) => x.id === r.id);
    if (i < 0) items.unshift(r);
    else items[i] = r;
    if (online) sync(old, r);
    else persist();
  }
  // 화면은 바로 바꾸고 서버 저장은 뒤따른다. 서버가 거절하면 서버 기록으로 되돌린다.
  function sync(old, r) {
    window.GmServer.push(old, r)
      .then((rec) => {
        items = items.map((x) => (x.id === r.id ? rec : x));
        if (rec.id !== r.id && location.hash === "#/s/" + r.id)
          location.replace("#/s/" + rec.id);
        render();
      })
      .catch(async (e) => {
        toast("저장 실패 · " + e.message);
        try {
          items = await window.GmServer.list();
        } catch {}
        render();
      });
  }

  // ── 형식 ──
  const nf = (d) =>
    new Intl.NumberFormat("ko-KR", { maximumFractionDigits: d });
  const won = (v) => nf(0).format(v) + "원";
  const man = (v) =>
    (v > 0 ? "+" : v < 0 ? "−" : "") +
    nf(1).format(Math.abs(v) / 10000) +
    "만 원";
  const tons = (v) => nf(3).format(v) + "톤";
  const day = (d) => d.slice(0, 10);
  const sailed = (r) => day(r.departure) <= M.DEMO_DATE;
  const when = (d) => {
    const t = new Date(d.length > 10 ? d : d + "T00:00");
    return (
      t.toLocaleDateString("ko-KR", {
        month: "long",
        day: "numeric",
        weekday: "short",
      }) + (d.length > 10 ? " " + d.slice(11, 16) : "")
    );
  };
  const short = (d) => +d.slice(5, 7) + "." + +d.slice(8, 10);
  const totals = (r) => {
    try {
      const a = r.actual;
      return M.calculate(r, r.quotes[r.choice], a.total, a.accepted, a.extra);
    } catch {
      return null;
    }
  };
  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("on");
    clearTimeout(toast.h);
    toast.h = setTimeout(() => t.classList.remove("on"), 2200);
  }

  // ── 쉬운 말 ──
  // 화면에는 반출번호·전문용어 대신 '날짜 + 그물 종류'와 일상어를 씀. 데이터 값은 그대로 두고 표시만 바꿈
  const LABEL = { "현 상태 인수": "그대로 보내기", "로프 분리 후 인수": "로프 떼고 보내기" };
  const qName = (q) => LABEL[q.label] || q.label;
  const CHECK = {
    "부착 로프 분리": "로프 떼기",
    "금속 고리·추 제거": "쇠고리·추 빼기",
    "패각·진흙 등 이물 제거": "조개껍데기·진흙 털기",
    "재질 표본 사진 확보": "그물 사진 찍기",
  };
  const ROUTE = { 예정: "예정대로", 결항: "배 못 뜸", 연기: "날짜 미룸", 완료: "도착" };
  // 수거 1건 이름: 11.20 폐통발 그물
  const nameOf = (r) => `${short(r.departure)} ${r.kind}`;
  const mat = (m) => (m === "미확인" ? "재질 모름" : m);

  // ── 조각 ──
  const badge = (st) => `<span class="badge ${st}"><i></i>${NAMES[st]}</span>`;
  // 역할 전환 (오른쪽 위). 상세 화면에는 두지 않음
  const roleSwitch = () =>
    `<div class="role-sw" role="group" aria-label="역할">${[["fisher", "어민"], ["biz", "사업자"]].map(([k, l]) => `<button type="button" data-act="role" data-role="${k}" class="${role === k ? "on" : ""}" aria-pressed="${role === k}">${l}</button>`).join("")}</div>`;
  // 상단 한 줄: (뒤로) 제목 ··· 역할 전환 · 메뉴. 상세 화면은 뒤로 + 제목만
  const top = (title, sub = false) =>
    `<header class="top">${sub ? backBtn : ""}<h1>${title}</h1>${sub ? "" : roleSwitch()}</header>`;
  const menuBtn = `<button class="round" data-act="guide" aria-label="안내">⋯</button>`;
  const backBtn = `<button class="round" data-act="back" aria-label="뒤로">‹</button>`;
  // 역할: 어민·집하장(수거 신청·결과 확인) / 사업자(조건 확정·정산·참고 자료)
  const ROLE = "geumulmajung:role";
  let role = (() => {
    try {
      return localStorage.getItem(ROLE) === "biz" ? "biz" : "fisher";
    } catch {
      return "fisher";
    }
  })();
  const biz = () => role === "biz";
  // 하단 탭 (마지막은 안내 창)
  const TABS = {
    fisher: [["home", "home", "홈"], ["list", "list", "수거 목록"], ["new", "plus", "수거 신청"], ["settle", "check", "결과 확인"], ["guide", "info", "안내"]],
    biz: [["ops", "home", "현황"], ["list", "list", "수거 관리"], ["ledger", "won", "정산"], ["ref", "map", "참고 자료"], ["guide", "info", "안내"]],
  };


  // 결과 확인 서명 (Fisheries Iceland: 실제 인수 내역에 양측 서명)
  // ponytail: 기기 저장소에만 남음, 현장용은 서버 이력(누가·언제)으로 옮김
  const ACK = "geumulmajung:ack";
  const acks = () => {
    try {
      return JSON.parse(localStorage.getItem(ACK) || "{}");
    } catch {
      return {};
    }
  };
  // 배 출발까지 남은 날 (시연 기준일 기준)
  const dday = (d) => {
    const n = Math.round((Date.parse(day(d)) - Date.parse(M.DEMO_DATE)) / 864e5);
    return n === 0 ? "오늘" : n > 0 ? n + "일 뒤" : -n + "일 지남";
  };
  const sum = (list, f) => list.reduce((s, r) => s + f(r), 0);
  const amt = (v) => nf(3).format(v);
  const byDate = (a, b) => a.departure.localeCompare(b.departure);

  // 어민 할 일: 1건당 가장 급한 일 1줄 (배 못 뜸 > 확인 안 끝남 > 업체 알림 > 출발·무게 대기 > 결과 서명)
  function todos() {
    const signed = acks();
    const out = [];
    for (const r of [...items].sort(byDate)) {
      const rt = r.route?.status;
      const done = r.checks?.length || 0;
      if (r.status === "settled") {
        if (!signed[r.id]) out.push([r, "t-neg", "결과 확인 서명", `가져간 양 ${tons(r.actual.accepted)}`]);
      } else if (["결항", "연기"].includes(rt)) out.push([r, "t-neg", ROUTE[rt], r.route.reason || "사유 입력 필요"]);
      else if (!sailed(r) && done < M.CHECKS.length) out.push([r, "t-warn", `보내기 전 확인 ${done}/${M.CHECKS.length}`, "빠진 항목은 추가 비용 발생"]);
      else if (r.status === "registered") out.push([r, "t-warn", "업체 조건 기다리는 중", `업체 알림 마감 ${when(M.noticeBy(r.departure, r.weight))}`]);
      else if (!sailed(r)) out.push([r, "", "배 출발 대기", when(r.departure)]);
      else out.push([r, "", "도착 후 무게 재는 중", "정산은 사업자가 입력"]);
      for (const l of r.sales || [])
        if (l.status === "offering" && l.offers.length) out.push([r, "t-warn", "구매 제안 왔음", `${l.kind} ${l.weight}톤 · 제안 ${l.offers.length}건`]);
    }
    return out;
  }
  const todoRow = ([r, tone, what, sub]) =>
    `<a class="wl ${tone}" href="#/s/${esc(r.id)}"><span class="wl-d">${r.status === "settled" ? "서명" : dday(r.departure)}</span><span class="grow"><b>${what}</b><small><em>${esc(nameOf(r))}</em> · ${sub}</small></span><i>›</i></a>`;

  // 표 한 줄 (수거 목록)
  const row = (r) =>
    `<a class="trow" href="#/s/${esc(r.id)}"><span><b>${esc(r.kind)}</b><small>${esc(mat(r.material))}</small></span><span class="n">${amt(r.weight)}</span><span class="n">${short(r.departure)}</span><span>${badge(r.status)}</span></a>`;
  const thead = (cols) =>
    `<div class="thead">${cols.map((c) => `<span${c.endsWith("·n") ? ' class="n"' : ""}>${c.replace("·n", "")}</span>`).join("")}</div>`;
  const cell = (label, value, sub, cls = "") =>
    `<div class="kcell ${cls}"><small>${label}</small><b>${value}</b>${sub ? `<span>${sub}</span>` : ""}</div>`;
  const section = (title, body, chip = "") =>
    `<section class="card"><div class="sec-title"><h2>${title}</h2>${chip}</div>${body}</section>`;

  // 하단 탭 아이콘 (선 아이콘)
  const ICONS = {
    home: '<path d="m3 11 9-7 9 7v9H5zM10 20v-6h4v6"/>',
    list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
    plus: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    won: '<path d="m4 6 3 12 5-9 5 9 3-12M3 11h18"/>',
    map: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3z"/><path d="M9 3v15M15 6v15"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  };
  const ic = (k) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS[k]}</svg>`;
  // 수거 1건의 단계 (택배 조회처럼). 지금 단계 번호: 0 신청 … 5 서명, 6이면 끝
  const STEPS = ["신청", "조건 확정", "배 출발", "무게 재기", "정산", "서명"];
  const stepOf = (r) =>
    r.status === "registered" ? 1 : r.status === "confirmed" ? (sailed(r) ? 3 : 2) : acks()[r.id] ? 6 : 5;
  const steps = (r) => {
    const now = stepOf(r);
    return `<ol class="steps">${STEPS.map((l, i) => `<li class="${i < now ? "done" : i === now ? "now" : ""}"><i></i><span>${l}</span></li>`).join("")}</ol>`;
  };
  // 진행 카드: 어떤 수거인지 · 단계 줄 · 지금 할 일 한 줄
  const flow = (r, what) =>
    r
      ? `<a class="flow" href="#/s/${esc(r.id)}"><div class="flow-head"><b>${esc(nameOf(r))} · ${amt(r.weight)}톤</b><small>자세히 ›</small></div>${steps(r)}<p class="flow-now">지금 <b>${what}</b></p></a>`
      : `<p class="flow-now">진행 중 수거 없음</p>`;
  const head2 = (title, href, more = "전체") =>
    `<div class="sec-title"><h2>${title}</h2>${href ? `<a class="more" href="${href}">${more} ›</a>` : ""}</div>`;
  // 수거별 무게 막대: 모두 회색, 다음 출발 1건만 파랑
  function bars(list, pick) {
    const max = Math.max(1, ...list.map((r) => r.weight));
    return `<div class="bars2">${list
      .map((r) => `<a href="#/s/${esc(r.id)}" class="${r === pick ? "on" : ""}" title="${esc(nameOf(r))} ${amt(r.weight)}톤"><em>${amt(r.weight)}</em><i style="height:${((r.weight / max) * 100).toFixed(0)}%"></i><small>${short(r.departure)}</small></a>`)
      .join("")}</div>`;
  }

  // ── 홈 (어민) ──
  function home() {
    const active = items.filter((r) => r.status !== "settled");
    const byDay = [...items].sort(byDate);
    const next = byDay.find((r) => r.status !== "settled" && day(r.departure) >= M.DEMO_DATE);
    const list = todos();
    return (
      top("그물마중") +
      `<div class="stack">` +
      (warn ? `<p class="warn">저장 기록 일부 읽기 실패 · 예시 자료로 표시</p>` : "") +
      `<section class="card">${head2("진행 중인 수거", "#/list")}${flow(next, next ? list.find(([x]) => x === next)?.[2] || "" : "")}</section>` +
      `<section class="card">${head2("수거 현황", "#/list")}<p class="sub">진행 중 ${active.length}건 · ${amt(sum(active, (r) => r.weight))}톤${next ? ` · 다음 출발 ${short(next.departure)}` : ""}</p>${bars(byDay, next)}</section>` +
      `<section class="card">${head2(`할 일 ${list.length}`)}${list.length ? list.map(todoRow).join("") : `<p class="muted">할 일 없음</p>`}</section>` +
      `<a class="card row-link" href="#/rules"><b>보내기 전 지킬 것</b><small>6가지</small><i>›</i></a>` +
      `</div>`
    );
  }

  // 보내기 전 지킬 것 (해외·국내 운영 규칙 · docs/솔버톤-2027/리서치/폐어망 반출·인수 관련 서비스 비교.md)
  const RULES = [
    ["업체 알림", "1톤 넘으면 출발 하루 전, 1톤 이하면 4시간 전", "아이슬란드 어업단체"],
    ["더러운 그물", "업체가 안 받거나 추가 비용 청구 · 받은 양은 서로 서명", "아이슬란드 어업단체"],
    ["종류별 나누기", "그물·로프 따로 담기 · 매듭·쇠붙이·부표 빼기", "영국 Odyssey"],
    ["사진 먼저", "처음 보내는 그물은 사진으로 받을 업체 먼저 확인", "미국 Net Your Problem"],
    ["보증금 표시 그물", "지정 반환 장소에 내면 보증금 돌려받음", "한국수산자원공단"],
    ["무게 재기", "도착 후 공인 저울 무게로 확정", "보령시 정화사업"],
  ];
  const rules = () =>
    top("보내기 전 지킬 것", true) +
    `<div class="stack"><section class="card rules"><dl>${RULES.map(([k, v, src]) => `<div><dt>${k}</dt><dd>${v}<small>${src}</small></dd></div>`).join("")}</dl></section></div>`;

  // ── 사업자: 현황 ──
  // 손해 기준선(%): 5톤 1건, '로프 떼고 보내기' 조건, 예시 단가에서
  // 아낀 돈과 팀 이익이 0이 되는 가져간 양 중 큰 쪽 (calculate가 가져간 양에 선형)
  const breakEven = (() => {
    const t = 5,
      r = M.seed()[0],
      q = M.defaults(t, M.DEMO_DATE)[1];
    const zero = (k) => {
      const a = M.calculate(r, q, t, 0)[k],
        b = M.calculate(r, q, t, t)[k];
      return (-a / (b - a)) * t;
    };
    return (Math.max(zero("savings"), zero("margin")) / t) * 100;
  })();
  function bizTodos() {
    const signed = acks(),
      out = [];
    for (const r of [...items].sort(byDate)) {
      if (r.status === "registered") {
        const due = M.noticeBy(r.departure, r.weight);
        out.push([r, day(due) < M.DEMO_DATE ? "t-neg" : "t-warn", "업체 조건 고르기", `업체 알림 마감 ${when(due)}`]);
      } else if (r.status === "confirmed" && sailed(r)) out.push([r, "t-warn", "정산 입력", "잰 무게·가져간 양 입력"]);
      else if (r.status === "confirmed") out.push([r, "", "배 출발 대기", when(r.departure)]);
      else if (!signed[r.id]) out.push([r, "", "어민 서명 기다리는 중", `가져간 양 ${tons(r.actual.accepted)}`]);
      for (const l of r.sales || [])
        if (l.status === "offering") out.push([r, "", "구매 제안 받는 중", `${l.kind} ${l.weight}톤 · 제안 ${l.offers.length}건`]);
    }
    return out;
  }
  function ops() {
    const list = bizTodos();
    const first = list.find(([, tone]) => tone);
    const byDay = [...items].sort(byDate);
    const n = (st) => items.filter((r) => r.status === st).length;
    return (
      top("그물마중") +
      `<div class="stack">` +
      `<section class="card">${head2("가장 급한 수거", "#/list")}${flow(first?.[0], first?.[2])}</section>` +
      `<section class="card">${head2("수거 현황", "#/list")}<p class="sub">협의 중 ${n("registered")} · 출발 준비 ${n("confirmed")} · 완료 ${n("settled")}</p>${bars(byDay, first?.[0])}</section>` +
      `<section class="card">${head2(`할 일 ${list.length}`)}${list.length ? list.map(todoRow).join("") : `<p class="muted">할 일 없음</p>`}</section>` +
      `</div>`
    );
  }

  // ── 사업자: 정산 ──
  function ledger() {
    const rows = items.filter((r) => r.status === "settled");
    const signed = acks();
    const pnl = rows.map(totals);
    const neg = (v) => (v < 0 ? "neg" : "");
    return (
      top("정산") +
      `<div class="stack"><section class="card tbl l">${thead(["수거", "아낀 돈·n", "팀 이익·n", "서명"])}${
        rows.length
          ? rows
              .map((r, i) => {
                const t = pnl[i];
                return `<a class="trow" href="#/s/${esc(r.id)}"><span><b>${esc(nameOf(r))}</b><small>${amt(r.actual.accepted)}/${amt(r.actual.total)}톤 가져감</small></span><span class="n ${neg(t?.savings)}">${t ? man(t.savings) : "—"}</span><span class="n ${neg(t?.margin)}">${t ? man(t.margin) : "—"}</span><span>${signed[r.id] ? `<span class="badge settled"><i></i>완료</span>` : `<span class="badge need"><i></i>대기</span>`}</span></a>`;
              })
              .join("") +
            `<div class="trow sum"><span><b>합계</b><small>이용료 ${man(sum(pnl, (t) => t?.fee || 0))}</small></span><span class="n">${man(sum(pnl, (t) => t?.savings || 0))}</span><span class="n">${man(sum(pnl, (t) => t?.margin || 0))}</span><span></span></div>`
          : `<p class="empty">정산 끝난 수거 없음</p>`
      }</section><p class="foot">팀 이익 = 이용료 − 건당 팀 비용</p></div>`
    );
  }

  // ── 사업자: 참고 자료 (조사 자료 data/*.json) ──
  const REF = {
    partners: ["받는 업체", "gear_recyclers", "폐그물을 받는다고 공개한 업체 · 받기로 약속한 곳 아님",
      (x) => `<b>${esc(x.name)}</b><small>${esc(x.region || "지역 모름")} · ${esc(x.method || "")}</small><div class="tags">${(x.accepts || []).map((a) => `<span>${esc(a)}</span>`).join("")}</div>`],
    sites: ["모으는 곳", "gear_sites", "섬·항구의 그물 모으는 곳과 운반 배",
      (x) => `<b>${esc(x.name)}</b><small>${esc(x.region || "")} · 운반 배 ${esc(x.vessel || "모름")}</small>`],
    costs: ["처리 가격", "gear_costs", "공고·계약서에 나온 가격 · 예시 처리비 30만 원/톤 비교용",
      (x) => `<div class="between start"><b>${esc(x.item)}</b><b class="n nowrap">${x.price != null ? won(x.price) : x.priceMin != null ? won(x.priceMin) + "~" : "공개 안 됨"}</b></div><small>${esc(x.region || "")} · ${esc(x.date || "")} · ${esc(x.unit || "")}</small>`],
  };
  const refData = {};
  function ref(key) {
    key = REF[key] ? key : "partners";
    const [, file, sub, rowOf] = REF[key],
      list = refData[key];
    if (!list)
      fetch("../data/" + file + ".json")
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .catch(() => [])
        .then((d) => {
          refData[key] = d;
          if (location.hash.startsWith("#/ref")) render();
        });
    return (
      top("참고 자료") +
      `<div class="stack"><div class="seg">${Object.entries(REF)
        .map(([k, [l]]) => `<a href="#/ref/${k}" class="${k === key ? "on" : ""}">${l}</a>`)
        .join("")}</div><section class="card refs"><p class="sec-sub">${sub}${list ? ` · ${list.length}곳` : ""}</p>${
        !list ? `<p class="muted">불러오는 중</p>` : list.length ? list.map((x) => `<div class="ref-row">${rowOf(x)}</div>`).join("") : `<p class="muted">자료 열기 실패</p>`
      }</section></div>`
    );
  }

  // ── 목록 ──
  let term = "";
  function listRows(filter) {
    const rows = items.filter(
      (r) =>
        (!filter || r.status === filter) &&
        (!term ||
          [r.kind, r.material, r.facility, short(r.departure)].some((v) =>
            v.toLowerCase().includes(term.toLowerCase()),
          )),
    );
    return rows.length
      ? rows.map(row).join("")
      : `<p class="empty">찾는 수거 없음</p>`;
  }
  function list(filter) {
    return (
      top(biz() ? "수거 관리" : "수거 목록") +
      `<div class="stack"><label class="search">🔍<input id="term" type="search" placeholder="그물 종류, 날짜(11.27) 검색" value="${esc(term)}" autocomplete="off"></label>
      <div class="seg">${[["", "전체"], ...Object.entries(NAMES)]
        .map(([v, l]) => `<a href="#/list${v ? "/" + v : ""}" class="${(filter || "") === v ? "on" : ""}">${l}</a>`)
        .join("")}</div><section class="card tbl">${thead(["그물", "톤·n", "출발·n", "상태"])}<div id="rows" data-filter="${filter || ""}">${listRows(filter)}</div></section></div>`
    );
  }
  // 결과 확인: 잰 무게·가져간 양·못 가져간 이유와 서명 여부
  function settlements() {
    const rows = items.filter((r) => r.status === "settled");
    const signed = acks();
    return (
      top("결과 확인") +
      `<div class="stack"><section class="card tbl s">${thead(["수거", "가져간 양·n", "아낀 돈·n", "서명"])}${
        rows.length
          ? rows
              .map((r) => {
                const t = totals(r);
                return `<a class="trow" href="#/s/${esc(r.id)}"><span><b>${esc(nameOf(r))}</b><small>${esc(r.actual.reason || "전부 가져감")}</small></span><span class="n">${amt(r.actual.accepted)}/${amt(r.actual.total)}<small>${t ? Math.round(t.ratio) + "%" : ""}</small></span><span class="n ${t?.savings < 0 ? "neg" : ""}">${t ? man(t.savings) : "—"}</span><span>${signed[r.id] ? `<span class="badge settled"><i></i>완료</span>` : `<span class="badge need"><i></i>필요</span>`}</span></a>`;
              })
              .join("")
          : `<p class="empty">결과 나온 수거 없음</p>`
      }</section><p class="foot">아낀 돈 = 예전 처리비 − 이번에 든 돈</p></div>`
    );
  }

  // ── 상세 ──
  const track = steps;

  const kv = (rows) =>
    `<dl class="kv">${rows.map(([k, v, cls]) => `<div><dt>${k}</dt><dd class="${cls || ""}">${esc(v)}</dd></div>`).join("")}</dl>`;
  const group = (title, body, foot = "") =>
    `<section class="group"><h3>${title}</h3><div class="card flat">${body}</div>${foot ? `<p class="foot">${foot}</p>` : ""}</section>`;
  // 어민: 낸 돈·아낀 돈 / 사업자: 팀 이익까지
  const results = (t, withMargin = biz()) =>
    kv([
      ["가져간 비율", nf(1).format(t.ratio) + "%"],
      ["못 가져간 양", tons(t.residual)],
      ["예전 처리비", won(t.baseline)],
      ["이번에 든 돈", won(t.cost)],
      ["아낀 돈", won(t.savings), t.savings < 0 ? "neg" : "pos"],
      ["그물마중 이용료 (포함)", won(t.fee)],
      ...(withMargin ? [["팀 이익", won(t.margin), t.margin < 0 ? "neg" : "pos"]] : []),
    ]);
  function terms(r) {
    const q = r.quotes[r.choice];
    return group(
      "정한 조건",
      kv([
        ["보내는 방법", qName(q)],
        ["업체 조건", q.condition],
        ["가져가는 양 처리비", won(q.rate) + "/톤"],
        ["못 가져간 양 처리비", won(q.residualRate) + "/톤"],
        ["추가 작업비", won(q.extra) + "/건"],
        ["이용료", won(r.feeRate) + "/톤"],
        ...(biz()
          ? [
              ["예전 처리비", won(r.baseRate) + "/톤"],
              ["건당 팀 비용", won(r.directCost)],
            ]
          : []),
      ]),
    );
  }
  const field = (label, name, value, type = "number", extra = "") =>
    `<label class="field"><span>${label}</span><input name="${name}" type="${type}" value="${esc(value)}" ${type === "number" ? 'inputmode="decimal" step="any" min="0"' : ""} ${extra}></label>`;

  // ── AI 조각 (서버 모드일 때만) ──
  const factList = (facts) =>
    `<ul class="ai-facts">${facts.map((f) => `<li>${f.headline ? `<b>${esc(f.headline)}</b> ` : ""}${esc(f.text)}${f.detail ? `<details><summary>조문 보기</summary><p>${esc(f.detail)}</p></details>` : ""}</li>`).join("")}</ul>`;
  function aiIntake() {
    if (!online) return "";
    const mic = aiOn.stt && navigator.mediaDevices?.getUserMedia && window.MediaRecorder;
    return group(
      "말로 채우기",
      `<label class="field"><span>말하거나 적은 내용</span><textarea id="ai-text" rows="2" maxlength="300" placeholder="예: 자망 나일론 5톤 마대 12개 다음 주 월요일 오전 8시 반 출항, 로프는 다 뗐음"></textarea></label>
      <div class="ai-row">${mic ? `<button type="button" class="btn ghost" data-act="ai-rec" id="ai-rec">🎤 녹음</button>` : ""}<button type="button" class="btn ghost" data-act="ai-text">글로 채우기</button></div>
      <div id="ai-out"></div>`,
      "못 읽은 칸은 직접 입력 · 녹음은 저장 안 함",
    );
  }
  function aiCheck(r) {
    if (!online) return "";
    return group(
      "법·현장 확인 (AI)",
      `<div id="ai-check" data-id="${esc(r.id)}">${checkCache[r.id] ? checkView(checkCache[r.id]) : `<p class="muted">불러오는 중</p>`}</div>
      <label class="field"><span>법 질문</span><input id="ai-q" type="text" maxlength="300" placeholder="예: 폐그물 배로 옮길 때 허가 필요 여부"></label>
      <div class="ai-row"><button type="button" class="btn ghost" data-act="ai-ask">질문</button></div><div id="ai-ans"></div>`,
      "폐어구 법 조문 57개 안에서만 답함 · 참고용"
    );
  }
  const OK = { true: ["pos", "됨"], false: ["neg", "확인 필요"], null: ["", "참고"] };
  const checkItems = (list) =>
    `<ul class="ai-check">${list.map((i) => `<li><span class="ai-tag ${OK[i.ok][0]}">${OK[i.ok][1]}</span>${esc(i.text)}${i.law.length ? `<small>법 ${i.law.map(esc).join(", ")}</small>` : ""}</li>`).join("")}</ul>`;
  // 확인 필요 항목을 먼저 보이고, 완료·안내는 접어 둔다
  const checkView = (c) => {
    const need = c.items.filter((i) => i.ok === false),
      rest = c.items.filter((i) => i.ok !== false);
    return (
      `<p class="ai-sum ${need.length ? "neg" : "pos"}">${need.length ? `확인 필요 ${need.length}건` : "확인 필요 없음"} <small>/ ${c.items.length}건</small></p>` +
      (need.length ? checkItems(need) : "") +
      (rest.length
        ? `<details class="ai-more"><summary>나머지 ${rest.length}건</summary>${checkItems(rest)}</details>`
        : "")
    );
  };
  function aiScan() {
    if (!online) return "";
    return group(
      "무게 증명서 사진으로 채우기",
      aiOn.vision
        ? `<label class="field"><span>무게 증명서 사진</span><input id="ai-photo" type="file" accept="image/*" capture="environment"></label><div id="ai-scan"></div>`
        : `<p class="muted">사진 읽기 꺼짐 · 무게 직접 입력</p>`,
      "원본과 맞춰 본 뒤에만 입력 칸에 들어감",
    );
  }

  // ── 자원 순환 판매 (서버 모드) ──
  const GEAR = ["폐자망", "폐어망", "폐로프", "폐통발 그물", "폐부표", "혼합 그물"];
  const MATS = ["나일론", "폴리에틸렌", "폴리프로필렌", "혼합", "미확인"];
  const ORIGINS = ["쓰다가 배출", "조업 중 인양", "침적 수거", "해안 수거", "모름"];
  const ATTACH = ["뜸줄", "발줄", "납 봉돌", "부표", "철 틀", "금속 고리"];
  const GRADE = { "판매 후보": "pos", 조건부: "", "처리 대상": "neg" };
  const docsCache = {};
  function replaceItem(rec) {
    items = items.map((x) => (x.id === rec.id ? rec : x));
    delete docsCache[rec.id];
    delete checkCache[rec.id];
    render();
  }
  const opt = (list, sel) => list.map((o) => `<option${o === sel ? " selected" : ""}>${o}</option>`).join("");
  function lotView(r, s) {
    const offers = s.offers
      .map((o) => {
        const m = o.money;
        const act =
          s.status === "offering" && o.status === "open"
            ? `<button type="button" class="btn ghost sm" data-act="sale-accept" data-lot="${esc(s.id)}" data-offer="${esc(o.id)}">이 값에 팔기</button>`
            : `<span class="ai-tag ${o.status === "accepted" ? "pos" : ""}">${o.status === "accepted" ? "팔기로 함" : o.status === "declined" ? "마감" : "받는 중"}</span>`;
        return `<li><b>${esc(o.buyer)}</b> ${won(o.price)}/톤 · ${o.validUntil}까지${o.condition ? ` · ${esc(o.condition)}` : ""}${m ? `<small>판 돈 ${won(m.revenue)} + 아낀 처리비 ${won(m.avoided)} − 준비비 ${won(m.prep)} − 수수료 ${won(m.teamFee)} = <strong>${won(m.siteGain)}</strong></small>` : ""}<div class="ai-row">${act}</div></li>`;
      })
      .join("");
    const form =
      biz() && s.status === "offering"
        ? `<div class="offer-form">${field("사려는 업체", "o-buyer", "", "text", 'maxlength="40" placeholder="업체가 직접 내면 비움"')}${field("살 값 (원/톤)", "o-price", "", "number", 'placeholder="예: 200000"')}${field("유효 날짜", "o-until", M.DEMO_DATE.slice(0, 8) + "30", "date")}<div class="ai-row"><button type="button" class="btn ghost sm" data-act="sale-offer" data-lot="${esc(s.id)}">구매 제안 입력</button></div></div>`
        : "";
    return `<li class="lot"><p><b>${esc(s.kind)} · ${esc(s.material)} ${s.weight}톤</b> <span class="ai-tag ${GRADE[s.grade] ?? ""}">${esc(s.grade)}</span> <span class="ai-tag ${s.status === "sold" ? "pos" : ""}">${s.status === "sold" ? "팔림" : "파는 중"}</span></p>
      <small>${esc(s.origin)}${s.note ? ` · ${esc(s.note)}` : ""}</small>${s.fixes?.length ? `<small>할 일 · ${s.fixes.map(esc).join(" / ")}</small>` : ""}
      <ul class="ai-check">${offers || `<li class="muted">구매 제안 없음</li>`}</ul>${form}</li>`;
  }
  function circSection(r) {
    if (!online) return "";
    const c = r.circulation;
    const lots = (r.sales || []).map((s) => lotView(r, s)).join("");
    const add = `<details class="ai-more" id="sale-new"><summary>따로 떼어 둔 그물 팔기</summary>
      <label class="field"><span>어구 종류</span><select name="s-kind">${opt(GEAR, "폐자망")}</select></label>
      <label class="field"><span>재질</span><select name="s-material">${opt(MATS, "나일론")}</select></label>
      ${field("무게 (톤)", "s-weight", "", "number", 'placeholder="예: 1"')}
      <label class="field"><span>나온 곳</span><select name="s-origin">${opt(ORIGINS, "쓰다가 배출")}</select></label>
      <label class="choose"><input type="checkbox" name="s-separated" checked> 다른 그물과 따로 둠</label>
      <label class="choose"><input type="checkbox" name="s-intact" checked> 자르지 않음</label>
      <label class="choose"><input type="checkbox" name="s-deposit"> 보증금 표시 있음</label>
      <p class="muted">아직 붙어 있는 것</p>${ATTACH.map((a) => `<label class="choose"><input type="checkbox" name="s-att" value="${a}"> ${a}</label>`).join("")}
      <div class="ai-row"><button type="button" class="btn ghost" data-act="sale-check">팔 수 있는지 보기</button><button type="button" class="btn ghost" data-act="sale-add">팔기 등록</button></div>
      <div id="sale-out"></div></details>`;
    return group(
      "그물 팔기",
      (c && c.setAside ? kv([["따로 떼어 둔 양", `${c.setAside}톤`], ["처리로 보낼 양", `${c.processTons}톤`]]) : "") +
      (c && c.lots ? kv([["판 양", `${c.tons}톤 · ${won(c.revenue)}`], ["집하장에 남은 돈", won(c.siteGain), c.siteGain >= 0 ? "pos" : "neg"], ["그물마중 수수료", won(c.teamFee)]]) : "") +
        (lots ? `<ul class="lots">${lots}</ul>` : `<p class="muted">파는 그물 없음 · 종류별로 떼어 둔 그물·로프는 판매 가능</p>`) +
        add,
      "준비비·수수료율은 예시 값 · 사는 값은 업체 제안만 사용",
    );
  }
  function readLot() {
    const box = $("#sale-new"),
      v = (n) => box.querySelector(`[name=${n}]`);
    return {
      kind: v("s-kind").value,
      material: v("s-material").value,
      weight: Number(v("s-weight").value),
      origin: v("s-origin").value,
      separated: v("s-separated").checked,
      intact: v("s-intact").checked,
      deposit: v("s-deposit").checked,
      attachments: [...box.querySelectorAll("[name=s-att]:checked")].map((c) => c.value),
    };
  }
  const STATUS_TAG = { "초안 완성": "pos", "일부 채움": "", "입력 필요": "neg", "받아야 함": "", "해당 없음": "" };
  const docsView = (d) => {
    const need = d.docs.filter((x) => x.needed),
      skip = d.docs.filter((x) => !x.needed);
    // 한 줄 요약(상태 + 서류 이름)만 보이고, 누르면 누가·언제·직접 쓸 칸·근거가 펼쳐짐
    const li = (x) =>
      `<li><details class="doc"><summary><span class="ai-tag ${STATUS_TAG[x.status] ?? ""}">${esc(x.status)}</span><b>${esc(x.name)}</b></summary><dl class="doc-body"><div><dt>누가</dt><dd>${esc(x.owner)}</dd></div><div><dt>언제</dt><dd>${esc(x.when)}</dd></div>${x.missing.length && x.needed ? `<div><dt>직접 쓸 칸</dt><dd>${x.missing.map(esc).join(", ")}</dd></div>` : ""}<div><dt>근거</dt><dd>${esc(x.basis)}${x.note ? `<small>${esc(x.note)}</small>` : ""}</dd></div></dl>${x.needed && Object.values(x.fields).some((v) => v != null && v !== "") ? `<div class="ai-row"><button type="button" class="btn ghost sm" data-act="doc-open" data-key="${esc(x.key)}">미리 채운 서류 보기</button></div>` : ""}</details></li>`;
    return (
      `<p class="ai-sum">필요한 서류 ${need.length}개 <small>눌러서 자세히</small></p><ul class="ai-check docs">${need.map(li).join("")}</ul>` +
      (skip.length ? `<details class="ai-more"><summary>지금 필요 없는 서류 ${skip.length}개</summary><ul class="ai-check docs">${skip.map(li).join("")}</ul></details>` : "")
    );
  };
  function routeEdit(r) {
    if (!online) return "";
    return group(
      "배 운항",
      `<div id="route-box"><label class="field"><span>배 상태</span><select name="rt-status">${M.ROUTE_STATUS.map((o) => `<option value="${o}"${o === (r.route?.status || "예정") ? " selected" : ""}>${ROUTE[o]}</option>`).join("")}</select></label>
      ${field("미룬 출발 날짜", "rt-date", "", "date")}
      ${field("이유", "rt-reason", r.route?.reason || "", "text", 'maxlength="60" placeholder="예: 날씨 나쁨"')}
      <div class="ai-row"><button type="button" class="btn ghost sm" data-act="route-save">저장</button></div></div>`,
      "날짜를 미뤄 업체 조건 기한이 지나면 조건 다시 협의",
    );
  }
  function docsSection(r) {
    if (!online) return "";
    return group(
      "필요한 서류 (AI)",
      `<div id="docs" data-id="${esc(r.id)}">${docsCache[r.id] ? docsView(docsCache[r.id]) : `<p class="muted">불러오는 중</p>`}</div>`,
      "아는 칸만 미리 채움 · 제출·서명은 서류 주인 몫",
    );
  }
  async function loadDocs() {
    const box = $("#docs");
    if (!box || docsCache[box.dataset.id]) return;
    const id = box.dataset.id;
    try {
      docsCache[id] = await window.GmServer.trade.docs(id);
      if ($("#docs")?.dataset.id === id) $("#docs").innerHTML = docsView(docsCache[id]);
    } catch (e) {
      box.innerHTML = `<p class="err">${esc(e.message)}</p>`;
    }
  }

  let dtab = { id: null, key: "flow" };
  function detail(id) {
    const r = find(id);
    if (!r) return top("수거 상세", true) + `<p class="empty">찾을 수 없는 수거</p>`;
    const checks = r.checks || [];
    const head = `<section class="card ohead"><div class="between"><small>${when(r.departure)} 출발 · ${esc(mat(r.material))}</small>${badge(r.status)}</div>
      <dl class="facets"><div><dt>무게</dt><dd>${amt(r.weight)}<small>톤</small></dd></div><div><dt>출발</dt><dd>${r.status === "settled" ? "도착" : dday(r.departure)}</dd></div><div><dt>보내기 전 확인</dt><dd>${checks.length}<small>/${M.CHECKS.length}</small></dd></div></dl>${track(r)}</section>`;
    const info = group(
      "수거 정보",
      kv([
        ["출발", when(r.departure)],
        ["그물 · 재질", `${r.kind} · ${mat(r.material)}`],
        ["담는 방법", M.packLabel(r)],
        ...(r.route
          ? [
              ["운반 배", `${r.route.mode}${r.route.vessel ? " · " + r.route.vessel : ""}`],
              ["배 상태", `${ROUTE[r.route.status || "예정"]}${r.route.reason ? " · " + r.route.reason : ""}`, ["결항", "연기"].includes(r.route.status) ? "neg" : ""],
            ]
          : []),
        ["받는 업체", r.facility],
        ["업체 알림 마감", `${when(M.noticeBy(r.departure, r.weight))} (${r.weight > 1 ? "하루 전" : "4시간 전"})`],
        ["보내기 전 확인", `${checks.length}/${M.CHECKS.length}`, checks.length < M.CHECKS.length ? "neg" : ""],
      ]) +
        `<ul class="checks">${M.CHECKS.map((c) => `<li class="${checks.includes(c) ? "ok" : ""}">${checks.includes(c) ? "✓" : "✕"} ${esc(CHECK[c] || c)}</li>`).join("")}</ul>` +
        (r.note ? `<p class="memo">메모 · ${esc(r.note)}</p>` : ""),
    );
    let body = "";
    if (r.status === "registered") body = biz() ? quoteEditor(r) : quoteView(r);
    else if (biz() && r.status === "confirmed" && sailed(r)) body = settleEditor(r) + terms(r);
    else if (r.status === "confirmed")
      body =
        group(
          sailed(r) ? "도착 후 무게 재는 중" : "배 출발 대기",
          `<p class="muted">${sailed(r) ? "무게 재기 → 업체 확인 → 정산 순서" : when(r.departure) + " 출발 · 배 못 뜨면 아래 '배 운항'에 입력"}</p>`,
        ) + terms(r);
    else {
      const a = r.actual,
        t = totals(r),
        signed = acks()[r.id];
      body =
        group(
          "결과",
          kv([
            ["잰 무게", tons(a.total)],
            ["업체가 가져간 양", tons(a.accepted)],
            ["못 가져간 이유", a.reason || "전부 가져감"],
            ["추가 작업비", won(a.extra ?? r.quotes[r.choice].extra)],
            ["확인 번호", a.reference],
            ["업체 확인자", a.signer || "없음"],
          ]),
        ) +
        (t ? group("돈", results(t)) : "") +
        group(
          "결과 확인 서명",
          biz()
            ? `<p class="${signed ? "ok-line" : "muted"}">${signed ? "✓ 어민 서명 완료" : "어민 서명 기다리는 중"}</p>`
            : signed
              ? `<p class="ok-line">✓ 서명 완료 · ${esc(new Date(signed).toLocaleString("ko-KR", { dateStyle: "short", timeStyle: "short" }))}</p>`
              : `<label class="choose"><input type="checkbox" id="ack-ok"> 무게·가져간 양·이유 확인함</label><div class="actions"><button type="button" class="btn" data-act="ack" data-id="${esc(r.id)}">결과 확인 서명</button></div>`,
          "업체와 집하장이 같은 결과에 각각 서명",
        ) +
        terms(r);
    }
    // 진행(지금 할 일) · 정보 · 확인(법·서류, 서버) · 팔기(서버)
    if (dtab.id !== r.id) dtab = { id: r.id, key: "flow" };
    const panes = [
      ["flow", "진행", `<form id="edit" data-id="${esc(r.id)}" novalidate>${body}</form>`],
      ["info", "정보", info + (r.status !== "settled" ? routeEdit(r) : "")],
      ...(online ? [["check", "확인", (r.status !== "settled" ? aiCheck(r) : "") + docsSection(r)], ["sale", "팔기", circSection(r)]] : []),
    ];
    const cur = panes.find(([k]) => k === dtab.key) || panes[0];
    return (
      top(esc(nameOf(r)), true) +
      `<div class="stack">${head}<nav class="dtabs" role="tablist">${panes
        .map(([k, l]) => `<button type="button" role="tab" data-act="dtab" data-key="${k}" class="${k === cur[0] ? "on" : ""}" aria-selected="${k === cur[0]}">${l}</button>`)
        .join("")}</nav><div class="pane">${cur[2]}</div></div>`
    );
  }

  // 업체 조건 2안 (어민은 보기만, 고르기는 사업자)
  function quoteView(r) {
    const rows = r.quotes.map((q) => {
      try {
        return [q, M.calculate(r, q, r.weight, q.expected)];
      } catch {
        return [q, null];
      }
    });
    const ok = rows.filter(([, t]) => t);
    const best = ok.length ? ok.reduce((a, b) => (b[1].cost < a[1].cost ? b : a))[0] : null;
    return group(
      "업체 조건 2가지",
      `<p class="notice">업체 알림 마감 ${when(M.noticeBy(r.departure, r.weight))}</p>` +
        thead(["방법", "가져갈 양·n", "드는 돈·n"]) +
        rows
          .map(
            ([q, t]) =>
              `<div class="trow q ${q === best ? "best" : ""}"><span><b>${esc(qName(q))}${q === best ? " · 더 쌈" : ""}</b><small>${esc(q.condition)}</small></span><span class="n">${amt(q.expected)}톤</span><span class="n">${t ? man(t.cost).replace("+", "") : "확인 필요"}</span></div>`,
          )
          .join(""),
      "고르기는 사업자가 함",
    );
  }

  // ── 사업자: 인수 조건 비교·확정, 검수·정산 입력 ──
  function quoteEditor(r) {
    const cards = r.quotes
      .map(
        (
          q,
          i,
        ) => `<section class="group"><h3>${esc(qName(q))}${q.repliedBy ? ` <span class="ai-tag pos">업체 답변 받음</span>` : ""}</h3><div class="card flat qcard" data-q="${i}">
        <label class="choose"><input type="radio" name="choice" value="${i}"> 이 방법 고르기</label>
        <label class="field"><span>업체 조건</span><textarea name="condition" rows="2">${esc(q.condition)}</textarea></label>
        ${field("가져갈 양 (톤)", "expected", q.expected)}${field("가져가는 양 처리비 (원/톤)", "rate", q.rate)}
        ${field("못 가져간 양 처리비 (원/톤)", "residualRate", q.residualRate)}${field("추가 작업비 (원)", "extra", q.extra)}
        ${field("조건 유효 날짜", "validUntil", q.validUntil, "date")}<p class="qtotal" id="qt${i}"></p>${online ? `<div class="ai-row"><button type="button" class="btn ghost sm" data-act="quote-reply" data-q="${i}">업체 답변으로 저장</button></div>` : ""}</div></section>`,
      )
      .join("");
    return (
      `<section class="group"><h3>업체 조건 비교</h3><div class="card flat">` +
      `<p class="notice">업체 알림 마감 ${when(M.noticeBy(r.departure, r.weight))} (${r.weight > 1 ? "하루 전" : "4시간 전"})</p>` +
      `<p class="compare" id="compare"></p></div><p class="foot">드는 돈에 이용료 ${won(r.feeRate)}/톤 포함 · 처음 값은 예시</p></section>` +
      cards +
      `<p class="err" id="err" hidden></p><div class="actions"><button type="button" class="btn" data-act="confirm-quote">이 조건으로 확정</button><button type="button" class="btn ghost" data-act="draft-quote">임시 저장</button></div>`
    );
  }
  function readQuotes(form, r) {
    return r.quotes.map((q, i) => {
      const box = form.querySelector(`[data-q="${i}"]`);
      const v = (n) => box.querySelector(`[name=${n}]`).value;
      const num = (n) => (v(n) === "" ? NaN : Number(v(n)));
      return {
        ...q,
        condition: v("condition").trim(),
        expected: num("expected"),
        rate: num("rate"),
        residualRate: num("residualRate"),
        extra: num("extra"),
        validUntil: v("validUntil"),
      };
    });
  }
  function updateQuotes(form, r) {
    const options = [];
    readQuotes(form, r).forEach((q, i) => {
      const out = $("#qt" + i);
      try {
        const t = M.calculate(r, q, r.weight, q.expected);
        out.innerHTML = `드는 돈 <b>${won(t.cost)}</b> · 아낀 돈 ${won(t.savings)}`;
        out.classList.remove("neg");
        if (q.validUntil >= day(r.departure))
          options.push({ label: q.label, cost: t.cost });
      } catch {
        out.textContent = "양·가격 확인 필요";
        out.classList.add("neg");
      }
    });
    options.sort((a, b) => a.cost - b.cost);
    $("#compare").textContent =
      options.length !== 2
        ? "두 조건의 양·가격·유효 날짜 확인 필요"
        : options[1].cost > options[0].cost
          ? `‘${LABEL[options[0].label] || options[0].label}’ ${won(options[1].cost - options[0].cost)} 더 쌈`
          : "두 조건 드는 돈 같음";
  }

  function settleEditor(r) {
    const q = r.quotes[r.choice];
    return (
      aiScan() +
      group(
        "결과 입력",
        field("잰 무게 (톤)", "total", r.weight) +
          field("업체가 가져간 양 (톤)", "accepted", q.expected) +
          field("추가 작업비 (원)", "extra", q.extra) +
          field(
            "무게 증명서 번호",
            "reference",
            "",
            "text",
            'maxlength="100"',
          ) +
          field("업체 확인자", "signer", "", "text", 'maxlength="40"') +
          `<label class="field"><span>못 가져간 이유</span><textarea name="reason" rows="2" maxlength="350"></textarea></label>
          <label class="choose agree"><input type="checkbox" name="agree"> 무게표를 집하장·업체와 맞춰 봄</label>`,
        `${esc(r.facility)} · ${esc(qName(q))} · 처음 값은 예상치라 실제 값으로 고쳐야 함`,
      ) +
      `<section class="group"><h3>예상 정산</h3><div class="card flat" id="results"></div></section>
      <p class="err" id="err" hidden></p><div class="actions"><button type="button" class="btn" data-act="settle" disabled>정산 확정</button></div>`
    );
  }
  function readActual(form) {
    const n = (k) =>
      form.elements[k].value === "" ? NaN : Number(form.elements[k].value);
    return {
      total: n("total"),
      accepted: n("accepted"),
      extra: n("extra"),
      reference: form.elements.reference.value.trim(),
      signer: form.elements.signer.value.trim(),
      reason: form.elements.reason.value.trim(),
    };
  }
  function updateSettle(form, r) {
    const a = readActual(form);
    form.querySelector("[data-act=settle]").disabled =
      !form.elements.agree.checked;
    try {
      $("#results").innerHTML = results(
        M.calculate(r, r.quotes[r.choice], a.total, a.accepted, a.extra),
      );
    } catch {
      $("#results").innerHTML =
        `<p class="muted">잰 무게와 그보다 작은 가져간 양 입력 필요</p>`;
    }
  }

  // ── 반출 등록 ──
  function create() {
    const sel = (label, name, opts) =>
      `<label class="field"><span>${label}</span><select name="${name}">${opts.map((o) => `<option>${o}</option>`).join("")}</select></label>`;
    return (
      top("수거 신청") +
      `<form id="create" class="stack" novalidate>` +
      aiIntake() +
      group(
        "그물 정보",
        sel("그물 종류", "kind", [
          "폐어망",
          "폐자망",
          "폐통발 그물",
          "혼합 그물",
        ]) +
          sel("재질", "material", [
            "모름",
            "나일론",
            "폴리에틸렌",
            "폴리프로필렌",
            "혼합",
          ]) +
          field("예상 무게 (톤)", "weight", "", "number", 'placeholder="예: 4.5"') +
          sel("담는 방법", "packaging", M.PACKS) +
          field("자루 수", "bags", "", "number", 'placeholder="쌓아 두면 비움"') +
          sel("운반 배", "routeMode", M.ROUTES) +
          field(
            "배 출발 날짜",
            "departure",
            M.DEMO_DATE + "T13:00",
            "datetime-local",
          ) +
          field(
            "받는 업체",
            "facility",
            "보령 지정 재활용업체 (가상)",
            "text",
            'maxlength="70"',
          ) +
          `<label class="field"><span>메모 (선택)</span><textarea name="note" rows="2" maxlength="400"></textarea></label>`,
      ) +
      group(
        "보내기 전 확인",
        M.CHECKS.map(
          (c) =>
            `<label class="choose"><input type="checkbox" name="checks" value="${esc(c)}"> ${esc(CHECK[c] || c)}</label>`,
        ).join(""),
        "빠진 항목은 업체가 안 받거나 추가 비용 청구",
      ) +
      `<p class="err" id="err" hidden></p><div class="actions"><button type="button" class="btn" data-act="create">수거 신청</button></div></form>`
    );
  }

  // ── 동작 ──
  const curId = () => decodeURIComponent((location.hash.split("/")[2] || ""));
  function fail(e) {
    const box = $("#err");
    box.textContent = e?.message || "입력 내용 확인 필요";
    box.hidden = false;
    box.scrollIntoView({ block: "center", behavior: "smooth" });
  }
  // ── AI 동작 ──
  const busy = (el, on, label) => {
    if (!el) return;
    el.disabled = on;
    if (label) el.textContent = label;
  };
  function fillCreate(f) {
    const form = $("#create");
    if (!form) return;
    const set = (name, v) => {
      if (v != null && form.elements[name]) form.elements[name].value = v;
    };
    set("kind", f.kind);
    set("material", f.material);
    set("weight", f.weight);
    set("bags", f.bags);
    set("packaging", f.packaging);
    set("departure", f.departure);
    form
      .querySelectorAll("[name=checks]")
      .forEach((c) => (c.checked = (f.checks || []).includes(c.value)));
  }
  async function runIntake(body) {
    const out = $("#ai-out");
    out.innerHTML = `<p class="muted">AI가 칸을 채우는 중</p>`;
    try {
      const r = await window.GmServer.ai.intake(body);
      fillCreate(r.fields);
      out.innerHTML =
        (body.audio_base64 ? `<p class="memo">들은 말 · ${esc(r.heard)}</p>` : "") + factList(r.facts);
      toast("채운 칸 확인 후 신청");
    } catch (e) {
      out.innerHTML = `<p class="err">${esc(e.message)}</p>`;
    }
  }
  let recorder = null;
  async function toggleRecord() {
    const btn = $("#ai-rec");
    if (recorder) return recorder.stop();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks = [];
      recorder = new MediaRecorder(stream);
      recorder.ondataavailable = (e) => chunks.push(e.data);
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        recorder = null;
        busy(btn, false, "🎤 녹음");
        const blob = new Blob(chunks, { type: chunks[0]?.type || "audio/webm" });
        const reader = new FileReader();
        reader.onload = () =>
          runIntake({
            audio_base64: String(reader.result).split(",")[1],
            content_type: blob.type.split(";")[0],
          });
        reader.readAsDataURL(blob);
      };
      recorder.start();
      btn.textContent = "■ 멈추고 채우기";
      setTimeout(() => recorder?.stop(), 30000); // 서버는 30초까지 받음
    } catch {
      toast("마이크 사용 불가 · 글로 입력");
    }
  }
  async function loadCheck() {
    const box = $("#ai-check");
    if (!box || checkCache[box.dataset.id]) return;
    const id = box.dataset.id;
    try {
      checkCache[id] = await window.GmServer.ai.checklist(id);
      if ($("#ai-check")?.dataset.id === id) $("#ai-check").innerHTML = checkView(checkCache[id]);
    } catch (e) {
      box.innerHTML = `<p class="err">${esc(e.message)}</p>`;
    }
  }
  // 사진은 긴 변 1600px JPEG로 줄여 보낸다(휴대폰 원본은 수 MB)
  const shrink = (file) =>
    new Promise((ok, no) => {
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, 1600 / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * k);
        c.height = Math.round(img.height * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(img.src);
        ok(c.toDataURL("image/jpeg", 0.85));
      };
      img.onerror = () => no(new Error("사진을 열 수 없음"));
      img.src = URL.createObjectURL(file);
    });
  let lastScan = null;
  async function runScan(file) {
    const box = $("#ai-scan"),
      id = $("#edit")?.dataset.id;
    box.innerHTML = `<p class="muted">계량증명서 읽는 중</p>`;
    try {
      lastScan = await window.GmServer.ai.scan(id, await shrink(file));
      const f = lastScan.fields;
      box.innerHTML =
        kv([
          ["증명서 번호", f.cert_no || "읽지 못함"],
          ["계량 일자", f.date || "읽지 못함"],
          ["차량번호", f.vehicle_no || "읽지 못함"],
          ["총중량", f.gross_kg != null ? nf(0).format(f.gross_kg) + " kg" : "읽지 못함"],
          ["공차중량", f.tare_kg != null ? nf(0).format(f.tare_kg) + " kg" : "읽지 못함"],
          ["실중량", f.net_kg != null ? nf(0).format(f.net_kg) + " kg" : "읽지 못함"],
        ]) +
        `<ul class="ai-check">${lastScan.checks.map((c) => `<li><span class="ai-tag ${c.ok ? "pos" : "neg"}">${c.ok ? "맞음" : "확인 필요"}</span>${esc(c.text)}</li>`).join("")}</ul>` +
        `<div class="ai-row"><button type="button" class="btn ghost" data-act="ai-use">원본과 대조함, 이 값으로 채우기</button></div>`;
    } catch (e) {
      box.innerHTML = `<p class="err">${esc(e.message)}</p>`;
    }
  }
  async function useScan() {
    const form = $("#edit");
    try {
      const s = await window.GmServer.ai.confirmScan(lastScan.id, {});
      if (s.suggest.total != null) form.elements.total.value = s.suggest.total;
      if (s.suggest.reference) form.elements.reference.value = s.suggest.reference;
      updateSettle(form, find(form.dataset.id));
      $("#ai-scan").innerHTML = `<p class="memo">계량증명서 확인 완료 · 실제 반출량과 증빙번호 채움, 인수량은 업체 검수 결과로 입력</p>`;
    } catch (e) {
      toast(e.message);
    }
  }

  const acts = {
    "ai-use": useScan,
    "ai-text": () => {
      const t = $("#ai-text").value.trim();
      t ? runIntake({ text: t }) : toast("말하거나 적은 내용 입력 필요");
    },
    "ai-rec": toggleRecord,
    async "ai-ask"() {
      const q = $("#ai-q").value.trim();
      if (!q) return toast("질문 입력 필요");
      $("#ai-ans").innerHTML = `<p class="muted">조문 찾는 중</p>`;
      try {
        const r = await window.GmServer.ai.ask(q);
        $("#ai-ans").innerHTML = `<p class="memo">${esc(r.answer)}</p>` + factList(r.facts);
      } catch (e) {
        $("#ai-ans").innerHTML = `<p class="err">${esc(e.message)}</p>`;
      }
    },
    async "sale-check"() {
      const out = $("#sale-out");
      out.innerHTML = `<p class="muted">AI가 판정하는 중</p>`;
      try {
        const g = await window.GmServer.trade.checkLot(curId(), readLot());
        out.innerHTML =
          `<p class="ai-sum ${GRADE[g.grade] ?? ""}">판정: ${esc(g.grade)}</p>` +
          (g.blockers.length ? `<ul class="ai-check">${g.blockers.map((b) => `<li><span class="ai-tag neg">안 됨</span>${esc(b)}</li>`).join("")}</ul>` : "") +
          (g.fixes.length ? `<ul class="ai-check">${g.fixes.map((f) => `<li><span class="ai-tag">할 일</span>${esc(f)}</li>`).join("")}</ul>` : "") +
          (g.buyers.length ? `<p class="memo">받는다고 공개한 업체: ${g.buyers.map((b) => `${esc(b.name)}(${esc(b.region)}${b.km != null ? `, ${b.km}km` : ""})`).join(", ")}</p>` : "");
      } catch (e) {
        out.innerHTML = `<p class="err">${esc(e.message)}</p>`;
      }
    },
    async "sale-add"() {
      try {
        replaceItem(await window.GmServer.trade.addLot(curId(), readLot()));
        toast("팔기 등록 완료");
      } catch (e) {
        $("#sale-out").innerHTML = `<p class="err">${esc(e.message)}</p>`;
      }
    },
    async "sale-offer"(el) {
      const box = el.closest(".offer-form"),
        v = (n) => box.querySelector(`[name=${n}]`).value.trim();
      try {
        const body = { price: Number(v("o-price")), validUntil: v("o-until") };
        if (v("o-buyer")) body.buyer = v("o-buyer");
        replaceItem(await window.GmServer.trade.offer(curId(), el.dataset.lot, body));
        toast("구매 제안 입력 완료");
      } catch (e) {
        toast(e.message);
      }
    },
    async "sale-accept"(el) {
      try {
        replaceItem(await window.GmServer.trade.accept(curId(), el.dataset.lot, el.dataset.offer));
        toast("팔기 확정");
      } catch (e) {
        toast(e.message);
      }
    },
    async "quote-reply"(el) {
      const form = $("#edit"),
        r = find(form.dataset.id),
        i = Number(el.dataset.q);
      try {
        const q = readQuotes(form, r)[i];
        replaceItem(await window.GmServer.trade.reply(r.id, i, q));
        toast("업체 답변 저장 완료");
      } catch (e) {
        fail(e);
      }
    },
    async "route-save"() {
      const box = $("#route-box"),
        v = (n) => box.querySelector(`[name=${n}]`).value.trim();
      const body = { status: v("rt-status"), reason: v("rt-reason") || null };
      if (body.status === "연기") body.delayedTo = v("rt-date");
      try {
        replaceItem(await window.GmServer.trade.route(curId(), body));
        toast(body.status === "연기" ? "출발 날짜 미룸" : "배 상태 저장");
      } catch (e) {
        toast(e.message);
      }
    },
    async "doc-open"(el) {
      try {
        await window.GmServer.trade.openDoc(curId(), el.dataset.key);
      } catch (e) {
        toast(e.message);
      }
    },
    ack(el) {
      if (!$("#ack-ok").checked) return toast("확인 체크 필요");
      try {
        localStorage.setItem(ACK, JSON.stringify({ ...acks(), [el.dataset.id]: new Date().toISOString() }));
      } catch {
        return toast("저장 불가");
      }
      render();
      toast("서명 완료");
    },
    role(el) {
      role = el.dataset.role;
      try {
        localStorage.setItem(ROLE, role);
      } catch {}
      location.hash = biz() ? "#/ops" : "#/home";
      render();
    },
    dtab(el) {
      dtab.key = el.dataset.key;
      const y = $("#screen").scrollTop;
      render();
      $("#screen").scrollTop = y;
    },
    guide: () => $("#guide").showModal(),
    async reset() {
      if (online) {
        try {
          items = await window.GmServer.reset();
        } catch (e) {
          return toast("초기화 실패 · " + e.message);
        }
        $("#guide").close();
        render();
        return toast("예시 자료로 초기화 완료");
      }
      items = M.seed();
      warn = false;
      persist();
      $("#guide").close();
      render();
      toast("예시 자료로 초기화 완료");
    },
    back: () =>
      history.length > 1 ? history.back() : (location.hash = "#/home"),
    "confirm-quote": () => saveQuote(true),
    "draft-quote": () => saveQuote(false),
    settle() {
      const form = $("#edit"),
        r = find(form.dataset.id);
      try {
        const a = readActual(form);
        if (a.accepted < a.total && !a.reason)
          throw new Error("못 가져간 이유 입력 필요");
        save({ ...r, status: "settled", actual: a });
        render();
        toast("정산 확정");
      } catch (e) {
        fail(e);
      }
    },
    create() {
      const f = $("#create"),
        d = new FormData(f);
      try {
        const weight = Number(d.get("weight")),
          departure = d.get("departure");
        const r = {
          id: M.allocateId(items),
          kind: d.get("kind"),
          material: d.get("material"),
          bags: Number(d.get("bags") || 0),
          packaging: d.get("packaging"),
          route: M.routeFor(d.get("routeMode")),
          weight,
          departure,
          note: d.get("note").trim(),
          photo: null,
          facility: d.get("facility").trim(),
          checks: d.getAll("checks"),
          status: "registered",
          quotes: M.defaults(weight, String(departure).slice(0, 10)),
          choice: null,
          actual: null,
          // 단가 가정은 사업자 콘솔에서 조정 (시연 기본값)
          baseRate: 300000,
          feeRate: 40000,
          directCost: 110000,
        };
        save(r);
        location.replace("#/s/" + r.id);
        toast("수거 신청 완료");
      } catch (e) {
        fail(e);
      }
    },
  };
  function saveQuote(confirm) {
    const form = $("#edit"),
      r = find(form.dataset.id);
    try {
      const quotes = readQuotes(form, r);
      let choice = null;
      if (confirm) {
        const c = form.querySelector("[name=choice]:checked");
        if (!c) throw new Error("조건 1개 선택 필요");
        choice = Number(c.value);
        if (quotes[choice].validUntil < day(r.departure))
          throw new Error(
            "조건 유효 날짜가 배 출발 전에 끝남 · 날짜 확인 필요",
          );
      }
      save({
        ...r,
        quotes,
        choice,
        status: confirm ? "confirmed" : "registered",
      });
      render();
      toast(
        confirm ? "조건 확정" : "임시 저장 완료",
      );
    } catch (e) {
      fail(e);
    }
  }

  document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-act]");
    if (el && acts[el.dataset.act]) {
      e.preventDefault();
      acts[el.dataset.act](el);
    }
  });
  document.addEventListener("input", (e) => {
    if (e.target.id === "term") {
      term = e.target.value;
      $("#rows").innerHTML = listRows($("#rows").dataset.filter);
      return;
    }
    const form = e.target.closest("#edit");
    if (form && !e.target.closest("#ai-scan")) refreshEditor(form);
  });
  // 사업자 편집기가 열려 있을 때만 예상 비용·정산을 다시 계산
  function refreshEditor(form) {
    const r = find(form.dataset.id);
    if ($("#compare")) updateQuotes(form, r);
    else if ($("#results")) updateSettle(form, r);
  }

  document.addEventListener("change", (e) => {
    if (e.target.id === "ai-photo" && e.target.files[0]) runScan(e.target.files[0]);
  });

  function render() {
    let [, view = biz() ? "ops" : "home", arg] = (location.hash || "#/").split("/");
    // 다른 역할 전용 화면 주소로 들어오면 지금 역할의 첫 화면으로
    const only = { home: "fisher", settle: "fisher", new: "fisher", ops: "biz", ledger: "biz", ref: "biz" };
    if (only[view] && only[view] !== role) {
      view = biz() ? "ops" : "home";
      history.replaceState(null, "", "#/" + view);
    }
    const screens = {
      home,
      ops,
      ledger,
      rules,
      ref: () => ref(arg),
      list: () => list(arg),
      settle: settlements,
      s: () => detail(decodeURIComponent(arg || "")),
      new: create,
    };
    const screen = $("#screen");
    screen.innerHTML = (screens[view] || (biz() ? ops : home))();
    $(".tabbar").innerHTML = TABS[role]
      .map(([k, i, l]) =>
        k === "guide"
          ? `<button type="button" data-act="guide">${ic(i)}<span>${l}</span></button>`
          : `<a href="#/${k}" data-tab="${k}" aria-label="${l}">${ic(i)}<span>${l}</span></a>`,
      )
      .join("");
    screen.scrollTop = 0;
    const tab = view === "s" ? "" : view;
    document
      .querySelectorAll("[data-tab]")
      .forEach((a) => a.classList.toggle("on", a.dataset.tab === tab));
    if ($("#edit")) refreshEditor($("#edit"));
    loadCheck();
    loadDocs();
  }
  window.addEventListener("hashchange", render);
  render();
  window.GmServer?.start().then((list) => {
    if (!list) return;
    items = list;
    online = true;
    window.GmServer.ai
      .status()
      .then((s) => (aiOn = s))
      .catch(() => {})
      .finally(render);
    toast("서버 연결됨");
  });
})();
