#!/usr/bin/env node
'use strict';

const path = require('path');
const { run } = require('./index');

// ─── ANSI color helpers ────────────────────────────────────────────────────
const c = {
  reset:   '\x1b[0m',
  bold:    '\x1b[1m',
  dim:     '\x1b[2m',

  black:   '\x1b[30m',
  white:   '\x1b[97m',

  red:     '\x1b[31m',
  yellow:  '\x1b[33m',
  green:   '\x1b[32m',
  cyan:    '\x1b[36m',
  blue:    '\x1b[34m',
  magenta: '\x1b[35m',

  bgRed:     '\x1b[41m',
  bgYellow:  '\x1b[43m',
  bgGreen:   '\x1b[42m',
  bgCyan:    '\x1b[46m',
  bgBlue:    '\x1b[44m',
};

// ─── Label styling ─────────────────────────────────────────────────────────
function labelStyle(label) {
  switch (label) {
    case 'Excellent': return `${c.bgGreen}${c.bold}${c.black}`;
    case 'Good':      return `${c.bgCyan}${c.bold}${c.black}`;
    case 'Average':   return `${c.bgYellow}${c.bold}${c.black}`;
    case 'Poor':      return `${c.bgRed}${c.bold}${c.white}`;
    default:          return `${c.bold}`;
  }
}

function scoreColor(score) {
  if (score >= 85) return c.green;
  if (score >= 65) return c.cyan;
  if (score >= 45) return c.yellow;
  return c.red;
}

// ─── Gauge bar ─────────────────────────────────────────────────────────────
function renderGauge(score, width = 30) {
  const filled = Math.round((score / 100) * width);
  const empty  = width - filled;
  const col    = scoreColor(score);
  const bar    = col + '█'.repeat(filled) + c.dim + '░'.repeat(empty) + c.reset;
  return bar;
}

// ─── Output ────────────────────────────────────────────────────────────────
function printReport({ score, label, projectType, analyzedCount, totalFiles }) {
  const border   = `${c.dim}${'─'.repeat(44)}${c.reset}`;
  const lStyle   = labelStyle(label);
  const sColor   = scoreColor(score);
  const gauge    = renderGauge(score);
  const typeTag  = projectType === 'nextjs'
    ? `${c.magenta}Next.js${c.reset}`
    : projectType === 'react'
      ? `${c.blue}React${c.reset}`
      : `${c.dim}Unknown${c.reset}`;

  process.stdout.write('\n');
  process.stdout.write(`${c.bold}${c.white}  React Performance Report${c.reset}\n`);
  process.stdout.write(`${border}\n`);
  process.stdout.write(`  Project : ${typeTag}\n`);
  process.stdout.write(`  Files   : ${c.dim}${analyzedCount} analyzed / ${totalFiles} scanned${c.reset}\n`);
  process.stdout.write(`${border}\n`);
  process.stdout.write(`  Score   : ${sColor}${c.bold}${score}${c.reset}${c.dim}/100${c.reset}  ${gauge}\n`);
  process.stdout.write(`  Result  : ${lStyle} ${label} ${c.reset}\n`);
  process.stdout.write(`${border}\n`);
  process.stdout.write('\n');
}

// ─── Minimal non-TTY output (for CI / piped output) ───────────────────────
function printPlain({ score, label }) {
  process.stdout.write('React Performance Report\n');
  process.stdout.write(`Score: ${score}/100\n`);
  process.stdout.write(`Result: ${label}\n`);
}

// ─── Main ──────────────────────────────────────────────────────────────────
function main() {
  const args = process.argv.slice(2);

  // Help flag
  if (args.includes('--help') || args.includes('-h')) {
    process.stdout.write([
      '',
      `${c.bold}react-performance-check${c.reset}`,
      '',
      '  Analyze React / Next.js projects for page performance patterns.',
      '',
      `  ${c.dim}Usage:${c.reset}`,
      '    npx react-performance-check <path>',
      '    react-performance-check <path>',
      '',
      `  ${c.dim}Options:${c.reset}`,
      '    --plain    Plain text output (no colors)',
      '    --help     Show this message',
      '',
    ].join('\n'));
    process.exit(0);
  }

  const plain = args.includes('--plain');

  // Resolve target directory
  const target = args.find(a => !a.startsWith('--')) || '.';
  const rootDir = path.resolve(process.cwd(), target);

  // Validate directory
  const fs = require('fs');
  if (!fs.existsSync(rootDir)) {
    process.stderr.write(`\n  ${c.red}✖  Directory not found: ${rootDir}${c.reset}\n\n`);
    process.exit(1);
  }
  if (!fs.statSync(rootDir).isDirectory()) {
    process.stderr.write(`\n  ${c.red}✖  Not a directory: ${rootDir}${c.reset}\n\n`);
    process.exit(1);
  }

  // Run analysis
  let result;
  try {
    result = run(rootDir);
  } catch (err) {
    process.stderr.write(`\n  ${c.red}✖  Analysis failed: ${err.message}${c.reset}\n\n`);
    process.exit(1);
  }

  // Output
  if (plain || !process.stdout.isTTY) {
    printPlain(result);
  } else {
    printReport(result);
  }

  process.exit(0);
}

main();
