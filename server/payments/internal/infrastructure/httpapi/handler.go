package httpapi

import (
	"context"
	"entradasya/payments/internal/application"
	"entradasya/payments/internal/domain"
	"errors"
	"log/slog"
	"net/http"
	"time"
)

func New(service *application.Service, key string, timeout time.Duration) http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), timeout)
		defer cancel()
		if service.Health(ctx) != nil {
			JSON(w, 503, map[string]string{"status": "unavailable", "service": "payments"})
			return
		}
		JSON(w, 200, map[string]string{"status": "ok", "service": "payments"})
	})
	mux.Handle("POST /internal/payments", internal(key, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			OrderID   string   `json:"orderId"`
			Amount    *float64 `json:"amount"`
			CardLast4 string   `json:"cardLast4"`
		}
		if !decode(w, r, &body) {
			return
		}
		ctx, cancel := context.WithTimeout(r.Context(), timeout)
		defer cancel()
		if body.Amount == nil {
			problem(w, 400, "El importe es obligatorio", "validation")
			return
		}
		result, err := service.Pay(ctx, body.OrderID, *body.Amount, body.CardLast4)
		switch {
		case errors.Is(err, domain.ErrValidation):
			problem(w, 400, "Ingresá una orden, importe y últimos 4 dígitos válidos", "validation")
		case errors.Is(err, domain.ErrConflict):
			problem(w, 409, "Esta orden ya tiene un pago con datos diferentes", "idempotency_conflict")
		case err != nil:
			slog.Error("pago no disponible", "error", err)
			problem(w, 503, "Servicio de pagos temporalmente no disponible", "unavailable")
		default:
			JSON(w, 200, result)
		}
	})))
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) { problem(w, 404, "Ruta no encontrada", "not_found") })
	return recoverer(mux)
}
