package main

import (
	"context"
	"fmt"
	"log"
	"os"
	"os/signal"
	"sync"
	"syscall"
	"time"

	"github.com/segmentio/kafka-go"
)

const (
	topic     = "test-topic"
	broker    = "localhost:9093"
	partition = 0
)

func main() {
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()

	// Handle graceful shutdown
	sigChan := make(chan os.Signal, 1)
	signal.Notify(sigChan, syscall.SIGINT, syscall.SIGTERM)

	var wg sync.WaitGroup

	// Start Producer
	wg.Add(1)
	go func() {
		defer wg.Done()
		runProducer(ctx)
	}()

	// Start Fast Consumer Group
	wg.Add(1)
	go func() {
		defer wg.Done()
		runConsumer(ctx, "group-fast", 0) // 0 delay
	}()

	// Start Slow Consumer Group
	wg.Add(1)
	go func() {
		defer wg.Done()
		runConsumer(ctx, "group-slow", 2*time.Second) // 2s delay
	}()

	fmt.Println("Services started. Press Ctrl+C to stop.")
	<-sigChan
	fmt.Println("\nShutdown signal received. Stopping services...")
	cancel()
	wg.Wait()
	fmt.Println("All services stopped.")
}

func runProducer(ctx context.Context) {
	conn, err := kafka.DialLeader(ctx, "tcp", broker, topic, partition)
	if err != nil {
		log.Printf("Producer failed to dial leader: %v", err)
		return
	}
	defer conn.Close()

	ticker := time.NewTicker(2 * time.Second)
	defer ticker.Stop()

	i := 0
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			i++
			msg := fmt.Sprintf(`{
				"id": %d,
				"timestamp": "%s",
				"type": "test-event",
				"payload": {
					"description": "Test message %d",
					"data": "Some random data for testing consumer groups."
				}
			}`, i, time.Now().Format(time.RFC3339), i)

			_, err := conn.WriteMessages(
				kafka.Message{Value: []byte(msg)},
			)
			if err != nil {
				log.Printf("Producer failed to write: %v", err)
			} else {
				fmt.Printf("[Producer] Sent message %d\n", i)
			}
		}
	}
}

func runConsumer(ctx context.Context, groupID string, delay time.Duration) {
	r := kafka.NewReader(kafka.ReaderConfig{
		Brokers:  []string{broker},
		Topic:    topic,
		GroupID:  groupID,
		MinBytes: 10e3, // 10KB
		MaxBytes: 10e6, // 10MB
	})
	defer r.Close()

	fmt.Printf("[%s] Started consuming...\n", groupID)

	for {
		m, err := r.FetchMessage(ctx)
		if err != nil {
			if ctx.Err() != nil {
				return // Context canceled
			}
			log.Printf("[%s] Error fetching message: %v", groupID, err)
			continue
		}

		fmt.Printf("[%s] Processing message at offset %d\n", groupID, m.Offset)

		if delay > 0 {
			select {
			case <-ctx.Done():
				return
			case <-time.After(delay):
			}
		}

		if err := r.CommitMessages(ctx, m); err != nil {
			log.Printf("[%s] Failed to commit message: %v", groupID, err)
		}
	}
}
