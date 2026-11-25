package application

import (
	"context"
	"entradasya/payments/internal/domain"
	"errors"
	"github.com/google/uuid"
	"testing"
)

type neverRepo struct{}

func (neverRepo) Process(context.Context, domain.Payment) (domain.Payment, error) {
	panic("datos inválidos alcanzaron persistencia")
}
func (neverRepo) Ping(context.Context) error { return nil }
func TestInvalidPaymentNeverReachesRepository(t *testing.T) {
	s := New(neverRepo{})
	id := uuid.NewString()
	for _, v := range []struct {
		id     string
		amount float64
		card   string
	}{{"oops", 2, "1234"}, {id, -1, "1234"}, {id, 1.001, "1234"}, {id, 2, "12x4"}, {id, 2, "4111111111111111"}} {
		if _, err := s.Pay(context.Background(), v.id, v.amount, v.card); !errors.Is(err, domain.ErrValidation) {
			t.Errorf("input %+v produjo %v", v, err)
		}
	}
}
