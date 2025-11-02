import { 
  applyMappingRules, 
  registerLanguage, 
  MappingConfig 
} from '../src/index';

// Import tree-sitter language (you'll need to install the appropriate language package)
// For example: npm install tree-sitter-go
// import Go from 'tree-sitter-go';

async function main() {
  // Register language parsers
  // registerLanguage('go', Go);
  
  // Define mapping rules
  const config: MappingConfig = {
    mappings: [
      {
        name: 'Go HTTP Handler',
        fileGlob: '**/*.go',
        tsQuery: `
          (
            (call_expression
              function: (selector_expression
                operand: (identifier) @pkg
                field: (field_identifier) @func
              )
              arguments: (argument_list
                (string_literal) @route
                (identifier) @handler
              )
            )
            (#match? @pkg "chi")
            (#match? @func "(Get|Post|Put|Delete|Patch)")
          )
        `,
        contextCel: `
          {
            "path": ts.captures['route'].replace('"', ''),
            "handler": ts.captures['handler']
          }
        `,
      },
    ],
  };

  // Apply mapping rules
  const index = await applyMappingRules(config, {
    baseDir: process.cwd(),
    onProgress: (processed, total) => {
      console.log(`Processed ${processed}/${total} files`);
    },
  });

  // Query the index
  console.log(`Found ${index.size()} mapping entries`);
  
  // Find entries by file
  const fileEntries = index.findByFile('path/to/file.go');
  console.log(`Entries in file:`, fileEntries);
  
  // Find entries by context
  const routeEntries = index.findByContext({ path: '/api/users' });
  console.log(`Entries for route /api/users:`, routeEntries);
  
  // Export to JSON
  const json = index.toJSON();
  console.log('Index JSON:', json);
}

main().catch(console.error);
