/** Internal row types for the player status recalculation (spec 025). */

export interface RecalculationResult {
  toActive: number;
  toInactive: number;
}

export interface WindowGameRow {
  id: string;
  status: string;
  date: Date;
  createdAt: Date;
}
