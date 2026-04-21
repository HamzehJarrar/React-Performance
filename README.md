# react-performance-check

CLI tool to scan React and Next.js codebases for common performance anti-patterns and generate a quick score.

## Install

```bash
# Run once with npx
npx react-performance-check .

# Or install globally
npm install -g react-performance-check
react-performance-check ./my-app
```

## Usage

```bash
react-performance-check <path> [--plain]
```

- `<path>`: project directory to scan (default: current directory)
- `--plain`: plain text output for CI/log parsing
- `--help`, `-h`: show help

## Example Output

```text
React Performance Report
Score: 79/100
Result: Good
```

TTY terminals automatically show a richer colored report with project type and scan counts.

## What It Checks

### Penalties

- Inline JSX handlers like `onClick={() => ...}`
- Missing `key` in list rendering
- `console.log` / `console.warn` / `console.error` / `console.info`
- Very large component files
- Heavy sync operations (`JSON.parse`, chained `sort/filter/reduce`) patterns
- `useEffect` with missing dependency array
- `dangerouslySetInnerHTML`
- Too many `useState` calls in a file
- Heavy prop-drilling style signatures
- Next.js-specific:
  - raw `<img>` vs `<Image>`
  - raw `<a href>` vs `<Link>`

### Bonuses

- `useMemo` / `useCallback`
- `React.memo`
- `React.lazy` / dynamic imports
- TypeScript files (`.ts` / `.tsx`)

## Score Labels

| Score | Label |
|-------|-------|
| 85-100 | Excellent |
| 65-84 | Good |
| 45-64 | Average |
| 0-44 | Poor |

## Programmatic API

You can also use the package in Node.js scripts:

```js
const { run } = require('react-performance-check');

const report = run('./my-react-app');
console.log(report);
// {
//   score: 79,
//   label: 'Good',
//   projectType: 'react' | 'nextjs' | 'unknown',
//   analyzedCount: 24,
//   totalFiles: 61
// }
```

## Local Development

```bash
npm install
npm test
node cli.js ./path-to-project --plain
```

## Publish to npm

```bash
npm login
npm version patch
npm publish --access public
```

## Notes

- This tool is heuristic-based (regex/static checks), not an AST linter.
- Scores should be used as guidance, not as an absolute performance benchmark.

## License

MIT
