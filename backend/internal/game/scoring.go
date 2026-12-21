package game

import (
	"math"
)

const earthRadiusMeters = 6371000.0

type ScoringConfig struct {
	MaxScore       float64
	DistanceScaleM float64
}

func DefaultScoringConfig() ScoringConfig {
	return ScoringConfig{MaxScore: 5000, DistanceScaleM: 2000000}
}

func HaversineDistanceMeters(lat1, lon1, lat2, lon2 float64) float64 {
	toRadians := math.Pi / 180
	phi1 := lat1 * toRadians
	phi2 := lat2 * toRadians
	deltaPhi := (lat2 - lat1) * toRadians
	deltaLambda := (lon2 - lon1) * toRadians

	a := math.Sin(deltaPhi/2)*math.Sin(deltaPhi/2) +
		math.Cos(phi1)*math.Cos(phi2)*math.Sin(deltaLambda/2)*math.Sin(deltaLambda/2)
	c := 2 * math.Atan2(math.Sqrt(a), math.Sqrt(1-a))
	return earthRadiusMeters * c
}

func Score(distanceMeters float64, cluePenalty float64, config ScoringConfig) int {
	if distanceMeters < 0 {
		distanceMeters = 0
	}
	raw := config.MaxScore * math.Exp(-distanceMeters/config.DistanceScaleM)
	score := math.Round(raw - cluePenalty)
	if score < 0 {
		return 0
	}
	return int(score)
}
