// 그물마중 데이터 층. 팀원 app/app.js의 저장·동기화·할 일 규칙을 그대로 옮겼다.
// 계산·검증은 저장소 루트 model.js(window.NetModel), 서버 연결은 gm-api.js(window.GmServer)를 그대로 쓴다.
import { useSyncExternalStore } from "react";

// ── 자료 모양 ────────────────────────────────────────────────
export interface Quote {
  label: string;
  condition: string;
  expected: number;
  rate: number;
  residualRate: number;
  extra: number;
  validUntil: string;
  repliedBy?: string;
}
export interface Actual {
  total: number;
  accepted: number;
  extra?: number;
  reference: string;
  signer: string;
  reason: string;
}
export interface Route {
  mode: string;
  vessel?: string;
  port?: string;
  contract?: string;
  status?: string;
  reason?: string | null;
}
export interface Money {
  revenue: number;
  avoided: number;
  prep: number;
  teamFee: number;
  siteGain: number;
}
export interface Offer {
  id: string;
  buyer: string;
  price: number;
  validUntil: string;
  condition?: string;
  status: "open" | "accepted" | "declined";
  money?: Money;
}
export interface Sale {
  id: string;
  kind: string;
  material: string;
  weight: number;
  origin: string;
  note?: string;
  grade: string;
  fixes?: string[];
  status: "offering" | "sold";
  offers: Offer[];
}
export interface Rec {
  id: string;
  kind: string;
  material: string;
  weight: number;
  bags: number;
  packaging?: string;
  route?: Route | null;
  departure: string;
  note: string;
  photo: string | null;
  facility: string;
  checks: string[];
  status: "registered" | "confirmed" | "settled";
  quotes: Quote[];
  choice: number | null;
  actual: Actual | null;
  baseRate: number;
  feeRate: number;
  directCost: number;
  sales?: Sale[];
  circulation?: { lots: number; tons: number; revenue: number; siteGain: number; teamFee: number; setAside?: number; processTons?: number } | null;
}
export interface Totals {
  baseline: number;
  cost: number;
  savings: number;
  fee: number;
  margin: number;
  residual: number;
  ratio: number;
}
interface Model {
  DEMO_DATE: string;
  CHECKS: string[];
  PACKS: string[];
  ROUTES: string[];
  ROUTE_STATUS: string[];
  packLabel(r: Rec): string;
  routeFor(mode: string): Route;
  noticeBy(departure: string, weight?: number): string;
  seed(): Rec[];
  defaults(weight: number, departure: string): Quote[];
  calculate(r: Rec, q: Quote, total: number, accepted: number, extra?: number): Totals;
  allocateId(items: Rec[]): string;
  verify(r: Rec): Rec;
}
export interface Fact {
  text: string;
  headline?: string;
  detail?: string;
}
export interface CheckItem {
  ok: boolean | null;
  text: string;
  law: string[];
}
export interface Doc {
  key: string;
  name: string;
  status: string;
  needed: boolean;
  owner: string;
  when: string;
  basis: string;
  note?: string;
  missing: string[];
  fields: Record<string, unknown>;
}
export interface Judge {
  grade: string;
  blockers: string[];
  fixes: string[];
  buyers: { name: string; region: string; km: number | null }[];
}
export interface ScanResult {
  id: string;
  fields: Record<string, string | number | null>;
  checks: { ok: boolean; text: string }[];
}
interface Server {
  start(): Promise<Rec[] | null>;
  list(): Promise<Rec[]>;
  push(old: Rec | undefined, r: Rec): Promise<Rec>;
  reset(): Promise<Rec[]>;
  ai: {
    status(): Promise<{ stt: boolean; vision: boolean }>;
    intake(body: { text?: string; audio_base64?: string; content_type?: string }): Promise<{ fields: Record<string, unknown>; facts: Fact[]; heard?: string }>;
    checklist(id: string): Promise<{ items: CheckItem[] }>;
    ask(q: string): Promise<{ answer: string; facts: Fact[] }>;
    scan(id: string, dataUrl: string): Promise<ScanResult>;
    confirmScan(id: string, body: object): Promise<{ suggest: { total?: number | null; reference?: string | null } }>;
  };
  trade: {
    checkLot(id: string, lot: object): Promise<Judge>;
    addLot(id: string, lot: object): Promise<Rec>;
    offer(id: string, lot: string, body: object): Promise<Rec>;
    accept(id: string, lot: string, offer: string): Promise<Rec>;
    reply(id: string, i: number, q: Quote): Promise<Rec>;
    route(id: string, body: object): Promise<Rec>;
    docs(id: string): Promise<{ docs: Doc[] }>;
    openDoc(id: string, key: string): Promise<void>;
  };
}
declare global {
  interface Window {
    NetModel: Model;
    GmServer?: Server;
  }
}
export const M = window.NetModel;
export const server = () => window.GmServer;

// ── 저장소(팀원 앱과 같은 키라 두 앱이 같은 자료를 본다) ─────────────
const KEY = "geumulmajung:app:v1";
const ACK = "geumulmajung:ack";
interface State {
  items: Rec[];
  online: boolean;
  aiOn: { stt: boolean; vision: boolean };
  acks: Record<string, string>;
  warn: boolean;
}
function loadLocal(): { items: Rec[]; warn: boolean } {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "null") as Rec[] | null;
    if (Array.isArray(v)) {
      v.forEach(M.verify);
      return { items: v, warn: false };
    }
    return { items: M.seed(), warn: false };
  } catch {
    return { items: M.seed(), warn: true };
  }
}
function loadAcks(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(ACK) || "{}") as Record<string, string>;
  } catch {
    return {};
  }
}
let state: State = { ...loadLocal(), online: false, aiOn: { stt: false, vision: false }, acks: loadAcks() };
const subs = new Set<() => void>();
const emit = (next: Partial<State>) => {
  state = { ...state, ...next };
  subs.forEach((f) => f());
};
export const useStore = () =>
  useSyncExternalStore(
    (f) => (subs.add(f), () => subs.delete(f)),
    () => state,
  );
export const getState = () => state;
const persist = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(state.items));
  } catch {
    /* 저장 불가 */
  }
};
// 다른 창(다른 앱)에서 바뀌면 다시 읽기(서버 모드가 아닐 때)
window.addEventListener("storage", (e) => {
  if (e.key === KEY && !state.online) emit(loadLocal());
  if (e.key === ACK) emit({ acks: loadAcks() });
});

export const find = (id: string) => state.items.find((r) => r.id === id);
export type Toast = (msg: string) => void;
let toastFn: Toast = () => {};
export const setToast = (f: Toast) => {
  toastFn = f;
};
export const toast = (m: string) => toastFn(m);

/** 화면은 바로 바꾸고 서버 저장은 뒤따른다. 서버가 거절하면 서버 기록으로 되돌린다. */
export function save(r: Rec): Rec {
  M.verify(r);
  const old = find(r.id);
  const items = old ? state.items.map((x) => (x.id === r.id ? r : x)) : [r, ...state.items];
  emit({ items });
  const s = server();
  if (state.online && s)
    s.push(old, r)
      .then((rec) => {
        emit({ items: state.items.map((x) => (x.id === r.id ? rec : x)) });
        if (rec.id !== r.id && location.hash === "#/s/" + r.id) location.replace("#/s/" + rec.id);
      })
      .catch(async (e: Error) => {
        toast("저장 실패 · " + e.message);
        try {
          emit({ items: await s.list() });
        } catch {
          /* 그대로 */
        }
      });
  else persist();
  return r;
}
export function replaceItem(rec: Rec) {
  emit({ items: state.items.map((x) => (x.id === rec.id ? rec : x)) });
}
export function sign(id: string) {
  const acks = { ...state.acks, [id]: new Date().toISOString() };
  try {
    localStorage.setItem(ACK, JSON.stringify(acks));
  } catch {
    toast("저장 불가");
    return;
  }
  emit({ acks });
}
export async function reset() {
  const s = server();
  if (state.online && s) {
    try {
      emit({ items: await s.reset() });
    } catch (e) {
      toast("초기화 실패 · " + (e as Error).message);
      return;
    }
  } else {
    emit({ items: M.seed(), warn: false });
    persist();
  }
  toast("예시 자료로 초기화 완료");
}
/** 서버에 붙으면 서버 자료로, 아니면 기기 저장소로 돈다 */
export function start() {
  const s = server();
  s?.start().then((list) => {
    if (!list) return;
    emit({ items: list, online: true });
    s.ai
      .status()
      .then((aiOn) => emit({ aiOn }))
      .catch(() => {});
    toast("서버 연결됨");
  });
}

// ── 형식·쉬운 말 ────────────────────────────────────────────
const nf = (d: number) => new Intl.NumberFormat("ko-KR", { maximumFractionDigits: d });
export const won = (v: number) => nf(0).format(v) + "원";
export const man = (v: number) => (v > 0 ? "+" : v < 0 ? "−" : "") + nf(1).format(Math.abs(v) / 10000) + "만 원";
export const tons = (v: number) => nf(3).format(v) + "톤";
export const amt = (v: number) => nf(3).format(v);
export const kg = (v: number) => nf(0).format(v) + " kg";
export const day = (d: string) => d.slice(0, 10);
export const sailed = (r: Rec) => day(r.departure) <= M.DEMO_DATE;
export const when = (d: string) => {
  const t = new Date(d.length > 10 ? d : d + "T00:00");
  return t.toLocaleDateString("ko-KR", { month: "long", day: "numeric", weekday: "short" }) + (d.length > 10 ? " " + d.slice(11, 16) : "");
};
export const short = (d: string) => +d.slice(5, 7) + "." + +d.slice(8, 10);
export const dday = (d: string) => {
  const n = Math.round((Date.parse(day(d)) - Date.parse(M.DEMO_DATE)) / 864e5);
  return n === 0 ? "오늘" : n > 0 ? n + "일 뒤" : -n + "일 지남";
};
export const sum = <T,>(list: T[], f: (x: T) => number) => list.reduce((s, x) => s + f(x), 0);
export const byDate = (a: Rec, b: Rec) => a.departure.localeCompare(b.departure);
export const NAMES: Record<Rec["status"], string> = { registered: "협의 중", confirmed: "출발 준비", settled: "완료" };
export const nameOf = (r: Rec) => `${short(r.departure)} ${r.kind}`;
export const mat = (m: string) => (m === "미확인" ? "재질 모름" : m);
const LABEL: Record<string, string> = { "현 상태 인수": "그대로 보내기", "로프 분리 후 인수": "로프 떼고 보내기" };
export const qName = (q: Quote) => LABEL[q.label] || q.label;
export const qLabel = (l: string) => LABEL[l] || l;
export const CHECK: Record<string, string> = {
  "부착 로프 분리": "로프 떼기",
  "금속 고리·추 제거": "쇠고리·추 빼기",
  "패각·진흙 등 이물 제거": "조개껍데기·진흙 털기",
  "재질 표본 사진 확보": "그물 사진 찍기",
};
export const ROUTE: Record<string, string> = { 예정: "예정대로", 결항: "배 못 뜸", 연기: "날짜 미룸", 완료: "도착" };
export const totals = (r: Rec): Totals | null => {
  try {
    const a = r.actual;
    const q = r.choice != null ? r.quotes[r.choice] : undefined;
    return a && q ? M.calculate(r, q, a.total, a.accepted, a.extra) : null;
  } catch {
    return null;
  }
};

// ── 진행 단계(택배 조회식) · 삼지창 세 갈래 ──────────────────────────
export const STEPS = ["신청", "조건 확정", "배 출발", "무게 재기", "정산", "서명"];
/** 지금 단계 번호: 0 신청 … 5 서명, 6이면 끝 */
export const stepOf = (r: Rec, acks: Record<string, string>) =>
  r.status === "registered" ? 1 : r.status === "confirmed" ? (sailed(r) ? 3 : 2) : acks[r.id] ? 6 : 5;
/** 신청·조건 = 모으기, 배·무게 = 싣기, 정산·서명 = 되살리기 */
export const prongOf = (r: Rec, acks: Record<string, string>): 1 | 2 | 3 => {
  const n = stepOf(r, acks);
  return n >= 5 ? 3 : n >= 2 ? 2 : 1;
};

// ── 할 일 ───────────────────────────────────────────────────
export type Tone = "" | "warn" | "neg";
export interface Todo {
  r: Rec;
  tone: Tone;
  what: string;
  sub: string;
}
/** 어민: 1건당 가장 급한 일 1줄 (배 못 뜸 > 확인 안 끝남 > 업체 알림 > 출발·무게 대기 > 결과 서명) */
export function todos(items: Rec[], acks: Record<string, string>): Todo[] {
  const out: Todo[] = [];
  for (const r of [...items].sort(byDate)) {
    const rt = r.route?.status ?? "";
    const done = r.checks?.length || 0;
    if (r.status === "settled") {
      if (!acks[r.id] && r.actual) out.push({ r, tone: "neg", what: "결과 확인 서명", sub: `가져간 양 ${tons(r.actual.accepted)}` });
    } else if (["결항", "연기"].includes(rt)) out.push({ r, tone: "neg", what: ROUTE[rt] ?? rt, sub: r.route?.reason || "사유 입력 필요" });
    else if (!sailed(r) && done < M.CHECKS.length) out.push({ r, tone: "warn", what: `보내기 전 확인 ${done}/${M.CHECKS.length}`, sub: "빠진 항목은 추가 비용 발생" });
    else if (r.status === "registered") out.push({ r, tone: "warn", what: "업체 조건 기다리는 중", sub: `업체 알림 마감 ${when(M.noticeBy(r.departure, r.weight))}` });
    else if (!sailed(r)) out.push({ r, tone: "", what: "배 출발 대기", sub: when(r.departure) });
    else out.push({ r, tone: "", what: "도착 후 무게 재는 중", sub: "정산은 사업자가 입력" });
    for (const l of r.sales || [])
      if (l.status === "offering" && l.offers.length) out.push({ r, tone: "warn", what: "구매 제안 왔음", sub: `${l.kind} ${l.weight}톤 · 제안 ${l.offers.length}건` });
  }
  return out;
}
/** 사업자: 조건 고르기 > 정산 입력 > 출발 대기 > 서명 대기, 구매 제안 */
export function bizTodos(items: Rec[], acks: Record<string, string>): Todo[] {
  const out: Todo[] = [];
  for (const r of [...items].sort(byDate)) {
    if (r.status === "registered") {
      const due = M.noticeBy(r.departure, r.weight);
      out.push({ r, tone: day(due) < M.DEMO_DATE ? "neg" : "warn", what: "업체 조건 고르기", sub: `업체 알림 마감 ${when(due)}` });
    } else if (r.status === "confirmed" && sailed(r)) out.push({ r, tone: "warn", what: "정산 입력", sub: "잰 무게·가져간 양 입력" });
    else if (r.status === "confirmed") out.push({ r, tone: "", what: "배 출발 대기", sub: when(r.departure) });
    else if (!acks[r.id] && r.actual) out.push({ r, tone: "", what: "어민 서명 기다리는 중", sub: `가져간 양 ${tons(r.actual.accepted)}` });
    for (const l of r.sales || [])
      if (l.status === "offering") out.push({ r, tone: "", what: "구매 제안 받는 중", sub: `${l.kind} ${l.weight}톤 · 제안 ${l.offers.length}건` });
  }
  return out;
}

// 보내기 전 지킬 것 (팀원 조사: docs/솔버톤-2027/리서치/폐어망 반출·인수 관련 서비스 비교.md)
export const RULES: [string, string, string][] = [
  ["업체 알림", "1톤 넘으면 출발 하루 전, 1톤 이하면 4시간 전", "아이슬란드 어업단체"],
  ["더러운 그물", "업체가 안 받거나 추가 비용 청구 · 받은 양은 서로 서명", "아이슬란드 어업단체"],
  ["종류별 나누기", "그물·로프 따로 담기 · 매듭·쇠붙이·부표 빼기", "영국 Odyssey"],
  ["사진 먼저", "처음 보내는 그물은 사진으로 받을 업체 먼저 확인", "미국 Net Your Problem"],
  ["보증금 표시 그물", "지정 반환 장소에 내면 보증금 돌려받음", "한국수산자원공단"],
  ["무게 재기", "도착 후 공인 저울 무게로 확정", "보령시 정화사업"],
];
