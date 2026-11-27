package com.syu.ccer.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class WebConfig implements WebMvcConfigurer {

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/**") // 모든 경로에 대해
                .allowedOrigins("http://localhost:3000", "http://localhost:5173", "https://cheongchuloram-qerw.vercel.app" ) // 프론트엔드 로컬 주소 허용 (React, Vite 등)
                .allowedMethods("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS") // 허용할 HTTP Method
                .allowedHeaders("*") // 허용할 헤더
                .allowCredentials(true); // 쿠키/인증 정보 허용 여부
    }
}
