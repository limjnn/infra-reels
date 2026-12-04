import React from 'react';
import { Composition } from 'remotion';
import { AutoScaling } from './AutoScaling/AutoScaling';
import { AutoScalingVO, MY_VO, TTS_VO } from './AutoScaling/AutoScalingVO';
import { DURATION, FPS } from './AutoScaling/sim';
import { Logo } from './Logo';
import { Banner } from './Banner';
import { LoadBalancer } from './LoadBalancer/LoadBalancer';
import { DURATION as LB_DURATION } from './LoadBalancer/sim';
import { MY_LB, LoadBalancerVO } from './LoadBalancer/LoadBalancerVO';
import * as CacheScene from './Cache/Cache';
import * as CdnScene from './Cdn/Cdn';
import * as QueueScene from './Queue/Queue';
import * as RepScene from './Replication/Replication';
import * as RlScene from './RateLimit/RateLimit';
import * as CbScene from './Breaker/Breaker';
import { withVoice } from './kit';
import { H, W } from './theme';

const SCENES = [
  { id: 'Cache', component: CacheScene.Cache, duration: CacheScene.DURATION, vo: CacheScene.VOICE.vo },
  { id: 'Cdn', component: CdnScene.Cdn, duration: CdnScene.DURATION, vo: CdnScene.VOICE.vo },
  { id: 'Queue', component: QueueScene.Queue, duration: QueueScene.DURATION, vo: QueueScene.VOICE.vo },
  { id: 'Replication', component: RepScene.Replication, duration: RepScene.DURATION, vo: RepScene.VOICE.vo },
  { id: 'RateLimit', component: RlScene.RateLimit, duration: RlScene.DURATION, vo: RlScene.VOICE.vo },
  { id: 'Breaker', component: CbScene.Breaker, duration: CbScene.DURATION, vo: CbScene.VOICE.vo },
].map((s) => ({ ...s, voiced: withVoice(s.component, s.duration) })); // 목소리 버전은 한 번만 만든다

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
    {/* 12/6~12/11 주제: <Id>는 소리 없는 장면, <Id>VO는 내 목소리 + BGM (게시용) */}
    {SCENES.map(({ id, component, duration, vo, voiced }) => (
      <React.Fragment key={id}>
        <Composition id={id} component={component} durationInFrames={duration} fps={FPS} width={W} height={H} />
        <Composition id={`${id}VO`} component={voiced} defaultProps={vo} durationInFrames={duration} fps={FPS} width={W} height={H} />
      </React.Fragment>
    ))}
    {/* 프로필 로고: npx remotion still src/index.ts Logo out/logo.png */}
    <Composition id="Logo" component={Logo} durationInFrames={1} fps={FPS} width={1080} height={1080} />
    {/* 유튜브 배너: npx remotion still src/index.ts Banner out/banner.png */}
    <Composition id="Banner" component={Banner} durationInFrames={1} fps={FPS} width={2048} height={1152} />
  </>
);
