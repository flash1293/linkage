import { RendererConfig, RenderedAnnotation } from '../types';
import { BaseRenderer } from './base-renderer';

export class TextRenderer extends BaseRenderer {
  async render(config: RendererConfig, context: Record<string, any>): Promise<RenderedAnnotation> {
    console.log(`[TextRenderer] Rendering with config:`, { 
      name: config.name, 
      hasInlineTemplate: !!config.inlineTemplate,
      hasHoverTemplate: !!config.hoverTemplate,
      hasTemplate: !!config.template
    });
    console.log(`[TextRenderer] Context:`, JSON.stringify(context));
    
    // Support both new (inlineTemplate/hoverTemplate) and legacy (template) formats
    const inlineTemplate = config.inlineTemplate || config.template || '';
    const hoverTemplate = config.hoverTemplate || config.template || '';
    
    console.log(`[TextRenderer] Using templates:`, { 
      inline: inlineTemplate.substring(0, 100),
      hover: hoverTemplate.substring(0, 100)
    });
    
    // Fill templates with context values
    const inlineText = this.fillTemplate(inlineTemplate, context);
    const hoverMarkdown = this.fillTemplate(hoverTemplate, context);
    
    console.log(`[TextRenderer] Filled results:`, { 
      inlineText: inlineText.substring(0, 100),
      hoverMarkdown: hoverMarkdown.substring(0, 100)
    });
    
    return {
      inlineText,
      hoverMarkdown: `**${config.name}**\n\n${hoverMarkdown}`,
    };
  }
}
