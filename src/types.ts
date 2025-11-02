/**
 * A mapping rule that defines how to find code patterns and map them to context objects
 */
export interface MappingRule {
  /** Human-readable name for this mapping rule */
  name: string;
  
  /** Glob pattern to match files (e.g., double-star-slash-star.go, src-slash-double-star-slash-star.ts) */
  fileGlob: string;
  
  /** Tree-sitter query to find code patterns */
  tsQuery: string;
  
  /** CEL expression to transform captures into a context object */
  contextCel: string;
}

/**
 * Configuration containing multiple mapping rules
 */
export interface MappingConfig {
  mappings: MappingRule[];
}

/**
 * A location in a file
 */
export interface FileLocation {
  /** Absolute or relative path to the file */
  path: string;
  
  /** Line number (1-indexed) */
  line: number;
  
  /** Column number (0-indexed) */
  column: number;
  
  /** End line number (1-indexed) */
  endLine?: number;
  
  /** End column number (0-indexed) */
  endColumn?: number;
}

/**
 * A mapping entry that connects a file location with a context object
 */
export interface MappingEntry {
  /** The mapping rule that produced this entry */
  ruleName: string;
  
  /** Location in the source code */
  location: FileLocation;
  
  /** The context object produced by the CEL expression */
  context: Record<string, any>;
}

/**
 * The mapping index stores all mapping entries and provides bidirectional lookup
 */
export interface MappingIndex {
  /** All mapping entries */
  entries: MappingEntry[];
  
  /**
   * Find all entries for a given file
   */
  findByFile(filePath: string): MappingEntry[];
  
  /**
   * Find all entries for a specific file location
   */
  findByLocation(filePath: string, line: number): MappingEntry[];
  
  /**
   * Find all entries that match a context query
   * @param query A partial context object to match against
   */
  findByContext(query: Record<string, any>): MappingEntry[];
  
  /**
   * Find all entries for a specific rule
   */
  findByRule(ruleName: string): MappingEntry[];
  
  /**
   * Add a new mapping entry
   */
  addEntry(entry: MappingEntry): void;
  
  /**
   * Clear all entries
   */
  clear(): void;
}

/**
 * Tree-sitter capture from a query match
 */
export interface TreeSitterCapture {
  name: string;
  text: string;
  startPosition: { row: number; column: number };
  endPosition: { row: number; column: number };
}

/**
 * Result of applying a tree-sitter query to a file
 */
export interface QueryMatch {
  /** The file path */
  filePath: string;
  
  /** Captures from the query */
  captures: Record<string, TreeSitterCapture>;
  
  /** The primary location (usually the first capture or root node) */
  location: FileLocation;
}

/**
 * Options for applying mapping rules
 */
export interface ApplyMappingOptions {
  /** Base directory to resolve file globs from (defaults to cwd) */
  baseDir?: string;
  
  /** Whether to follow symbolic links (default: true) */
  followSymlinks?: boolean;
  
  /** Maximum number of files to process (for testing/debugging) */
  maxFiles?: number;
  
  /** Optional function to filter files beyond the glob */
  fileFilter?: (filePath: string) => boolean;
  
  /** Optional progress callback */
  onProgress?: (processed: number, total: number) => void;
}
