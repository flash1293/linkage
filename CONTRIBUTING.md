# Contributing to Linkage

Thank you for your interest in contributing to Linkage!

## Development Setup

1. Clone the repository:
```bash
git clone https://github.com/yourusername/linkage.git
cd linkage
```

2. Install dependencies:
```bash
npm install
```

3. Build the project:
```bash
npm run build
```

4. Run in watch mode during development:
```bash
npm run dev
```

## Project Structure

```
linkage/
├── src/
│   ├── types.ts              # Core type definitions
│   ├── file-matcher.ts       # Glob-based file matching
│   ├── tree-sitter-query.ts  # Tree-sitter query execution
│   ├── cel-evaluator.ts      # CEL expression evaluation
│   ├── mapping-index.ts      # Mapping storage and lookup
│   ├── apply-rules.ts        # Main orchestration logic
│   └── index.ts              # Public API exports
├── examples/                 # Usage examples
├── dist/                     # Compiled output (generated)
└── README.md                 # Documentation
```

## Adding Language Support

To add support for a new language:

1. Install the tree-sitter language package:
```bash
npm install tree-sitter-yourlang
```

2. Register the language in your code:
```typescript
import { registerLanguage } from 'linkage';
import YourLang from 'tree-sitter-yourlang';

registerLanguage('yourlang', YourLang);
```

3. Create example mapping rules for the language

## Writing Mapping Rules

### Tree-sitter Queries

Tree-sitter queries use S-expression syntax. Key concepts:

- `(node_type)` - Match a node type
- `@name` - Create a named capture
- `(#match? @name "pattern")` - Filter captures with regex
- `field:` - Match specific fields

Example:
```
(function_declaration
  name: (identifier) @func_name
  parameters: (parameter_list) @params
)
```

Resources:
- [Tree-sitter Query Documentation](https://tree-sitter.github.io/tree-sitter/using-parsers#pattern-matching-with-queries)
- [Tree-sitter Playground](https://tree-sitter.github.io/tree-sitter/playground)

### CEL Expressions

CEL (Common Expression Language) is used to transform captures into context objects.

Available context:
- `ts.captures[name]` - Access tree-sitter captures
- `file.path` - Full file path
- `file.name` - File name
- `file.dir` - Directory path

Example:
```javascript
{
  "route": ts.captures['path'],
  "method": ts.captures['method'].upper(),
  "file": file.name
}
```

Resources:
- [CEL Specification](https://github.com/google/cel-spec)

## Testing

When adding new features:

1. Create example files that demonstrate the feature
2. Add test cases in the `examples/` directory
3. Document the feature in README.md

## Code Style

- Use TypeScript strict mode
- Add JSDoc comments for public APIs
- Follow existing code patterns
- Keep functions focused and single-purpose

## Pull Request Process

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/my-feature`
3. Make your changes
4. Build and verify: `npm run build`
5. Commit with descriptive messages
6. Push to your fork
7. Open a pull request

## Questions?

Feel free to open an issue for:
- Bug reports
- Feature requests
- Questions about usage
- Documentation improvements

## License

By contributing, you agree that your contributions will be licensed under the MIT License.
