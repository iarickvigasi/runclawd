package config

import "github.com/caarlos0/env/v11"

type Config struct {
	Port              string `env:"PORT"               envDefault:"7000"`
	HetznerAPIToken   string `env:"HETZNER_API_TOKEN,required"`
	HetznerImage      string `env:"HETZNER_IMAGE"      envDefault:"ubuntu-24.04"`
	HetznerLocation   string `env:"HETZNER_LOCATION"   envDefault:"hel1"`
	InternalAuthToken string `env:"INTERNAL_AUTH_TOKEN,required"`
	AnthropicAPIKey   string `env:"ANTHROPIC_API_KEY"  envDefault:""`
	LogLevel          string `env:"LOG_LEVEL"          envDefault:"info"`
}

func Load() (*Config, error) {
	cfg := &Config{}
	if err := env.Parse(cfg); err != nil {
		return nil, err
	}
	return cfg, nil
}
