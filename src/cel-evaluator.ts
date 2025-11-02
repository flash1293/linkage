import { Environment } from '@marcbachmann/cel-js';
import { QueryMatch } from './types';

/**
 * Create a CEL environment with custom string functions
 */
function createCELEnvironment(): Environment {
  const env = new Environment({ unlistedVariablesAreDyn: true });
  
  // Register string manipulation functions
  env.registerFunction('replace(string, string, string): string', 
    (str: string, search: string, replacement: string) => str.replace(search, replacement)
  );
  
  env.registerFunction('replaceAll(string, string, string): string',
    (str: string, search: string, replacement: string) => str.split(search).join(replacement)
  );
  
  env.registerFunction('startsWith(string, string): bool',
    (str: string, prefix: string) => str.startsWith(prefix)
  );
  
  env.registerFunction('endsWith(string, string): bool',
    (str: string, suffix: string) => str.endsWith(suffix)
  );
  
  env.registerFunction('split(string, string): list',
    (str: string, delimiter: string) => str.split(delimiter)
  );
  
  env.registerFunction('join(list, string): string',
    (arr: string[], delimiter: string) => arr.join(delimiter)
  );
  
  env.registerFunction('toLowerCase(string): string',
    (str: string) => str.toLowerCase()
  );
  
  env.registerFunction('toUpperCase(string): string',
    (str: string) => str.toUpperCase()
  );
  
  env.registerFunction('trim(string): string',
    (str: string) => str.trim()
  );
  
  env.registerFunction('substring(string, int): string',
    (str: string, start: bigint) => str.substring(Number(start))
  );
  
  env.registerFunction('substring(string, int, int): string',
    (str: string, start: bigint, end: bigint) => str.substring(Number(start), Number(end))
  );
  
  return env;
}

// Reuse the environment for better performance
const celEnv = createCELEnvironment();

/**
 * Evaluate a CEL expression with the given context
 * @param celExpression CEL expression string
 * @param match Query match containing captures and file info
 * @param baseDir Base directory for relative paths (optional)
 * @returns The evaluated context object
 */
export function evaluateCEL(
  celExpression: string,
  match: QueryMatch,
  baseDir?: string
): Record<string, any> {
  try {
    // Build the context object
    const captures: Record<string, string> = {};
    
    for (const [name, capture] of Object.entries(match.captures)) {
      captures[name] = capture.text;
    }

    // Calculate relative paths
    let relativePath = match.filePath;
    let relativeDir = match.filePath.split('/').slice(0, -1).join('/');
    
    if (baseDir) {
      // Remove baseDir prefix if present
      if (match.filePath.startsWith(baseDir)) {
        relativePath = match.filePath.slice(baseDir.length);
        if (relativePath.startsWith('/')) {
          relativePath = relativePath.slice(1);
        }
        relativeDir = relativePath.split('/').slice(0, -1).join('/');
        if (relativeDir.startsWith('/')) {
          relativeDir = relativeDir.slice(1);
        }
      }
    }
    
    const context: Record<string, unknown> = {
      ts: {
        captures,
      },
      file: {
        path: match.filePath,
        name: match.filePath.split('/').pop() || '',
        dir: match.filePath.split('/').slice(0, -1).join('/'),
        relativePath: relativePath,
        relativeDir: relativeDir,
      },
    };

    // Evaluate using the CEL environment
    const result = celEnv.evaluate(celExpression, context);
    
    // Ensure result is an object
    if (typeof result !== 'object' || result === null) {
      throw new Error(`CEL expression must evaluate to an object, got: ${typeof result}`);
    }
    
    return result as Record<string, any>;
  } catch (error) {
    throw new Error(
      `Failed to evaluate CEL expression: ${error instanceof Error ? error.message : String(error)}`
    );
  }
}

/**
 * Simple helper to evaluate a CEL expression that just returns the captures
 * This is useful for testing or simple mappings
 */
export function createSimpleContext(match: QueryMatch): Record<string, any> {
  const context: Record<string, any> = {};
  
  for (const [name, capture] of Object.entries(match.captures)) {
    context[name] = capture.text;
  }
  
  return context;
}
