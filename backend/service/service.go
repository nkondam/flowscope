package service

import (
	"context"
	"log/slog"
	"sync"

	"github.com/segmentio/kafka-go"
)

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
