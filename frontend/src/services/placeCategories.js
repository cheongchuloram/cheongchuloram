export const PLACE_CATEGORIES = [
    { id: "restaurant", name: "식당", icon: "🍴", code: "FD6" },
    { id: "cafe", name: "카페", icon: "☕", code: "CE7" },
    { id: "culture", name: "문화시설", icon: "🏛️", code: "CT1" },
    { id: "parking", name: "주차장", icon: "🚗", code: "PK6" },
    { id: "lodging", name: "숙박시설", icon: "🛏️", code: "AD5" },
    { id: "attraction", name: "관광명소", icon: "📷", code: "AT4" },
    { id: "bar", name: "술집", icon: "🍷", keyword: "술집" },
    { id: "subway", name: "지하철역", icon: "🚇", code: "SW8" },
];

export const PLACE_SEARCH_RADIUS = 1000; // m
export const PLACE_SEARCH_SIZE = 10;

export function formatDistance(meters) {
    const value = Number(meters);

    if (!Number.isFinite(value)) return "";

    if (value < 1000) {
        return `약 ${Math.max(10, Math.round(value / 10) * 10)}m`;
    }

    return `약 ${(value / 1000).toFixed(1)}km`;
}