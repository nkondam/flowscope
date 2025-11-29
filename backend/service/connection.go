package service

import (
	"context"
	"crypto/tls"
	"crypto/x509"
	"fmt"
	"log/slog"
	"os"
	"time"

	"github.com/segmentio/kafka-go"
	"github.com/wailsapp/wails/v2/pkg/runtime"
)

func (ks *KafkaService) GetConnections() ([]Connection, error) {
	ks.mut.Lock()
	defer ks.mut.Unlock()
	// Return a copy to avoid race conditions if the slice is modified elsewhere.
	conns := make([]Connection, len(ks.connections))
	copy(conns, ks.connections)
	return conns, nil
}

func (ks *KafkaService) SaveConnection(conn Connection) (Connection, error) {
	ks.mut.Lock()
	defer ks.mut.Unlock()

	conn.ID = ks.nextConnectionID
	ks.nextConnectionID++
	ks.connections = append(ks.connections, conn)
	ks.log.Info("Saved new connection", "name", conn.Name, "id", conn.ID)
	return conn, nil
}

func (ks *KafkaService) GetActiveConnection() (Connection, error) {
	ks.mut.Lock()
	defer ks.mut.Unlock()
	return ks.activeConnection, nil
}

func (ks *KafkaService) DeleteConnection(id int) error {
	ks.mut.Lock()
	defer ks.mut.Unlock()

	for i, conn := range ks.connections {
		if conn.ID == id {
			// If deleting the active connection, disconnect first
			if ks.activeConnection.ID == id {
				ks.disconnect()
			}

			ks.connections = append(ks.connections[:i], ks.connections[i+1:]...)
			ks.log.Info("Deleted connection", "id", id)
			return nil
		}
	}
	return fmt.Errorf("connection with id %d not found", id)
}

func (ks *KafkaService) Connect(conn Connection) error {
	ks.mut.Lock()
	defer ks.mut.Unlock()
	ks.log.Info("Attempting to connect... ", slog.String("bootstrapServer", conn.BootstrapServer))

	var newClient *kafka.Client

	if conn.UseSSL {
		tlsConfig := &tls.Config{
			InsecureSkipVerify: conn.InsecureSkipVerify,
		}

		if conn.CAPath != "" {
			caCert, err := os.ReadFile(conn.CAPath)
			if err != nil {
				return fmt.Errorf("failed to read CA certificate: %w", err)
			}
			caCertPool := x509.NewCertPool()
			caCertPool.AppendCertsFromPEM(caCert)
			tlsConfig.RootCAs = caCertPool
		}

		if conn.CertPath != "" && conn.KeyPath != "" {
			cert, err := tls.LoadX509KeyPair(conn.CertPath, conn.KeyPath)
			if err != nil {
				return fmt.Errorf("failed to load client certificate/key: %w", err)
			}
			tlsConfig.Certificates = []tls.Certificate{cert}
		}

		dialer := &kafka.Dialer{
			Timeout:   10 * time.Second,
			DualStack: true,
			TLS:       tlsConfig,
		}

		newClient = &kafka.Client{
			Addr: kafka.TCP(conn.BootstrapServer),
			Transport: &kafka.Transport{
				Dial: dialer.DialFunc,
				TLS:  dialer.TLS,
			},
		}
	} else {
		newClient = &kafka.Client{
			Addr:    kafka.TCP(conn.BootstrapServer),
			Timeout: 10 * time.Second,
		}
	}

	_, err := newClient.Metadata(context.Background(), &kafka.MetadataRequest{})
	if err != nil {
		ks.log.Error("Connection failed: ", slog.String("error", err.Error()))
		return fmt.Errorf("failed to connect to broker: %w", err)
	}

	ks.client = newClient
	ks.activeBrokerAddress = conn.BootstrapServer
	ks.activeConnection = conn
	if ks.ctx != nil {
		runtime.EventsEmit(ks.ctx, "connection_changed", conn)
	}
	ks.log.Info("Connected successfully to broker: ", slog.String("broker", conn.BootstrapServer))
	return nil
}

func (ks *KafkaService) Disconnect() {
	ks.mut.Lock()
	defer ks.mut.Unlock()
	ks.disconnect()
}

func (ks *KafkaService) disconnect() {
	if ks.client != nil {
		ks.log.Info("Closing connection to broker: ", slog.String("broker", ks.activeBrokerAddress))
		ks.client = nil
		ks.activeBrokerAddress = ""
		ks.activeConnection = Connection{}
		if ks.ctx != nil {
			runtime.EventsEmit(ks.ctx, "connection_changed", nil)
		}
		ks.log.Info("Connection closed.")
	} else {
		ks.log.Info("No active connection to close.")
	}
}
