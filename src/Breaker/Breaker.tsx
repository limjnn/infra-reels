// 서킷 브레이커: ① 결제 서버가 느려져 주문 서버도 대기로 꽉 참 → ② 실패가 이어지자 회로 열림 → ③ 기다리지 않고 바로 실패 → ④ 반열림: 몇 개만 보내 확인 → ⑤ 회복되면 닫힘
// 장면 시각(T)은 초 단위. 녹음 길이에 맞춰 여기 숫자만 바꾸면 된다.
import React from 'react';
import { C, FONT, MONO } from '../theme';
import { Line, Metric, PopText, Pt, Reel, ServerRack, Trip, Trips, UserIcon, emitTimes, makePhases, placeVoice, sec, useSceneFrame } from '../kit';

/** 직접 녹음(content/circuit-breaker/voice-raw.m4a)의 문장 길이 → 문장 시작 시각이 곧 장면 시각 */
export const VOICE = placeVoice('cb', [4.58, 3.52, 3.16, 2.78, 1.8, 1.99], 60);
const S = VOICE.starts;
export const T = { open: S[1], fast: S[2], half: S[3], close: S[4], end: VOICE.seconds };
export const DURATION = sec(T.end);
const PAY_OK = sec(T.half - 0.6); // 결제 서버가 회복되는 시각

const PHASES = makePhases(
  [
    { at: 0, text: '결제가 느려지자 주문 서버도 멈춰요', tone: 'red' },
    { at: T.open, text: '실패가 계속되자 회로를 끊어요', tone: 'amber' },
    { at: T.fast, text: '기다리지 않고 바로 실패를 돌려줘요', tone: 'amber', rule: 0 },
    { at: T.half, text: '몇 개만 보내서 살아났는지 확인', tone: 'teal', rule: 1 },
    { at: T.close, text: '괜찮으면 다시 연결해요', tone: 'teal' },
  ],
  T.end,
);

type State = 'closed' | 'open' | 'half';
const stateAt = (f: number): State => (f >= sec(T.close) ? 'closed' : f >= sec(T.half) ? 'half' : f >= sec(T.open) ? 'open' : 'closed');
const STATE_TEXT: Record<State, string> = { closed: '닫힘', open: '열림', half: '반열림' };
const STATE_COLOR: Record<State, string> = { closed: C.teal, open: C.red, half: C.amber };

// ---- 배치 ----
const USER_X = [300, 540, 780];
const USER_Y = 470;
const ORDER = { x: 540, top: 600 };
const SW = { x: 540, top: 900, bottom: 990 }; // 스위치 두 단자
const PAY_TOP = 1110;
const THREADS = 8;
const P = {
  user: (x: number): Pt => [x, USER_Y + 50],
  orderTop: [ORDER.x, ORDER.top] as Pt,
  orderBottom: [ORDER.x, ORDER.top + 150] as Pt,
  swTop: [SW.x, SW.top] as Pt,
  pay: [SW.x, PAY_TOP] as Pt,
};

// ---- 시뮬레이션 ----
type Kind = 'timeout' | 'reject' | 'fast' | 'probe' | 'ok';
type Req = { trip: Trip; kind: Kind; enter: number; leave: number; ms: number; reach?: number }; // reach: 결제 서버에 닿은 프레임

function build() {
  const reqs: Req[] = [];
  const busy: number[] = []; // 주문 서버 스레드가 풀리는 프레임들
  let lastProbe = -1e9;
  emitTimes(-40, sec(T.end), () => 4).forEach((emit, id) => {
    const enter = emit + 16;
    const ux = USER_X[(id * 7 + Math.floor(id / 3)) % 3];
    const head = [P.user(ux), P.orderTop, P.orderBottom, P.swTop];
    const live = busy.filter((t) => t > enter).length;
    if (live >= THREADS) {
      reqs.push({ trip: { id, emit, pts: [P.user(ux), P.orderTop], legs: [16], colors: [C.red], end: 'x' }, kind: 'reject', enter, leave: enter, ms: 0 });
      return;
    }
    const atSwitch = enter + 6 + 12;
    const st = stateAt(atSwitch);
    const probe = st === 'half' && atSwitch - lastProbe >= 24;
    if (st === 'open' || (st === 'half' && !probe)) {
      const leave = atSwitch;
      busy.push(leave);
      reqs.push({ trip: { id, emit, pts: head, legs: [16, 6, 12], colors: [C.orange, C.orange, C.orange], end: 'x' }, kind: 'fast', enter, leave, ms: 5 });
      return;
    }
    if (probe) lastProbe = atSwitch;
    const reach = atSwitch + 12;
    const slow = reach < PAY_OK;
    const wait = slow ? 75 : 6;
    const leave = reach + wait;
    busy.push(leave);
    const color = probe ? C.amber : slow ? C.orange : C.green;
    reqs.push({
      trip: { id, emit, pts: [...head, P.pay, P.pay], legs: [16, 6, 12, 12, wait], colors: [C.orange, C.orange, color, color, slow ? C.red : C.green], end: slow ? 'x' : 'pop' },
      kind: slow ? 'timeout' : probe ? 'probe' : 'ok',
      enter,
      leave,
      ms: slow ? 2500 : 40,
      reach,
    });
  });
  return reqs;
}
const REQS = build();

/** 결제 서버 응답을 기다리며 붙잡혀 있는 주문 서버 스레드 수 */
const waiting = (f: number) => Math.min(THREADS, REQS.filter((r) => r.reach !== undefined && r.reach <= f && r.leave > f).length);
const lastMs = (f: number) => {
  const done = REQS.filter((r) => r.kind !== 'reject' && r.leave <= f && r.leave > f - 45);
  return done.length ? Math.round(done.reduce((s, r) => s + r.ms, 0) / done.length) : 2500;
};

/** 스위치 그림: 닫히면 아래 단자에 붙고, 열리면 들려 있다 */
const Switch: React.FC<{ f: number }> = ({ f }) => {
  const st = stateAt(f);
  const col = STATE_COLOR[st];
  const target = st === 'closed' ? 0 : st === 'half' ? 22 : 48;
  const prev = st === 'closed' ? (f >= sec(T.close) ? 22 : 0) : st === 'half' ? 48 : 0;
  const changed = st === 'closed' ? sec(T.close) : st === 'half' ? sec(T.half) : sec(T.open);
  const k = Math.min(1, Math.max(0, (f - changed) / 8));
  const angle = prev + (target - prev) * k;
  const len = SW.bottom - SW.top;
  const rad = (angle * Math.PI) / 180;
  const ex = SW.x + Math.sin(rad) * len;
  const ey = SW.top + Math.cos(rad) * len;
  return (
    <g>
      <rect x={SW.x - 120} y={SW.top - 40} width={240} height={len + 80} rx={20} fill={C.panel} stroke={col} strokeWidth={4} />
      <circle cx={SW.x} cy={SW.top} r={11} fill={col} />
      <circle cx={SW.x} cy={SW.bottom} r={11} fill={st === 'closed' ? col : '#334155'} />
      <line x1={SW.x} y1={SW.top} x2={ex} y2={ey} stroke={col} strokeWidth={10} strokeLinecap="round" />
      <text x={SW.x + 150} y={SW.top + 20} fill={C.text} fontFamily={FONT} fontWeight={700} fontSize={30}>
        서킷 브레이커
      </text>
      <text x={SW.x + 150} y={SW.top + 62} fill={col} fontFamily={MONO} fontWeight={700} fontSize={26}>
        {st === 'closed' ? 'CLOSED' : st === 'open' ? 'OPEN' : 'HALF-OPEN'}
      </text>
    </g>
  );
};

export const Breaker: React.FC<{ speed?: number }> = ({ speed = 1 }) => {
  const f = useSceneFrame(speed);
  const st = stateAt(f);
  const w = waiting(f);
  const ms = lastMs(f);
  const payOk = f >= PAY_OK;
  const lastFast = [...REQS].reverse().find((r) => r.kind === 'fast' && r.leave <= f && f - r.leave < 16);
  return (
    <Reel
      f={f}
      title="Circuit Breaker"
      phases={PHASES}
      rules={['열림: 바로 실패 반환', '반열림: 몇 개만 확인']}
      footer="고장 난 곳은 잠시 끊어서, 같이 멈추지 않게"
      metrics={
        <>
          <Metric label="회로 상태" value={STATE_TEXT[st]} unit="" color={STATE_COLOR[st]} />
          <Metric label="대기 스레드" value={`${w}/${THREADS}`} unit="" color={w >= THREADS ? C.red : w > 4 ? C.amber : C.green} />
          <Metric label="주문 응답" value={ms >= 1000 ? (ms / 1000).toFixed(1) : String(ms)} unit={ms >= 1000 ? 's' : 'ms'} color={ms > 500 ? C.red : C.green} />
        </>
      }
    >
      {USER_X.map((x) => (
        <g key={x}>
          <UserIcon x={x} y={USER_Y} />
          <Line a={P.user(x)} b={P.orderTop} live={false} />
        </g>
      ))}
      <Line a={P.orderBottom} b={P.swTop} live />
      <Line a={[SW.x, SW.bottom]} b={P.pay} live={st === 'closed'} />

      <ServerRack x={ORDER.x} y={ORDER.top} label="" color={w >= THREADS ? C.red : C.blue} f={f} w={150} />
      <text x={ORDER.x - 110} y={ORDER.top + 70} textAnchor="end" fill={C.text} fontFamily={FONT} fontWeight={700} fontSize={28}>
        주문 서버
      </text>
      {/* 대기 중인 스레드 칸 */}
      {Array.from({ length: THREADS }).map((_, i) => (
        <rect key={i} x={ORDER.x + 100 + (i % 4) * 44} y={ORDER.top + 40 + Math.floor(i / 4) * 44} width={34} height={34} rx={6} fill={i < w ? (w >= THREADS ? C.red : C.amber) : '#151d2b'} stroke={C.line} strokeWidth={2} />
      ))}
      <text x={ORDER.x + 100} y={ORDER.top + 152} fill={C.sub} fontFamily={MONO} fontSize={20}>
        대기 중
      </text>

      <Switch f={f} />

      <ServerRack x={SW.x} y={PAY_TOP} label="결제 서버" color={payOk ? C.green : C.red} status={payOk ? '정상' : '느림 (2.5초)'} f={f} />

      <Trips f={f} trips={REQS.map((r) => r.trip)} />
      {lastFast && <PopText f={f} at={lastFast.leave} x={SW.x - 190} y={SW.top + 30} text="바로 실패" color={C.amber} size={28} dur={16} />}
    </Reel>
  );
};
