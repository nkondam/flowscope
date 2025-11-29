package service

import (
	"context"
	"errors"
	"fmt"
	"log/slog"

	"github.com/segmentio/kafka-go"
)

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

func (ks *KafkaService) DeleteTopic(name string) error {
	ks.mut.Lock()
	defer ks.mut.Unlock()

	if ks.client == nil {
		return errors.New("not connected")
	}

	resp, err := ks.client.DeleteTopics(context.Background(), &kafka.DeleteTopicsRequest{
		Topics: []string{name},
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
