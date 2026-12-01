// 그물마중 공통 화면 조각: 라우터, 아이콘, 하단 탭, 진행 단계, 카드·표·목록, 시트, 알림
import { useEffect, useState, type ReactNode } from "react";
import { type Rec, type Todo, NAMES, STEPS, stepOf, nameOf, amt, short, dday, useStore, setToast } from "./store";

// ── 라우터: #/화면/값 ─────────────────────────────────────────
export function useRoute(): string[] {
  const get = () => (location.hash.replace(/^#\/?/, "") || "").split("/").map(decodeURIComponent);
  const [r, setR] = useState(get);
  useEffect(() => {
    const h = () => {
      setR(get());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", h);
    return () => window.removeEventListener("hashchange", h);
  }, []);
  return r;
}
export const go = (path: string) => {
  location.hash = path;
};

// ── 아이콘(선 2px) ────────────────────────────────────────────
const PATHS: Record<string, string> = {
  home: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z",
  list: "M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01",
  plus: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8v8M8 12h8",
  check: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 12l3 3 5-6",
  won: "M4 6l3 12 5-9 5 9 3-12M3 11h18",
  map: "M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15",
  info: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5M12 8h.01",
  back: "M15 5l-7 7 7 7",
  chevron: "M9 5l7 7-7 7",
  close: "M6 6l12 12M18 6 6 18",
  mic: "M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4",
  camera: "M4 8h3l2-3h6l2 3h3v11H4zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  anchor: "M12 5a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM12 5v16M5 12H3a9 9 0 0 0 18 0h-2M8 9h8",
  scale: "M12 4v16M5 8h14M5 8l-3 7h6zM19 8l-3 7h6zM8 20h8",
  bolt: "M13 2 4 14h7l-1 8 9-12h-7z",
  dots: "M5 12h.01M12 12h.01M19 12h.01",
  sign: "M4 20h16M6 16l9.5-9.5a2.1 2.1 0 0 1 3 3L9 19H6z",
  doc: "M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6",
  shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z",
};
export function Icon({ name, size = 24 }: { name: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name] ?? ""} />
    </svg>
  );
}

// ── 틀 ───────────────────────────────────────────────────────
export interface Tab {
  key: string;
  label: string;
  icon: string;
  count?: number;
  sheet?: boolean;
  center?: boolean;
  href?: string;
}
export function TabBar({ tabs, active, onSheet }: { tabs: Tab[]; active: string; onSheet?: () => void }) {
  return (
    <nav className="tabbar" aria-label="하단 메뉴">
      {tabs.map((t) =>
        t.center ? (
          <a key={t.key} className="tab-center" href={t.href ?? "#/" + t.key} aria-label={t.label}>
            <span>
              <Icon name={t.icon} size={28} />
            </span>
          </a>
        ) : t.sheet ? (
          <button key={t.key} type="button" onClick={onSheet}>
            <Icon name={t.icon} size={24} />
            {t.label}
          </button>
        ) : (
          <a key={t.key} href={"#/" + t.key} aria-current={t.key === active ? "page" : undefined} style={{ position: "relative" }}>
            <Icon name={t.icon} size={24} />
            {t.label}
            {!!t.count && (
              <span className="tab-count" aria-label={`${t.count}건`}>
                {t.count}
              </span>
            )}
          </a>
        ),
      )}
    </nav>
  );
}
export function TopBar({ title, back, right }: { title: string; back?: boolean; right?: ReactNode }) {
  return (
    <header className="topbar">
      {back && (
        <button type="button" className="icon-btn" aria-label="뒤로" onClick={() => (history.length > 1 ? history.back() : go("/"))}>
          <Icon name="back" />
        </button>
      )}
      <h1 className="t-section">{title}</h1>
      {right}
    </header>
  );
}
export function Toasts() {
  const [msg, setMsg] = useState("");
  useEffect(() => {
    let h = 0;
    setToast((m) => {
      setMsg(m);
      clearTimeout(h);
      h = window.setTimeout(() => setMsg(""), 2200);
    });
  }, []);
  return (
    <div className={"toast" + (msg ? " on" : "")} role="status" aria-live="polite">
      {msg}
    </div>
  );
}
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="sheet-back">
      <button type="button" className="sheet-scrim" aria-label="닫기" tabIndex={-1} onClick={onClose} />
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title}>
        <span className="grab" />
        <div className="between">
          <h2 className="t-subtitle">{title}</h2>
          <button type="button" className="icon-btn" aria-label="닫기" onClick={onClose}>
            <Icon name="close" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

// ── 카드·묶음 ─────────────────────────────────────────────────
export function Card({ title, more, children, className = "" }: { title?: ReactNode; more?: string; children: ReactNode; className?: string }) {
  return (
    <section className={"card " + className}>
      {(title || more) && (
        <div className="between">
          {title && <h2 className="t-section">{title}</h2>}
          {more && (
            <a className="link" href={more}>
              전체 ›
            </a>
          )}
        </div>
      )}
      {children}
    </section>
  );
}
/** 카드 하나: 제목 · 내용 · 아래 작은 글이 모두 같은 왼쪽 선에 정렬 */
export function Group({ title, foot, children }: { title: ReactNode; foot?: ReactNode; children: ReactNode }) {
  return (
    <section className="card group">
      <h3 className="t-section">{title}</h3>
      {children}
      {foot && <p className="t-caption group-foot">{foot}</p>}
    </section>
  );
}
export function KV({ rows }: { rows: [string, ReactNode, string?][] }) {
  return (
    <dl className="kv">
      {rows.map(([k, v, cls]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd className={cls ?? ""}>{v}</dd>
        </div>
      ))}
    </dl>
  );
}
export function StatusBadge({ r }: { r: Rec }) {
  return <span className={"badge st-" + r.status}>{NAMES[r.status]}</span>;
}
export function Empty({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="card flat empty">
      <p className="t-section">{title}</p>
      {body && <p className="t-caption">{body}</p>}
      {action}
    </div>
  );
}
export function Err({ msg }: { msg: string }) {
  return msg ? (
    <p className="err" role="alert">
      {msg}
    </p>
  ) : null;
}

// ── 진행: 6단계(택배 조회식) ──────────────────────────────────
export function Steps({ r }: { r: Rec }) {
  const { acks } = useStore();
  const now = stepOf(r, acks);
  return (
    <ol className="steps">
      {STEPS.map((l, i) => (
        <li key={l} className={i < now ? "done" : i === now ? "now" : ""} aria-current={i === now ? "step" : undefined}>
          <i />
          <span>{l}</span>
        </li>
      ))}
    </ol>
  );
}
/** 진행 카드: 어떤 수거인지 · 6단계 · 지금 할 일 */
export function FlowCard({ title, r, now }: { title: string; r: Rec | undefined; now: string }) {
  return (
    <section className="card flow">
      <div className="between">
        <h2 className="t-section">{title}</h2>
        <a className="link" href="#/list">
          전체 ›
        </a>
      </div>
      {r ? (
        <a href={`#/s/${encodeURIComponent(r.id)}`} className="flow-link">
          <div className="between">
            <b className="t-subtitle">
              {nameOf(r)} · {amt(r.weight)}톤
            </b>
            <small className="t-caption">자세히 ›</small>
          </div>
          <Steps r={r} />
          <p className="flow-now">
            지금 <b>{now}</b>
          </p>
        </a>
      ) : (
        <p className="flow-now">진행 중 수거 없음</p>
      )}
    </section>
  );
}
/** 수거별 무게 막대: 모두 회색, 고른 1건만 주색 */
export function Bars({ list, pick }: { list: Rec[]; pick: Rec | undefined }) {
  const max = Math.max(1, ...list.map((r) => r.weight));
  return (
    <div className="bars">
      {list.map((r) => (
        <a key={r.id} href={`#/s/${encodeURIComponent(r.id)}`} className={r === pick ? "on" : ""} title={`${nameOf(r)} ${amt(r.weight)}톤`}>
          <em>{amt(r.weight)}</em>
          <i style={{ height: `${((r.weight / max) * 100).toFixed(0)}%` }} />
          <small>{short(r.departure)}</small>
        </a>
      ))}
    </div>
  );
}
/** ERP 작업 목록: 상태 필터(건수) · 머리 행 · 한 줄짜리 행(기한 · 작업/세부 · 대상 · 상태) */
const TONE: Record<string, [string, string]> = { neg: ["긴급", "tn-neg"], warn: ["주의", "tn-warn"], "": ["일반", "tn-none"] };
export function Worklist({ list, title = "할 일" }: { list: Todo[]; title?: string }) {
  const [f, setF] = useState<"all" | "neg" | "warn" | "">("all");
  const n = (k: string) => list.filter((t) => t.tone === k).length;
  const rows = f === "all" ? list : list.filter((t) => t.tone === f);
  const chips: ["all" | "neg" | "warn" | "", string, number][] = [
    ["all", "전체", list.length],
    ["neg", "긴급", n("neg")],
    ["warn", "주의", n("warn")],
    ["", "일반", n("")],
  ];
  return (
    <section className="card wl">
      <div className="wl-head">
        <h2 className="t-section">{title}</h2>
        <span className="wl-total tnum">{list.length}건</span>
      </div>
      <div className="wl-filter" role="group" aria-label="상태 필터">
        {chips.map(([k, l, c]) => (
          <button key={l} type="button" aria-pressed={f === k} className={f === k ? "on" : ""} onClick={() => setF(k)} disabled={!c && k !== "all"}>
            {l} <b className="tnum">{c}</b>
          </button>
        ))}
      </div>
      <div className="wl-cols" aria-hidden="true">
        <span>기한</span>
        <span>작업</span>
        <span className="r">대상</span>
      </div>
      {rows.length ? (
        rows.map((t, k) => {
          const [label, cls] = TONE[t.tone] ?? ["일반", "tn-none"];
          return (
            <a key={k} className={"wl-row " + cls} href={`#/s/${encodeURIComponent(t.r.id)}`}>
              <span className="wl-due tnum">{t.r.status === "settled" ? "서명" : dday(t.r.departure)}</span>
              <span className="wl-what">
                <b>
                  <i className={"wl-dot " + cls} aria-label={label} />
                  {t.what}
                </b>
                <small>{t.sub}</small>
              </span>
              <span className="wl-obj">
                <b className="tnum">{short(t.r.departure)}</b>
                <small>{t.r.kind}</small>
              </span>
            </a>
          );
        })
      ) : (
        <p className="t-caption wl-empty">해당 작업 없음</p>
      )}
    </section>
  );
}
/** 표: 머리 + 줄. cols의 '·n'은 숫자 칸(오른쪽 정렬) */
export function Table({ cols, className = "", children }: { cols: string[]; className?: string; children: ReactNode }) {
  return (
    <div className={"tbl " + className}>
      <div className="thead">
        {cols.map((c) => (
          <span key={c} className={c.endsWith("·n") ? "n" : ""}>
            {c.replace("·n", "")}
          </span>
        ))}
      </div>
      {children}
    </div>
  );
}

/** 사진을 긴 변 max px JPEG로 줄인다(휴대폰 원본은 수 MB). 결과는 data URL */
export const shrink = (file: File, max = 800, quality = 0.75) =>
  new Promise<string>((ok, no) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext("2d")?.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      ok(c.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => no(new Error("사진을 열 수 없음"));
    img.src = URL.createObjectURL(file);
  });

// ── 레퍼런스 형태: 상태 알약 · 사진 히어로 · 지표 줄 · 빠른 메뉴 · 사진 격자 ──────────
/** 사진이 없는 수거 기록에는 그물 종류에 맞는 예시 사진(public/photos/gm, 출처는 안내에 표시) */
const DEFAULT_PHOTOS: Record<string, string[]> = {
  폐자망: ["gillnet", "floats"],
  폐어망: ["floats", "gillnet"],
  "폐통발 그물": ["heap", "nylon"],
  "혼합 그물": ["heap", "sea"],
  폐로프: ["nylon", "heap"],
};
export const photoOf = (r: Rec) => {
  if (r.photo) return r.photo;
  const list = DEFAULT_PHOTOS[r.kind] ?? ["floats", "heap"];
  const n = [...r.id].reduce((a, c) => a + c.charCodeAt(0), 0);
  return `/photos/gm/${list[n % list.length]}.jpg`;
};
export const PHOTO_CREDITS = [
  "대천항 · Yu Nam-hae · 공공누리 1유형",
  "그물 더미 · Carla Stanley · 퍼블릭 도메인",
  "그물과 로프 · Environment Agency · OGL 3",
  "뜸줄 그물 · Bernard Spragg · CC0",
  "자망과 부표 · W.carter · CC BY-SA 4.0",
  "바다에서 건진 그물 · National Marine Sanctuaries · 퍼블릭 도메인",
];
/** 홈 머리글: 제목, 아래 한 줄(장소 · 연결 상태 · 덧붙임), 오른쪽 안내 버튼 */
export function HomeHead({ title, place, extra, onMenu }: { title: string; place: string; extra?: string | undefined; onMenu?: () => void }) {
  const { online } = useStore();
  return (
    <header className="home-head">
      <div className="stack0 grow">
        <h1 className="t-title">{title}</h1>
        <small className="t-caption">
          <i className={"dot" + (online ? " on" : "")} />
          {place} · {online ? "서버 연결됨" : "기기 저장"}
          {extra ? ` · ${extra}` : ""}
        </small>
      </div>
      {onMenu && (
        <button type="button" className="icon-btn" aria-label="안내" onClick={onMenu}>
          <Icon name="dots" />
        </button>
      )}
    </header>
  );
}
export function HeroCard({ photo, title, sub, cta, children }: { photo: string; title: string; sub: string; cta?: { label: string; href: string }; children?: ReactNode }) {
  return (
    <section className="hero">
      <div className="hero-img" style={{ backgroundImage: `url("${photo}")` }} />
      <div className="hero-body">
        <div className="stack0 grow">
          <b className="hero-title">{title}</b>
          <small>{sub}</small>
        </div>
        {cta && (
          <a className="pill" href={cta.href}>
            {cta.label} <Icon name="chevron" size={16} />
          </a>
        )}
      </div>
      {children}
    </section>
  );
}
export function Metrics({ items }: { items: [string, string, string][] }) {
  return (
    <section className="metrics">
      {items.map(([icon, label, value]) => (
        <div key={label}>
          <Icon name={icon} size={22} />
          <span className="stack0">
            <small>{label}</small>
            <b>{value}</b>
          </span>
        </div>
      ))}
    </section>
  );
}
export function SectionHead({ title, more }: { title: string; more?: { href: string; label: string } }) {
  return (
    <div className="sec-head">
      <h2>{title}</h2>
      {more && (
        <a href={more.href}>
          {more.label} <Icon name="chevron" size={14} />
        </a>
      )}
    </div>
  );
}
export function QuickTile({ icon, title, sub, href, dark, photo }: { icon: string; title: string; sub: string; href: string; dark?: boolean; photo?: string }) {
  return (
    <a className={"quick" + (dark ? " dark" : "")} href={href} style={dark && photo ? { backgroundImage: `linear-gradient(180deg, rgb(36 70 90 / 45%), rgb(30 58 76 / 88%)), url("${photo}")` } : undefined}>
      <div className="quick-top">
        <span className="quick-ic">
          <Icon name={icon} size={22} />
        </span>
        <span className="stack0">
          <b>{title}</b>
          {dark && <small>{sub}</small>}
        </span>
      </div>
      <div className="quick-foot">
        {!dark && <small>{sub}</small>}
        <span className="quick-go">
          <Icon name="chevron" size={16} />
        </span>
      </div>
    </a>
  );
}
export function GalleryHead({ photo, title, sub, search, onSearch }: { photo: string; title: string; sub: string; search: string; onSearch: (v: string) => void }) {
  const [open, setOpen] = useState(!!search);
  return (
    <section className="gallery-head" style={{ backgroundImage: `linear-gradient(180deg, transparent 35%, rgb(243 247 249 / 96%) 100%), url("${photo}")` }}>
      <div className="gallery-title">
        <span className="stack0 grow">
          <b>{title}</b>
          <small>{sub}</small>
        </span>
        <button type="button" className="search-btn" aria-label="검색" aria-expanded={open} onClick={() => setOpen(!open)}>
          <Icon name="search" size={22} />
        </button>
      </div>
      {open && (
        <label className="gallery-search">
          <span className="sr">검색</span>
          <input type="search" placeholder="그물 종류, 날짜(11.27) 검색" value={search} onChange={(e) => onSearch(e.target.value)} />
        </label>
      )}
    </section>
  );
}
