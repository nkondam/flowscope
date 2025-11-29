package service

import (
	"context"
	"io"
	"log/slog"
	"testing"
)

func TestNewKafkaService(t *testing.T) {
	silentLogger := slog.New(slog.NewTextHandler(io.Discard, nil))
	ks := NewKafkaService(silentLogger)

	if ks == nil {
		t.Fatal("NewKafkaService returned nil")
	}
	if ks.log != silentLogger {
		t.Error("Logger not set correctly")
	}
}

func TestKafkaService_Start(t *testing.T) {
	silentLogger := slog.New(slog.NewTextHandler(io.Discard, nil))
	ks := NewKafkaService(silentLogger)
	ctx := context.Background()

	ks.Start(ctx)

	if ks.ctx != ctx {
		t.Error("Context not set correctly in Start")
	}
}
