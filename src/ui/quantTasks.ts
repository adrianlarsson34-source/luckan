import type { QuantItem, Source } from "../core/quant.ts";
import { quantTasks } from "../core/reading.ts";
import raw from "../data/kvant.json";

/** All tasks in the quantitative part. Import it only from pages that are fetched when they are opened, since the file is large. */
export const QUANT_TASKS = quantTasks(raw as unknown as { sources: Source[]; tasks: QuantItem[] });
