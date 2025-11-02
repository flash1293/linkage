#!/usr/bin/env node

/**
 * Linkage CLI - Command-line interface for running mapping rules
 * 
 * Usage:
 *   linkage <config-file-or-glob> [options]
 * 
 * Example:
 *   linkage ./mappings.yaml --output index.json --verbose
 *   linkage "examples/*.yaml" --output index.json
 */

const fs = require('fs');
const path = require('path');
const fg = require('fast-glob');
const { applyMappingRulesFromFile } = require('../dist/apply-rules');
const { registerLanguage } = require('../dist/tree-sitter-query');

function parseArgs(args) {
  const options = {
    configFile: '',
    languages: [],
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    
    if (arg === '--output' || arg === '-o') {
      options.output = args[++i];
    } else if (arg === '--base-dir' || arg === '-d') {
      options.baseDir = args[++i];
    } else if (arg === '--verbose' || arg === '-v') {
      options.verbose = true;
    } else if (arg === '--max-files') {
      options.maxFiles = parseInt(args[++i], 10);
    } else if (arg === '--lang' || arg === '-l') {
      options.languages?.push(args[++i]);
    } else if (arg === '--help' || arg === '-h') {
      printHelp();
      process.exit(0);
    } else if (arg === '--version') {
      printVersion();
      process.exit(0);
    } else if (!options.configFile && !arg.startsWith('-')) {
      options.configFile = arg;
    }
  }

  if (!options.configFile) {
    console.error('Error: Config file is required\n');
    printHelp();
    process.exit(1);
  }

  return options;
}

function printVersion() {
  const pkg = require('../package.json');
  console.log(`linkage v${pkg.version}`);
}

function printHelp() {
  console.log(`
Linkage CLI - Connect code to other things through flexible mapping rules

Usage:
  linkage <config-file-or-glob> [options]

Arguments:
  config-file-or-glob        Path or glob pattern to mapping rules configuration (JSON or YAML)
                             Multiple config files will have their rules concatenated

Options:
  -o, --output <file>       Output file for mapping index (JSON)
  -d, --base-dir <dir>      Base directory for file matching (default: current directory)
  -v, --verbose             Enable verbose logging
  -l, --lang <language>     Register a language parser (e.g., go, typescript, javascript)
  --max-files <number>      Maximum number of files to process
  --version                 Show version number
  -h, --help                Show this help message

Examples:
  # Basic usage with JSON config
  linkage mappings.json

  # Use YAML config and save output
  linkage mappings.yaml --output index.json

  # Process multiple config files with glob pattern
  linkage "examples/**/*.yaml" --output index.json

  # Process specific directory with verbose output
  linkage config.json --base-dir ./src --verbose

  # Register language parsers (requires tree-sitter-* packages installed)
  linkage config.yaml --lang typescript --lang javascript

  # Limit files for testing
  linkage config.json --max-files 100 --output test-index.json

Configuration File Format (JSON):
  {
    "mappings": [
      {
        "name": "Rule Name",
        "fileGlob": "**/*.ext",
        "tsQuery": "(...tree-sitter query...)",
        "contextCel": "{...CEL expression...}"
      }
    ]
  }

Configuration File Format (YAML):
  mappings:
    - name: "Rule Name"
      fileGlob: "**/*.ext"
      tsQuery: |
        (...tree-sitter query...)
      contextCel: |
        {...CEL expression...}

For more information, visit: https://github.com/yourusername/linkage
`);
}

// Map language names to their file extensions
const LANGUAGE_EXTENSIONS = {
  'typescript': ['ts', 'tsx'],
  'javascript': ['js', 'jsx', 'mjs', 'cjs'],
  'python': ['py'],
  'go': ['go'],
  'rust': ['rs'],
  'java': ['java'],
  'cpp': ['cpp', 'cc', 'cxx', 'c++', 'h', 'hpp'],
  'c': ['c', 'h'],
  'ruby': ['rb'],
  'php': ['php'],
  'swift': ['swift'],
  'kotlin': ['kt', 'kts'],
  'scala': ['scala'],
  'csharp': ['cs'],
};

function registerLanguages(languages, verbose) {
  for (const lang of languages) {
    try {
      const moduleName = `tree-sitter-${lang}`;
      let langModule;
      
      // Try to require the language module
      try {
        langModule = require(moduleName);
      } catch (e) {
        console.error(`Warning: Could not load ${moduleName}. Install it with: npm install ${moduleName}`);
        continue;
      }
      
      // Some modules export the language directly, others have nested structure
      // tree-sitter-typescript exports { typescript, tsx }
      // tree-sitter-javascript exports the language directly
      let language;
      if (langModule[lang]) {
        language = langModule[lang];
      } else if (langModule.default) {
        language = langModule.default;
      } else if (typeof langModule === 'function' || langModule.nodeTypeInfo) {
        language = langModule;
      }
      
      if (language) {
        // Get file extensions for this language
        const extensions = LANGUAGE_EXTENSIONS[lang] || [lang];
        
        // Register the language for each extension
        for (const ext of extensions) {
          registerLanguage(ext, language);
        }
        
        if (verbose) {
          console.log(`  ✓ Registered: ${lang} (${extensions.join(', ')})`);
        }
      } else {
        console.error(`Warning: Could not find language in module ${moduleName}`);
        console.error(`Available exports: ${Object.keys(langModule).join(', ')}`);
      }
    } catch (error) {
      console.error(`Error registering language ${lang}:`, error instanceof Error ? error.message : String(error));
    }
  }
}

async function main() {
  const args = process.argv.slice(2);
  const options = parseArgs(args);

  if (options.verbose) {
    console.log('Linkage CLI');
    console.log('===========');
    console.log(`Config: ${options.configFile}`);
    console.log(`Base dir: ${options.baseDir || process.cwd()}`);
    if (options.output) {
      console.log(`Output: ${options.output}`);
    }
    if (options.maxFiles) {
      console.log(`Max files: ${options.maxFiles}`);
    }
    console.log('');
  }

  // Register language parsers if specified
  if (options.languages && options.languages.length > 0) {
    if (options.verbose) {
      console.log('Registering language parsers:');
    }
    registerLanguages(options.languages, options.verbose);
    if (options.verbose) {
      console.log('');
    }
  }

  // Resolve config file(s) - support glob patterns
  let configPaths;
  const configPattern = options.configFile;
  
  // Try glob pattern first
  try {
    configPaths = await fg(configPattern, { 
      absolute: true,
      onlyFiles: true 
    });
  } catch (error) {
    configPaths = [];
  }
  
  // If glob didn't match anything, try as literal path
  if (!configPaths || configPaths.length === 0) {
    const literalPath = path.resolve(configPattern);
    if (fs.existsSync(literalPath)) {
      configPaths = [literalPath];
    } else {
      configPaths = [];
    }
  }
  
  if (configPaths.length === 0) {
    console.error(`Error: No config files found matching: ${configPattern}`);
    process.exit(1);
  }
  
  if (options.verbose) {
    console.log(`Found ${configPaths.length} config file(s):`);
    configPaths.forEach(p => console.log(`  - ${p}`));
    console.log('');
  }

  try {
    // Apply mapping rules
    const startTime = Date.now();
    
    const resolvedBaseDir = options.baseDir ? path.resolve(options.baseDir) : process.cwd();
    if (options.verbose) {
      console.log(`Resolved base directory: ${resolvedBaseDir}`);
      console.log('');
    }
    
    // Load and merge all config files
    let index;
    for (let i = 0; i < configPaths.length; i++) {
      const configPath = configPaths[i];
      if (options.verbose) {
        console.log(`Processing config ${i + 1}/${configPaths.length}: ${path.basename(configPath)}`);
      }
      
      const currentIndex = await applyMappingRulesFromFile(configPath, {
        baseDir: resolvedBaseDir,
        maxFiles: options.maxFiles,
        onProgress: (processed, total) => {
          if (options.verbose) {
            process.stdout.write(`\r  Processing: ${processed}/${total} files`);
          }
        },
      });
      
      if (i === 0) {
        index = currentIndex;
      } else {
        // Merge entries from current index into the main index
        for (const entry of currentIndex.entries) {
          index.addEntry(entry);
        }
      }
      
      if (options.verbose) {
        console.log(`\n  Added ${currentIndex.size()} entries from this config`);
      }
    }

    const duration = Date.now() - startTime;
    
    if (options.verbose) {
      console.log('\n');
    }

    // Print results
    console.log('✓ Mapping complete!');
    console.log(`  Total entries: ${index.size()}`);
    console.log(`  Files processed: ${index.getFiles().length}`);
    console.log(`  Rules applied: ${index.getRules().length}`);
    console.log(`  Duration: ${duration}ms`);

    // Print rule breakdown
    if (options.verbose) {
      console.log('\nEntries per rule:');
      for (const rule of index.getRules()) {
        const entries = index.findByRule(rule);
        console.log(`  ${rule}: ${entries.length}`);
      }
    }

    // Save output if specified
    if (options.output) {
      const json = index.toJSON();
      const outputPath = path.resolve(options.output);
      await fs.promises.writeFile(outputPath, json, 'utf-8');
      console.log(`\n✓ Index saved to: ${outputPath}`);
    }

    // Print sample entries
    if (options.verbose && index.size() > 0) {
      console.log('\nSample entries:');
      const samples = index.entries.slice(0, 3);
      for (const entry of samples) {
        console.log(`  ${entry.location.path}:${entry.location.line}`);
        console.log(`    Rule: ${entry.ruleName}`);
        console.log(`    Context:`, JSON.stringify(entry.context, null, 2).split('\n').join('\n    '));
      }
      if (index.size() > 3) {
        console.log(`  ... and ${index.size() - 3} more`);
      }
    }

  } catch (error) {
    console.error('\n✗ Error:', error instanceof Error ? error.message : String(error));
    if (options.verbose && error instanceof Error && error.stack) {
      console.error('\nStack trace:');
      console.error(error.stack);
    }
    process.exit(1);
  }
}

// Run CLI
if (require.main === module) {
  main().catch((error) => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
}

module.exports = { main, parseArgs };
