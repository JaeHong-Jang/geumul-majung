// 그물마중 사업자 앱: 현황 · 수거 관리 · 정산 · 참고 자료 · 안내
// 기능은 팀원 app/app.js(사업자 역할) 그대로, 화면은 그물마중 디자인(위쪽 띠 폭풍 남색)
import { useEffect, useState } from "react";
import { useStore, start, won, man, amt, sum, totals, nameOf, bizTodos, NAMES } from "../shared/store";
import { Icon, TabBar, TopBar, Toasts, TodoRow, Table, Prongs, Steps, type Tab, useRoute, StatusRow, HeroCard, Metrics, SectionHead, QuickTile, photoOf } from "../shared/ui";
import { ListScreen, Detail, RulesScreen, GuideSheet } from "../shared/screens";

export default function App() {
  const [view = "ops", arg = ""] = useRoute();
  const { items, acks } = useStore();
  const [guide, setGuide] = useState(false);
  useEffect(start, []);
  const todo = bizTodos(items, acks);
  const urgent = todo.filter((t) => t.tone);
  const firstUrgent = urgent[0]?.r;
  const TABS: Tab[] = [
    { key: "ops", label: "현황", icon: "home" },
    { key: "list", label: "수거 관리", icon: "list" },
    { key: "urgent", label: "가장 급한 일", icon: "bolt", center: true, href: firstUrgent ? `#/s/${encodeURIComponent(firstUrgent.id)}` : "#/ops" },
    { key: "ledger", label: "정산", icon: "won" },
    { key: "ref", label: "참고 자료", icon: "map" },
  ];
  const screen =
    view === "list" ? (
      <ListScreen biz filter={arg} />
    ) : view === "s" ? (
      <Detail id={arg} biz />
    ) : view === "ledger" ? (
      <Ledger />
    ) : view === "ref" ? (
      <Ref which={arg} />
    ) : view === "rules" ? (
      <RulesScreen />
    ) : (
      <Ops onMenu={() => setGuide(true)} />
    );
  return (
    <div className="app app-biz">
      {screen}
      <TabBar tabs={TABS} active={view === "s" ? "" : view} onSheet={() => setGuide(true)} />
      <GuideSheet open={guide} close={() => setGuide(false)} biz />
      <Toasts />
    </div>
  );
}

// ── 현황(레퍼런스 형태): 상태 알약 · 가장 급한 수거 · 지표 · 빠른 메뉴 · 할 일 ─────────
function Ops({ onMenu }: { onMenu: () => void }) {
  const { items, acks } = useStore();
  const list = bizTodos(items, acks);
  const urgent = list.filter((t) => t.tone);
  const first = urgent[0];
  const n = (st: keyof typeof NAMES) => items.filter((r) => r.status === st).length;
  const pick = (what: string) => {
    const t = list.find((x) => x.what === what);
    return t ? `#/s/${encodeURIComponent(t.r.id)}` : "#/list";
  };
  return (
    <main className="page page-home">
      <StatusRow
        title="그물마중 사업자"
        sub="기기 저장"
        chip={
          <>
            <Icon name="bolt" size={18} /> 급한 일 {urgent.length}
          </>
        }
        onMenu={onMenu}
      />
      {first ? (
        <HeroCard photo={photoOf(first.r)} title={`${nameOf(first.r)} · ${amt(first.r.weight)}톤`} sub={`지금 ${first.what} · ${first.sub}`} cta={{ label: "처리하기", href: `#/s/${encodeURIComponent(first.r.id)}` }}>
          <div className="hero-steps">
            <Prongs r={first.r} />
            <Steps r={first.r} />
          </div>
        </HeroCard>
      ) : (
        <HeroCard photo="/photos/gm/port.jpg" title="급한 일 없음" sub="새 수거가 들어오면 여기에 보여요" />
      )}
      <Metrics
        items={[
          ["list", "협의 중", `${n("registered")}건`],
          ["anchor", "출발 준비", `${n("confirmed")}건`],
          ["check", "완료", `${n("settled")}건`],
        ]}
      />
      <SectionHead title="빠른 메뉴" more={{ href: "#/list", label: "수거 관리" }} />
      <div className="quick-grid">
        <QuickTile dark photo="/photos/gm/gillnet.jpg" icon="doc" title="업체 조건 고르기" sub={`${n("registered")}건 기다려요`} href={pick("업체 조건 고르기")} />
        <QuickTile icon="scale" title="정산 입력" sub="잰 무게·가져간 양" href={pick("정산 입력")} count={list.filter((t) => t.what === "정산 입력").length} />
        <QuickTile icon="won" title="정산표" sub="아낀 돈·팀 이익" href="#/ledger" />
        <QuickTile icon="map" title="참고 자료" sub="받는 업체·처리 가격" href="#/ref" />
      </div>
      <SectionHead title={`할 일 ${list.length}`} />
      <section className="card">{list.length ? list.map((t, k) => <TodoRow key={k} t={t} />) : <p className="t-body muted">할 일 없음</p>}</section>
    </main>
  );
}

// ── 정산: 아낀 돈·팀 이익·서명 ─────────────────────────────────────
function Ledger() {
  const { items, acks } = useStore();
  const rows = items.filter((r) => r.status === "settled");
  const pnl = rows.map(totals);
  return (
    <>
      <TopBar title="정산" logo />
      <main className="page">
        <section className="card">
          <Table cols={["수거", "아낀 돈·n", "팀 이익·n", "서명"]} className="t-ledger">
            {rows.length ? (
              <>
                {rows.map((r, i) => {
                  const t = pnl[i];
                  return (
                    <a key={r.id} className="trow" href={`#/s/${encodeURIComponent(r.id)}`}>
                      <span>
                        <b>{nameOf(r)}</b>
                        <small>
                          {amt(r.actual?.accepted ?? 0)}/{amt(r.actual?.total ?? 0)}톤 가져감
                        </small>
                      </span>
                      <span className={"n " + ((t?.savings ?? 0) < 0 ? "neg" : "")}>{t ? man(t.savings) : "—"}</span>
                      <span className={"n " + ((t?.margin ?? 0) < 0 ? "neg" : "")}>{t ? man(t.margin) : "—"}</span>
                      <span>{acks[r.id] ? <span className="badge st-settled">완료</span> : <span className="badge need">대기</span>}</span>
                    </a>
                  );
                })}
                <div className="trow sum">
                  <span>
                    <b>합계</b>
                    <small>이용료 {man(sum(pnl, (t) => t?.fee ?? 0))}</small>
                  </span>
                  <span className="n">{man(sum(pnl, (t) => t?.savings ?? 0))}</span>
                  <span className="n">{man(sum(pnl, (t) => t?.margin ?? 0))}</span>
                  <span />
                </div>
              </>
            ) : (
              <p className="t-caption pad">정산 끝난 수거 없음</p>
            )}
          </Table>
        </section>
        <p className="t-caption">팀 이익 = 이용료 − 건당 팀 비용</p>
      </main>
    </>
  );
}

// ── 참고 자료(조사 자료 data/*.json) ───────────────────────────────
interface RefRow {
  name?: string;
  item?: string;
  region?: string;
  method?: string;
  accepts?: string[];
  vessel?: string;
  price?: number | null;
  priceMin?: number | null;
  date?: string;
  unit?: string;
}
const REF: Record<string, [string, string, string]> = {
  partners: ["받는 업체", "gear_recyclers", "폐그물을 받는다고 공개한 업체 · 받기로 약속한 곳 아님"],
  sites: ["모으는 곳", "gear_sites", "섬·항구의 그물 모으는 곳과 운반 배"],
  costs: ["처리 가격", "gear_costs", "공고·계약서에 나온 가격 · 예시 처리비 30만 원/톤 비교용"],
};
const refCache: Record<string, RefRow[]> = {};
function Ref({ which }: { which: string }) {
  const key = REF[which] ? which : "partners";
  const [label, file, sub] = REF[key] ?? ["", "", ""];
  const [list, setList] = useState<RefRow[] | null>(refCache[key] ?? null);
  useEffect(() => {
    setList(refCache[key] ?? null);
    if (refCache[key]) return;
    fetch("/gm-lib/data/" + file + ".json")
      .then((r) => (r.ok ? (r.json() as Promise<RefRow[]>) : Promise.reject(new Error())))
      .catch(() => [] as RefRow[])
      .then((d) => {
        refCache[key] = d;
        setList(d);
      });
  }, [key, file]);
  return (
    <>
      <TopBar title="참고 자료" logo />
      <main className="page">
        <div className="seg" role="group" aria-label="자료">
          {Object.entries(REF).map(([k, [l]]) => (
            <a key={k} href={"#/ref/" + k} aria-current={k === key ? "true" : undefined}>
              {l}
            </a>
          ))}
        </div>
        <section className="card refs" aria-label={label}>
          <p className="t-caption">
            {sub}
            {list ? ` · ${list.length}곳` : ""}
          </p>
          {!list ? (
            <p className="t-body muted">불러오는 중</p>
          ) : !list.length ? (
            <p className="t-body muted">자료 열기 실패</p>
          ) : (
            list.map((x, i) => (
              <div key={i} className="ref-row">
                {key === "costs" ? (
                  <>
                    <div className="between">
                      <b>{x.item}</b>
                      <b className="tnum nowrap">{x.price != null ? won(x.price) : x.priceMin != null ? won(x.priceMin) + "~" : "공개 안 됨"}</b>
                    </div>
                    <small>
                      {x.region ?? ""} · {x.date ?? ""} · {x.unit ?? ""}
                    </small>
                  </>
                ) : key === "sites" ? (
                  <>
                    <b>{x.name}</b>
                    <small>
                      {x.region ?? ""} · 운반 배 {x.vessel || "모름"}
                    </small>
                  </>
                ) : (
                  <>
                    <b>{x.name}</b>
                    <small>
                      {x.region || "지역 모름"} · {x.method ?? ""}
                    </small>
                    <div className="tags">
                      {(x.accepts ?? []).map((a) => (
                        <span key={a}>{a}</span>
                      ))}
                    </div>
                  </>
                )}
              </div>
            ))
          )}
        </section>
      </main>
    </>
  );
}
