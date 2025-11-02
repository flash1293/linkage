import { 
  applyMappingRules, 
  registerLanguage, 
  MappingConfig,
  InMemoryMappingIndex
} from '../src/index';

/**
 * Example: Using Linkage with TypeScript files
 * 
 * This example shows how to find function declarations in TypeScript files
 * Note: You need to install and register tree-sitter-typescript first
 */

async function exampleTypeScriptMapping() {
  // Note: Uncomment these lines after installing tree-sitter-typescript
  // import TypeScript from 'tree-sitter-typescript';
  // registerLanguage('ts', TypeScript.typescript);

  const config: MappingConfig = {
    mappings: [
      {
        name: 'TypeScript Function',
        fileGlob: '**/*.ts',
        tsQuery: `
          (function_declaration
            name: (identifier) @func_name
            parameters: (formal_parameters) @params
          )
        `,
        contextCel: `{
          "function": ts.captures['func_name'],
          "file": file.name
        }`,
      },
      {
        name: 'TypeScript Exported Function',
        fileGlob: '**/*.ts',
        tsQuery: `
          (export_statement
            declaration: (function_declaration
              name: (identifier) @func_name
            )
          )
        `,
        contextCel: `{
          "function": ts.captures['func_name'],
          "exported": true,
          "file": file.name
        }`,
      },
    ],
  };

  // Apply rules
  const index = await applyMappingRules(config, {
    baseDir: './src',
    onProgress: (processed, total) => {
      console.log(`Progress: ${processed}/${total} files`);
    },
  });

  return index;
}

/**
 * Example: Querying the index
 */
function exampleQueries(index: InMemoryMappingIndex) {
  // Find all entries in a specific file
  console.log('\n=== Entries in file ===');
  const fileEntries = index.findByFile('src/index.ts');
  console.log(`Found ${fileEntries.length} entries`);
  
  // Find entries by context
  console.log('\n=== Exported functions ===');
  const exportedFuncs = index.findByContext({ exported: true });
  console.log(`Found ${exportedFuncs.length} exported functions`);
  
  // Find entries at a specific location
  console.log('\n=== Entries at location ===');
  const locationEntries = index.findByLocation('src/index.ts', 10);
  console.log(`Found ${locationEntries.length} entries at line 10`);
  
  // Get statistics
  console.log('\n=== Statistics ===');
  console.log(`Total entries: ${index.size()}`);
  console.log(`Files: ${index.getFiles().length}`);
  console.log(`Rules: ${index.getRules().length}`);
  
  // Export to JSON
  console.log('\n=== JSON Export ===');
  const json = index.toJSON();
  console.log(`Exported ${json.length} characters of JSON`);
}

/**
 * Example: Loading configuration from file
 */
async function exampleLoadFromFile() {
  const { applyMappingRulesFromFile } = await import('../src/apply-rules');
  
  try {
    const index = await applyMappingRulesFromFile('./examples/config.json', {
      baseDir: './src',
    });
    
    console.log(`Loaded index with ${index.size()} entries`);
    return index;
  } catch (error) {
    console.error('Failed to load config:', error);
  }
}

// Main execution
if (require.main === module) {
  console.log('Linkage Advanced Examples\n');
  
  // Note: These examples require language parsers to be installed
  console.log('Note: Install tree-sitter language packages before running:');
  console.log('  npm install tree-sitter-typescript');
  console.log('  npm install tree-sitter-javascript');
  console.log('  npm install tree-sitter-go');
  console.log('\nThen uncomment the registerLanguage calls in the examples.\n');
}

export {
  exampleTypeScriptMapping,
  exampleQueries,
  exampleLoadFromFile,
};
