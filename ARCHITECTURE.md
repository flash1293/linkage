# Linkage Architecture

## Overview

Linkage is a TypeScript library that connects source code patterns to external systems through a flexible mapping system based on:
- File glob patterns
- Tree-sitter queries
- CEL (Common Expression Language) transformations

## Core Concepts

### Mapping Rule

A mapping rule defines how to find and extract information from code:

```typescript
interface MappingRule {
  name: string;        // Human-readable identifier
  fileGlob: string;    // Glob pattern for file matching
  tsQuery: string;     // Tree-sitter query
  contextCel: string;  // CEL expression for transformation
}
```

### Mapping Entry

A mapping entry is the result of applying a rule:

```typescript
interface MappingEntry {
  ruleName: string;           // The rule that created this entry
  location: FileLocation;     // Where in the code
  context: Record<string, any>; // Extracted/transformed data
}
```

### Mapping Index

The mapping index stores all entries and provides bidirectional lookup:

```typescript
interface MappingIndex {
  entries: MappingEntry[];
  findByFile(filePath: string): MappingEntry[];
  findByLocation(filePath: string, line: number): MappingEntry[];
  findByContext(query: Record<string, any>): MappingEntry[];
  findByRule(ruleName: string): MappingEntry[];
}
```

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     applyMappingRules                       │
└─────────────────────────────────────────────────────────────┘
                              │
                ┌─────────────┼─────────────┐
                │             │             │
                ▼             ▼             ▼
         ┌──────────┐  ┌────────────┐  ┌────────────┐
         │   File   │  │ Tree-sitter│  │    CEL     │
         │  Matcher │  │   Query    │  │ Evaluator  │
         └──────────┘  └────────────┘  └────────────┘
                │             │             │
                └─────────────┼─────────────┘
                              ▼
                    ┌──────────────────┐
                    │  Mapping Index   │
                    │                  │
                    │  - findByFile    │
                    │  - findByLocation│
                    │  - findByContext │
                    └──────────────────┘
```

### Components

#### 1. File Matcher (`file-matcher.ts`)
- Uses `fast-glob` for efficient file matching
- Supports standard glob patterns
- Filters out common ignore patterns (node_modules, .git, etc.)

#### 2. Tree-sitter Query Engine (`tree-sitter-query.ts`)
- Language-agnostic code parsing
- Requires language parsers to be registered
- Extracts named captures from query matches
- Returns structured match data with locations

#### 3. CEL Evaluator (`cel-evaluator.ts`)
- Evaluates Common Expression Language expressions
- Context includes:
  - `ts.captures`: Tree-sitter capture groups
  - `file.path`, `file.name`, `file.dir`: File information
- Transforms raw captures into structured context objects

#### 4. Mapping Index (`mapping-index.ts`)
- In-memory storage of mapping entries
- Multiple query methods for flexible lookups
- JSON import/export support
- Statistics and introspection methods

#### 5. Apply Rules (`apply-rules.ts`)
- Orchestrates the entire mapping process
- Handles progress callbacks
- Error handling and logging
- Batch processing of multiple rules

## Usage Patterns

### Basic Usage

```typescript
import { applyMappingRules, registerLanguage } from 'linkage';
import Go from 'tree-sitter-go';

// 1. Register language parsers
registerLanguage('go', Go);

// 2. Define mapping rules
const config = {
  mappings: [/* rules */]
};

// 3. Apply rules to codebase
const index = await applyMappingRules(config, {
  baseDir: './my-project'
});

// 4. Query the index
const entries = index.findByContext({ handler: 'getUserHandler' });
```

### Integration Patterns

#### Editor Integration
Use `findByLocation` to show contextual information in the editor:

```typescript
const entries = index.findByLocation(currentFile, cursorLine);
// Show entries in a sidebar or tooltip
```

#### External System Integration
Use `findByContext` to lookup code locations from external data:

```typescript
// From observability signal
const route = "/api/users";
const entries = index.findByContext({ path: route });
// Jump to code locations
```

#### Reverse Lookup
Use `findByFile` to show all mappings in a file:

```typescript
const entries = index.findByFile('handlers/users.go');
// Display all HTTP routes, database queries, etc.
```

## Extension Points

### Custom Language Support

```typescript
import { registerLanguage } from 'linkage';
import MyLanguage from 'tree-sitter-mylang';

registerLanguage('mylang', MyLanguage);
```

### Custom Index Storage

Implement the `MappingIndex` interface:

```typescript
class DatabaseMappingIndex implements MappingIndex {
  // Store entries in a database
  // Implement all required methods
}
```

### Custom File Filters

```typescript
const index = await applyMappingRules(config, {
  fileFilter: (path) => {
    // Custom logic to include/exclude files
    return !path.includes('vendor');
  }
});
```

## Performance Considerations

1. **Language Parser Registration**: Only register parsers for languages you need
2. **File Filtering**: Use specific globs and filters to reduce file processing
3. **Progress Callbacks**: Monitor long-running operations
4. **Index Serialization**: Export/import index to avoid reprocessing

## Future Enhancements

- YAML configuration support
- Persistent index storage (SQLite, etc.)
- Incremental updates (watch mode)
- Query optimization
- Language server protocol integration
- VS Code extension
