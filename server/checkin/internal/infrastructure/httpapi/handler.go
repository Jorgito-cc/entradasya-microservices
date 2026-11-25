package httpapi

import (
	"context"
	"entradasya/checkin/internal/application"
	"entradasya/checkin/internal/domain"
	"errors"
	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
	"log/slog"
	"net/http"
	"time"
)

type Claims struct {
	Role string `json:"role"`
	jwt.RegisteredClaims
}
type identityKey struct{}

func protected(secret, issuer, audience string, roles []string, next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		claims := &Claims{}
		token, err := jwt.ParseWithClaims(bearer(r.Header.Get("Authorization")), claims, func(t *jwt.Token) (any, error) { return []byte(secret), nil }, jwt.WithValidMethods([]string{"HS256"}), jwt.WithIssuer(issuer), jwt.WithAudience(audience), jwt.WithExpirationRequired(), jwt.WithIssuedAt())
		if err != nil || !token.Valid {
			problem(w, 401, "Iniciá sesión para continuar", "unauthorized")
			return
		}
		if _, err = uuid.Parse(claims.Subject); err != nil {
			problem(w, 401, "Sesión inválida", "unauthorized")
			return
		}
		allowed := false
		for _, role := range roles {
			if claims.Role == role {
				allowed = true
				break
			}
		}
		if !allowed {
			problem(w, 403, "Tu cuenta no tiene permiso para esta acción", "forbidden")
			return
		}
		next.ServeHTTP(w, r.WithContext(context.WithValue(r.Context(), identityKey{}, claims.Subject)))
	})
}
func New(service *application.Service, secret, issuer, audience string, timeout time.Duration) http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), timeout)
		defer cancel()
		if service.Health(ctx) != nil {
			JSON(w, 503, map[string]string{"status": "unavailable", "service": "checkin"})
			return
		}
		JSON(w, 200, map[string]string{"status": "ok", "service": "checkin"})
	})
	mux.Handle("POST /api/checkin", protected(secret, issuer, audience, []string{"portero"}, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			EventID string `json:"eventId"`
			Code    string `json:"code"`
		}
		if !decode(w, r, &body) {
			return
		}
		ctx, cancel := context.WithTimeout(r.Context(), timeout)
		defer cancel()
		result, err := service.Scan(ctx, body.EventID, body.Code, r.Context().Value(identityKey{}).(string))
		if errors.Is(err, domain.ErrValidation) {
			problem(w, 400, "Seleccioná un evento e ingresá un código válido", "validation")
			return
		}
		if err != nil {
			slog.Error("verificación de acceso fallida", "error", err)
			problem(w, 503, "No se pudo verificar la entrada. Volvé a intentar", "unavailable")
			return
		}
		JSON(w, 200, result)
	})))
	mux.Handle("GET /api/checkin/stats", protected(secret, issuer, audience, []string{"portero", "organizador"}, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), timeout)
		defer cancel()
		result, err := service.Stats(ctx, r.URL.Query().Get("eventId"))
		if errors.Is(err, domain.ErrValidation) {
			problem(w, 400, "Seleccioná un evento válido", "validation")
			return
		}
		if err != nil {
			slog.Error("estadísticas no disponibles", "error", err)
			problem(w, 503, "Estadísticas temporalmente no disponibles", "unavailable")
			return
		}
		JSON(w, 200, result)
	})))
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) { problem(w, 404, "Ruta no encontrada", "not_found") })
	return recoverer(mux)
}
