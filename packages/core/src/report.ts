/** Shared shape of compliance and QC reports: a list of named checks with a verdict each. */
export type CheckStatus = 'pass' | 'warn' | 'fail';

export interface Check {
  id: string;
  label: string;
  status: CheckStatus;
  detail: string;
}

export interface Report {
  passed: boolean;
  checks: Check[];
}

export function toReport(checks: Check[]): Report {
  return { passed: checks.every((check) => check.status !== 'fail'), checks };
}

export function countStatus(report: Report, status: CheckStatus): number {
  return report.checks.filter((check) => check.status === status).length;
}
