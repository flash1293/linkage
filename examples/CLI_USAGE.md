# Linkage CLI Usage Guide

This guide demonstrates how to use the Linkage CLI to analyze codebases and create mapping indexes.

## Installation

First, install Linkage and the required language parsers globally:

```bash
# Install Linkage
npm install -g linkage

# Install language parsers you need
npm install -g tree-sitter-typescript
npm install -g tree-sitter-javascript
npm install -g tree-sitter-python
npm install -g tree-sitter-go
```

## Basic Usage

### 1. Create a Configuration File

Create a `mappings.yaml` file (or `mappings.json`):

```yaml
mappings:
  - name: "TypeScript Functions"
    fileGlob: "**/*.ts"
    tsQuery: |
      (function_declaration
        name: (identifier) @func_name
        parameters: (formal_parameters) @params
      )
    contextCel: |
      {
        "function": ts.captures["func_name"],
        "type": "function_declaration"
      }

  - name: "TypeScript Classes"
    fileGlob: "**/*.ts"
    tsQuery: |
      (class_declaration
        name: (type_identifier) @class_name
      )
    contextCel: |
      {
        "class": ts.captures["class_name"],
        "type": "class"
      }
```

### 2. Run Linkage

```bash
# Basic usage - scan current directory
linkage mappings.yaml --lang typescript

# Scan specific directory
linkage mappings.yaml --base-dir ./src --lang typescript

# Save output and show verbose progress
linkage mappings.yaml \
  --base-dir ./src \
  --lang typescript \
  --output mapping-index.json \
  --verbose

# Analyze multiple languages
linkage mappings.yaml \
  --base-dir ./src \
  --lang typescript \
  --lang javascript \
  --output index.json \
  --verbose

# Limit files for testing
linkage mappings.yaml \
  --base-dir ./tests/fixtures \
  --lang typescript \
  --max-files 10 \
  --verbose
```

## CLI Options

### Required Arguments
- `<config-file>` - Path to mapping rules configuration file (JSON or YAML)

### Optional Flags

#### `--base-dir <path>`
Base directory to scan for files. Defaults to current working directory.

```bash
linkage config.yaml --base-dir /path/to/project
```

#### `--lang <language>`
Register a tree-sitter language parser. Can be specified multiple times.

**Supported Languages:**
- `typescript` - .ts, .tsx files
- `javascript` - .js, .jsx, .mjs, .cjs files
- `python` - .py files
- `go` - .go files  
- `rust` - .rs files
- `java` - .java files
- `cpp` - C++ files (.cpp, .cc, .cxx, .hpp)
- `c` - C files (.c, .h)
- `ruby` - .rb files
- `php` - .php files
- `swift` - .swift files
- `kotlin` - .kt, .kts files
- `scala` - .scala files
- `csharp` - .cs files

```bash
# Single language
linkage config.yaml --lang typescript

# Multiple languages
linkage config.yaml --lang typescript --lang javascript --lang python
```

#### `--output <file>`
Save the mapping index to a JSON file.

```bash
linkage config.yaml --output index.json
```

#### `--max-files <number>`
Limit the number of files to process (useful for testing).

```bash
linkage config.yaml --max-files 100
```

#### `--verbose`
Show detailed progress information including:
- Language parser registration
- Files being processed
- Progress counter
- Detailed statistics
- Sample entries

```bash
linkage config.yaml --verbose
```

#### `--help`
Display help information with all available options.

```bash
linkage --help
```

#### `--version`
Display the Linkage version.

```bash
linkage --version
```

## Configuration File Formats

Linkage supports both JSON and YAML configuration files.

### YAML Format (Recommended)

```yaml
mappings:
  - name: "Go HTTP Handlers"
    fileGlob: "**/*.go"
    tsQuery: |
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
    contextCel: |
      {
        "route": ts.captures["route"],
        "handler": ts.captures["handler"],
        "method": ts.captures["func"]
      }

  - name: "TypeScript Interfaces"
    fileGlob: "**/*.ts"
    tsQuery: |
      (interface_declaration
        name: (type_identifier) @interface_name
      )
    contextCel: |
      {
        "interface": ts.captures["interface_name"],
        "file": file.name
      }
```

### JSON Format

```json
{
  "mappings": [
    {
      "name": "Go HTTP Handlers",
      "fileGlob": "**/*.go",
      "tsQuery": "(call_expression...)",
      "contextCel": "{ \"route\": ts.captures[\"route\"] }"
    }
  ]
}
```

## Examples

### Example 1: Analyze TypeScript Project

```bash
# Create config
cat > ts-mappings.yaml <<EOF
mappings:
  - name: "Functions"
    fileGlob: "**/*.ts"
    tsQuery: |
      (function_declaration
        name: (identifier) @name
      )
    contextCel: '{ "function": ts.captures["name"] }'
  
  - name: "Classes"
    fileGlob: "**/*.ts"
    tsQuery: |
      (class_declaration
        name: (type_identifier) @name
      )
    contextCel: '{ "class": ts.captures["name"] }'
EOF

# Run analysis
linkage ts-mappings.yaml \
  --base-dir ./src \
  --lang typescript \
  --output typescript-index.json \
  --verbose
```

### Example 2: Multi-Language Project

```bash
# Analyze TypeScript and JavaScript together
linkage mappings.yaml \
  --base-dir ./src \
  --lang typescript \
  --lang javascript \
  --output full-index.json \
  --verbose
```

### Example 3: Quick Test on Sample Files

```bash
# Test configuration on limited files
linkage test-config.yaml \
  --base-dir ./examples \
  --lang typescript \
  --max-files 5 \
  --verbose
```

### Example 4: Large Codebase Analysis

```bash
# For large codebases, run without verbose to avoid spam
linkage mappings.yaml \
  --base-dir /path/to/large/project \
  --lang typescript \
  --lang javascript \
  --output large-project-index.json
```

## Output Format

The output JSON file contains an array of mapping entries:

```json
[
  {
    "ruleName": "TypeScript Functions",
    "location": {
      "path": "/absolute/path/to/file.ts",
      "line": 15,
      "column": 9,
      "endLine": 15,
      "endColumn": 22
    },
    "context": {
      "function": "calculateTotal",
      "type": "function_declaration"
    }
  }
]
```

## Using the Output

You can use the generated JSON file to:

1. **Search for code locations** - Find where specific functions/classes are defined
2. **Build integrations** - Connect code to external systems (databases, APIs, etc.)
3. **Generate documentation** - Create API docs from the mapping index
4. **Code navigation** - Build tools that jump to code locations
5. **Analysis** - Understand codebase structure and patterns

## Troubleshooting

### "Could not load tree-sitter-X" Error

Install the required language parser:

```bash
npm install -g tree-sitter-typescript
```

### No Entries Found

1. Check that files exist in the `--base-dir`
2. Verify `fileGlob` pattern matches your files
3. Ensure the correct `--lang` is specified
4. Use `--verbose` to see what's happening
5. Test your tree-sitter query on a small file first

### Query Errors

If you get tree-sitter query errors:
1. Test your query at https://tree-sitter.github.io/tree-sitter/playground
2. Ensure the query syntax matches the language grammar
3. Check that captures (e.g., `@func_name`) have unique names

## Tips & Best Practices

1. **Start Small** - Test with `--max-files 10` first
2. **Use YAML** - More readable for multi-line queries
3. **Be Specific** - Narrow file globs run faster (`src/**/*.ts` vs `**/*.ts`)
4. **Test Queries** - Use the tree-sitter playground to test queries
5. **Version Control** - Commit mapping configurations to your repository
6. **CI Integration** - Run Linkage in CI to generate indexes automatically

## Getting Help

```bash
# Show all options
linkage --help

# Check version
linkage --version

# Report issues at: https://github.com/yourusername/linkage/issues
```
