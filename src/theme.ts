// 모든 릴스가 같이 쓰는 화면 규칙 (algomasterio식 고정 템플릿)
export const BRAND = '@infra_reels'; // 채널 이름이 정해지면 여기만 바꾸면 된다

export const W = 1080;
export const H = 1920;

export const C = {
  bg: '#0a0e17',
  panel: '#111827',
  line: '#243045',
  text: '#e8edf5',
  sub: '#8b97ab',
  blue: '#3b82f6',
  teal: '#2dd4bf',
  green: '#22c55e',
  amber: '#f59e0b',
  red: '#ef4444',
  orange: '#fb923c',
};

export const FONT = '"Pretendard", "Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans CJK KR", sans-serif';
export const MONO = '"JetBrains Mono", Consolas, "Courier New", monospace';

/** CPU 사용률에 따른 상태 색 */
export const cpuColor = (c: number) => (c < 0.6 ? C.green : c < 0.85 ? C.amber : C.red);
