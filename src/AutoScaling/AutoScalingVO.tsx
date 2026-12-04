// 내레이션 버전: 같은 시뮬레이션을 느리게 늘리고, 장면마다 읽어 주는 음성과 BGM을 얹는다.
// 음성 파일은 public/voice/, BGM은 public/ 에 있다.
import React from 'react';
import { Audio, Sequence, interpolate, staticFile } from 'remotion';
import { AutoScaling } from './AutoScaling';
import { DURATION, FPS } from './sim';

export type Line = [sec: number, file: string, length: number];
export type Bgm = { file: string; startFrom: number; bed: number; duck: number };
export type VOProps = { seconds: number; lines: Line[]; bgm?: Bgm };

// 장면 시각 = sim.ts PHASES 프레임 ÷ (DURATION / 전체 프레임) ÷ 30

/** AI 음성(edge-tts) 시안: 26초 */
export const TTS_VO: VOProps = {
  seconds: 26,
  lines: [
    [0.3, 'v0.mp3', 3.62], // 트래픽이 몰리면, 서버는 어떻게 버틸까요?
    [4.1, 'v1.mp3', 3.36], // 요청이 폭증하면 CPU가 한계에 닿아요.
    [8.4, 'v2.mp3', 4.54], // CPU가 70%를 넘으면, 서버가 자동으로 늘어나요.
    [13.4, 'v3.mp3', 4.13], // 여섯 대가 부하를 나눠 받으니, 응답도 다시 빨라져요.
    [18.3, 'v4.mp3', 4.49], // 트래픽이 빠지면, 남는 서버는 반납해서 비용을 아끼죠.
    [23.0, 'v5.mp3', 2.81], // 이게 바로, 오토스케일링이에요.
  ],
};

/** 직접 녹음 + Suno BGM: 23초 (급증 3.1초, 서버 추가 7.7초, 6대 12.5초, 감소 16.4초, 복귀 21.5초) */
export const MY_VO: VOProps = {
  seconds: 23,
  lines: [
    [0.3, 'me0.wav', 2.63],
    [3.2, 'me1.wav', 3.13],
    [7.4, 'me2.wav', 3.99],
    [12.0, 'me3.wav', 3.85],
    [16.2, 'me4.wav', 4.0],
    [20.6, 'me5.wav', 2.07],
  ],
  // bed: 말이 없을 때 음량, duck: 말할 때 음량
  bgm: { file: 'bgm.mp3', startFrom: 2, bed: 0.22, duck: 0.09 },
};

const RAMP = 0.25; // 음량이 바뀌는 데 걸리는 초

/** 말소리 구간에서는 BGM을 줄이고(덕킹), 처음과 끝은 페이드 */
export function bgmVolume(f: number, { seconds, lines, bgm }: VOProps & { bgm: Bgm }): number {
  const t = f / FPS;
  let talk = 0; // 0 = 말 없음, 1 = 말하는 중
  for (const [sec, , len] of lines) {
    const k = interpolate(t, [sec - RAMP, sec, sec + len, sec + len + RAMP], [0, 1, 1, 0], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    talk = Math.max(talk, k);
  }
  const fade = interpolate(t, [0, 0.5, seconds - 1.5, seconds], [0, 1, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return (bgm.bed + (bgm.duck - bgm.bed) * talk) * fade;
}

export const AutoScalingVO: React.FC<VOProps> = (props) => {
  const { seconds, lines, bgm } = props;
  return (
    <>
      <AutoScaling speed={DURATION / (seconds * FPS)} />
      {bgm && (
        <Audio
          src={staticFile(bgm.file)}
          startFrom={Math.round(bgm.startFrom * FPS)}
          volume={(f) => bgmVolume(f, { ...props, bgm })}
        />
      )}
      {lines.map(([sec, file]) => (
        <Sequence key={file} from={Math.round(sec * FPS)} layout="none">
          <Audio src={staticFile(`voice/${file}`)} />
        </Sequence>
      ))}
    </>
  );
};
