// 그물마중 어민 앱(어민·집하장): 홈 · 수거 목록 · 수거 신청 · 결과 확인 · 안내
// 기능은 팀원 app/app.js(어민 역할) 그대로, 화면은 그물마중 디자인(폭풍 바다의 삼지창)
import { useEffect, useRef, useState } from "react";
import { type Fact, type Rec, M, server, useStore, save, toast, start, amt, man, short, day, dday, byDate, totals, nameOf, todos, CHECK } from "../shared/store";
import { Icon, Trident, Waves, TabBar, TopBar, Toasts, Group, KV, Err, Prongs, Steps, TodoRow, Table, type Tab, useRoute, go, shrink, StatusRow, HeroCard, Metrics, SectionHead, QuickTile, photoOf } from "../shared/ui";
import { ListScreen, Detail, RulesScreen, GuideSheet, activeOf, tonsOf } from "../shared/screens";

const ONBOARD = "gm:fisher:onboarded";
export default function App() {
  const [view = "home", arg = ""] = useRoute();
  const { items, acks } = useStore();
  const [guide, setGuide] = useState(false);
  const [onboarded, setOnboarded] = useState(() => {
    try {
      return localStorage.getItem(ONBOARD) === "1";
    } catch {
      return true;
    }
  });
  useEffect(start, []);
  if (!onboarded)
    return (
      <Onboarding
        done={() => {
          try {
            localStorage.setItem(ONBOARD, "1");
          } catch {
            /* 저장 불가 */
          }
          setOnboarded(true);
        }}
      />
    );
  const unsigned = items.filter((r) => r.status === "settled" && !acks[r.id]).length;
  const TABS: Tab[] = [
    { key: "home", label: "홈", icon: "home" },
    { key: "list", label: "수거 목록", icon: "list" },
    { key: "new", label: "사진 찍고 신청", icon: "camera", center: true },
    { key: "settle", label: "결과 확인", icon: "check", count: unsigned },
    { key: "guide", label: "안내", icon: "info", sheet: true },
  ];
  const screen =
    view === "list" ? (
      <ListScreen biz={false} filter={arg} />
    ) : view === "s" ? (
      <Detail id={arg} biz={false} />
    ) : view === "new" ? (
      <Create />
    ) : view === "settle" ? (
      <Settlements />
    ) : view === "rules" ? (
      <RulesScreen />
    ) : (
      <Home onMenu={() => setGuide(true)} />
    );
  return (
    <div className="app app-fisher">
      {screen}
      <TabBar tabs={TABS} active={view === "s" ? "" : view} onSheet={() => setGuide(true)} />
      <GuideSheet open={guide} close={() => setGuide(false)} biz={false} />
      <Toasts />
    </div>
  );
}

// ── 온보딩: 그물의 이야기(삼지창 끝이 하나씩 빛남) ─────────────────────
const STORY = [
  { lit: 0, title: "바다에 남은 그물,\n이제 값이 돼요", body: "삽시도 어민이 내놓은 폐어망을\n재활용 업체가 받아 가요" },
  { lit: 1, title: "모으기\n사진 찍고 신청해요", body: "그물 사진 한 장 찍고\n종류와 무게만 고르면 돼요" },
  { lit: 2, title: "싣기\n배에 실어 보내요", body: "업체 조건은 사업자가 정하고\n배가 못 뜨면 바로 알려 드려요" },
  { lit: 3, title: "되살리기\n결과를 확인해요", body: "도착해서 잰 무게와 가져간 양을 보고\n결과 확인 서명을 해요" },
] as const;
function Onboarding({ done }: { done: () => void }) {
  const [i, setI] = useState(0);
  const s = STORY[i] ?? STORY[0];
  const last = i === STORY.length - 1;
  return (
    <div className="app app-fisher storm onboard">
      <div className="between onboard-top">
        <span className="row">
          <Trident size={22} lit={3} />
          <b>그물마중</b>
        </span>
        <button type="button" className="btn sm ghost-dark" onClick={done}>
          건너뛰기
        </button>
      </div>
      <div className="onboard-body">
        <div className="glow">
          <Trident size={96} lit={s.lit} />
        </div>
        <div className="row prong-names" aria-label="세 갈래: 모으기, 싣기, 되살리기">
          {["모으기", "싣기", "되살리기"].map((t, k) => (
            <span key={t} className={k < s.lit ? "on" : ""}>
              {t}
            </span>
          ))}
        </div>
        <h1 className="t-title pre">{s.title}</h1>
        <p className="t-body pre soft">{s.body}</p>
        <div className="row dots" aria-label={`${i + 1} / ${STORY.length}`}>
          {STORY.map((_, k) => (
            <i key={k} className={k === i ? "on" : ""} />
          ))}
        </div>
      </div>
      <Waves />
      <div className="onboard-foot">
        <button type="button" className="btn gold" onClick={() => (last ? (done(), go("/new")) : setI(i + 1))}>
          {last ? "첫 수거 신청하기" : "다음"}
        </button>
      </div>
    </div>
  );
}

// ── 홈(레퍼런스 형태): 상태 알약 · 사진 히어로 · 지표 · 빠른 메뉴 · 할 일 ─────────
function Home({ onMenu }: { onMenu: () => void }) {
  const { items, acks, warn } = useStore();
  const active = activeOf(items);
  const byDay = [...items].sort(byDate);
  const next = byDay.find((r) => r.status !== "settled" && day(r.departure) >= M.DEMO_DATE);
  const list = todos(items, acks);
  const unsigned = items.filter((r) => r.status === "settled" && !acks[r.id]).length;
  return (
    <main className="page page-home">
      <StatusRow
        title="삽시도 어촌계"
        sub="기기 저장"
        chip={
          <>
            <Icon name="anchor" size={18} /> {next ? `${dday(next.departure)} ${next.departure.slice(11, 16)}` : "배편 없음"}
          </>
        }
        onMenu={onMenu}
      />
      {warn && <p className="warn">저장 기록 일부 읽기 실패 · 예시 자료로 표시</p>}
      {next ? (
        <HeroCard photo={photoOf(next)} title={`${nameOf(next)} · ${amt(next.weight)}톤`} sub={`지금 ${list.find((t) => t.r === next)?.what ?? ""}`} cta={{ label: "자세히", href: `#/s/${encodeURIComponent(next.id)}` }}>
          <div className="hero-steps">
            <Prongs r={next} />
            <Steps r={next} />
          </div>
        </HeroCard>
      ) : (
        <HeroCard photo="/photos/gm/port.jpg" title="진행 중 수거 없음" sub="사진 한 장이면 신청할 수 있어요" cta={{ label: "신청", href: "#/new" }} />
      )}
      <Metrics
        items={[
          ["list", "진행 중", `${active.length}건`],
          ["scale", "모은 무게", `${amt(tonsOf(active))}톤`],
          ["sign", "서명 대기", `${unsigned}건`],
        ]}
      />
      <SectionHead title="빠른 메뉴" more={{ href: "#/rules", label: "지킬 것" }} />
      <div className="quick-grid">
        <QuickTile dark photo="/photos/gm/floats.jpg" icon="camera" title="사진으로 신청" sub="한 장이면 돼요" href="#/new" />
        <QuickTile icon="sign" title="결과 확인 서명" sub={unsigned ? `${unsigned}건 남았어요` : "다 했어요"} href="#/settle" count={unsigned} />
        <QuickTile icon="list" title="수거 목록" sub={`${items.length}건 기록`} href="#/list" />
        <QuickTile icon="shield" title="보내기 전 지킬 것" sub="6가지" href="#/rules" />
      </div>
      <SectionHead title={`할 일 ${list.length}`} />
      <section className="card">{list.length ? list.map((t, k) => <TodoRow key={k} t={t} />) : <p className="t-body muted">할 일 없음</p>}</section>
      <p className="t-caption center">{short(M.DEMO_DATE)} 기준 · 날짜·금액은 예시</p>
    </main>
  );
}

// ── 결과 확인: 잰 무게·가져간 양·아낀 돈·서명 ──────────────────────
function Settlements() {
  const { items, acks } = useStore();
  const rows = items.filter((r) => r.status === "settled");
  return (
    <>
      <TopBar title="결과 확인" logo />
      <main className="page">
        <section className="card">
          <Table cols={["수거", "가져간 양·n", "아낀 돈·n", "서명"]} className="t-settle">
            {rows.length ? (
              rows.map((r) => {
                const t = totals(r);
                return (
                  <a key={r.id} className="trow" href={`#/s/${encodeURIComponent(r.id)}`}>
                    <span>
                      <b>{nameOf(r)}</b>
                      <small>{r.actual?.reason || "전부 가져감"}</small>
                    </span>
                    <span className="n">
                      {amt(r.actual?.accepted ?? 0)}/{amt(r.actual?.total ?? 0)}
                      <small>{t ? Math.round(t.ratio) + "%" : ""}</small>
                    </span>
                    <span className={"n " + ((t?.savings ?? 0) < 0 ? "neg" : "")}>{t ? man(t.savings) : "—"}</span>
                    <span>{acks[r.id] ? <span className="badge st-settled">완료</span> : <span className="badge need">필요</span>}</span>
                  </a>
                );
              })
            ) : (
              <p className="t-caption pad">결과 나온 수거 없음</p>
            )}
          </Table>
        </section>
        <p className="t-caption">아낀 돈 = 예전 처리비 − 이번에 든 돈</p>
      </main>
    </>
  );
}

// ── 수거 신청(+ 말로 채우기) ──────────────────────────────────────
const KINDS = ["폐어망", "폐자망", "폐통발 그물", "혼합 그물"];
const MATS = ["모름", "나일론", "폴리에틸렌", "폴리프로필렌", "혼합"];
interface Form {
  kind: string;
  material: string;
  weight: string;
  packaging: string;
  bags: string;
  routeMode: string;
  departure: string;
  facility: string;
  note: string;
  checks: string[];
}
const KIND_HELP: Record<string, string> = {
  폐어망: "일반 그물",
  폐자망: "물고기·꽃게가 걸리는 걸그물",
  "폐통발 그물": "통발에 씌운 그물",
  "혼합 그물": "여러 가지가 섞여 있어요",
};
const MAT_HELP: Record<string, string> = { 모름: "업체가 표본으로 확인해요", 나일론: "자망에 많이 써요", 폴리에틸렌: "PE", 폴리프로필렌: "PP · 로프에 많이 써요", 혼합: "여러 재질이 섞여 있어요" };
const STEP_TITLES = ["그물 사진을 찍어 주세요", "어떤 그물이에요?", "재질은요?", "무게는 얼마쯤이에요?", "배는 언제 떠요?", "보내기 전에 확인했나요?", "이렇게 신청할게요"];
/** 수거 신청: 한 화면에 질문 하나(사진 → 종류 → 재질 → 무게·담는 방법 → 배 → 확인 → 신청) */
function Create() {
  const { items, online, aiOn } = useStore();
  const [step, setStep] = useState(0);
  const [photo, setPhoto] = useState<string | null>(null);
  const [f, setF] = useState<Form>({
    kind: "",
    material: "",
    weight: "1",
    packaging: M.PACKS[0] ?? "더미",
    bags: "",
    routeMode: M.ROUTES[0] ?? "",
    departure: M.DEMO_DATE + "T13:00",
    facility: "보령 지정 재활용업체 (가상)",
    note: "",
    checks: [],
  });
  const [err, setErr] = useState("");
  const set = (p: Partial<Form>) => setF((v) => ({ ...v, ...p }));
  const last = STEP_TITLES.length - 1;
  const canNext = [true, !!f.kind, !!f.material, Number(f.weight) > 0, !!f.departure, true, true][step];
  const weight = Number(f.weight) || 0;
  const bump = (d: number) => set({ weight: String(Math.max(0.1, Math.round((weight + d) * 10) / 10)) });
  const pick = async (file: File | undefined) => {
    if (!file) return;
    try {
      setPhoto(await shrink(file));
    } catch (e) {
      toast((e as Error).message);
    }
  };
  const submit = () => {
    try {
      const r: Rec = {
        id: M.allocateId(items),
        kind: f.kind,
        material: f.material,
        bags: f.packaging === "더미" ? 0 : Number(f.bags || 0),
        packaging: f.packaging,
        route: M.routeFor(f.routeMode),
        weight,
        departure: f.departure,
        note: f.note.trim(),
        photo,
        facility: f.facility.trim(),
        checks: f.checks,
        status: "registered",
        quotes: M.defaults(weight, f.departure.slice(0, 10)),
        choice: null,
        actual: null,
        baseRate: 300000, // 단가 가정은 사업자가 조정(시연 기본값)
        feeRate: 40000,
        directCost: 110000,
      };
      save(r);
      location.replace("#/s/" + encodeURIComponent(r.id));
      toast("수거 신청 완료");
    } catch (e) {
      setErr((e as Error).message || "입력 내용 확인 필요");
    }
  };
  const choices = (list: string[], val: string, k: "kind" | "material", help: Record<string, string>) => (
    <div className="choices">
      {list.map((o) => (
        <button key={o} type="button" className="choice" aria-pressed={val === o} onClick={() => set({ [k]: o })}>
          <span>
            {o.replace(/^폐/, "")}
            {help[o] && <small>{help[o]}</small>}
          </span>
        </button>
      ))}
    </div>
  );
  const body = [
    <div key="p" className="stack">
      <label className="photo-pick">
        {photo ? (
          <img src={photo} alt="올릴 그물" />
        ) : (
          <>
            <Icon name="camera" size={44} />
            <span className="t-body">눌러서 사진 찍기</span>
            <span className="t-caption">업체가 사진으로 그물 상태를 먼저 봐요</span>
          </>
        )}
        <input type="file" accept="image/*" capture="environment" className="sr" onChange={(e) => void pick(e.target.files?.[0])} />
      </label>
      {photo && (
        <button type="button" className="btn line" onClick={() => setPhoto(null)}>
          사진 다시 고르기
        </button>
      )}
      {online && (
        <Intake
          stt={aiOn.stt}
          fill={(v) => {
            set(v);
            setStep(last);
          }}
        />
      )}
    </div>,
    choices(KINDS, f.kind, "kind", KIND_HELP),
    choices(MATS, f.material, "material", MAT_HELP),
    <div key="w" className="stepper">
      <p className="t-num" style={{ fontSize: 56 }}>
        {amt(weight)}톤
      </p>
      <div className="row">
        {[-0.5, -0.1, 0.1, 0.5].map((d) => (
          <button key={d} type="button" className="btn ghost" onClick={() => bump(d)}>
            {d > 0 ? "+" : "−"}
            {Math.abs(d)}
          </button>
        ))}
      </div>
      <p className="t-caption">어림으로 넣어도 돼요. 정확한 무게는 도착해서 공인 저울로 재요</p>
      <div className="stack" style={{ width: "100%" }}>
        <p className="t-section">어떻게 담았어요?</p>
        <div className="chips wrap">
          {M.PACKS.map((p) => (
            <button key={p} type="button" className="chip" aria-pressed={f.packaging === p} onClick={() => set({ packaging: p })}>
              {p}
            </button>
          ))}
        </div>
        {f.packaging !== "더미" && (
          <label className="field">
            <span>자루 수</span>
            <input type="number" inputMode="numeric" min={0} value={f.bags} onChange={(e) => set({ bags: e.target.value })} />
          </label>
        )}
      </div>
    </div>,
    <div key="b" className="stack">
      <div className="choices">
        {M.ROUTES.map((o) => (
          <button key={o} type="button" className="choice" aria-pressed={f.routeMode === o} onClick={() => set({ routeMode: o })}>
            <span>{o}</span>
          </button>
        ))}
      </div>
      <label className="field">
        <span>배 출발 날짜</span>
        <input type="datetime-local" value={f.departure} onChange={(e) => set({ departure: e.target.value })} />
      </label>
      <p className="t-caption">
        업체에는 {weight > 1 ? "출발 하루 전" : "출발 4시간 전"}까지 알려야 해요
      </p>
    </div>,
    <div key="c" className="stack">
      {M.CHECKS.map((c) => (
        <button
          key={c}
          type="button"
          className="choice"
          aria-pressed={f.checks.includes(c)}
          onClick={() => set({ checks: f.checks.includes(c) ? f.checks.filter((x) => x !== c) : [...f.checks, c] })}
        >
          <span>{CHECK[c] || c}</span>
        </button>
      ))}
      <p className="t-caption">빠진 항목은 업체가 안 받거나 추가 비용을 청구해요</p>
    </div>,
    <div key="s" className="stack">
      {photo && <img className="summary-photo" src={photo} alt="올릴 그물" />}
      <section className="card flat">
        <KV
          rows={[
            ["그물", `${f.kind} · ${f.material}`],
            ["무게", `${amt(weight)}톤 · ${f.packaging === "더미" ? "더미" : `${f.packaging} ${f.bags || 0}개`}`],
            ["배", `${f.routeMode} · ${f.departure.replace("T", " ")}`],
            ["보내기 전 확인", `${f.checks.length}/${M.CHECKS.length}`, f.checks.length < M.CHECKS.length ? "neg" : ""],
          ]}
        />
      </section>
      <label className="field">
        <span>받는 업체</span>
        <input type="text" maxLength={70} value={f.facility} onChange={(e) => set({ facility: e.target.value })} />
      </label>
      <label className="field">
        <span>메모 (선택)</span>
        <textarea rows={2} maxLength={400} value={f.note} onChange={(e) => set({ note: e.target.value })} />
      </label>
      <Err msg={err} />
    </div>,
  ][step];
  return (
    <>
      <header className="topbar">
        <button type="button" className="icon-btn" aria-label={step ? "이전" : "닫기"} onClick={() => (step ? setStep(step - 1) : go("/home"))}>
          <Icon name={step ? "back" : "close"} />
        </button>
        <div className="mini-journey grow" aria-hidden="true">
          {STEP_TITLES.map((t, k) => (
            <i key={t} className={k <= step ? "done" : ""} />
          ))}
        </div>
        <span className="t-caption tnum">
          {step + 1} / {STEP_TITLES.length}
        </span>
      </header>
      <main className="page with-dock">
        <h1 className="t-title">{STEP_TITLES[step]}</h1>
        {body}
      </main>
      <div className="dock">
        {step < last ? (
          <button type="button" className="btn" disabled={!canNext} onClick={() => setStep(step + 1)}>
            {step === 0 && !photo ? "사진 없이 다음" : "다음"}
          </button>
        ) : (
          <button type="button" className="btn" onClick={submit}>
            수거 신청
          </button>
        )}
      </div>
    </>
  );
}
function Intake({ stt, fill }: { stt: boolean; fill: (v: Partial<Form>) => void }) {
  const [text, setText] = useState("");
  const [out, setOut] = useState<{ heard?: string; facts: Fact[] } | null>(null);
  const [msg, setMsg] = useState("");
  const [rec, setRec] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null);
  const mic = stt && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined";
  const run = async (body: { text?: string; audio_base64?: string; content_type?: string }) => {
    const s = server();
    if (!s) return;
    setMsg("AI가 칸을 채우는 중");
    try {
      const r = await s.ai.intake(body);
      const v = r.fields;
      const p: Partial<Form> = {};
      for (const k of ["kind", "material", "packaging", "departure"] as const) if (typeof v[k] === "string") p[k] = v[k] as string;
      for (const k of ["weight", "bags"] as const) if (v[k] != null) p[k] = String(v[k]);
      if (Array.isArray(v.checks)) p.checks = v.checks as string[];
      fill(p);
      setOut({ facts: r.facts, ...(body.audio_base64 && r.heard ? { heard: r.heard } : {}) });
      setMsg("");
      toast("채운 칸 확인 후 신청");
    } catch (e) {
      setMsg((e as Error).message);
    }
  };
  const toggle = async () => {
    if (recorder.current) return recorder.current.stop();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks: Blob[] = [];
      const m = new MediaRecorder(stream);
      recorder.current = m;
      m.ondataavailable = (e) => chunks.push(e.data);
      m.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        recorder.current = null;
        setRec(false);
        const blob = new Blob(chunks, { type: chunks[0]?.type || "audio/webm" });
        const reader = new FileReader();
        reader.onload = () => void run({ audio_base64: String(reader.result).split(",")[1] ?? "", content_type: blob.type.split(";")[0] ?? "audio/webm" });
        reader.readAsDataURL(blob);
      };
      m.start();
      setRec(true);
      setTimeout(() => recorder.current?.stop(), 30000); // 서버는 30초까지 받음
    } catch {
      toast("마이크 사용 불가 · 글로 입력");
    }
  };
  return (
    <Group title="말로 채우기" foot="못 읽은 칸은 직접 입력 · 녹음은 저장 안 함">
      <label className="field">
        <span>말하거나 적은 내용</span>
        <textarea rows={2} maxLength={300} placeholder="예: 자망 나일론 5톤 마대 12개 다음 주 월요일 오전 8시 반 출항, 로프는 다 뗐음" value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      <div className="actions row2">
        {mic && (
          <button type="button" className="btn ghost" onClick={() => void toggle()}>
            <Icon name="mic" size={20} /> {rec ? "멈추고 채우기" : "녹음"}
          </button>
        )}
        <button type="button" className="btn ghost" onClick={() => (text.trim() ? void run({ text: text.trim() }) : toast("말하거나 적은 내용 입력 필요"))}>
          글로 채우기
        </button>
      </div>
      {msg && <p className="memo">{msg}</p>}
      {out?.heard && <p className="memo">들은 말 · {out.heard}</p>}
      {out && (
        <ul className="facts">
          {out.facts.map((x, k) => (
            <li key={k}>{x.text}</li>
          ))}
        </ul>
      )}
    </Group>
  );
}
