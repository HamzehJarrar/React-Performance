#!/usr/bin/env node
'use strict';

const path = require('path');
const { run } = require('./index');

// ─── ANSI color helpers ────────────────────────────────────────────────────
const c = {
  reset:   '\x1b[0m',
  bold:    '\x1b[1m',
  dim:     '\x1b[2m',
  italic:  '\x1b[3m',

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

function padRight(value, width) {
  const text = String(value);
  if (text.length >= width) return text;
  return text + ' '.repeat(width - text.length);
}

function stripAnsi(value) {
  return String(value).replace(/\x1B\[[0-9;]*m/g, '');
}

function centerText(value, width) {
  const text = String(value);
  const len = stripAnsi(text).length;
  if (len >= width) return text;
  const total = width - len;
  const left = Math.floor(total / 2);
  const right = total - left;
  return `${' '.repeat(left)}${text}${' '.repeat(right)}`;
}

function boxedLine(left, right, width) {
  const cleanLeft = String(left);
  const cleanRight = String(right);
  const leftLength = stripAnsi(cleanLeft).length;
  const rightLength = stripAnsi(cleanRight).length;
  const spaces = Math.max(1, width - leftLength - rightLength);
  return `│ ${cleanLeft}${' '.repeat(spaces)}${cleanRight} │`;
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
  const width = 64;
  const top = `${c.dim}╭${'─'.repeat(width)}╮${c.reset}`;
  const mid = `${c.dim}├${'─'.repeat(width)}┤${c.reset}`;
  const bottom = `${c.dim}╰${'─'.repeat(width)}╯${c.reset}`;
  const lStyle = labelStyle(label);
  const sColor = scoreColor(score);
  const gauge = renderGauge(score, 34);
  const normalizedType = projectType === 'nextjs' ? 'Next.js' : projectType === 'react' ? 'React' : 'Unknown';
  const typeColor = projectType === 'nextjs' ? c.magenta : projectType === 'react' ? c.blue : c.dim;
  const scoreText = `${sColor}${c.bold}${padRight(`${score}/100`, 7)}${c.reset}`;
  const resultText = `${lStyle} ${padRight(label, 9)} ${c.reset}`;
  const analyzedRatio = totalFiles > 0 ? Math.round((analyzedCount / totalFiles) * 100) : 0;
  const confidence = analyzedRatio >= 60
    ? `${c.green}High confidence${c.reset}`
    : analyzedRatio >= 30
      ? `${c.yellow}Medium confidence${c.reset}`
      : `${c.red}Low confidence${c.reset}`;
  const hint = score >= 85
    ? `${c.green}Great shape${c.reset} - keep patterns consistent`
    : score >= 65
      ? `${c.cyan}Solid baseline${c.reset} - optimize hot components next`
      : score >= 45
        ? `${c.yellow}Room to improve${c.reset} - refactor render-heavy files`
        : `${c.red}Needs attention${c.reset} - tackle critical anti-patterns first`;

  process.stdout.write('\n');
  process.stdout.write(`${top}\n`);
  process.stdout.write(`│ ${centerText(`${c.bold}${c.white}React Performance Report${c.reset}`, width)} │\n`);
  process.stdout.write(`│ ${centerText(`${c.dim}${c.italic}heuristic analysis for React and Next.js projects${c.reset}`, width)} │\n`);
  process.stdout.write(`${mid}\n`);
  process.stdout.write(boxedLine(
    `${c.dim}Project type${c.reset}`,
    `${typeColor}${c.bold}[ ${normalizedType} ]${c.reset}`,
    width
  ) + '\n');
  process.stdout.write(boxedLine(
    `${c.dim}Coverage${c.reset}`,
    `${c.bold}${analyzedCount}${c.reset}${c.dim}/${totalFiles}${c.reset} ${c.dim}files${c.reset} ${c.bold}(${analyzedRatio}%)${c.reset}`,
    width
  ) + '\n');
  process.stdout.write(boxedLine(`${c.dim}Signal${c.reset}`, confidence, width) + '\n');
  process.stdout.write(`${mid}\n`);
  process.stdout.write(boxedLine(`${c.dim}Performance score${c.reset}`, scoreText, width) + '\n');
  process.stdout.write(boxedLine(`${c.dim}Grade${c.reset}`, resultText, width) + '\n');
  process.stdout.write(boxedLine(`${c.dim}Quality meter${c.reset}`, `${gauge} ${c.bold}${score}%${c.reset}`, width) + '\n');
  process.stdout.write(`${mid}\n`);
  process.stdout.write(boxedLine(`${c.dim}Insight${c.reset}`, hint, width) + '\n');
  process.stdout.write(`${bottom}\n\n`);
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
