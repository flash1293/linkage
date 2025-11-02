import { parse, evaluate } from 'cel-js';
import { QueryMatch } from './types';

/**
 * Context available to CEL expressions
 */
interface CELContext {
  /** Tree-sitter captures from the query match */
  ts: {
    captures: Record<string, any>;
  };
  /** File information */
  file: {
    path: string;
    name: string;
    dir: string;
  };
}

/**
 * Evaluate a CEL expression with the given context
 * @param celExpression CEL expression string
 * @param match Query match containing captures and file info
 * @returns The evaluated context object
 */
export function evaluateCEL(
  celExpression: string,
  match: QueryMatch
): Record<string, any> {
  try {
    // Build the context object
    const captures: Record<string, string> = {};
    
    for (const [name, capture] of Object.entries(match.captures)) {
      captures[name] = capture.text;
    }
    
    const context: Record<string, unknown> = {
      ts: {
        captures,
      },
      file: {
        path: match.filePath,
        name: match.filePath.split('/').pop() || '',
        dir: match.filePath.split('/').slice(0, -1).join('/'),
      },
    };

    // Parse the CEL expression
    const parseResult = parse(celExpression);
    
    // Check if parsing was successful
    if (!parseResult.isSuccess) {
      throw new Error(`Failed to parse CEL expression: ${JSON.stringify(parseResult.errors)}`);
    }
    
    // Evaluate the parsed expression
    const result = evaluate(parseResult.cst, context);
    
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
