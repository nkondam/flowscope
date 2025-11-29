package main

import (
	"context"
	"embed"
	"flowscope/backend"
	"flowscope/backend/common"
	"flowscope/backend/service"

	"log"
	"log/slog"

	"github.com/wailsapp/wails/v2"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"
)

//go:embed all:frontend/dist
var assets embed.FS

func main() {
	// Create an instance of the app structure
	app := backend.NewApp()

	logger := slog.New(slog.NewTextHandler(log.Default().Writer(), &slog.HandlerOptions{
		Level: slog.LevelDebug,
	}))

	logger.Info("Starting application...")
	kafkaService := service.NewKafkaService(logger)

	// Create application with options
	err := wails.Run(&options.App{
		Title:  common.AppName,
		Width:  common.Width,
		Height: common.Height,
		//Frameless: true,
		AssetServer: &assetserver.Options{
			Assets: assets,
		},
		BackgroundColour: &options.RGBA{R: 27, G: 38, B: 54, A: 1},
		OnStartup: func(ctx context.Context) {
			app.Start(ctx)
			kafkaService.Start(ctx)
		},
		Bind: []interface{}{
			app,
			kafkaService,
		},
	})

	if err != nil {
		println("Error:", err.Error())
	}
}
