package config

import (
	"fmt"
	"github.com/joho/godotenv"
	"net"
	"net/url"
	"os"
	"regexp"
	"strconv"
	"strings"
	"time"
)

type Config struct {
	Host, Port, DatabaseURL, ServiceKey, JWTSecret, Issuer, Audience, TicketsURL string
	Timeout                                                                      time.Duration
}

var hostname = regexp.MustCompile(`^[A-Za-z0-9][A-Za-z0-9.-]*$`)

func validHTTP(raw string) bool {
	u, e := url.Parse(raw)
	return e == nil && (u.Scheme == "http" || u.Scheme == "https") && u.Hostname() != "" && u.User == nil
}
func Load(requireJWT bool) (Config, error) {
	_ = godotenv.Load()
	c := Config{Host: strings.TrimSpace(os.Getenv("HOST")), Port: os.Getenv("PORT"), DatabaseURL: os.Getenv("DATABASE_URL"), ServiceKey: os.Getenv("SERVICE_KEY"), JWTSecret: os.Getenv("JWT_SECRET"), Issuer: os.Getenv("JWT_ISSUER"), Audience: os.Getenv("JWT_AUDIENCE"), TicketsURL: os.Getenv("TICKETS_URL")}
	if c.Host == "" || (net.ParseIP(c.Host) == nil && !hostname.MatchString(c.Host)) {
		return c, fmt.Errorf("HOST es obligatorio y debe ser una IP o hostname válido")
	}
	n, e := strconv.Atoi(c.Port)
	if e != nil || n < 1 || n > 65535 {
		return c, fmt.Errorf("PORT debe estar entre 1 y 65535")
	}
	seconds, e := strconv.Atoi(os.Getenv("HTTP_TIMEOUT_SECONDS"))
	if e != nil || seconds < 1 || seconds > 120 {
		return c, fmt.Errorf("HTTP_TIMEOUT_SECONDS debe estar entre 1 y 120")
	}
	c.Timeout = time.Duration(seconds) * time.Second
	u, e := url.Parse(c.DatabaseURL)
	if e != nil || (u.Scheme != "postgres" && u.Scheme != "postgresql") || u.Hostname() == "" || u.Path == "" || u.Path == "/" {
		return c, fmt.Errorf("DATABASE_URL debe ser una URL PostgreSQL con host y base de datos")
	}
	if len(c.ServiceKey) < 24 {
		return c, fmt.Errorf("SERVICE_KEY debe tener al menos 24 caracteres")
	}
	if requireJWT {
		if len(c.JWTSecret) < 32 {
			return c, fmt.Errorf("JWT_SECRET debe tener al menos 32 caracteres")
		}
		if strings.TrimSpace(c.Issuer) == "" || strings.TrimSpace(c.Audience) == "" {
			return c, fmt.Errorf("JWT_ISSUER y JWT_AUDIENCE son obligatorios")
		}
		if !validHTTP(c.TicketsURL) {
			return c, fmt.Errorf("TICKETS_URL debe ser una URL HTTP válida")
		}
	}
	return c, nil
}
