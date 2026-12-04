// 로드밸런서 내레이션 버전: 직접 녹음한 음성 + BGM(말할 때 자동으로 작아짐)
// 문장 위치를 바꾸면 sim.ts의 장면 시각 T도 같이 맞춘다.
import React from 'react';
import { Audio, Sequence, staticFile } from 'remotion';
import { LoadBalancer } from './LoadBalancer';
import { DURATION, FPS } from './sim';
import { VOProps, bgmVolume } from '../AutoScaling/AutoScalingVO';

/** 직접 녹음: 22초 (LB 등장 4.4초, 장애 9초, 제외 11.6초, 복구 15.8초, 재투입 17초) */
export const MY_LB: VOProps = {
  seconds: DURATION / FPS,
  lines: [
    [0.3, 'lbme0.wav', 3.83], // 서버가 여러 대여도, 요청이 한 곳에만 몰리면 소용없어요.
    [4.6, 'lbme1.wav', 3.96], // 로드밸런서는 요청을 서버마다 차례대로 나눠 줘요.
    [9.0, 'lbme2.wav', 2.93], // 그런데 서버 하나가 고장 나면?
    [12.2, 'lbme3.wav', 3.36], // 헬스 체크로 바로 알아채고, 나머지 서버로만 보내요.
    [15.9, 'lbme4.wav', 2.41], // 복구되면 다시 넣어 주죠.
    [18.8, 'lbme5.wav', 2.15], // 이게 바로, 로드밸런서예요.
  ],
  bgm: { file: 'bgm.mp3', startFrom: 48, bed: 0.22, duck: 0.09 },
};

export const LoadBalancerVO: React.FC<VOProps> = (props) => {
  const { seconds, lines, bgm } = props;
  return (
    <>
      <LoadBalancer speed={DURATION / (seconds * FPS)} />
      {bgm && <Audio src={staticFile(bgm.file)} startFrom={Math.round(bgm.startFrom * FPS)} volume={(f) => bgmVolume(f, { ...props, bgm })} />}
      {lines.map(([sec, file]) => (
        <Sequence key={file} from={Math.round(sec * FPS)} layout="none">
          <Audio src={staticFile(`voice/${file}`)} />
        </Sequence>
      ))}
    </>
  );
};
