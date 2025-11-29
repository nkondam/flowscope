package service

import (
	"context"
	"errors"
	"fmt"


	"github.com/segmentio/kafka-go"
	"github.com/wailsapp/wails/v2/pkg/runtime"
)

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
