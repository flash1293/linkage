import { MappingIndex, MappingEntry } from './types';

/**
 * In-memory implementation of the mapping index
 */
export class InMemoryMappingIndex implements MappingIndex {
  public entries: MappingEntry[] = [];

  /**
   * Find all entries for a given file
   */
  findByFile(filePath: string): MappingEntry[] {
    return this.entries.filter((entry) => entry.location.path === filePath);
  }

  /**
   * Find all entries for a specific file location
   */
  findByLocation(filePath: string, line: number): MappingEntry[] {
    return this.entries.filter(
      (entry) =>
        entry.location.path === filePath &&
        entry.location.line <= line &&
        (!entry.location.endLine || entry.location.endLine >= line)
    );
  }

  /**
   * Find all entries that match a context query
   * @param query A partial context object to match against
   */
  findByContext(query: Record<string, any>): MappingEntry[] {
    return this.entries.filter((entry) => {
      return Object.entries(query).every(([key, value]) => {
        return entry.context[key] === value;
      });
    });
  }

  /**
   * Find all entries for a specific rule
   */
  findByRule(ruleName: string): MappingEntry[] {
    return this.entries.filter((entry) => entry.ruleName === ruleName);
  }

  /**
   * Add a new mapping entry
   */
  addEntry(entry: MappingEntry): void {
    this.entries.push(entry);
  }

  /**
   * Clear all entries
   */
  clear(): void {
    this.entries = [];
  }

  /**
   * Get the total number of entries
   */
  size(): number {
    return this.entries.length;
  }

  /**
   * Get all unique file paths in the index
   */
  getFiles(): string[] {
    const files = new Set<string>();
    for (const entry of this.entries) {
      files.add(entry.location.path);
    }
    return Array.from(files);
  }

  /**
   * Get all unique rule names in the index
   */
  getRules(): string[] {
    const rules = new Set<string>();
    for (const entry of this.entries) {
      rules.add(entry.ruleName);
    }
    return Array.from(rules);
  }

  /**
   * Export entries to JSON
   */
  toJSON(): string {
    return JSON.stringify(this.entries, null, 2);
  }

  /**
   * Import entries from JSON
   */
  fromJSON(json: string): void {
    const entries = JSON.parse(json);
    if (!Array.isArray(entries)) {
      throw new Error('Invalid JSON: expected an array of entries');
    }
    this.entries = entries;
  }
}
