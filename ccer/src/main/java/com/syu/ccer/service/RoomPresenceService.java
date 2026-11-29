package com.syu.ccer.service;

import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

// 방별 WebSocket 접속자 관리 (메모리 저장이라 서버 재시작하면 초기화됨)
@Service
public class RoomPresenceService {

    // roomId별 (userId -> 열린 연결 수), 입장 순서 유지
    private final Map<Long, Map<UUID, Integer>> rooms = new HashMap<>();

    public synchronized void connect(Long roomId, UUID userId) {
        rooms.computeIfAbsent(roomId, k -> new LinkedHashMap<>())
                .merge(userId, 1, Integer::sum);
    }

    // 연결 하나가 끊김. 이 사용자의 연결이 모두 끊겼으면 true
    public synchronized boolean disconnect(Long roomId, UUID userId) {
        Map<UUID, Integer> users = rooms.get(roomId);
        if (users == null || !users.containsKey(userId)) {
            return false;
        }

        int remaining = users.get(userId) - 1;
        if (remaining > 0) {
            users.put(userId, remaining); // 다른 탭 연결이 남아 있음
            return false;
        }

        users.remove(userId);
        if (users.isEmpty()) {
            rooms.remove(roomId);
        }
        return true;
    }

    public synchronized boolean isOnline(Long roomId, UUID userId) {
        Map<UUID, Integer> users = rooms.get(roomId);
        return users != null && users.containsKey(userId);
    }

    public synchronized List<String> onlineUserIds(Long roomId) {
        Map<UUID, Integer> users = rooms.get(roomId);
        List<String> result = new ArrayList<>();
        if (users != null) {
            users.keySet().forEach(id -> result.add(id.toString()));
        }
        return result;
    }
}
