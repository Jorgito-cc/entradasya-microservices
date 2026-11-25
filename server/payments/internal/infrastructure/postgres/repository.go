package postgres

import (
	"context"
	"entradasya/payments/internal/domain"
	"errors"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Repository struct{ pool *pgxpool.Pool }

func New(pool *pgxpool.Pool) *Repository { return &Repository{pool} }
func (r *Repository) Migrate(ctx context.Context) error {
	_, e := r.pool.Exec(ctx, `CREATE TABLE IF NOT EXISTS payments (
 id uuid PRIMARY KEY, order_id uuid NOT NULL UNIQUE, status varchar(12) NOT NULL CHECK(status IN ('aprobado','rechazado')),
 amount_cents bigint NOT NULL CONSTRAINT payments_nonnegative CHECK(amount_cents>=0), card_last4 char(4) NOT NULL CHECK(card_last4 ~ '^[0-9]{4}$'), created_at timestamptz NOT NULL
);
ALTER TABLE payments DROP CONSTRAINT IF EXISTS payments_amount_cents_check;
DO $$ BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='payments'::regclass AND conname='payments_nonnegative') THEN
  ALTER TABLE payments ADD CONSTRAINT payments_nonnegative CHECK(amount_cents>=0);
 END IF;
END $$;`)
	return e
}
func (r *Repository) Ping(ctx context.Context) error { return r.pool.Ping(ctx) }
func (r *Repository) Process(ctx context.Context, p domain.Payment) (domain.Payment, error) {
	var actual domain.Payment
	row := r.pool.QueryRow(ctx, `INSERT INTO payments(id,order_id,status,amount_cents,card_last4,created_at) VALUES($1,$2,$3,$4,$5,$6)
 ON CONFLICT(order_id) DO NOTHING RETURNING id::text,order_id::text,status,amount_cents,card_last4,created_at`, p.ID, p.OrderID, p.Status, p.Cents, p.CardLast4, p.CreatedAt)
	err := row.Scan(&actual.ID, &actual.OrderID, &actual.Status, &actual.Cents, &actual.CardLast4, &actual.CreatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		// The unique constraint waits for concurrent inserts; this next read sees the committed original.
		err = r.pool.QueryRow(ctx, `SELECT id::text,order_id::text,status,amount_cents,card_last4,created_at FROM payments WHERE order_id=$1`, p.OrderID).Scan(&actual.ID, &actual.OrderID, &actual.Status, &actual.Cents, &actual.CardLast4, &actual.CreatedAt)
	}
	if err != nil {
		return actual, err
	}
	if actual.Cents != p.Cents || actual.CardLast4 != p.CardLast4 {
		return actual, domain.ErrConflict
	}
	actual.Amount = float64(actual.Cents) / 100
	return actual, nil
}
