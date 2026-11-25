package domain

import (
	"errors"
	"time"
)

var ErrConflict = errors.New("la orden ya tiene un pago con datos diferentes")
var ErrValidation = errors.New("datos de pago inválidos")

type Payment struct {
	ID        string    `json:"id"`
	OrderID   string    `json:"orderId"`
	Status    string    `json:"status"`
	Amount    float64   `json:"amount"`
	CreatedAt time.Time `json:"createdAt"`
	Cents     int64     `json:"-"`
	CardLast4 string    `json:"-"`
}
