package main

import (
	"context"
	"database/sql"
	"log"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	_ "github.com/jackc/pgx/v5/stdlib"
)

type Server struct {
	DB       *sql.DB
	Sessions *SessionStore
}

func main() {
	gin.SetMode(ginReleaseMode())
	databaseURL := envOrDefault("DATABASE_URL", "postgres://9geo:9geo@localhost:5432/9geo?sslmode=disable")
	db, err := sql.Open("pgx", databaseURL)
	if err != nil {
		log.Fatal(err)
	}
	defer db.Close()
	db.SetMaxOpenConns(10)
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	if err := db.PingContext(ctx); err != nil {
		log.Fatal(err)
	}

	server := &Server{DB: db, Sessions: NewSessionStore(db)}
	ensureAdmin(db)

	router := gin.New()
	router.Use(gin.Logger(), gin.Recovery(), corsMiddleware())
	server.routes(router)

	httpServer := &http.Server{Addr: ":" + envOrDefault("PORT", "8080"), Handler: router}
	log.Printf("9geo API listening on %s", httpServer.Addr)
	if err := httpServer.ListenAndServe(); err != nil && err != http.ErrServerClosed {
		log.Fatal(err)
	}
}

func corsMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		origin := c.GetHeader("Origin")
		allowedOrigins := envOrDefault("WEB_ORIGINS", envOrDefault("WEB_ORIGIN", "http://localhost:3000"))
		for _, allowed := range strings.Split(allowedOrigins, ",") {
			if origin != "" && origin == strings.TrimSpace(allowed) {
				c.Header("Access-Control-Allow-Origin", origin)
				c.Header("Access-Control-Allow-Credentials", "true")
				c.Header("Access-Control-Allow-Headers", "Content-Type")
				c.Header("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS")
				c.Header("Vary", "Origin")
				break
			}
		}
		if c.Request.Method == http.MethodOptions {
			c.AbortWithStatus(http.StatusNoContent)
			return
		}
		c.Next()
	}
}

func envOrDefault(key, fallback string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return fallback
}

func ginReleaseMode() string {
	if value := os.Getenv("GIN_MODE"); value != "" {
		return value
	}
	return gin.ReleaseMode
}
