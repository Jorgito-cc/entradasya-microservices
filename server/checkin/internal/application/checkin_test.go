package application

import (
	"context"
	"entradasya/checkin/internal/domain"
	"errors"
	"github.com/google/uuid"
	"strings"
	"testing"
)

type unavailableRepo struct{}

func (unavailableRepo) Enter(context.Context, domain.Entry) (domain.Entry, bool, error) {
	panic("lectura inválida alcanzó persistencia")
}
func (unavailableRepo) Stats(context.Context, string) (domain.Stats, error) {
	return domain.Stats{}, nil
}
func (unavailableRepo) Ping(context.Context) error { return nil }

type fakeTickets struct {
	ticket *domain.Ticket
	err    error
}

func (f fakeTickets) Validate(context.Context, string) (*domain.Ticket, error) {
	return f.ticket, f.err
}
func TestInvalidWrongEventAndOfflineNeverAuthorizeAccess(t *testing.T) {
	eventID, porterID := uuid.NewString(), uuid.NewString()
	for _, test := range []struct {
		name    string
		tickets fakeTickets
		reason  string
		err     error
	}{
		{"código inexistente", fakeTickets{}, "invalido", nil},
		{"otro evento", fakeTickets{ticket: &domain.Ticket{ID: uuid.NewString(), EventID: uuid.NewString()}}, "otro_evento", nil},
		{"tickets caído", fakeTickets{err: errors.New("connection refused")}, "", domain.ErrUnavailable},
	} {
		t.Run(test.name, func(t *testing.T) {
			r, e := New(unavailableRepo{}, test.tickets).Scan(context.Background(), eventID, "EY-test", porterID)
			if !errors.Is(e, test.err) || r.Allowed || r.Reason != test.reason {
				t.Fatalf("result=%+v err=%v", r, e)
			}
		})
	}
}

func TestOversizedCodeIsValidationErrorBeforeTicketsCall(t *testing.T) {
	_, err := New(unavailableRepo{}, fakeTickets{}).Scan(context.Background(), uuid.NewString(), strings.Repeat("x", 101), uuid.NewString())
	if !errors.Is(err, domain.ErrValidation) {
		t.Fatalf("código101 debe devolver validación, recibió %v", err)
	}
}
