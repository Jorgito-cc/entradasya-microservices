package application

import (
	"context"
	"entradasya/payments/internal/domain"
	"github.com/google/uuid"
	"math"
	"regexp"
	"time"
)

type Repository interface {
	Process(context.Context, domain.Payment) (domain.Payment, error)
	Ping(context.Context) error
}
type Service struct{ repo Repository }

func New(repo Repository) *Service { return &Service{repo: repo} }

var last4 = regexp.MustCompile(`^[0-9]{4}$`)

func (s *Service) Pay(ctx context.Context, orderID string, amount float64, card string) (domain.Payment, error) {
	if _, e := uuid.Parse(orderID); e != nil {
		return domain.Payment{}, domain.ErrValidation
	}
	// Store fixed-point money in PostgreSQL: no binary-float equality for payments.
	cents := math.Round(amount * 100)
	if !last4.MatchString(card) || math.IsNaN(amount) || math.IsInf(amount, 0) || amount < 0 || amount > 100000000 || math.Abs(amount*100-cents) > 0.000001 {
		return domain.Payment{}, domain.ErrValidation
	}
	status := "aprobado"
	if card == "0000" {
		status = "rechazado"
	}
	payment := domain.Payment{ID: uuid.NewString(), OrderID: orderID, Status: status, Amount: float64(int64(cents)) / 100, Cents: int64(cents), CardLast4: card, CreatedAt: time.Now().UTC()}
	return s.repo.Process(ctx, payment)
}
func (s *Service) Health(ctx context.Context) error { return s.repo.Ping(ctx) }
