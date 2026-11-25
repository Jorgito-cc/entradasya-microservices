package postgres

import (
	"context"
	"entradasya/checkin/internal/domain"
	"errors"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Repository struct{ pool *pgxpool.Pool }

func New(pool *pgxpool.Pool) *Repository { return &Repository{pool} }
func (r *Repository) Migrate(ctx context.Context) error {
	_, err := r.pool.Exec(ctx, `CREATE TABLE IF NOT EXISTS entries (
 id uuid PRIMARY KEY,ticket_id uuid NOT NULL UNIQUE,event_id uuid NOT NULL,porter_id uuid NOT NULL,
 entered_at timestamptz NOT NULL,event_title text NOT NULL,code text NOT NULL
 );CREATE INDEX IF NOT EXISTS entries_event_time_idx ON entries(event_id,entered_at DESC)`)
	return err
}
func (r *Repository) Ping(ctx context.Context) error { return r.pool.Ping(ctx) }
func (r *Repository) Enter(ctx context.Context, e domain.Entry) (domain.Entry, bool, error) {
	var actual domain.Entry
	err := r.pool.QueryRow(ctx, `INSERT INTO entries(id,ticket_id,event_id,porter_id,entered_at,event_title,code) VALUES($1,$2,$3,$4,$5,$6,$7)
 ON CONFLICT(ticket_id) DO NOTHING RETURNING id::text,ticket_id::text,event_id::text,porter_id::text,entered_at,event_title,code`, e.ID, e.TicketID, e.EventID, e.PorterID, e.EnteredAt, e.EventTitle, e.Code).Scan(&actual.ID, &actual.TicketID, &actual.EventID, &actual.PorterID, &actual.EnteredAt, &actual.EventTitle, &actual.Code)
	if errors.Is(err, pgx.ErrNoRows) {
		err = r.pool.QueryRow(ctx, `SELECT id::text,ticket_id::text,event_id::text,porter_id::text,entered_at,event_title,code FROM entries WHERE ticket_id=$1`, e.TicketID).Scan(&actual.ID, &actual.TicketID, &actual.EventID, &actual.PorterID, &actual.EnteredAt, &actual.EventTitle, &actual.Code)
		return actual, false, err
	}
	return actual, err == nil, err
}
func (r *Repository) Stats(ctx context.Context, eventID string) (domain.Stats, error) {
	stats := domain.Stats{Entries: []domain.Entry{}}
	err := r.pool.QueryRow(ctx, `SELECT count(*) FROM entries WHERE event_id=$1`, eventID).Scan(&stats.Count)
	if err != nil {
		return stats, err
	}
	rows, err := r.pool.Query(ctx, `SELECT id::text,ticket_id::text,event_id::text,porter_id::text,entered_at,event_title,code FROM entries WHERE event_id=$1 ORDER BY entered_at DESC LIMIT 50`, eventID)
	if err != nil {
		return stats, err
	}
	defer rows.Close()
	for rows.Next() {
		var e domain.Entry
		if err = rows.Scan(&e.ID, &e.TicketID, &e.EventID, &e.PorterID, &e.EnteredAt, &e.EventTitle, &e.Code); err != nil {
			return stats, err
		}
		stats.Entries = append(stats.Entries, e)
	}
	return stats, rows.Err()
}
