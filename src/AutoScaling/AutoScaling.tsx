import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame, Easing } from 'remotion';
import { BRAND, C, FONT, MONO, W, cpuColor } from '../theme';
import {
  BOOT,
  DURATION,
  LEG,
  MAX_SERVERS,
  PARTICLES,
  addFrame,
  cpu,
  latency,
  layoutCount,
  phaseAt,
  readyServers,
  removeFrame,
  traffic,
  existCount,
  wrap,
} from './sim';

// ---- 배치 좌표 ----
const CLIENT_X = [300, 540, 780];
const CLIENT_Y = 470;
const LB = { x: 540, top: 760, bottom: 860, w: 320 };
const SERVER = { top: 1090, w: 140, h: 150, gap: 168 };
const FADE_OUT = 12;

const serverX = (i: number, frame: number) => {
  const n = layoutCount(frame);
  return W / 2 + (i - (n - 1) / 2) * SERVER.gap;
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeInOut = Easing.inOut(Easing.cubic);

// ---------------------------------------------------------------

const Header: React.FC<{ frame: number }> = ({ frame }) => {
  const phase = phaseAt(frame);
  const since = wrap(frame) - phase.from;
  const appear = interpolate(since, [0, 8], [0, 1], { extrapolateRight: 'clamp' });
  return (
    <>
      <div style={{ position: 'absolute', top: 56, right: 60, fontFamily: MONO, fontSize: 30, color: C.teal }}>
        {BRAND}
      </div>
      <div
        style={{
          position: 'absolute',
          top: 120,
          width: '100%',
          textAlign: 'center',
          fontFamily: FONT,
          fontWeight: 800,
          fontSize: 80,
          color: C.text,
          letterSpacing: -1,
        }}
      >
        <span style={{ background: C.blue, borderRadius: 14, padding: '0 22px', marginRight: 18 }}>Auto Scaling</span>
        동작 원리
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
          color: phase.rule ? C.teal : C.sub,
          opacity: appear,
          transform: `translateY(${(1 - appear) * 12}px)`,
        }}
      >
        {phase.text}
      </div>
    </>
  );
};

export const ClientIcon: React.FC<{ x: number; kind: number }> = ({ x, kind }) => {
  const stroke = '#cbd5e1';
  if (kind === 0)
    return (
      <g>
        <rect x={x - 26} y={CLIENT_Y - 46} width={52} height={92} rx={10} fill="none" stroke={stroke} strokeWidth={5} />
        <circle cx={x} cy={CLIENT_Y + 32} r={4} fill={stroke} />
      </g>
    );
  if (kind === 1)
    return (
      <g>
        <rect x={x - 62} y={CLIENT_Y - 42} width={124} height={76} rx={8} fill="none" stroke={stroke} strokeWidth={5} />
        <path d={`M ${x - 84} ${CLIENT_Y + 46} L ${x + 84} ${CLIENT_Y + 46}`} stroke={stroke} strokeWidth={7} strokeLinecap="round" />
      </g>
    );
  return (
    <g>
      <rect x={x - 66} y={CLIENT_Y - 50} width={132} height={84} rx={8} fill="none" stroke={stroke} strokeWidth={5} />
      <path d={`M ${x} ${CLIENT_Y + 34} L ${x} ${CLIENT_Y + 50} M ${x - 34} ${CLIENT_Y + 52} L ${x + 34} ${CLIENT_Y + 52}`} stroke={stroke} strokeWidth={6} strokeLinecap="round" />
    </g>
  );
};

const Stage: React.FC<{ frame: number }> = ({ frame }) => {
  const f = wrap(frame);
  const c = cpu(f);
  const ready = readyServers(f);

  // 화면에 그릴 서버: 존재 중 + 반납 직후 페이드아웃 중
  const servers: { i: number; opacity: number; scale: number; state: 'boot' | 'ready' | 'leave' }[] = [];
  for (let i = 0; i < MAX_SERVERS; i++) {
    const add = addFrame(i);
    const rem = removeFrame(i);
    if (f >= add && f < rem) {
      const t = f - add;
      if (t < BOOT) {
        const k = easeInOut(Math.min(1, t / BOOT));
        servers.push({ i, opacity: k, scale: lerp(0.6, 1, k), state: 'boot' });
      } else servers.push({ i, opacity: 1, scale: 1, state: 'ready' });
    } else if (f >= rem && f < rem + FADE_OUT) {
      const k = (f - rem) / FADE_OUT;
      servers.push({ i, opacity: 1 - k, scale: lerp(1, 0.7, k), state: 'leave' });
    }
  }

  const queue = c > 0.85 ? Math.round(((c - 0.85) / 0.14) * 5) : 0;

  return (
    <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
      {/* 사용자 */}
      <text x={120} y={CLIENT_Y - 70} fill={C.sub} fontFamily={MONO} fontSize={24} letterSpacing={3}>
        USERS
      </text>
      {CLIENT_X.map((x, k) => (
        <ClientIcon key={k} x={x} kind={k} />
      ))}

      {/* 사용자 → LB 선 */}
      {CLIENT_X.map((x, k) => (
        <path key={k} d={`M ${x} ${CLIENT_Y + 60} L ${LB.x} ${LB.top}`} stroke={C.line} strokeWidth={3} strokeDasharray="6 10" />
      ))}

      {/* LB → 서버 선 */}
      {servers.map((s) => (
        <path
          key={s.i}
          d={`M ${LB.x} ${LB.bottom} C ${LB.x} ${LB.bottom + 120}, ${serverX(s.i, f)} ${SERVER.top - 120}, ${serverX(s.i, f)} ${SERVER.top}`}
          stroke={s.state === 'ready' ? '#2b3a52' : C.line}
          strokeWidth={3}
          fill="none"
          opacity={s.opacity}
          strokeDasharray={s.state === 'ready' ? undefined : '6 10'}
        />
      ))}

      {/* 로드밸런서 */}
      <rect x={LB.x - LB.w / 2} y={LB.top} width={LB.w} height={LB.bottom - LB.top} rx={20} fill={C.panel} stroke={C.blue} strokeWidth={4} />
      <text x={LB.x} y={LB.top + 50} textAnchor="middle" fill={C.text} fontFamily={FONT} fontWeight={700} fontSize={36}>
        로드밸런서
      </text>
      <text x={LB.x} y={LB.top + 84} textAnchor="middle" fill={C.sub} fontFamily={MONO} fontSize={22}>
        round robin · {ready.length} targets
      </text>

      {/* 서버 */}
      {servers.map((s) => {
        const x = serverX(s.i, f);
        const col = s.state === 'boot' ? C.teal : s.state === 'leave' ? C.sub : cpuColor(c);
        const sc = s.state === 'ready' ? c : s.state === 'boot' ? 0 : 0;
        const top = SERVER.top;
        const blink = s.state === 'ready' && Math.floor((f + s.i * 5) / 6) % 2 === 0;
        return (
          <g key={s.i} opacity={s.opacity} transform={`translate(${x} ${top + SERVER.h / 2}) scale(${s.scale}) translate(${-x} ${-(top + SERVER.h / 2)})`}>
            <rect
              x={x - SERVER.w / 2}
              y={top}
              width={SERVER.w}
              height={SERVER.h}
              rx={16}
              fill={C.panel}
              stroke={col}
              strokeWidth={4}
              strokeDasharray={s.state === 'ready' ? undefined : '10 8'}
            />
            {[0, 1, 2].map((r) => (
              <g key={r}>
                <rect x={x - 50} y={top + 24 + r * 40} width={100} height={26} rx={6} fill="#1b2638" />
                <circle cx={x + 34} cy={top + 37 + r * 40} r={5} fill={s.state === 'ready' ? (blink && r === 1 ? '#1b2638' : col) : '#334155'} />
              </g>
            ))}
            <text x={x} y={top + SERVER.h + 42} textAnchor="middle" fill={C.text} fontFamily={FONT} fontWeight={700} fontSize={28}>
              서버 {s.i + 1}
            </text>
            {s.state === 'ready' ? (
              <>
                <rect x={x - 56} y={top + SERVER.h + 60} width={112} height={12} rx={6} fill="#1f2937" />
                <rect x={x - 56} y={top + SERVER.h + 60} width={112 * sc} height={12} rx={6} fill={col} />
                <text x={x} y={top + SERVER.h + 106} textAnchor="middle" fill={col} fontFamily={MONO} fontWeight={700} fontSize={28}>
                  {Math.round(sc * 100)}%
                </text>
              </>
            ) : (
              <text x={x} y={top + SERVER.h + 86} textAnchor="middle" fill={col} fontFamily={FONT} fontWeight={700} fontSize={26}>
                {s.state === 'boot' ? '부팅 중…' : '반납'}
              </text>
            )}
            {/* 처리 못 한 요청이 쌓이는 대기열 */}
            {s.state === 'ready' &&
              Array.from({ length: queue }).map((_, q) => (
                <circle key={q} cx={x} cy={top - 22 - q * 22} r={8} fill={C.red} opacity={0.9} />
              ))}
          </g>
        );
      })}

      {/* 요청 점 */}
      {PARTICLES.map((p) => {
        const t = f - p.emit;
        if (t < 0 || t >= LEG * 2) return null;
        let x: number;
        let y: number;
        if (t < LEG) {
          const k = easeInOut(t / LEG);
          x = lerp(CLIENT_X[p.client], LB.x, k);
          y = lerp(CLIENT_Y + 60, LB.top, k);
        } else {
          const k = easeInOut((t - LEG) / LEG);
          const sx = serverX(p.server, f);
          // LB → 서버 베지어 곡선 위의 점
          const p0 = [LB.x, LB.bottom];
          const p1 = [LB.x, LB.bottom + 120];
          const p2 = [sx, SERVER.top - 120];
          const p3 = [sx, SERVER.top];
          const u = 1 - k;
          x = u ** 3 * p0[0] + 3 * u * u * k * p1[0] + 3 * u * k * k * p2[0] + k ** 3 * p3[0];
          y = u ** 3 * p0[1] + 3 * u * u * k * p1[1] + 3 * u * k * k * p2[1] + k ** 3 * p3[1];
        }
        const hot = c > 0.85;
        return (
          <g key={`${p.id}-${p.emit}`}>
            <circle cx={x} cy={y} r={15} fill={hot ? C.red : C.orange} opacity={0.18} />
            <circle cx={x} cy={y} r={8} fill={hot ? C.red : C.orange} />
          </g>
        );
      })}
    </svg>
  );
};

export const Metric: React.FC<{ label: string; value: string; unit: string; color: string }> = ({ label, value, unit, color }) => (
  <div
    style={{
      width: 225,
      height: 170,
      background: C.panel,
      border: `2px solid ${C.line}`,
      borderRadius: 22,
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'center',
      alignItems: 'center',
      gap: 6,
    }}
  >
    <div style={{ fontFamily: FONT, fontSize: 26, color: C.sub, fontWeight: 600 }}>{label}</div>
    <div style={{ fontFamily: MONO, fontSize: 56, fontWeight: 800, color, lineHeight: 1 }}>
      {value}
      <span style={{ fontSize: 26, marginLeft: 6, color: C.sub }}>{unit}</span>
    </div>
  </div>
);

const Metrics: React.FC<{ frame: number }> = ({ frame }) => {
  const f = wrap(frame);
  const c = cpu(f);
  const ms = latency(f);
  const rps = Math.round((traffic(f) * 10) / 10) * 10;
  return (
    <div style={{ position: 'absolute', top: 1440, width: '100%', display: 'flex', justifyContent: 'center', gap: 20 }}>
      <Metric label="요청" value={String(rps)} unit="/s" color={rps > 600 ? C.orange : C.text} />
      <Metric label="평균 CPU" value={String(Math.round(c * 100))} unit="%" color={cpuColor(c)} />
      <Metric label="응답 시간" value={String(Math.round(ms))} unit="ms" color={ms > 200 ? C.red : ms > 80 ? C.amber : C.green} />
      <Metric label="서버" value={String(existCount(f))} unit="대" color={C.teal} />
    </div>
  );
};

const Rules: React.FC<{ frame: number }> = ({ frame }) => {
  const rule = phaseAt(frame).rule;
  const pill = (active: boolean, text: string) => (
    <div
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
      {text}
    </div>
  );
  return (
    <div style={{ position: 'absolute', top: 1670, width: '100%', display: 'flex', justifyContent: 'center', gap: 20 }}>
      {pill(rule === 'out', 'CPU > 70%  →  서버 +1')}
      {pill(rule === 'in', 'CPU < 30%  →  서버 −1')}
    </div>
  );
};

/** speed < 1 이면 같은 시뮬레이션을 느리게 재생한다 (내레이션 버전용) */
export const AutoScaling: React.FC<{ speed?: number }> = ({ speed = 1 }) => {
  const frame = (useCurrentFrame() * speed) % DURATION;
  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(ellipse at 50% 40%, #121a2b 0%, ${C.bg} 70%)`,
      }}
    >
      <Header frame={frame} />
      <Stage frame={frame} />
      <Metrics frame={frame} />
      <Rules frame={frame} />
      <div
        style={{
          position: 'absolute',
          bottom: 70,
          width: '100%',
          textAlign: 'center',
          fontFamily: FONT,
          fontSize: 28,
          color: C.sub,
        }}
      >
        트래픽에 맞춰 서버 수가 자동으로 늘고 줄어요
      </div>
    </AbsoluteFill>
  );
};
