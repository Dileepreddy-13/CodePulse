/**
 * Priority-Tier Adaptive Load Shedder (Issue #8523)
 */

export type TrafficPriority = 'critical' | 'normal' | 'low';

export interface LoadMetrics {
  cpuUtilization: number; // 0..1
  p95LatencyMs: number;
}

export interface LoadShedDecision {
  allow: boolean;
  priority: TrafficPriority;
  reason: string;
}

/**
 * Classifies routes so health/auth traffic remains protected under spikes
 * while analytics/background traffic is shed first.
 */
export function classifyRequestPriority(pathname: string): TrafficPriority {
  const path = pathname.toLowerCase();
  if (path.startsWith('/api/health') || path.startsWith('/api/auth')) {
    return 'critical';
  }
  if (path.startsWith('/api/analytics') || path.startsWith('/api/export')) {
    return 'low';
  }
  return 'normal';
}

export function shouldAllowRequestUnderLoad(
  priority: TrafficPriority,
  metrics: LoadMetrics,
): LoadShedDecision {
  if (priority === 'critical') {
    return { allow: true, priority, reason: 'critical_priority_protected' };
  }
  if (priority === 'low' && (metrics.cpuUtilization >= 0.7 || metrics.p95LatencyMs >= 400)) {
    return { allow: false, priority, reason: 'shed_low_priority_under_pressure' };
  }
  if (priority === 'normal' && (metrics.cpuUtilization >= 0.9 || metrics.p95LatencyMs >= 1_000)) {
    return { allow: false, priority, reason: 'shed_normal_priority_overload' };
  }
  return { allow: true, priority, reason: 'within_capacity' };
}
