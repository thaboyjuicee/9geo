package game

import "math"

const EarthRadiusKM = 6371.0088

type Settings struct {
	MaxScore        float64
	DecayKM         float64
	PerfectRadiusKM float64
	CluePenaltyPct  float64
	MaxPenaltyPct   float64
}

func Haversine(aLat, aLng, bLat, bLng float64) float64 {
	rad := math.Pi / 180
	p1, p2 := aLat*rad, bLat*rad
	dp := (bLat - aLat) * rad
	dl := (bLng - aLng) * rad
	h := math.Sin(dp/2)*math.Sin(dp/2) + math.Cos(p1)*math.Cos(p2)*math.Sin(dl/2)*math.Sin(dl/2)
	return 2 * EarthRadiusKM * math.Atan2(math.Sqrt(h), math.Sqrt(1-h))
}

func BaseScore(distance float64, settings Settings) int {
	if distance <= settings.PerfectRadiusKM {
		return int(math.Round(settings.MaxScore))
	}
	return int(math.Round(settings.MaxScore * math.Exp(-distance/settings.DecayKM)))
}

func Score(distance float64, cluesRevealed int, settings Settings) int {
	base := BaseScore(distance, settings)
	penalty := math.Min(settings.MaxPenaltyPct, float64(cluesRevealed)*settings.CluePenaltyPct)
	score := math.Round(float64(base) * (1 - penalty/100))
	if score < 0 {
		return 0
	}
	return int(score)
}
