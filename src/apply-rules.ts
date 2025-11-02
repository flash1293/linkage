import { MappingRule, MappingConfig, ApplyMappingOptions, MappingEntry } from './types';
import { InMemoryMappingIndex } from './mapping-index';
import { findFiles } from './file-matcher';
import { executeQuery, hasParserForFile } from './tree-sitter-query';
import { evaluateCEL } from './cel-evaluator';

/**
 * Apply a single mapping rule to all matching files
 * @param rule The mapping rule to apply
 * @param options Options for applying the rule
 * @returns Array of mapping entries
 */
export async function applyMappingRule(
  rule: MappingRule,
  options: ApplyMappingOptions = {}
): Promise<MappingEntry[]> {
  const entries: MappingEntry[] = [];
  
  // Find all files matching the glob pattern
  const files = await findFiles(rule.fileGlob, options);
  
  // Filter out files without a registered parser
  const parsableFiles = files.filter(hasParserForFile);
  
  const totalFiles = parsableFiles.length;
  let processedFiles = 0;
  
  // Process each file
  for (const filePath of parsableFiles) {
    try {
      // Execute the tree-sitter query
      const matches = await executeQuery(filePath, rule.tsQuery);
      
      // For each match, evaluate the CEL expression
      for (const match of matches) {
        try {
          const context = evaluateCEL(rule.contextCel, match);
          
          entries.push({
            ruleName: rule.name,
            location: match.location,
            context,
          });
        } catch (error) {
          // Log CEL evaluation errors but continue processing
          console.warn(
            `Failed to evaluate CEL expression for rule "${rule.name}" at ${filePath}:${match.location.line}:`,
            error
          );
        }
      }
    } catch (error) {
      // Log query errors but continue processing other files
      console.warn(
        `Failed to query file ${filePath} for rule "${rule.name}":`,
        error
      );
    }
    
    processedFiles++;
    
    // Call progress callback if provided
    if (options.onProgress) {
      options.onProgress(processedFiles, totalFiles);
    }
  }
  
  return entries;
}

/**
 * Apply multiple mapping rules to a codebase
 * @param config Configuration containing multiple mapping rules
 * @param options Options for applying the rules
 * @returns A mapping index containing all entries
 */
export async function applyMappingRules(
  config: MappingConfig,
  options: ApplyMappingOptions = {}
): Promise<InMemoryMappingIndex> {
  const index = new InMemoryMappingIndex();
  
  // Apply each rule
  for (const rule of config.mappings) {
    const entries = await applyMappingRule(rule, options);
    
    // Add entries to the index
    for (const entry of entries) {
      index.addEntry(entry);
    }
  }
  
  return index;
}

/**
 * Apply mapping rules from a YAML/JSON file
 * @param configPath Path to the configuration file
 * @param options Options for applying the rules
 * @returns A mapping index containing all entries
 */
export async function applyMappingRulesFromFile(
  configPath: string,
  options: ApplyMappingOptions = {}
): Promise<InMemoryMappingIndex> {
  const fs = await import('fs');
  const path = await import('path');
  
  // Read the configuration file
  const configContent = await fs.promises.readFile(configPath, 'utf-8');
  
  // Parse based on file extension
  const ext = path.extname(configPath).toLowerCase();
  let config: MappingConfig;
  
  if (ext === '.json') {
    config = JSON.parse(configContent);
  } else if (ext === '.yaml' || ext === '.yml') {
    // For YAML, we'd need to install a YAML parser
    // For now, just throw an error
    throw new Error('YAML config files not yet supported. Please use JSON.');
  } else {
    throw new Error(`Unsupported config file type: ${ext}`);
  }
  
  return applyMappingRules(config, options);
}
