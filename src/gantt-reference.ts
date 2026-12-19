import {
  createDefaultTaskTableColumn,
  type GanttPluginConfig,
  GanttPlugin,
} from '@revolist/gantt';
import { CALENDAR_ID, ganttAssignments, ganttCalendar, ganttResources, ganttTasks, resources } from './data';
import '@revolist/gantt/styles.css';

export function mountGanttReference(container: HTMLElement) {
  const ganttConfig: GanttPluginConfig = {
    id: 'benchmark',
    name: 'Scheduling benchmark',
    version: '1',
    currency: 'USD',
    timeZone: 'UTC',
    primaryCalendarId: CALENDAR_ID,
    updatedAt: '2026-07-30T00:00:00.000Z',
    zoomPreset: 'day-week',
    resourcePlanning: {
      enabled: true,
      visibleResourceIds: resources.map(({ id }) => id),
      loadGranularity: 'day',
      capacityDisplay: 'line',
      overAllocationDisplay: 'highlight',
    },
  };

  const gantt = Object.assign(document.createElement('revo-grid'), {
    id: 'gantt-grid',
    theme: 'compact',
    plugins: [GanttPlugin],
    gantt: ganttConfig,
    ganttCalendars: [ganttCalendar],
    ganttResources: structuredClone(ganttResources),
    ganttAssignments: structuredClone(ganttAssignments),
    columns: [
      createDefaultTaskTableColumn('name'),
      createDefaultTaskTableColumn('resourceRole'),
      createDefaultTaskTableColumn('resourceLoadSummary'),
    ].filter(Boolean),
  });
  container.append(gantt);
  gantt.source = structuredClone(ganttTasks);
}
