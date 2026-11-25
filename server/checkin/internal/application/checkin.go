package application

import (
	"context"
	"entradasya/checkin/internal/domain"
	"github.com/google/uuid"
	"strings"
	"time"
)

type Tickets interface {
	Validate(context.Context, string) (*domain.Ticket, error)
}
type Repository interface {
	Enter(context.Context, domain.Entry) (domain.Entry, bool, error)
	Stats(context.Context, string) (domain.Stats, error)
	Ping(context.Context) error
}
type Service struct {
	repo    Repository
	tickets Tickets
}

func New(repo Repository, tickets Tickets) *Service { return &Service{repo, tickets} }
func (s *Service) Scan(ctx context.Context, eventID, code, porterID string) (domain.ScanResult, error) {
	if _, e := uuid.Parse(eventID); e != nil {
		return domain.ScanResult{}, domain.ErrValidation
	}
	if _, e := uuid.Parse(porterID); e != nil {
		return domain.ScanResult{}, domain.ErrValidation
	}
	code = strings.TrimSpace(code)
	if len(code) < 1 || len(code) > 100 {
		return domain.ScanResult{}, domain.ErrValidation
	}
	ticket, err := s.tickets.Validate(ctx, code)
	if err != nil {
		return domain.ScanResult{}, domain.ErrUnavailable
	}
	if ticket == nil {
		return domain.ScanResult{Allowed: false, Reason: "invalido"}, nil
	}
	if ticket.EventID != eventID {
		return domain.ScanResult{Allowed: false, Reason: "otro_evento", Ticket: ticket}, nil
	}
	entry := domain.Entry{ID: uuid.NewString(), TicketID: ticket.ID, EventID: eventID, PorterID: porterID, EnteredAt: time.Now().UTC(), EventTitle: ticket.EventTitle, Code: ticket.Code}
	actual, inserted, err := s.repo.Enter(ctx, entry)
	if err != nil {
		return domain.ScanResult{}, domain.ErrUnavailable
	}
	if !inserted {
		return domain.ScanResult{Allowed: false, Reason: "ya_utilizada", FirstEntryAt: &actual.EnteredAt, Entry: &actual, Ticket: ticket}, nil
	}
	return domain.ScanResult{Allowed: true, Reason: "permitido", Entry: &actual, Ticket: ticket}, nil
}
func (s *Service) Stats(ctx context.Context, eventID string) (domain.Stats, error) {
	if _, e := uuid.Parse(eventID); e != nil {
		return domain.Stats{}, domain.ErrValidation
	}
	return s.repo.Stats(ctx, eventID)
}
func (s *Service) Health(ctx context.Context) error { return s.repo.Ping(ctx) }
