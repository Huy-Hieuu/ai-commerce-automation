import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { evaluateQc, riskScore, routeReview, scriptTexts } from '@aca/core';
import { measure } from '@aca/render';
import { PermanentError } from '../errors.ts';
import { loadItemContext } from '../item-context.ts';
import type { StageHandler } from '../stage-runner.ts';

/** Stage 6: measures the final file and runs automated QC, then scores risk and picks the review route. */
export const qcStage: StageHandler = async ({ item, deps, signal, workDir }) => {
  const { product, rules } = await loadItemContext(deps, item);
  const file = join(workDir, 'video.mp4');
  await writeFile(file, await deps.storage.get(item.outputs.videoKey!));
  const media = await measure(file, signal);
  const report = evaluateQc({
    media,
    cues: item.outputs.cues ?? [],
    texts: scriptTexts(item.script!),
    channel: rules,
  });
  const risk = riskScore({
    category: product.category,
    compliance: item.compliance!,
    qc: report,
    claimsUsed: item.script!.claimsUsed.length,
    newTemplate: false,
  });
  if (!report.passed) {
    const failed = report.checks.filter((check) => check.status === 'fail').map((check) => check.label);
    throw new PermanentError(`QC failed: ${failed.join(', ')}`, { qc: report, risk });
  }
  return {
    patch: {
      qc: report,
      risk,
      reviewRoute: routeReview(item.id, risk, deps.reviewPolicy),
      durationSec: media.durationSec,
    },
    costs: [],
    audit: { lufs: media.integratedLufs, risk },
  };
};
