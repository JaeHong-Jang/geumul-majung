// 두 앱(어민·사업자)이 같이 쓰는 화면: 수거 목록, 수거 상세(진행·정보·확인·팔기), 지킬 것, 안내
// 기능은 팀원 app/app.js와 같다. 역할(biz)에 따라 보이는 것만 다르다.
import { useEffect, useState, type ReactNode } from "react";
import {
  type Rec, type Quote, type Totals, type CheckItem, type Doc, type Judge, type ScanResult, type Fact, type Sale,
  M, server, useStore, find, save, replaceItem, sign, reset, toast,
  won, man, tons, amt, kg, day, sailed, when, short, dday, sum, nameOf, mat, qName, qLabel, totals,
  NAMES, CHECK, ROUTE, RULES,
} from "./store";
import { TopBar, Group, KV, StatusBadge, Empty, Err, Steps, Table, Sheet, go, shrink, GalleryHead, SectionHead, PHOTO_CREDITS, photoOf } from "./ui";

// ── 수거 목록(갤러리형: 사진 머리 + 검색 + 상태 칩 + 사진 2열) ───────────────
export function ListScreen({ biz, filter }: { biz: boolean; filter: string }) {
  const { items } = useStore();
  const [term, setTerm] = useState("");
  const rows = [...items]
    .sort((a, b) => b.departure.localeCompare(a.departure))
    .filter(
      (r) =>
        (!filter || r.status === filter) &&
        (!term || [r.kind, r.material, r.facility, short(r.departure)].some((v) => v.toLowerCase().includes(term.toLowerCase()))),
    );
  return (
    <main className="page page-gallery">
      <GalleryHead photo="/photos/gm/port.jpg" title={biz ? "수거 관리" : "수거 목록"} sub={biz ? "섬에서 들어온 수거를 한눈에" : "우리 섬에서 내보낸 그물 기록"} search={term} onSearch={setTerm} />
      <div className="chip-bar" role="group" aria-label="상태">
        {[["", "전체"], ...Object.entries(NAMES)].map(([v, l]) => (
          <a key={v} href={"#/list" + (v ? "/" + v : "")} aria-current={(filter || "") === v ? "true" : undefined}>
            {l}
          </a>
        ))}
      </div>
      <SectionHead title={`최근 수거 ${rows.length}`} {...(biz ? {} : { more: { href: "#/new", label: "새로 신청" } })} />
      {rows.length ? (
        <section className="card">
          <Table cols={["그물", "톤·n", "출발·n", "상태"]} className="t-list">
            {rows.map((r) => (
              <a key={r.id} className="trow" href={`#/s/${encodeURIComponent(r.id)}`}>
                <span>
                  <b>{r.kind}</b>
                  <small>
                    {r.material} · {r.facility}
                  </small>
                </span>
                <span className="n">{amt(r.weight)}</span>
                <span className="n">
                  {short(r.departure)}
                  <small>{r.status === "settled" ? "도착" : dday(r.departure)}</small>
                </span>
                <span>
                  <StatusBadge r={r} />
                </span>
              </a>
            ))}
          </Table>
        </section>
      ) : (
        <Empty title="찾는 수거 없음" body="다른 상태나 검색어로 찾아볼 수 있어요" />
      )}
    </main>
  );
}

// ── 보내기 전 지킬 것 ──────────────────────────────────────────
export function RulesScreen() {
  return (
    <>
      <TopBar title="보내기 전 지킬 것" back />
      <main className="page">
        <section className="card">
          <dl className="rules">
            {RULES.map(([k, v, src]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>
                  {v}
                  <small>{src}</small>
                </dd>
              </div>
            ))}
          </dl>
        </section>
      </main>
    </>
  );
}

// ── 안내(하단 탭 마지막) ───────────────────────────────────────
export function GuideSheet({ open, close, biz }: { open: boolean; close: () => void; biz: boolean }) {
  return (
    <Sheet open={open} onClose={close} title="사용 안내">
      <ul className="t-body guide">
        <li>어민 앱 · 수거 신청, 진행 확인, 결과 확인 서명</li>
        <li>사업자 앱 · 업체 조건 고르기, 정산 입력, 참고 자료</li>
        <li>두 앱은 같은 자료를 봐요. 한쪽에서 바꾸면 다른 쪽에 보여요</li>
      </ul>
      <p className="t-caption">모든 날짜·금액은 예시 값 · 기준일 2026. 11. 27.</p>
      <details className="more">
        <summary>사진 출처</summary>
        <ul className="t-caption guide">
          {PHOTO_CREDITS.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
      </details>
      {biz ? (
        <a className="btn line" href="/gm/fisher/">
          어민 앱 열기
        </a>
      ) : (
        <a className="btn line" href="/gm/biz/">
          사업자 앱 열기
        </a>
      )}
      <button
        type="button"
        className="btn ghost"
        onClick={() => {
          void reset();
          close();
        }}
      >
        예시 자료로 초기화
      </button>
    </Sheet>
  );
}

// ── 수거 상세 ──────────────────────────────────────────────────
const tabState: { id: string | null; key: string } = { id: null, key: "flow" };
export function Detail({ id, biz }: { id: string; biz: boolean }) {
  const { online } = useStore();
  const r = find(id);
  const [tab, setTab] = useState(tabState.id === id ? tabState.key : "flow");
  useEffect(() => {
    tabState.id = id;
    tabState.key = tab;
  }, [id, tab]);
  if (!r)
    return (
      <>
        <TopBar title="수거 상세" back />
        <main className="page">
          <Empty title="찾을 수 없는 수거" />
        </main>
      </>
    );
  const checks = r.checks || [];
  const panes: [string, string, ReactNode][] = [
    ["flow", "진행", <FlowPane key="f" r={r} biz={biz} />],
    ["info", "정보", <InfoPane key="i" r={r} online={online} />],
    ...(online
      ? ([
          ["check", "확인", <CheckPane key="c" r={r} />],
          ["sale", "팔기", <Circulation key="s" r={r} biz={biz} />],
        ] as [string, string, ReactNode][])
      : []),
  ];
  const cur = panes.find(([k]) => k === tab) ?? panes[0]!;
  return (
    <>
      <TopBar title={nameOf(r)} back />
      <main className="page">
        <section className="card ohead">
          <img className="ohead-photo" src={photoOf(r)} alt={r.photo ? `${r.kind} 사진` : `${r.kind} 예시 사진`} />
          <div className="between">
            <small className="t-caption">
              {when(r.departure)} 출발 · {mat(r.material)}
            </small>
            <StatusBadge r={r} />
          </div>
          <dl className="facets">
            <div>
              <dt>무게</dt>
              <dd>
                {amt(r.weight)}
                <small>톤</small>
              </dd>
            </div>
            <div>
              <dt>출발</dt>
              <dd>{r.status === "settled" ? "도착" : dday(r.departure)}</dd>
            </div>
            <div>
              <dt>확인 항목</dt>
              <dd>
                {checks.length}
                <small>/{M.CHECKS.length}</small>
              </dd>
            </div>
          </dl>
          <Steps r={r} />
        </section>
        <div className="dtabs" role="tablist">
          {panes.map(([k, l]) => (
            <button key={k} type="button" role="tab" aria-selected={k === cur[0]} className={k === cur[0] ? "on" : ""} onClick={() => setTab(k)}>
              {l}
            </button>
          ))}
        </div>
        <div className="pane">{cur[2]}</div>
      </main>
    </>
  );
}

// 어민: 낸 돈·아낀 돈 / 사업자: 팀 이익까지
function Results({ t, biz }: { t: Totals; biz: boolean }) {
  return (
    <KV
      rows={[
        ["가져간 비율", new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 1 }).format(t.ratio) + "%"],
        ["못 가져간 양", tons(t.residual)],
        ["예전 처리비", won(t.baseline)],
        ["이번에 든 돈", won(t.cost)],
        ["아낀 돈", won(t.savings), t.savings < 0 ? "neg" : "pos"],
        ["그물마중 이용료 (포함)", won(t.fee)],
        ...(biz ? ([["팀 이익", won(t.margin), t.margin < 0 ? "neg" : "pos"]] as [string, string, string][]) : []),
      ]}
    />
  );
}
function Terms({ r, biz }: { r: Rec; biz: boolean }) {
  const q = r.choice != null ? r.quotes[r.choice] : undefined;
  if (!q) return null;
  return (
    <Group title="정한 조건">
      <KV
        rows={[
          ["보내는 방법", qName(q)],
          ["업체 조건", q.condition],
          ["가져가는 양 처리비", won(q.rate) + "/톤"],
          ["못 가져간 양 처리비", won(q.residualRate) + "/톤"],
          ["추가 작업비", won(q.extra) + "/건"],
          ["이용료", won(r.feeRate) + "/톤"],
          ...(biz
            ? ([
                ["예전 처리비", won(r.baseRate) + "/톤"],
                ["건당 팀 비용", won(r.directCost)],
              ] as [string, string][])
            : []),
        ]}
      />
    </Group>
  );
}

function FlowPane({ r, biz }: { r: Rec; biz: boolean }) {
  const { acks } = useStore();
  if (r.status === "registered") return biz ? <QuoteEditor r={r} /> : <QuoteView r={r} />;
  if (biz && r.status === "confirmed" && sailed(r))
    return (
      <>
        <SettleEditor r={r} />
        <Terms r={r} biz={biz} />
      </>
    );
  if (r.status === "confirmed")
    return (
      <>
        <Group title={sailed(r) ? "도착 후 무게 재는 중" : "배 출발 대기"}>
          <p className="t-body muted">{sailed(r) ? "무게 재기 → 업체 확인 → 정산 순서" : when(r.departure) + " 출발 · 배 못 뜨면 '정보'의 배 운항에 입력"}</p>
        </Group>
        <Terms r={r} biz={biz} />
      </>
    );
  const a = r.actual;
  const t = totals(r);
  const signed = acks[r.id];
  return (
    <>
      {a && (
        <Group title="결과">
          <KV
            rows={[
              ["잰 무게", tons(a.total)],
              ["업체가 가져간 양", tons(a.accepted)],
              ["못 가져간 이유", a.reason || "전부 가져감"],
              ["추가 작업비", won(a.extra ?? (r.choice != null ? (r.quotes[r.choice]?.extra ?? 0) : 0))],
              ["확인 번호", a.reference],
              ["업체 확인자", a.signer || "없음"],
            ]}
          />
        </Group>
      )}
      {t && (
        <Group title="돈">
          <Results t={t} biz={biz} />
        </Group>
      )}
      <Group title="결과 확인 서명" foot="업체와 집하장이 같은 결과에 각각 서명">
        {biz ? <p className={signed ? "ok-line" : "t-body muted"}>{signed ? "✓ 어민 서명 완료" : "어민 서명 기다리는 중"}</p> : <SignBox id={r.id} signed={signed} />}
      </Group>
      <Terms r={r} biz={biz} />
    </>
  );
}
function SignBox({ id, signed }: { id: string; signed: string | undefined }) {
  const [ok, setOk] = useState(false);
  if (signed)
    return <p className="ok-line">✓ 서명 완료 · {new Date(signed).toLocaleString("ko-KR", { dateStyle: "short", timeStyle: "short" })}</p>;
  return (
    <>
      <label className="choose">
        <input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} /> 무게·가져간 양·이유 확인함
      </label>
      <button
        type="button"
        className="btn"
        onClick={() => {
          if (!ok) return toast("확인 체크 필요");
          sign(id);
          toast("서명 완료");
        }}
      >
        결과 확인 서명
      </button>
    </>
  );
}

// 업체 조건 2안(어민은 보기만, 고르기는 사업자)
function QuoteView({ r }: { r: Rec }) {
  const rows = r.quotes.map((q) => {
    try {
      return [q, M.calculate(r, q, r.weight, q.expected)] as const;
    } catch {
      return [q, null] as const;
    }
  });
  const ok = rows.filter(([, t]) => t);
  const best = ok.length ? ok.reduce((a, b) => ((b[1]?.cost ?? 0) < (a[1]?.cost ?? 0) ? b : a))[0] : null;
  return (
    <Group title="업체 조건 2가지" foot="고르기는 사업자가 함">
      <p className="notice">업체 알림 마감 {when(M.noticeBy(r.departure, r.weight))}</p>
      <Table cols={["방법", "가져갈 양·n", "드는 돈·n"]} className="t-quote">
        {rows.map(([q, t]) => (
          <div key={q.label} className={"trow" + (q === best ? " best" : "")}>
            <span>
              <b>
                {qName(q)}
                {q === best ? " · 더 쌈" : ""}
              </b>
              <small>{q.condition}</small>
            </span>
            <span className="n">{amt(q.expected)}톤</span>
            <span className="n">{t ? man(t.cost).replace("+", "") : "확인 필요"}</span>
          </div>
        ))}
      </Table>
    </Group>
  );
}

// 사업자: 업체 조건 비교·확정
const num = (v: string) => (v === "" ? NaN : Number(v));
function QuoteEditor({ r }: { r: Rec }) {
  const { online } = useStore();
  const [qs, setQs] = useState(() => r.quotes.map((q) => ({ ...q, s: { expected: String(q.expected), rate: String(q.rate), residualRate: String(q.residualRate), extra: String(q.extra) } })));
  const [choice, setChoice] = useState<number | null>(null);
  const [err, setErr] = useState("");
  const read = (): Quote[] =>
    qs.map(({ s, ...q }) => ({ ...q, expected: num(s.expected), rate: num(s.rate), residualRate: num(s.residualRate), extra: num(s.extra) }));
  const quotes = read();
  const calc = quotes.map((q) => {
    try {
      return M.calculate(r, q, r.weight, q.expected);
    } catch {
      return null;
    }
  });
  const opts = quotes.map((q, i) => ({ q, t: calc[i] })).filter((o) => o.t && o.q.validUntil >= day(r.departure)).sort((a, b) => (a.t?.cost ?? 0) - (b.t?.cost ?? 0));
  const [o0, o1] = opts;
  const compare =
    opts.length !== 2 || !o0 || !o1
      ? "두 조건의 양·가격·유효 날짜 확인 필요"
      : (o1.t?.cost ?? 0) > (o0.t?.cost ?? 0)
        ? `‘${qLabel(o0.q.label)}’ ${won((o1.t?.cost ?? 0) - (o0.t?.cost ?? 0))} 더 쌈`
        : "두 조건 드는 돈 같음";
  const set = (i: number, k: string, v: string) =>
    setQs(qs.map((q, j) => (j !== i ? q : k in q.s ? { ...q, s: { ...q.s, [k]: v } } : { ...q, [k]: v })));
  const saveQuote = (confirm: boolean) => {
    try {
      if (confirm) {
        if (choice == null) throw new Error("조건 1개 선택 필요");
        if ((quotes[choice]?.validUntil ?? "") < day(r.departure)) throw new Error("조건 유효 날짜가 배 출발 전에 끝남 · 날짜 확인 필요");
      }
      save({ ...r, quotes, choice: confirm ? choice : null, status: confirm ? "confirmed" : "registered" });
      toast(confirm ? "조건 확정" : "임시 저장 완료");
    } catch (e) {
      setErr((e as Error).message || "입력 내용 확인 필요");
    }
  };
  const reply = async (i: number) => {
    const q = quotes[i];
    const s = server();
    if (!q || !s) return;
    try {
      replaceItem(await s.trade.reply(r.id, i, q));
      toast("업체 답변 저장 완료");
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  return (
    <>
      <Group title="업체 조건 비교" foot={`드는 돈에 이용료 ${won(r.feeRate)}/톤 포함 · 처음 값은 예시`}>
        <p className="notice">
          업체 알림 마감 {when(M.noticeBy(r.departure, r.weight))} ({r.weight > 1 ? "하루 전" : "4시간 전"})
        </p>
        <p className="compare">{compare}</p>
      </Group>
      {qs.map((q, i) => {
        const t = calc[i];
        return (
          <Group
            key={q.label}
            title={
              <>
                {qName(q)} {q.repliedBy && <span className="badge st-confirmed">업체 답변 받음</span>}
              </>
            }
          >
            <label className="choose">
              <input type="radio" name="choice" checked={choice === i} onChange={() => setChoice(i)} /> 이 방법 고르기
            </label>
            <label className="field">
              <span>업체 조건</span>
              <textarea rows={2} value={q.condition} onChange={(e) => set(i, "condition", e.target.value)} />
            </label>
            {(
              [
                ["가져갈 양 (톤)", "expected"],
                ["가져가는 양 처리비 (원/톤)", "rate"],
                ["못 가져간 양 처리비 (원/톤)", "residualRate"],
                ["추가 작업비 (원)", "extra"],
              ] as const
            ).map(([l, k]) => (
              <label key={k} className="field">
                <span>{l}</span>
                <input type="number" inputMode="decimal" min={0} step="any" value={q.s[k]} onChange={(e) => set(i, k, e.target.value)} />
              </label>
            ))}
            <label className="field">
              <span>조건 유효 날짜</span>
              <input type="date" value={q.validUntil} onChange={(e) => set(i, "validUntil", e.target.value)} />
            </label>
            <p className={"qtotal" + (t ? "" : " neg")}>
              {t ? (
                <>
                  드는 돈 <b>{won(t.cost)}</b> · 아낀 돈 {won(t.savings)}
                </>
              ) : (
                "양·가격 확인 필요"
              )}
            </p>
            {online && (
              <button type="button" className="btn ghost sm" onClick={() => void reply(i)}>
                업체 답변으로 저장
              </button>
            )}
          </Group>
        );
      })}
      <Err msg={err} />
      <div className="actions">
        <button type="button" className="btn" onClick={() => saveQuote(true)}>
          이 조건으로 확정
        </button>
        <button type="button" className="btn ghost" onClick={() => saveQuote(false)}>
          임시 저장
        </button>
      </div>
    </>
  );
}

// 사업자: 결과 입력(정산) + 계량증명서 사진 읽기
function SettleEditor({ r }: { r: Rec }) {
  const { online, aiOn } = useStore();
  const q = r.choice != null ? r.quotes[r.choice] : undefined;
  const [f, setF] = useState({ total: String(r.weight), accepted: String(q?.expected ?? ""), extra: String(q?.extra ?? ""), reference: "", signer: "", reason: "" });
  const [agree, setAgree] = useState(false);
  const [err, setErr] = useState("");
  const [scan, setScan] = useState<ScanResult | null>(null);
  const [scanMsg, setScanMsg] = useState("");
  if (!q) return null;
  const a = { total: num(f.total), accepted: num(f.accepted), extra: num(f.extra), reference: f.reference.trim(), signer: f.signer.trim(), reason: f.reason.trim() };
  let t: Totals | null = null;
  try {
    t = M.calculate(r, q, a.total, a.accepted, a.extra);
  } catch {
    t = null;
  }
  const settle = () => {
    try {
      if (a.accepted < a.total && !a.reason) throw new Error("못 가져간 이유 입력 필요");
      save({ ...r, status: "settled", actual: a });
      toast("정산 확정");
    } catch (e) {
      setErr((e as Error).message || "입력 내용 확인 필요");
    }
  };
  const runScan = async (file: File) => {
    const s = server();
    if (!s) return;
    setScan(null);
    setScanMsg("계량증명서 읽는 중");
    try {
      setScan(await s.ai.scan(r.id, await shrink(file, 1600, 0.85)));
      setScanMsg("");
    } catch (e) {
      setScanMsg((e as Error).message);
    }
  };
  const applyScan = async () => {
    const s = server();
    if (!s || !scan) return;
    try {
      const res = await s.ai.confirmScan(scan.id, {});
      setF((v) => ({ ...v, total: res.suggest.total != null ? String(res.suggest.total) : v.total, reference: res.suggest.reference || v.reference }));
      setScan(null);
      setScanMsg("계량증명서 확인 완료 · 실제 반출량과 증빙번호 채움, 인수량은 업체 검수 결과로 입력");
    } catch (e) {
      toast((e as Error).message);
    }
  };
  const sf = scan?.fields ?? {};
  const read = (k: string, unit = false) => (sf[k] != null && sf[k] !== "" ? (unit ? kg(Number(sf[k])) : String(sf[k])) : "읽지 못함");
  const input = (l: string, k: keyof typeof f, type = "number") => (
    <label className="field">
      <span>{l}</span>
      <input type={type} inputMode={type === "number" ? "decimal" : undefined} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
    </label>
  );
  return (
    <>
      {online && (
        <Group title="무게 증명서 사진으로 채우기" foot="원본과 맞춰 본 뒤에만 입력 칸에 들어감">
          {aiOn.vision ? (
            <>
              <label className="field">
                <span>무게 증명서 사진</span>
                <input type="file" accept="image/*" capture="environment" onChange={(e) => e.target.files?.[0] && void runScan(e.target.files[0])} />
              </label>
              {scanMsg && <p className="memo">{scanMsg}</p>}
              {scan && (
                <>
                  <KV
                    rows={[
                      ["증명서 번호", read("cert_no")],
                      ["계량 일자", read("date")],
                      ["차량번호", read("vehicle_no")],
                      ["총중량", read("gross_kg", true)],
                      ["공차중량", read("tare_kg", true)],
                      ["실중량", read("net_kg", true)],
                    ]}
                  />
                  <ul className="checklist">
                    {scan.checks.map((c) => (
                      <li key={c.text}>
                        <span className={"tag " + (c.ok ? "pos" : "neg")}>{c.ok ? "맞음" : "확인 필요"}</span>
                        {c.text}
                      </li>
                    ))}
                  </ul>
                  <button type="button" className="btn ghost" onClick={() => void applyScan()}>
                    원본과 대조함, 이 값으로 채우기
                  </button>
                </>
              )}
            </>
          ) : (
            <p className="t-body muted">사진 읽기 꺼짐 · 무게 직접 입력</p>
          )}
        </Group>
      )}
      <Group title="결과 입력" foot={`${r.facility} · ${qName(q)} · 처음 값은 예상치라 실제 값으로 고쳐야 함`}>
        {input("잰 무게 (톤)", "total")}
        {input("업체가 가져간 양 (톤)", "accepted")}
        {input("추가 작업비 (원)", "extra")}
        {input("무게 증명서 번호", "reference", "text")}
        {input("업체 확인자", "signer", "text")}
        <label className="field">
          <span>못 가져간 이유</span>
          <textarea rows={2} maxLength={350} value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} />
        </label>
        <label className="choose">
          <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} /> 무게표를 집하장·업체와 맞춰 봄
        </label>
      </Group>
      <Group title="예상 정산">{t ? <Results t={t} biz /> : <p className="t-body muted">잰 무게와 그보다 작은 가져간 양 입력 필요</p>}</Group>
      <Err msg={err} />
      <div className="actions">
        <button type="button" className="btn" disabled={!agree} onClick={settle}>
          정산 확정
        </button>
      </div>
    </>
  );
}

// 정보: 수거 정보 + 보내기 전 확인 + 배 운항
function InfoPane({ r, online }: { r: Rec; online: boolean }) {
  const checks = r.checks || [];
  const rt = r.route;
  return (
    <>
      <Group title="수거 정보">
        <KV
          rows={[
            ["출발", when(r.departure)],
            ["그물 · 재질", `${r.kind} · ${mat(r.material)}`],
            ["담는 방법", M.packLabel(r)],
            ...(rt
              ? ([
                  ["운반 배", `${rt.mode}${rt.vessel ? " · " + rt.vessel : ""}`],
                  ["배 상태", `${ROUTE[rt.status || "예정"] ?? rt.status}${rt.reason ? " · " + rt.reason : ""}`, ["결항", "연기"].includes(rt.status ?? "") ? "neg" : ""],
                ] as [string, string, string?][])
              : []),
            ["받는 업체", r.facility],
            ["업체 알림 마감", `${when(M.noticeBy(r.departure, r.weight))} (${r.weight > 1 ? "하루 전" : "4시간 전"})`],
            ["보내기 전 확인", `${checks.length}/${M.CHECKS.length}`, checks.length < M.CHECKS.length ? "neg" : ""],
          ]}
        />
        <ul className="checks">
          {M.CHECKS.map((c) => (
            <li key={c} className={checks.includes(c) ? "ok" : ""}>
              {checks.includes(c) ? "✓" : "✕"} {CHECK[c] || c}
            </li>
          ))}
        </ul>
        {r.note && <p className="memo">메모 · {r.note}</p>}
      </Group>
      {online && r.status !== "settled" && <RouteEdit r={r} />}
    </>
  );
}
function RouteEdit({ r }: { r: Rec }) {
  const [st, setSt] = useState(r.route?.status || "예정");
  const [date, setDate] = useState("");
  const [reason, setReason] = useState(r.route?.reason || "");
  const saveRoute = async () => {
    const s = server();
    if (!s) return;
    const body: Record<string, string | null> = { status: st, reason: reason.trim() || null };
    if (st === "연기") body.delayedTo = date;
    try {
      replaceItem(await s.trade.route(r.id, body));
      toast(st === "연기" ? "출발 날짜 미룸" : "배 상태 저장");
    } catch (e) {
      toast((e as Error).message);
    }
  };
  return (
    <Group title="배 운항" foot="날짜를 미뤄 업체 조건 기한이 지나면 조건 다시 협의">
      <label className="field">
        <span>배 상태</span>
        <select value={st} onChange={(e) => setSt(e.target.value)}>
          {M.ROUTE_STATUS.map((o) => (
            <option key={o} value={o}>
              {ROUTE[o]}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>미룬 출발 날짜</span>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </label>
      <label className="field">
        <span>이유</span>
        <input type="text" maxLength={60} placeholder="예: 날씨 나쁨" value={reason} onChange={(e) => setReason(e.target.value)} />
      </label>
      <button type="button" className="btn ghost sm" onClick={() => void saveRoute()}>
        저장
      </button>
    </Group>
  );
}

// 확인: 법·현장 점검(AI) + 법 질문 + 필요한 서류
const checkCache: Record<string, { items: CheckItem[] }> = {};
const docsCache: Record<string, { docs: Doc[] }> = {};
const OK: Record<string, [string, string]> = { true: ["pos", "됨"], false: ["neg", "확인 필요"], null: ["", "참고"] };
function FactList({ facts }: { facts: Fact[] }) {
  return (
    <ul className="facts">
      {facts.map((f, i) => (
        <li key={i}>
          {f.headline && <b>{f.headline} </b>}
          {f.text}
          {f.detail && (
            <details>
              <summary>조문 보기</summary>
              <p>{f.detail}</p>
            </details>
          )}
        </li>
      ))}
    </ul>
  );
}
function CheckItems({ list }: { list: CheckItem[] }) {
  return (
    <ul className="checklist">
      {list.map((i) => {
        const [cls, l] = OK[String(i.ok)] ?? ["", "참고"];
        return (
          <li key={i.text}>
            <span className={"tag " + cls}>{l}</span>
            {i.text}
            {i.law.length > 0 && <small>법 {i.law.join(", ")}</small>}
          </li>
        );
      })}
    </ul>
  );
}
function CheckPane({ r }: { r: Rec }) {
  const [c, setC] = useState(checkCache[r.id] ?? null);
  const [docs, setDocs] = useState(docsCache[r.id] ?? null);
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");
  const [ans, setAns] = useState<{ answer: string; facts: Fact[] } | null>(null);
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    const s = server();
    if (!s) return;
    if (!checkCache[r.id] && r.status !== "settled")
      s.ai
        .checklist(r.id)
        .then((v) => {
          checkCache[r.id] = v;
          setC(v);
        })
        .catch((e: Error) => setErr(e.message));
    if (!docsCache[r.id])
      s.trade
        .docs(r.id)
        .then((v) => {
          docsCache[r.id] = v;
          setDocs(v);
        })
        .catch((e: Error) => setErr(e.message));
  }, [r.id, r.status]);
  const ask = async () => {
    const s = server();
    if (!q.trim()) return toast("질문 입력 필요");
    if (!s) return;
    setAsking(true);
    try {
      setAns(await s.ai.ask(q.trim()));
    } catch (e) {
      setErr((e as Error).message);
    }
    setAsking(false);
  };
  const need = c?.items.filter((i) => i.ok === false) ?? [];
  const rest = c?.items.filter((i) => i.ok !== false) ?? [];
  return (
    <>
      {r.status !== "settled" && (
        <Group title="법·현장 확인 (AI)" foot="폐어구 법 조문 57개 안에서만 답함 · 참고용">
          {!c ? (
            <p className="t-body muted">불러오는 중</p>
          ) : (
            <>
              <p className={"sum " + (need.length ? "neg" : "pos")}>
                {need.length ? `확인 필요 ${need.length}건` : "확인 필요 없음"} <small>/ {c.items.length}건</small>
              </p>
              {need.length > 0 && <CheckItems list={need} />}
              {rest.length > 0 && (
                <details className="more">
                  <summary>나머지 {rest.length}건</summary>
                  <CheckItems list={rest} />
                </details>
              )}
            </>
          )}
          <label className="field">
            <span>법 질문</span>
            <input type="text" maxLength={300} placeholder="예: 폐그물 배로 옮길 때 허가 필요 여부" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          <button type="button" className="btn ghost sm" disabled={asking} onClick={() => void ask()}>
            {asking ? "조문 찾는 중" : "질문"}
          </button>
          {ans && (
            <>
              <p className="memo">{ans.answer}</p>
              <FactList facts={ans.facts} />
            </>
          )}
        </Group>
      )}
      <Group title="필요한 서류 (AI)" foot="아는 칸만 미리 채움 · 제출·서명은 서류 주인 몫">
        {!docs ? <p className="t-body muted">불러오는 중</p> : <DocsView r={r} docs={docs.docs} />}
      </Group>
      <Err msg={err} />
    </>
  );
}
const STATUS_TAG: Record<string, string> = { "초안 완성": "pos", "일부 채움": "", "입력 필요": "neg", "받아야 함": "", "해당 없음": "" };
function DocsView({ r, docs }: { r: Rec; docs: Doc[] }) {
  const need = docs.filter((x) => x.needed);
  const skip = docs.filter((x) => !x.needed);
  const li = (x: Doc) => (
    <li key={x.key}>
      <details className="doc">
        <summary>
          <span className={"tag " + (STATUS_TAG[x.status] ?? "")}>{x.status}</span>
          <b>{x.name}</b>
        </summary>
        <dl className="doc-body">
          <div>
            <dt>누가</dt>
            <dd>{x.owner}</dd>
          </div>
          <div>
            <dt>언제</dt>
            <dd>{x.when}</dd>
          </div>
          {x.missing.length > 0 && x.needed && (
            <div>
              <dt>직접 쓸 칸</dt>
              <dd>{x.missing.join(", ")}</dd>
            </div>
          )}
          <div>
            <dt>근거</dt>
            <dd>
              {x.basis}
              {x.note && <small>{x.note}</small>}
            </dd>
          </div>
        </dl>
        {x.needed && Object.values(x.fields).some((v) => v != null && v !== "") && (
          <button type="button" className="btn ghost sm" onClick={() => server()?.trade.openDoc(r.id, x.key).catch((e: Error) => toast(e.message))}>
            미리 채운 서류 보기
          </button>
        )}
      </details>
    </li>
  );
  return (
    <>
      <p className="sum">
        필요한 서류 {need.length}개 <small>눌러서 자세히</small>
      </p>
      <ul className="docs">{need.map(li)}</ul>
      {skip.length > 0 && (
        <details className="more">
          <summary>지금 필요 없는 서류 {skip.length}개</summary>
          <ul className="docs">{skip.map(li)}</ul>
        </details>
      )}
    </>
  );
}

// 팔기: 떼어 둔 그물 판정·등록·구매 제안·확정
const GEAR = ["폐자망", "폐어망", "폐로프", "폐통발 그물", "폐부표", "혼합 그물"];
const MATS = ["나일론", "폴리에틸렌", "폴리프로필렌", "혼합", "미확인"];
const ORIGINS = ["쓰다가 배출", "조업 중 인양", "침적 수거", "해안 수거", "모름"];
const ATTACH = ["뜸줄", "발줄", "납 봉돌", "부표", "철 틀", "금속 고리"];
const GRADE: Record<string, string> = { "판매 후보": "pos", 조건부: "", "처리 대상": "neg" };
function Circulation({ r, biz }: { r: Rec; biz: boolean }) {
  const c = r.circulation;
  const [lot, setLot] = useState({ kind: "폐자망", material: "나일론", weight: "", origin: "쓰다가 배출", separated: true, intact: true, deposit: false, attachments: [] as string[] });
  const [judge, setJudge] = useState<Judge | null>(null);
  const [msg, setMsg] = useState("");
  const body = () => ({ ...lot, weight: Number(lot.weight) });
  const check = async () => {
    const s = server();
    if (!s) return;
    setMsg("AI가 판정하는 중");
    try {
      setJudge(await s.trade.checkLot(r.id, body()));
      setMsg("");
    } catch (e) {
      setMsg((e as Error).message);
    }
  };
  const add = async () => {
    const s = server();
    if (!s) return;
    try {
      replaceItem(await s.trade.addLot(r.id, body()));
      toast("팔기 등록 완료");
      setJudge(null);
    } catch (e) {
      setMsg((e as Error).message);
    }
  };
  const sel = (l: string, k: "kind" | "material" | "origin", list: string[]) => (
    <label className="field">
      <span>{l}</span>
      <select value={lot[k]} onChange={(e) => setLot({ ...lot, [k]: e.target.value })}>
        {list.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </label>
  );
  return (
    <Group title="그물 팔기" foot="준비비·수수료율은 예시 값 · 사는 값은 업체 제안만 사용">
      {c?.setAside ? (
        <KV
          rows={[
            ["따로 떼어 둔 양", `${c.setAside}톤`],
            ["처리로 보낼 양", `${c.processTons ?? 0}톤`],
          ]}
        />
      ) : null}
      {c?.lots ? (
        <KV
          rows={[
            ["판 양", `${c.tons}톤 · ${won(c.revenue)}`],
            ["집하장에 남은 돈", won(c.siteGain), c.siteGain >= 0 ? "pos" : "neg"],
            ["그물마중 수수료", won(c.teamFee)],
          ]}
        />
      ) : null}
      {r.sales?.length ? (
        <ul className="lots">
          {r.sales.map((s) => (
            <LotView key={s.id} r={r} s={s} biz={biz} />
          ))}
        </ul>
      ) : (
        <p className="t-body muted">파는 그물 없음 · 종류별로 떼어 둔 그물·로프는 판매 가능</p>
      )}
      <details className="more">
        <summary>따로 떼어 둔 그물 팔기</summary>
        <div className="form">
          {sel("어구 종류", "kind", GEAR)}
          {sel("재질", "material", MATS)}
          <label className="field">
            <span>무게 (톤)</span>
            <input type="number" inputMode="decimal" placeholder="예: 1" value={lot.weight} onChange={(e) => setLot({ ...lot, weight: e.target.value })} />
          </label>
          {sel("나온 곳", "origin", ORIGINS)}
          {(
            [
              ["separated", "다른 그물과 따로 둠"],
              ["intact", "자르지 않음"],
              ["deposit", "보증금 표시 있음"],
            ] as const
          ).map(([k, l]) => (
            <label key={k} className="choose">
              <input type="checkbox" checked={lot[k]} onChange={(e) => setLot({ ...lot, [k]: e.target.checked })} /> {l}
            </label>
          ))}
          <p className="t-caption">아직 붙어 있는 것</p>
          <div className="chips wrap">
            {ATTACH.map((a) => (
              <button
                key={a}
                type="button"
                className="chip"
                aria-pressed={lot.attachments.includes(a)}
                onClick={() => setLot({ ...lot, attachments: lot.attachments.includes(a) ? lot.attachments.filter((x) => x !== a) : [...lot.attachments, a] })}
              >
                {a}
              </button>
            ))}
          </div>
          <div className="actions row2">
            <button type="button" className="btn ghost" onClick={() => void check()}>
              팔 수 있는지 보기
            </button>
            <button type="button" className="btn" onClick={() => void add()}>
              팔기 등록
            </button>
          </div>
          {msg && <p className="memo">{msg}</p>}
          {judge && (
            <div className="judge">
              <p className={"sum " + (GRADE[judge.grade] ?? "")}>판정: {judge.grade}</p>
              <ul className="checklist">
                {judge.blockers.map((b) => (
                  <li key={b}>
                    <span className="tag neg">안 됨</span>
                    {b}
                  </li>
                ))}
                {judge.fixes.map((f) => (
                  <li key={f}>
                    <span className="tag">할 일</span>
                    {f}
                  </li>
                ))}
              </ul>
              {judge.buyers.length > 0 && (
                <p className="memo">받는다고 공개한 업체: {judge.buyers.map((b) => `${b.name}(${b.region}${b.km != null ? `, ${b.km}km` : ""})`).join(", ")}</p>
              )}
            </div>
          )}
        </div>
      </details>
    </Group>
  );
}
function LotView({ r, s, biz }: { r: Rec; s: Sale; biz: boolean }) {
  const [o, setO] = useState({ buyer: "", price: "", until: M.DEMO_DATE.slice(0, 8) + "30" });
  const accept = async (offer: string) => {
    try {
      const sv = server();
      if (sv) replaceItem(await sv.trade.accept(r.id, s.id, offer));
      toast("팔기 확정");
    } catch (e) {
      toast((e as Error).message);
    }
  };
  const offer = async () => {
    const sv = server();
    if (!sv) return;
    try {
      const body: Record<string, string | number> = { price: Number(o.price), validUntil: o.until };
      if (o.buyer.trim()) body.buyer = o.buyer.trim();
      replaceItem(await sv.trade.offer(r.id, s.id, body));
      toast("구매 제안 입력 완료");
    } catch (e) {
      toast((e as Error).message);
    }
  };
  return (
    <li className="lot-item">
      <p>
        <b>
          {s.kind} · {s.material} {s.weight}톤
        </b>{" "}
        <span className={"tag " + (GRADE[s.grade] ?? "")}>{s.grade}</span> <span className={"tag " + (s.status === "sold" ? "pos" : "")}>{s.status === "sold" ? "팔림" : "파는 중"}</span>
      </p>
      <small>
        {s.origin}
        {s.note ? ` · ${s.note}` : ""}
      </small>
      {s.fixes?.length ? <small>할 일 · {s.fixes.join(" / ")}</small> : null}
      <ul className="checklist">
        {s.offers.length ? (
          s.offers.map((x) => (
            <li key={x.id}>
              <b>{x.buyer}</b> {won(x.price)}/톤 · {x.validUntil}까지{x.condition ? ` · ${x.condition}` : ""}
              {x.money && (
                <small>
                  판 돈 {won(x.money.revenue)} + 아낀 처리비 {won(x.money.avoided)} − 준비비 {won(x.money.prep)} − 수수료 {won(x.money.teamFee)} = <strong>{won(x.money.siteGain)}</strong>
                </small>
              )}
              {s.status === "offering" && x.status === "open" ? (
                <button type="button" className="btn ghost sm" onClick={() => void accept(x.id)}>
                  이 값에 팔기
                </button>
              ) : (
                <span className={"tag " + (x.status === "accepted" ? "pos" : "")}>{x.status === "accepted" ? "팔기로 함" : x.status === "declined" ? "마감" : "받는 중"}</span>
              )}
            </li>
          ))
        ) : (
          <li className="muted">구매 제안 없음</li>
        )}
      </ul>
      {biz && s.status === "offering" && (
        <div className="form">
          <label className="field">
            <span>사려는 업체</span>
            <input type="text" maxLength={40} placeholder="업체가 직접 내면 비움" value={o.buyer} onChange={(e) => setO({ ...o, buyer: e.target.value })} />
          </label>
          <label className="field">
            <span>살 값 (원/톤)</span>
            <input type="number" placeholder="예: 200000" value={o.price} onChange={(e) => setO({ ...o, price: e.target.value })} />
          </label>
          <label className="field">
            <span>유효 날짜</span>
            <input type="date" value={o.until} onChange={(e) => setO({ ...o, until: e.target.value })} />
          </label>
          <button type="button" className="btn ghost sm" onClick={() => void offer()}>
            구매 제안 입력
          </button>
        </div>
      )}
    </li>
  );
}

// 홈 요약에 쓰는 합계
export const activeOf = (items: Rec[]) => items.filter((r) => r.status !== "settled");
export const tonsOf = (list: Rec[]) => sum(list, (r) => r.weight);
export { go };
