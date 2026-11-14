// TODO: 백엔드 GET /api/v1/rooms/{roomId}/members 확정 시 fetch로 교체
// 응답 한 건의 형태 (2.3.7 WebSocket 동기화에서도 동일하게 사용할 예정):
// { userId, nickname, color, address, lat, lng, isHost, me, hasOrigin }

export async function getRoomMembers() {
  return [
    { userId: 1, nickname: "방장", color: "#f4a6a6", address: "서울 노원구", lat: 37.65, lng: 127.06, isHost: true, me: true, hasOrigin: true },
    { userId: 2, nickname: "참여자A", color: "#f6c9a0", address: "서울 강남구", lat: 37.4979, lng: 127.0276, isHost: false, hasOrigin: true },
    { userId: 3, nickname: "참여자B", color: "#f7e27a", address: null, lat: null, lng: null, isHost: false, hasOrigin: false },
  ];
}