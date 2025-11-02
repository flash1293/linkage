import { RendererConfig, RenderedAnnotation } from '../types';
import { BaseRenderer } from './base-renderer';

interface TempoSearchResponse {
  traces: TempoTrace[];
  metrics?: {
    inspectedBytes?: string;
    completedJobs?: number;
    totalJobs?: number;
  };
}

interface TempoTrace {
  traceID: string;
  rootServiceName: string;
  rootTraceName: string;
  startTimeUnixNano: string;
  durationMs: number;
  spanSet?: SpanSet;
  spanSets?: SpanSet[];
  serviceStats?: Record<string, { spanCount: number }>;
}

interface SpanSet {
  spans: Span[];
  matched: number;
}

interface Span {
  spanID: string;
  startTimeUnixNano: string;
  durationNanos: string;
  attributes: Attribute[];
}

interface Attribute {
  key: string;
  value: {
    stringValue?: string;
  };
}

interface TraceStats {
  traceCount: number;
  avgDurationMs: number;
  totalDurationMs: number;
  services: Set<string>;
  traces: Array<{
    traceID: string;
    rootServiceName: string;
    rootTraceName: string;
    durationMs: number;
    startTime: Date;
    spanCount: number;
  }>;
}

export class TempoGrafanaRenderer extends BaseRenderer {
  async render(config: RendererConfig, context: Record<string, any>): Promise<RenderedAnnotation> {
    console.log('[TempoGrafanaRenderer] Rendering with config:', { name: config.name, host: config.host });
    console.log('[TempoGrafanaRenderer] Config backlink template:', config.backlink?.substring(0, 200));
    
    // Fill in TraceQL query and other config from context
    const traceql = this.fillTemplate(config.traceql || '', context);
    const host = this.fillTemplate(config.host || 'localhost:3200', context);
    
    // For the backlink, we need to provide the encoded query
    // Grafana expects the query to be within a JSON string, so quotes need to be escaped as \"
    // Then the whole thing needs to be URL encoded
    // Example: {.service.name="app"} becomes %7B.service.name%3D%5C%22app%5C%22%7D
    const escapedQuery = traceql.replace(/"/g, '\\"');
    const encodedQuery = encodeURIComponent(escapedQuery);
    
    console.log('[TempoGrafanaRenderer] Query encoding:', {
      original: traceql,
      escaped: escapedQuery,
      encoded: encodedQuery
    });
    
    const backlink = this.fillTemplate(config.backlink || '', { ...context, query: encodedQuery });
    
    console.log('[TempoGrafanaRenderer] Filled values:', { 
      traceql, 
      host, 
      encodedQuery,
      backlinkLength: backlink.length,
      backlinkStart: backlink.substring(0, 150),
      backlinkEnd: backlink.substring(backlink.length - 100)
    });
    
    // Fetch stats from Tempo
    let stats: TraceStats | null = null;
    try {
      stats = await this.fetchTempoStats(host, traceql);
      console.log('[TempoGrafanaRenderer] Fetched stats:', { 
        traceCount: stats?.traceCount, 
        avgDurationMs: stats?.avgDurationMs 
      });
    } catch (error) {
      console.error('[TempoGrafanaRenderer] Failed to fetch Tempo stats:', error);
    }

    // Build inline text
    let inlineText = '';
    if (stats && stats.traceCount > 0) {
      inlineText = `${stats.traceCount} traces, ${stats.avgDurationMs.toFixed(1)}ms avg`;
    } else {
      inlineText = 'no traces';
    }

    // Build hover markdown with clickable link
    let hoverMarkdown = `**${config.name}**\n\n`;
    hoverMarkdown += `Query: \`${traceql}\`\n\n`;
    
    if (stats && stats.traceCount > 0) {
      hoverMarkdown += `**Statistics:**\n`;
      hoverMarkdown += `- Traces: ${stats.traceCount}\n`;
      hoverMarkdown += `- Avg Duration: ${stats.avgDurationMs.toFixed(1)}ms\n`;
      hoverMarkdown += `- Total Duration: ${stats.totalDurationMs.toFixed(0)}ms\n`;
      hoverMarkdown += `- Services: ${Array.from(stats.services).join(', ')}\n\n`;
      
      hoverMarkdown += `**Recent Traces:**\n\n`;
      const maxTraces = Math.min(5, stats.traces.length);
      for (let i = 0; i < maxTraces; i++) {
        const trace = stats.traces[i];
        hoverMarkdown += `${i + 1}. **${trace.rootTraceName}** (${trace.durationMs}ms)\n`;
        hoverMarkdown += `   - Service: ${trace.rootServiceName}, Spans: ${trace.spanCount}\n`;
      }
      if (stats.traces.length > maxTraces) {
        hoverMarkdown += `\n_... and ${stats.traces.length - maxTraces} more traces_\n`;
      }
      hoverMarkdown += `\n`;
    } else {
      hoverMarkdown += `No traces found.\n\n`;
    }
    
    if (backlink) {
      hoverMarkdown += `[🔗 Open in Grafana](${backlink})`;
      console.log('[TempoGrafanaRenderer] Backlink added:', backlink);
    }

    console.log('[TempoGrafanaRenderer] Generated annotation:', { 
      inlineText, 
      hoverLength: hoverMarkdown.length 
    });

    return {
      inlineText,
      hoverMarkdown,
    };
  }

  private async fetchTempoStats(host: string, traceql: string): Promise<TraceStats> {
    console.log('[TempoGrafanaRenderer] fetchTempoStats called');
    console.log('[TempoGrafanaRenderer]   host:', host);
    console.log('[TempoGrafanaRenderer]   traceql:', traceql);
    
    // Parse host (might include protocol)
    const hostUrl = host.startsWith('http') ? host : `http://${host}`;
    console.log('[TempoGrafanaRenderer]   hostUrl:', hostUrl);
    
    // Build search API URL with time range (last hour)
    const searchUrl = `${hostUrl}/api/search?q=${encodeURIComponent(traceql)}`;
    
    console.log('[TempoGrafanaRenderer]   searchUrl:', searchUrl);
    
    try {
      console.log('[TempoGrafanaRenderer] Making fetch request...');
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);
      
      const response = await fetch(searchUrl, {
        method: 'GET',
        headers: {
          'Accept': 'application/json',
        },
        signal: controller.signal,
      });
      
      clearTimeout(timeoutId);
      
      console.log('[TempoGrafanaRenderer] Response received:', {
        status: response.status,
        statusText: response.statusText,
        headers: Object.fromEntries(response.headers.entries())
      });
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error('[TempoGrafanaRenderer] Error response body:', errorText);
        throw new Error(`Tempo API returned status ${response.status}: ${response.statusText}`);
      }
      
      const data = await response.json() as TempoSearchResponse;
      console.log('[TempoGrafanaRenderer] Response parsed:', {
        traceCount: data.traces?.length || 0,
        hasMetrics: !!data.metrics
      });
      
      const stats = this.parseTempoResponse(data);
      console.log('[TempoGrafanaRenderer] Stats parsed:', {
        traceCount: stats.traceCount,
        avgDurationMs: stats.avgDurationMs.toFixed(2),
        services: Array.from(stats.services)
      });
      
      return stats;
    } catch (error) {
      if (error instanceof Error) {
        if (error.name === 'AbortError') {
          console.error('[TempoGrafanaRenderer] Request timed out after 5 seconds');
          throw new Error('Tempo API request timed out after 5 seconds');
        }
        console.error('[TempoGrafanaRenderer] Request failed:', error.message);
        console.error('[TempoGrafanaRenderer] Error stack:', error.stack);
      } else {
        console.error('[TempoGrafanaRenderer] Unknown error:', error);
      }
      throw error;
    }
  }

  private parseTempoResponse(response: TempoSearchResponse): TraceStats {
    const stats: TraceStats = {
      traceCount: 0,
      avgDurationMs: 0,
      totalDurationMs: 0,
      services: new Set(),
      traces: [],
    };

    if (!response.traces || response.traces.length === 0) {
      return stats;
    }

    for (const trace of response.traces) {
      const services = trace.serviceStats ? Object.keys(trace.serviceStats) : [];
      const totalSpans = trace.serviceStats 
        ? Object.values(trace.serviceStats).reduce((sum, stat) => sum + stat.spanCount, 0)
        : 0;

      stats.traces.push({
        traceID: trace.traceID,
        rootServiceName: trace.rootServiceName,
        rootTraceName: trace.rootTraceName,
        durationMs: trace.durationMs,
        startTime: new Date(parseInt(trace.startTimeUnixNano) / 1000000),
        spanCount: totalSpans,
      });

      services.forEach(service => stats.services.add(service));
    }

    stats.traceCount = stats.traces.length;
    stats.totalDurationMs = stats.traces.reduce((sum, trace) => sum + trace.durationMs, 0);
    stats.avgDurationMs = stats.traceCount > 0 ? stats.totalDurationMs / stats.traceCount : 0;

    // Sort by most recent
    stats.traces.sort((a, b) => b.startTime.getTime() - a.startTime.getTime());

    return stats;
  }
}
