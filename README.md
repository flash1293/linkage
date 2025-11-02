# Linkage

Linkage is a tool that allows to connect code to other things in a flexible way, database tables, observability signals and more.

The core data structure is that of a "mapping rule":
```json
{
  "mappings": [
    {
      "name": "Go HTTP Handler",
      "fileGlob": "**/*.go",
      "tsQuery": "...",
      "contextCel": "{ \"path\": ts.captures['route'], \"handler\": ts.captures['handler'] }"
    }
  ]
}
```

It has three parts:
* the file glob, to decide which files to apply it to
* A tree-sitter query that finds locations in the code
* A CEL expression that maps the result from the tree sitter query, the file name and potential other information into a "context" object.

"Applying" mapping rules to a code base finds all file glob / tree sitter matches, calculates the context objects and stores them in the "mapping index", along with the exact file location (path + line number).

This is the basis of various possible integrations that connect code with other systems, because it allows a bidirectional lookup (from the code editor to the external system), as well as from the external system to matching lines of code, allowing users to jump there.

## Installation

```bash
npm install -g linkage
```

You'll also need to install tree-sitter language packages for the languages you want to analyze:

```bash
# For Go
npm install -g tree-sitter-go

# For TypeScript
npm install -g tree-sitter-typescript

# For JavaScript
npm install -g tree-sitter-javascript

# For Python
npm install -g tree-sitter-python

# See https://github.com/tree-sitter for more languages
```

## Quick Start

### CLI Usage

The easiest way to use Linkage is through the CLI:

```bash
# Create a mapping configuration file (JSON or YAML)
cat > mappings.yaml <<EOF
mappings:
  - name: "TypeScript Functions"
    fileGlob: "**/*.ts"
    tsQuery: |
      (function_declaration
        name: (identifier) @func_name
      )
    contextCel: |
      {
        "function": ts.captures["func_name"],
        "type": "function_declaration"
      }
EOF

# Apply the mapping rules
linkage mappings.yaml \
  --base-dir ./src \
  --lang typescript \
  --output index.json \
  --verbose
```

**CLI Options:**
- `--base-dir <path>` - Base directory to scan (default: current directory)
- `--output <file>` - Output file for the mapping index JSON
- `--lang <language>` - Register language parser (can be used multiple times)
- `--max-files <n>` - Limit number of files to process
- `--verbose` - Show detailed progress information
- `--help` - Show help message
- `--version` - Show version

**Supported Languages:**
- `typescript` - .ts, .tsx files
- `javascript` - .js, .jsx, .mjs, .cjs files
- `python` - .py files
- `go` - .go files
- `rust` - .rs files
- `java` - .java files
- And more (see `--help` for full list)

### Programmatic Usage

```typescript
import { 
  applyMappingRules, 
  registerLanguage, 
  MappingConfig 
} from 'linkage';
import Go from 'tree-sitter-go';

// 1. Register language parsers
registerLanguage('go', Go);

// 2. Define mapping rules
const config: MappingConfig = {
  mappings: [
    {
      name: 'Go HTTP Handler',
      fileGlob: '**/*.go',
      tsQuery: `
        (call_expression
          function: (selector_expression
            operand: (identifier) @pkg
            field: (field_identifier) @func
          )
          arguments: (argument_list
            (string_literal) @route
            (identifier) @handler
          )
        )
      `,
      contextCel: `{
        "path": ts.captures['route'],
        "handler": ts.captures['handler']
      }`,
    },
  ],
};

// 3. Apply mapping rules
const index = await applyMappingRules(config, {
  baseDir: './my-project',
});

// 4. Query the index
console.log(`Found ${index.size()} mapping entries`);

// Find entries by file
const fileEntries = index.findByFile('path/to/file.go');

// Find entries by context
const routeEntries = index.findByContext({ path: '/api/users' });

// Find entries at a specific location
const locationEntries = index.findByLocation('path/to/file.go', 42);
```

## API Reference

### `applyMappingRules(config, options)`

Apply mapping rules to a codebase and return a mapping index.

**Parameters:**
- `config: MappingConfig` - Configuration containing mapping rules
- `options: ApplyMappingOptions` - Optional configuration
  - `baseDir?: string` - Base directory for file globs (default: cwd)
  - `followSymlinks?: boolean` - Follow symbolic links (default: true)
  - `maxFiles?: number` - Maximum files to process
  - `fileFilter?: (path: string) => boolean` - Custom file filter
  - `onProgress?: (processed: number, total: number) => void` - Progress callback

**Returns:** `Promise<InMemoryMappingIndex>`

### `registerLanguage(extension, language)`

Register a tree-sitter language parser for a file extension.

**Parameters:**
- `extension: string` - File extension (e.g., 'go', 'ts')
- `language: Parser.Language` - Tree-sitter language instance

### `MappingIndex`

The mapping index stores all mapping entries and provides bidirectional lookup.

**Methods:**
- `findByFile(filePath: string)` - Find all entries for a file
- `findByLocation(filePath: string, line: number)` - Find entries at a location
- `findByContext(query: Record<string, any>)` - Find entries matching context
- `findByRule(ruleName: string)` - Find entries for a rule
- `size()` - Get total number of entries
- `toJSON()` - Export entries to JSON
- `fromJSON(json: string)` - Import entries from JSON

## Examples

See the `examples/` directory for more examples:
- `examples/basic-usage.ts` - Basic usage with Go HTTP handlers
- `examples/advanced-usage.ts` - Advanced features and TypeScript examples
- `examples/config.json` - Example configuration file

## Project Structure

```
linkage/
├── src/
│   ├── types.ts              # Core type definitions
│   ├── file-matcher.ts       # Glob-based file matching
│   ├── tree-sitter-query.ts  # Tree-sitter query execution
│   ├── cel-evaluator.ts      # CEL expression evaluation
│   ├── mapping-index.ts      # Mapping storage and lookup
│   ├── apply-rules.ts        # Main orchestration
│   └── index.ts              # Public API
├── examples/                 # Usage examples
├── dist/                     # Compiled output
├── ARCHITECTURE.md           # Architecture documentation
└── CONTRIBUTING.md           # Contribution guide
```

## Development

```bash
# Install dependencies
npm install

# Build
npm run build

# Watch mode for development
npm run dev
```

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for development guidelines.

## Architecture

See [ARCHITECTURE.md](ARCHITECTURE.md) for detailed architecture documentation.

## License

MIT