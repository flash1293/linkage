// Core types
export * from './types';

// Mapping index
export { InMemoryMappingIndex } from './mapping-index';

// Main API
export { 
  applyMappingRule, 
  applyMappingRules, 
  applyMappingRulesFromFile 
} from './apply-rules';

// Tree-sitter utilities
export { 
  registerLanguage, 
  executeQuery, 
  hasParserForFile 
} from './tree-sitter-query';

// File matching
export { findFiles } from './file-matcher';

// CEL evaluation
export { evaluateCEL, createSimpleContext } from './cel-evaluator';
