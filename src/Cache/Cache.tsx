// 캐시: ① 매번 DB 조회로 DB 과부하 → ② 캐시 등장, 자주 쓰는 데이터 보관 → ③ 히트는 바로 응답 → ④ 미스는 DB 조회 후 저장 → ⑤ 빠르고 DB는 한가
// 장면 시각(T)은 초 단위. 녹음 길이에 맞춰 여기 숫자만 바꾸면 된다.
import React from 'react';
import { C, FONT, MONO, cpuColor } from '../theme';
import { DbIcon, FPS, Line, Metric, PopText, Pt, Reel, ServerRack, Trip, Trips, UserIcon, emitTimes, makePhases, placeVoice, sec, useSceneFrame } from '../kit';

/** 직접 녹음(content/cache/voice-raw.m4a)의 문장 길이 → 문장 시작 시각이 곧 장면 시각 */
export const VOICE = placeVoice('ca', [5.12, 4.74, 4.48, 3.27, 3.09, 1.43], 20);
const S = VOICE.starts;
export const T = { cacheOn: S[1], hit: S[2], miss: S[3], result: S[4], end: VOICE.seconds };
export const DURATION = sec(T.end);

const PHASES = makePhases(
  [
    { at: 0, text: '요청마다 DB까지 다녀와요', tone: 'red' },
    { at: T.cacheOn, text: '캐시가 자주 쓰는 데이터를 보관해요', tone: 'teal' },
    { at: T.hit, text: '캐시에 있으면 바로 응답 (HIT)', tone: 'teal', rule: 0 },
    { at: T.miss, text: '없으면 DB에서 가져와 저장 (MISS)', tone: 'amber', rule: 1 },
    { at: T.result, text: '응답은 빨라지고, DB는 한가해져요', tone: 'teal' },
  ],
  T.end,
);

// ---- 배치 ----
const USER_X = [300, 540, 780];
const USER_Y = 500;
const APP = { x: 540, top: 630 };
const CACHE = { x: 300, top: 1010, w: 380, h: 250 };
const DB = { x: 790, top: 1040 };
const SLOTS = 6;
const HOT = ['user:7', 'post:42', 'item:3', 'feed:1'];

// ---- 시뮬레이션 ----
const LEG = 16;
type Req = { trip: Trip; key: string; kind: 'db' | 'hit' | 'miss'; reach: number; fillAt: number; ms: number };

function build() {
  const times = emitTimes(-LEG * 3, DURATION, () => 7);
  const cache = new Map<string, number>(); // key → 캐시에 들어간 프레임
  const reqs: Req[] = [];
  times.forEach((emit, id) => {
    let key = HOT[id % HOT.length];
    if (emit >= sec(T.miss + 0.3) && !reqs.some((r) => r.key === 'img:99')) key = 'img:99';
    else if (emit >= sec(T.miss + 1.6) && !reqs.some((r) => r.key === 'user:15')) key = 'user:15';
    const ux = USER_X[(id * 7 + Math.floor(id / 3)) % 3];
    const head: Pt[] = [
      [ux, USER_Y + 50],
      [APP.x, APP.top],
      [APP.x, APP.top + 150],
    ];
    const atApp = emit + LEG;
    const reachMid = emit + LEG + 8 + 18;
    if (atApp < sec(T.cacheOn)) {
      const trip: Trip = { id, emit, pts: [...head, [DB.x, DB.top - 22]], legs: [LEG, 8, 18], colors: [C.orange, C.orange, C.orange], end: 'pop' };
      reqs.push({ trip, key, kind: 'db', reach: reachMid, fillAt: -1, ms: 180 });
      return;
    }
    const inCache = cache.has(key) && (cache.get(key) as number) <= reachMid;
    if (inCache) {
      const trip: Trip = { id, emit, pts: [...head, [CACHE.x, CACHE.top]], legs: [LEG, 8, 18], colors: [C.orange, C.orange, C.green], end: 'pop' };
      reqs.push({ trip, key, kind: 'hit', reach: reachMid, fillAt: -1, ms: 4 });
      return;
    }
    const right: Pt = [CACHE.x + CACHE.w / 2, CACHE.top + 110];
    const dbLeft: Pt = [DB.x - 100, CACHE.top + 110];
    const trip: Trip = {
      id,
      emit,
      pts: [...head, [CACHE.x, CACHE.top], right, dbLeft, right],
      legs: [LEG, 8, 18, 8, 16, 16],
      colors: [C.orange, C.orange, C.orange, C.amber, C.amber, C.teal],
      end: 'pop',
    };
    const fillAt = reachMid + 8 + 16 + 16;
    if (!cache.has(key) || (cache.get(key) as number) > fillAt) cache.set(key, fillAt);
    reqs.push({ trip, key, kind: 'miss', reach: reachMid, fillAt, ms: 125 });
  });
  return { reqs, cache };
}

const { reqs: REQS, cache: FILLED } = build();
const TRIPS = REQS.map((r) => r.trip);
const SLOT_KEYS = [...FILLED.entries()].sort((a, b) => a[1] - b[1]).slice(0, SLOTS);

/** 최근 1초 동안 DB에 간 요청 수 → DB 부하 */
const DB_HITS = REQS.filter((r) => r.kind !== 'hit').map((r) => (r.kind === 'db' ? r.reach : r.reach + 24));
const dbLoad = (f: number) => Math.min(DB_HITS.filter((t) => t <= f && t > f - FPS).length / 7.6, 0.99);
/** 최근 1.5초 동안 끝난 요청들의 평균 응답 시간 */
const latency = (f: number) => {
  const done = REQS.filter((r) => r.reach <= f && r.reach > f - FPS * 1.5);
  if (!done.length) return 180;
  return done.reduce((s, r) => s + r.ms, 0) / done.length;
};
const hitRate = (f: number) => {
  const seen = REQS.filter((r) => r.kind !== 'db' && r.reach <= f);
  return seen.length ? seen.filter((r) => r.kind === 'hit').length / seen.length : 0;
};

const CacheBox: React.FC<{ f: number }> = ({ f }) => {
  const on = f >= sec(T.cacheOn);
  const glow = on ? Math.max(0, 1 - (f - sec(T.cacheOn)) / 15) : 0;
  const { x, top, w, h } = CACHE;
  return (
    <g>
      <rect x={x - w / 2} y={top} width={w} height={h} rx={20} fill={C.panel} stroke={on ? C.teal : C.line} strokeWidth={4} strokeDasharray={on ? undefined : '10 8'} opacity={on ? 1 : 0.7} />
      {glow > 0 && <rect x={x - w / 2} y={top} width={w} height={h} rx={20} fill="none" stroke={C.teal} strokeWidth={14} opacity={glow * 0.6} />}
      <text x={x} y={top + 48} textAnchor="middle" fill={on ? C.text : C.sub} fontFamily={FONT} fontWeight={700} fontSize={32}>
        {on ? '캐시 (메모리)' : '캐시 없음'}
      </text>
      {on &&
        Array.from({ length: SLOTS }).map((_, i) => {
          const cx = x - w / 2 + 24 + (i % 3) * 112;
          const cy = top + 76 + Math.floor(i / 3) * 76;
          const entry = SLOT_KEYS[i];
          const filled = entry && entry[1] <= f;
          const fresh = filled && f - entry[1] < 12;
          return (
            <g key={i}>
              <rect x={cx} y={cy} width={100} height={60} rx={10} fill={filled ? '#0f2f2b' : '#151d2b'} stroke={filled ? C.teal : C.line} strokeWidth={fresh ? 5 : 2} strokeDasharray={filled ? undefined : '5 6'} />
              {filled && (
                <text x={cx + 50} y={cy + 38} textAnchor="middle" fill={C.teal} fontFamily={MONO} fontSize={20} fontWeight={700}>
                  {entry[0]}
                </text>
              )}
            </g>
          );
        })}
    </g>
  );
};

export const Cache: React.FC<{ speed?: number }> = ({ speed = 1 }) => {
  const f = useSceneFrame(speed);
  const on = f >= sec(T.cacheOn);
  const load = dbLoad(f);
  const ms = latency(f);
  const hr = hitRate(f);
  return (
    <Reel
      f={f}
      title="Cache"
      phases={PHASES}
      rules={['히트: 캐시에서 바로 응답', '미스: DB 조회 후 저장']}
      footer="자주 쓰는 데이터는 가까운 메모리에 두세요"
      metrics={
        <>
          <Metric label="응답 시간" value={String(Math.round(ms))} unit="ms" color={ms > 100 ? C.red : ms > 40 ? C.amber : C.green} />
          <Metric label="DB 부하" value={String(Math.round(load * 100))} unit="%" color={cpuColor(load)} />
          <Metric label="캐시 히트율" value={on ? String(Math.round(hr * 100)) : '-'} unit="%" color={hr > 0.7 ? C.teal : C.sub} />
        </>
      }
    >
      <text x={120} y={USER_Y - 70} fill={C.sub} fontFamily={MONO} fontSize={24} letterSpacing={3}>
        USERS
      </text>
      {USER_X.map((x) => (
        <UserIcon key={x} x={x} y={USER_Y} />
      ))}
      {USER_X.map((x) => (
        <Line key={x} a={[x, USER_Y + 50]} b={[APP.x, APP.top]} live={false} />
      ))}
      <Line a={[APP.x, APP.top + 150]} b={[DB.x, DB.top - 22]} live={!on} />
      <Line a={[APP.x, APP.top + 150]} b={[CACHE.x, CACHE.top]} live={on} />
      {on && <Line a={[CACHE.x + CACHE.w / 2, CACHE.top + 110]} b={[DB.x - 100, CACHE.top + 110]} live={false} />}
      <ServerRack x={APP.x} y={APP.top} label="앱 서버" color={C.blue} f={f} w={150} />
      <CacheBox f={f} />
      <DbIcon x={DB.x} y={DB.top} label="DB" sub={`부하 ${Math.round(load * 100)}%`} color={cpuColor(load)} w={200} h={150} glow={load > 0.85 ? 0.6 + 0.4 * Math.sin(f / 3) : 0} />
      <Trips f={f} trips={TRIPS} />
      {(() => {
        // 가장 최근에 캐시에 닿은 요청 하나만 HIT/MISS 표시 (겹치지 않게)
        const last = [...REQS].reverse().find((r) => r.kind !== 'db' && r.reach <= f && f - r.reach < 20);
        return last ? <PopText f={f} at={last.reach} x={CACHE.x + 150} y={CACHE.top - 12} text={last.kind === 'hit' ? 'HIT' : 'MISS'} color={last.kind === 'hit' ? C.green : C.amber} /> : null;
      })()}
    </Reel>
  );
};
