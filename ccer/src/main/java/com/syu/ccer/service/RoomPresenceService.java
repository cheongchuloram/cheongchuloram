package com.syu.ccer.service;

import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 방별 접속 참여자 상태를 메모리로 관리한다. (DB 미사용, 서버 재시작 시 초기화)
 */
@Service
public class RoomPresenceService {

    private static final String[] COLORS = {
            "#f4a6a6", "#f6c9a0", "#f7e27a", "#b5e08a", "#7fdce3", "#c4b5fd"
    };

    // 서울 대략 범위 (프론트 utils/seoulRange.js와 같은 값)
    private static final double MIN_LAT = 37.413;
    private static final double MAX_LAT = 37.715;
    private static final double MIN_LNG = 126.734;
    private static final double MAX_LNG = 127.19;

    private static class Member {
        final String userId;
        String nickname;
        final String color;
        Double lat;
        Double lng;
        String address;
        boolean host;
        int connections;

        Member(String userId, String nickname, String color, boolean host) {
            this.userId = userId;
            this.nickname = nickname;
            this.color = color;
            this.host = host;
        }
    }

    // roomId -> (userId -> Member), 들어온 순서 유지
    private final Map<String, Map<String, Member>> rooms = new HashMap<>();

    public synchronized void join(String roomId, String userId, String nickname) {
        Map<String, Member> members = rooms.computeIfAbsent(roomId, k -> new LinkedHashMap<>());
        Member member = members.get(userId);
        if (member == null) {
            member = new Member(userId, nickname, COLORS[members.size() % COLORS.length], members.isEmpty());
            members.put(userId, member);
        } else {
            member.nickname = nickname;
        }
        member.connections++;
    }

    /** 연결 하나가 끊겼을 때 호출한다. 남은 연결이 없으면 참여자를 제거한다. */
    public synchronized void leave(String roomId, String userId) {
        Map<String, Member> members = rooms.get(roomId);
        if (members == null) {
            return;
        }
        Member member = members.get(userId);
        if (member == null) {
            return;
        }
        member.connections--;
        if (member.connections > 0) {
            return; // 같은 사용자의 다른 탭/재연결이 남아 있음
        }
        members.remove(userId);
        if (members.isEmpty()) {
            rooms.remove(roomId);
            return;
        }
        if (member.host) {
            members.values().iterator().next().host = true; // 가장 먼저 들어온 사람에게 임시 위임
        }
    }

    public synchronized boolean updateOrigin(String roomId, String userId, Double lat, Double lng, String address) {
        if (!isValidSeoul(lat, lng)) {
            return false;
        }
        Map<String, Member> members = rooms.get(roomId);
        Member member = members == null ? null : members.get(userId);
        if (member == null) {
            return false;
        }
        member.lat = lat;
        member.lng = lng;
        member.address = (address != null && address.length() > 100) ? address.substring(0, 100) : address;
        return true;
    }

    public synchronized List<Map<String, Object>> snapshot(String roomId) {
        List<Map<String, Object>> result = new ArrayList<>();
        Map<String, Member> members = rooms.get(roomId);
        if (members == null) {
            return result;
        }
        for (Member m : members.values()) {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("userId", m.userId);
            item.put("nickname", m.nickname);
            item.put("color", m.color);
            item.put("address", m.address);
            item.put("lat", m.lat);
            item.put("lng", m.lng);
            item.put("isHost", m.host);
            item.put("hasOrigin", m.lat != null && m.lng != null);
            result.add(item);
        }
        return result;
    }

    private boolean isValidSeoul(Double lat, Double lng) {
        return lat != null && lng != null
                && Double.isFinite(lat) && Double.isFinite(lng)
                && lat >= MIN_LAT && lat <= MAX_LAT
                && lng >= MIN_LNG && lng <= MAX_LNG;
    }
}