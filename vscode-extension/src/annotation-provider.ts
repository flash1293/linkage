import * as vscode from 'vscode';
import { LinkageService } from './linkage-service';
import { RendererConfig, RenderedAnnotation } from './types';
import { TextRenderer } from './renderers/text-renderer';
import { TempoGrafanaRenderer } from './renderers/tempo-grafana-renderer';
import { Environment } from '@marcbachmann/cel-js';

export class AnnotationProvider implements vscode.HoverProvider {
  private decorationType: vscode.TextEditorDecorationType;
  private renderers: Map<string, any> = new Map();
  private currentDecorations: Map<string, vscode.DecorationOptions[]> = new Map();
  private celEnv: Environment;

  constructor(private linkageService: LinkageService) {
    // Create decoration type for inline annotations
    this.decorationType = vscode.window.createTextEditorDecorationType({
      after: {
        margin: '0 0 0 1em',
        color: new vscode.ThemeColor('editorCodeLens.foreground'),
      },
    });

    // Register renderer types
    this.renderers.set('text', new TextRenderer());
    this.renderers.set('tempo_grafana', new TempoGrafanaRenderer());

    // Create CEL environment for evaluating if conditions
    this.celEnv = new Environment({ unlistedVariablesAreDyn: true });
  }

  private evaluateIfCondition(celExpression: string, context: Record<string, any>): boolean {
    try {
      const result = this.celEnv.evaluate(celExpression, context);
      return Boolean(result);
    } catch (error) {
      console.error('Failed to evaluate if condition:', error);
      return false;
    }
  }

  private createHoverMarkdown(content: string): vscode.MarkdownString {
    const md = new vscode.MarkdownString(content);
    md.isTrusted = true; // Enable command links and other trusted content
    md.supportHtml = true; // Enable HTML rendering
    return md;
  }

  async updateAnnotations(editor: vscode.TextEditor) {
    console.log(`[Linkage] updateAnnotations called for: ${editor.document.uri.fsPath}`);
    
    const enableAnnotations = vscode.workspace.getConfiguration('linkage').get<boolean>('enableAnnotations');
    console.log(`[Linkage] Annotations enabled: ${enableAnnotations}`);
    
    if (!enableAnnotations) {
      editor.setDecorations(this.decorationType, []);
      return;
    }

    const filePath = editor.document.uri.fsPath;
    const mappings = await this.linkageService.getMappingsForFile(filePath);
    console.log(`[Linkage] Received ${mappings.length} mapping(s) to process`);

    const decorations: vscode.DecorationOptions[] = [];
    const decorationMap = new Map<number, vscode.DecorationOptions>();
    
    // Track processed entry+renderer combinations to avoid duplicates
    const processedCombinations = new Set<string>();

    let processedRenderers = 0;
    let skippedByCondition = 0;
    let skippedDuplicate = 0;
    let successfulRenders = 0;

    for (const { entry, renderers } of mappings) {
      console.log(`[Linkage] Processing entry at line ${entry.location.line}, rule="${entry.ruleName}", ${renderers.length} renderer(s) available`);
      
      // Check each renderer's if condition and render
      for (const rendererConfig of renderers) {
        processedRenderers++;
        
        // Create unique key for this entry+renderer combination
        const combinationKey = `${entry.location.line}:${entry.location.column}:${rendererConfig.name}`;
        if (processedCombinations.has(combinationKey)) {
          console.log(`[Linkage]   Renderer ${processedRenderers}: SKIPPING duplicate combination ${combinationKey}`);
          skippedDuplicate++;
          continue;
        }
        processedCombinations.add(combinationKey);
        
        try {
          console.log(`[Linkage]   Renderer ${processedRenderers}: type="${rendererConfig.type || 'text'}", name="${rendererConfig.name}"`);
          
          // Evaluate if condition
          if (rendererConfig.if) {
            console.log(`[Linkage]     Evaluating if condition: ${rendererConfig.if}`);
            const shouldRender = this.evaluateIfCondition(rendererConfig.if, entry.context);
            console.log(`[Linkage]     If condition result: ${shouldRender}`);
            if (!shouldRender) {
              skippedByCondition++;
              continue;
            }
          }

          // Get renderer
          const rendererType = rendererConfig.type || 'text';
          const renderer = this.renderers.get(rendererType);
          
          if (!renderer) {
            console.warn(`[Linkage]     Unknown renderer type: ${rendererType}`);
            continue;
          }

          // Render annotation
          console.log(`[Linkage]     Calling renderer with context:`, JSON.stringify(entry.context));
          const rendered = await renderer.render(rendererConfig, entry.context);
          console.log(`[Linkage]     Rendered result:`, { 
            hasInlineText: !!rendered.inlineText, 
            inlineText: rendered.inlineText,
            hasHoverMarkdown: !!rendered.hoverMarkdown 
          });
          
          if (rendered.inlineText) {
            const line = entry.location.line - 1; // VS Code is 0-indexed
            
            // Get the line text to find the end position
            const lineText = editor.document.lineAt(line).text;
            const endColumn = lineText.trimEnd().length; // Position at end of last non-whitespace character
            
            console.log(`[Linkage]     Creating decoration at line ${line}, column ${endColumn}`);
            
            // If there's already a decoration on this line, append to it
            const existing = decorationMap.get(line);
            if (existing) {
              console.log(`[Linkage]     Appending to existing decoration on line ${line}`);
              existing.renderOptions!.after!.contentText += ' | ' + rendered.inlineText;
              // Also append to hover if both have content
              if (existing.hoverMessage && rendered.hoverMarkdown) {
                const existingMd = existing.hoverMessage as vscode.MarkdownString;
                existingMd.appendMarkdown('\n\n---\n\n' + rendered.hoverMarkdown);
              }
            } else {
              const decoration: vscode.DecorationOptions = {
                range: new vscode.Range(line, endColumn, line, endColumn),
                renderOptions: {
                  after: {
                    contentText: ` → ${rendered.inlineText}`,
                  },
                },
                hoverMessage: this.createHoverMarkdown(rendered.hoverMarkdown),
              };
              decorationMap.set(line, decoration);
            }
            successfulRenders++;
          } else {
            console.log(`[Linkage]     No inline text produced, skipping decoration`);
          }
        } catch (error) {
          console.error('[Linkage]     Failed to render annotation:', error);
        }
      }
    }

    // Convert map to array
    decorations.push(...decorationMap.values());

    console.log(`[Linkage] Summary: processed ${processedRenderers} renderer(s), skipped ${skippedByCondition} by condition, skipped ${skippedDuplicate} duplicates, ${successfulRenders} successful render(s), ${decorations.length} decoration(s) created`);

    // Store for hover provider
    this.currentDecorations.set(filePath, decorations);

    // Apply decorations
    editor.setDecorations(this.decorationType, decorations);
    console.log(`[Linkage] Decorations applied to editor`);
  }

  async provideHover(
    document: vscode.TextDocument,
    position: vscode.Position,
    token: vscode.CancellationToken
  ): Promise<vscode.Hover | undefined> {
    const decorations = this.currentDecorations.get(document.uri.fsPath);
    if (!decorations) {
      return undefined;
    }

    // Find decoration at this position
    for (const decoration of decorations) {
      if (decoration.range.contains(position) && decoration.hoverMessage) {
        return new vscode.Hover(decoration.hoverMessage);
      }
    }

    return undefined;
  }

  dispose() {
    this.decorationType.dispose();
  }
}
