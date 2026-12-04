// 레이트 리밋: ① 봇 하나가 요청 폭탄 → 모두 느려짐 → ② 사용자마다 초당 횟수 제한 → ③ 한도 안이면 통과 → ④ 넘으면 429 → ⑤ 다른 사용자는 다시 빨라짐
// 장면 시각(T)은 초 단위. 녹음 길이에 맞춰 여기 숫자만 바꾸면 된다.
import React from 'react';
import { C, FONT, MONO, cpuColor } from '../theme';
import { FPS, Line, Metric, NodeBox, PopText, Pt, Reel, ServerRack, Trip, Trips, UserIcon, emitTimes, makePhases, placeVoice, sec, useSceneFrame } from '../kit';

/** 직접 녹음(content/rate-limit/voice-raw.m4a)의 문장 길이 → 문장 시작 시각이 곧 장면 시각 */
export const VOICE = placeVoice('rl', [4.96, 3.19, 2.25, 3.21, 2.67, 1.78], 35);
const S = VOICE.starts;
export const T = { limitOn: S[1], pass: S[2], block: S[3], fair: S[4], end: VOICE.seconds };
export const DURATION = sec(T.end);

const PHASES = makePhases(
  [
    { at: 0, text: '봇 하나가 요청을 쏟아부어요', tone: 'red' },
    { at: T.limitOn, text: '사용자마다 1초에 5번까지만', tone: 'teal' },
    { at: T.pass, text: '한도 안이면 통과', tone: 'teal', rule: 0 },
    { at: T.block, text: '넘으면 429 에러로 잠깐 차단', tone: 'amber', rule: 1 },
    { at: T.fair, text: '다른 사용자는 다시 빨라져요', tone: 'teal' },
  ],
  T.end,
);

// ---- 배치 ----
const USERS = [
  { x: 270, name: '사용자 A', rate: 2, color: '#cbd5e1' },
  { x: 540, name: '사용자 B', rate: 2, color: '#cbd5e1' },
  { x: 810, name: '봇', rate: 22, color: C.red },
];
const USER_Y = 470;
const GATE = { x: 540, y: 850, w: 680, h: 140 };
const LANE_X = [370, 540, 710];
const SERVER_TOP = 1110;
const LIMIT = 5;
const CAP = 17; // 서버가 버티는 초당 요청

// ---- 시뮬레이션 ----
type Req = { trip: Trip; user: number; at: number; blocked: boolean; window: number; nth: number };
const windowOf = (f: number) => Math.floor((f - sec(T.limitOn)) / FPS);

function build() {
  const reqs: Req[] = [];
  const counts = new Map<string, number>();
  USERS.forEach((u, ui) => {
    emitTimes(-30, DURATION, () => u.rate, 0.3 + ui * 0.25).forEach((emit, k) => {
      const atGate = emit + 16;
      const on = atGate >= sec(T.limitOn);
      const w = windowOf(atGate);
      const key = `${ui}:${w}`;
      const nth = on ? (counts.get(key) ?? 0) + 1 : 0;
      if (on) counts.set(key, nth);
      const blocked = on && nth > LIMIT;
      const start: Pt = [u.x, USER_Y + 50];
      const lane: Pt = [LANE_X[ui], GATE.y - GATE.h / 2];
      const trip: Trip = blocked
        ? { id: `${ui}-${k}`, emit, pts: [start, lane], legs: [16], colors: [C.red], end: 'x', r: 7 }
        : {
            id: `${ui}-${k}`,
            emit,
            pts: [start, lane, [GATE.x, GATE.y + GATE.h / 2], [GATE.x, SERVER_TOP]],
            legs: [16, 6, 16],
            colors: [ui === 2 ? C.red : C.orange, ui === 2 ? C.red : C.orange, ui === 2 ? C.red : C.orange],
            end: 'pop',
            r: 7,
          };
      reqs.push({ trip, user: ui, at: atGate, blocked, window: w, nth });
    });
  });
  return reqs;
}
const REQS = build();
const SERVED = REQS.filter((r) => !r.blocked).map((r) => r.at + 22);

const load = (f: number) => Math.min(SERVED.filter((t) => t <= f && t > f - FPS).length / CAP, 0.99);
const latency = (f: number) => Math.round(30 + 1200 * Math.max(0, load(f) - 0.6) ** 2);
const blockedCount = (f: number) => REQS.filter((r) => r.blocked && r.at <= f).length;
/** 지금 1초 창에서 사용자 ui가 쓴 횟수 */
const usedNow = (ui: number, f: number) => REQS.filter((r) => r.user === ui && r.at <= f && r.window === windowOf(f) && r.at >= sec(T.limitOn)).length;

export const RateLimit: React.FC<{ speed?: number }> = ({ speed = 1 }) => {
  const f = useSceneFrame(speed);
  const on = f >= sec(T.limitOn);
  const glow = on ? Math.max(0, 1 - (f - sec(T.limitOn)) / 15) : 0;
  const l = load(f);
  const ms = latency(f);
  const blocked = blockedCount(f);
  const lastBlock = [...REQS].reverse().find((r) => r.blocked && r.at <= f && f - r.at < 18);
  return (
    <Reel
      f={f}
      title="Rate Limiting"
      phases={PHASES}
      rules={['한도 안: 통과', '한도 초과: 429']}
      footer="한 명이 독차지하지 못하게, 공평하게"
      metrics={
        <>
          <Metric label="서버 부하" value={String(Math.round(l * 100))} unit="%" color={cpuColor(l)} />
          <Metric label="A의 응답" value={String(ms)} unit="ms" color={ms > 100 ? C.red : ms > 60 ? C.amber : C.green} />
          <Metric label="차단 (429)" value={String(blocked)} unit="건" color={blocked > 0 ? C.amber : C.sub} />
        </>
      }
    >
      {USERS.map((u, ui) => (
        <g key={u.name}>
          <UserIcon x={u.x} y={USER_Y} color={u.color} label={u.name} />
          <Line a={[u.x, USER_Y + 50]} b={[LANE_X[ui], GATE.y - GATE.h / 2]} live={false} />
        </g>
      ))}
      <Line a={[GATE.x, GATE.y + GATE.h / 2]} b={[GATE.x, SERVER_TOP]} live />

      <NodeBox x={GATE.x} y={GATE.y} w={GATE.w} h={GATE.h} title={on ? '레이트 리밋' : '제한 없음'} sub={on ? `사용자당 ${LIMIT}회 / 1초` : '모든 요청 통과'} color={on ? C.teal : C.line} dashed={!on} glow={glow} />

      {/* 사용자별 이번 1초 사용량 */}
      {on &&
        USERS.map((u, ui) => {
          const used = Math.min(usedNow(ui, f), 99);
          const over = used > LIMIT;
          return (
            <text key={u.name} x={LANE_X[ui] + (ui === 1 ? 0 : ui === 0 ? -40 : 40)} y={GATE.y - GATE.h / 2 - 24} textAnchor="middle" fill={over ? C.red : C.teal} fontFamily={MONO} fontWeight={700} fontSize={26}>
              {Math.min(used, LIMIT)}/{LIMIT}
            </text>
          );
        })}

      <ServerRack x={GATE.x} y={SERVER_TOP} label="서버" color={cpuColor(l)} load={l} f={f} />

      <Trips f={f} trips={REQS.map((r) => r.trip)} />
      {lastBlock && <PopText f={f} at={lastBlock.at} x={LANE_X[2] + 130} y={GATE.y - GATE.h / 2 - 50} text="429" color={C.amber} size={40} dur={18} />}
    </Reel>
  );
};
