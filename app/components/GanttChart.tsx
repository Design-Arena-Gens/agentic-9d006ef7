"use client";

import { ScheduledSlice } from '@lib/types';

function colorFor(id: string) {
  if (id === 'IDLE') return '#334155';
  const hash = [...id].reduce((a, c) => a + c.charCodeAt(0), 0);
  const hue = hash % 360;
  return `hsl(${hue} 70% 55%)`;
}

export default function GanttChart({ slices, total }: { slices: ScheduledSlice[]; total: number }) {
  return (
    <div className="card vstack">
      <h2>Gantt Chart</h2>
      <div className="gantt">
        {slices.map((s, i) => {
          const widthPct = total > 0 ? ((s.end - s.start) / total) * 100 : 0;
          const label = `${s.processId}`;
          return (
            <div
              key={i}
              className="slice"
              title={`${label}: ${s.start} - ${s.end}`}
              style={{ width: `${Math.max(1, widthPct)}%`, background: colorFor(s.processId) }}
            >
              {widthPct > 6 ? label : ''}
            </div>
          );
        })}
      </div>
    </div>
  );
}
