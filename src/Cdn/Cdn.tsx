// CDN: ① 서울 → 미국 원본 왕복이라 느림 → ② 세계 곳곳에 엣지(복사본) → ③ 가까운 서울 엣지에서 응답 → ④ 엣지에 없으면 원본에서 한 번 가져옴 → ⑤ 빨라짐
// 장면 시각(T)은 초 단위. 녹음 길이에 맞춰 여기 숫자만 바꾸면 된다.
import React from 'react';
import { C, FONT, MONO } from '../theme';
import { FPS, Line, Metric, NodeBox, PopText, Pt, Reel, ServerRack, Trip, Trips, UserIcon, emitTimes, makePhases, placeVoice, sec, useSceneFrame } from '../kit';

/** 직접 녹음(content/cdn/voice-raw.m4a)의 문장 길이 → 문장 시작 시각이 곧 장면 시각 */
export const VOICE = placeVoice('cd', [4.1, 3.63, 3.25, 2.97, 3.13, 1.68], 70);
const S = VOICE.starts;
export const T = { cdnOn: S[1], edge: S[2], miss: S[3], result: S[4], end: VOICE.seconds };
export const DURATION = sec(T.end);

const PHASES = makePhases(
  [
    { at: 0, text: '서울 → 미국 원본 서버까지 왕복해요', tone: 'red' },
    { at: T.cdnOn, text: '세계 곳곳의 엣지에 복사본을 둬요', tone: 'teal' },
    { at: T.edge, text: '가장 가까운 서울 엣지에서 받아요', tone: 'teal', rule: 0 },
    { at: T.miss, text: '엣지에 없으면 원본에서 한 번만 가져와요', tone: 'amber', rule: 1 },
    { at: T.result, text: '거리가 짧아지니 로딩이 빨라져요', tone: 'teal' },
  ],
  T.end,
);

// ---- 배치 ----
const ORIGIN = { x: 790, top: 470 };
const ORIGIN_PT: Pt = [ORIGIN.x, ORIGIN.top + 150];
const USER_X = [170, 320, 470];
const USER_Y = 1230;
const SEOUL = { x: 320, y: 1010, w: 330, h: 150 };
const OTHER = [
  { x: 270, y: 640, name: '런던 엣지' },
  { x: 760, y: 1020, name: '도쿄 엣지' },
];
const FILES = ['cat.jpg', 'logo.png', 'app.css'];
const NEW_FILE = 'new.mp4';

const FAR = 40; // 서울 ↔ 미국 한 번 이동 프레임
const NEAR = 10; // 사용자 ↔ 서울 엣지
const COPY = 36; // 원본 → 엣지 복사

// ---- 시뮬레이션 ----
type Req = { trip: Trip; kind: 'origin' | 'hit' | 'miss'; atEdge: number; done: number; ms: number; km: number };
const EDGE_READY = sec(T.cdnOn) + COPY;

function build() {
  const times = emitTimes(-FAR * 2, DURATION, () => 3);
  const reqs: Req[] = [];
  let newFileAt = Infinity; // 새 파일이 엣지에 들어온 프레임
  times.forEach((emit, id) => {
    const ux = USER_X[(id * 2 + Math.floor(id / 3)) % 3];
    const u: Pt = [ux, USER_Y - 50];
    const edgeTop: Pt = [SEOUL.x, SEOUL.y + SEOUL.h / 2];
    if (emit < EDGE_READY) {
      const trip: Trip = { id, emit, pts: [u, ORIGIN_PT, u], legs: [FAR, FAR], colors: [C.orange, C.green], end: 'pop' };
      reqs.push({ trip, kind: 'origin', atEdge: -1, done: emit + FAR * 2, ms: 280, km: 10000 });
      return;
    }
    // 새 파일을 처음 찾는 요청 하나만 MISS (그 전엔 엣지에 없음). 나머지는 엣지에 있는 파일이라 HIT.
    const isMiss = emit >= sec(T.miss + 0.3) && newFileAt === Infinity;
    if (isMiss) {
      const trip: Trip = {
        id,
        emit,
        pts: [u, edgeTop, ORIGIN_PT, edgeTop, u],
        legs: [NEAR, FAR, FAR, NEAR],
        colors: [C.orange, C.amber, C.teal, C.green],
        end: 'pop',
      };
      newFileAt = emit + NEAR + FAR * 2;
      reqs.push({ trip, kind: 'miss', atEdge: emit + NEAR, done: emit + NEAR * 2 + FAR * 2, ms: 300, km: 10000 });
      return;
    }
    const trip: Trip = { id, emit, pts: [u, edgeTop, u], legs: [NEAR, NEAR], colors: [C.orange, C.green], end: 'pop' };
    reqs.push({ trip, kind: 'hit', atEdge: emit + NEAR, done: emit + NEAR * 2, ms: 20, km: 20 });
  });
  return { reqs, newFileAt };
}
const { reqs: REQS, newFileAt: NEW_FILE_AT } = build();
const COPIES: Trip[] = [...OTHER.map((o) => [o.x, o.y] as Pt), [SEOUL.x + 60, SEOUL.y - SEOUL.h / 2] as Pt].flatMap((to, k) =>
  [0, 1, 2].map((j) => ({ id: `copy-${k}-${j}`, emit: sec(T.cdnOn) + j * 5, pts: [ORIGIN_PT, to], legs: [COPY], colors: [C.teal], end: 'pop' as const, r: 7 })),
);

const lastDone = (f: number) => [...REQS].reverse().find((r) => r.done <= f);

export const Cdn: React.FC<{ speed?: number }> = ({ speed = 1 }) => {
  const f = useSceneFrame(speed);
  const on = f >= sec(T.cdnOn);
  const ready = f >= EDGE_READY;
  const last = lastDone(f);
  const ms = last ? last.ms : 280;
  const km = last ? last.km : 10000;
  const originHits = REQS.filter((r) => r.kind !== 'hit').map((r) => (r.kind === 'origin' ? r.trip.emit + FAR : r.atEdge + FAR));
  const originPerSec = originHits.filter((t) => t <= f && t > f - FPS * 2).length / 2;
  const glow = on ? Math.max(0, 1 - (f - sec(T.cdnOn)) / 15) : 0;
  const hasNew = f >= NEW_FILE_AT;
  const lastEdge = [...REQS].reverse().find((r) => r.kind !== 'origin' && r.atEdge <= f && f - r.atEdge < 20);
  return (
    <Reel
      f={f}
      title="CDN"
      phases={PHASES}
      rules={['가까운 엣지에서 응답', '없을 때만 원본에 요청']}
      footer="콘텐츠를 사용자 가까이에 미리 둬요"
      metrics={
        <>
          <Metric label="로딩 시간" value={String(ms)} unit="ms" color={ms > 100 ? C.red : C.green} />
          <Metric label="이동 거리" value={km >= 1000 ? `${km / 1000}k` : String(km)} unit="km" color={km > 100 ? C.red : C.green} />
          <Metric label="원본 요청" value={originPerSec.toFixed(1)} unit="/s" color={originPerSec > 1 ? C.amber : C.teal} />
        </>
      }
    >
      {/* 대륙 구분 글자 */}
      <text x={ORIGIN.x} y={ORIGIN.top - 40} textAnchor="middle" fill={C.sub} fontFamily={MONO} fontSize={24} letterSpacing={3}>
        USA
      </text>
      <text x={70} y={USER_Y + 110} fill={C.sub} fontFamily={MONO} fontSize={24} letterSpacing={3}>
        SEOUL
      </text>

      {/* 먼 길: 사용자 ↔ 원본 */}
      <Line a={[USER_X[1], USER_Y - 50]} b={ORIGIN_PT} live={!ready} />
      {!ready && (
        <text x={(USER_X[1] + ORIGIN_PT[0]) / 2 + 40} y={(USER_Y - 50 + ORIGIN_PT[1]) / 2} fill={C.red} fontFamily={FONT} fontWeight={700} fontSize={30}>
          약 10,000km
        </text>
      )}
      {on && (
        <>
          {OTHER.map((o) => (
            <Line key={o.name} a={ORIGIN_PT} b={[o.x, o.y]} live={false} />
          ))}
          <Line a={ORIGIN_PT} b={[SEOUL.x + 60, SEOUL.y - SEOUL.h / 2]} live={false} />
          {USER_X.map((x) => (
            <Line key={x} a={[x, USER_Y - 50]} b={[SEOUL.x, SEOUL.y + SEOUL.h / 2]} live={ready} />
          ))}
          {ready && (
            <text x={SEOUL.x + SEOUL.w / 2 + 20} y={SEOUL.y + 130} fill={C.green} fontFamily={FONT} fontWeight={700} fontSize={28}>
              약 20km
            </text>
          )}
        </>
      )}

      <ServerRack x={ORIGIN.x} y={ORIGIN.top} label="원본 서버" color={C.blue} f={f} />

      {on &&
        OTHER.map((o) => <NodeBox key={o.name} x={o.x} y={o.y} w={210} h={90} title={o.name} color={C.teal} glow={glow} opacity={0.75} />)}

      {/* 서울 엣지: 들고 있는 파일 표시 */}
      {on && (
        <g>
          <NodeBox x={SEOUL.x} y={SEOUL.y} w={SEOUL.w} h={SEOUL.h} title="" color={C.teal} glow={glow} />
          <text x={SEOUL.x} y={SEOUL.y - 26} textAnchor="middle" fill={C.text} fontFamily={FONT} fontWeight={700} fontSize={32}>
            서울 엣지
          </text>
          {[...FILES, NEW_FILE].map((name, i) => {
            const have = name === NEW_FILE ? hasNew : f >= EDGE_READY;
            const x = SEOUL.x - 145 + (i % 2) * 150;
            const y = SEOUL.y + (i < 2 ? -8 : 30);
            return (
              <text key={name} x={x} y={y + 14} fill={have ? C.teal : '#3b4a63'} fontFamily={MONO} fontSize={22} fontWeight={700}>
                {have ? '■' : '□'} {name}
              </text>
            );
          })}
        </g>
      )}

      {USER_X.map((x) => (
        <UserIcon key={x} x={x} y={USER_Y} />
      ))}

      <Trips f={f} trips={[...COPIES, ...REQS.map((r) => r.trip)]} />
      {lastEdge && (
        <PopText f={f} at={lastEdge.atEdge} x={SEOUL.x + SEOUL.w / 2 + 50} y={SEOUL.y - 40} text={lastEdge.kind === 'hit' ? 'HIT' : 'MISS'} color={lastEdge.kind === 'hit' ? C.green : C.amber} />
      )}
    </Reel>
  );
};
