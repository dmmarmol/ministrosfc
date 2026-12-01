/**
 * Central barrel export for all CMS types.
 * This file serves as a single entry point for importing domain-specific types.
 *
 * Usage:
 *   import type { TopScorerDTO, TeamStatsQuery } from "../types";
 *   import type * as StatisticsTypes from "../types/statistics";
 */

export * from "./statistics";
export * from "./participants";
export * from "./settings";
export * from "./players";
