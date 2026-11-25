package domain

import (
	"errors"
	"time"
)

var ErrValidation = errors.New("evento, código o portero inválido")
var ErrUnavailable = errors.New("no se pudo verificar la entrada")

type Ticket struct {
	ID         string    `json:"id"`
	OrderID    string    `json:"orderId"`
	UserID     string    `json:"userId"`
	EventID    string    `json:"eventId"`
	EventTitle string    `json:"eventTitle"`
	EventDate  time.Time `json:"eventDate"`
	Venue      string    `json:"venue"`
	City       string    `json:"city"`
	SectorName string    `json:"sectorName"`
	Code       string    `json:"code"`
	CreatedAt  time.Time `json:"createdAt"`
}
type Entry struct {
	ID         string    `json:"id"`
	TicketID   string    `json:"ticketId"`
	EventID    string    `json:"eventId"`
	PorterID   string    `json:"porterId"`
	EnteredAt  time.Time `json:"enteredAt"`
	EventTitle string    `json:"eventTitle,omitempty"`
	Code       string    `json:"code,omitempty"`
}
type ScanResult struct {
	Allowed      bool       `json:"allowed"`
	Reason       string     `json:"reason"`
	FirstEntryAt *time.Time `json:"firstEntryAt,omitempty"`
	Entry        *Entry     `json:"entry,omitempty"`
	Ticket       *Ticket    `json:"ticket,omitempty"`
}
type Stats struct {
	Count   int64   `json:"count"`
	Entries []Entry `json:"entries"`
}
