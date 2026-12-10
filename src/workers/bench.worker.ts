import * as Comlink from 'comlink';
import { runBenchmark } from '@/engine/benchmark';
import { templateById } from '@/engine/templates';

/** The benchmark refits hundreds of models, so it runs off the main thread. */
const api = {
  run(templateId: string, runs: number, onProgress: (done: number, total: number) => void) {
    const t = templateById(templateId);
    if (!t) throw new Error(`No starter called ${templateId}`);
    return runBenchmark(t.schema, t.truth, { runs, onProgress });
  },
};
export type BenchApi = typeof api;
Comlink.expose(api);
