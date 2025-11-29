package main

import (
	"context"
	"fmt"
	"log"
	"time"

	"github.com/segmentio/kafka-go"
)

func main() {
	// Configuration
	topic := "test-topic"
	partition := 0
	broker := "localhost:9093"

	fmt.Printf("Starting producer for topic '%s' at %s\n", topic, broker)

	conn, err := kafka.DialLeader(context.Background(), "tcp", broker, topic, partition)
	if err != nil {
		log.Fatal("failed to dial leader:", err)
	}
	defer conn.Close()

	ticker := time.NewTicker(5 * time.Second)
	defer ticker.Stop()

	i := 0
	for range ticker.C {
		i++
		// Generate a larger JSON message
		msg := fmt.Sprintf(`{
			"id": %d,
			"timestamp": "%s",
			"type": "test-event",
			"payload": {
				"description": "This is a larger message to test the expand functionality in the consumer view.",
				"data": "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.",
				"details": {
					"field1": "value1",
					"field2": "value2",
					"field3": [1, 2, 3, 4, 5],
					"nested": {
						"deep": "property"
					}
				}
			}
		}`, i, time.Now().Format(time.RFC3339))
		_, err := conn.WriteMessages(
			kafka.Message{Value: []byte(msg)},
		)
		if err != nil {
			log.Printf("failed to write messages: %v", err)
		} else {
			fmt.Printf("Sent: %s\n", msg)
		}
	}
}
