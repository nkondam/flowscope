package service

import (
	"context"
	"errors"

	"github.com/segmentio/kafka-go"
)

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
