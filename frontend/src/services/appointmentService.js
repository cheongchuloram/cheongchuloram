
const API_URL = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

async function appointmentRequest(roomId, accessToken, method, appointmentAt) {
    if (!roomId || !accessToken) {
        throw new Error("방 정보 또는 로그인 정보가 없습니다.");
    }

    const response = await fetch(
        `${API_URL}/api/rooms/${roomId}/appointment`,
        {
            method,
            headers: {
                Authorization: `Bearer ${accessToken}`,
                ...(appointmentAt !== undefined
                    ? { "Content-Type": "application/json" }
                    : {}),
            },
            ...(appointmentAt !== undefined
                ? { body: JSON.stringify({ appointmentAt }) }
                : {}),
        }
    );

    const data = await response.json().catch(() => null);

    if (!response.ok) {
        throw new Error(
            data?.message ||
            data?.detail ||
            `약속 요청에 실패했습니다. (${response.status})`
        );
    }

    return data;
}

// 저장된 약속 조회
export function getAppointment(roomId, accessToken) {
    return appointmentRequest(roomId, accessToken, "GET");
}

// 새로운 약속 생성
export function createAppointment(roomId, accessToken, appointmentAt) {
    return appointmentRequest(roomId, accessToken, "POST", appointmentAt);
}

// 기존 약속 수정
export function updateAppointment(roomId, accessToken, appointmentAt) {
    return appointmentRequest(roomId, accessToken, "PUT", appointmentAt);
}

// 약속 취소
export function cancelAppointment(roomId, accessToken) {
    return appointmentRequest(roomId, accessToken, "DELETE");
}
