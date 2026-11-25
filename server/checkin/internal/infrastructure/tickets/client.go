package tickets

import (
	"context"
	"encoding/json"
	"entradasya/checkin/internal/domain"
	"fmt"
	"github.com/google/uuid"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"
)

type Client struct {
	base, key string
	http      *http.Client
}

func New(base, key string, timeout time.Duration) *Client {
	return &Client{strings.TrimRight(base, "/"), key, &http.Client{Timeout: timeout}}
}
func (c *Client) Validate(ctx context.Context, code string) (*domain.Ticket, error) {
	req, err := http.NewRequestWithContext(ctx, "GET", c.base+"/internal/tickets/validate?code="+url.QueryEscape(code), nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("X-Service-Key", c.key)
	res, err := c.http.Do(req)
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()
	if res.StatusCode != 200 {
		return nil, fmt.Errorf("tickets respondió %d", res.StatusCode)
	}
	var data struct {
		Valid  bool           `json:"valid"`
		Ticket *domain.Ticket `json:"ticket"`
	}
	if err = json.NewDecoder(io.LimitReader(res.Body, 1024*1024)).Decode(&data); err != nil {
		return nil, err
	}
	if !data.Valid {
		return nil, nil
	}
	if data.Ticket == nil || data.Ticket.Code != code {
		return nil, fmt.Errorf("respuesta tickets incompleta")
	}
	if _, err = uuid.Parse(data.Ticket.ID); err != nil {
		return nil, err
	}
	if _, err = uuid.Parse(data.Ticket.EventID); err != nil {
		return nil, err
	}
	return data.Ticket, nil
}
