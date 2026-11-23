package com.syu.ccer.websocket;

import com.syu.ccer.service.RoomPresenceService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.MultiValueMap;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.TextWebSocketHandler;
import org.springframework.web.util.UriComponentsBuilder;
import org.springframework.web.util.UriUtils;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Pattern;

@Component
public class RoomWebSocketHandler extends TextWebSocketHandler {

    private static final Logger log = LoggerFactory.getLogger(RoomWebSocketHandler.class);
    private static final Pattern ID_PATTERN = Pattern.compile("^[A-Za-z0-9_-]{1,64}$");

    /** 클라이언트가 보내는 메시지: PING | ORIGIN_UPDATE | LEAVE */
    record ClientMessage(String type, Double lat, Double lng, String address) {
    }

    private final RoomPresenceService presence;
    private final ObjectMapper objectMapper;
    private final Map<String, Set<WebSocketSession>> roomSessions = new ConcurrentHashMap<>();

    public RoomWebSocketHandler(RoomPresenceService presence, ObjectMapper objectMapper) {
        this.presence = presence;
        this.objectMapper = objectMapper;
    }

    @Override
    public synchronized void afterConnectionEstablished(WebSocketSession session) throws Exception {
        MultiValueMap<String, String> params =
                UriComponentsBuilder.fromUri(session.getUri()).build().getQueryParams();

        String roomId = decode(params.getFirst("roomId"));
        String userId = decode(params.getFirst("userId"));
        String nickname = decode(params.getFirst("nickname"));

        if (!isValidId(roomId) || !isValidId(userId)) {
            session.close(CloseStatus.POLICY_VIOLATION.withReason("invalid params"));
            return;
        }
        if (nickname == null || nickname.isBlank()) {
            nickname = "참여자";
        }
        nickname = nickname.trim();
        if (nickname.length() > 20) {
            nickname = nickname.substring(0, 20);
        }

        session.getAttributes().put("roomId", roomId);
        session.getAttributes().put("userId", userId);

        roomSessions.computeIfAbsent(roomId, k -> ConcurrentHashMap.newKeySet()).add(session);
        presence.join(roomId, userId, nickname);
        broadcast(roomId);
    }

    @Override
    protected synchronized void handleTextMessage(WebSocketSession session, TextMessage message) throws Exception {
        String roomId = (String) session.getAttributes().get("roomId");
        String userId = (String) session.getAttributes().get("userId");
        if (roomId == null || userId == null) {
            return;
        }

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

        switch (msg.type()) {
            case "PING" -> send(session, "{\"type\":\"PONG\"}");
            case "ORIGIN_UPDATE" -> {
                if (presence.updateOrigin(roomId, userId, msg.lat(), msg.lng(), msg.address())) {
                    broadcast(roomId);
                } else {
                    sendError(session, "서울 안의 올바른 위치를 보내 주세요.");
                }
            }
            case "LEAVE" -> session.close(CloseStatus.NORMAL);
            default -> sendError(session, "알 수 없는 메시지입니다.");
        }
    }

    @Override
    public synchronized void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        String roomId = (String) session.getAttributes().get("roomId");
        String userId = (String) session.getAttributes().get("userId");
        if (roomId == null || userId == null) {
            return;
        }

        Set<WebSocketSession> sessions = roomSessions.get(roomId);
        if (sessions != null) {
            sessions.remove(session);
            if (sessions.isEmpty()) {
                roomSessions.remove(roomId);
            }
        }
        presence.leave(roomId, userId);
        broadcast(roomId);
    }

    @Override
    public void handleTransportError(WebSocketSession session, Throwable exception) {
        log.warn("WebSocket 전송 오류: {}", exception.getMessage());
    }

    private void broadcast(String roomId) {
        Set<WebSocketSession> sessions = roomSessions.get(roomId);
        if (sessions == null || sessions.isEmpty()) {
            return;
        }
        List<Map<String, Object>> members = presence.snapshot(roomId);
        String payload = objectMapper.writeValueAsString(Map.of("type", "SNAPSHOT", "members", members));
        for (WebSocketSession s : sessions) {
            send(s, payload);
        }
    }

    private void sendError(WebSocketSession session, String message) {
        send(session, objectMapper.writeValueAsString(Map.of("type", "ERROR", "message", message)));
    }

    private void send(WebSocketSession session, String payload) {
        synchronized (session) { // WebSocketSession은 동시 전송에 안전하지 않다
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

    private String decode(String value) {
        return value == null ? null : UriUtils.decode(value, StandardCharsets.UTF_8);
    }

    private boolean isValidId(String value) {
        return value != null && ID_PATTERN.matcher(value).matches();
    }
}