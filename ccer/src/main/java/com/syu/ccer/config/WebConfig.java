package com.syu.ccer.config;

import java.util.Arrays;
import java.util.List;
import java.util.stream.Stream;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class WebConfig implements WebMvcConfigurer {
    private final String[] allowedOrigins;

    public WebConfig(@Value("${APP_HTTP_ALLOWED_ORIGINS:}") String[] additionalOrigins) {
        allowedOrigins = Stream.concat(
                        List.of("http://localhost:3000",
                                "http://localhost:5173",
                                "https://cheongchuloram-qerw.vercel.app",
                                "https://ojakkyo.vercel.app").stream(),
                        Arrays.stream(additionalOrigins).map(String::trim).filter(origin -> !origin.isEmpty()))
                .distinct()
                .toArray(String[]::new);
    }

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/**")
            .allowedOrigins(allowedOrigins)
            .allowedMethods("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS")
            .allowedHeaders("*")
            .allowCredentials(true);
    }
}
