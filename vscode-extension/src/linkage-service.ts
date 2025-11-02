import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import * as yaml from 'js-yaml';
import fg from 'fast-glob';
import { applyMappingRules, registerLanguage } from 'linkage';
import { MappingConfig, RendererConfig } from './types';

export class LinkageService {
  private configs: Array<{ config: MappingConfig; renderers: RendererConfig[] }> = [];
  private isInitialized = false;

  constructor() {
    this.initializeLanguages();
  }

  private initializeLanguages() {
    // Register common languages
    try {
      const tsModule = require('tree-sitter-typescript');
      registerLanguage('ts', tsModule.typescript);
      registerLanguage('tsx', tsModule.tsx);
    } catch (e) {
      console.warn('Failed to load TypeScript parser:', e);
    }

    try {
      const jsModule = require('tree-sitter-javascript');
      registerLanguage('js', jsModule);
      registerLanguage('jsx', jsModule);
    } catch (e) {
      console.warn('Failed to load JavaScript parser:', e);
    }
  }

  async loadConfigurations() {
    this.configs = [];

    const configPattern = vscode.workspace.getConfiguration('linkage').get<string>('configPattern') || '**/*.linkage.{yaml,yml}';
    
    console.log('[Linkage] Loading configurations with pattern:', configPattern);
    
    // Find all workspace folders
    const workspaceFolders = vscode.workspace.workspaceFolders;
    if (!workspaceFolders) {
      console.log('[Linkage] No workspace folders found');
      return;
    }

    console.log('[Linkage] Searching in workspace folders:', workspaceFolders.map(f => f.uri.fsPath));

    for (const folder of workspaceFolders) {
      const configFiles = await fg(configPattern, {
        cwd: folder.uri.fsPath,
        absolute: true,
        onlyFiles: true,
      });

      console.log(`[Linkage] Found ${configFiles.length} config file(s) in ${folder.name}`);

      for (const configFile of configFiles) {
        try {
          console.log('[Linkage] Loading config:', configFile);
          const content = await fs.promises.readFile(configFile, 'utf-8');
          const parsed = yaml.load(content) as any;

          // Extract mappings and renderers
          const config: MappingConfig = {
            mappings: parsed.mappings || [],
          };

          const renderers: RendererConfig[] = parsed.renderers || [];

          console.log(`[Linkage] Config loaded: ${config.mappings.length} mapping(s), ${renderers.length} renderer(s)`);
          config.mappings.forEach((m, i) => {
            console.log(`[Linkage]   Mapping ${i + 1}: "${m.name}" - ${m.fileGlob}`);
          });
          renderers.forEach((r, i) => {
            console.log(`[Linkage]   Renderer ${i + 1}: "${r.name}" (type: ${r.type || 'text'})`);
          });

          this.configs.push({ config, renderers });
        } catch (error) {
          console.error(`Failed to load config ${configFile}:`, error);
          vscode.window.showErrorMessage(`Failed to load Linkage config: ${path.basename(configFile)}`);
        }
      }
    }

    this.isInitialized = true;
    console.log(`[Linkage] Loaded ${this.configs.length} Linkage configuration(s) total`);
  }

  async getMappingsForFile(filePath: string): Promise<Array<{ entry: any; renderers: RendererConfig[] }>> {
    if (!this.isInitialized) {
      await this.loadConfigurations();
    }

    console.log(`[Linkage] Getting mappings for file: ${filePath}`);
    console.log(`[Linkage] Processing ${this.configs.length} config(s)`);

    const results: Array<{ entry: any; renderers: RendererConfig[] }> = [];

    for (const { config, renderers } of this.configs) {
      try {
        const workspaceFolder = vscode.workspace.getWorkspaceFolder(vscode.Uri.file(filePath));
        const baseDir = workspaceFolder?.uri.fsPath || path.dirname(filePath);

        console.log(`[Linkage] Applying ${config.mappings.length} mapping rule(s) with baseDir: ${baseDir}`);

        const index = await applyMappingRules(config, {
          baseDir,
          // Use fileFilter to only process the specific file we're interested in
          fileFilter: (file: string) => {
            const match = file === filePath;
            if (match) {
              console.log(`[Linkage]   fileFilter: Processing ${file}`);
            }
            return match;
          },
        });

        console.log(`[Linkage] Index created with ${index.size()} total entries`);

        // Filter entries for this specific file
        const entries = index.findByFile(filePath);
        console.log(`[Linkage] Found ${entries.length} entry/entries for this file`);
        
        for (const entry of entries) {
          console.log(`[Linkage]   - Rule: "${entry.ruleName}" at line ${entry.location.line}, context:`, JSON.stringify(entry.context));
          results.push({ entry, renderers });
        }
      } catch (error) {
        console.error(`[Linkage] Failed to apply mappings for ${filePath}:`, error);
      }
    }

    console.log(`[Linkage] Total results to render: ${results.length}`);
    return results;
  }

  getConfigs() {
    return this.configs;
  }
}
