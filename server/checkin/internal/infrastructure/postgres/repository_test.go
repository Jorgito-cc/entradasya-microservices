package postgres

import (
	"context"
	"entradasya/checkin/internal/domain"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/joho/godotenv"
	"os"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

func TestPostgresConcurrentEntryAllowsExactlyOneAndKeepsOriginalTime(t *testing.T) {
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
	ticketID, eventID, porterID := uuid.NewString(), uuid.NewString(), uuid.NewString()
	defer pool.Exec(context.Background(), "DELETE FROM entries WHERE ticket_id=$1", ticketID)
	var accepted atomic.Int32
	results := make(chan domain.Entry, 32)
	errs := make(chan error, 32)
	var wg sync.WaitGroup
	for range 32 {
		wg.Go(func() {
			entry, inserted, e := repo.Enter(ctx, domain.Entry{ID: uuid.NewString(), TicketID: ticketID, EventID: eventID, PorterID: porterID, EnteredAt: time.Now().UTC(), EventTitle: "Prueba", Code: "EY-" + ticketID})
			if inserted {
				accepted.Add(1)
			}
			results <- entry
			errs <- e
		})
	}
	wg.Wait()
	close(results)
	close(errs)
	for e := range errs {
		if e != nil {
			t.Fatal(e)
		}
	}
	if accepted.Load() != 1 {
		t.Fatalf("ingresos permitidos = %d", accepted.Load())
	}
	var original domain.Entry
	for e := range results {
		if original.ID == "" {
			original = e
		}
		if original.ID != e.ID || !original.EnteredAt.Equal(e.EnteredAt) {
			t.Fatalf("entrada o fecha original cambiada: %+v / %+v", original, e)
		}
	}
	stats, err := repo.Stats(ctx, eventID)
	if err != nil || stats.Count != 1 || len(stats.Entries) != 1 {
		t.Fatalf("stats=%+v err=%v", stats, err)
	}
}
