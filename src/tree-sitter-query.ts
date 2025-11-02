import * as fs from 'fs';
import * as path from 'path';
import Parser from 'tree-sitter';
import { QueryMatch, TreeSitterCapture, FileLocation } from './types';

/**
 * Language parser registry
 * Maps file extensions to tree-sitter parsers
 */
const languageParsers = new Map<string, any>();

/**
 * Register a tree-sitter language parser for a file extension
 * @param extension File extension (e.g., 'go', 'ts', 'js')
 * @param language Tree-sitter language instance
 */
export function registerLanguage(extension: string, language: any): void {
  languageParsers.set(extension.toLowerCase(), language);
}

/**
 * Get the parser for a file based on its extension
 * @param filePath Path to the file
 * @returns Parser instance or undefined if no parser is registered
 */
function getParserForFile(filePath: string): Parser | undefined {
  const ext = path.extname(filePath).slice(1).toLowerCase();
  const language = languageParsers.get(ext);
  
  if (!language) {
    return undefined;
  }
  
  const parser = new Parser();
  parser.setLanguage(language);
  return parser;
}

/**
 * Execute a tree-sitter query on a file
 * @param filePath Path to the file to query
 * @param queryString Tree-sitter query string
 * @returns Array of query matches
 */
export async function executeQuery(
  filePath: string,
  queryString: string
): Promise<QueryMatch[]> {
  // Get parser for this file type
  const parser = getParserForFile(filePath);
  if (!parser) {
    // No parser registered for this file type, skip it
    return [];
  }

  // Read file content
  const content = await fs.promises.readFile(filePath, 'utf-8');
  
  // Parse the file
  const tree = parser.parse(content);
  
  // Create query
  const language = parser.getLanguage();
  const query = language.query(queryString);
  
  // Execute query
  const matches = query.matches(tree.rootNode);
  
  // Convert matches to QueryMatch objects
  const results: QueryMatch[] = [];
  
  for (const match of matches) {
    const captures: Record<string, TreeSitterCapture> = {};
    let primaryLocation: FileLocation | undefined;
    
    for (const capture of match.captures) {
      const captureName = query.captureNames[capture.name];
      
      captures[captureName] = {
        name: captureName,
        text: capture.node.text,
        startPosition: capture.node.startPosition,
        endPosition: capture.node.endPosition,
      };
      
      // Use the first capture as the primary location
      if (!primaryLocation) {
        primaryLocation = {
          path: filePath,
          line: capture.node.startPosition.row + 1, // Convert to 1-indexed
          column: capture.node.startPosition.column,
          endLine: capture.node.endPosition.row + 1,
          endColumn: capture.node.endPosition.column,
        };
      }
    }
    
    if (primaryLocation) {
      results.push({
        filePath,
        captures,
        location: primaryLocation,
      });
    }
  }
  
  return results;
}

/**
 * Check if a language parser is registered for a file
 * @param filePath Path to the file
 * @returns True if a parser is registered
 */
export function hasParserForFile(filePath: string): boolean {
  const ext = path.extname(filePath).slice(1).toLowerCase();
  return languageParsers.has(ext);
}
