/// <reference lib="webworker" />
/** Worker độ phủ (theo mẫu `eovi-demo/src/coverage/worker.ts`): nhận job, trả kết quả kèm mặt nạ (transfer, không copy). */
import { computeCoverage, type CoverJob } from './compute';

self.onmessage = (ev: MessageEvent<{ id: number; job: CoverJob }>) => {
  const { id, job } = ev.data;
  try {
    const result = computeCoverage(job);
    (self as unknown as Worker).postMessage({ id, result }, result.map((r) => r.mask.buffer));
  } catch (e) {
    (self as unknown as Worker).postMessage({ id, error: String((e as Error)?.message || e) });
  }
};
