// 여러 릴스가 같이 쓰는 화면 틀과 도형
// 화면 구성(1080×1920): 위 제목·단계 문구 → 가운데 그림(SVG) → 지표 카드 → 규칙 알약 → 맨 아래 한 줄 요약
import React from 'react';
import { AbsoluteFill, Audio, Easing, Sequence, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { BRAND, C, FONT, MONO } from './theme';
import { VOProps, bgmVolume } from './AutoScaling/AutoScalingVO';
export { Metric } from './AutoScaling/AutoScaling';

export const FPS = 30;
export const sec = (s: number) => Math.round(s * FPS);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const ease = Easing.inOut(Easing.cubic);

// ---- 단계(화면 위 문구) ----
export type Tone = 'sub' | 'teal' | 'red' | 'amber';
export type Phase = { from: number; to: number; text: string; tone: Tone; rule?: number };
const toneColor: Record<Tone, string> = { sub: C.sub, teal: C.teal, red: C.red, amber: C.amber };

/** at(초)부터 다음 단계 전까지 이어지는 단계 목록 */
export function makePhases(list: { at: number; text: string; tone: Tone; rule?: number }[], end: number): Phase[] {
  return list.map((p, i) => ({ ...p, from: sec(p.at), to: sec(i + 1 < list.length ? list[i + 1].at : end + 1) }));
}
export const phaseAt = (phases: Phase[], f: number) => phases.find((p) => f >= p.from && f < p.to) ?? phases[0];

// ---- 화면 틀 ----
type ReelProps = {
  f: number;
  title: string;
  tail?: string;
  phases: Phase[];
  rules: string[];
  footer: string;
  metrics: React.ReactNode;
  children: React.ReactNode;
};

export const Reel: React.FC<ReelProps> = ({ f, title, tail = '동작 원리', phases, rules, footer, metrics, children }) => {
  const phase = phaseAt(phases, f);
  const appear = interpolate(f - phase.from, [0, 8], [0, 1], { extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 40%, #121a2b 0%, ${C.bg} 70%)` }}>
      <div style={{ position: 'absolute', top: 56, right: 60, fontFamily: MONO, fontSize: 30, color: C.teal }}>{BRAND}</div>
      <div
        style={{
          position: 'absolute',
          top: 124,
          width: '100%',
          textAlign: 'center',
          fontFamily: FONT,
          fontWeight: 800,
          fontSize: title.length > 12 ? 64 : 74,
          color: C.text,
          letterSpacing: -1,
        }}
      >
        <span style={{ background: C.blue, borderRadius: 14, padding: '0 22px', marginRight: 18 }}>{title}</span>
        {tail}
      </div>
      <div
        style={{
          position: 'absolute',
          top: 262,
          width: '100%',
          textAlign: 'center',
          fontFamily: FONT,
          fontWeight: 600,
          fontSize: 42,
          color: toneColor[phase.tone],
          opacity: appear,
          transform: `translateY(${(1 - appear) * 12}px)`,
        }}
      >
        {phase.text}
      </div>
      <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
        {children}
      </svg>
      <div style={{ position: 'absolute', top: 1440, width: '100%', display: 'flex', justifyContent: 'center', gap: 20 }}>{metrics}</div>
      <div style={{ position: 'absolute', top: 1670, width: '100%', display: 'flex', justifyContent: 'center', gap: 20 }}>
        {rules.map((r, i) => {
          const active = phase.rule === i;
          return (
            <div
              key={r}
              style={{
                padding: '18px 30px',
                borderRadius: 18,
                fontFamily: FONT,
                fontWeight: 700,
                fontSize: 32,
                color: active ? '#04201c' : C.sub,
                background: active ? C.teal : 'transparent',
                border: `2px solid ${active ? C.teal : C.line}`,
              }}
            >
              {r}
            </div>
          );
        })}
      </div>
      <div style={{ position: 'absolute', bottom: 70, width: '100%', textAlign: 'center', fontFamily: FONT, fontSize: 28, color: C.sub }}>{footer}</div>
    </AbsoluteFill>
  );
};

// ---- 녹음 + BGM 붙이기 ----
/**
 * 문장별 녹음 길이(초)로 배치를 만든다. 문장 사이는 gap초 쉬고, 끝에 tail초 여유.
 * starts[i]는 i번째 문장이 시작하는 시각 → 장면 시각 T로 그대로 쓴다.
 */
export function placeVoice(prefix: string, lens: number[], bgmFrom: number, gap = 0.6, tail = 1.5) {
  const starts: number[] = [];
  let t = 0.3;
  for (const len of lens) {
    starts.push(Math.round(t * 100) / 100);
    t += len + gap;
  }
  const seconds = Math.ceil((t - gap + tail) * 10) / 10;
  const vo: VOProps = {
    seconds,
    lines: lens.map((len, i) => [starts[i], `${prefix}${i}.wav`, len]),
    bgm: { file: 'bgm.mp3', startFrom: bgmFrom, bed: 0.22, duck: 0.09 },
  };
  return { starts, seconds, vo };
}

/** 장면 컴포넌트에 내 목소리와 BGM을 붙인 버전을 만든다. 장면은 녹음 길이에 맞춰 늘어나거나 줄어든다. */
export function withVoice(Scene: React.FC<{ speed?: number }>, duration: number): React.FC<VOProps> {
  const Voiced: React.FC<VOProps> = (props) => {
    const { seconds, lines, bgm } = props;
    return (
      <>
        <Scene speed={duration / (seconds * FPS)} />
        {bgm && <Audio src={staticFile(bgm.file)} startFrom={Math.round(bgm.startFrom * FPS)} volume={(f) => bgmVolume(f, { ...props, bgm })} />}
        {lines.map(([s, file]) => (
          <Sequence key={file} from={Math.round(s * FPS)} layout="none">
            <Audio src={staticFile(`voice/${file}`)} />
          </Sequence>
        ))}
      </>
    );
  };
  return Voiced;
}

/** speed를 반영한 현재 장면 프레임 */
export const useSceneFrame = (speed = 1) => Math.floor(useCurrentFrame() * speed);

// ---- 움직이는 점(요청·데이터) ----
export type Pt = [number, number];
export type Trip = {
  id: number | string;
  emit: number; // 출발 프레임
  pts: Pt[]; // 지나가는 점들
  legs: number[]; // 구간마다 걸리는 프레임
  colors: string[]; // 구간마다 색
  end?: 'x' | 'pop'; // 도착 후 ✕로 터지거나 동그라미로 퍼진다
  r?: number;
};

export const tripLength = (t: Trip) => t.legs.reduce((a, b) => a + b, 0);

export const Trips: React.FC<{ f: number; trips: Trip[] }> = ({ f, trips }) => (
  <>
    {trips.map((trip) => {
      const t = f - trip.emit;
      const total = tripLength(trip);
      if (t < 0 || t >= total + (trip.end ? 14 : 0)) return null;
      const last = trip.pts[trip.pts.length - 1];
      if (t >= total) {
        const k = (t - total) / 14;
        const col = trip.colors[trip.colors.length - 1];
        return trip.end === 'x' ? (
          <text key={trip.id} x={last[0]} y={last[1] + 12 - k * 30} textAnchor="middle" fill={C.red} fontFamily={FONT} fontWeight={800} fontSize={36} opacity={1 - k}>
            ✕
          </text>
        ) : (
          <circle key={trip.id} cx={last[0]} cy={last[1]} r={8 + k * 26} fill="none" stroke={col} strokeWidth={4} opacity={1 - k} />
        );
      }
      let acc = 0;
      let i = 0;
      while (i < trip.legs.length - 1 && t >= acc + trip.legs[i]) acc += trip.legs[i++];
      const k = ease(clamp01((t - acc) / trip.legs[i]));
      const [x0, y0] = trip.pts[i];
      const [x1, y1] = trip.pts[i + 1];
      const x = lerp(x0, x1, k);
      const y = lerp(y0, y1, k);
      const col = trip.colors[i];
      const r = trip.r ?? 8;
      return (
        <g key={trip.id}>
          <circle cx={x} cy={y} r={r * 1.9} fill={col} opacity={0.18} />
          <circle cx={x} cy={y} r={r} fill={col} />
        </g>
      );
    })}
  </>
);

/** 일정 간격으로 출발 시각을 만든다 (rate: 초당 개수, 시간에 따라 바뀌어도 된다) */
export function emitTimes(from: number, to: number, rate: (f: number) => number, offset = 0.5): number[] {
  const out: number[] = [];
  let acc = offset;
  for (let f = from; f < to; f++) {
    acc += rate(f) / FPS;
    while (acc >= 1) {
      acc -= 1;
      out.push(f);
    }
  }
  return out;
}

// ---- 도형 ----
export const Line: React.FC<{ a: Pt; b: Pt; live?: boolean; color?: string }> = ({ a, b, live = true, color }) => (
  <path
    d={`M ${a[0]} ${a[1]} L ${b[0]} ${b[1]}`}
    stroke={color ?? (live ? '#2b3a52' : C.line)}
    strokeWidth={live ? 4 : 3}
    strokeDasharray={live ? undefined : '6 10'}
    opacity={live ? 1 : 0.6}
  />
);

export const UserIcon: React.FC<{ x: number; y: number; color?: string; label?: string }> = ({ x, y, color = '#cbd5e1', label }) => (
  <g>
    <circle cx={x} cy={y - 18} r={18} fill="none" stroke={color} strokeWidth={5} />
    <path d={`M ${x - 32} ${y + 34} Q ${x - 32} ${y + 6} ${x} ${y + 6} Q ${x + 32} ${y + 6} ${x + 32} ${y + 34}`} fill="none" stroke={color} strokeWidth={5} strokeLinecap="round" />
    {label && (
      <text x={x} y={y + 76} textAnchor="middle" fill={color} fontFamily={FONT} fontWeight={700} fontSize={24}>
        {label}
      </text>
    )}
  </g>
);

/** 제목·부제가 들어간 둥근 상자 (캐시, 게이트웨이 같은 부품) */
export const NodeBox: React.FC<{
  x: number;
  y: number;
  w: number;
  h: number;
  title: string;
  sub?: string;
  color?: string;
  dashed?: boolean;
  glow?: number; // 0~1: 막 켜졌을 때 번쩍임
  opacity?: number;
}> = ({ x, y, w, h, title, sub, color = C.blue, dashed, glow = 0, opacity = 1 }) => (
  <g opacity={opacity}>
    <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={20} fill={C.panel} stroke={color} strokeWidth={4} strokeDasharray={dashed ? '10 8' : undefined} />
    {glow > 0 && <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={20} fill="none" stroke={color} strokeWidth={14} opacity={glow * 0.6} />}
    <text x={x} y={sub ? y - 4 : y + 12} textAnchor="middle" fill={dashed ? C.sub : C.text} fontFamily={FONT} fontWeight={700} fontSize={34}>
      {title}
    </text>
    {sub && (
      <text x={x} y={y + 32} textAnchor="middle" fill={C.sub} fontFamily={MONO} fontSize={22}>
        {sub}
      </text>
    )}
  </g>
);

/** 서버 랙 그림 + 아래 이름·부하 막대 */
export const ServerRack: React.FC<{
  x: number;
  y: number; // 위쪽 모서리
  label: string;
  color: string;
  load?: number; // 0~1, 주면 막대와 % 표시
  status?: string; // 주면 막대 대신 이 글자 표시
  down?: boolean;
  f: number;
  w?: number;
}> = ({ x, y, label, color, load, status, down, f, w = 170 }) => {
  const h = 150;
  const busy = !down && (load ?? 0.5) > 0.1;
  const blink = busy && Math.floor((f + x) / 6) % 2 === 0;
  return (
    <g opacity={down ? 0.75 : 1}>
      <rect x={x - w / 2} y={y} width={w} height={h} rx={16} fill={C.panel} stroke={color} strokeWidth={4} strokeDasharray={down ? '10 8' : undefined} />
      {[0, 1, 2].map((r) => (
        <g key={r}>
          <rect x={x - 62} y={y + 24 + r * 40} width={124} height={26} rx={6} fill="#1b2638" />
          <circle cx={x + 44} cy={y + 37 + r * 40} r={5} fill={busy ? (blink && r === 1 ? '#1b2638' : color) : '#334155'} />
        </g>
      ))}
      {down && (
        <path d={`M ${x - 40} ${y + 35} L ${x + 40} ${y + 115} M ${x + 40} ${y + 35} L ${x - 40} ${y + 115}`} stroke={C.red} strokeWidth={14} strokeLinecap="round" />
      )}
      <text x={x} y={y + h + 42} textAnchor="middle" fill={C.text} fontFamily={FONT} fontWeight={700} fontSize={28}>
        {label}
      </text>
      {status !== undefined ? (
        <text x={x} y={y + h + 84} textAnchor="middle" fill={color} fontFamily={FONT} fontWeight={700} fontSize={26}>
          {status}
        </text>
      ) : (
        load !== undefined && (
          <>
            <rect x={x - 62} y={y + h + 60} width={124} height={12} rx={6} fill="#1f2937" />
            <rect x={x - 62} y={y + h + 60} width={124 * clamp01(load)} height={12} rx={6} fill={color} />
            <text x={x} y={y + h + 106} textAnchor="middle" fill={color} fontFamily={MONO} fontWeight={700} fontSize={28}>
              {Math.round(load * 100)}%
            </text>
          </>
        )
      )}
    </g>
  );
};

/** DB 원통 그림 (y = 위쪽 타원 중심) */
export const DbIcon: React.FC<{ x: number; y: number; label: string; sub?: string; color: string; down?: boolean; w?: number; h?: number; glow?: number }> = ({
  x,
  y,
  label,
  sub,
  color,
  down,
  w = 180,
  h = 130,
  glow = 0,
}) => {
  const rx = w / 2;
  const ry = 22;
  return (
    <g opacity={down ? 0.75 : 1}>
      {glow > 0 && <ellipse cx={x} cy={y + h / 2} rx={rx + 24} ry={h / 2 + 34} fill={color} opacity={glow * 0.25} />}
      <path d={`M ${x - rx} ${y} L ${x - rx} ${y + h} A ${rx} ${ry} 0 0 0 ${x + rx} ${y + h} L ${x + rx} ${y}`} fill={C.panel} stroke={color} strokeWidth={4} strokeDasharray={down ? '10 8' : undefined} />
      <ellipse cx={x} cy={y} rx={rx} ry={ry} fill="#1b2638" stroke={color} strokeWidth={4} />
      {[0.38, 0.72].map((k) => (
        <path key={k} d={`M ${x - rx} ${y + h * k} A ${rx} ${ry} 0 0 0 ${x + rx} ${y + h * k}`} fill="none" stroke={color} strokeWidth={3} opacity={0.5} />
      ))}
      {down && <path d={`M ${x - 40} ${y + 20} L ${x + 40} ${y + 110} M ${x + 40} ${y + 20} L ${x - 40} ${y + 110}`} stroke={C.red} strokeWidth={14} strokeLinecap="round" />}
      <text x={x} y={y + h + ry + 44} textAnchor="middle" fill={C.text} fontFamily={FONT} fontWeight={700} fontSize={28}>
        {label}
      </text>
      {sub && (
        <text x={x} y={y + h + ry + 84} textAnchor="middle" fill={color} fontFamily={FONT} fontWeight={700} fontSize={26}>
          {sub}
        </text>
      )}
    </g>
  );
};

/** 잠깐 떠올랐다 사라지는 글자 (HIT, 429 같은 표시) */
export const PopText: React.FC<{ f: number; at: number; x: number; y: number; text: string; color: string; size?: number; dur?: number }> = ({
  f,
  at,
  x,
  y,
  text,
  color,
  size = 30,
  dur = 20,
}) => {
  const t = f - at;
  if (t < 0 || t > dur) return null;
  const k = t / dur;
  return (
    <text x={x} y={y - k * 26} textAnchor="middle" fill={color} fontFamily={MONO} fontWeight={800} fontSize={size} opacity={1 - k * k}>
      {text}
    </text>
  );
};

/** 최근 n프레임 동안 일어난 일 수 → 초당 개수 */
export const ratePerSec = (events: number[], f: number, window = FPS) => (events.filter((e) => e <= f && e > f - window).length * FPS) / window;
