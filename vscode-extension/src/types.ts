import { MappingRule } from 'linkage';

export interface MappingConfig {
  mappings: MappingRule[];
}

export interface RendererConfig {
  name: string;
  type?: string; // Default is 'text'
  inlineTemplate?: string; // Template for inline annotation
  hoverTemplate?: string; // Template for hover popup
  template?: string; // Legacy: used for both if inline/hover not specified
  if?: string; // CEL expression
  [key: string]: any; // Allow additional properties for specific renderer types
}

export interface RenderedAnnotation {
  inlineText: string;
  hoverMarkdown: string;
}
