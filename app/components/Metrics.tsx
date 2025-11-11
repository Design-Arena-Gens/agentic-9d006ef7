"use client";

import { MetricsSummary } from '@lib/types';

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="metric vstack">
      <div className="badge">{label}</div>
      <div style={{ fontSize: 22, fontWeight: 800 }}>{value}</div>
    </div>
  );
}

export default function Metrics({ m }: { m: MetricsSummary | null }) {
  if (!m) return null;
  return (
    <div className="metrics">
      <Metric label="Avg Waiting Time" value={`${m.averageWaitingTime.toFixed(2)}`} />
      <Metric label="Avg Turnaround Time" value={`${m.averageTurnaroundTime.toFixed(2)}`} />
      <Metric label="Throughput" value={`${m.throughput.toFixed(3)} / time-unit`} />
      <Metric label="CPU Utilization" value={`${(m.cpuUtilization * 100).toFixed(1)}%`} />
    </div>
  );
}
