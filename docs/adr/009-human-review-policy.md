# 009. 100% human review, then risk-sampled review at factory scale

- Status: accepted
- Date: 2026-12-04

## Context

Wrong product claims and unlicensed media are the costliest failures: account bans, refunds, legal exposure.
Human review is also the largest variable cost per approved asset.

## Decision

Up to the scale tier every asset is reviewed by a person (`REVIEW_POLICY=all`).
At factory scale the policy becomes `risk_sampled:<threshold>:<rate>`: all assets at or above the risk threshold, plus a deterministic sample of the rest, go to a human; the remainder is auto-approved with the policy recorded in the audit log and audited after publishing.
Risk comes from category sensitivity, compliance and QC warnings, claim count, and template novelty.

## Alternatives considered

- Always 100% review: safest, but review dominates cost and staffing at 10,000 per day.
- Model-based approval only: not acceptable for claims accuracy without a proven defect rate.

## Consequences

- Moving to sampled review requires evidence from the scale tier: a defect rate below target on double-reviewed samples.
- The sampling rate tightens if post-publish audits find defects.
