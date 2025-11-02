#!/usr/bin/env node

/**
 * Linkage CLI - Command-line interface for running mapping rules
 * 
 * Usage:
 *   linkage-cli <config-file> [options]
 * 
 * Example:
 *   linkage-cli ./config.json --output index.json --verbose
 */

import * as fs from 'fs';
import * as path from 'path';
import { applyMappingRulesFromFile } from '../src/apply-rules';

interface CLIOptions {
  configFile: string;
  output?: string;
  baseDir?: string;
  verbose?: boolean;
  maxFiles?: number;
}

function parseArgs(args: string[]): CLIOptions {
  const options: CLIOptions = {
    configFile: '',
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
    } else if (arg === '--help' || arg === '-h') {
      printHelp();
      process.exit(0);
    } else if (!options.configFile) {
      options.configFile = arg;
    }
  }

  if (!options.configFile) {
    console.error('Error: Config file is required');
    printHelp();
    process.exit(1);
  }

  return options;
}

function printHelp() {
  console.log(`
Linkage CLI - Apply code mapping rules

Usage:
  linkage-cli <config-file> [options]

Arguments:
  config-file                Path to mapping rules configuration (JSON)

Options:
  -o, --output <file>       Output file for mapping index (JSON)
  -d, --base-dir <dir>      Base directory for file matching (default: cwd)
  -v, --verbose             Enable verbose logging
  --max-files <number>      Maximum number of files to process
  -h, --help                Show this help message

Examples:
  linkage-cli config.json
  linkage-cli config.json --output index.json
  linkage-cli config.json --base-dir ./src --verbose
  linkage-cli config.json --max-files 100 --output test-index.json

Configuration File Format:
  {
    "mappings": [
      {
        "name": "Rule Name",
        "fileGlob": "**/*.ext",
        "tsQuery": "(...)",
        "contextCel": "{...}"
      }
    ]
  }
`);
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

  // Check if config file exists
  if (!fs.existsSync(options.configFile)) {
    console.error(`Error: Config file not found: ${options.configFile}`);
    process.exit(1);
  }

  try {
    // Apply mapping rules
    const startTime = Date.now();
    
    const index = await applyMappingRulesFromFile(options.configFile, {
      baseDir: options.baseDir || process.cwd(),
      maxFiles: options.maxFiles,
      onProgress: (processed, total) => {
        if (options.verbose) {
          process.stdout.write(`\rProcessing: ${processed}/${total} files`);
        }
      },
    });

    const duration = Date.now() - startTime;
    
    if (options.verbose) {
      console.log('\n');
    }

    // Print results
    console.log('Mapping complete!');
    console.log(`- Total entries: ${index.size()}`);
    console.log(`- Files processed: ${index.getFiles().length}`);
    console.log(`- Rules applied: ${index.getRules().length}`);
    console.log(`- Duration: ${duration}ms`);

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
      await fs.promises.writeFile(options.output, json, 'utf-8');
      console.log(`\nIndex saved to: ${options.output}`);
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
    console.error('\nError:', error instanceof Error ? error.message : String(error));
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

export { main, parseArgs };
