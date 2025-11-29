package service

import (
	"io"
	"log/slog"
	"testing"
)

func TestKafkaService_ProduceMessage_NotConnected(t *testing.T) {
	silentLogger := slog.New(slog.NewTextHandler(io.Discard, nil))
	ks := NewKafkaService(silentLogger)

	err := ks.ProduceMessage("test-topic", "key", "value")
	if err == nil {
		t.Error("Expected error when producing message without connection, got nil")
	}
}
