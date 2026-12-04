import React from 'react';
import { Composition } from 'remotion';
import { AutoScaling } from './AutoScaling/AutoScaling';
import { AutoScalingVO, MY_VO, TTS_VO } from './AutoScaling/AutoScalingVO';
import { DURATION, FPS } from './AutoScaling/sim';
import { Logo } from './Logo';
import { LoadBalancer } from './LoadBalancer/LoadBalancer';
import { DURATION as LB_DURATION } from './LoadBalancer/sim';
import { MY_LB, LoadBalancerVO } from './LoadBalancer/LoadBalancerVO';
import { H, W } from './theme';

export const Root: React.FC = () => (
  <>
    <Composition id="AutoScaling" component={AutoScaling} durationInFrames={DURATION} fps={FPS} width={W} height={H} />
    <Composition
      id="AutoScalingVO"
      component={AutoScalingVO}
      defaultProps={TTS_VO}
      durationInFrames={TTS_VO.seconds * FPS}
      fps={FPS}
      width={W}
      height={H}
    />
    <Composition
      id="AutoScalingMe"
      component={AutoScalingVO}
      defaultProps={MY_VO}
      durationInFrames={MY_VO.seconds * FPS}
      fps={FPS}
      width={W}
      height={H}
    />
    <Composition id="LoadBalancer" component={LoadBalancer} durationInFrames={LB_DURATION} fps={FPS} width={W} height={H} />
    <Composition
      id="LoadBalancerVO"
      component={LoadBalancerVO}
      defaultProps={MY_LB}
      durationInFrames={Math.round(MY_LB.seconds * FPS)}
      fps={FPS}
      width={W}
      height={H}
    />
    {/* 프로필 로고: npx remotion still src/index.ts Logo out/logo.png */}
    <Composition id="Logo" component={Logo} durationInFrames={1} fps={FPS} width={1080} height={1080} />
  </>
);
