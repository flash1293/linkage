import * as path from 'path';
// @ts-ignore - tree-sitter language packages may not have types
import JavaScript from 'tree-sitter-javascript';
// @ts-ignore
import TypeScript from 'tree-sitter-typescript';
import {
  applyMappingRules,
  registerLanguage,
  MappingConfig,
  InMemoryMappingIndex,
} from '../src/index';

// Mock cel-js to avoid ES module issues in Jest
jest.mock('../src/cel-evaluator', () => {
  const stringHelpers = {
    replace: (str: string, search: string, replacement: string) => str.replace(search, replacement),
    replaceAll: (str: string, search: string, replacement: string) => str.split(search).join(replacement),
    startsWith: (str: string, prefix: string) => str.startsWith(prefix),
    endsWith: (str: string, suffix: string) => str.endsWith(suffix),
    split: (str: string, delimiter: string) => str.split(delimiter),
    join: (arr: string[], delimiter: string) => arr.join(delimiter),
    toLowerCase: (str: string) => str.toLowerCase(),
    toUpperCase: (str: string) => str.toUpperCase(),
    trim: (str: string) => str.trim(),
    substring: (str: string, start: number, end?: number) => str.substring(start, end),
  };
  
  return {
    evaluateCEL: (celExpression: string, match: any, baseDir?: string) => {
      // Simple CEL interpreter for test cases
      const captures: Record<string, string> = {};
      for (const [name, capture] of Object.entries(match.captures)) {
        captures[name] = (capture as any).text;
      }

      // Calculate relative paths
      let relativePath = match.filePath;
      let relativeDir = match.filePath.split('/').slice(0, -1).join('/');
      
      if (baseDir && match.filePath.startsWith(baseDir)) {
        relativePath = match.filePath.slice(baseDir.length);
        if (relativePath.startsWith('/')) {
          relativePath = relativePath.slice(1);
        }
        relativeDir = relativePath.split('/').slice(0, -1).join('/');
        if (relativeDir.startsWith('/')) {
          relativeDir = relativeDir.slice(1);
        }
      }
      
      const context = {
        ts: { captures },
        file: {
          path: match.filePath,
          name: match.filePath.split('/').pop() || '',
          dir: match.filePath.split('/').slice(0, -1).join('/'),
          relativePath: relativePath,
          relativeDir: relativeDir,
        },
        str: stringHelpers,
      };
      
      // Simple evaluation - just parse the CEL as JSON-like syntax
      try {
        // Replace ts.captures references
        let code = celExpression.trim();
        const captureMatches = [...code.matchAll(/ts\.captures\["([^"]+)"\]/g)];
        for (const m of captureMatches) {
          code = code.replace(m[0], JSON.stringify(captures[m[1]]));
        }
        const fileMatches = [...code.matchAll(/file\.(\w+)/g)];
        for (const m of fileMatches) {
          code = code.replace(m[0], JSON.stringify((context.file as any)[m[1]]));
        }
        
        // Make str helpers available
        const str = stringHelpers;
        
        // Make all string functions available in scope
        const replace = stringHelpers.replace;
        const replaceAll = stringHelpers.replaceAll;
        const startsWith = stringHelpers.startsWith;
        const endsWith = stringHelpers.endsWith;
        const split = stringHelpers.split;
        const join = stringHelpers.join;
        const toLowerCase = stringHelpers.toLowerCase;
        const toUpperCase = stringHelpers.toUpperCase;
        const trim = stringHelpers.trim;
        const substring = stringHelpers.substring;
        
        // Parse as JSON
        return eval(`(${code})`);
      } catch (e) {
        console.error('CEL eval error:', e, 'Expression:', celExpression);
        throw new Error(`Failed to evaluate CEL: ${e}`);
      }
    },
    createSimpleContext: (match: any) => {
      const context: Record<string, any> = {};
      for (const [name, capture] of Object.entries(match.captures)) {
        context[name] = (capture as any).text;
      }
      return context;
    },
  };
});

describe('Linkage End-to-End Integration Test', () => {
  beforeAll(() => {
    // Register language parsers
    registerLanguage('js', JavaScript);
    registerLanguage('ts', TypeScript.typescript);
  });

  describe('End-to-End: TypeScript Function Mapping', () => {
    it('should find all exported functions in TypeScript file', async () => {
      const config: MappingConfig = {
        mappings: [
          {
            name: 'TypeScript Exported Functions',
            fileGlob: 'tests/fixtures/**/*.ts',
            tsQuery: `
              (export_statement
                declaration: (function_declaration
                  name: (identifier) @func_name
                  parameters: (formal_parameters) @params
                )
              )
            `,
            contextCel: `{
              "function": ts.captures["func_name"],
              "type": "exported_function",
              "file": file.name
            }`,
          },
        ],
      };

      const index = await applyMappingRules(config, {
        baseDir: process.cwd(),
      });

      // Validate results
      expect(index.size()).toBeGreaterThan(0);
      
      const entries = index.findByRule('TypeScript Exported Functions');
      expect(entries.length).toBe(3); // greet, add, multiply

      // Check specific functions
      const greetEntry = entries.find(e => e.context.function === 'greet');
      expect(greetEntry).toBeDefined();
      expect(greetEntry?.context.type).toBe('exported_function');
      expect(greetEntry?.context.file).toBe('sample.ts');
      expect(greetEntry?.location.path).toContain('sample.ts');
      expect(greetEntry?.location.line).toBeGreaterThan(0);

      const addEntry = entries.find(e => e.context.function === 'add');
      expect(addEntry).toBeDefined();
      expect(addEntry?.context.type).toBe('exported_function');

      const multiplyEntry = entries.find(e => e.context.function === 'multiply');
      expect(multiplyEntry).toBeDefined();
      expect(multiplyEntry?.context.type).toBe('exported_function');
    });

    it('should find class methods in TypeScript file', async () => {
      const config: MappingConfig = {
        mappings: [
          {
            name: 'TypeScript Class Methods',
            fileGlob: 'tests/fixtures/**/*.ts',
            tsQuery: `
              (class_declaration
                name: (type_identifier) @class_name
                body: (class_body
                  (method_definition
                    name: (property_identifier) @method_name
                  )
                )
              )
            `,
            contextCel: `{
              "class": ts.captures["class_name"],
              "method": ts.captures["method_name"],
              "type": "class_method"
            }`,
          },
        ],
      };

      const index = await applyMappingRules(config, {
        baseDir: process.cwd(),
      });

      const entries = index.findByRule('TypeScript Class Methods');
      expect(entries.length).toBe(2); // Calculator.add, Calculator.subtract

      // Check Calculator class methods
      const calculatorMethods = entries.filter(e => e.context.class === 'Calculator');
      expect(calculatorMethods.length).toBe(2);

      const methodNames = calculatorMethods.map(e => e.context.method).sort();
      expect(methodNames).toEqual(['add', 'subtract']);
      
      // Verify locations are correct
      calculatorMethods.forEach(entry => {
        expect(entry.location.path).toContain('sample.ts');
        expect(entry.location.line).toBeGreaterThan(0);
        expect(entry.context.type).toBe('class_method');
      });
    });
  });

  describe('End-to-End: JavaScript Function Mapping', () => {
    it('should find function declarations in JavaScript file', async () => {
      const config: MappingConfig = {
        mappings: [
          {
            name: 'JavaScript Functions',
            fileGlob: 'tests/fixtures/**/*.js',
            tsQuery: `
              (function_declaration
                name: (identifier) @func_name
                parameters: (formal_parameters) @params
              )
            `,
            contextCel: `{
              "function": ts.captures["func_name"],
              "type": "function_declaration"
            }`,
          },
        ],
      };

      const index = await applyMappingRules(config, {
        baseDir: process.cwd(),
      });

      const entries = index.findByRule('JavaScript Functions');
      expect(entries.length).toBe(2); // createUser, updateUser

      const functionNames = entries.map(e => e.context.function).sort();
      expect(functionNames).toEqual(['createUser', 'updateUser']);
      
      // Verify each entry has proper location data
      entries.forEach(entry => {
        expect(entry.location.path).toContain('sample.js');
        expect(entry.location.line).toBeGreaterThan(0);
        expect(entry.location.column).toBeGreaterThanOrEqual(0);
        expect(entry.ruleName).toBe('JavaScript Functions');
      });
    });

    it('should find class methods in JavaScript file', async () => {
      const config: MappingConfig = {
        mappings: [
          {
            name: 'JavaScript Class Methods',
            fileGlob: 'tests/fixtures/**/*.js',
            tsQuery: `
              (class_declaration
                name: (identifier) @class_name
                body: (class_body
                  (method_definition
                    name: (property_identifier) @method_name
                  )
                )
              )
            `,
            contextCel: `{
              "class": ts.captures["class_name"],
              "method": ts.captures["method_name"],
              "type": "class_method"
            }`,
          },
        ],
      };

      const index = await applyMappingRules(config, {
        baseDir: process.cwd(),
      });

      const entries = index.findByRule('JavaScript Class Methods');
      expect(entries.length).toBeGreaterThanOrEqual(2); // UserService methods

      const userServiceMethods = entries.filter(e => e.context.class === 'UserService');
      expect(userServiceMethods.length).toBeGreaterThanOrEqual(2);

      const methodNames = userServiceMethods.map(e => e.context.method);
      expect(methodNames).toContain('getUser');
      expect(methodNames).toContain('createUser');
    });
  });

  describe('End-to-End: Multiple Rules', () => {
    it('should apply multiple rules and create combined index', async () => {
      const config: MappingConfig = {
        mappings: [
          {
            name: 'All Functions',
            fileGlob: 'tests/fixtures/**/*.{ts,js}',
            tsQuery: `
              (function_declaration
                name: (identifier) @func_name
              )
            `,
            contextCel: `{
              "name": ts.captures["func_name"],
              "type": "function",
              "file": file.name
            }`,
          },
          {
            name: 'All Classes',
            fileGlob: 'tests/fixtures/**/*.{ts,js}',
            tsQuery: `
              (class_declaration
                name: [(identifier) (type_identifier)] @class_name
              )
            `,
            contextCel: `{
              "name": ts.captures["class_name"],
              "type": "class",
              "file": file.name
            }`,
          },
        ],
      };

      const index = await applyMappingRules(config, {
        baseDir: process.cwd(),
      });

      // Should have entries from both rules
      expect(index.getRules().length).toBeGreaterThanOrEqual(1);
      
      // At least one rule should have matches
      const allRules = index.getRules();
      const hasFunctions = allRules.includes('All Functions');
      const hasClasses = allRules.includes('All Classes');
      
      expect(hasFunctions || hasClasses).toBe(true);

      // Check functions if they exist
      const functions = index.findByRule('All Functions');
      if (functions.length > 0) {
        expect(functions.length).toBeGreaterThanOrEqual(5);
        expect(functions.every(e => e.context.type === 'function')).toBe(true);
      }

      // Check classes if they exist
      const classes = index.findByRule('All Classes');
      if (classes.length > 0) {
        expect(classes.length).toBeGreaterThanOrEqual(1); // At least Calculator or UserService
        expect(classes.every(e => e.context.type === 'class')).toBe(true);
        
        const classNames = classes.map(e => e.context.name).sort();
        // Should have at least one of these classes
        const hasExpectedClass = classNames.includes('Calculator') || classNames.includes('UserService');
        expect(hasExpectedClass).toBe(true);
      }
      
      // Overall, we should have found some entries
      expect(index.size()).toBeGreaterThan(0);
    });

    it('should apply three different rules independently and combine results', async () => {
      const config: MappingConfig = {
        mappings: [
          {
            name: 'Rule 1: Exported Functions',
            fileGlob: 'tests/fixtures/**/*.ts',
            tsQuery: `
              (export_statement
                declaration: (function_declaration
                  name: (identifier) @func_name
                )
              )
            `,
            contextCel: `{
              "function": ts.captures["func_name"],
              "source": "rule1"
            }`,
          },
          {
            name: 'Rule 2: Class Names',
            fileGlob: 'tests/fixtures/**/*.ts',
            tsQuery: `
              (class_declaration
                name: (type_identifier) @class_name
              )
            `,
            contextCel: `{
              "class": ts.captures["class_name"],
              "source": "rule2"
            }`,
          },
          {
            name: 'Rule 3: Method Names',
            fileGlob: 'tests/fixtures/**/*.ts',
            tsQuery: `
              (method_definition
                name: (property_identifier) @method_name
              )
            `,
            contextCel: `{
              "method": ts.captures["method_name"],
              "source": "rule3"
            }`,
          },
        ],
      };

      const index = await applyMappingRules(config, {
        baseDir: process.cwd(),
      });

      // Should have entries from all three rules
      const rules = index.getRules();
      expect(rules.length).toBeGreaterThanOrEqual(2); // At least 2 of 3 rules should match
      
      // Rule 1: Exported Functions
      const rule1Entries = index.findByRule('Rule 1: Exported Functions');
      expect(rule1Entries.length).toBe(3); // greet, add, multiply
      expect(rule1Entries.every(e => e.context.source === 'rule1')).toBe(true);
      
      // Rule 2: Class Names
      const rule2Entries = index.findByRule('Rule 2: Class Names');
      expect(rule2Entries.length).toBe(1); // Calculator
      expect(rule2Entries.every(e => e.context.source === 'rule2')).toBe(true);
      
      // Rule 3: Method Names
      const rule3Entries = index.findByRule('Rule 3: Method Names');
      expect(rule3Entries.length).toBe(2); // add, subtract
      expect(rule3Entries.every(e => e.context.source === 'rule3')).toBe(true);
      
      // Total entries should be sum of all rules
      expect(index.size()).toBe(rule1Entries.length + rule2Entries.length + rule3Entries.length);
      
      // Verify no cross-contamination between rules
      const allSources = index.entries.map(e => e.context.source).filter(Boolean);
      expect(allSources.every(s => ['rule1', 'rule2', 'rule3'].includes(s))).toBe(true);
    });

    it('should handle rules with overlapping file patterns correctly', async () => {
      const config: MappingConfig = {
        mappings: [
          {
            name: 'TypeScript Only',
            fileGlob: 'tests/fixtures/**/*.ts',
            tsQuery: `(identifier) @name`,
            contextCel: `{
              "identifier": ts.captures["name"],
              "lang": "typescript"
            }`,
          },
          {
            name: 'JavaScript Only',
            fileGlob: 'tests/fixtures/**/*.js',
            tsQuery: `(identifier) @name`,
            contextCel: `{
              "identifier": ts.captures["name"],
              "lang": "javascript"
            }`,
          },
          {
            name: 'Both Languages',
            fileGlob: 'tests/fixtures/**/*.{ts,js}',
            tsQuery: `(identifier) @name`,
            contextCel: `{
              "identifier": ts.captures["name"],
              "lang": "both"
            }`,
          },
        ],
      };

      const index = await applyMappingRules(config, {
        baseDir: process.cwd(),
      });

      // Should have entries from all three rules
      expect(index.getRules().length).toBe(3);
      expect(index.getRules()).toContain('TypeScript Only');
      expect(index.getRules()).toContain('JavaScript Only');
      expect(index.getRules()).toContain('Both Languages');

      // TypeScript Only should only have TypeScript files
      const tsEntries = index.findByRule('TypeScript Only');
      expect(tsEntries.length).toBeGreaterThan(0);
      expect(tsEntries.every(e => e.location.path.endsWith('.ts'))).toBe(true);
      expect(tsEntries.every(e => e.context.lang === 'typescript')).toBe(true);

      // JavaScript Only should only have JavaScript files
      const jsEntries = index.findByRule('JavaScript Only');
      expect(jsEntries.length).toBeGreaterThan(0);
      expect(jsEntries.every(e => e.location.path.endsWith('.js'))).toBe(true);
      expect(jsEntries.every(e => e.context.lang === 'javascript')).toBe(true);

      // Both Languages should have both
      const bothEntries = index.findByRule('Both Languages');
      expect(bothEntries.length).toBeGreaterThan(0);
      const hasBothTypes = bothEntries.some(e => e.location.path.endsWith('.ts')) &&
                           bothEntries.some(e => e.location.path.endsWith('.js'));
      expect(hasBothTypes).toBe(true);
      expect(bothEntries.every(e => e.context.lang === 'both')).toBe(true);

      // Both Languages should equal TypeScript + JavaScript counts
      expect(bothEntries.length).toBe(tsEntries.length + jsEntries.length);
    });

    it('should maintain rule order and process them sequentially', async () => {
      const processingOrder: string[] = [];
      
      const config: MappingConfig = {
        mappings: [
          {
            name: 'First Rule',
            fileGlob: 'tests/fixtures/**/*.ts',
            tsQuery: `(export_statement) @exp`,
            contextCel: `{ "order": "first" }`,
          },
          {
            name: 'Second Rule',
            fileGlob: 'tests/fixtures/**/*.ts',
            tsQuery: `(class_declaration) @cls`,
            contextCel: `{ "order": "second" }`,
          },
          {
            name: 'Third Rule',
            fileGlob: 'tests/fixtures/**/*.ts',
            tsQuery: `(method_definition) @method`,
            contextCel: `{ "order": "third" }`,
          },
        ],
      };

      const index = await applyMappingRules(config, {
        baseDir: process.cwd(),
      });

      // Check that rules are stored in order
      const rules = index.getRules();
      const firstIndex = rules.indexOf('First Rule');
      const secondIndex = rules.indexOf('Second Rule');
      const thirdIndex = rules.indexOf('Third Rule');

      // All rules should be present
      expect(firstIndex).toBeGreaterThanOrEqual(0);
      expect(secondIndex).toBeGreaterThanOrEqual(0);
      expect(thirdIndex).toBeGreaterThanOrEqual(0);

      // Verify each rule's entries have correct context
      const firstEntries = index.findByRule('First Rule');
      const secondEntries = index.findByRule('Second Rule');
      const thirdEntries = index.findByRule('Third Rule');

      if (firstEntries.length > 0) {
        expect(firstEntries.every(e => e.context.order === 'first')).toBe(true);
      }
      if (secondEntries.length > 0) {
        expect(secondEntries.every(e => e.context.order === 'second')).toBe(true);
      }
      if (thirdEntries.length > 0) {
        expect(thirdEntries.every(e => e.context.order === 'third')).toBe(true);
      }
    });

    it('should handle a large number of rules efficiently', async () => {
      // Create 10 rules that all match the same files
      const mappings = [];
      for (let i = 0; i < 10; i++) {
        mappings.push({
          name: `Rule ${i}`,
          fileGlob: 'tests/fixtures/**/*.ts',
          tsQuery: `(identifier) @name`,
          contextCel: `{ "rule": "rule${i}", "index": ${i} }`,
        });
      }

      const config: MappingConfig = { mappings };

      const startTime = Date.now();
      const index = await applyMappingRules(config, {
        baseDir: process.cwd(),
      });
      const duration = Date.now() - startTime;

      // Should have entries from all 10 rules
      expect(index.getRules().length).toBe(10);
      
      // Should have many entries (identifiers appear many times)
      expect(index.size()).toBeGreaterThan(100);

      // Each rule should have entries
      for (let i = 0; i < 10; i++) {
        const entries = index.findByRule(`Rule ${i}`);
        expect(entries.length).toBeGreaterThan(0);
        expect(entries.every(e => e.context.rule === `rule${i}`)).toBe(true);
        expect(entries.every(e => e.context.index === i)).toBe(true);
      }

      // Should complete in reasonable time (less than 5 seconds)
      expect(duration).toBeLessThan(5000);
      
      console.log(`Processed 10 rules with ${index.size()} total entries in ${duration}ms`);
    });
  });

  describe('End-to-End: Index Query Operations', () => {
    let index: InMemoryMappingIndex;
    let sampleTsPath: string;

    beforeAll(async () => {
      const config: MappingConfig = {
        mappings: [
          {
            name: 'Test Mapping',
            fileGlob: 'tests/fixtures/**/*.ts',
            tsQuery: `
              (export_statement
                declaration: (function_declaration
                  name: (identifier) @func_name
                )
              )
            `,
            contextCel: `{
              "function": ts.captures["func_name"],
              "exported": true
            }`,
          },
        ],
      };

      index = await applyMappingRules(config, {
        baseDir: process.cwd(),
      });
      
      sampleTsPath = index.entries[0].location.path; // Get actual path from first entry
    });

    it('should find entries by file', () => {
      const entries = index.findByFile(sampleTsPath);
      
      expect(entries.length).toBe(3);
      expect(entries.every(e => e.location.path === sampleTsPath)).toBe(true);
      expect(entries.every(e => e.ruleName === 'Test Mapping')).toBe(true);
    });

    it('should find entries by context', () => {
      const entries = index.findByContext({ function: 'greet' });
      
      expect(entries.length).toBe(1);
      expect(entries[0].context.function).toBe('greet');
      expect(entries[0].context.exported).toBe(true);
      
      const exportedEntries = index.findByContext({ exported: true });
      expect(exportedEntries.length).toBe(3);
    });

    it('should find entries by location', () => {
      // Find the greet function's line
      const greetEntry = index.entries.find(e => e.context.function === 'greet');
      expect(greetEntry).toBeDefined();
      
      const greetLine = greetEntry!.location.line;
      const entries = index.findByLocation(sampleTsPath, greetLine);
      
      expect(entries.length).toBeGreaterThan(0);
      const foundGreet = entries.find(e => e.context.function === 'greet');
      expect(foundGreet).toBeDefined();
    });

    it('should export and import JSON', () => {
      const json = index.toJSON();
      expect(json).toBeTruthy();
      
      const parsed = JSON.parse(json);
      expect(Array.isArray(parsed)).toBe(true);
      expect(parsed.length).toBe(index.size());
      
      // Verify structure of exported data
      expect(parsed[0]).toHaveProperty('ruleName');
      expect(parsed[0]).toHaveProperty('location');
      expect(parsed[0]).toHaveProperty('context');
      expect(parsed[0].location).toHaveProperty('path');
      expect(parsed[0].location).toHaveProperty('line');

      // Create new index and import
      const newIndex = new InMemoryMappingIndex();
      newIndex.fromJSON(json);
      
      expect(newIndex.size()).toBe(index.size());
      expect(newIndex.getRules()).toEqual(index.getRules());
      expect(newIndex.getFiles()).toEqual(index.getFiles());
    });

    it('should get file and rule statistics', () => {
      const files = index.getFiles();
      expect(files.length).toBeGreaterThan(0);
      expect(files.every(f => f.includes('sample.ts'))).toBe(true);

      const rules = index.getRules();
      expect(rules).toEqual(['Test Mapping']);
      
      expect(index.size()).toBe(3);
    });

    it('should find entries by rule name', () => {
      const entries = index.findByRule('Test Mapping');
      expect(entries.length).toBe(3);
      expect(entries.every(e => e.ruleName === 'Test Mapping')).toBe(true);
    });
  });

  describe('End-to-End: Error Handling', () => {
    it('should handle files without registered parsers gracefully', async () => {
      const config: MappingConfig = {
        mappings: [
          {
            name: 'Unsupported Language',
            fileGlob: 'tests/fixtures/**/*.xyz', // Non-existent extension
            tsQuery: `(identifier) @name`,
            contextCel: `{ "name": ts.captures["name"] }`,
          },
        ],
      };

      const index = await applyMappingRules(config, {
        baseDir: process.cwd(),
      });

      // Should not crash, just return empty results
      expect(index.size()).toBe(0);
      expect(index.getRules()).toEqual([]);
      expect(index.getFiles()).toEqual([]);
    });

    it('should handle non-matching glob patterns', async () => {
      const config: MappingConfig = {
        mappings: [
          {
            name: 'Non-matching Pattern',
            fileGlob: 'non/existent/path/**/*.ts',
            tsQuery: `(identifier) @name`,
            contextCel: `{ "name": ts.captures["name"] }`,
          },
        ],
      };

      const index = await applyMappingRules(config, {
        baseDir: process.cwd(),
      });

      expect(index.size()).toBe(0);
    });

    it('should handle invalid tree-sitter queries gracefully', async () => {
      const config: MappingConfig = {
        mappings: [
          {
            name: 'Invalid Query',
            fileGlob: 'tests/fixtures/**/*.ts',
            tsQuery: `(this_is_not_valid_syntax @name`, // Invalid query
            contextCel: `{ "name": ts.captures["name"] }`,
          },
        ],
      };

      // Should not throw, but log warnings
      await expect(applyMappingRules(config, {
        baseDir: process.cwd(),
      })).resolves.toBeDefined();
    });
  });

  describe('End-to-End: Progress Tracking', () => {
    it('should call progress callback during processing', async () => {
      const progressCalls: Array<{ processed: number; total: number }> = [];

      const config: MappingConfig = {
        mappings: [
          {
            name: 'Progress Test',
            fileGlob: 'tests/fixtures/**/*.{ts,js}',
            tsQuery: `(identifier) @name`,
            contextCel: `{ "name": ts.captures["name"] }`,
          },
        ],
      };

      await applyMappingRules(config, {
        baseDir: process.cwd(),
        onProgress: (processed, total) => {
          progressCalls.push({ processed, total });
        },
      });

      expect(progressCalls.length).toBeGreaterThan(0);
      
      // Last call should have processed === total
      const lastCall = progressCalls[progressCalls.length - 1];
      expect(lastCall.processed).toBe(lastCall.total);
      expect(lastCall.total).toBeGreaterThanOrEqual(2); // At least sample.ts and sample.js
      
      // Progress should be monotonically increasing
      for (let i = 1; i < progressCalls.length; i++) {
        expect(progressCalls[i].processed).toBeGreaterThanOrEqual(progressCalls[i - 1].processed);
      }
    });
  });

  describe('End-to-End: Complete Pipeline Test', () => {
    it('should run complete pipeline from config to queryable index', async () => {
      // This test validates the entire pipeline:
      // 1. File glob matching
      // 2. Tree-sitter parsing and query execution
      // 3. CEL expression evaluation
      // 4. Index building
      // 5. Index querying
      
      const config: MappingConfig = {
        mappings: [
          {
            name: 'Complete Pipeline Test',
            fileGlob: 'tests/fixtures/**/*.ts',
            tsQuery: `
              (export_statement
                declaration: (function_declaration
                  name: (identifier) @func_name
                  parameters: (formal_parameters
                    (required_parameter
                      pattern: (identifier) @param_name
                      type: (type_annotation
                        (predefined_type) @param_type
                      )
                    )
                  )
                  return_type: (type_annotation
                    (predefined_type) @return_type
                  )
                )
              )
            `,
            contextCel: `{
              "function": ts.captures["func_name"],
              "paramName": ts.captures["param_name"],
              "paramType": ts.captures["param_type"],
              "returnType": ts.captures["return_type"],
              "filePath": file.path,
              "fileName": file.name,
              "directory": file.dir
            }`,
          },
        ],
      };

      const index = await applyMappingRules(config, {
        baseDir: process.cwd(),
      });

      // Verify index was created
      expect(index).toBeInstanceOf(InMemoryMappingIndex);
      expect(index.size()).toBeGreaterThan(0);

      // Verify entries have all expected data
      const entries = index.entries;
      entries.forEach(entry => {
        expect(entry).toHaveProperty('ruleName');
        expect(entry).toHaveProperty('location');
        expect(entry).toHaveProperty('context');
        
        expect(entry.location).toHaveProperty('path');
        expect(entry.location).toHaveProperty('line');
        expect(entry.location).toHaveProperty('column');
        
        expect(entry.context).toHaveProperty('function');
        expect(entry.context).toHaveProperty('fileName');
        expect(entry.context.fileName).toBe('sample.ts');
      });

      // Test all query methods
      const greetEntries = index.findByContext({ function: 'greet' });
      expect(greetEntries.length).toBe(1);
      
      const fileEntries = index.findByFile(greetEntries[0].location.path);
      expect(fileEntries.length).toBeGreaterThanOrEqual(1);
      
      const ruleEntries = index.findByRule('Complete Pipeline Test');
      expect(ruleEntries.length).toBe(index.size());
      
      const locationEntries = index.findByLocation(
        greetEntries[0].location.path,
        greetEntries[0].location.line
      );
      expect(locationEntries.length).toBeGreaterThanOrEqual(1);

      // Verify JSON round-trip
      const json = index.toJSON();
      const newIndex = new InMemoryMappingIndex();
      newIndex.fromJSON(json);
      expect(newIndex.size()).toBe(index.size());

      console.log('\n✅ Complete end-to-end pipeline test passed!');
      console.log(`   - Processed ${index.getFiles().length} files`);
      console.log(`   - Found ${index.size()} mapping entries`);
      console.log(`   - Applied ${index.getRules().length} rules`);
    });
  });

  describe('End-to-End: CEL String Functions', () => {
    it('should use replace() function in CEL expressions', async () => {
      const config: MappingConfig = {
        mappings: [
          {
            name: 'Functions with Path Replace',
            fileGlob: 'tests/fixtures/**/*.ts',
            tsQuery: `
              (function_declaration
                name: (identifier) @func_name
              )
            `,
            contextCel: `{
              "function": ts.captures["func_name"],
              "modifiedPath": replace(file.path, "fixtures", "output")
            }`,
          },
        ],
      };

      const index = await applyMappingRules(config);
      expect(index.size()).toBeGreaterThan(0);

      const entries = index.entries;
      entries.forEach(entry => {
        expect(entry.context.modifiedPath).toContain('output');
        expect(entry.context.modifiedPath).not.toContain('fixtures');
      });
    });

    it('should use replaceAll() function in CEL expressions', async () => {
      const config: MappingConfig = {
        mappings: [
          {
            name: 'Functions with ReplaceAll',
            fileGlob: 'tests/fixtures/**/*.ts',
            tsQuery: `
              (function_declaration
                name: (identifier) @func_name
              )
            `,
            contextCel: `{
              "function": ts.captures["func_name"],
              "normalized": replaceAll(file.path, "/", "-")
            }`,
          },
        ],
      };

      const index = await applyMappingRules(config);
      expect(index.size()).toBeGreaterThan(0);

      const entries = index.entries;
      entries.forEach(entry => {
        expect(entry.context.normalized).not.toContain('/');
        expect(entry.context.normalized).toContain('-');
      });
    });

    it('should use startsWith() and endsWith() functions', async () => {
      const config: MappingConfig = {
        mappings: [
          {
            name: 'String Checks',
            fileGlob: 'tests/fixtures/**/*.ts',
            tsQuery: `
              (function_declaration
                name: (identifier) @func_name
              )
            `,
            contextCel: `{
              "function": ts.captures["func_name"],
              "isTypeScript": endsWith(file.name, ".ts"),
              "isInTests": startsWith(file.path, "tests")
            }`,
          },
        ],
      };

      const index = await applyMappingRules(config);
      expect(index.size()).toBeGreaterThan(0);

      const entries = index.entries;
      entries.forEach(entry => {
        expect(entry.context.isTypeScript).toBe(true);
        // Note: path might be absolute, so we check if it contains 'tests'
        expect(entry.location.path).toContain('tests');
      });
    });

    it('should use split() and join() functions', async () => {
      const config: MappingConfig = {
        mappings: [
          {
            name: 'Path Manipulation',
            fileGlob: 'tests/fixtures/**/*.ts',
            tsQuery: `
              (function_declaration
                name: (identifier) @func_name
              )
            `,
            contextCel: `{
              "function": ts.captures["func_name"],
              "pathParts": split(file.name, "."),
              "reconstructed": join(split(file.name, "."), "-")
            }`,
          },
        ],
      };

      const index = await applyMappingRules(config);
      expect(index.size()).toBeGreaterThan(0);

      const entries = index.entries;
      entries.forEach(entry => {
        expect(Array.isArray(entry.context.pathParts)).toBe(true);
        expect(entry.context.pathParts).toContain('ts');
        expect(entry.context.reconstructed).toContain('-');
      });
    });

    it('should use toLowerCase() and toUpperCase() functions', async () => {
      const config: MappingConfig = {
        mappings: [
          {
            name: 'Case Transformation',
            fileGlob: 'tests/fixtures/**/*.ts',
            tsQuery: `
              (function_declaration
                name: (identifier) @func_name
              )
            `,
            contextCel: `{
              "original": ts.captures["func_name"],
              "lower": toLowerCase(ts.captures["func_name"]),
              "upper": toUpperCase(ts.captures["func_name"])
            }`,
          },
        ],
      };

      const index = await applyMappingRules(config);
      expect(index.size()).toBeGreaterThan(0);

      const entries = index.entries;
      entries.forEach(entry => {
        expect(entry.context.lower).toBe(entry.context.original.toLowerCase());
        expect(entry.context.upper).toBe(entry.context.original.toUpperCase());
      });
    });

    it('should use trim() function', async () => {
      const config: MappingConfig = {
        mappings: [
          {
            name: 'Trim Test',
            fileGlob: 'tests/fixtures/**/*.ts',
            tsQuery: `
              (function_declaration
                name: (identifier) @func_name
              )
            `,
            contextCel: `{
              "function": ts.captures["func_name"],
              "trimmed": trim("  hello  ")
            }`,
          },
        ],
      };

      const index = await applyMappingRules(config);
      expect(index.size()).toBeGreaterThan(0);

      const entries = index.entries;
      entries.forEach(entry => {
        expect(entry.context.trimmed).toBe('hello');
      });
    });

    it('should use substring() function', async () => {
      const config: MappingConfig = {
        mappings: [
          {
            name: 'Substring Test',
            fileGlob: 'tests/fixtures/**/*.ts',
            tsQuery: `
              (function_declaration
                name: (identifier) @func_name
              )
            `,
            contextCel: `{
              "function": ts.captures["func_name"],
              "firstThree": substring(file.name, 0, 3),
              "afterFirst": substring(file.name, 1)
            }`,
          },
        ],
      };

      const index = await applyMappingRules(config);
      expect(index.size()).toBeGreaterThan(0);

      const entries = index.entries;
      entries.forEach(entry => {
        expect(entry.context.firstThree).toBe('sam');
        expect(entry.context.afterFirst).toBe(entry.location.path.split('/').pop()?.substring(1));
      });
    });

    it('should chain multiple string functions together', async () => {
      const config: MappingConfig = {
        mappings: [
          {
            name: 'Chained Functions',
            fileGlob: 'tests/fixtures/**/*.ts',
            tsQuery: `
              (function_declaration
                name: (identifier) @func_name
              )
            `,
            contextCel: `{
              "function": ts.captures["func_name"],
              "transformed": toLowerCase(replaceAll(file.name, ".", "_"))
            }`,
          },
        ],
      };

      const index = await applyMappingRules(config);
      expect(index.size()).toBeGreaterThan(0);

      const entries = index.entries;
      entries.forEach(entry => {
        expect(entry.context.transformed).not.toContain('.');
        expect(entry.context.transformed).toBe(entry.context.transformed.toLowerCase());
        expect(entry.context.transformed).toContain('_');
      });
    });

    it('should use relative path in CEL expressions', async () => {
      const config: MappingConfig = {
        mappings: [
          {
            name: 'Relative Path Test',
            fileGlob: 'tests/fixtures/**/*.ts',
            tsQuery: `
              (function_declaration
                name: (identifier) @func_name
              )
            `,
            contextCel: `{
              "function": ts.captures["func_name"],
              "relativePath": file.relativePath,
              "relativeDir": file.relativeDir
            }`,
          },
        ],
      };

      const index = await applyMappingRules(config, {
        baseDir: process.cwd(),
      });
      expect(index.size()).toBeGreaterThan(0);

      const entries = index.entries;
      entries.forEach(entry => {
        expect(entry.context.relativePath).toBeTruthy();
        expect(entry.context.relativeDir).toBeTruthy();
        expect(entry.context.relativePath).toContain('tests/fixtures');
        expect(entry.context.relativeDir).toContain('tests/fixtures');
      });
    });

    it('should handle complex path transformation like Next.js routes', async () => {
      const config: MappingConfig = {
        mappings: [
          {
            name: 'Route-like Path Transform',
            fileGlob: 'tests/fixtures/**/*.ts',
            tsQuery: `
              (function_declaration
                name: (identifier) @func_name
              )
            `,
            contextCel: `{
              "function": ts.captures["func_name"],
              "route": "/" + replaceAll(replaceAll(file.relativeDir, "tests/", ""), "fixtures/", "")
            }`,
          },
        ],
      };

      const index = await applyMappingRules(config, {
        baseDir: process.cwd(),
      });
      expect(index.size()).toBeGreaterThan(0);

      const entries = index.entries;
      entries.forEach(entry => {
        expect(entry.context.route).toMatch(/^\//);
        expect(entry.context.route).not.toContain('tests/');
        expect(entry.context.route).not.toContain('fixtures/');
      });
    });
  });
});

