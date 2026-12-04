// 메시지 큐: ① 주문 폭주로 서버 과부하·유실 → ② 큐가 줄 세워 보관 → ③ 서버가 자기 속도로 꺼내 처리 → ④ 처리 중 서버 다운 → ⑤ 메시지는 큐로 돌아가 유실 없음
// 장면 시각(T)은 초 단위. 녹음 길이에 맞춰 여기 숫자만 바꾸면 된다.
import React from 'react';
import { C, FONT, MONO } from '../theme';
import { Line, Metric, Pt, Reel, ServerRack, Trip, Trips, UserIcon, emitTimes, makePhases, placeVoice, sec, useSceneFrame } from '../kit';

/** 직접 녹음(content/message-queue/voice-raw.m4a)의 문장 길이 → 문장 시작 시각이 곧 장면 시각 */
export const VOICE = placeVoice('mq', [3.81, 3.58, 3.13, 3.73, 1.92, 1.73], 95);
const S = VOICE.starts;
export const T = { queueOn: S[1], consume: S[2], crash: S[3], safe: S[4], end: VOICE.seconds };
export const DURATION = sec(T.end);
const RECOVER = sec(T.safe + 2.6);

const PHASES = makePhases(
  [
    { at: 0, text: '주문이 몰리면 서버가 못 버텨요', tone: 'red' },
    { at: T.queueOn, text: '큐가 주문을 줄 세워 보관해요', tone: 'teal', rule: 0 },
    { at: T.consume, text: '서버는 자기 속도로 하나씩 꺼내 처리', tone: 'teal', rule: 1 },
    { at: T.crash, text: '처리하던 서버 1 다운!', tone: 'red' },
    { at: T.safe, text: '메시지는 큐로 돌아가 다시 처리돼요', tone: 'teal', rule: 1 },
  ],
  T.end,
);

// ---- 배치 ----
const USER_X = [300, 540, 780];
const USER_Y = 470;
const Q = { left: 150, right: 930, y: 790, h: 90, slots: 10 };
const SLOT_W = (Q.right - Q.left - 20) / Q.slots;
const TAIL: Pt = [Q.right - 30, Q.y];
const HEAD: Pt = [Q.left + 30, Q.y + Q.h];
const WORKER_X = [340, 740];
const WORKER_TOP = 1060;
const wTop = (i: number): Pt => [WORKER_X[i], WORKER_TOP];

const LEG = 18; // 사용자 → 큐
const PICK = 12; // 큐 → 서버
const WORK = 14; // 서버 1개 처리 시간

// ---- 시뮬레이션 (프레임 단위) ----
const rate = (f: number) => (f < sec(T.queueOn + 2.8) ? 7 : 1.0); // 큐 등장 후 2.8초까지 폭주, 그다음 잔잔 (큐가 끝 무렵 비도록)
type Snap = { len: number; busy: boolean[]; down: boolean[] };

function build() {
  const trips: Trip[] = [];
  const snaps: Snap[] = [];
  const arrivals: number[] = []; // 큐/서버에 닿은 프레임
  const done: number[] = [];
  const dropped: number[] = [];
  const emits = emitTimes(-LEG, DURATION, rate);
  const qOn = sec(T.queueOn);

  const busyUntil = [0, 0];
  const holding: (number | null)[] = [null, null]; // 처리 중인 메시지 id
  const queue: number[] = [];
  const reach = new Map<number, number[]>(); // 프레임 → 큐에 들어오는 메시지 id
  const requeueAt = new Map<number, number[]>();
  const finish = new Map<number, number>(); // 메시지 id → 처리 완료 프레임

  emits.forEach((emit, id) => {
    const ux = USER_X[(id * 7 + Math.floor(id / 3)) % 3];
    const arrive = emit + LEG;
    if (arrive < qOn) {
      // 큐 없음: 서버로 바로. 바쁘면 유실
      const w = id % 2;
      const ok = busyUntil[w] <= arrive;
      if (ok) busyUntil[w] = arrive + WORK;
      trips.push({ id, emit, pts: [[ux, USER_Y + 50], wTop(w)], legs: [LEG + 6], colors: [ok ? C.orange : C.red], end: ok ? 'pop' : 'x' });
      arrivals.push(arrive);
      (ok ? done : dropped).push(ok ? arrive + WORK : arrive + 6);
      return;
    }
    trips.push({ id, emit, pts: [[ux, USER_Y + 50], TAIL], legs: [LEG], colors: [C.orange] });
    arrivals.push(arrive);
    reach.set(arrive, [...(reach.get(arrive) ?? []), id]);
  });

  for (let f = 0; f < DURATION; f++) {
    for (const id of requeueAt.get(f) ?? []) queue.unshift(id);
    for (const id of reach.get(f) ?? []) queue.push(id);
    const down = [f >= sec(T.crash) && f < RECOVER, false];
    // 장애: 처리 중이던 메시지를 큐 맨 앞으로 돌려보낸다
    if (f === sec(T.crash) && holding[0] !== null && busyUntil[0] > f) {
      const id = holding[0];
      finish.delete(id);
      done.splice(done.indexOf(busyUntil[0]), 1);
      trips.push({ id: `back-${id}`, emit: f, pts: [wTop(0), HEAD], legs: [PICK + 4], colors: [C.amber] });
      requeueAt.set(f + PICK + 4, [...(requeueAt.get(f + PICK + 4) ?? []), id]);
      holding[0] = null;
      busyUntil[0] = f;
    }
    if (f >= qOn) {
      for (const w of [0, 1]) {
        if (down[w] || busyUntil[w] > f || !queue.length) continue;
        const id = queue.shift() as number;
        holding[w] = id;
        busyUntil[w] = f + PICK + WORK;
        finish.set(id, f + PICK + WORK);
        done.push(f + PICK + WORK);
        trips.push({ id: `pick-${id}-${f}`, emit: f, pts: [HEAD, wTop(w)], legs: [PICK], colors: [C.teal], end: 'pop' });
      }
    }
    snaps.push({ len: queue.length, busy: [0, 1].map((w) => !down[w] && busyUntil[w] > f), down });
  }
  return { trips, snaps, arrivals, done, dropped };
}
const SIM = build();
const count = (list: number[], f: number) => list.filter((t) => t <= f).length;

export const Queue: React.FC<{ speed?: number }> = ({ speed = 1 }) => {
  const f = useSceneFrame(speed);
  const s = SIM.snaps[Math.min(Math.max(f, 0), SIM.snaps.length - 1)];
  const on = f >= sec(T.queueOn);
  const glow = on ? Math.max(0, 1 - (f - sec(T.queueOn)) / 15) : 0;
  const lost = count(SIM.dropped, f);
  return (
    <Reel
      f={f}
      title="Message Queue"
      phases={PHASES}
      rules={['줄 세워 보관', '자기 속도로 꺼내 처리']}
      footer="몰려도 버리지 않고, 줄 세워 차례대로"
      metrics={
        <>
          <Metric label="들어온 주문" value={String(count(SIM.arrivals, f))} unit="건" color={C.orange} />
          <Metric label="처리 완료" value={String(count(SIM.done, f))} unit="건" color={C.teal} />
          <Metric label="큐 대기" value={on ? String(s.len) : '-'} unit="건" color={s.len > 8 ? C.amber : C.teal} />
          <Metric label="유실" value={String(lost)} unit="건" color={lost > 0 ? C.red : C.green} />
        </>
      }
    >
      <text x={120} y={USER_Y - 70} fill={C.sub} fontFamily={MONO} fontSize={24} letterSpacing={3}>
        ORDERS
      </text>
      {USER_X.map((x) => (
        <UserIcon key={x} x={x} y={USER_Y} />
      ))}
      {USER_X.map((x) =>
        on ? <Line key={x} a={[x, USER_Y + 50]} b={TAIL} live={false} /> : WORKER_X.map((wx) => <Line key={`${x}-${wx}`} a={[x, USER_Y + 50]} b={[wx, WORKER_TOP]} live={false} />),
      )}
      {on && WORKER_X.map((wx) => <Line key={wx} a={HEAD} b={[wx, WORKER_TOP]} live={false} />)}

      {/* 큐 */}
      <g opacity={on ? 1 : 0.6}>
        <rect x={Q.left} y={Q.y} width={Q.right - Q.left} height={Q.h} rx={18} fill={C.panel} stroke={on ? C.teal : C.line} strokeWidth={4} strokeDasharray={on ? undefined : '10 8'} />
        {glow > 0 && <rect x={Q.left} y={Q.y} width={Q.right - Q.left} height={Q.h} rx={18} fill="none" stroke={C.teal} strokeWidth={14} opacity={glow * 0.6} />}
        <text x={Q.left} y={Q.y - 22} fill={on ? C.text : C.sub} fontFamily={FONT} fontWeight={700} fontSize={32}>
          {on ? '메시지 큐' : '큐 없음'}
        </text>
        {on && (
          <>
            <text x={Q.left + 20} y={Q.y + Q.h + 40} fill={C.sub} fontFamily={MONO} fontSize={22}>
              ← 먼저 온 것부터
            </text>
            {Array.from({ length: Q.slots }).map((_, i) => (
              <rect
                key={i}
                x={Q.left + 10 + i * SLOT_W + 4}
                y={Q.y + 14}
                width={SLOT_W - 8}
                height={Q.h - 28}
                rx={8}
                fill={i < s.len ? C.orange : '#151d2b'}
                opacity={i < s.len ? 0.85 : 1}
              />
            ))}
            {s.len > Q.slots && (
              <text x={Q.right - 10} y={Q.y - 22} textAnchor="end" fill={C.amber} fontFamily={MONO} fontWeight={700} fontSize={28}>
                +{s.len - Q.slots}
              </text>
            )}
          </>
        )}
      </g>

      {WORKER_X.map((x, w) => {
        const down = s.down[w];
        const overload = !on;
        const color = down ? C.red : overload ? C.red : s.busy[w] ? C.teal : C.sub;
        const status = down ? '다운' : overload ? '과부하!' : s.busy[w] ? '처리 중' : '대기';
        return <ServerRack key={x} x={x} y={WORKER_TOP} label={`서버 ${w + 1}`} color={color} status={status} down={down} f={f} />;
      })}

      <Trips f={f} trips={SIM.trips} />
    </Reel>
  );
};
