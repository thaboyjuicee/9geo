package game

import (
	"math"
	"testing"
)

func TestLagosAbuja(t *testing.T) {
	d := Haversine(6.5244, 3.3792, 9.0765, 7.3986)
	if math.Abs(d-526) > 5 {
		t.Fatalf("distance = %.1f, want about 526", d)
	}
}

func TestScoringExamples(t *testing.T) {
	s := Settings{MaxScore: 5000, DecayKM: 140, PerfectRadiusKM: 0.15, CluePenaltyPct: 12, MaxPenaltyPct: 60}
	tests := []struct {
		distance float64
		clues    int
		want     int
	}{
		{0.05, 0, 5000},
		{15, 0, 4492},
		{15, 2, 3414},
		{150, 0, 1713},
		{800, 0, 16},
	}
	for _, tt := range tests {
		if got := Score(tt.distance, tt.clues, s); got != tt.want {
			t.Errorf("Score(%v, %d) = %d, want %d", tt.distance, tt.clues, got, tt.want)
		}
	}
}
