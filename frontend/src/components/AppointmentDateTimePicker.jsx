
import { useState } from "react";

const hours = Array.from({ length: 12 }, (_, i) => i + 1);
const minutes = Array.from({ length: 60 }, (_, i) => i);

const pad = (value) => String(value).padStart(2, "0");

export default function AppointmentDateTimePicker({ onConfirm }) {
    const [date, setDate] = useState("");
    const [period, setPeriod] = useState("PM");
    const [hour, setHour] = useState("2");
    const [minute, setMinute] = useState("0");
    const [error, setError] = useState("");

    const handleConfirm = () => {
        setError("");

        if (!date) {
            setError("약속 날짜를 선택해 주세요.");
            return;
        }

        // 12시간제를 24시간제로 변환
        const hour24 =
            (Number(hour) % 12) + (period === "PM" ? 12 : 0);

        const appointmentAt =
            `${date}T${pad(hour24)}:${pad(minute)}:00+09:00`;

        const timestamp = new Date(appointmentAt).getTime();

        if (!Number.isFinite(timestamp)) {
            setError("올바른 날짜와 시간을 선택해 주세요.");
            return;
        }

        if (timestamp <= Date.now()) {
            setError("과거 시간은 약속 일시로 설정할 수 없습니다.");
            return;
        }

        // 실제 서버 저장은 부모 컴포넌트에서 담당
        onConfirm?.(appointmentAt);
    };

    return (
        <section className="appointment-picker">
            <h3>약속 일시 설정</h3>

            <label htmlFor="appointment-date">
                약속 날짜
            </label>

            <input
                id="appointment-date"
                type="date"
                value={date}
                onChange={(e) => {
                    setDate(e.target.value);
                    setError("");
                }}
                onClick={(e) => {
                    if (typeof e.currentTarget.showPicker === "function") {
                        e.currentTarget.showPicker();
                    }
                }}
            />

            <p>약속 시간</p>

            <div className="appointment-time-selectors">
                <select
                    aria-label="오전 또는 오후"
                    value={period}
                    onChange={(e) => setPeriod(e.target.value)}
                >
                    <option value="AM">오전</option>
                    <option value="PM">오후</option>
                </select>

                <select
                    aria-label="시"
                    value={hour}
                    onChange={(e) => setHour(e.target.value)}
                >
                    {hours.map((h) => (
                        <option key={h} value={h}>
                            {pad(h)}시
                        </option>
                    ))}
                </select>

                <select
                    aria-label="분"
                    value={minute}
                    onChange={(e) => setMinute(e.target.value)}
                >
                    {minutes.map((m) => (
                        <option key={m} value={m}>
                            {pad(m)}분
                        </option>
                    ))}
                </select>
            </div>

            {error && <p role="alert" style={{ color: "red" }}>{error}</p>}

            <button type="button" onClick={handleConfirm}>
                약속 일시 확인
            </button>
        </section>
    );
}
