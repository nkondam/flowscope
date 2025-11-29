package service

import (
	"io" // Import for discarding log output
	"log/slog"
	"testing"
)

func TestKafkaService_Connect(t *testing.T) {
	// A "silent" logger for tests that discards all output.
	silentLogger := slog.New(slog.NewTextHandler(io.Discard, nil))

	tests := []struct {
		name string

		bootstrapServer string
		wantErr         bool
	}{
		{
			name:            "Valid Connection",
			bootstrapServer: "localhost:9093", // Assumes Kafka is running here for the test
			wantErr:         false,
		},
		{
			name:            "Invalid Connection",
			bootstrapServer: "invalid-host:9093",
			wantErr:         true,
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			// Skip the valid connection test if you don't have Kafka running locally.
			if tt.name == "Valid Connection" {
				// You can add logic here to check if Kafka is available
				// t.Skip("Skipping test: Kafka not available at localhost:9093")
			}

			// Create the service with the silent logger
			ks := NewKafkaService(silentLogger)

			// Call Connect with the correct single argument
			err := ks.Connect(Connection{BootstrapServer: tt.bootstrapServer})

			if (err != nil) != tt.wantErr {
				t.Errorf("KafkaService.Connect() error = %v, wantErr %v", err, tt.wantErr)
			}

			// Disconnect if the connection was successful
			if err == nil {
				ks.Disconnect()
			}
		})
	}
}
