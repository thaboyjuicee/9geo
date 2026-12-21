package main

import (
	"context"
	"log"
	"net/http"
	"os"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5/pgxpool"
)

type healthResponse struct {
	Status   string `json:"status"`
	Database string `json:"database"`
}

func main() {
	gin.SetMode(ginReleaseMode())

	port := envOrDefault("PORT", "8080")
	databaseURL := envOrDefault("DATABASE_URL", "postgres://9geo:9geo@localhost:5432/9geo?sslmode=disable")

	router := gin.New()
	router.Use(gin.Logger(), gin.Recovery())
	router.GET("/healthz", healthHandler(databaseURL))

	server := &http.Server{
		Addr:    ":" + port,
		Handler: router,
	}

	log.Printf("9geo API listening on %s", server.Addr)
	if err := server.ListenAndServe(); err != nil && err != http.ErrServerClosed {
		log.Fatal(err)
	}
}

func healthHandler(databaseURL string) gin.HandlerFunc {
	return func(c *gin.Context) {
		ctx, cancel := context.WithTimeout(c.Request.Context(), 2*time.Second)
		defer cancel()

		pool, err := pgxpool.New(ctx, databaseURL)
		if err != nil {
			c.JSON(http.StatusServiceUnavailable, healthResponse{Status: "degraded", Database: "unavailable"})
			return
		}
		defer pool.Close()

		if err := pool.Ping(ctx); err != nil {
			c.JSON(http.StatusServiceUnavailable, healthResponse{Status: "degraded", Database: "unavailable"})
			return
		}

		c.JSON(http.StatusOK, healthResponse{Status: "ok", Database: "connected"})
	}
}

func envOrDefault(key, fallback string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return fallback
}

func ginReleaseMode() string {
	if os.Getenv("GIN_MODE") != "" {
		return os.Getenv("GIN_MODE")
	}
	return gin.ReleaseMode
}
