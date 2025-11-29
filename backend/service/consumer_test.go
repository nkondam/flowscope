package service

import (
	"io"
	"log/slog"
	"testing"
)

func TestKafkaService_ListConsumerGroups_NotConnected(t *testing.T) {
	silentLogger := slog.New(slog.NewTextHandler(io.Discard, nil))
	ks := NewKafkaService(silentLogger)

	_, err := ks.ListConsumerGroups()
	if err == nil {
		t.Error("Expected error when listing consumer groups without connection, got nil")
	}
}

func TestKafkaService_GetConsumerGroupOffsets_NotConnected(t *testing.T) {
	silentLogger := slog.New(slog.NewTextHandler(io.Discard, nil))
	ks := NewKafkaService(silentLogger)

	_, err := ks.GetConsumerGroupOffsets("test-group")
	if err == nil {
		t.Error("Expected error when getting offsets without connection, got nil")
	}
}

func TestKafkaService_UpdateConsumerGroupOffset_NotConnected(t *testing.T) {
	silentLogger := slog.New(slog.NewTextHandler(io.Discard, nil))
	ks := NewKafkaService(silentLogger)

	err := ks.UpdateConsumerGroupOffset("test-group", "test-topic", 0, 100)
	if err == nil {
		t.Error("Expected error when updating offset without connection, got nil")
	}
}

func TestKafkaService_StartConsuming_NotConnected(t *testing.T) {
	silentLogger := slog.New(slog.NewTextHandler(io.Discard, nil))
	ks := NewKafkaService(silentLogger)

	err := ks.StartConsuming("test-topic")
	if err == nil {
		t.Error("Expected error when starting consumer without connection, got nil")
	}
}
