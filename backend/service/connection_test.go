package service

import (
	"io"
	"log/slog"
	"testing"
)

func TestKafkaService_ConnectionManagement(t *testing.T) {
	// Silent logger for tests
	silentLogger := slog.New(slog.NewTextHandler(io.Discard, nil))
	ks := NewKafkaService(silentLogger)

	// Test SaveConnection
	t.Run("SaveConnection", func(t *testing.T) {
		conn := Connection{
			Name:            "Test Cluster",
			BootstrapServer: "localhost:9092",
		}
		savedConn, err := ks.SaveConnection(conn)
		if err != nil {
			t.Fatalf("SaveConnection failed: %v", err)
		}
		if savedConn.ID != 0 {
			t.Errorf("Expected ID 0, got %d", savedConn.ID)
		}
		if len(ks.connections) != 1 {
			t.Errorf("Expected 1 connection, got %d", len(ks.connections))
		}
	})

	// Test GetConnections
	t.Run("GetConnections", func(t *testing.T) {
		conns, err := ks.GetConnections()
		if err != nil {
			t.Fatalf("GetConnections failed: %v", err)
		}
		if len(conns) != 1 {
			t.Errorf("Expected 1 connection, got %d", len(conns))
		}
		if conns[0].Name != "Test Cluster" {
			t.Errorf("Expected name 'Test Cluster', got '%s'", conns[0].Name)
		}
	})

	// Test DeleteConnection
	t.Run("DeleteConnection", func(t *testing.T) {
		err := ks.DeleteConnection(0)
		if err != nil {
			t.Fatalf("DeleteConnection failed: %v", err)
		}
		if len(ks.connections) != 0 {
			t.Errorf("Expected 0 connections, got %d", len(ks.connections))
		}
	})

	// Test DeleteConnection (Not Found)
	t.Run("DeleteConnection_NotFound", func(t *testing.T) {
		err := ks.DeleteConnection(999)
		if err == nil {
			t.Error("Expected error for non-existent connection, got nil")
		}
	})
}
