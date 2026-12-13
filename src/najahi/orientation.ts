import {readFile} from 'node:fs/promises';

/**
 * University programmes a Bac holder can aim for, from the same public data as Najahi's orientation page
 * (official MESRS catalogue + last year's last admitted average per Bac série).
 * Only aggregate, public programme data: no candidate data.
 */
type Snapshot = {
  catalogue: {code: string; institution: {ar: string; fr: string}; formation: {ar: string; fr: string}; country: string}[];
  references: {programCode: string; bacType: string; lastAverage: number | null; totalOrientations?: number; isFull?: boolean}[];
};

export type ProgramMatch = {
  programme: string;
  institution: string;
  country: string; // MR, or the country abroad
  lastAdmittedAverage: number;
  studentsOriented?: number;
  status: 'within_reach' | 'just_above';
};

export class Orientation {
  private data: Promise<Snapshot>;
  constructor(path = process.env.ORIENTATION_SNAPSHOT_PATH) {
    const file = path ? path : new URL('../../data/orientation/mesrs-2025.json', import.meta.url);
    this.data = readFile(file, 'utf8').then((t) => JSON.parse(t) as Snapshot);
  }

  /**
   * Programmes with a published reference for the same série. "within_reach" means last year's last admitted
   * average was at or below the student's average; "just_above" means up to 1 point above. Never a guarantee.
   */
  async match(serie: string, average: number, lang: 'ar' | 'fr', limit = 6): Promise<ProgramMatch[]> {
    const {catalogue, references} = await this.data;
    const byCode = new Map(catalogue.map((p) => [p.code, p]));
    return references
      .filter((r) => r.bacType === serie && r.lastAverage != null && r.lastAverage <= average + 1)
      .map((r) => {
        const p = byCode.get(r.programCode);
        if (!p) return null;
        return {
          programme: p.formation[lang],
          institution: p.institution[lang],
          country: p.country,
          lastAdmittedAverage: r.lastAverage!,
          studentsOriented: r.totalOrientations,
          status: r.lastAverage! <= average ? 'within_reach' : 'just_above',
        } as ProgramMatch;
      })
      .filter((m): m is ProgramMatch => m !== null)
      .sort((a, b) => b.lastAdmittedAverage - a.lastAdmittedAverage)
      .slice(0, limit);
  }
}
