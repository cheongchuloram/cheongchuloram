package com.syu.ccer.websocket;

import com.syu.ccer.repository.RoomMemberRepository;
import com.syu.ccer.service.RoomPresenceService;
import com.syu.ccer.service.RoomService;
import com.syu.ccer.service.SupabaseTokenService;
import jakarta.annotation.PreDestroy;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.PingMessage;
import org.springframework.web.socket.PongMessage;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.TextWebSocketHandler;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.util.UriComponentsBuilder;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.nio.ByteBuffer;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.TimeUnit;

// 방 참여자 실시간 동기화 (FR-010)
// 접속 후 AUTH 메시지로 로그인 확인, 브라우저를 닫으면 잠깐 기다렸다가 방 나가기 처리
@Component
public class RoomWebSocketHandler extends TextWebSocketHandler {

    private static final Logger log = LoggerFactory.getLogger(RoomWebSocketHandler.class);

    // 새로고침, 잠깐 끊김은 이 시간 안에 다시 연결되면 방에 남음
    static final long LEAVE_GRACE_SECONDS = 10;
    static final long AUTH_TIMEOUT_SECONDS = 5;
    // 창을 닫아도 끊김이 바로 안 올 때가 있어서 서버가 직접 확인
    static final long CHECK_INTERVAL_SECONDS = 5;
    static final long IDLE_TIMEOUT_MILLIS = 25_000;

    static final CloseStatus AUTH_FAILED = new CloseStatus(4401, "unauthorized");
    static final CloseStatus NOT_MEMBER = new CloseStatus(4403, "not a member");

    private static final String ATTR_ROOM_ID = "roomId";
    private static final String ATTR_USER_ID = "userId";
    // 연결을 닫는 이유: away(홈으로 이동, 방 유지) / left(이미 나가기 완료)
    private static final String ATTR_INTENT = "intent";
    private static final String ATTR_LAST_SEEN = "lastSeen";
    private static final String ATTR_CLOSED = "closedHandled";

    // type: AUTH, PING, REFRESH, AWAY, LEAVE
    record ClientMessage(String type, String token) {
    }

    private final RoomPresenceService presence;
    private final SupabaseTokenService tokenService;
    private final RoomService roomService;
    private final RoomMemberRepository memberRepository;
    private final ObjectMapper objectMapper;

    private final Map<Long, Set<WebSocketSession>> roomSessions = new ConcurrentHashMap<>();
    private final Map<String, ScheduledFuture<?>> pendingLeaves = new ConcurrentHashMap<>();
    private final Object lock = new Object();
    private final ScheduledExecutorService scheduler = Executors.newSingleThreadScheduledExecutor(r -> {
        Thread thread = new Thread(r, "room-ws-scheduler");
        thread.setDaemon(true);
        return thread;
    });

    public RoomWebSocketHandler(
            RoomPresenceService presence,
            SupabaseTokenService tokenService,
            RoomService roomService,
            RoomMemberRepository memberRepository,
            ObjectMapper objectMapper
    ) {
        this.presence = presence;
        this.tokenService = tokenService;
        this.roomService = roomService;
        this.memberRepository = memberRepository;
        this.objectMapper = objectMapper;
        scheduler.scheduleAtFixedRate(this::checkConnections,
                CHECK_INTERVAL_SECONDS, CHECK_INTERVAL_SECONDS, TimeUnit.SECONDS);
    }

    @Override
    public void afterConnectionEstablished(WebSocketSession session) throws Exception {
        Long roomId = parseRoomId(session);
        if (roomId == null) {
            session.close(CloseStatus.POLICY_VIOLATION.withReason("invalid roomId"));
            return;
        }
        session.getAttributes().put(ATTR_ROOM_ID, roomId);

        // 정해진 시간 안에 AUTH가 안 오면 끊음
        scheduler.schedule(() -> {
            if (session.isOpen() && session.getAttributes().get(ATTR_USER_ID) == null) {
                close(session, AUTH_FAILED);
            }
        }, AUTH_TIMEOUT_SECONDS, TimeUnit.SECONDS);
    }

    @Override
    protected void handleTextMessage(WebSocketSession session, TextMessage message) {
        touch(session);
        ClientMessage msg;
        try {
            msg = objectMapper.readValue(message.getPayload(), ClientMessage.class);
        } catch (Exception e) {
            sendError(session, "잘못된 메시지 형식입니다.");
            return;
        }
        if (msg == null || msg.type() == null) {
            sendError(session, "잘못된 메시지 형식입니다.");
            return;
        }

        Long roomId = (Long) session.getAttributes().get(ATTR_ROOM_ID);
        UUID userId = (UUID) session.getAttributes().get(ATTR_USER_ID);
        if (roomId == null) {
            return;
        }

        if (userId == null) {
            if ("AUTH".equals(msg.type())) {
                authenticate(session, roomId, msg.token());
            } else {
                close(session, AUTH_FAILED);
            }
            return;
        }

        switch (msg.type()) {
            case "PING" -> send(session, "{\"type\":\"PONG\"}");
            case "REFRESH" -> broadcastChanged(roomId);
            case "AWAY" -> {
                session.getAttributes().put(ATTR_INTENT, "away");
                close(session, CloseStatus.NORMAL);
            }
            case "LEAVE" -> {
                session.getAttributes().put(ATTR_INTENT, "left");
                close(session, CloseStatus.NORMAL);
            }
            default -> sendError(session, "알 수 없는 메시지입니다.");
        }
    }

    private void authenticate(WebSocketSession session, Long roomId, String token) {
        UUID userId;
        try {
            userId = tokenService.getUserId("Bearer " + (token == null ? "" : token));
        } catch (ResponseStatusException e) {
            close(session, AUTH_FAILED);
            return;
        }

        if (!memberRepository.existsByRoomIdAndUserId(roomId, userId)) {
            close(session, NOT_MEMBER);
            return;
        }

        synchronized (lock) {
            if (!session.isOpen()) {
                return;
            }
            session.getAttributes().put(ATTR_USER_ID, userId);
            touch(session);
            cancelPendingLeave(roomId, userId); // 새로고침 후 다시 연결됨
            roomSessions.computeIfAbsent(roomId, k -> ConcurrentHashMap.newKeySet()).add(session);
            presence.connect(roomId, userId);
        }

        log.info("WebSocket 연결: room={}, user={}", roomId, userId);
        send(session, "{\"type\":\"READY\"}");
        broadcastChanged(roomId);
    }

    // 브라우저가 서버 ping에 자동으로 pong 응답
    @Override
    protected void handlePongMessage(WebSocketSession session, PongMessage message) {
        touch(session);
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        handleClosed(session, String.valueOf(status));
    }

    // 끊긴 연결 정리 (같은 연결을 두 번 처리하지 않음)
    private void handleClosed(WebSocketSession session, String reason) {
        Long roomId = (Long) session.getAttributes().get(ATTR_ROOM_ID);
        UUID userId = (UUID) session.getAttributes().get(ATTR_USER_ID);
        if (roomId == null || userId == null) {
            return;
        }
        if (session.getAttributes().putIfAbsent(ATTR_CLOSED, Boolean.TRUE) != null) {
            return;
        }
        Object intent = session.getAttributes().get(ATTR_INTENT);

        boolean lastConnection;
        synchronized (lock) {
            Set<WebSocketSession> sessions = roomSessions.get(roomId);
            if (sessions != null) {
                sessions.remove(session);
                if (sessions.isEmpty()) {
                    roomSessions.remove(roomId);
                }
            }

            lastConnection = presence.disconnect(roomId, userId);
            // 나가기/홈 이동이 아니면 브라우저 이탈로 보고 나가기 예약
            if (lastConnection && intent == null) {
                scheduleLeave(roomId, userId);
            }
        }

        log.info("WebSocket 끊김: room={}, user={}, reason={}, intent={}, last={}",
                roomId, userId, reason, intent, lastConnection);
        broadcastChanged(roomId);
    }

    // 5초마다 ping을 보내고, 오래 응답 없는 연결은 끊긴 걸로 처리
    private void checkConnections() {
        try {
            long now = System.currentTimeMillis();
            for (Set<WebSocketSession> sessions : roomSessions.values()) {
                for (WebSocketSession s : sessions.toArray(new WebSocketSession[0])) {
                    Object lastSeen = s.getAttributes().get(ATTR_LAST_SEEN);
                    boolean idle = lastSeen instanceof Long seen && now - seen > IDLE_TIMEOUT_MILLIS;
                    if (!s.isOpen() || idle || !ping(s)) {
                        close(s, CloseStatus.SESSION_NOT_RELIABLE);
                        handleClosed(s, idle ? "응답 없음" : "연결 끊김");
                    }
                }
            }
        } catch (RuntimeException e) {
            log.warn("연결 확인 중 오류: {}", e.getMessage());
        }
    }

    private boolean ping(WebSocketSession session) {
        synchronized (session) {
            if (!session.isOpen()) {
                return false;
            }
            try {
                session.sendMessage(new PingMessage(ByteBuffer.allocate(0)));
                return true;
            } catch (IOException | RuntimeException e) {
                return false;
            }
        }
    }

    private void touch(WebSocketSession session) {
        session.getAttributes().put(ATTR_LAST_SEEN, System.currentTimeMillis());
    }

    @Override
    public void handleTransportError(WebSocketSession session, Throwable exception) {
        log.warn("WebSocket 전송 오류: {}", String.valueOf(exception));
        close(session, CloseStatus.SESSION_NOT_RELIABLE);
        handleClosed(session, "전송 오류");
    }

    private void scheduleLeave(Long roomId, UUID userId) {
        String key = roomId + ":" + userId;
        ScheduledFuture<?> future = scheduler.schedule(
                () -> leaveIfStillGone(roomId, userId),
                LEAVE_GRACE_SECONDS,
                TimeUnit.SECONDS
        );
        ScheduledFuture<?> previous = pendingLeaves.put(key, future);
        if (previous != null) {
            previous.cancel(false);
        }
    }

    private void cancelPendingLeave(Long roomId, UUID userId) {
        ScheduledFuture<?> future = pendingLeaves.remove(roomId + ":" + userId);
        if (future != null) {
            future.cancel(false);
        }
    }

    private void leaveIfStillGone(Long roomId, UUID userId) {
        synchronized (lock) {
            pendingLeaves.remove(roomId + ":" + userId);
            if (presence.isOnline(roomId, userId)) {
                return;
            }
        }

        try {
            // 방장이면 입장 순서대로 다음 사람에게 위임됨
            roomService.leaveRoom(roomId, userId);
            log.info("브라우저 이탈로 방 나가기 처리: room={}, user={}", roomId, userId);
        } catch (ResponseStatusException e) {
            // 혼자 남은 방장(409), 이미 나간 경우(403) 등은 그대로 둠
            log.info("브라우저 이탈 나가기 생략: room={}, user={}, reason={}", roomId, userId, e.getReason());
            return;
        } catch (RuntimeException e) {
            log.warn("브라우저 이탈 나가기 실패: room={}, user={}", roomId, userId, e);
            return;
        }

        broadcastChanged(roomId);
    }

    // 참여자 목록이 바뀌었다고 알림. 클라이언트는 목록을 다시 불러옴
    private void broadcastChanged(Long roomId) {
        Set<WebSocketSession> sessions = roomSessions.get(roomId);
        if (sessions == null || sessions.isEmpty()) {
            return;
        }
        String payload = objectMapper.writeValueAsString(Map.of(
                "type", "MEMBERS_CHANGED",
                "online", presence.onlineUserIds(roomId)
        ));
        for (WebSocketSession s : sessions) {
            send(s, payload);
        }
    }

    private void sendError(WebSocketSession session, String message) {
        send(session, objectMapper.writeValueAsString(Map.of("type", "ERROR", "message", message)));
    }

    private void send(WebSocketSession session, String payload) {
        synchronized (session) { // 동시에 보내면 에러 나서 동기화
            if (!session.isOpen()) {
                return;
            }
            try {
                session.sendMessage(new TextMessage(payload));
            } catch (IOException e) {
                log.warn("메시지 전송 실패: {}", e.getMessage());
            }
        }
    }

    private void close(WebSocketSession session, CloseStatus status) {
        try {
            session.close(status);
        } catch (IOException e) {
            log.debug("연결 종료 실패: {}", e.getMessage());
        }
    }

    private Long parseRoomId(WebSocketSession session) {
        if (session.getUri() == null) {
            return null;
        }
        String value = UriComponentsBuilder.fromUri(session.getUri()).build()
                .getQueryParams().getFirst(ATTR_ROOM_ID);
        if (value == null || !value.matches("\\d{1,18}")) {
            return null;
        }
        return Long.valueOf(value);
    }

    @PreDestroy
    void shutdown() {
        scheduler.shutdownNow();
    }
}
