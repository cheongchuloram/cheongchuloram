import { useEffect, useMemo, useState } from "react";

const API_URL = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

function formatDateTime(isoString) {
    if (!isoString) return "";
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return isoString;
    return date.toLocaleString("ko-KR", {
        year: "numeric",
        month: "long",
        day: "numeric",
        weekday: "short",
        hour: "2-digit",
        minute: "2-digit",
    });
}

function toDefaultLocalInput() {
    const now = new Date(Date.now() + 60 * 60 * 1000);
    now.setMinutes(0, 0, 0);
    const offset = now.getTimezoneOffset() * 60000;
    return new Date(now.getTime() - offset).toISOString().slice(0, 16);
}

export default function AppointmentModal({
                                             isOpen,
                                             onClose,
                                             roomCode,
                                             roomTitle,
                                             accessToken,
                                             meetingPoints = [],
                                             selectedPlace = null,
                                             appointments = [],
                                             onAppointmentCreated,
                                         }) {
    const candidatePlaces = useMemo(() => {
        const list = [];

        if (Array.isArray(meetingPoints)) {
            meetingPoints.forEach((pt, idx) => {
                const name = pt.stationName || pt.name || pt.placeName || `추천 지점 ${idx + 1}`;
                const lat = Number(pt.lat ?? pt.latitude);
                const lng = Number(pt.lng ?? pt.longitude);
                if (Number.isFinite(lat) && Number.isFinite(lng)) {
                    list.push({
                        key: `rec-${idx}-${name}`,
                        placeName: name,
                        address: pt.address || pt.line || "추천 중간 지점",
                        latitude: lat,
                        longitude: lng,
                    });
                }
            });
        }

        if (
            selectedPlace &&
            selectedPlace.lat != null &&
            selectedPlace.lng != null &&
            Number.isFinite(Number(selectedPlace.lat)) &&
            Number.isFinite(Number(selectedPlace.lng))
        ) {
            const selName = selectedPlace.placeName || selectedPlace.name || selectedPlace.address || "선택한 위치";
            const exists = list.some(
                (item) =>
                    Math.abs(item.latitude - Number(selectedPlace.lat)) < 0.0001 &&
                    Math.abs(item.longitude - Number(selectedPlace.lng)) < 0.0001
            );
            if (!exists) {
                list.unshift({
                    key: "selected-place",
                    placeName: selName,
                    address: selectedPlace.address || "지도에서 선택한 위치",
                    latitude: Number(selectedPlace.lat),
                    longitude: Number(selectedPlace.lng),
                });
            }
        }

        return list;
    }, [meetingPoints, selectedPlace]);

    const [selectedKey, setSelectedKey] = useState("");
    const [customPlaceName, setCustomPlaceName] = useState("");
    const [dateTimeLocal, setDateTimeLocal] = useState(toDefaultLocalInput);
    const [memo, setMemo] = useState("");
    const [step, setStep] = useState("form"); // "form" | "confirm"
    const [submitting, setSubmitting] = useState(false);
    const [errorMsg, setErrorMsg] = useState("");

    useEffect(() => {
        if (!isOpen) return;
        setStep("form");
        setErrorMsg("");
        if (candidatePlaces.length > 0) {
            setSelectedKey(candidatePlaces[0].key);
            setCustomPlaceName(candidatePlaces[0].placeName);
        } else {
            setSelectedKey("");
            setCustomPlaceName("");
        }
    }, [isOpen, candidatePlaces]);

    if (!isOpen) return null;

    const chosenCandidate = candidatePlaces.find((p) => p.key === selectedKey) || null;
    const finalPlaceName = (customPlaceName || chosenCandidate?.placeName || "").trim();
    const finalAddress = chosenCandidate?.address || "서울특별시";
    const finalLat = chosenCandidate?.latitude ?? 37.543;
    const finalLng = chosenCandidate?.longitude ?? 127.074;

    const handleGoConfirm = (e) => {
        e.preventDefault();
        setErrorMsg("");

        if (!finalPlaceName) {
            setErrorMsg("약속 장소명을 입력해주세요.");
            return;
        }
        if (!dateTimeLocal) {
            setErrorMsg("약속 날짜와 시간을 선택해주세요.");
            return;
        }

        setStep("confirm");
    };

    const handleConfirmSubmit = async () => {
        if (!roomCode || !accessToken) {
            setErrorMsg("방 정보 또는 로그인 인증 정보가 없습니다.");
            return;
        }

        setSubmitting(true);
        setErrorMsg("");

        try {
            const scheduledIso = new Date(dateTimeLocal).toISOString();
            const response = await fetch(`${API_URL}/api/rooms/${roomCode}/appointments`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${accessToken}`,
                },
                body: JSON.stringify({
                    placeName: finalPlaceName,
                    address: finalAddress,
                    latitude: finalLat,
                    longitude: finalLng,
                    scheduledAt: scheduledIso,
                    memo: memo.trim() || null,
                }),
            });

            if (!response.ok) {
                const text = await response.text();
                throw new Error(text || `약속 생성 실패 (${response.status})`);
            }

            const created = await response.json();
            onAppointmentCreated?.(created);
            setMemo("");
            setStep("form");
            onClose?.();
        } catch (err) {
            setErrorMsg(err.message || "약속 생성 중 오류가 발생했습니다.");
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div
            style={{
                position: "fixed",
                inset: 0,
                backgroundColor: "rgba(15, 23, 42, 0.55)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                zIndex: 1000,
                padding: "16px",
            }}
        >
            <div
                style={{
                    width: "100%",
                    maxWidth: "480px",
                    maxHeight: "88vh",
                    overflowY: "auto",
                    backgroundColor: "#ffffff",
                    borderRadius: "16px",
                    padding: "24px",
                    boxShadow: "0 20px 50px rgba(0, 0, 0, 0.25)",
                }}
            >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
                    <div>
                        <h3 style={{ margin: 0, fontSize: "19px", color: "#0f172a" }}>
                            {step === "form" ? "약속 만들기" : "약속 내용 확인"}
                        </h3>
                        <p style={{ margin: "4px 0 0", fontSize: "13px", color: "#64748b" }}>
                            {roomTitle} · 코드 {roomCode}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        style={{
                            border: "none",
                            background: "#f1f5f9",
                            borderRadius: "8px",
                            padding: "6px 10px",
                            cursor: "pointer",
                            fontWeight: "bold",
                        }}
                    >
                        닫기
                    </button>
                </div>

                {appointments.length > 0 && (
                    <div
                        style={{
                            backgroundColor: "#f8fafc",
                            border: "1px solid #e2e8f0",
                            borderRadius: "12px",
                            padding: "12px 14px",
                            marginBottom: "18px",
                        }}
                    >
                        <div style={{ fontSize: "13px", fontWeight: 700, color: "#1e293b", marginBottom: "8px" }}>
                            확정된 방 약속 ({appointments.length}건)
                        </div>
                        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                            {appointments.map((apt) => (
                                <div
                                    key={apt.id}
                                    style={{
                                        backgroundColor: "#ffffff",
                                        border: "1px solid #e2e8f0",
                                        borderRadius: "10px",
                                        padding: "10px 12px",
                                        fontSize: "13px",
                                    }}
                                >
                                    <div style={{ fontWeight: 700, color: "#0f172a" }}>
                                        📍 {apt.placeName}
                                    </div>
                                    <div style={{ color: "#475569", marginTop: "2px" }}>
                                        🕒 {formatDateTime(apt.scheduledAt)}
                                    </div>
                                    {apt.address && (
                                        <div style={{ color: "#64748b", fontSize: "12px", marginTop: "2px" }}>
                                            {apt.address}
                                        </div>
                                    )}
                                    {apt.memo && (
                                        <div style={{ color: "#334155", marginTop: "4px" }}>
                                            📝 {apt.memo}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {step === "form" ? (
                    <form onSubmit={handleGoConfirm} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                        {candidatePlaces.length > 0 && (
                            <div>
                                <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "6px" }}>
                                    후보 장소에서 선택
                                </label>
                                <select
                                    value={selectedKey}
                                    onChange={(e) => {
                                        const nextKey = e.target.value;
                                        setSelectedKey(nextKey);
                                        const found = candidatePlaces.find((p) => p.key === nextKey);
                                        if (found) setCustomPlaceName(found.placeName);
                                    }}
                                    style={{
                                        width: "100%",
                                        padding: "10px 12px",
                                        borderRadius: "10px",
                                        border: "1px solid #cbd5e1",
                                        fontSize: "14px",
                                    }}
                                >
                                    {candidatePlaces.map((p) => (
                                        <option key={p.key} value={p.key}>
                                            {p.placeName} ({p.address})
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}

                        <div>
                            <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "6px" }}>
                                약속 장소명 *
                            </label>
                            <input
                                type="text"
                                value={customPlaceName}
                                onChange={(e) => setCustomPlaceName(e.target.value)}
                                placeholder="예: 건대입구역 2번 출구 앞"
                                style={{
                                    width: "100%",
                                    padding: "10px 12px",
                                    borderRadius: "10px",
                                    border: "1px solid #cbd5e1",
                                    fontSize: "14px",
                                    boxSizing: "border-box",
                                }}
                            />
                        </div>

                        <div>
                            <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "6px" }}>
                                약속 날짜 및 시간 *
                            </label>
                            <input
                                type="datetime-local"
                                value={dateTimeLocal}
                                onChange={(e) => setDateTimeLocal(e.target.value)}
                                style={{
                                    width: "100%",
                                    padding: "10px 12px",
                                    borderRadius: "10px",
                                    border: "1px solid #cbd5e1",
                                    fontSize: "14px",
                                    boxSizing: "border-box",
                                }}
                            />
                        </div>

                        <div>
                            <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "6px" }}>
                                메모 (선택)
                            </label>
                            <textarea
                                rows={3}
                                value={memo}
                                onChange={(e) => setMemo(e.target.value)}
                                placeholder="모임 목적이나 준비물 등을 남겨주세요."
                                style={{
                                    width: "100%",
                                    padding: "10px 12px",
                                    borderRadius: "10px",
                                    border: "1px solid #cbd5e1",
                                    fontSize: "14px",
                                    resize: "vertical",
                                    boxSizing: "border-box",
                                }}
                            />
                        </div>

                        {errorMsg && (
                            <p style={{ margin: 0, color: "#dc2626", fontSize: "13px", fontWeight: 600 }}>
                                {errorMsg}
                            </p>
                        )}

                        <button
                            type="submit"
                            style={{
                                width: "100%",
                                padding: "12px",
                                backgroundColor: "#2563eb",
                                color: "#ffffff",
                                border: "none",
                                borderRadius: "10px",
                                fontSize: "14px",
                                fontWeight: 700,
                                cursor: "pointer",
                            }}
                        >
                            약속 내용 확인하기
                        </button>
                    </form>
                ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                        <div
                            style={{
                                backgroundColor: "#eff6ff",
                                border: "1px solid #bfdbfe",
                                borderRadius: "12px",
                                padding: "16px",
                                fontSize: "14px",
                                lineHeight: 1.6,
                            }}
                        >
                            <div><strong>장소:</strong> {finalPlaceName}</div>
                            <div><strong>주소/안내:</strong> {finalAddress}</div>
                            <div><strong>일시:</strong> {formatDateTime(new Date(dateTimeLocal).toISOString())}</div>
                            <div><strong>메모:</strong> {memo.trim() || "없음"}</div>
                        </div>

                        {errorMsg && (
                            <p style={{ margin: 0, color: "#dc2626", fontSize: "13px", fontWeight: 600 }}>
                                {errorMsg}
                            </p>
                        )}

                        <div style={{ display: "flex", gap: "10px" }}>
                            <button
                                type="button"
                                disabled={submitting}
                                onClick={() => setStep("form")}
                                style={{
                                    flex: 1,
                                    padding: "12px",
                                    backgroundColor: "#e2e8f0",
                                    color: "#0f172a",
                                    border: "none",
                                    borderRadius: "10px",
                                    fontSize: "14px",
                                    fontWeight: 700,
                                    cursor: "pointer",
                                }}
                            >
                                수정하기
                            </button>
                            <button
                                type="button"
                                disabled={submitting}
                                onClick={handleConfirmSubmit}
                                style={{
                                    flex: 1,
                                    padding: "12px",
                                    backgroundColor: "#16a34a",
                                    color: "#ffffff",
                                    border: "none",
                                    borderRadius: "10px",
                                    fontSize: "14px",
                                    fontWeight: 700,
                                    cursor: "pointer",
                                }}
                            >
                                {submitting ? "저장 중..." : "약속 확정하기"}
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}