package com.syu.ccer;

import com.syu.ccer.config.WebConfig;
import com.syu.ccer.controller.AuthController;
import com.syu.ccer.dto.LoginRequest;
import com.syu.ccer.service.AuthService;
import com.syu.ccer.service.SupabaseTokenService;
import java.util.Map;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = AuthController.class, properties = "APP_HTTP_ALLOWED_ORIGINS=https://ojakkyo.vercel.app")
@Import(WebConfig.class)
class LoginCorsTest {
    private static final String LOGIN = "/api/auth/login";
    private static final String VERCEL = "https://ojakkyo.vercel.app";

    @Autowired
    private MockMvc mvc;

    @MockitoBean
    private AuthService authService;

    @MockitoBean
    private SupabaseTokenService tokenService;

    @ParameterizedTest
    @ValueSource(strings = {VERCEL, "http://localhost:3000", "http://localhost:5173",
            "https://cheongchuloram-qerw.vercel.app"})
    void acceptsLoginPreflightFromAllowedOrigins(String origin) throws Exception {
        mvc.perform(options(LOGIN)
                        .header(HttpHeaders.ORIGIN, origin)
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "POST")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_HEADERS, "content-type"))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, origin));
    }

    @Test
    void rejectsLoginPreflightFromUnlistedOrigin() throws Exception {
        mvc.perform(options(LOGIN)
                        .header(HttpHeaders.ORIGIN, "https://example.invalid")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "POST"))
                .andExpect(status().isForbidden())
                .andExpect(header().doesNotExist(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN));
    }

    @Test
    void postsLoginAndReturnsCorsHeader() throws Exception {
        when(authService.login(new LoginRequest("test@example.com", "test-password")))
                .thenReturn(Map.of("access_token", "test-token"));

        mvc.perform(post(LOGIN)
                        .header(HttpHeaders.ORIGIN, VERCEL)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"test@example.com","password":"test-password"}
                                """))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, VERCEL))
                .andExpect(jsonPath("$.access_token").value("test-token"));
    }
}
