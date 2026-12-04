// 프로필 로고 (1080x1080): 안전모 쓴 펭귄 엔지니어가 서버 랙 위에 서 있고, 랙에서 클라우드로 선이 이어진다.
// 인스타그램은 원형으로 잘라 작게 보여 주므로 중요한 모양은 가운데 원 안에 둔다.
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C } from './theme';

const BLACK = '#1c2230';
const BEAK = '#fbbf24';
const FEET = '#f59e0b';

export const Logo: React.FC = () => (
  <AbsoluteFill>
    <svg width={1080} height={1080} viewBox="0 0 1080 1080">
      <defs>
        <radialGradient id="bg" cx="50%" cy="45%" r="65%">
          <stop offset="0%" stopColor="#1b2a4a" />
          <stop offset="100%" stopColor={C.bg} />
        </radialGradient>
        <radialGradient id="body" cx="40%" cy="30%" r="80%">
          <stop offset="0%" stopColor="#3a4358" />
          <stop offset="100%" stopColor={BLACK} />
        </radialGradient>
      </defs>
      <rect width={1080} height={1080} fill="url(#bg)" />

      {/* 펭귄 뒤 밝은 원: 검은 몸이 배경에 묻히지 않게 */}
      <circle cx={540} cy={540} r={330} fill="#2b4170" />
      <circle cx={540} cy={540} r={330} fill="none" stroke="#3b5998" strokeWidth={6} opacity={0.6} />

      {/* 클라우드 + 랙에서 이어지는 네트워크 선 */}
      <path d="M760 820 C900 800 900 560 830 380" fill="none" stroke={C.teal} strokeWidth={14} strokeDasharray="4 26" strokeLinecap="round" />
      <path
        d="M745 330 a48 48 0 0 1 60 -62 a62 62 0 0 1 112 22 a42 42 0 0 1 6 82 h-170 a42 42 0 0 1 -8 -42 z"
        fill={C.panel}
        stroke={C.teal}
        strokeWidth={14}
        strokeLinejoin="round"
      />

      {/* 서버 랙 */}
      <rect x={320} y={770} width={440} height={170} rx={30} fill={C.panel} stroke={C.blue} strokeWidth={14} />
      <rect x={360} y={810} width={240} height={20} rx={10} fill={C.line} />
      <rect x={360} y={875} width={240} height={20} rx={10} fill={C.line} />
      <circle cx={660} cy={820} r={13} fill={C.green} />
      <circle cx={705} cy={820} r={13} fill={C.green} />
      <circle cx={660} cy={885} r={13} fill={C.green} />
      <circle cx={705} cy={885} r={13} fill={C.amber} />

      {/* 펭귄: 날개 (오른쪽은 손 흔들기) */}
      <ellipse cx={360} cy={620} rx={45} ry={100} fill={BLACK} transform="rotate(18 360 620)" />
      <ellipse cx={725} cy={500} rx={45} ry={100} fill={BLACK} transform="rotate(-40 725 500)" />

      {/* 몸 */}
      <ellipse cx={540} cy={570} rx={200} ry={225} fill="url(#body)" />
      {/* 배 */}
      <ellipse cx={540} cy={640} rx={135} ry={145} fill="#f8fafc" />
      {/* 얼굴의 흰 부분 (눈 주변) */}
      <ellipse cx={485} cy={470} rx={70} ry={80} fill="#f8fafc" />
      <ellipse cx={595} cy={470} rx={70} ry={80} fill="#f8fafc" />

      {/* 눈 */}
      <ellipse cx={495} cy={480} rx={30} ry={36} fill={BLACK} />
      <ellipse cx={585} cy={480} rx={30} ry={36} fill={BLACK} />
      <circle cx={505} cy={466} r={11} fill="#fff" />
      <circle cx={595} cy={466} r={11} fill="#fff" />

      {/* 볼터치 */}
      <ellipse cx={430} cy={540} rx={34} ry={20} fill="#f472b6" opacity={0.55} />
      <ellipse cx={650} cy={540} rx={34} ry={20} fill="#f472b6" opacity={0.55} />

      {/* 부리 */}
      <path d="M490 528 Q540 505 590 528 Q560 572 540 574 Q520 572 490 528 Z" fill={BEAK} />

      {/* 발 */}
      <ellipse cx={470} cy={780} rx={62} ry={26} fill={FEET} />
      <ellipse cx={610} cy={780} rx={62} ry={26} fill={FEET} />

      {/* 안전모 */}
      <path d="M375 395 Q380 250 540 245 Q700 250 705 395 Z" fill={C.blue} />
      <rect x={345} y={380} width={390} height={40} rx={20} fill="#2563eb" />
      <rect x={522} y={262} width={36} height={120} rx={18} fill="#60a5fa" />
      <circle cx={540} cy={300} r={11} fill={C.teal} />
    </svg>
  </AbsoluteFill>
);
