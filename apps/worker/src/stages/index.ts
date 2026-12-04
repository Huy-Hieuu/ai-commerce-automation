import type { PipelineStage } from '@aca/core';
import type { StageHandler } from '../stage-runner.ts';
import { captionStage } from './caption.ts';
import { complianceStage } from './compliance.ts';
import { qcStage } from './qc.ts';
import { renderStage } from './render.ts';
import { scriptStage } from './script.ts';
import { sourceStage } from './source.ts';

export const STAGE_HANDLERS: Record<PipelineStage, StageHandler> = {
  script: scriptStage,
  source: sourceStage,
  compliance: complianceStage,
  render: renderStage,
  caption: captionStage,
  qc: qcStage,
};
