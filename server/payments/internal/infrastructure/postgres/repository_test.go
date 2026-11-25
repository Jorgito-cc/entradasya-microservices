package postgres

import (
	"context"
	"entradasya/payments/internal/application"
	"entradasya/payments/internal/domain"
	"errors"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/joho/godotenv"
	"os"
	"sync"
	"testing"
	"time"
)

func TestPostgresConcurrentPaymentIsUniqueAndRejectsChangedPayload(t *testing.T) {
	_ = godotenv.Load("../../../.env")
	db := os.Getenv("DATABASE_URL")
	if db == "" {
		t.Skip("DATABASE_URL no configurada")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	pool, err := pgxpool.New(ctx, db)
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()
	repo := New(pool)
	if err = repo.Migrate(ctx); err != nil {
		t.Fatal(err)
	}
	service := application.New(repo)
	freeOrderID := uuid.NewString()
	defer pool.Exec(context.Background(), "DELETE FROM payments WHERE order_id=$1", freeOrderID)
	free, freeErr := service.Pay(ctx, freeOrderID, 0, "1234")
	if freeErr != nil || free.Amount != 0 || free.Status != "aprobado" {
		t.Fatalf("pago gratuito=%+v err=%v", free, freeErr)
	}
	for _, card := range []string{"1234", "0000"} {
		t.Run(card, func(t *testing.T) {
			orderID := uuid.NewString()
			defer pool.Exec(context.Background(), "DELETE FROM payments WHERE order_id=$1", orderID)
			results := make(chan domain.Payment, 32)
			errs := make(chan error, 32)
			var wg sync.WaitGroup
			for range 32 {
				wg.Go(func() { p, e := service.Pay(ctx, orderID, 150.25, card); results <- p; errs <- e })
			}
			wg.Wait()
			close(results)
			close(errs)
			for e := range errs {
				if e != nil {
					t.Fatal(e)
				}
			}
			expectedStatus := "aprobado"
			if card == "0000" {
				expectedStatus = "rechazado"
			}
			firstID := ""
			for p := range results {
				if firstID == "" {
					firstID = p.ID
				}
				if p.ID != firstID || p.Status != expectedStatus || p.Amount != 150.25 {
					t.Fatalf("resultado no idempotente: %+v", p)
				}
			}
			var count int
			if err = pool.QueryRow(ctx, "SELECT count(*) FROM payments WHERE order_id=$1", orderID).Scan(&count); err != nil || count != 1 {
				t.Fatalf("count=%d err=%v", count, err)
			}
			if _, err = service.Pay(ctx, orderID, 151.25, card); !errors.Is(err, domain.ErrConflict) {
				t.Fatalf("importe diferente: %v", err)
			}
			if _, err = service.Pay(ctx, orderID, 150.25, "9999"); !errors.Is(err, domain.ErrConflict) {
				t.Fatalf("tarjeta diferente: %v", err)
			}
		})
	}
}
