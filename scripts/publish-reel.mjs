// 인스타그램 릴스 게시 스크립트 (Instagram API with Instagram Login)
// 1) 컨테이너 생성 → 2) 영상 처리 완료까지 대기 → 3) 게시
//
// 필요한 환경 변수 (GitHub Secrets 또는 로컬 환경 변수로만 넣는다. 코드·채팅에 적지 않는다)
//   IG_USER_ID       인스타그램 계정 ID
//   IG_ACCESS_TOKEN  액세스 토큰 (통합 로그인 구성의 시스템 사용자 토큰은 만료되지 않음)
//   VIDEO_URL        공개적으로 내려받을 수 있는 mp4 주소
//   CAPTION_FILE     캡션 텍스트 파일 경로
//   DRY_RUN=1        실제 게시 없이 확인만 할 때
//   GRAPH_VERSION    API 버전 (기본 v23.0)
//   GRAPH_HOST       graph.instagram.com 또는 graph.facebook.com (비우면 둘 다 시도해서 되는 쪽을 쓴다)

import { readFileSync } from 'node:fs';

const { IG_USER_ID, IG_ACCESS_TOKEN, VIDEO_URL, CAPTION_FILE, DRY_RUN } = process.env;
const VERSION = process.env.GRAPH_VERSION || 'v23.0';
let API = '';

function need(name, value) {
  if (!value) {
    console.error(`환경 변수 ${name}이(가) 없습니다.`);
    process.exit(1);
  }
  return value;
}

need('IG_USER_ID', IG_USER_ID);
need('IG_ACCESS_TOKEN', IG_ACCESS_TOKEN);
need('VIDEO_URL', VIDEO_URL);
const caption = readFileSync(need('CAPTION_FILE', CAPTION_FILE), 'utf8').trim();

async function call(method, path, params = {}) {
  const url = new URL(`${API}/${path}`);
  const body = new URLSearchParams({ ...params, access_token: IG_ACCESS_TOKEN });
  const res =
    method === 'GET'
      ? await fetch(`${url}?${body}`)
      : await fetch(url, { method, body });
  const json = await res.json();
  if (!res.ok || json.error) {
    // 토큰이 로그에 찍히지 않도록 에러 본문만 출력
    throw new Error(`${method} ${path} 실패: ${JSON.stringify(json.error ?? json)}`);
  }
  return json;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  console.log(`영상: ${VIDEO_URL}`);
  console.log(`캡션:\n${caption}\n`);

  // 토큰과 계정이 맞는지 먼저 확인: 토큰 종류에 따라 맞는 API 주소가 다르다
  const hosts = process.env.GRAPH_HOST ? [process.env.GRAPH_HOST] : ['graph.instagram.com', 'graph.facebook.com'];
  let me = null;
  for (const host of hosts) {
    API = `https://${host}/${VERSION}`;
    try {
      me = await call('GET', IG_USER_ID, { fields: 'username' });
      console.log(`API: ${host}`);
      break;
    } catch (e) {
      console.log(`  ${host}: ${e.message}`);
    }
  }
  if (!me) throw new Error('토큰으로 계정을 조회하지 못했습니다.');
  console.log(`계정: @${me.username}`);

  if (DRY_RUN === '1') {
    console.log('DRY_RUN: 여기서 멈춥니다. 게시하지 않았습니다.');
    return;
  }

  const container = await call('POST', `${IG_USER_ID}/media`, {
    media_type: 'REELS',
    video_url: VIDEO_URL,
    caption,
    share_to_feed: 'true',
  });
  console.log(`컨테이너 생성: ${container.id}`);

  // 인스타그램이 영상을 내려받아 처리하는 동안 기다린다 (최대 10분)
  for (let i = 0; i < 60; i++) {
    await sleep(10_000);
    const { status_code, status } = await call('GET', container.id, { fields: 'status_code,status' });
    console.log(`처리 상태: ${status_code}`);
    if (status_code === 'FINISHED') {
      const post = await call('POST', `${IG_USER_ID}/media_publish`, { creation_id: container.id });
      const info = await call('GET', post.id, { fields: 'permalink' });
      console.log(`게시 완료: ${info.permalink}`);
      return;
    }
    if (status_code === 'ERROR' || status_code === 'EXPIRED') {
      throw new Error(`영상 처리 실패: ${status}`);
    }
  }
  throw new Error('10분 안에 영상 처리가 끝나지 않았습니다.');
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
