package main

import (
	"context"
	"crypto/rand"
	"database/sql"
	"encoding/hex"
	"errors"
	"log"
	"math"
	"net/http"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5/pgconn"
	"golang.org/x/crypto/bcrypt"

	"github.com/thaboyjuicee/9geo/backend/internal/game"
)

type session struct {
	UserID int64
	Email  string
	Role   string
}

type SessionStore struct {
	mu       sync.RWMutex
	sessions map[string]session
	db       *sql.DB
}

func NewSessionStore(db *sql.DB) *SessionStore {
	return &SessionStore{sessions: map[string]session{}, db: db}
}
func (s *SessionStore) Create(user session) string {
	b := make([]byte, 32)
	_, _ = rand.Read(b)
	id := hex.EncodeToString(b)
	s.mu.Lock()
	s.sessions[id] = user
	s.mu.Unlock()
	if s.db != nil {
		_, _ = s.db.Exec(`INSERT INTO sessions(token,user_id,email,role) VALUES($1,$2,$3,$4)`, id, user.UserID, user.Email, user.Role)
	}
	return id
}
func (s *SessionStore) Get(id string) (session, bool) {
	s.mu.RLock()
	v, ok := s.sessions[id]
	s.mu.RUnlock()
	if ok {
		return v, true
	}
	if s.db != nil {
		err := s.db.QueryRow(`SELECT user_id,email,role FROM sessions WHERE token=$1 AND expires_at>NOW()`, id).Scan(&v.UserID, &v.Email, &v.Role)
		if err == nil {
			return v, true
		}
	}
	return session{}, false
}
func (s *SessionStore) Delete(id string) {
	s.mu.Lock()
	delete(s.sessions, id)
	s.mu.Unlock()
	if s.db != nil {
		_, _ = s.db.Exec(`DELETE FROM sessions WHERE token=$1`, id)
	}
}
func (s *Server) routes(r *gin.Engine) {
	r.GET("/healthz", s.health)
	r.GET("/api/today", s.today)
	r.GET("/api/challenges/archive", s.challengeArchive)
	r.GET("/api/leaderboard", s.leaderboard)
	r.POST("/api/auth/register", s.register)
	r.POST("/api/auth/login", s.login)
	r.POST("/api/guest/start", s.startGuest)
	r.POST("/api/auth/logout", s.logout)
	r.POST("/api/auth/change-password", s.requireAuth(s.changePassword))
	r.GET("/api/me", s.requireAuth(s.me))
	r.GET("/api/results/distribution", s.requireAuth(s.resultsDistribution))
	r.GET("/api/me/challenge", s.requireAuth(s.meChallenge))
	r.GET("/api/rounds/:n", s.requireAuth(s.round))
	r.POST("/api/rounds/:n/clues/:level/reveal", s.requireAuth(s.revealClue))
	r.POST("/api/rounds/:n/guess", s.requireAuth(s.guess))
	r.GET("/api/results", s.requireAuth(s.results))
	r.GET("/api/admin/locations", s.requireAdmin(s.adminLocations))
	r.POST("/api/admin/locations", s.requireAdmin(s.adminCreateLocation))
	r.POST("/api/admin/content", s.requireAdmin(s.adminCreateLocationContent))
	r.POST("/api/admin/locations/import", s.requireAdmin(s.adminImportLocations))
	r.GET("/api/admin/challenges", s.requireAdmin(s.adminChallenges))
	r.POST("/api/admin/challenges", s.requireAdmin(s.adminCreateChallenge))
	r.PUT("/api/admin/challenges/:id", s.requireAdmin(s.adminUpdateChallenge))
	r.DELETE("/api/admin/challenges/:id", s.requireAdmin(s.adminDeleteChallenge))
	r.POST("/api/admin/location-images", s.requireAdmin(s.adminCreateLocationImage))
	r.POST("/api/admin/location-clues", s.requireAdmin(s.adminCreateLocationClue))
}

func (s *Server) requireAdmin(next gin.HandlerFunc) gin.HandlerFunc {
	return s.requireAuth(func(c *gin.Context) {
		if currentSession(c).Role != "admin" {
			c.JSON(http.StatusForbidden, gin.H{"error": "Admin access required"})
			return
		}
		next(c)
	})
}

func (s *Server) me(c *gin.Context) {
	user := currentSession(c)
	var displayName string
	var isGuest bool
	if err := s.DB.QueryRow(`SELECT display_name,is_guest FROM users WHERE id=$1`, user.UserID).Scan(&displayName, &isGuest); err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Sign in required"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"id": user.UserID, "email": user.Email, "role": user.Role, "displayName": displayName, "isGuest": isGuest})
}

func (s *Server) startGuest(c *gin.Context) {
	var in struct {
		DisplayName string `json:"displayName"`
	}
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Enter a display name"})
		return
	}
	in.DisplayName = strings.TrimSpace(in.DisplayName)
	if len([]rune(in.DisplayName)) < 2 || len([]rune(in.DisplayName)) > 24 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Display name must be 2 to 24 characters"})
		return
	}
	var random [16]byte
	if _, err := rand.Read(random[:]); err != nil {
		c.JSON(500, gin.H{"error": "Could not start guest play"})
		return
	}
	email := "guest-" + hex.EncodeToString(random[:]) + "@guest.9geo.invalid"
	var id int64
	err := s.DB.QueryRow(`INSERT INTO users(email,password_hash,display_name,is_guest,guest_expires_at) VALUES($1,'!', $2,TRUE,NOW()+INTERVAL '7 days') RETURNING id`, email, in.DisplayName).Scan(&id)
	if err != nil {
		c.JSON(500, gin.H{"error": "Could not start guest play"})
		return
	}
	if cookie, err := c.Cookie("9geo_session"); err == nil {
		s.Sessions.Delete(cookie)
	}
	s.setSession(c, session{UserID: id, Email: email, Role: "player"})
	c.JSON(http.StatusCreated, gin.H{"displayName": in.DisplayName, "isGuest": true})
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
	cookie, _ := c.Cookie("9geo_session")
	guest, hasGuest := s.Sessions.Get(cookie)
	tx, err := s.DB.BeginTx(c.Request.Context(), nil)
	if err != nil {
		c.JSON(500, gin.H{"error": "Could not create account"})
		return
	}
	defer tx.Rollback()
	var id int64
	if hasGuest {
		var isGuest bool
		var previousName string
		if err := tx.QueryRow(`SELECT is_guest,display_name FROM users WHERE id=$1 FOR UPDATE`, guest.UserID).Scan(&isGuest, &previousName); err != nil || !isGuest {
			hasGuest = false
		} else if strings.TrimSpace(in.DisplayName) == "" {
			in.DisplayName = previousName
		}
	}
	if strings.TrimSpace(in.DisplayName) == "" {
		in.DisplayName = in.Email
	}
	err = tx.QueryRow(`INSERT INTO users(email,password_hash,display_name) VALUES($1,$2,$3) RETURNING id`, strings.TrimSpace(in.Email), string(hash), strings.TrimSpace(in.DisplayName)).Scan(&id)
	if err == nil && hasGuest {
		err = claimGuestData(tx, guest.UserID, id)
	}
	if err == nil && hasGuest {
		_, err = tx.Exec(`DELETE FROM users WHERE id=$1`, guest.UserID)
	}
	if err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23505" {
			c.JSON(http.StatusConflict, gin.H{"error": "An account with that email already exists"})
			return
		}
		log.Printf("Could not register player or claim guest results: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Could not create account or save guest results"})
		return
	}
	if err := tx.Commit(); err != nil {
		c.JSON(500, gin.H{"error": "Could not finish account creation"})
		return
	}
	if hasGuest {
		s.Sessions.Delete(cookie)
	}
	s.setSession(c, session{UserID: id, Email: strings.TrimSpace(in.Email), Role: "player"})
	c.JSON(201, gin.H{"id": id, "email": in.Email, "displayName": in.DisplayName})
}

func claimGuestData(tx *sql.Tx, guestID, userID int64) error {
	queries := []struct {
		query string
		args  []any
	}{
		{`DELETE FROM challenge_results WHERE user_id=$1`, []any{guestID}},
		{`DELETE FROM player_attempts g WHERE g.user_id=$1 AND EXISTS(SELECT 1 FROM player_attempts a WHERE a.user_id=$2 AND a.round_id=g.round_id)`, []any{guestID, userID}},
		{`UPDATE player_attempts SET user_id=$2 WHERE user_id=$1`, []any{guestID, userID}},
		{`DELETE FROM clue_reveals g WHERE g.user_id=$1 AND EXISTS(SELECT 1 FROM clue_reveals a WHERE a.user_id=$2 AND a.round_id=g.round_id AND a.clue_level=g.clue_level)`, []any{guestID, userID}},
		{`UPDATE clue_reveals SET user_id=$2 WHERE user_id=$1`, []any{guestID, userID}},
		{`INSERT INTO challenge_results(challenge_id,user_id,display_name,total_score,total_distance_km,rounds_played,completed_at) SELECT pa.challenge_id,$1,u.display_name,SUM(pa.score),SUM(pa.distance_km),COUNT(*),CASE WHEN COUNT(*)=dc.round_count THEN NOW() ELSE NULL END FROM player_attempts pa JOIN users u ON u.id=$1 JOIN daily_challenges dc ON dc.id=pa.challenge_id WHERE pa.user_id=$1 GROUP BY pa.challenge_id,u.display_name,dc.round_count ON CONFLICT(challenge_id,user_id) DO UPDATE SET display_name=EXCLUDED.display_name,total_score=EXCLUDED.total_score,total_distance_km=EXCLUDED.total_distance_km,rounds_played=EXCLUDED.rounds_played,completed_at=EXCLUDED.completed_at`, []any{userID}},
	}
	for _, query := range queries {
		if _, err := tx.Exec(query.query, query.args...); err != nil {
			return err
		}
	}
	return nil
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
	c.SetSameSite(sessionCookieSameSite())
	c.SetCookie("9geo_session", id, 86400*7, "/", "", sessionCookieSecure(), true)
}

func (s *Server) logout(c *gin.Context) {
	if id, err := c.Cookie("9geo_session"); err == nil {
		s.Sessions.Delete(id)
	}
	c.SetSameSite(sessionCookieSameSite())
	c.SetCookie("9geo_session", "", -1, "/", "", sessionCookieSecure(), true)
	c.Status(204)
}

func sessionCookieSecure() bool {
	return strings.EqualFold(envOrDefault("SESSION_COOKIE_SECURE", "false"), "true")
}

func sessionCookieSameSite() http.SameSite {
	switch strings.ToLower(envOrDefault("SESSION_COOKIE_SAME_SITE", "lax")) {
	case "strict":
		return http.SameSiteStrictMode
	case "none":
		return http.SameSiteNoneMode
	default:
		return http.SameSiteLaxMode
	}
}

func (s *Server) changePassword(c *gin.Context) {
	user := currentSession(c)
	var in struct {
		CurrentPassword string `json:"currentPassword"`
		NewPassword     string `json:"newPassword"`
	}
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}
	if len(in.NewPassword) < 8 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "New password must be at least 8 characters"})
		return
	}
	var hash string
	var isGuest bool
	if err := s.DB.QueryRow(`SELECT password_hash,is_guest FROM users WHERE id=$1`, user.UserID).Scan(&hash, &isGuest); err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Account not found"})
		return
	}
	if isGuest {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Guest accounts cannot change passwords"})
		return
	}
	if bcrypt.CompareHashAndPassword([]byte(hash), []byte(in.CurrentPassword)) != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Current password is incorrect"})
		return
	}
	nextHash, err := bcrypt.GenerateFromPassword([]byte(in.NewPassword), bcrypt.DefaultCost)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Could not update password"})
		return
	}
	if _, err := s.DB.Exec(`UPDATE users SET password_hash=$1 WHERE id=$2`, string(nextHash), user.UserID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Could not update password"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"status": "Password updated"})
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

func (s *Server) challengeArchive(c *gin.Context) {
	rows, err := s.DB.Query(`
SELECT id,title,challenge_date::text,round_count
FROM daily_challenges
WHERE challenge_date<CURRENT_DATE AND status IN ('published','archived')
ORDER BY challenge_date DESC`)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Could not load challenge archive"})
		return
	}
	defer rows.Close()
	challenges := []gin.H{}
	for rows.Next() {
		var id int64
		var title, date string
		var roundCount int
		if err := rows.Scan(&id, &title, &date, &roundCount); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Could not load challenge archive"})
			return
		}
		challenges = append(challenges, gin.H{
			"id": id, "title": title, "date": date, "roundCount": roundCount,
		})
	}
	if err := rows.Err(); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Could not load challenge archive"})
		return
	}
	c.JSON(http.StatusOK, challenges)
}

func (s *Server) challengeIDForPlay(c *gin.Context) (int64, int, string) {
	rawID, provided := c.GetQuery("challengeId")
	if !provided {
		var id int64
		err := s.DB.QueryRow(`SELECT id FROM daily_challenges WHERE challenge_date=CURRENT_DATE AND status='published'`).Scan(&id)
		if err != nil {
			if errors.Is(err, sql.ErrNoRows) {
				return 0, http.StatusNotFound, "Challenge not found"
			}
			return 0, http.StatusInternalServerError, "Could not load challenge"
		}
		return id, 0, ""
	}
	id, err := strconv.ParseInt(rawID, 10, 64)
	if err != nil || id < 1 {
		return 0, http.StatusBadRequest, "Invalid challenge ID"
	}
	err = s.DB.QueryRow(`
SELECT id FROM daily_challenges
WHERE id=$1 AND challenge_date<CURRENT_DATE AND status IN ('published','archived')`, id).Scan(&id)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return 0, http.StatusNotFound, "Archive challenge not found"
		}
		return 0, http.StatusInternalServerError, "Could not load archive challenge"
	}
	return id, 0, ""
}

func (s *Server) meChallenge(c *gin.Context) {
	s.today(c)
}

func (s *Server) round(c *gin.Context) {
	n, _ := strconv.Atoi(c.Param("n"))
	challengeID, status, message := s.challengeIDForPlay(c)
	if status != 0 {
		c.JSON(status, gin.H{"error": message})
		return
	}
	var roundID, locationID int64
	var roundCount int
	var provider, kind, url, attribution, license sql.NullString
	err := s.DB.QueryRow(`
SELECT cr.id,cr.location_id,dc.round_count,li.provider,li.kind,COALESCE(li.url,''),COALESCE(li.attribution,''),COALESCE(li.license,'')
FROM challenge_rounds cr
JOIN daily_challenges dc ON dc.id=cr.challenge_id
JOIN location_images li ON li.location_id=cr.location_id AND li.is_primary
WHERE cr.challenge_id=$1 AND cr.round_number=$2`, challengeID, n).Scan(&roundID, &locationID, &roundCount, &provider, &kind, &url, &attribution, &license)
	if err != nil {
		c.JSON(404, gin.H{"error": "Round not found"})
		return
	}
	var name, country, region, city string
	if err := s.DB.QueryRow(`SELECT name,country,COALESCE(region,''),COALESCE(city,'') FROM locations WHERE id=$1`, locationID).Scan(&name, &country, &region, &city); err != nil {
		c.JSON(500, gin.H{"error": "Could not load round"})
		return
	}
	user := currentSession(c)
	rows, err := s.DB.Query(`SELECT lc.level,lc.label,COALESCE(cr.text,'') FROM location_clues lc LEFT JOIN clue_reveals rv ON rv.round_id=$2 AND rv.user_id=$3 AND rv.clue_level=lc.level LEFT JOIN location_clues cr ON cr.location_id=lc.location_id AND cr.level=rv.clue_level WHERE lc.location_id=$1 ORDER BY lc.level`, locationID, roundID, user.UserID)
	if err != nil {
		c.JSON(500, gin.H{"error": "Could not load clues"})
		return
	}
	defer rows.Close()
	clues := []gin.H{}
	for rows.Next() {
		var level int
		var label, text string
		if err := rows.Scan(&level, &label, &text); err == nil {
			clues = append(clues, gin.H{"level": level, "label": label, "text": text})
		}
	}
	rows.Close()
	var cluePenalty, maxCluePenalty float64
	if err := s.DB.QueryRow(`SELECT clue_penalty_pct,max_clue_penalty_pct FROM game_settings WHERE id=1`).Scan(&cluePenalty, &maxCluePenalty); err != nil {
		c.JSON(500, gin.H{"error": "Could not load clue scoring settings"})
		return
	}
	var glat, glng, distance float64
	var base, score, cluesRevealed int
	if err := s.DB.QueryRow(`SELECT guessed_latitude,guessed_longitude,distance_km,base_score,score,clues_revealed FROM player_attempts WHERE round_id=$1 AND user_id=$2`, roundID, user.UserID).Scan(&glat, &glng, &distance, &base, &score, &cluesRevealed); err == nil {
		var alat, alng float64
		if err := s.DB.QueryRow(`SELECT latitude,longitude FROM locations WHERE id=$1`, locationID).Scan(&alat, &alng); err != nil {
			c.JSON(500, gin.H{"error": "Could not load answer"})
			return
		}
		c.JSON(200, gin.H{"round": n, "roundCount": roundCount, "roundId": roundID, "name": name, "country": country, "region": region, "city": city, "image": gin.H{"provider": provider.String, "type": kind.String, "kind": kind.String, "source": url.String, "url": url.String, "attribution": attribution.String, "license": license.String}, "clues": clues, "cluePenaltyPct": cluePenalty, "maxCluePenaltyPct": maxCluePenalty, "submitted": true, "distanceKm": distance, "baseScore": base, "score": score, "cluesRevealed": cluesRevealed, "guess": gin.H{"latitude": glat, "longitude": glng}, "answer": gin.H{"latitude": alat, "longitude": alng, "name": name}})
		return
	}
	c.JSON(200, gin.H{
		"round": n, "roundCount": roundCount, "name": name, "country": country, "region": region, "city": city,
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
		"clues": clues, "cluePenaltyPct": cluePenalty, "maxCluePenaltyPct": maxCluePenalty,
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
	challengeID, status, message := s.challengeIDForPlay(c)
	if status != 0 {
		c.JSON(status, gin.H{"error": message})
		return
	}
	var roundID, locationID int64
	err := s.DB.QueryRow(`
SELECT cr.id,cr.location_id FROM challenge_rounds cr
WHERE cr.challenge_id=$1 AND cr.round_number=$2`, challengeID, n).Scan(&roundID, &locationID)
	if err != nil {
		c.JSON(404, gin.H{"error": "Round not found"})
		return
	}
	var alreadySubmitted bool
	if err := s.DB.QueryRow(`SELECT EXISTS(SELECT 1 FROM player_attempts WHERE round_id=$1 AND user_id=$2)`, roundID, user.UserID).Scan(&alreadySubmitted); err != nil {
		c.JSON(500, gin.H{"error": "Could not check round status"})
		return
	}
	if alreadySubmitted {
		c.JSON(http.StatusConflict, gin.H{"error": "This round has already been submitted; no more clues can be revealed"})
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
	challengeID, status, message := s.challengeIDForPlay(c)
	if status != 0 {
		c.JSON(status, gin.H{"error": message})
		return
	}
	var roundID, locationID int64
	err := s.DB.QueryRow(`
SELECT cr.id,cr.location_id FROM challenge_rounds cr
WHERE cr.challenge_id=$1 AND cr.round_number=$2`, challengeID, n).Scan(&roundID, &locationID)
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
	var roundsPlayed int
	s.DB.QueryRow(`SELECT COUNT(*) FROM player_attempts WHERE challenge_id=$1 AND user_id=$2`, challengeID, user.UserID).Scan(&roundsPlayed)
	var roundCount int
	s.DB.QueryRow(`SELECT round_count FROM daily_challenges WHERE id=$1`, challengeID).Scan(&roundCount)
	if roundsPlayed >= roundCount {
		var displayName string
		s.DB.QueryRow(`SELECT display_name FROM users WHERE id=$1`, user.UserID).Scan(&displayName)
		s.DB.Exec(`
INSERT INTO challenge_results(challenge_id,user_id,display_name,total_score,total_distance_km,rounds_played,completed_at)
SELECT $1,$2,$3,COALESCE(SUM(score),0),COALESCE(SUM(distance_km),0),COUNT(*),NOW()
FROM player_attempts WHERE challenge_id=$1 AND user_id=$2
ON CONFLICT(challenge_id,user_id) DO UPDATE SET display_name=EXCLUDED.display_name,total_score=EXCLUDED.total_score,
total_distance_km=EXCLUDED.total_distance_km,rounds_played=EXCLUDED.rounds_played,completed_at=NOW()`,
			challengeID, user.UserID, displayName)
	}
	c.JSON(200, gin.H{"repeat": false, "distanceKm": distance, "baseScore": base, "score": score, "cluesRevealed": clues, "guess": gin.H{"latitude": in.Latitude, "longitude": in.Longitude}, "answer": gin.H{"latitude": alat, "longitude": alng, "name": name}})
}

func (s *Server) leaderboard(c *gin.Context) {
	scope := c.DefaultQuery("scope", "daily")
	dateFilter := "dc.challenge_date=CURRENT_DATE"
	switch scope {
	case "weekly":
		dateFilter = "dc.challenge_date >= date_trunc('week', CURRENT_DATE)::date AND dc.challenge_date <= CURRENT_DATE"
	case "all-time":
		dateFilter = "TRUE"
	case "daily":
	default:
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid leaderboard scope"})
		return
	}

	query := `
SELECT cr.display_name, SUM(cr.total_score)::int, SUM(cr.total_distance_km)::float
FROM challenge_results cr
JOIN users u ON u.id=cr.user_id
JOIN daily_challenges dc ON dc.id=cr.challenge_id
WHERE u.is_guest=FALSE AND cr.completed_at IS NOT NULL AND ` + dateFilter + `
GROUP BY cr.user_id, cr.display_name
ORDER BY SUM(cr.total_score) DESC, SUM(cr.total_distance_km) ASC
LIMIT 50`
	rows, err := s.DB.Query(query)
	if err != nil {
		c.JSON(500, gin.H{"error": "Could not load leaderboard"})
		return
	}
	defer rows.Close()
	result := []gin.H{}
	rank := 1
	for rows.Next() {
		var name string
		var score int
		var distance float64
		if rows.Scan(&name, &score, &distance) == nil {
			result = append(result, gin.H{"rank": rank, "displayName": name, "score": score, "distanceKm": distance})
			rank++
		}
	}
	c.JSON(200, result)
}

func (s *Server) results(c *gin.Context) {
	user := currentSession(c)
	rows, err := s.DB.Query(`
SELECT dc.id,dc.challenge_date::text,dc.title,dc.round_count,COALESCE(SUM(pa.score),0),COALESCE(SUM(pa.distance_km),0),COUNT(pa.id)
FROM daily_challenges dc LEFT JOIN player_attempts pa ON pa.challenge_id=dc.id AND pa.user_id=$1
WHERE EXISTS (SELECT 1 FROM player_attempts played WHERE played.challenge_id=dc.id AND played.user_id=$1)
GROUP BY dc.id,dc.challenge_date,dc.title,dc.round_count
ORDER BY dc.challenge_date DESC`, user.UserID)
	if err != nil {
		c.JSON(500, gin.H{"error": "Could not load results"})
		return
	}
	defer rows.Close()
	result := []gin.H{}
	for rows.Next() {
		var challengeID int64
		var date, title string
		var roundCount int
		var score int
		var distance float64
		var rounds int
		if rows.Scan(&challengeID, &date, &title, &roundCount, &score, &distance, &rounds) == nil {
			roundRows, err := s.DB.Query(`
SELECT cr.round_number,l.name,l.region,l.country,pa.id,pa.guessed_latitude,pa.guessed_longitude,
       pa.distance_km,pa.base_score,pa.score,pa.clues_revealed,l.latitude,l.longitude
FROM challenge_rounds cr
JOIN locations l ON l.id=cr.location_id
LEFT JOIN player_attempts pa ON pa.round_id=cr.id AND pa.user_id=$2
WHERE cr.challenge_id=$1
ORDER BY cr.round_number`, challengeID, user.UserID)
			roundsDetail := []gin.H{}
			if err == nil {
				for roundRows.Next() {
					var roundNumber int
					var name string
					var region, country sql.NullString
					var attemptID sql.NullInt64
					var guessLat, guessLng, distanceKm, answerLat, answerLng sql.NullFloat64
					var baseScore, scoreValue, clues sql.NullInt64
					if roundRows.Scan(&roundNumber, &name, &region, &country, &attemptID, &guessLat, &guessLng, &distanceKm, &baseScore, &scoreValue, &clues, &answerLat, &answerLng) == nil {
						roundData := gin.H{"round": roundNumber, "name": name, "region": region.String, "country": country.String}
						if attemptID.Valid {
							roundData["played"] = true
							roundData["guess"] = gin.H{"latitude": guessLat.Float64, "longitude": guessLng.Float64}
							roundData["answer"] = gin.H{"latitude": answerLat.Float64, "longitude": answerLng.Float64, "name": name}
							roundData["distanceKm"] = distanceKm.Float64
							roundData["baseScore"] = baseScore.Int64
							roundData["score"] = scoreValue.Int64
							roundData["cluesRevealed"] = clues.Int64
						} else {
							roundData["played"] = false
						}
						roundsDetail = append(roundsDetail, roundData)
					}
				}
				roundRows.Close()
			}
			result = append(result, gin.H{"id": challengeID, "date": date, "title": title, "roundCount": roundCount, "totalScore": score, "totalDistanceKm": distance, "roundsPlayed": rounds, "rounds": roundsDetail})
		}
	}
	c.JSON(200, result)
}

func (s *Server) resultsDistribution(c *gin.Context) {
	user := currentSession(c)
	const minimumSample = 20

	var challengeID int64
	var roundCount int
	var maxScore int
	var playerScore sql.NullInt64
	err := s.DB.QueryRow(`
SELECT dc.id,dc.round_count,COALESCE(gs.max_score_per_round,5000)*dc.round_count,
       (SELECT SUM(pa.score) FROM player_attempts pa WHERE pa.challenge_id=dc.id AND pa.user_id=$1)
FROM daily_challenges dc
CROSS JOIN game_settings gs
WHERE dc.challenge_date=CURRENT_DATE AND dc.status='published'
LIMIT 1`, user.UserID).Scan(&challengeID, &roundCount, &maxScore, &playerScore)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Today's challenge could not be found"})
		return
	}

	rows, err := s.DB.Query(`
SELECT cr.total_score
FROM challenge_results cr
JOIN users u ON u.id=cr.user_id
WHERE cr.challenge_id=$1 AND cr.completed_at IS NOT NULL AND u.is_guest=FALSE
ORDER BY cr.total_score`, challengeID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Could not load score distribution"})
		return
	}
	defer rows.Close()
	scores := []int{}
	for rows.Next() {
		var score int
		if rows.Scan(&score) == nil {
			scores = append(scores, score)
		}
	}

	if len(scores) < minimumSample {
		c.JSON(http.StatusOK, gin.H{
			"available":     false,
			"minimumSample": minimumSample,
			"sampleSize":    len(scores),
			"maximumScore":  maxScore,
			"challengeId":   challengeID,
		})
		return
	}

	currentScore := 0
	if playerScore.Valid {
		currentScore = int(playerScore.Int64)
	}
	lower := 0
	for _, score := range scores {
		if score < currentScore {
			lower++
		}
	}
	percentile := int(math.Round(float64(lower) * 100 / float64(len(scores))))
	c.JSON(http.StatusOK, gin.H{
		"available":     true,
		"minimumSample": minimumSample,
		"sampleSize":    len(scores),
		"maximumScore":  maxScore,
		"playerScore":   currentScore,
		"percentile":    percentile,
		"scores":        scores,
		"challengeId":   challengeID,
	})
}

func (s *Server) adminLocations(c *gin.Context) {
	rows, err := s.DB.Query(`SELECT id,name,country,region,city,latitude,longitude,difficulty,category,verification_status FROM locations ORDER BY id`)
	if err != nil {
		c.JSON(500, gin.H{"error": "Could not load locations"})
		return
	}
	defer rows.Close()
	result := []gin.H{}
	for rows.Next() {
		var id int64
		var name, country, difficulty, category, status string
		var region, city sql.NullString
		var lat, lng float64
		if rows.Scan(&id, &name, &country, &region, &city, &lat, &lng, &difficulty, &category, &status) == nil {
			result = append(result, gin.H{"id": id, "name": name, "country": country, "region": region.String, "city": city.String, "latitude": lat, "longitude": lng, "difficulty": difficulty, "category": category, "verificationStatus": status})
		}
	}
	c.JSON(200, result)
}

func (s *Server) adminCreateLocation(c *gin.Context) {
	var in struct {
		Name               string  `json:"name"`
		Country            string  `json:"country"`
		Region             string  `json:"region"`
		City               string  `json:"city"`
		Difficulty         string  `json:"difficulty"`
		Category           string  `json:"category"`
		VerificationStatus string  `json:"verificationStatus"`
		Latitude           float64 `json:"latitude"`
		Longitude          float64 `json:"longitude"`
	}
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(400, gin.H{"error": "Invalid location"})
		return
	}
	var id int64
	err := s.DB.QueryRow(`INSERT INTO locations(name,country,region,city,latitude,longitude,difficulty,category,verification_status) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
		in.Name, in.Country, in.Region, in.City, in.Latitude, in.Longitude, in.Difficulty, in.Category, in.VerificationStatus).Scan(&id)
	if err != nil {
		c.JSON(500, gin.H{"error": "Could not create location"})
		return
	}
	c.JSON(201, gin.H{"id": id})
}

func (s *Server) adminCreateLocationContent(c *gin.Context) {
	var in struct {
		Name        string  `json:"name"`
		Country     string  `json:"country"`
		Region      string  `json:"region"`
		City        string  `json:"city"`
		Difficulty  string  `json:"difficulty"`
		Category    string  `json:"category"`
		Latitude    float64 `json:"latitude"`
		Longitude   float64 `json:"longitude"`
		ImageURL    string  `json:"imageUrl"`
		Provider    string  `json:"provider"`
		Attribution string  `json:"attribution"`
		License     string  `json:"license"`
		Clues       []struct {
			Label string `json:"label"`
			Text  string `json:"text"`
		} `json:"clues"`
	}
	if err := c.ShouldBindJSON(&in); err != nil || strings.TrimSpace(in.Name) == "" || strings.TrimSpace(in.Country) == "" || strings.TrimSpace(in.ImageURL) == "" || in.Latitude < -90 || in.Latitude > 90 || in.Longitude < -180 || in.Longitude > 180 || len(in.Clues) > 4 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Provide a name, country, valid coordinates, image URL, and no more than four clues"})
		return
	}
	if in.Difficulty != "easy" && in.Difficulty != "medium" && in.Difficulty != "hard" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Difficulty must be easy, medium, or hard"})
		return
	}
	tx, err := s.DB.BeginTx(c.Request.Context(), nil)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Could not start location creation"})
		return
	}
	defer tx.Rollback()
	var id int64
	err = tx.QueryRow(`INSERT INTO locations(name,country,region,city,latitude,longitude,difficulty,category,verification_status) VALUES($1,$2,$3,$4,$5,$6,$7,$8,'verified') RETURNING id`, strings.TrimSpace(in.Name), strings.TrimSpace(in.Country), strings.TrimSpace(in.Region), strings.TrimSpace(in.City), in.Latitude, in.Longitude, in.Difficulty, strings.TrimSpace(in.Category)).Scan(&id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Could not create location"})
		return
	}
	provider := strings.TrimSpace(in.Provider)
	if provider == "" {
		provider = "external"
	}
	_, err = tx.Exec(`INSERT INTO location_images(location_id,provider,kind,url,attribution,license,is_primary) VALUES($1,$2,'static',$3,$4,$5,true)`, id, provider, strings.TrimSpace(in.ImageURL), strings.TrimSpace(in.Attribution), strings.TrimSpace(in.License))
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Could not save image details"})
		return
	}
	for index, clue := range in.Clues {
		text := strings.TrimSpace(clue.Text)
		if text == "" {
			continue
		}
		clueLabel := strings.TrimSpace(clue.Label)
		if clueLabel == "" {
			clueLabel = "Clue " + strconv.Itoa(index+1)
		}
		if _, err = tx.Exec(`INSERT INTO location_clues(location_id,level,label,text) VALUES($1,$2,$3,$4)`, id, index+1, clueLabel, text); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Could not save clues"})
			return
		}
	}
	if err = tx.Commit(); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Could not save location content"})
		return
	}
	c.JSON(http.StatusCreated, gin.H{"id": id})
}

func (s *Server) adminImportLocations(c *gin.Context) {
	var in struct {
		Locations []struct {
			Name        string  `json:"name"`
			Country     string  `json:"country"`
			Region      string  `json:"region"`
			City        string  `json:"city"`
			Difficulty  string  `json:"difficulty"`
			Category    string  `json:"category"`
			Latitude    float64 `json:"latitude"`
			Longitude   float64 `json:"longitude"`
			ImageURL    string  `json:"imageUrl"`
			Provider    string  `json:"provider"`
			Attribution string  `json:"attribution"`
			License     string  `json:"license"`
			Clues       []struct {
				Label string `json:"label"`
				Text  string `json:"text"`
			} `json:"clues"`
		} `json:"locations"`
	}
	if err := c.ShouldBindJSON(&in); err != nil || len(in.Locations) == 0 || len(in.Locations) > 100 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Provide a locations array with 1 to 100 entries"})
		return
	}
	for index, location := range in.Locations {
		if strings.TrimSpace(location.Name) == "" || strings.TrimSpace(location.Country) == "" || strings.TrimSpace(location.ImageURL) == "" || location.Latitude < -90 || location.Latitude > 90 || location.Longitude < -180 || location.Longitude > 180 || len(location.Clues) > 4 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Location " + strconv.Itoa(index+1) + ": provide name, country, valid coordinates, imageUrl, and no more than four clues"})
			return
		}
		if location.Difficulty != "easy" && location.Difficulty != "medium" && location.Difficulty != "hard" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Location " + strconv.Itoa(index+1) + ": difficulty must be easy, medium, or hard"})
			return
		}
	}

	tx, err := s.DB.BeginTx(c.Request.Context(), nil)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Could not start location import"})
		return
	}
	defer tx.Rollback()
	ids := make([]int64, 0, len(in.Locations))
	for _, location := range in.Locations {
		var id int64
		err = tx.QueryRow(`INSERT INTO locations(name,country,region,city,latitude,longitude,difficulty,category,verification_status) VALUES($1,$2,$3,$4,$5,$6,$7,$8,'verified') RETURNING id`, strings.TrimSpace(location.Name), strings.TrimSpace(location.Country), strings.TrimSpace(location.Region), strings.TrimSpace(location.City), location.Latitude, location.Longitude, location.Difficulty, strings.TrimSpace(location.Category)).Scan(&id)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Could not save imported locations"})
			return
		}
		provider := strings.TrimSpace(location.Provider)
		if provider == "" {
			provider = "external"
		}
		if _, err = tx.Exec(`INSERT INTO location_images(location_id,provider,kind,url,attribution,license,is_primary) VALUES($1,$2,'static',$3,$4,$5,true)`, id, provider, strings.TrimSpace(location.ImageURL), strings.TrimSpace(location.Attribution), strings.TrimSpace(location.License)); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Could not save an imported image"})
			return
		}
		for clueIndex, clue := range location.Clues {
			text := strings.TrimSpace(clue.Text)
			if text == "" {
				continue
			}
			clueLabel := strings.TrimSpace(clue.Label)
			if clueLabel == "" {
				clueLabel = "Clue " + strconv.Itoa(clueIndex+1)
			}
			if _, err = tx.Exec(`INSERT INTO location_clues(location_id,level,label,text) VALUES($1,$2,$3,$4)`, id, clueIndex+1, clueLabel, text); err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Could not save imported clues"})
				return
			}
		}
		ids = append(ids, id)
	}
	if err = tx.Commit(); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Could not complete location import"})
		return
	}
	c.JSON(http.StatusCreated, gin.H{"count": len(ids), "ids": ids})
}

func (s *Server) adminChallenges(c *gin.Context) {
	rows, err := s.DB.Query(`SELECT id,challenge_date::text,title,round_count,status,source,
((status='draft' OR (status='published' AND challenge_date>CURRENT_DATE))
AND NOT EXISTS(SELECT 1 FROM player_attempts WHERE challenge_id=daily_challenges.id)
AND NOT EXISTS(SELECT 1 FROM clue_reveals WHERE challenge_id=daily_challenges.id)
AND NOT EXISTS(SELECT 1 FROM challenge_results WHERE challenge_id=daily_challenges.id))
FROM daily_challenges ORDER BY challenge_date DESC`)
	if err != nil {
		c.JSON(500, gin.H{"error": "Could not load challenges"})
		return
	}
	type challenge struct {
		ID          int64   `json:"id"`
		Date        string  `json:"date"`
		Title       string  `json:"title"`
		RoundCount  int64   `json:"roundCount"`
		Status      string  `json:"status"`
		Source      string  `json:"source"`
		CanManage   bool    `json:"canManage"`
		LocationIDs []int64 `json:"locationIds"`
	}
	result := []challenge{}
	for rows.Next() {
		var id, rounds int64
		var date, title, status, source string
		var canManage bool
		if rows.Scan(&id, &date, &title, &rounds, &status, &source, &canManage) == nil {
			result = append(result, challenge{ID: id, Date: date, Title: title, RoundCount: rounds, Status: status, Source: source, CanManage: canManage, LocationIDs: []int64{}})
		}
	}
	rows.Close()
	for i := range result {
		roundRows, err := s.DB.Query(`SELECT location_id FROM challenge_rounds WHERE challenge_id=$1 ORDER BY round_number`, result[i].ID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Could not load challenge rounds"})
			return
		}
		for roundRows.Next() {
			var locationID int64
			if roundRows.Scan(&locationID) == nil {
				result[i].LocationIDs = append(result[i].LocationIDs, locationID)
			}
		}
		roundRows.Close()
	}
	c.JSON(200, result)
}

func (s *Server) adminUpdateChallenge(c *gin.Context) {
	id, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil || id < 1 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid challenge ID"})
		return
	}
	var in struct {
		Date        string  `json:"date"`
		Title       string  `json:"title"`
		RoundCount  int     `json:"roundCount"`
		Status      string  `json:"status"`
		LocationIDs []int64 `json:"locationIds"`
	}
	if err := c.ShouldBindJSON(&in); err != nil || strings.TrimSpace(in.Date) == "" || strings.TrimSpace(in.Title) == "" || (in.Status != "draft" && in.Status != "published") || in.RoundCount < 1 || in.RoundCount > 5 || len(in.LocationIDs) != in.RoundCount {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Provide a title, date, valid status, and one location for each round"})
		return
	}
	seen := map[int64]bool{}
	for _, locationID := range in.LocationIDs {
		if locationID < 1 || seen[locationID] {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Challenge locations must be valid and unique"})
			return
		}
		seen[locationID] = true
	}
	tx, err := s.DB.BeginTx(c.Request.Context(), nil)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Could not start challenge update"})
		return
	}
	defer tx.Rollback()
	var currentStatus string
	var scheduledFuture bool
	if err := tx.QueryRow(`SELECT status,challenge_date>CURRENT_DATE FROM daily_challenges WHERE id=$1 FOR UPDATE`, id).Scan(&currentStatus, &scheduledFuture); err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Challenge not found"})
		return
	}
	if currentStatus != "draft" && !(currentStatus == "published" && scheduledFuture) {
		c.JSON(http.StatusConflict, gin.H{"error": "Published challenges can only be edited before their scheduled date"})
		return
	}
	var activity bool
	if err := tx.QueryRow(`SELECT EXISTS(SELECT 1 FROM player_attempts WHERE challenge_id=$1) OR EXISTS(SELECT 1 FROM clue_reveals WHERE challenge_id=$1) OR EXISTS(SELECT 1 FROM challenge_results WHERE challenge_id=$1)`, id).Scan(&activity); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Could not check challenge activity"})
		return
	}
	if activity {
		c.JSON(http.StatusConflict, gin.H{"error": "This challenge has player activity and cannot be edited"})
		return
	}
	if _, err := tx.Exec(`UPDATE daily_challenges SET challenge_date=$1,title=$2,round_count=$3,status=$4 WHERE id=$5`, in.Date, strings.TrimSpace(in.Title), in.RoundCount, in.Status, id); err != nil {
		c.JSON(http.StatusConflict, gin.H{"error": "Could not update challenge; check that its date is not already in use"})
		return
	}
	if _, err := tx.Exec(`DELETE FROM challenge_rounds WHERE challenge_id=$1`, id); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Could not replace challenge rounds"})
		return
	}
	for index, locationID := range in.LocationIDs {
		if _, err := tx.Exec(`INSERT INTO challenge_rounds(challenge_id,location_id,round_number) VALUES($1,$2,$3)`, id, locationID, index+1); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Could not assign a selected location to a round"})
			return
		}
	}
	if err := tx.Commit(); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Could not save challenge changes"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"id": id, "status": in.Status})
}

func (s *Server) adminDeleteChallenge(c *gin.Context) {
	id, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil || id < 1 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid challenge ID"})
		return
	}
	tx, err := s.DB.BeginTx(c.Request.Context(), nil)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Could not start challenge deletion"})
		return
	}
	defer tx.Rollback()
	var status string
	var scheduledFuture bool
	if err := tx.QueryRow(`SELECT status,challenge_date>CURRENT_DATE FROM daily_challenges WHERE id=$1 FOR UPDATE`, id).Scan(&status, &scheduledFuture); err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Challenge not found"})
		return
	}
	if status != "draft" && !(status == "published" && scheduledFuture) {
		c.JSON(http.StatusConflict, gin.H{"error": "Published challenges can only be deleted before their scheduled date"})
		return
	}
	var activity bool
	if err := tx.QueryRow(`SELECT EXISTS(SELECT 1 FROM player_attempts WHERE challenge_id=$1) OR EXISTS(SELECT 1 FROM clue_reveals WHERE challenge_id=$1) OR EXISTS(SELECT 1 FROM challenge_results WHERE challenge_id=$1)`, id).Scan(&activity); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Could not check challenge activity"})
		return
	}
	if activity {
		c.JSON(http.StatusConflict, gin.H{"error": "This challenge has player activity and cannot be deleted"})
		return
	}
	if _, err := tx.Exec(`DELETE FROM daily_challenges WHERE id=$1`, id); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Could not delete challenge"})
		return
	}
	if err := tx.Commit(); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Could not finish challenge deletion"})
		return
	}
	c.Status(http.StatusNoContent)
}

func (s *Server) adminCreateChallenge(c *gin.Context) {
	var in struct {
		Date        string  `json:"date"`
		Title       string  `json:"title"`
		RoundCount  int     `json:"roundCount"`
		Status      string  `json:"status"`
		Source      string  `json:"source"`
		LocationIDs []int64 `json:"locationIds"`
	}
	if err := c.ShouldBindJSON(&in); err != nil || strings.TrimSpace(in.Date) == "" || strings.TrimSpace(in.Title) == "" || (in.Status != "" && in.Status != "draft" && in.Status != "published") || in.RoundCount < 1 || in.RoundCount > 5 {
		c.JSON(400, gin.H{"error": "A valid challenge is required"})
		return
	}
	if in.Status == "" {
		in.Status = "draft"
	}
	if in.Source == "" {
		in.Source = "manual"
	}
	if len(in.LocationIDs) != in.RoundCount {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Select one location for every round"})
		return
	}
	seen := map[int64]bool{}
	for _, id := range in.LocationIDs {
		if id < 1 || seen[id] {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Challenge locations must be valid and unique"})
			return
		}
		seen[id] = true
	}
	tx, err := s.DB.BeginTx(c.Request.Context(), nil)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Could not start challenge creation"})
		return
	}
	defer tx.Rollback()
	var id int64
	err = tx.QueryRow(`INSERT INTO daily_challenges(challenge_date,title,round_count,status,source) VALUES($1,$2,$3,$4,$5) RETURNING id`, in.Date, in.Title, in.RoundCount, in.Status, in.Source).Scan(&id)
	if err != nil {
		c.JSON(500, gin.H{"error": "Could not create challenge"})
		return
	}
	for index, locationID := range in.LocationIDs {
		if _, err := tx.Exec(`INSERT INTO challenge_rounds(challenge_id,location_id,round_number) VALUES($1,$2,$3)`, id, locationID, index+1); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Could not assign a selected location to a round"})
			return
		}
	}
	if err := tx.Commit(); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Could not save challenge"})
		return
	}
	c.JSON(201, gin.H{"id": id})
}

func (s *Server) adminCreateLocationImage(c *gin.Context) {
	var in struct {
		LocationID  int64  `json:"locationId"`
		Provider    string `json:"provider"`
		Kind        string `json:"kind"`
		URL         string `json:"url"`
		Attribution string `json:"attribution"`
		License     string `json:"license"`
		IsPrimary   bool   `json:"isPrimary"`
	}
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(400, gin.H{"error": "Invalid image"})
		return
	}
	_, err := s.DB.Exec(`INSERT INTO location_images(location_id,provider,kind,url,attribution,license,is_primary) VALUES($1,$2,$3,$4,$5,$6,$7)`,
		in.LocationID, in.Provider, in.Kind, in.URL, in.Attribution, in.License, in.IsPrimary)
	if err != nil {
		c.JSON(500, gin.H{"error": "Could not create image"})
		return
	}
	c.Status(http.StatusCreated)
}

func (s *Server) adminCreateLocationClue(c *gin.Context) {
	var in struct {
		LocationID int64  `json:"locationId"`
		Level      int    `json:"level"`
		Label      string `json:"label"`
		Text       string `json:"text"`
	}
	if err := c.ShouldBindJSON(&in); err != nil || in.Level < 1 || in.Level > 4 {
		c.JSON(400, gin.H{"error": "Invalid clue"})
		return
	}
	_, err := s.DB.Exec(`INSERT INTO location_clues(location_id,level,label,text) VALUES($1,$2,$3,$4) ON CONFLICT(location_id,level) DO UPDATE SET label=EXCLUDED.label,text=EXCLUDED.text`,
		in.LocationID, in.Level, in.Label, in.Text)
	if err != nil {
		c.JSON(500, gin.H{"error": "Could not create clue"})
		return
	}
	c.Status(http.StatusCreated)
}

func ensureAdmin(db *sql.DB) {
	var count int
	if err := db.QueryRow(`SELECT COUNT(*) FROM users WHERE role='admin'`).Scan(&count); err != nil || count > 0 {
		return
	}
	password := envOrDefault("ADMIN_INITIAL_PASSWORD", "")
	email := strings.TrimSpace(envOrDefault("ADMIN_EMAIL", ""))
	if password == "" || email == "" {
		log.Printf("Initial admin was not created: ADMIN_EMAIL and ADMIN_INITIAL_PASSWORD must be configured")
		return
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		return
	}
	if _, err := db.Exec(`INSERT INTO users(email,password_hash,display_name,role) VALUES($1,$2,'9geo Admin','admin')`, email, string(hash)); err == nil {
		log.Printf("Initial admin created for %s", email)
	} else {
		log.Printf("Could not create initial admin account: %v", err)
	}
}
