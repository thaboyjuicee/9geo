package main

import (
	"errors"
	"net/http"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/9geo/9geo/backend/internal/game"
)

type clueResponse struct {
	ID      int64   `json:"id"`
	Order   int     `json:"order"`
	Penalty float64 `json:"penalty"`
	Label   string  `json:"label"`
}

type roundResponse struct {
	RoundID     int64          `json:"roundId"`
	RoundNumber int            `json:"roundNumber"`
	Image       roundImage     `json:"image"`
	Clues       []clueResponse `json:"clues"`
}

type roundImage struct {
	Type        string `json:"type"`
	Source      string `json:"source"`
	Attribution string `json:"attribution"`
	Provider    string `json:"provider"`
}

type guessRequest struct {
	UserID    int64   `json:"userId"`
	Latitude  float64 `json:"latitude"`
	Longitude float64 `json:"longitude"`
	ClueIDs   []int64 `json:"clueIds"`
}

func registerAPIRoutes(router *gin.Engine, pool *pgxpool.Pool) {
	router.GET("/api/challenges/today", todayChallengeHandler(pool))
	router.GET("/api/challenges/:challengeId/rounds/:roundNumber", roundHandler(pool))
	router.GET("/api/rounds/:roundId/clues/:clueId", clueHandler(pool))
	router.POST("/api/rounds/:roundId/guesses", guessHandler(pool))
}

func todayChallengeHandler(pool *pgxpool.Pool) gin.HandlerFunc {
	return func(c *gin.Context) {
		var id int64
		var title string
		var challengeDate time.Time
		var roundCount int
		err := pool.QueryRow(c.Request.Context(), `
			SELECT dc.id, dc.title, dc.challenge_date, COUNT(cr.id)
			FROM daily_challenges dc
			LEFT JOIN challenge_rounds cr ON cr.challenge_id = dc.id
			WHERE dc.challenge_date = CURRENT_DATE
			GROUP BY dc.id, dc.title, dc.challenge_date
		`).Scan(&id, &title, &challengeDate, &roundCount)
		if errors.Is(err, pgx.ErrNoRows) {
			c.JSON(http.StatusNotFound, gin.H{"error": "No challenge is configured for today"})
			return
		}
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Could not load today's challenge"})
			return
		}

		c.JSON(http.StatusOK, gin.H{
			"id": id, "title": title, "date": challengeDate.Format("2006-01-02"),
			"roundCount": roundCount,
		})
	}
}

func roundHandler(pool *pgxpool.Pool) gin.HandlerFunc {
	return func(c *gin.Context) {
		challengeID, err := strconv.ParseInt(c.Param("challengeId"), 10, 64)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid challenge id"})
			return
		}
		roundNumber, err := strconv.Atoi(c.Param("roundNumber"))
		if err != nil || roundNumber < 1 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid round number"})
			return
		}

		var roundID int64
		var image roundImage
		err = pool.QueryRow(c.Request.Context(), `
			SELECT cr.id, li.image_type, li.source_reference, li.attribution, li.provider
			FROM challenge_rounds cr
			JOIN location_images li ON li.location_id = cr.location_id
			WHERE cr.challenge_id = $1 AND cr.round_number = $2
			ORDER BY li.id
			LIMIT 1
		`, challengeID, roundNumber).Scan(&roundID, &image.Type, &image.Source, &image.Attribution, &image.Provider)
		if errors.Is(err, pgx.ErrNoRows) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Round not found"})
			return
		}
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Could not load round"})
			return
		}

		rows, err := pool.Query(c.Request.Context(), `
			SELECT lc.id, lc.sort_order, lc.penalty
			FROM challenge_rounds cr
			JOIN location_clues lc ON lc.location_id = cr.location_id
			WHERE cr.id = $1
			ORDER BY lc.sort_order
		`, roundID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Could not load clues"})
			return
		}
		defer rows.Close()

		clues := make([]clueResponse, 0)
		for rows.Next() {
			var clue clueResponse
			if err := rows.Scan(&clue.ID, &clue.Order, &clue.Penalty); err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Could not load clues"})
				return
			}
			clue.Label = "Clue " + strconv.Itoa(clue.Order)
			clues = append(clues, clue)
		}

		c.JSON(http.StatusOK, roundResponse{
			RoundID: roundID, RoundNumber: roundNumber, Image: image, Clues: clues,
		})
	}
}

func clueHandler(pool *pgxpool.Pool) gin.HandlerFunc {
	return func(c *gin.Context) {
		roundID, err := strconv.ParseInt(c.Param("roundId"), 10, 64)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid round id"})
			return
		}
		clueID, err := strconv.ParseInt(c.Param("clueId"), 10, 64)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid clue id"})
			return
		}

		var text string
		var penalty float64
		err = pool.QueryRow(c.Request.Context(), `
			SELECT lc.text, lc.penalty
			FROM challenge_rounds cr
			JOIN location_clues lc ON lc.location_id = cr.location_id AND lc.id = $2
			WHERE cr.id = $1
		`, roundID, clueID).Scan(&text, &penalty)
		if errors.Is(err, pgx.ErrNoRows) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Clue not found"})
			return
		}
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Could not load clue"})
			return
		}
		c.JSON(http.StatusOK, gin.H{"id": clueID, "text": text, "penalty": penalty})
	}
}

func guessHandler(pool *pgxpool.Pool) gin.HandlerFunc {
	return func(c *gin.Context) {
		roundID, err := strconv.ParseInt(c.Param("roundId"), 10, 64)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid round id"})
			return
		}

		var request guessRequest
		if err := c.ShouldBindJSON(&request); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		if request.UserID == 0 {
			request.UserID = 1
		}
		if request.Latitude < -90 || request.Latitude > 90 || request.Longitude < -180 || request.Longitude > 180 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Guess coordinates are out of range"})
			return
		}

		var challengeID int64
		var answerLat float64
		var answerLon float64
		var locationName string
		err = pool.QueryRow(c.Request.Context(), `
			SELECT cr.challenge_id, l.latitude, l.longitude, l.name
			FROM challenge_rounds cr
			JOIN locations l ON l.id = cr.location_id
			WHERE cr.id = $1
		`, roundID).Scan(&challengeID, &answerLat, &answerLon, &locationName)
		if errors.Is(err, pgx.ErrNoRows) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Round not found"})
			return
		}
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Could not load round"})
			return
		}

		var cluePenalty float64
		if len(request.ClueIDs) > 0 {
			err = pool.QueryRow(c.Request.Context(), `
				SELECT COALESCE(SUM(lc.penalty), 0)
				FROM challenge_rounds cr
				JOIN location_clues lc ON lc.location_id = cr.location_id
				WHERE cr.id = $1 AND lc.id = ANY($2::bigint[])
			`, roundID, request.ClueIDs).Scan(&cluePenalty)
			if err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Could not validate clues"})
				return
			}
		}

		distance := game.HaversineDistanceMeters(request.Latitude, request.Longitude, answerLat, answerLon)
		score := game.Score(distance, cluePenalty, game.DefaultScoringConfig())
		_, err = pool.Exec(c.Request.Context(), `
			INSERT INTO player_attempts (
				user_id, challenge_id, round_id, guess_latitude, guess_longitude,
				clue_ids, distance_meters, score
			) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
		`, request.UserID, challengeID, roundID, request.Latitude, request.Longitude,
			request.ClueIDs, distance, score)
		if err != nil {
			var pgErr *pgconn.PgError
			if errors.As(err, &pgErr) && pgErr.Code == "23505" {
				c.JSON(http.StatusConflict, gin.H{"error": "Guess already submitted"})
				return
			}
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Could not record guess"})
			return
		}

		c.JSON(http.StatusOK, gin.H{
			"distanceMeters": distance,
			"score":          score,
			"cluePenalty":    cluePenalty,
			"guess":          gin.H{"latitude": request.Latitude, "longitude": request.Longitude},
			"answer":         gin.H{"latitude": answerLat, "longitude": answerLon, "name": locationName},
		})
	}
}
