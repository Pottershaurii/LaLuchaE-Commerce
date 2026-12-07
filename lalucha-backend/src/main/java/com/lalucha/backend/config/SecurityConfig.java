package com.lalucha.backend.config;

import com.lalucha.backend.security.JwtAuthenticationFilter;
import com.lalucha.backend.service.JwtService;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.MediaType;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import java.util.List;

import org.springframework.http.HttpMethod;

import java.io.IOException;

/**
 * OWASP A01 - Broken Access Control.
 * - Sesion sin estado: cada peticion se autentica con el JWT del login.
 * - Denegar por defecto: todo lo que no es publico exige token valido.
 * - Reglas por rol: /api/admin/** solo ADMIN (pedidos y solicitudes tambien STAFF); /api/cliente/** y /api/checkout/** CLIENTE o ADMIN.
 * - Incidentes: reportar requiere sesion; cambiar estado o reasignar, STAFF o ADMIN.
 * - Observabilidad: /actuator/health y /actuator/prometheus son publicos (solo lectura);
 *   el webhook /api/incidentes/alertas se valida con el token de Alertmanager.
 * - Respuestas 401 (sin token / token invalido) y 403 (rol sin permiso) en JSON.
 */
@Configuration
@EnableWebSecurity
public class SecurityConfig {

    private final JwtService jwtService;

    public SecurityConfig(JwtService jwtService) {
        this.jwtService = jwtService;
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOrigins(List.of(
            "http://localhost:5173",
            "http://localhost:5174",
            "http://localhost:5175",
            "https://lalucha-web-h5ang6bjavc0bjdg.chilecentral-01.azurewebsites.net"
        ));
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("*"));
        config.setAllowCredentials(true);
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
            .csrf(csrf -> csrf.disable()) // API sin cookies de sesion: se autentica con Bearer token
            .cors(cors -> cors.configure(http))
            .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(auth -> auth
                // Rutas publicas
                .requestMatchers("/api/auth/**").permitAll()
                .requestMatchers("/api/health").permitAll()
                // Pagina de error de Spring Boot: cuando un endpoint protegido falla (500, p. ej. una
                // tabla que falta en la BD), Spring reenvia a /error en un despacho ERROR donde el
                // filtro JWT no corre. Si /error exige sesion, el cliente recibe un 401 falso
                // ("Debes iniciar sesion") y la tienda cierra la sesion. Con esto llega el error real.
                .requestMatchers("/error").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/categorias").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/productos").permitAll()
                // Observabilidad (Sesion 30): Prometheus lee las metricas sin token
                .requestMatchers(HttpMethod.GET, "/actuator/health", "/actuator/health/**",
                        "/actuator/info", "/actuator/prometheus").permitAll()
                // Alertmanager crea tickets; el controlador valida su propio token
                .requestMatchers(HttpMethod.POST, "/api/incidentes/alertas").permitAll()
                
                // Rutas por rol
                // Solicitudes de servicio (Semana 10): cualquier usuario registra y sigue las suyas;
                // el personal las atiende desde la bandeja (van antes de las reglas generales)
                .requestMatchers("/api/cliente/solicitudes", "/api/cliente/solicitudes/**")
                        .hasAnyRole("CLIENTE", "STAFF", "ADMIN")
                .requestMatchers("/api/admin/solicitudes", "/api/admin/solicitudes/**")
                        .hasAnyRole("STAFF", "ADMIN")
                // Pedidos en tienda (HU-08): el personal de cada sede los prepara y entrega
                .requestMatchers("/api/admin/pedidos", "/api/admin/pedidos/**")
                        .hasAnyRole("STAFF", "ADMIN")
                .requestMatchers("/api/admin/**").hasRole("ADMIN")
                .requestMatchers("/api/cliente/**").hasAnyRole("CLIENTE", "ADMIN")
                .requestMatchers("/api/checkout/**").hasAnyRole("CLIENTE", "ADMIN")
                // Productos (HU-10): el catalogo es publico; crear, editar y desactivar solo ADMIN
                .requestMatchers(HttpMethod.POST, "/api/categorias").hasRole("ADMIN")
                .requestMatchers(HttpMethod.POST, "/api/productos").hasRole("ADMIN")
                .requestMatchers(HttpMethod.PUT, "/api/productos/**").hasRole("ADMIN")
                .requestMatchers(HttpMethod.DELETE, "/api/productos/**").hasRole("ADMIN")
                // Incidentes: cualquier usuario autenticado reporta; solo el personal cambia estado o asignacion
                .requestMatchers(HttpMethod.PATCH, "/api/incidentes/**").hasAnyRole("STAFF", "ADMIN")
                // Todo lo demas: denegado salvo usuario autenticado
                .anyRequest().authenticated()
            )
            .exceptionHandling(ex -> ex
                .authenticationEntryPoint((request, response, e) -> {
                    boolean tokenInvalido = request.getAttribute(JwtAuthenticationFilter.ATTR_TOKEN_INVALIDO) != null;
                    escribirError(response, HttpServletResponse.SC_UNAUTHORIZED,
                            tokenInvalido
                                    ? "Token invalido o expirado."
                                    : "Debes iniciar sesion para acceder a este recurso.");
                })
                .accessDeniedHandler((request, response, e) ->
                    escribirError(response, HttpServletResponse.SC_FORBIDDEN,
                            "No tienes permisos para acceder a este recurso."))
            )
            .addFilterBefore(new JwtAuthenticationFilter(jwtService), UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    private static void escribirError(HttpServletResponse response, int status, String mensaje) throws IOException {
        response.setStatus(status);
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding("UTF-8");
        response.getWriter().write("{\"success\":false,\"status\":" + status + ",\"message\":\"" + mensaje + "\"}");
    }
}
