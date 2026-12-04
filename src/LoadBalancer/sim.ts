// 로드밸런서 시뮬레이션: 화면의 모든 숫자와 움직임은 이 파일의 값에서 나온다.
// 이야기: ① LB 없이 서버 1에만 몰림 → ② LB가 골고루 분배 → ③ 서버 2 장애, 헬스 체크로 제외 → ④ 복구 후 다시 투입
// 장면 시각(T)은 초 단위라서, 녹음 길이에 맞춰 여기 숫자만 바꾸면 된다.

export const FPS = 30;

export const T = {
  // 직접 녹음(content/load-balancer/voice-raw.m4a)의 문장 길이에 맞춘 값
  lbOn: 4.4, // 로드밸런서 등장
  down: 9.0, // 서버 2 장애
  detect: 11.6, // 헬스 체크가 장애를 알아채고 제외
  recover: 15.8, // 서버 2 복구 시작
  rejoin: 17.0, // 헬스 체크 통과 → 다시 투입
  end: 22.0,
};

export const sec = (s: number) => Math.round(s * FPS);
export const DURATION = sec(T.end);

export const N = 3;
export const CAP = 50; // 서버 1대가 CPU 100%로 처리하는 트래픽
export const TRAFFIC = 80; // 화면 표시는 ×10 해서 '요청/초'
export const LEG = 18; // 사용자→LB, LB→서버 각 구간 프레임 수

export const lbActive = (f: number) => f >= sec(T.lbOn);

export type ServerState = 'ok' | 'down' | 'recovering';

export function serverState(i: number, f: number): ServerState {
  if (i !== 1) return 'ok';
  if (f >= sec(T.down) && f < sec(T.recover)) return 'down';
  if (f >= sec(T.recover) && f < sec(T.rejoin)) return 'recovering';
  return 'ok';
}

/** 로드밸런서가 '정상'이라고 알고 있는 서버 (LB가 없으면 서버 1로 직행) */
export function lbTargets(f: number): number[] {
  if (!lbActive(f)) return [0];
  if (f >= sec(T.detect) && f < sec(T.rejoin)) return [0, 2];
  return [0, 1, 2];
}

function rawLoad(i: number, f: number): number {
  const targets = lbTargets(f);
  if (!targets.includes(i) || serverState(i, f) !== 'ok') return 0;
  return TRAFFIC / targets.length;
}

/** 서버 i의 CPU (0~1), 최근 10프레임 평균으로 부드럽게 */
export function cpu(i: number, f: number): number {
  let s = 0;
  for (let k = 0; k < 10; k++) s += Math.min(rawLoad(i, f - k) / CAP, 0.99);
  return Math.max(s / 10, serverState(i, f) === 'ok' ? 0.03 : 0);
}

/** 평균 응답 시간(ms): 요청을 받는 서버 중 가장 바쁜 서버 기준 */
export function latency(f: number): number {
  let c = 0;
  for (let i = 0; i < N; i++) c = Math.max(c, cpu(i, f));
  return 30 + 1600 * Math.max(0, c - 0.5) ** 2;
}

/** 지금 요청을 받고 있는 서버 수 */
export const usedServers = (f: number) => lbTargets(f).filter((i) => serverState(i, f) === 'ok').length;

export type Phase = { from: number; to: number; text: string; tone: 'sub' | 'teal' | 'red'; rule?: 'rr' | 'hc' };

export const PHASES: Phase[] = [
  { from: 0, to: T.lbOn, text: '요청이 서버 1에만 몰려요', tone: 'sub' },
  { from: T.lbOn, to: T.down, text: '로드밸런서가 차례대로 나눠 줘요', tone: 'teal', rule: 'rr' },
  { from: T.down, to: T.detect, text: '서버 2 장애 발생!', tone: 'red' },
  { from: T.detect, to: T.recover, text: '헬스 체크 실패 → 서버 2 제외', tone: 'teal', rule: 'hc' },
  { from: T.recover, to: T.rejoin, text: '서버 2 복구 중…', tone: 'teal', rule: 'hc' },
  { from: T.rejoin, to: T.end + 1, text: '다시 3대가 골고루 처리해요', tone: 'teal', rule: 'rr' },
].map((p) => ({ ...p, from: sec(p.from), to: sec(p.to) })) as Phase[];

export const phaseAt = (f: number) => PHASES.find((p) => f >= p.from && f < p.to) ?? PHASES[0];

// ---- 요청 점(파티클) ----
export type Particle = { id: number; emit: number; client: number; server: number; fail: boolean };

function buildParticles(): Particle[] {
  const list: Particle[] = [];
  const rate = 12; // 초당 점 개수
  let acc = 0.5;
  let rr = 0;
  for (let f = -LEG * 2; f < DURATION; f++) {
    acc += rate / FPS;
    while (acc >= 1) {
      acc -= 1;
      const targets = lbTargets(f + LEG);
      const server = targets[rr++ % targets.length];
      const id = list.length;
      list.push({
        id,
        emit: f,
        client: (id * 7 + Math.floor(id / 3)) % 3,
        server,
        fail: serverState(server, f + LEG * 2) !== 'ok',
      });
    }
  }
  return list;
}

export const PARTICLES = buildParticles();

/** f 프레임까지 실패한 요청 수 */
export const failedCount = (f: number) => PARTICLES.filter((p) => p.fail && p.emit + LEG * 2 <= f).length;

// ---- 헬스 체크 신호: LB가 1초마다 각 서버에 보낸다 ----
export const PING_EVERY = FPS;
export const PING_TRAVEL = 12;
export const pingStarts = (): number[] => {
  const out: number[] = [];
  for (let f = sec(T.lbOn) + 15; f < DURATION; f += PING_EVERY) out.push(f);
  return out;
};
