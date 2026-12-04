// DB 복제: ① DB 한 대가 읽기·쓰기 다 해서 과부하 → ② 복제본 생성 → ③ 쓰기는 원본, 읽기는 복제본 → ④ 원본 장애 → ⑤ 복제본 승격
// 장면 시각(T)은 초 단위. 녹음 길이에 맞춰 여기 숫자만 바꾸면 된다.
import React from 'react';
import { C, FONT, MONO, cpuColor } from '../theme';
import { DbIcon, FPS, Line, Metric, Pt, Reel, ServerRack, Trip, Trips, emitTimes, makePhases, placeVoice, sec, useSceneFrame } from '../kit';

/** 직접 녹음(content/db-replication/voice-raw.m4a)의 문장 길이 → 문장 시작 시각이 곧 장면 시각 */
export const VOICE = placeVoice('rp', [3.67, 4.35, 3.62, 1.81, 2.57, 1.71], 120);
const S = VOICE.starts;
export const T = { rep: S[1], split: S[2], fail: S[3], promote: S[4], end: VOICE.seconds };
export const DURATION = sec(T.end);

const PHASES = makePhases(
  [
    { at: 0, text: 'DB 한 대가 읽기·쓰기를 다 해요', tone: 'red' },
    { at: T.rep, text: '원본을 똑같이 복사한 복제본이 생겨요', tone: 'teal' },
    { at: T.split, text: '쓰기는 원본, 읽기는 복제본이 나눠 맡아요', tone: 'teal', rule: 0 },
    { at: T.fail, text: '원본 DB 장애!', tone: 'red' },
    { at: T.promote, text: '복제본 1이 새 원본으로 승격', tone: 'teal', rule: 1 },
  ],
  T.end,
);

// ---- 배치 ----
const APP = { x: 540, top: 450 };
const APP_OUT: Pt = [APP.x, APP.top + 150];
const DBS = [
  { x: 540, y: 770 }, // 0: 원본
  { x: 250, y: 1090 }, // 1: 복제본 1 (나중에 승격)
  { x: 830, y: 1090 }, // 2: 복제본 2
];
const dbTop = (i: number): Pt => [DBS[i].x, DBS[i].y - 22];
const dbSide = (from: number, to: number): [Pt, Pt] => [
  [DBS[from].x + (DBS[to].x > DBS[from].x ? 60 : -60), DBS[from].y + 110],
  [DBS[to].x + (DBS[to].x > DBS[from].x ? -60 : 60), DBS[to].y + 20],
];

const LEG = 22;
const CAP = 10.5; // DB 한 대가 버티는 초당 작업 수

const primaryAt = (f: number) => (f >= sec(T.promote) ? 1 : f >= sec(T.fail) ? -1 : 0); // -1: 원본 없음
const isDown = (i: number, f: number) => i === 0 && f >= sec(T.fail);

// ---- 시뮬레이션 ----
type Op = { trip: Trip; db: number; at: number; write: boolean; fail: boolean };
function build() {
  const ops: Op[] = [];
  const copies: Trip[] = [];
  const reads = emitTimes(-LEG, DURATION, () => 8, 0.2);
  const writes = emitTimes(-LEG, DURATION, () => 2, 0.7);
  reads.forEach((emit, k) => {
    const at = emit + LEG;
    const db = at < sec(T.split) ? 0 : 1 + (k % 2);
    ops.push({ trip: { id: `r${k}`, emit, pts: [APP_OUT, dbTop(db)], legs: [LEG], colors: [C.blue], end: 'pop' }, db, at, write: false, fail: false });
  });
  writes.forEach((emit, k) => {
    const at = emit + LEG;
    const p = primaryAt(at);
    const db = p === -1 ? 0 : p;
    const fail = p === -1;
    ops.push({ trip: { id: `w${k}`, emit, pts: [APP_OUT, dbTop(db)], legs: [LEG], colors: [fail ? C.red : C.orange], end: fail ? 'x' : 'pop' }, db, at, write: true, fail });
    // 복제: 원본에 쓴 내용을 다른 복제본으로 전달
    if (!fail && at >= sec(T.rep)) {
      const targets = db === 0 ? [1, 2] : [2];
      for (const to of targets) {
        const [a, b] = dbSide(db, to);
        copies.push({ id: `c${k}-${to}`, emit: at + 4, pts: [a, b], legs: [20], colors: [C.teal], r: 6 });
      }
    }
  });
  return { ops, copies };
}
const { ops: OPS, copies: COPIES } = build();

const loadOf = (i: number, f: number) => Math.min(OPS.filter((o) => o.db === i && !o.fail && o.at <= f && o.at > f - FPS).length / CAP, 0.99);
const writeFails = (f: number) => OPS.filter((o) => o.fail && o.at <= f).length;

export const Replication: React.FC<{ speed?: number }> = ({ speed = 1 }) => {
  const f = useSceneFrame(speed);
  const repOn = f >= sec(T.rep);
  const glowRep = repOn ? Math.max(0, 1 - (f - sec(T.rep)) / 15) : 0;
  const promoted = f >= sec(T.promote);
  const glowPromote = promoted ? Math.max(0, 1 - (f - sec(T.promote)) / 20) : 0;
  const prim = primaryAt(f);
  const primLoad = prim === -1 ? 0 : loadOf(prim, f);
  const readMs = f < sec(T.split) ? Math.round(30 + 400 * Math.max(0, loadOf(0, f) - 0.5) ** 2) : 24;
  const fails = writeFails(f);
  return (
    <Reel
      f={f}
      title="DB Replication"
      phases={PHASES}
      rules={['쓰기는 원본, 읽기는 복제본', '장애 시 복제본 승격']}
      footer="똑같은 DB를 여러 대, 읽기는 나누고 장애엔 대신"
      metrics={
        <>
          <Metric label="원본 부하" value={prim === -1 ? '-' : String(Math.round(primLoad * 100))} unit="%" color={prim === -1 ? C.red : cpuColor(primLoad)} />
          <Metric label="읽기 응답" value={String(readMs)} unit="ms" color={readMs > 80 ? C.red : C.green} />
          <Metric label="쓰기 실패" value={String(fails)} unit="건" color={fails > 0 ? C.red : C.green} />
        </>
      }
    >
      <ServerRack x={APP.x} y={APP.top} label="" color={C.blue} f={f} w={150} />
      <text x={APP.x + 110} y={APP.top + 70} fill={C.text} fontFamily={FONT} fontWeight={700} fontSize={28}>
        앱 서버
      </text>
      <text x={APP.x + 110} y={APP.top + 112} fontFamily={FONT} fontWeight={700} fontSize={24}>
        <tspan fill={C.orange}>● 쓰기</tspan>
        <tspan fill={C.blue} dx={16}>
          ● 읽기
        </tspan>
      </text>

      {DBS.map((_, i) => (i === 0 || repOn ? <Line key={i} a={APP_OUT} b={dbTop(i)} live={!isDown(i, f)} /> : null))}
      {repOn &&
        [
          [0, 1],
          [0, 2],
          ...(promoted ? [[1, 2]] : []),
        ].map(([a, b]) => {
          const [p, q] = dbSide(a, b);
          return <Line key={`${a}${b}`} a={p} b={q} live={false} color={C.teal} />;
        })}

      {DBS.map((d, i) => {
        if (i > 0 && !repOn) return null;
        const down = isDown(i, f);
        const isPrim = prim === i;
        const load = loadOf(i, f);
        const color = down ? C.red : cpuColor(load);
        const label = i === 0 ? '원본 DB' : promoted && i === 1 ? '새 원본 DB' : `복제본 ${i}`;
        const sub = down ? '장애' : `${isPrim ? '쓰기+' : ''}부하 ${Math.round(load * 100)}%`;
        const glow = i === 0 ? (load > 0.85 ? 0.5 + 0.4 * Math.sin(f / 3) : 0) : i === 1 && promoted ? glowPromote : glowRep;
        return (
          <g key={i}>
            <DbIcon x={d.x} y={d.y} label={label} sub={sub} color={i === 1 && promoted ? C.teal : color} down={down} glow={glow} />
            {isPrim && !down && (
              <text x={d.x} y={d.y - 46} textAnchor="middle" fill={C.amber} fontFamily={MONO} fontWeight={700} fontSize={26}>
                ★ PRIMARY
              </text>
            )}
          </g>
        );
      })}

      <Trips f={f} trips={[...COPIES, ...OPS.map((o) => o.trip)]} />
    </Reel>
  );
};
