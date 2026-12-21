package main

import (
	"context"
	"crypto/rand"
	"database/sql"
	"encoding/hex"
	"log"
	"strconv"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
	"golang.org/x/crypto/bcrypt"

	"github.com/9geo/9geo/backend/internal/game"
)

type session struct {
	UserID int64
	Email  string
	Role   string
}

type SessionStore struct {
	mu       sync.RWMutex
	sessions map[string]session
}

func NewSessionStore() *SessionStore {
	return &SessionStore{sessions: map[string]session{}}
}
func (s *SessionStore) Create(user session) string {
	b := make([]byte, 32)
	_, _ = rand.Read(b)
	id := hex.EncodeToString(b)
	s.mu.Lock()
	s.sessions[id] = user
	s.mu.Unlock()
	return id
}
func (s *SessionStore) Get(id string) (session, bool) {
	s.mu.RLock()
	v, ok := s.sessions[id]
	s.mu.RUnlock()
	return v, ok
}
func (s *SessionStore) Delete(id string) {
	s.mu.Lock()
	delete(s.sessions, id)
	s.mu.Unlock()
}
func (s *Server) routes(r *gin.Engine) {
	r.GET("/healthz", s.health)
	r.GET("/api/today", s.today)
	r.GET("/api/leaderboard", s.leaderboard)
	r.POST("/api/auth/register", s.register)
	r.POST("/api/auth/login", s.login)
	r.POST("/api/auth/logout", s.logout)
	r.GET("/api/me/challenge", s.requireAuth(s.meChallenge))
	r.GET("/api/rounds/:n", s.requireAuth(s.round))
	r.POST("/api/rounds/:n/clues/:level/reveal", s.requireAuth(s.revealClue))
	r.POST("/api/rounds/:n/guess", s.requireAuth(s.guess))
	r.GET("/api/results", s.requireAuth(s.results))
}

func (s *Server) health(c *gin.Context) {
	ctx, cancel := context.WithTimeout(c.Request.Context(), 2*time.Second)
	defer cancel()
	if err := s.DB.PingContext(ctx); err != nil {
		c.JSON(503, gin.H{"status": "degraded", "database": "unavailable"})
		return
	}
	c.JSON(200, gin.H{"status": "ok", "database": "connected"})
}

func (s *Server) requireAuth(next gin.HandlerFunc) gin.HandlerFunc {
	return func(c *gin.Context) {
		cookie, err := c.Cookie("9geo_session")
		if err != nil {
			c.JSON(401, gin.H{"error": "Sign in required"})
			return
		}
		user, ok := s.Sessions.Get(cookie)
		if !ok {
			c.JSON(401, gin.H{"error": "Sign in required"})
			return
		}
		c.Set("session", user)
		next(c)
	}
}

func currentSession(c *gin.Context) session { v, _ := c.Get("session"); return v.(session) }

func (s *Server) register(c *gin.Context) {
	var in struct {
		Email       string `json:"email"`
		Password    string `json:"password"`
		DisplayName string `json:"displayName"`
	}
	if err := c.ShouldBindJSON(&in); err != nil || in.Email == "" || len(in.Password) < 8 {
		c.JSON(400, gin.H{"error": "Email and a password of at least 8 characters are required"})
		return
	}
	hash, _ := bcrypt.GenerateFromPassword([]byte(in.Password), bcrypt.DefaultCost)
	if in.DisplayName == "" {
		in.DisplayName = in.Email
	}
	var id int64
	err := s.DB.QueryRow(`INSERT INTO users(email,password_hash,display_name) VALUES($1,$2,$3) RETURNING id`, in.Email, string(hash), in.DisplayName).Scan(&id)
	if err != nil {
		c.JSON(409, gin.H{"error": "An account with that email already exists"})
		return
	}
	s.setSession(c, session{UserID: id, Email: in.Email, Role: "player"})
	c.JSON(201, gin.H{"id": id, "email": in.Email, "displayName": in.DisplayName})
}

func (s *Server) login(c *gin.Context) {
	var in struct{ Email, Password string }
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(400, gin.H{"error": "Invalid request"})
		return
	}
	var id int64
	var hash, name, role string
	err := s.DB.QueryRow(`SELECT id,password_hash,display_name,role FROM users WHERE email=$1`, in.Email).Scan(&id, &hash, &name, &role)
	if err != nil || bcrypt.CompareHashAndPassword([]byte(hash), []byte(in.Password)) != nil {
		c.JSON(401, gin.H{"error": "Invalid email or password"})
		return
	}
	s.setSession(c, session{UserID: id, Email: in.Email, Role: role})
	c.JSON(200, gin.H{"id": id, "email": in.Email, "displayName": name, "role": role})
}

func (s *Server) setSession(c *gin.Context, user session) {
	id := s.Sessions.Create(user)
	c.SetCookie("9geo_session", id, 86400*7, "/", "", false, true)
}

func (s *Server) logout(c *gin.Context) {
	if id, err := c.Cookie("9geo_session"); err == nil {
		s.Sessions.Delete(id)
	}
	c.SetCookie("9geo_session", "", -1, "/", "", false, true)
	c.Status(204)
}

func (s *Server) today(c *gin.Context) {
	var id int64
	var title, date string
	var rounds int
	err := s.DB.QueryRow(`SELECT id,title,challenge_date::text,round_count FROM daily_challenges WHERE challenge_date=CURRENT_DATE AND status='published'`).Scan(&id, &title, &date, &rounds)
	if err != nil {
		c.JSON(404, gin.H{"error": "No challenge is published for today"})
		return
	}
	c.JSON(200, gin.H{"id": id, "title": title, "date": date, "roundCount": rounds})
}

func (s *Server) meChallenge(c *gin.Context) {
	s.today(c)
}

func (s *Server) round(c *gin.Context) {
	n, _ := strconv.Atoi(c.Param("n"))
	var challengeID int64
	if err := s.DB.QueryRow(`SELECT id FROM daily_challenges WHERE challenge_date=CURRENT_DATE AND status='published'`).Scan(&challengeID); err != nil {
		c.JSON(404, gin.H{"error": "Challenge not found"})
		return
	}
	var roundID, locationID int64
	var provider, kind, url, attribution, license sql.NullString
	err := s.DB.QueryRow(`
SELECT cr.id,cr.location_id,li.provider,li.kind,COALESCE(li.url,''),COALESCE(li.attribution,''),COALESCE(li.license,'')
FROM challenge_rounds cr JOIN location_images li ON li.location_id=cr.location_id AND li.is_primary
WHERE cr.challenge_id=$1 AND cr.round_number=$2`, challengeID, n).Scan(&roundID, &locationID, &provider, &kind, &url, &attribution, &license)
	if err != nil {
		c.JSON(404, gin.H{"error": "Round not found"})
		return
	}
	rows, _ := s.DB.Query(`SELECT level,label FROM location_clues WHERE location_id=$1 ORDER BY level`, locationID)
	defer rows.Close()
	clues := []gin.H{}
	for rows.Next() {
		var level int
		var label string
		rows.Scan(&level, &label)
		clues = append(clues, gin.H{"level": level, "label": label})
	}
	c.JSON(200, gin.H{
		"round":   n,
		"roundId": roundID,
		"image": gin.H{
			"provider":    provider.String,
			"type":        kind.String,
			"kind":        kind.String,
			"source":      url.String,
			"url":         url.String,
			"attribution": attribution.String,
			"license":     license.String,
		},
		"clues": clues,
	})
}

func (s *Server) revealClue(c *gin.Context) {
	n, _ := strconv.Atoi(c.Param("n"))
	level, _ := strconv.Atoi(c.Param("level"))
	if level < 1 || level > 4 {
		c.JSON(400, gin.H{"error": "Invalid clue level"})
		return
	}
	user := currentSession(c)
	var challengeID, roundID, locationID int64
	err := s.DB.QueryRow(`
SELECT dc.id,cr.id,cr.location_id FROM daily_challenges dc JOIN challenge_rounds cr ON cr.challenge_id=dc.id
WHERE dc.challenge_date=CURRENT_DATE AND cr.round_number=$1`, n).Scan(&challengeID, &roundID, &locationID)
	if err != nil {
		c.JSON(404, gin.H{"error": "Round not found"})
		return
	}
	var text string
	err = s.DB.QueryRow(`SELECT text FROM location_clues WHERE location_id=$1 AND level=$2`, locationID, level).Scan(&text)
	if err != nil {
		c.JSON(404, gin.H{"error": "Clue not found"})
		return
	}
	_, err = s.DB.Exec(`INSERT INTO clue_reveals(challenge_id,round_id,user_id,clue_level) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING`, challengeID, roundID, user.UserID, level)
	if err != nil {
		c.JSON(500, gin.H{"error": "Could not record clue"})
		return
	}
	c.JSON(200, gin.H{"level": level, "text": text})
}

func (s *Server) guess(c *gin.Context) {
	n, _ := strconv.Atoi(c.Param("n"))
	user := currentSession(c)
	var challengeID, roundID, locationID int64
	err := s.DB.QueryRow(`
SELECT dc.id,cr.id,cr.location_id FROM daily_challenges dc JOIN challenge_rounds cr ON cr.challenge_id=dc.id
WHERE dc.challenge_date=CURRENT_DATE AND cr.round_number=$1`, n).Scan(&challengeID, &roundID, &locationID)
	if err != nil {
		c.JSON(404, gin.H{"error": "Round not found"})
		return
	}

	var glat, glng, distance float64
	var base, score, clues int
	err = s.DB.QueryRow(`SELECT guessed_latitude,guessed_longitude,distance_km,base_score,score,clues_revealed FROM player_attempts WHERE round_id=$1 AND user_id=$2`, roundID, user.UserID).Scan(&glat, &glng, &distance, &base, &score, &clues)
	if err == nil {
		var alat, alng float64
		var name string
		s.DB.QueryRow(`SELECT latitude,longitude,name FROM locations WHERE id=$1`, locationID).Scan(&alat, &alng, &name)
		c.JSON(200, gin.H{"repeat": true, "distanceKm": distance, "baseScore": base, "score": score, "cluesRevealed": clues, "guess": gin.H{"latitude": glat, "longitude": glng}, "answer": gin.H{"latitude": alat, "longitude": alng, "name": name}})
		return
	}

	var in struct {
		Latitude  float64 `json:"latitude"`
		Longitude float64 `json:"longitude"`
	}
	if err := c.ShouldBindJSON(&in); err != nil || in.Latitude < -90 || in.Latitude > 90 || in.Longitude < -180 || in.Longitude > 180 {
		c.JSON(400, gin.H{"error": "A valid latitude and longitude are required"})
		return
	}
	var alat, alng float64
	var name string
	if err := s.DB.QueryRow(`SELECT latitude,longitude,name FROM locations WHERE id=$1`, locationID).Scan(&alat, &alng, &name); err != nil {
		c.JSON(500, gin.H{"error": "Could not load answer"})
		return
	}
	distance = game.Haversine(in.Latitude, in.Longitude, alat, alng)
	s.DB.QueryRow(`SELECT COUNT(*) FROM clue_reveals WHERE round_id=$1 AND user_id=$2`, roundID, user.UserID).Scan(&clues)
	var maxScore int
	var decay, perfect, cluePenalty, maxPenalty float64
	s.DB.QueryRow(`SELECT max_score_per_round,decay_km,perfect_radius_km,clue_penalty_pct,max_clue_penalty_pct FROM game_settings WHERE id=1`).Scan(&maxScore, &decay, &perfect, &cluePenalty, &maxPenalty)
	settings := game.Settings{MaxScore: float64(maxScore), DecayKM: decay, PerfectRadiusKM: perfect, CluePenaltyPct: cluePenalty, MaxPenaltyPct: maxPenalty}
	base = game.BaseScore(distance, settings)
	score = game.Score(distance, clues, settings)
	_, err = s.DB.Exec(`INSERT INTO player_attempts(challenge_id,round_id,user_id,guessed_latitude,guessed_longitude,distance_km,base_score,score,clues_revealed) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT(round_id,user_id) DO NOTHING`, challengeID, roundID, user.UserID, in.Latitude, in.Longitude, distance, base, score, clues)
	if err != nil {
		c.JSON(500, gin.H{"error": "Could not record guess"})
		return
	}
	c.JSON(200, gin.H{"repeat": false, "distanceKm": distance, "baseScore": base, "score": score, "cluesRevealed": clues, "guess": gin.H{"latitude": in.Latitude, "longitude": in.Longitude}, "answer": gin.H{"latitude": alat, "longitude": alng, "name": name}})
}

func (s *Server) leaderboard(c *gin.Context) { c.JSON(200, []any{}) }
func (s *Server) results(c *gin.Context)     { c.JSON(200, []any{}) }

func ensureAdmin(db *sql.DB) {
	var count int
	if err := db.QueryRow(`SELECT COUNT(*) FROM users WHERE role='admin'`).Scan(&count); err != nil || count > 0 {
		return
	}
	password := envOrDefault("ADMIN_INITIAL_PASSWORD", "9geo-admin")
	hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		return
	}
	email := envOrDefault("ADMIN_EMAIL", "admin@9geo.local")
	if _, err := db.Exec(`INSERT INTO users(email,password_hash,display_name,role) VALUES($1,$2,'9geo Admin','admin')`, email, string(hash)); err == nil {
		log.Printf("Initial admin created: %s / %s", email, password)
	}
}
