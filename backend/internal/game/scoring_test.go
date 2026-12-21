package game

import (
	"math"
	"testing"
)

func TestHaversineDistanceMeters(t *testing.T) {
	distance := HaversineDistanceMeters(6.5244, 3.3792, 6.4541, 3.3947)
	if math.Abs(distance-7950) > 500 {
		t.Fatalf("distance = %.0f, want approximately 7950", distance)
	}
}

func TestScore(t *testing.T) {
	config := ScoringConfig{MaxScore: 5000, DistanceScaleM: 2000000}
	if got := Score(0, 0, config); got != 5000 {
		t.Fatalf("zero distance score = %d, want 5000", got)
	}
	if got := Score(0, 600, config); got != 4400 {
		t.Fatalf("penalized score = %d, want 4400", got)
	}
}
