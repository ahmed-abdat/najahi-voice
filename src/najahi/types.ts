/**
 * The public fields of one Najahi result, same short keys as Najahi's data shards
 * (OfficialResultRecord + precomputed ranks). Only official-public fields: no NNI, no birth date.
 */
export type ResultRecord = {
  n: string; // candidate number
  f?: string | null; // name, French
  a?: string | null; // name, Arabic
  s?: string | null; // série
  m?: number | null; // average /20
  d: string; // decision: admis | ajourne | sessionnaire | absent | elimine | admis-conc | cert-only | unknown
  wf?: string | null; // wilaya fr
  wa?: string | null; // wilaya ar
  sf?: string | null; // school fr
  sa?: string | null; // school ar
  rn?: number; // national rank
  rw?: number; // wilaya rank (same série)
  tw?: number;
  rs?: number; // school rank (same série)
  ts?: number;
  rse?: number; // série rank, nationwide
  tse?: number;
};

export type Lang = 'ar' | 'fr';

export interface ResultSource {
  lookup(edition: string, candidateNumber: string): Promise<ResultRecord | null>;
}
