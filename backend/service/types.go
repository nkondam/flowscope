package service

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

type Topic struct {
	Name              string `json:"name"`
	NumPartitions     int    `json:"numPartitions"`
	ReplicationFactor int    `json:"replicationFactor"`
}

type ConsumerGroup struct {
	ID    string `json:"id"`
	State string `json:"state"`
}

type GroupOffset struct {
	Topic     string `json:"topic"`
	Partition int    `json:"partition"`
	Offset    int64  `json:"offset"`
}
