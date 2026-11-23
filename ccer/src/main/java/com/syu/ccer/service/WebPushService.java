
package com.syu.ccer.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.syu.ccer.entity.BrowserPushSubscription;
import nl.martijndwars.webpush.PushService;
import org.apache.http.HttpResponse;
import org.bouncycastle.jce.provider.BouncyCastleProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.security.Security;
import java.util.Map;

@Service
public class WebPushService {

    private final PushService pushService;
    private final ObjectMapper objectMapper;

    public WebPushService(
            @Value("${webpush.vapid.public-key}") String publicKey,
            @Value("${webpush.vapid.private-key}") String privateKey,
            @Value("${webpush.vapid.subject}") String subject,
            ObjectMapper objectMapper
    ) {
        Security.addProvider(new BouncyCastleProvider());

        try {
            this.pushService = new PushService(
                    publicKey,
                    privateKey,
                    subject
            );
        } catch (Exception e) {
            throw new IllegalStateException(
                    "Web Push 초기화에 실패했습니다.", e
            );
        }

        this.objectMapper = objectMapper;
    }

    public void send(
            BrowserPushSubscription subscription,
            String title,
            String message
    ) {
        try {
            String payload = objectMapper.writeValueAsString(
                    Map.of(
                            "title", title,
                            "message", message
                    )
            );

            nl.martijndwars.webpush.Notification notification =
                    new nl.martijndwars.webpush.Notification(
                            subscription.getEndpoint(),
                            subscription.getP256dh(),
                            subscription.getAuth(),
                            payload
                    );

            HttpResponse response = pushService.send(notification);

            int statusCode = response.getStatusLine().getStatusCode();

            if (statusCode < 200 || statusCode >= 300) {
                throw new IllegalStateException(
                        "푸시 발송 실패: HTTP " + statusCode
                );
            }

        } catch (Exception e) {
            throw new IllegalStateException(
                    "웹 푸시 발송 중 오류가 발생했습니다.", e
            );
        }
    }
}
