// TODO: 로그인(2.2.4) 연동 후 로그인 사용자 정보로 교체
const KEY = "ccer_dev_user";

export function getDevUser() {
  try {
    const saved = sessionStorage.getItem(KEY);
    if (saved) return JSON.parse(saved);
  } catch {
    // 저장소를 못 읽으면 새로 만든다
  }
  const suffix = Math.random().toString(36).slice(2, 7);
  const user = { userId: `dev-${suffix}`, nickname: `참여자${suffix.slice(0, 2).toUpperCase()}` };
  try {
    sessionStorage.setItem(KEY, JSON.stringify(user));
  } catch {
    // 무시
  }
  return user;
}