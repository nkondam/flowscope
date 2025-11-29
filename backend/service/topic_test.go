package service

import (
	"io"
	"log/slog"
	"testing"
)

func TestKafkaService_ListTopics_NotConnected(t *testing.T) {
	silentLogger := slog.New(slog.NewTextHandler(io.Discard, nil))
	ks := NewKafkaService(silentLogger)

	_, err := ks.ListTopics()
	if err == nil {
		t.Error("Expected error when listing topics without connection, got nil")
	}
}

func TestKafkaService_CreateTopic_NotConnected(t *testing.T) {
	silentLogger := slog.New(slog.NewTextHandler(io.Discard, nil))
	ks := NewKafkaService(silentLogger)

	err := ks.CreateTopic("test-topic", 1, 1)
	if err == nil {
		t.Error("Expected error when creating topic without connection, got nil")
	}
}
