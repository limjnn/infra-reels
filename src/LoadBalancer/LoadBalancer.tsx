import React from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from 'remotion';
import { BRAND, C, FONT, MONO, cpuColor } from '../theme';
import { ClientIcon, Metric } from '../AutoScaling/AutoScaling';
import {
  LEG,
  N,
  PARTICLES,
  PING_TRAVEL,
  TRAFFIC,
  cpu,
  failedCount,
  latency,
  lbActive,
  lbTargets,
  phaseAt,
  pingStarts,
  sec,
  serverState,
  T,
  usedServers,
} from './sim';

// ---- 배치 좌표 (오토스케일링 영상과 같은 틀) ----
const CLIENT_X = [300, 540, 780];
const CLIENT_Y = 470;
const LB = { x: 540, top: 760, bottom: 860, w: 340 };
const SERVER = { top: 1090, w: 170, h: 150 };
const SERVER_X = [290, 540, 790];

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeInOut = Easing.inOut(Easing.cubic);
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const PINGS = pingStarts();

/** LB 아래 → 서버 위 베지어 곡선 위의 점 */
function curve(sx: number, k: number): [number, number] {
  const p = [
    [LB.x, LB.bottom],
    [LB.x, LB.bottom + 120],
    [sx, SERVER.top - 120],
    [sx, SERVER.top],
  ];
  const u = 1 - k;
  const b = [u ** 3, 3 * u * u * k, 3 * u * k * k, k ** 3];
  return [b.reduce((s, w, i) => s + w * p[i][0], 0), b.reduce((s, w, i) => s + w * p[i][1], 0)];
}

const toneColor = { sub: C.sub, teal: C.teal, red: C.red };

const Header: React.FC<{ f: number }> = ({ f }) => {
  const phase = phaseAt(f);
  const appear = interpolate(f - phase.from, [0, 8], [0, 1], { extrapolateRight: 'clamp' });
  return (
    <>
      <div style={{ position: 'absolute', top: 56, right: 60, fontFamily: MONO, fontSize: 30, color: C.teal }}>{BRAND}</div>
      <div
        style={{
          position: 'absolute',
          top: 124,
          width: '100%',
          textAlign: 'center',
          fontFamily: FONT,
          fontWeight: 800,
          fontSize: 74,
          color: C.text,
          letterSpacing: -1,
        }}
      >
        <span style={{ background: C.blue, borderRadius: 14, padding: '0 22px', marginRight: 18 }}>Load Balancer</span>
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
          color: toneColor[phase.tone],
          opacity: appear,
          transform: `translateY(${(1 - appear) * 12}px)`,
        }}
      >
        {phase.text}
      </div>
    </>
  );
};

const Stage: React.FC<{ f: number }> = ({ f }) => {
  const on = clamp01((f - sec(T.lbOn)) / 15);
  const targets = lbTargets(f);

  return (
    <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
      {/* 사용자 */}
      <text x={120} y={CLIENT_Y - 70} fill={C.sub} fontFamily={MONO} fontSize={24} letterSpacing={3}>
        USERS
      </text>
      {CLIENT_X.map((x, k) => (
        <ClientIcon key={k} x={x} kind={k} />
      ))}
      {CLIENT_X.map((x, k) => (
        <path key={k} d={`M ${x} ${CLIENT_Y + 60} L ${LB.x} ${LB.top}`} stroke={C.line} strokeWidth={3} strokeDasharray="6 10" />
      ))}

      {/* LB → 서버 선: LB가 보내는 대상만 진하게 */}
      {SERVER_X.map((sx, i) => {
        const pts = Array.from({ length: 21 }, (_, k) => curve(sx, k / 20).join(' ')).join(' L ');
        const live = targets.includes(i);
        return (
          <path
            key={i}
            d={`M ${pts}`}
            stroke={live ? '#2b3a52' : C.line}
            strokeWidth={live ? 4 : 3}
            fill="none"
            strokeDasharray={live ? undefined : '6 10'}
            opacity={live ? 1 : 0.6}
          />
        );
      })}

      {/* 로드밸런서: 처음엔 '없음' 상태, lbOn에 켜진다 */}
      <g>
        <rect
          x={LB.x - LB.w / 2}
          y={LB.top}
          width={LB.w}
          height={LB.bottom - LB.top}
          rx={20}
          fill={C.panel}
          stroke={on > 0 ? C.blue : C.line}
          strokeWidth={4}
          strokeDasharray={on > 0 ? undefined : '10 8'}
          opacity={lerp(0.7, 1, on)}
        />
        {on > 0 && (
          <rect x={LB.x - LB.w / 2} y={LB.top} width={LB.w} height={LB.bottom - LB.top} rx={20} fill="none" stroke={C.blue} strokeWidth={14} opacity={(1 - on) * 0.6} />
        )}
        <text x={LB.x} y={LB.top + 50} textAnchor="middle" fill={on > 0 ? C.text : C.sub} fontFamily={FONT} fontWeight={700} fontSize={36}>
          {on > 0 ? '로드밸런서' : '로드밸런서 없음'}
        </text>
        <text x={LB.x} y={LB.top + 84} textAnchor="middle" fill={C.sub} fontFamily={MONO} fontSize={22}>
          {on > 0 ? `round robin · ${targets.length} targets` : '모든 요청 → 서버 1'}
        </text>
      </g>

      {/* 서버 */}
      {SERVER_X.map((x, i) => {
        const st = serverState(i, f);
        const c = cpu(i, f);
        const top = SERVER.top;
        const col = st === 'down' ? C.red : st === 'recovering' ? C.teal : c < 0.1 ? C.sub : cpuColor(c);
        const blink = st === 'ok' && c > 0.1 && Math.floor((f + i * 5) / 6) % 2 === 0;
        const shake = st === 'down' && f < sec(T.down) + 12 ? Math.sin(f * 2.2) * 6 : 0;
        const queue = st === 'ok' && c > 0.85 ? Math.round(((c - 0.85) / 0.14) * 5) : 0;
        return (
          <g key={i} transform={`translate(${shake} 0)`} opacity={st === 'down' ? 0.75 : 1}>
            <rect
              x={x - SERVER.w / 2}
              y={top}
              width={SERVER.w}
              height={SERVER.h}
              rx={16}
              fill={C.panel}
              stroke={col}
              strokeWidth={4}
              strokeDasharray={st === 'ok' ? undefined : '10 8'}
            />
            {[0, 1, 2].map((r) => (
              <g key={r}>
                <rect x={x - 62} y={top + 24 + r * 40} width={124} height={26} rx={6} fill="#1b2638" />
                <circle cx={x + 44} cy={top + 37 + r * 40} r={5} fill={st === 'ok' && c > 0.1 ? (blink && r === 1 ? '#1b2638' : col) : '#334155'} />
              </g>
            ))}
            {st === 'down' && (
              <path
                d={`M ${x - 40} ${top + 35} L ${x + 40} ${top + 115} M ${x + 40} ${top + 35} L ${x - 40} ${top + 115}`}
                stroke={C.red}
                strokeWidth={14}
                strokeLinecap="round"
              />
            )}
            <text x={x} y={top + SERVER.h + 42} textAnchor="middle" fill={C.text} fontFamily={FONT} fontWeight={700} fontSize={28}>
              서버 {i + 1}
            </text>
            {st === 'ok' ? (
              <>
                <rect x={x - 62} y={top + SERVER.h + 60} width={124} height={12} rx={6} fill="#1f2937" />
                <rect x={x - 62} y={top + SERVER.h + 60} width={124 * c} height={12} rx={6} fill={col} />
                <text x={x} y={top + SERVER.h + 106} textAnchor="middle" fill={col} fontFamily={MONO} fontWeight={700} fontSize={28}>
                  {Math.round(c * 100)}%
                </text>
              </>
            ) : (
              <text x={x} y={top + SERVER.h + 86} textAnchor="middle" fill={col} fontFamily={FONT} fontWeight={700} fontSize={26}>
                {st === 'down' ? '응답 없음' : '복구 중…'}
              </text>
            )}
            {Array.from({ length: queue }).map((_, q) => (
              <circle key={q} cx={x} cy={top - 22 - q * 22} r={8} fill={C.red} opacity={0.9} />
            ))}
          </g>
        );
      })}

      {/* 헬스 체크 신호 + 결과 표시 */}
      {PINGS.map((p0) =>
        SERVER_X.map((sx, i) => {
          const t = f - p0;
          if (t < 0 || t > PING_TRAVEL + 18) return null;
          if (t < PING_TRAVEL) {
            const [x, y] = curve(sx, t / PING_TRAVEL);
            return <rect key={`${p0}-${i}`} x={x - 7} y={y - 7} width={14} height={14} fill={C.teal} transform={`rotate(45 ${x} ${y})`} opacity={0.9} />;
          }
          const ok = serverState(i, p0 + PING_TRAVEL) === 'ok';
          const k = 1 - (t - PING_TRAVEL) / 18;
          return (
            <text
              key={`${p0}-${i}`}
              x={sx + SERVER.w / 2 - 6}
              y={SERVER.top - 14}
              textAnchor="middle"
              fill={ok ? C.teal : C.red}
              fontFamily={FONT}
              fontWeight={800}
              fontSize={38}
              opacity={k}
            >
              {ok ? '✓' : '✕'}
            </text>
          );
        }),
      )}

      {/* 요청 점 */}
      {PARTICLES.map((p) => {
        const t = f - p.emit;
        if (t < 0 || t >= LEG * 2 + (p.fail ? 14 : 0)) return null;
        let x: number;
        let y: number;
        if (t < LEG) {
          const k = easeInOut(t / LEG);
          x = lerp(CLIENT_X[p.client], LB.x, k);
          y = lerp(CLIENT_Y + 60, LB.top, k);
        } else if (t < LEG * 2) {
          [x, y] = curve(SERVER_X[p.server], easeInOut((t - LEG) / LEG));
        } else {
          // 장애 서버에 도착한 요청: 빨간 ✕로 터진다
          const k = (t - LEG * 2) / 14;
          const sx = SERVER_X[p.server];
          return (
            <text key={p.id} x={sx} y={SERVER.top - 6 - k * 30} textAnchor="middle" fill={C.red} fontFamily={FONT} fontWeight={800} fontSize={34} opacity={1 - k}>
              ✕
            </text>
          );
        }
        const hot = cpu(p.server, f) > 0.85;
        const col = hot || (p.fail && t >= LEG) ? C.red : C.orange;
        return (
          <g key={p.id}>
            <circle cx={x} cy={y} r={15} fill={col} opacity={0.18} />
            <circle cx={x} cy={y} r={8} fill={col} />
          </g>
        );
      })}
    </svg>
  );
};

const Metrics: React.FC<{ f: number }> = ({ f }) => {
  const ms = latency(f);
  const used = usedServers(f);
  const failed = failedCount(f);
  return (
    <div style={{ position: 'absolute', top: 1440, width: '100%', display: 'flex', justifyContent: 'center', gap: 20 }}>
      <Metric label="요청" value={String(TRAFFIC * 10)} unit="/s" color={C.orange} />
      <Metric label="응답 시간" value={String(Math.round(ms))} unit="ms" color={ms > 200 ? C.red : ms > 80 ? C.amber : C.green} />
      <Metric label="쓰는 서버" value={`${used}/${N}`} unit="대" color={used === N ? C.teal : C.amber} />
      <Metric label="실패 요청" value={String(failed)} unit="건" color={failed > 0 ? C.red : C.green} />
    </div>
  );
};

const Rules: React.FC<{ f: number }> = ({ f }) => {
  const rule = phaseAt(f).rule;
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
      {pill(rule === 'rr', '라운드 로빈: 차례대로 분배')}
      {pill(rule === 'hc', '헬스 체크: 고장 나면 제외')}
    </div>
  );
};

/** speed < 1 이면 느리게 재생 (녹음 길이에 맞출 때) */
export const LoadBalancer: React.FC<{ speed?: number }> = ({ speed = 1 }) => {
  const f = Math.floor(useCurrentFrame() * speed);
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 40%, #121a2b 0%, ${C.bg} 70%)` }}>
      <Header f={f} />
      <Stage f={f} />
      <Metrics f={f} />
      <Rules f={f} />
      <div style={{ position: 'absolute', bottom: 70, width: '100%', textAlign: 'center', fontFamily: FONT, fontSize: 28, color: C.sub }}>
        요청은 나누고, 고장 난 서버는 피해 가요
      </div>
    </AbsoluteFill>
  );
};
