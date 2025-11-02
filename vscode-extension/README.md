# Linkage VS Code Extension

Connect your code to external systems through flexible mapping rules, right in your IDE.

## Features

- **Automatic Configuration Discovery**: Automatically finds and loads `*.linkage.yaml` files in your workspace
- **Real-time Annotations**: Shows inline annotations as you code
- **Rich Hover Information**: Displays detailed information when you hover over annotated code
- **Flexible Renderers**: Support for multiple renderer types (text, Tempo/Grafana integration)
- **CEL Expressions**: Use Common Expression Language for conditional rendering

## Usage

### 1. Create a Linkage Configuration File

Create a file named `myconfig.linkage.yaml` in your workspace root:

```yaml
mappings:
  - name: "Next.js API Routes"
    fileGlob: "**/app/**/route.{ts,tsx}"
    tsQuery: |
      (export_statement
        declaration: (function_declaration
          name: (identifier) @http_method
        )
      )
    contextCel: |
      {
        "method": ts.captures["http_method"],
        "path": "/" + replaceAll(file.relativeDir, "src/app/", "")
      }

renderers:
  - name: "API Route Info"
    template: "API: {method} {path}"
    if: 'context.method != ""'
```

### 2. Open a File

Open any file that matches your mapping rules. The extension will automatically:
- Parse the file using tree-sitter
- Apply your mapping rules
- Show inline annotations based on your renderer configuration

### 3. Hover for Details

Hover over any annotation to see detailed information in a popup.

## Configuration

### Extension Settings

- `linkage.configPattern`: Glob pattern for finding linkage configuration files (default: `**/*.linkage.{yaml,yml}`)
- `linkage.enableAnnotations`: Enable/disable inline annotations (default: `true`)

### Linkage Configuration Format

A linkage configuration file has two main sections:

#### Mappings

Define how to extract information from your code:

```yaml
mappings:
  - name: "Rule Name"
    fileGlob: "**/*.ts"
    tsQuery: |
      (function_declaration
        name: (identifier) @func_name
      )
    contextCel: |
      {
        "function": ts.captures["func_name"]
      }
```

#### Renderers

Define how to display the extracted information:

```yaml
renderers:
  - name: "Display Name"
    type: "text"  # or "tempo_grafana"
    template: "Function: {function}"
    if: 'context.function != ""'
```

## Renderer Types

### Text Renderer (default)

Simple text-based annotations with optional markdown links:

```yaml
renderers:
  - name: "Wiki Link"
    template: "[http://wiki.example.com/{context.name}](Go to {context.name})"
    if: 'context.name != ""'
```

### Tempo Grafana Renderer

Integration with Grafana Tempo for distributed tracing:

```yaml
renderers:
  - name: "Trace Info"
    type: "tempo_grafana"
    traceql: 'service="myapp" && route="/{context.path}"'
    host: "localhost:3200"
    backlink: "http://localhost:3001/explore?query=${query}"
    if: 'context.path != ""'
```

Shows:
- Number of traces matching the query
- Error counts
- Link to Grafana Explore view

## Requirements

- VS Code 1.85.0 or higher
- Node.js packages for language support (auto-installed):
  - `tree-sitter-typescript`
  - `tree-sitter-javascript`

## Extension Development

### Setup

```bash
cd vscode-extension
npm install
```

### Build

```bash
npm run compile
```

### Run in Development

Press `F5` in VS Code to open a new window with the extension loaded.

### Package

```bash
npm run package
```

## License

MIT
