'use strict';

const fs = require('fs');
const path = require('path');

const IGNORED_DIRS = new Set([
  'node_modules', '.next', '.nuxt', 'dist', 'build', 'out',
  '.git', '.svn', 'coverage', '__pycache__', '.cache',
  '.turbo', '.vercel', 'storybook-static', 'public'
]);

const SUPPORTED_EXTENSIONS = new Set([
  '.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs'
]);

/**
 * Recursively scan a directory and collect React/Next.js source files.
 * @param {string} rootDir - Absolute path to the project root.
 * @returns {{ files: string[], projectType: 'nextjs' | 'react' | 'unknown' }}
 */
function scanProject(rootDir) {
  const files = [];
  let projectType = 'react';

  // Detect project type from package.json
  const pkgPath = path.join(rootDir, 'package.json');
  if (fs.existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
      const deps = Object.assign({}, pkg.dependencies, pkg.devDependencies);
      if (deps['next']) projectType = 'nextjs';
      else if (deps['react']) projectType = 'react';
      else projectType = 'unknown';
    } catch (_) { /* ignore parse errors */ }
  }

  walkDir(rootDir, files);
  return { files, projectType };
}

function walkDir(dir, collected) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch (_) {
    return;
  }

  for (const entry of entries) {
    if (entry.name.startsWith('.') && entry.name !== '.') continue;
    if (IGNORED_DIRS.has(entry.name)) continue;

    const fullPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      walkDir(fullPath, collected);
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (SUPPORTED_EXTENSIONS.has(ext)) {
        collected.push(fullPath);
      }
    }
  }
}

/**
 * Read file contents safely.
 * @param {string} filePath
 * @returns {string}
 */
function readFile(filePath) {
  try {
    return fs.readFileSync(filePath, 'utf8');
  } catch (_) {
    return '';
  }
}

module.exports = { scanProject, readFile };
