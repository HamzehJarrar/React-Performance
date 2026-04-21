'use strict';

const { scanProject } = require('./scanner');
const { analyzeProject } = require('./analyzer');
const { calculateScore } = require('./scoreCalculator');

/**
 * Run the full performance check pipeline on a project directory.
 * @param {string} rootDir - Absolute or relative path to the project root.
 * @returns {{ score: number, label: string, projectType: string, analyzedCount: number, totalFiles: number }}
 */
function run(rootDir) {
  const { files, projectType } = scanProject(rootDir);
  const analysis = analyzeProject(files, projectType);
  const { score, label } = calculateScore(analysis);

  return {
    score,
    label,
    projectType,
    analyzedCount: analysis.analyzedCount,
    totalFiles: analysis.totalFiles
  };
}

module.exports = { run };
