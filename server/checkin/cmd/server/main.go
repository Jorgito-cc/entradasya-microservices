package main

import (
	"context"
	"entradasya/checkin/internal/application"
	"entradasya/checkin/internal/infrastructure/config"
	"entradasya/checkin/internal/infrastructure/httpapi"
	"entradasya/checkin/internal/infrastructure/postgres"
	"entradasya/checkin/internal/infrastructure/tickets"
	"errors"
	"github.com/jackc/pgx/v5/pgxpool"
	"log/slog"
	"net"
	"net/http"
	"os"
	"os/signal"
	"syscall"
)

func main() {
	slog.SetDefault(slog.New(slog.NewJSONHandler(os.Stdout, nil)))
	c, err := config.Load(true)
	if err != nil {
		slog.Error(err.Error())
		os.Exit(1)
	}
	ctx, cancel := context.WithTimeout(context.Background(), c.Timeout*2)
	poolConfig, err := pgxpool.ParseConfig(c.DatabaseURL)
	if err != nil {
		slog.Error("configuración PostgreSQL inválida")
		os.Exit(1)
	}
	poolConfig.ConnConfig.ConnectTimeout = c.Timeout
	pool, err := pgxpool.NewWithConfig(ctx, poolConfig)
	if err != nil {
		slog.Error("configuración PostgreSQL inválida")
		os.Exit(1)
	}
	defer pool.Close()
	repo := postgres.New(pool)
	if err = repo.Migrate(ctx); err != nil {
		slog.Error("no se pudo preparar PostgreSQL", "error", err)
		os.Exit(1)
	}
	cancel()
	service := application.New(repo, tickets.New(c.TicketsURL, c.ServiceKey, c.Timeout))
	server := &http.Server{Addr: net.JoinHostPort(c.Host, c.Port), Handler: httpapi.New(service, c.JWTSecret, c.Issuer, c.Audience, c.Timeout), ReadHeaderTimeout: c.Timeout, ReadTimeout: c.Timeout * 2, WriteTimeout: c.Timeout * 2, IdleTimeout: c.Timeout}
	signals := make(chan os.Signal, 1)
	signal.Notify(signals, os.Interrupt, syscall.SIGTERM)
	go func() {
		<-signals
		ctx, cancel := context.WithTimeout(context.Background(), c.Timeout)
		defer cancel()
		_ = server.Shutdown(ctx)
	}()
	slog.Info("checkin escuchando", "address", server.Addr)
	if err = server.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
		slog.Error("servidor detenido", "error", err)
		os.Exit(1)
	}
}
