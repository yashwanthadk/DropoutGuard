import { AlertTriangle } from 'lucide-react';

interface AtRiskBadgeProps {
  reason?: string | null;
  compact?: boolean;
}

export function AtRiskBadge({ reason, compact = false }: AtRiskBadgeProps) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300 whitespace-nowrap shrink-0"
      title={reason ? `At Risk: ${reason}` : 'At Risk'}
    >
      <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-600 dark:text-rose-400" aria-hidden="true" />
      <span>At Risk</span>
      {!compact && reason && (
        <>
          <span aria-hidden="true" className="text-rose-400 dark:text-rose-600">
            ·
          </span>
          <span className="font-normal">{reason}</span>
        </>
      )}
    </span>
  );
}
