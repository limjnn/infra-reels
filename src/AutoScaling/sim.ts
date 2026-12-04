// 오토스케일링 시뮬레이션: 화면의 모든 숫자와 움직임은 이 파일의 값에서 나온다.
// 15초(450프레임) 한 바퀴가 끝나면 0프레임과 같은 상태로 돌아가 루프가 이어진다.

export const FPS = 30;
export const DURATION = 450;

export const CAP_PER_SERVER = 50; // 서버 1대가 CPU 100%로 처리하는 트래픽 단위
export const BOOT = 15; // 새 서버가 부팅해서 요청을 받기까지 걸리는 프레임
export const MAX_SERVERS = 6;

// 서버 i가 생기는 프레임 / 반납되는 프레임 (0, 1번은 항상 켜져 있음)
const ADD = [-Infinity, -Infinity, 150, 175, 200, 225];
const REMOVE = [Infinity, Infinity, 415, 400, 385, 370];

export const wrap = (f: number) => ((f % DURATION) + DURATION) % DURATION;
const ease = (x: number) => x * x * (3 - 2 * x);

/** 트래픽 (화면 표시는 ×10 해서 '요청/초') */
export function traffic(frame: number): number {
  const f = wrap(frame);
  if (f < 60) return 30;
  if (f < 120) return 30 + 150 * ease((f - 60) / 60);
  if (f < 320) return 180;
  if (f < 360) return 180 - 150 * ease((f - 320) / 40);
  return 30;
}

export const addFrame = (i: number) => ADD[i];
export const removeFrame = (i: number) => REMOVE[i];

export function serverExists(i: number, frame: number): boolean {
  const f = wrap(frame);
  return f >= ADD[i] && f < REMOVE[i];
}

export function serverReady(i: number, frame: number): boolean {
  const f = wrap(frame);
  return f >= ADD[i] + BOOT && f < REMOVE[i];
}

export function existCount(frame: number): number {
  let n = 0;
  for (let i = 0; i < MAX_SERVERS; i++) if (serverExists(i, frame)) n++;
  return n;
}

export function readyServers(frame: number): number[] {
  const list: number[] = [];
  for (let i = 0; i < MAX_SERVERS; i++) if (serverReady(i, frame)) list.push(i);
  return list;
}

function rawCpu(frame: number): number {
  return Math.min(traffic(frame) / (CAP_PER_SERVER * readyServers(frame).length), 0.99);
}

/** 평균 CPU (0~1), 최근 10프레임 평균으로 부드럽게 */
export function cpu(frame: number): number {
  let s = 0;
  for (let k = 0; k < 10; k++) s += rawCpu(frame - k);
  return s / 10;
}

/** 평균 응답 시간(ms): CPU 50%를 넘으면 가파르게 늘어난다 */
export function latency(frame: number): number {
  const c = cpu(frame);
  return 30 + 1600 * Math.max(0, c - 0.5) ** 2;
}

/** 서버 배치용 '유효 대수': 대수가 바뀌면 12프레임에 걸쳐 자리를 옮긴다 */
export function layoutCount(frame: number): number {
  let s = 0;
  for (let k = 0; k < 12; k++) s += existCount(frame - k);
  return s / 12;
}

export type Phase = { from: number; to: number; text: string; rule?: 'out' | 'in' };

export const PHASES: Phase[] = [
  { from: 0, to: 60, text: '평소엔 서버 2대로 충분해요' },
  { from: 60, to: 140, text: '트래픽 급증! CPU가 한계에 닿았어요' },
  { from: 140, to: 245, text: 'CPU 70% 초과 → 서버를 자동으로 추가', rule: 'out' },
  { from: 245, to: 320, text: '6대가 부하를 나눠 받아요' },
  { from: 320, to: 365, text: '트래픽이 빠지기 시작해요' },
  { from: 365, to: 420, text: 'CPU 30% 미만 → 남는 서버를 반납', rule: 'in' },
  { from: 420, to: DURATION, text: '평소엔 서버 2대로 충분해요' },
];

export function phaseAt(frame: number): Phase {
  const f = wrap(frame);
  return PHASES.find((p) => f >= p.from && f < p.to) ?? PHASES[0];
}

// ---- 요청 점(파티클): 한 주기분을 미리 계산해 앞뒤로 복사해 루프를 이어 붙인다 ----

export const LEG = 18; // 사용자→LB, LB→서버 각 구간 프레임 수

export type Particle = { id: number; emit: number; client: number; server: number };

function buildParticles(): Particle[] {
  const base: Particle[] = [];
  let acc = 0.5;
  let id = 0;
  for (let f = 0; f < DURATION; f++) {
    acc += traffic(f) / 10 / FPS; // 평소 초당 3개, 급증 시 초당 18개
    while (acc >= 1) {
      acc -= 1;
      const ready = readyServers(f + LEG);
      base.push({
        id,
        emit: f,
        client: (id * 7 + Math.floor(id / 3)) % 3,
        server: ready[id % ready.length],
      });
      id++;
    }
  }
  return [...base.map((p) => ({ ...p, emit: p.emit - DURATION })), ...base];
}

export const PARTICLES = buildParticles();
