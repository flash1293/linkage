# CEL String Functions

Linkage extends the Common Expression Language (CEL) with custom string manipulation functions to make it easier to transform file paths and other strings in your mapping rules.

## Available Functions

### `replace(string, search, replacement): string`

Replace the first occurrence of a substring.

**Example:**
```yaml
contextCel: |
  {
    "path": replace(file.path, "src/", "dist/")
  }
```

**Input:** `"src/app/page.tsx"` → **Output:** `"dist/app/page.tsx"`

### `replaceAll(string, search, replacement): string`

Replace all occurrences of a substring.

**Example:**
```yaml
contextCel: |
  {
    "normalized": replaceAll(file.path, "\\", "/")
  }
```

**Input:** `"src\\app\\page.tsx"` → **Output:** `"src/app/page.tsx"`

### `startsWith(string, prefix): bool`

Check if a string starts with a prefix.

**Example:**
```yaml
contextCel: |
  {
    "isSource": startsWith(file.relativePath, "src/")
  }
```

**Input:** `"src/app/page.tsx"` → **Output:** `true`

### `endsWith(string, suffix): bool`

Check if a string ends with a suffix.

**Example:**
```yaml
contextCel: |
  {
    "isTypeScript": endsWith(file.name, ".ts") || endsWith(file.name, ".tsx")
  }
```

**Input:** `"page.tsx"` → **Output:** `true`

### `split(string, delimiter): list`

Split a string into an array by a delimiter.

**Example:**
```yaml
contextCel: |
  {
    "segments": split(file.relativeDir, "/")
  }
```

**Input:** `"src/app/api"` → **Output:** `["src", "app", "api"]`

### `join(list, delimiter): string`

Join an array of strings with a delimiter.

**Example:**
```yaml
contextCel: |
  {
    "path": join(split(file.relativeDir, "/").filter(s, s != "src"), "/")
  }
```

**Input:** `["src", "app", "api"]` → **Output:** `"app/api"`

### `toLowerCase(string): string`

Convert a string to lowercase.

**Example:**
```yaml
contextCel: |
  {
    "normalizedName": toLowerCase(ts.captures["class_name"])
  }
```

**Input:** `"MyComponent"` → **Output:** `"mycomponent"`

### `toUpperCase(string): string`

Convert a string to uppercase.

**Example:**
```yaml
contextCel: |
  {
    "constant": toUpperCase(ts.captures["var_name"])
  }
```

**Input:** `"myVar"` → **Output:** `"MYVAR"`

### `trim(string): string`

Remove whitespace from the beginning and end of a string.

**Example:**
```yaml
contextCel: |
  {
    "cleaned": trim(ts.captures["comment"])
  }
```

**Input:** `"  hello world  "` → **Output:** `"hello world"`

### `substring(string, start): string`
### `substring(string, start, end): string`

Extract a substring from a string.

**Example:**
```yaml
contextCel: |
  {
    "firstThree": substring(file.name, 0, 3),
    "afterPrefix": substring(file.name, 4)
  }
```

**Input:** `"app-page.tsx"`  
→ `firstThree`: `"app"`  
→ `afterPrefix`: `"page.tsx"`

## Real-World Example: Next.js Routes

This example shows how to extract Next.js route paths from the file system structure:

```yaml
mappings:
  - name: "Next.js API Routes"
    fileGlob: "**/app/**/route.{ts,tsx,js,jsx}"
    tsQuery: |
      (export_statement
        declaration: (function_declaration
          name: (identifier) @http_method
        )
      )
    contextCel: |
      {
        "method": ts.captures["http_method"],
        "path": "/" + replaceAll(replaceAll(file.relativeDir, "src/app/", ""), "app/", ""),
        "file": file.relativePath,
        "type": "api_route"
      }
```

**File:** `src/app/[flohmarkt]/flyer.jpg/route.ts`  
**Function:** `export async function GET(...)`  
**Result:**
```json
{
  "method": "GET",
  "path": "/[flohmarkt]/flyer.jpg",
  "file": "src/app/[flohmarkt]/flyer.jpg/route.ts",
  "type": "api_route"
}
```

## Combining Functions

You can chain multiple string functions together:

```yaml
contextCel: |
  {
    "normalizedPath": toLowerCase(
      replaceAll(
        replaceAll(file.relativePath, "src/", ""),
        "\\",
        "/"
      )
    )
  }
```

## Tips & Best Practices

1. **Use `replaceAll` for path normalization** - Replace all occurrences when cleaning paths
2. **Combine with conditionals** - Use with ternary operators for flexible logic
3. **Test incrementally** - Start with simple transformations and build up
4. **Use relative paths** - `file.relativePath` and `file.relativeDir` are relative to `--base-dir`

## Available Context Variables

When using string functions, you have access to these context variables:

### `ts.captures[...]`
Tree-sitter query captures (strings)

### `file.path`
Absolute file path

### `file.name`
File name (e.g., `"page.tsx"`)

### `file.dir`
Absolute directory path

### `file.relativePath`
Path relative to `--base-dir`

### `file.relativeDir`
Directory relative to `--base-dir`

## See Also

- [CEL Language Spec](https://github.com/google/cel-spec)
- [Next.js Routes Example](../examples/nextjs-routes.yaml)
- [CLI Usage Guide](../examples/CLI_USAGE.md)
