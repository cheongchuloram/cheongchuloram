const API_URL = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

// 약속 일시를 한국 시간 기준 날짜와 시간으로 변환
function toAppointmentPayload(appointmentAt, place = null) {
    const date = new Date(appointmentAt);

    if (Number.isNaN(date.getTime())) {
        throw new Error("올바른 약속 날짜와 시간을 선택해주세요.");
    }

    const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: "Asia/Seoul",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hourCycle: "h23",
    }).formatToParts(date);

    const values = Object.fromEntries(
        parts.map(({ type, value }) => [type, value])
    );

    return {
        appointmentDate: `${values.year}-${values.month}-${values.day}`,
        appointmentTime: `${values.hour}:${values.minute}:${values.second}`,
        placeName: place?.placeName || null,
        address: place?.address || null,
        latitude: place?.latitude ?? null,
        longitude: place?.longitude ?? null,
    };
}

// 백엔드 응답을 기존 MapScreen 형식으로 변환
function normalizeAppointment(data) {
    if (!data) {
        return {
            hasAppointment: false,
            appointmentAt: null,
            status: null,
        };
    }

    const appointmentAt =
        data.appointmentDate && data.appointmentTime
            ? `${data.appointmentDate}T${data.appointmentTime}+09:00`
            : null;

    return {
        ...data,
        hasAppointment: true,
        appointmentAt,
        status: data.status,
    };
}

// 약속 API 공통 요청
async function appointmentRequest(
    roomCode,
    accessToken,
    method,
    appointmentAt,
    place
) {
    if (!roomCode || !accessToken) {
        throw new Error("방 정보 또는 로그인 정보가 없습니다.");
    }

    const payload =
        appointmentAt !== undefined
            ? toAppointmentPayload(appointmentAt, place)
            : undefined;

    const response = await fetch(
        `${API_URL}/api/v2/rooms/${encodeURIComponent(roomCode)}/appointment`,
        {
            method,
            headers: {
                Authorization: `Bearer ${accessToken}`,
                ...(payload
                    ? { "Content-Type": "application/json" }
                    : {}),
            },
            ...(payload
                ? { body: JSON.stringify(payload) }
                : {}),
        }
    );

    // 아직 등록된 약속이 없는 경우
    if (method === "GET" && response.status === 404) {
        return normalizeAppointment(null);
    }

    const data = await response.json().catch(() => null);

    if (!response.ok) {
        throw new Error(
            data?.message ||
            data?.detail ||
            `약속 요청에 실패했습니다. (${response.status})`
        );
    }

    return normalizeAppointment(data);
}

// 저장된 약속 조회
export function getAppointment(roomCode, accessToken) {
    return appointmentRequest(roomCode, accessToken, "GET");
}

// 새로운 약속 생성
export function createAppointment(
    roomCode,
    accessToken,
    appointmentAt,
    place = null
) {
    return appointmentRequest(
        roomCode,
        accessToken,
        "POST",
        appointmentAt,
        place
    );
}

// 기존 약속 수정
export function updateAppointment(
    roomCode,
    accessToken,
    appointmentAt,
    place = null
) {
    return appointmentRequest(
        roomCode,
        accessToken,
        "PUT",
        appointmentAt,
        place
    );
}

// 약속 취소
export function cancelAppointment(roomCode, accessToken) {
    return appointmentRequest(
        roomCode,
        accessToken,
        "DELETE"
    );
}
