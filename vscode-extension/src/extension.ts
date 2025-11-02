import * as vscode from 'vscode';
import { LinkageService } from './linkage-service';
import { AnnotationProvider } from './annotation-provider';

let linkageService: LinkageService;
let annotationProvider: AnnotationProvider;

export function activate(context: vscode.ExtensionContext) {
  console.log('Linkage extension is now active');

  // Initialize services
  linkageService = new LinkageService();
  annotationProvider = new AnnotationProvider(linkageService);

  // Load configurations
  const loadConfigs = async () => {
    await linkageService.loadConfigurations();
    // Trigger annotations for active editor
    if (vscode.window.activeTextEditor) {
      await annotationProvider.updateAnnotations(vscode.window.activeTextEditor);
    }
  };

  // Initial load
  loadConfigs();

  // Watch for config file changes
  const configPattern = vscode.workspace.getConfiguration('linkage').get<string>('configPattern') || '**/*.linkage.{yaml,yml}';
  const configWatcher = vscode.workspace.createFileSystemWatcher(configPattern);
  
  configWatcher.onDidChange(() => loadConfigs());
  configWatcher.onDidCreate(() => loadConfigs());
  configWatcher.onDidDelete(() => loadConfigs());

  context.subscriptions.push(configWatcher);

  // Update annotations when active editor changes
  context.subscriptions.push(
    vscode.window.onDidChangeActiveTextEditor(async (editor) => {
      if (editor) {
        await annotationProvider.updateAnnotations(editor);
      }
    })
  );

  // Update annotations when document changes
  context.subscriptions.push(
    vscode.workspace.onDidChangeTextDocument(async (event) => {
      if (vscode.window.activeTextEditor && event.document === vscode.window.activeTextEditor.document) {
        await annotationProvider.updateAnnotations(vscode.window.activeTextEditor);
      }
    })
  );

  // Register hover provider
  context.subscriptions.push(
    vscode.languages.registerHoverProvider(
      { scheme: 'file' },
      annotationProvider
    )
  );

  // Clean up
  context.subscriptions.push({
    dispose: () => {
      annotationProvider.dispose();
    }
  });
}

export function deactivate() {
  // Clean up resources
}
