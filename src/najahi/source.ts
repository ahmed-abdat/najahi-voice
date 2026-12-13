import {readFile} from 'node:fs/promises';
import {normNumber, numberShardKey} from './normalize.ts';
import type {ResultRecord, ResultSource} from './types.ts';

/** Synthetic candidates for judges and the demo video. No real student data. */
export class DemoSource implements ResultSource {
  private cache: Record<string, Record<string, ResultRecord>> = {};
  async lookup(edition: string, raw: string) {
    const norm = normNumber(raw);
    if (!norm) return null;
    if (!this.cache[edition]) {
      try {
        const file = new URL(`../../data/demo/${edition}.json`, import.meta.url);
        this.cache[edition] = JSON.parse(await readFile(file, 'utf8'));
      } catch {
        this.cache[edition] = {};
      }
    }
    return this.cache[edition][norm] ?? null;
  }
}

/**
 * Reads the same public static shards that najahi.hululsoft.mr serves:
 *   /data/<edition>/live.json      (version pointer, may carry artifactBase)
 *   /data/<edition>/manifest.json  (shardCount)
 *   /data/<edition>/r/<n>.json     (n = candidate number % shardCount)
 * TODO day 2: confirm the exact manifest path and ?v= versioning against src/lib/results.ts in the Najahi repo.
 */
export class NajahiHttpSource implements ResultSource {
  private manifests = new Map<string, {shardCount: number; prefix: string; v: string}>();
  private shards = new Map<string, Record<string, ResultRecord>>();
  constructor(private base: string) {}

  private async json<T>(url: string): Promise<T | null> {
    const res = await fetch(url, {signal: AbortSignal.timeout(4000)});
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`Najahi data ${res.status} for ${url}`);
    return (await res.json()) as T;
  }

  private async manifest(edition: string) {
    const hit = this.manifests.get(edition);
    if (hit) return hit;
    const root = `${this.base.replace(/\/$/, '')}/data/${edition}`;
    const live = await this.json<{dataVersion?: string; artifactBase?: string}>(`${root}/live.json`);
    const prefix = live?.artifactBase ? `${root}/${live.artifactBase}` : root;
    const v = live?.dataVersion && live.dataVersion !== 'v1' ? `?v=${live.dataVersion}` : '';
    const m = await this.json<{shardCount: number}>(`${prefix}/manifest.json${v}`);
    if (!m) throw new Error(`no manifest for ${edition}`);
    const entry = {shardCount: m.shardCount, prefix, v};
    this.manifests.set(edition, entry);
    return entry;
  }

  async lookup(edition: string, raw: string) {
    const norm = normNumber(raw);
    if (!norm) return null;
    const m = await this.manifest(edition);
    const url = `${m.prefix}/r/${numberShardKey(norm, m.shardCount)}.json${m.v}`;
    let shard = this.shards.get(url);
    if (!shard) {
      shard = (await this.json<Record<string, ResultRecord>>(url)) ?? {};
      this.shards.set(url, shard);
    }
    return shard[norm] ?? null;
  }
}

export function makeSource(): ResultSource {
  return process.env.DATA_SOURCE === 'najahi'
    ? new NajahiHttpSource(process.env.NAJAHI_DATA_BASE ?? 'https://najahi.hululsoft.mr')
    : new DemoSource();
}
