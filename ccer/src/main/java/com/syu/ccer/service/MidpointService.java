
package com.syu.ccer.service;

import com.syu.ccer.dto.CoordinateRequest;
import com.syu.ccer.dto.MidpointRequest;
import com.syu.ccer.entity.Place;
import com.syu.ccer.repository.PlaceRepository;
import org.locationtech.jts.geom.Coordinate;
import org.locationtech.jts.geom.Geometry;
import org.springframework.stereotype.Service;

import java.util.Comparator;
import java.util.List;

@Service
public class MidpointService {

    // 지구 평균 반지름 (km)
    private static final double EARTH_RADIUS_KM = 6371.0088;

    private final PlaceRepository placeRepository;

    public MidpointService(PlaceRepository placeRepository) {
        this.placeRepository = placeRepository;
    }

    // 공평한 이동거리 기준 중간 지점 TOP 3 추천
    public List<CandidateResult> recommend(MidpointRequest request) {

        // 1. Supabase에서 후보역 조회
        List<Place> candidates =
                placeRepository.findByCategoryOrderByNameAsc("중간지점후보");

        if (candidates.isEmpty()) {
            return List.of();
        }

        // 2. 후보역마다 출발지와의 거리 계산
        return candidates.stream()
                .filter(place ->
                        place.getLocation() != null
                                && !place.getLocation().isEmpty()
                                && place.getLocation().getSRID() == 4326
                )
                .map(place -> {

                    Geometry geometry = place.getLocation();
                    Coordinate coordinate = geometry.getCoordinate();

                    // PostGIS 좌표: X = 경도, Y = 위도
                    double latitude = coordinate.y;
                    double longitude = coordinate.x;

                    double totalDistance = 0;
                    double maxDistance = 0;

                    // 모든 출발지에서 후보역까지 거리 계산
                    for (CoordinateRequest start : request.locations()) {

                        double distance = calculateDistance(
                                start.latitude(),
                                start.longitude(),
                                latitude,
                                longitude
                        );

                        totalDistance += distance;

                        // 가장 멀리 이동하는 사람의 거리
                        maxDistance = Math.max(maxDistance, distance);
                    }

                    return new CandidateResult(
                            place.getId(),
                            place.getName(),
                            latitude,
                            longitude,
                            totalDistance,
                            maxDistance
                    );
                })

                // 3. 공평한 이동거리 기준 정렬
                // 가장 먼 사람의 거리가 짧은 순서
                // 같으면 전체 이동거리 합계가 짧은 순서
                .sorted(
                        Comparator.comparingDouble(
                                CandidateResult::maxDistanceKm
                        ).thenComparingDouble(
                                CandidateResult::totalDistanceKm
                        )
                )

                // 4. 상위 3곳 추천
                .limit(3)

                // 5. 응답 거리 소수점 둘째 자리까지 표시
                .map(result -> new CandidateResult(
                        result.id(),
                        result.name(),
                        result.latitude(),
                        result.longitude(),
                        roundDistance(result.totalDistanceKm()),
                        roundDistance(result.maxDistanceKm())
                ))
                .toList();
    }

    // 두 좌표 사이의 직선거리 계산 (Haversine 공식)
    private double calculateDistance(
            double lat1,
            double lon1,
            double lat2,
            double lon2
    ) {
        double dLat = Math.toRadians(lat2 - lat1);
        double dLon = Math.toRadians(lon2 - lon1);

        double a =
                Math.pow(Math.sin(dLat / 2), 2)
                        + Math.cos(Math.toRadians(lat1))
                        * Math.cos(Math.toRadians(lat2))
                        * Math.pow(Math.sin(dLon / 2), 2);

        a = Math.max(0, Math.min(1, a));

        return 2 * EARTH_RADIUS_KM
                * Math.atan2(
                Math.sqrt(a),
                Math.sqrt(1 - a)
        );
    }

    // 거리 소수점 둘째 자리까지 반올림
    private double roundDistance(double distance) {
        return Math.round(distance * 100.0) / 100.0;
    }

    // 추천 결과 응답 DTO
    public record CandidateResult(
            Long id,
            String name,
            double latitude,
            double longitude,
            double totalDistanceKm,
            double maxDistanceKm
    ) {
    }
}
