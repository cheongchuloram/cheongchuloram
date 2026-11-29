import { formatDistance } from "../services/placeCategories";

export default function PlaceDetailCard({
    place,
    category,
    onShowOnMap,
    onDirections,
}) {
    if (!place) return null;

    return (
        <div className="place-detail-card">
            <div className="place-detail-thumb">{category?.icon || "📍"}</div>

            <div className="place-detail-info">
                <strong>{place.placeName}</strong>
                <span>{place.roadAddress || place.address}</span>
                <span className="place-detail-meta">
                    {formatDistance(place.distance)}
                    {place.categoryLabel && ` · ${place.categoryLabel}`}
                </span>
            </div>

            <div className="place-detail-actions">
                <button
                    type="button"
                    className="place-detail-btn outline"
                    onClick={onShowOnMap}
                >
                    📍 지도에서 보기
                </button>
                <button
                    type="button"
                    className="place-detail-btn primary"
                    onClick={onDirections}
                >
                    ➤ 길찾기
                </button>
            </div>
        </div>
    );
}