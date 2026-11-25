package config

import (
	"testing"
	"time"
)

func TestExplicitConfigurationAndTimeoutValidation(t *testing.T) {
	values := map[string]string{"HOST": "127.0.0.1", "PORT": "18007", "DATABASE_URL": "postgresql://tester:local@127.0.0.1:5432/test_db", "SERVICE_KEY": "test-internal-key-of-at-least-24-chars", "JWT_SECRET": "test-jwt-secret-of-at-least-32-characters", "JWT_ISSUER": "issuer-from-env", "JWT_AUDIENCE": "audience-from-env", "TICKETS_URL": "http://127.0.0.1:18005", "HTTP_TIMEOUT_SECONDS": "7"}
	for key, value := range values {
		t.Setenv(key, value)
	}
	c, err := Load(true)
	if err != nil {
		t.Fatal(err)
	}
	if c.Timeout != 7*time.Second || c.Port != "18007" || c.Issuer != "issuer-from-env" || c.Audience != "audience-from-env" || c.TicketsURL != "http://127.0.0.1:18005" {
		t.Fatalf("se ignoró configuración externa")
	}
	for _, test := range []struct{ key, value string }{{"HOST", ""}, {"HOST", "http://localhost"}, {"PORT", ""}, {"PORT", "65536"}, {"HTTP_TIMEOUT_SECONDS", "0"}, {"HTTP_TIMEOUT_SECONDS", ""}, {"DATABASE_URL", "http://localhost/db"}, {"SERVICE_KEY", "short"}, {"JWT_SECRET", "short"}, {"JWT_ISSUER", ""}, {"JWT_AUDIENCE", ""}, {"TICKETS_URL", "ftp://localhost/file"}} {
		t.Run(test.key+"_"+test.value, func(t *testing.T) {
			t.Setenv(test.key, test.value)
			if _, err := Load(true); err == nil {
				t.Fatalf("%s inválido aceptado", test.key)
			}
		})
	}
}
