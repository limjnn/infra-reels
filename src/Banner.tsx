// 유튜브 채널 배너 (2048x1152). 모든 기기에서 보이는 곳은 가운데 1235x338 (x 406~1641, y 407~745)뿐이라
// 로고는 그 안 가운데 두고(글자 없음), 바깥은 PC·TV에서만 보이는 장식(서버 랙, 클라우드, 네트워크 선)으로 채운다.
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Logo } from './Logo';
import { C } from './theme';

const BW = 2048;
const BH = 1152;
const MID = BH / 2;

// 작은 서버 랙 아이콘
const Rack: React.FC<{ x: number; y: number; s?: number; o?: number }> = ({ x, y, s = 1, o = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} opacity={o}>
    <rect width={150} height={190} rx={16} fill={C.panel} stroke={C.blue} strokeWidth={5} />
    {[0, 1, 2].map((i) => (
      <g key={i} transform={`translate(0 ${28 + i * 52})`}>
        <rect x={20} y={0} width={70} height={12} rx={6} fill={C.line} />
        <circle cx={110} cy={6} r={7} fill={i === 2 ? C.amber : C.green} />
        <circle cx={130} cy={6} r={7} fill={C.green} />
      </g>
    ))}
  </g>
);

// 작은 클라우드 아이콘 (로고와 같은 모양)
const Cloud: React.FC<{ x: number; y: number; s?: number; o?: number }> = ({ x, y, s = 1, o = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} opacity={o}>
    <path
      d="M0 62 a48 48 0 0 1 60 -62 a62 62 0 0 1 112 22 a42 42 0 0 1 6 82 h-170 a42 42 0 0 1 -8 -42 z"
      fill={C.panel}
      stroke={C.teal}
      strokeWidth={8}
      strokeLinejoin="round"
    />
  </g>
);

export const Banner: React.FC = () => (
  <AbsoluteFill style={{ background: C.bg }}>
    <svg width={BW} height={BH} viewBox={`0 0 ${BW} ${BH}`} style={{ position: 'absolute' }}>
      <defs>
        <radialGradient id="bannerBg" cx="50%" cy="50%" r="60%">
          <stop offset="0%" stopColor="#1b2a4a" />
          <stop offset="100%" stopColor={C.bg} />
        </radialGradient>
        <pattern id="grid" width={64} height={64} patternUnits="userSpaceOnUse">
          <path d="M64 0 H0 V64" fill="none" stroke={C.line} strokeWidth={1.5} opacity={0.45} />
        </pattern>
      </defs>
      <rect width={BW} height={BH} fill="url(#bannerBg)" />
      <rect width={BW} height={BH} fill="url(#grid)" />

      {/* 가로로 흐르는 네트워크 선 */}
      <path d={`M0 ${MID - 120} H${BW}`} stroke={C.teal} strokeWidth={6} strokeDasharray="4 22" strokeLinecap="round" opacity={0.35} />
      <path d={`M0 ${MID + 130} H${BW}`} stroke={C.blue} strokeWidth={6} strokeDasharray="4 22" strokeLinecap="round" opacity={0.3} />

      {/* 왼쪽 장식: 서버 랙 → 클라우드 */}
      <Rack x={70} y={MID - 95} s={1} />
      <Rack x={250} y={MID - 60} s={0.75} o={0.7} />
      <path d={`M220 ${MID - 60} C280 ${MID - 200} 330 ${MID - 230} 360 ${MID - 250}`} fill="none" stroke={C.teal} strokeWidth={6} strokeDasharray="4 18" strokeLinecap="round" opacity={0.8} />
      <Cloud x={120} y={MID - 330} s={1.1} o={0.9} />

      {/* 오른쪽 장식 */}
      <Rack x={1830} y={MID - 95} s={1} />
      <Rack x={1690} y={MID - 40} s={0.75} o={0.7} />
      <Cloud x={1760} y={MID + 190} s={1.1} o={0.9} />
      <path d={`M1905 ${MID + 95} C1910 ${MID + 140} 1880 ${MID + 170} 1860 ${MID + 195}`} fill="none" stroke={C.teal} strokeWidth={6} strokeDasharray="4 18" strokeLinecap="round" opacity={0.8} />

      {/* 위아래 멀리 보이는 장식 (TV에서만) */}
      <Cloud x={560} y={170} s={1.3} o={0.35} />
      <Cloud x={1320} y={240} s={1} o={0.3} />
      <Rack x={900} y={880} s={0.9} o={0.3} />
      <Rack x={1250} y={900} s={0.8} o={0.25} />
    </svg>

    {/* 안전 영역 가운데: 로고만 (글자는 넣지 않음) */}
    <div
      style={{
        position: 'absolute',
        left: 406,
        top: 407,
        width: 1235,
        height: 338,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <div
        style={{
          width: 290,
          height: 290,
          borderRadius: '50%',
          overflow: 'hidden',
          position: 'relative',
          flexShrink: 0,
          boxShadow: `0 0 0 6px ${C.teal}, 0 0 50px rgba(45,212,191,0.35)`,
        }}
      >
        <div style={{ width: 1080, height: 1080, transform: `scale(${290 / 1080})`, transformOrigin: 'top left', position: 'absolute' }}>
          <Logo />
        </div>
      </div>
    </div>
  </AbsoluteFill>
);
