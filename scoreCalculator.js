'use strict';

/**
 * Calculate an overall performance score (0–100) from analysis results.
 *
 * Strategy:
 *  - Each analyzed file contributes a normalized penalty.
 *  - Files with more lines are weighted slightly higher.
 *  - The aggregate penalty is mapped to a 0–100 score via a sigmoid-like curve
 *    so that a handful of issues doesn't immediately tank the score.
 *
 * @param {{ results: Array, analyzedCount: number, totalFiles: number }} analysis
 * @returns {{ score: number, label: string }}
 */
function calculateScore(analysis) {
  const { results, analyzedCount } = analysis;

  if (analyzedCount === 0) {
    // No React files found – return a neutral score
    return { score: 70, label: 'Good' };
  }

  let totalWeightedPenalty = 0;
  let totalWeight = 0;

  for (const file of results) {
    // Weight by line count (larger files matter more, capped at 500)
    const weight = Math.min(file.lines, 500);
    totalWeightedPenalty += file.penalty * weight;
    totalWeight += weight;
  }

  // Average penalty per weighted line
  const avgPenalty = totalWeight > 0 ? totalWeightedPenalty / totalWeight : 0;

  // Map avgPenalty → score using an exponential decay curve
  // avgPenalty of 0  → score 100
  // avgPenalty of 5  → score ~82
  // avgPenalty of 15 → score ~60
  // avgPenalty of 30 → score ~40
  // avgPenalty of 60 → score ~20
  const rawScore = 100 * Math.exp(-0.025 * avgPenalty);

  // Clamp to [0, 100] and round
  const score = Math.max(0, Math.min(100, Math.round(rawScore)));

  const label = scoreToLabel(score);

  return { score, label };
}

/**
 * Convert numeric score to a human-readable label.
 * @param {number} score
 * @returns {string}
 */
function scoreToLabel(score) {
  if (score >= 85) return 'Excellent';
  if (score >= 65) return 'Good';
  if (score >= 45) return 'Average';
  return 'Poor';
}

module.exports = { calculateScore, scoreToLabel };
