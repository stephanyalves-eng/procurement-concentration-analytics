export interface Row {
  instrument_id: string;
  year: number;
  instrument_type: string;
  modality: string;
  category: string;
  supplier_group_id: string;
  supplier_group_name: string;
  contracted_value_brl: number;
  value_missing_or_zero: number;
}

export interface Filters {
  years: number[];       // empty array = no restriction
  categories: string[];
  modalities: string[];
}

export interface GroupTotal { id: string; name: string; value: number }

export interface Concentration {
  total: number;
  instruments: number;
  groups: number;
  top5Share: number;
  top10Share: number;
  hhi: number;
  coreCount: number;      // smallest number of groups whose cumulative value reaches 80%
  corePctOfGroups: number;
  isEmpty: boolean;       // no rows, or total value is zero: shares are undefined and reported as 0
}

export interface ParetoPoint { rank: number; cumulativeShare: number; groupId: string; name: string }
