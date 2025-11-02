import { RendererConfig, RenderedAnnotation } from '../types';

/**
 * Base class for all renderers with common functionality
 */
export abstract class BaseRenderer {
  /**
   * Render an annotation based on config and context
   */
  abstract render(config: RendererConfig, context: Record<string, any>): Promise<RenderedAnnotation>;

  /**
   * Fill template with values from context object
   * Replaces {{path.to.property}} with actual values
   */
  protected fillTemplate(template: string, context: Record<string, any>): string {
    console.log(`[BaseRenderer] fillTemplate input:`, { 
      template: template.substring(0, 100), 
      contextKeys: Object.keys(context)
    });
    
    const result = template.replace(/\{\{([^}]+)\}\}/g, (match, path) => {
      const value = this.getNestedValue(context, path);
      console.log(`[BaseRenderer]   Replacing {{${path}}} with:`, value !== undefined ? String(value).substring(0, 50) : 'undefined');
      return value !== undefined ? String(value) : match;
    });
    
    console.log(`[BaseRenderer] fillTemplate result:`, result.substring(0, 100));
    return result;
  }

  /**
   * Get a nested value from an object using dot notation
   * Example: getNestedValue({user: {name: "John"}}, "user.name") => "John"
   */
  protected getNestedValue(obj: any, path: string): any {
    const parts = path.split('.');
    let current = obj;
    
    for (const part of parts) {
      if (current && typeof current === 'object' && part in current) {
        current = current[part];
      } else {
        return undefined;
      }
    }
    
    return current;
  }
}
