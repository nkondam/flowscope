package service

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"sync"
	"time"

	"crypto/tls"
	"crypto/x509"
	"os"

	"github.com/segmentio/kafka-go"
	"github.com/wailsapp/wails/v2/pkg/runtime"
)

type Connection struct {
	ID                 int    `json:"id"`
	Name               string `json:"name"`
	BootstrapServer    string `json:"bootstrapServer"`
	UseSSL             bool   `json:"useSSL"`
	InsecureSkipVerify bool   `json:"insecureSkipVerify"`
	CAPath             string `json:"caPath"`
	CertPath           string `json:"certPath"`
	KeyPath            string `json:"keyPath"`
}

type KafkaService struct {
	ctx                 context.Context
	log                 *slog.Logger
	mut                 sync.Mutex
	client              *kafka.Client
	activeBrokerAddress string
	activeConnection    Connection
	connections         []Connection
	nextConnectionID    int

	// Consumer state
	consumerCancel context.CancelFunc
	consumerWg     sync.WaitGroup
}

func NewKafkaService(logger *slog.Logger) *KafkaService {
	return &KafkaService{
		log: logger,
	}
}

func (ks *KafkaService) Start(ctx context.Context) {
	ks.ctx = ctx
}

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
				ks.Disconnect()
			}

			ks.connections = append(ks.connections[:i], ks.connections[i+1:]...)
			ks.log.Info("Deleted connection", "id", id)
			return nil
		}
	}
	return fmt.Errorf("connection with id %d not found", id)
}

type Topic struct {
	Name              string `json:"name"`
	NumPartitions     int    `json:"numPartitions"`
	ReplicationFactor int    `json:"replicationFactor"`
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

func (ks *KafkaService) ListTopics() ([]Topic, error) {
	ks.mut.Lock()
	defer ks.mut.Unlock()

	if ks.client == nil {
		ks.log.Warn("ListTopics called without an active connection.")
		return nil, errors.New("not connected to any broker")
	}

	ks.log.Info("Fetching topics...", "address", ks.activeBrokerAddress)

	metadata, err := ks.client.Metadata(context.Background(), &kafka.MetadataRequest{})
	if err != nil {
		ks.log.Error("Failed to fetch metadata: ", slog.String("error", err.Error()))
		return nil, fmt.Errorf("failed to fetch metadata: %w", err)
	}

	topicMap := make(map[string]Topic)
	for _, topic := range metadata.Topics {

		if topic.Name == "__consumer_offsets" {
			continue
		}

		topicMap[topic.Name] = Topic{
			Name:              topic.Name,
			NumPartitions:     len(topic.Partitions),
			ReplicationFactor: len(topic.Partitions[0].Replicas),
		}
	}

	topics := make([]Topic, 0, len(topicMap))
	for _, topic := range topicMap {
		topics = append(topics, topic)
	}

	ks.log.Info("Fetched topics successfully.", "count", len(topics))
	return topics, nil
}

func (ks *KafkaService) CreateTopic(name string, partitions int, replicationFactor int) error {
	ks.mut.Lock()
	defer ks.mut.Unlock()

	if ks.client == nil {
		return errors.New("not connected")
	}

	resp, err := ks.client.CreateTopics(context.Background(), &kafka.CreateTopicsRequest{
		Topics: []kafka.TopicConfig{
			{
				Topic:             name,
				NumPartitions:     partitions,
				ReplicationFactor: replicationFactor,
			},
		},
	})
	if err != nil {
		return err
	}
	if len(resp.Errors) > 0 {
		// Just return the first error for now
		for _, err := range resp.Errors {
			if err != nil {
				return err
			}
		}
	}
	return nil
}

type ConsumerGroup struct {
	ID    string `json:"id"`
	State string `json:"state"`
}

func (ks *KafkaService) ListConsumerGroups() ([]ConsumerGroup, error) {
	ks.mut.Lock()
	defer ks.mut.Unlock()

	if ks.client == nil {
		return nil, errors.New("not connected")
	}

	resp, err := ks.client.ListGroups(context.Background(), &kafka.ListGroupsRequest{})
	if err != nil {
		return nil, err
	}

	var groups []ConsumerGroup
	for _, g := range resp.Groups {
		groups = append(groups, ConsumerGroup{
			ID:    g.GroupID,
			State: g.ProtocolType, // Using ProtocolType as a proxy for state/type info for now
		})
	}
	return groups, nil
}

type GroupOffset struct {
	Topic     string `json:"topic"`
	Partition int    `json:"partition"`
	Offset    int64  `json:"offset"`
}

func (ks *KafkaService) GetConsumerGroupOffsets(groupID string) ([]GroupOffset, error) {
	ks.mut.Lock()
	defer ks.mut.Unlock()

	if ks.client == nil {
		return nil, errors.New("not connected")
	}

	resp, err := ks.client.OffsetFetch(context.Background(), &kafka.OffsetFetchRequest{
		GroupID: groupID,
	})
	if err != nil {
		return nil, err
	}

	var offsets []GroupOffset
	for topic, partitions := range resp.Topics {
		for partition, offset := range partitions {
			offsets = append(offsets, GroupOffset{
				Topic:     topic,
				Partition: partition,
				Offset:    offset.CommittedOffset,
			})
		}
	}
	return offsets, nil
}

func (ks *KafkaService) UpdateConsumerGroupOffset(groupID string, topic string, partition int, offset int64) error {
	ks.mut.Lock()
	defer ks.mut.Unlock()

	if ks.client == nil {
		return errors.New("not connected")
	}

	_, err := ks.client.OffsetCommit(context.Background(), &kafka.OffsetCommitRequest{
		GroupID: groupID,
		Topics: map[string][]kafka.OffsetCommit{
			topic: {
				{
					Partition: partition,
					Offset:    offset,
				},
			},
		},
	})
	return err
}

func (ks *KafkaService) ProduceMessage(topic string, key string, value string) error {
	ks.mut.Lock()
	address := ks.activeBrokerAddress
	ks.mut.Unlock()

	if address == "" {
		return errors.New("not connected")
	}

	w := &kafka.Writer{
		Addr:     kafka.TCP(address),
		Topic:    topic,
		Balancer: &kafka.LeastBytes{},
	}
	defer w.Close()

	err := w.WriteMessages(context.Background(),
		kafka.Message{
			Key:   []byte(key),
			Value: []byte(value),
		},
	)
	if err != nil {
		ks.log.Error("Failed to produce message", "error", err)
		return err
	}
	return nil
}

func (ks *KafkaService) StartConsuming(topic string) error {
	ks.mut.Lock()
	address := ks.activeBrokerAddress
	// Stop any existing consumer
	if ks.consumerCancel != nil {
		ks.consumerCancel()
		ks.consumerWg.Wait()
	}
	ks.mut.Unlock()

	if address == "" {
		return errors.New("not connected")
	}

	ctx, cancel := context.WithCancel(context.Background())
	ks.mut.Lock()
	ks.consumerCancel = cancel
	ks.mut.Unlock()

	ks.consumerWg.Add(1)
	go func() {
		defer ks.consumerWg.Done()
		r := kafka.NewReader(kafka.ReaderConfig{
			Brokers:   []string{address},
			Topic:     topic,
			Partition: 0, // Consuming from partition 0 for simplicity in this demo
			MaxBytes:  10e6,
		})
		defer r.Close()

		// Set read deadline to allow checking for context cancellation
		for {
			m, err := r.ReadMessage(ctx)
			if err != nil {
				if errors.Is(err, context.Canceled) {
					return
				}
				ks.log.Error("Error reading message", "error", err)
				continue
			}
				// Emit event to frontend
				if ks.ctx != nil {
					runtime.EventsEmit(ks.ctx, "message", map[string]string{
						"topic":     m.Topic,
						"partition": fmt.Sprintf("%d", m.Partition),
						"offset":    fmt.Sprintf("%d", m.Offset),
						"key":       string(m.Key),
						"value":     string(m.Value),
						"timestamp": m.Time.String(),
					})
				}
		}
	}()

	return nil
}

func (ks *KafkaService) StopConsuming() {
	ks.mut.Lock()
	defer ks.mut.Unlock()
	if ks.consumerCancel != nil {
		ks.consumerCancel()
		ks.consumerCancel = nil
	}
}
