import { Injectable, Logger } from '@nestjs/common';

/**
 * Best-effort text embeddings from Ollama. Used to store a vector per time entry
 * so the AI worker can match new entries to similar past work.
 *
 * Returns null on any failure. Embeddings are optional, so callers must not
 * fail a request because of them.
 */
@Injectable()
export class EmbeddingService {
  private readonly logger = new Logger(EmbeddingService.name);
  private readonly ollamaUrl = process.env.OLLAMA_URL || 'http://localhost:11434';
  private readonly model = process.env.OLLAMA_EMBED_MODEL || 'nomic-embed-text';

  async embed(text: string): Promise<number[] | null> {
    if (!text || !text.trim()) return null;
    try {
      const res = await fetch(`${this.ollamaUrl}/api/embeddings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: this.model, prompt: text }),
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) return null;
      const data = (await res.json()) as { embedding?: number[] };
      return Array.isArray(data.embedding) && data.embedding.length > 0 ? data.embedding : null;
    } catch (err: any) {
      this.logger.warn(`Embedding unavailable: ${err.message}`);
      return null;
    }
  }
}

/** Formats a vector as a pgvector literal, e.g. "[0.1,0.2]". */
export function toVectorLiteral(values: number[]): string {
  return `[${values.join(',')}]`;
}
