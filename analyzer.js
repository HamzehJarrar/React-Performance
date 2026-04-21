'use strict';

const path = require('path');
const { readFile } = require('./scanner');

// ---------------------------------------------------------------------------
// Pattern definitions
// Each rule returns a penalty (0 = no issue, positive = bad, negative = good)
// ---------------------------------------------------------------------------

const RULES = [
  {
    id: 'inline-functions-in-jsx',
    description: 'Inline arrow functions in JSX props cause re-renders',
    weight: 3,
    check(content) {
      // onClick={() => ...} / onChange={() => ...} etc.
      const matches = content.match(/on[A-Z][a-zA-Z]+=\{(?:\(\)|\([^)]*\))\s*=>/g) || [];
      return Math.min(matches.length * 2, 20);
    }
  },
  {
    id: 'missing-key-in-list',
    description: 'Missing key prop in list renders',
    weight: 4,
    check(content) {
      // .map( ... <Component or <div without key
      const mapBlocks = content.match(/\.map\([^)]*\)\s*(?:=>|{)[^}]*<[A-Za-z][^>]*/g) || [];
      let penalty = 0;
      for (const block of mapBlocks) {
        if (!/key=/.test(block)) penalty += 5;
      }
      return Math.min(penalty, 20);
    }
  },
  {
    id: 'console-log-in-render',
    description: 'console.log calls inside component render paths',
    weight: 2,
    check(content) {
      const matches = content.match(/console\.(log|warn|error|info)\(/g) || [];
      return Math.min(matches.length * 1.5, 10);
    }
  },
  {
    id: 'large-file-complexity',
    description: 'File is too large - high cyclomatic complexity risk',
    weight: 3,
    check(content) {
      const lines = content.split('\n').length;
      if (lines > 600) return 15;
      if (lines > 400) return 10;
      if (lines > 250) return 5;
      return 0;
    }
  },
  {
    id: 'use-memo-usage',
    description: 'useMemo / useCallback for expensive computations',
    weight: -3, // good signal
    check(content) {
      const memo = (content.match(/useMemo\s*\(/g) || []).length;
      const cb = (content.match(/useCallback\s*\(/g) || []).length;
      // Reward up to -10 penalty (i.e. bonus)
      return -Math.min((memo + cb) * 3, 10);
    }
  },
  {
    id: 'react-memo-usage',
    description: 'React.memo wrapping prevents unnecessary re-renders',
    weight: -2,
    check(content) {
      const matches = (content.match(/React\.memo\s*\(|memo\s*\(/g) || []).length;
      return -Math.min(matches * 4, 8);
    }
  },
  {
    id: 'heavy-sync-ops-in-render',
    description: 'Synchronous heavy operations inside render',
    weight: 5,
    check(content) {
      // JSON.parse / JSON.stringify / sort / filter / reduce chains called directly inside JSX
      const patterns = [
        /JSON\.parse\s*\(/g,
        /JSON\.stringify\s*\(/g,
        /\.sort\s*\(.*\)\.map\s*\(/g,
        /\.filter\s*\(.*\)\.map\s*\(.*\)\.reduce\s*\(/g
      ];
      let penalty = 0;
      for (const p of patterns) {
        const m = content.match(p) || [];
        penalty += m.length * 3;
      }
      return Math.min(penalty, 15);
    }
  },
  {
    id: 'use-effect-missing-deps',
    description: 'useEffect with empty or missing dependency array',
    weight: 3,
    check(content) {
      // useEffect with no second argument at all
      const allEffects = (content.match(/useEffect\s*\(/g) || []).length;
      const withDeps = (content.match(/useEffect\s*\([^,]+,\s*\[/g) || []).length;
      const missing = Math.max(0, allEffects - withDeps);
      return Math.min(missing * 4, 12);
    }
  },
  {
    id: 'dangerously-set-inner-html',
    description: 'dangerouslySetInnerHTML usage detected',
    weight: 3,
    check(content) {
      const matches = (content.match(/dangerouslySetInnerHTML/g) || []).length;
      return Math.min(matches * 5, 10);
    }
  },
  {
    id: 'nextjs-image-optimization',
    description: 'Using <img> instead of Next.js <Image>',
    weight: 4,
    check(content, fileMeta) {
      if (fileMeta.projectType !== 'nextjs') return 0;
      // Raw <img tags not inside comments
      const rawImg = (content.match(/<img\s/g) || []).length;
      const nextImg = (content.match(/<Image\s/g) || []).length;
      const penalty = Math.max(0, rawImg - nextImg);
      return Math.min(penalty * 4, 12);
    }
  },
  {
    id: 'nextjs-link-usage',
    description: 'Using <a> instead of Next.js <Link>',
    weight: 2,
    check(content, fileMeta) {
      if (fileMeta.projectType !== 'nextjs') return 0;
      const rawA = (content.match(/<a\s+href=/g) || []).length;
      const nextLink = (content.match(/<Link\s/g) || []).length;
      const penalty = Math.max(0, rawA - nextLink);
      return Math.min(penalty * 2, 8);
    }
  },
  {
    id: 'excessive-state',
    description: 'Too many useState calls in a single component',
    weight: 3,
    check(content) {
      // Count useState per "function component" heuristically per file
      const stateCount = (content.match(/useState\s*\(/g) || []).length;
      if (stateCount > 10) return 12;
      if (stateCount > 6) return 6;
      return 0;
    }
  },
  {
    id: 'prop-drilling',
    description: 'Prop drilling patterns detected',
    weight: 2,
    check(content) {
      // Components with many props (>8 destructured in one function signature)
      const signatures = content.match(/\(\s*\{([^}]{80,})\}\s*\)/g) || [];
      return Math.min(signatures.length * 3, 9);
    }
  },
  {
    id: 'lazy-loading-usage',
    description: 'React.lazy / dynamic imports for code splitting',
    weight: -3,
    check(content) {
      const lazy = (content.match(/React\.lazy\s*\(|lazy\s*\(/g) || []).length;
      const dynamic = (content.match(/dynamic\s*\(\s*\(\s*\)\s*=>/g) || []).length;
      return -Math.min((lazy + dynamic) * 4, 10);
    }
  },
  {
    id: 'typescript-strict',
    description: 'TypeScript usage improves reliability',
    weight: -1,
    check(content, fileMeta) {
      if (fileMeta.isTypeScript) return -3;
      return 0;
    }
  }
];

// ---------------------------------------------------------------------------
// Analyze a single file
// ---------------------------------------------------------------------------
function analyzeFile(filePath, projectType) {
  const content = readFile(filePath);
  if (!content) return null;

  const ext = path.extname(filePath).toLowerCase();
  const isTypeScript = ext === '.ts' || ext === '.tsx';
  const isJSX = ext === '.jsx' || ext === '.tsx';
  const fileName = path.basename(filePath);

  // Quick filter: only analyze files that look like React components or pages
  const isReactFile =
    content.includes('React') ||
    content.includes('jsx') ||
    content.includes('useState') ||
    content.includes('useEffect') ||
    content.includes('export default') ||
    isJSX;

  if (!isReactFile) return null;

  const fileMeta = { projectType, isTypeScript, isJSX, fileName };

  let totalPenalty = 0;
  const issues = [];

  for (const rule of RULES) {
    const rawPenalty = rule.check(content, fileMeta);
    const weightedPenalty = rawPenalty * (Math.abs(rule.weight) / 3);
    if (rawPenalty !== 0) {
      issues.push({ id: rule.id, penalty: weightedPenalty });
    }
    totalPenalty += weightedPenalty;
  }

  return {
    filePath,
    isTypeScript,
    lines: content.split('\n').length,
    penalty: totalPenalty,
    issues
  };
}

// ---------------------------------------------------------------------------
// Analyze entire project
// ---------------------------------------------------------------------------
function analyzeProject(files, projectType) {
  const results = [];
  let analyzedCount = 0;

  for (const file of files) {
    const result = analyzeFile(file, projectType);
    if (result) {
      results.push(result);
      analyzedCount++;
    }
  }

  return { results, analyzedCount, totalFiles: files.length };
}

module.exports = { analyzeProject, RULES };
