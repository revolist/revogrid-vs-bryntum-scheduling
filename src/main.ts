import { defineCustomElements } from '@revolist/revogrid/loader';
import { EventSchedulerPlugin, type EventSchedulerConfig } from '@revolist/scheduler';
import {
  DATE_RANGE,
  createScaleFixture,
  resources,
  schedulerAssignments,
  schedulerAvailability,
  schedulerEvents,
  schedulerResources,
  versions,
} from './data';
import '@revolist/revogrid-pro/styles.css';
import '@revolist/scheduler/styles.css';
import './styles.css';

defineCustomElements();

const isPagesBuild = import.meta.env.MODE === 'pages';
const params = new URLSearchParams(location.search);
const remote = !isPagesBuild && params.get('remote') === '1';
const scale = !remote && params.get('scale') === '1' ? createScaleFixture() : null;

const fixtureUrl = '/api/scheduler-fixture';
async function fetchFixture(kind: 'events' | 'resources' | 'availability', request: {
  startDateTime?: string; endDateTime?: string; signal: AbortSignal;
}) {
  const url = new URL(fixtureUrl, location.origin);
  url.searchParams.set('kind', kind);
  if (request.startDateTime) url.searchParams.set('start', request.startDateTime);
  if (request.endDateTime) url.searchParams.set('end', request.endDateTime);
  const response = await fetch(url, { signal: request.signal });
  if (!response.ok) throw new Error('Could not load the release fixture (' + response.status + ')');
  return response.json();
}
const app = document.querySelector<HTMLDivElement>('#app');
if (!app) throw new Error('Missing #app');

app.innerHTML = `
  <main>
    <header>
      <h1>${isPagesBuild ? 'RevoGrid scheduling surfaces' : 'RevoGrid vs Bryntum: resource scheduling'}</h1>
      <p>${isPagesBuild
        ? 'This public reference includes RevoGrid Scheduler and Gantt. The paired evaluation runs locally from the comparison repository.'
        : 'Schedule the same release work on both event timelines. The Gantt reference is project planning, not the RevoGrid Scheduler implementation.'}</p>
      <nav aria-label="Comparison sections">
        <a href="#scheduler-surface">RevoGrid Scheduler</a> ·
        ${isPagesBuild ? '' : '<a href="#bryntum-surface">Bryntum Scheduler</a> ·'}
        <a href="${scale ? './' : '?scale=1'}">${scale ? 'Release fixture' : 'Virtualization fixture'}</a> ·
        ${isPagesBuild ? '' : '<a href="?remote=1">HTTP fixture</a> ·'}
        <a href="#gantt-surface">RevoGrid Gantt reference</a>
      </nav>
    </header>

    ${remote ? '<p id="remote-note">Read-only HTTP fixture: both schedulers load this weekly dataset from the local demo endpoint. No writes or production backend are demonstrated.</p>' : ''}
    <section id="scheduler-surface" data-plugin="EventSchedulerPlugin">
      <small>Operational scheduling</small>
      <h2>RevoGrid Event Scheduler — resource timeline</h2>
      <code>import { EventSchedulerPlugin } from '@revolist/scheduler';</code>
      <p>Core ${versions.revoGrid} + Scheduler ${versions.revoScheduler} public trial. Production: RevoGrid Pro Advanced.</p>
      ${remote || scale ? '' : `<p>
        Drag <strong>Hotfix deploy</strong> from Alex to Nina on Aug 5.
        <span class="overlap">Warning icon = overlap or over capacity</span>
        <span class="blocked">Pink = unavailable</span>
      </p>
      <p>Then try moving it to Nina’s pink Friday slot: the drop should be rejected. Release notes is one event assigned to Sam and Lisa. Double-click an event to edit it, drag either edge to resize it, or drag an empty range to create a draft.</p>
      <p>Ravi’s weekend is closed. Drop his regression pass on Saturday to test rejection, not automatic rollover. The handoff link is visual; changing an event here does not reschedule another event.</p>`}
      <p><button type="button" id="zoom-scheduler">Zoom in</button> <button type="button" id="create-series">Create 3 daily readiness checks</button></p>
      <output id="series-status" aria-live="polite"></output>
      <output id="status" aria-live="polite">Ready — move Hotfix deploy to Nina.</output>
      <div class="demo-grid-frame"><div id="scheduler-mount"></div></div>
    </section>
    ${isPagesBuild ? '' : `<section id="bryntum-surface">
      <small>Operational scheduling</small>
      <h2>Bryntum Scheduler — resource timeline</h2>
      <p>Scheduler Enterprise ${versions.bryntum}, evaluation build without a license key. The basic resource-timeline interactions shown here do not require Enterprise’s scheduling engine.</p>
      <p>${remote ? 'Read-only data is loaded over HTTP with the native project transport.' : scale
        ? 'Scroll to Release team 500. The same 500 resources and 2,000 events are used in both panels.'
        : 'Use the same Hotfix deploy move and Friday rejection. Release notes is assigned to Sam and Lisa. Double-click to edit, drag an edge to resize, or drag an empty range to create an event.'}</p>
      ${remote || scale ? '' : '<p>For a recurring master, create a readiness check on Lisa’s Monday row, then choose Repeat → Daily and save.</p>'}
      <div id="bryntum-mount"></div>
    </section>`}
    <section id="gantt-surface" data-plugin="GanttPlugin">
      <small>Project-planning reference</small>
      <h2>RevoGrid Gantt — resource-planning view</h2>
      <code>import { GanttPlugin } from '@revolist/gantt';</code>
      <p>Gantt ${versions.revoScheduler} public trial; production requires Pro Advanced. Resource rows, daily load, capacity lines, and over-allocation. This is a current reference, not a replay of the article’s exact data.</p>
      <div class="demo-grid-frame"><div id="gantt-mount"></div></div>
      <p>Run focused reproductions of the article’s project-scheduling cases. Inspect recalculated dates, work and conflict diagnostics. These probes are not Scheduler interactions.</p>
      <button type="button" id="run-gantt-cases">Run Gantt engine cases 2 and 13</button>
      <button type="button" id="run-more-gantt-cases">Run Gantt engine cases 1, 5, 6 and 10</button>
      <pre id="gantt-case-results" aria-live="polite"></pre>
    </section>

  </main>
`;

function createGrid(
  id: string,
  plugin: typeof EventSchedulerPlugin,
) {
  const grid = document.createElement('revo-grid');
  Object.assign(grid, {
    id,
    theme: 'compact',
    plugins: [plugin],
  });
  return grid;
}

function mountGrid(
  mountId: string,
  grid: HTMLRevoGridElement,
  source: HTMLRevoGridElement['source'],
) {
  document.querySelector(`#${mountId}`)?.append(grid);
  grid.source = source;
}

const schedulerConfig: EventSchedulerConfig = {
  view: 'resourceTimeline',
  weekStartDate: DATE_RANGE.start,
  timeZone: 'UTC',
  dateRange: DATE_RANGE,
  slotMinutes: 1440,
  snapMinutes: 1440,
  timeRange: { start: '00:00', end: '24:00' },
  editable: !remote,
  remote: remote ? {
    mode: 'remote',
    loadEvents: request => fetchFixture('events', request),
    loadResources: request => fetchFixture('resources', request),
    loadAvailability: request => fetchFixture('availability', request),
  } : undefined,
  allowMove: !remote,
  allowCreate: !remote,
  allowResize: !remote,
  allowDelete: !remote,
  createMode: 'editor',
  eventEditorOpenOnEventDoubleClick: !remote,
  eventEditorOpenOnSlotClick: !remote,
  eventEditor: remote ? false : undefined,
  allowMultiResourceAssignment: true,
  nonWorkingTime: { workingDays: [0, 1, 2, 3, 4, 5, 6] },
  calendars: {
    primaryCalendarId: 'release-24x7',
    calendars: [{
      id: 'release-24x7',
      name: 'Release coverage: 24/7',
      timeZone: 'UTC',
      workingDays: [1, 2, 3, 4, 5, 6, 7],
      holidays: [],
      hoursPerDay: 24,
      workingHours: { start: '00:00', end: '24:00' },
    }, {
      id: 'rehearsal-weekdays',
      name: 'Ravi: Mon–Fri',
      timeZone: 'UTC',
      workingDays: [1, 2, 3, 4, 5],
      holidays: [],
      hoursPerDay: 24,
      workingHours: { start: '00:00', end: '24:00' },
    }],
  },
  dependencies: [{ predecessorEventId: 'design-handoff', successorEventId: 'hotfix-deploy' }],
  rowSize: 68,
  resourceColumnSize: matchMedia('(max-width: 640px)').matches ? 144 : 210,
  timelineColumnSize: 124,
  eventLayout: 'stack',
  currentTimeMarker: false,
  continuationLabels: false,
  customization: {
    events: {
      className: ({ event }) => event.id === 'hotfix-deploy' ? 'release-hotfix' : undefined,
    },
  },
  templates: [{
    id: 'release-readiness',
    title: 'Release readiness check',
    durationMinutes: 1440,
    resourceId: 'lisa',
  }],
  conflicts: {
    enabled: true,
    policy: 'mark',
    scope: 'same-resource',
    rules: {
      overlap: 'warning',
      'resource-over-capacity': 'warning',
      'blocked-time': 'error',
      'outside-availability': 'error',
    },
  },
  resourceMetaFormatter: ({ role }) => role ?? '',
};

const scheduler = Object.assign(
  createGrid('event-scheduler-grid', EventSchedulerPlugin),
  {
    eventScheduler: schedulerConfig,
    eventSchedulerResources: remote ? [] : scale?.resources ?? schedulerResources.map(resource =>
      resource.id === 'ravi' ? { ...resource, calendarId: 'rehearsal-weekdays' } : resource),
    eventSchedulerAssignments: scale || remote ? [] : schedulerAssignments,
    eventSchedulerAvailability: scale || remote ? [] : schedulerAvailability,
  },
);
mountGrid('scheduler-mount', scheduler, structuredClone(remote ? [] : scale?.events ?? schedulerEvents));

scheduler.addEventListener('event-scheduler-event-changed', (event) => {
  const changed = event.detail.event;
  if (event.detail.action !== 'move' || changed.id !== 'hotfix-deploy') return;
  const name = resources.find(({ id }) => id === changed.resourceId)?.name;
  document.querySelector('#status')!.textContent =
    `Moved — Hotfix deploy is assigned to ${name}.`;
});

const getScheduler = async () => (await scheduler.getPlugins())
  .find((candidate): candidate is EventSchedulerPlugin => candidate instanceof EventSchedulerPlugin);
document.querySelector('#zoom-scheduler')!.addEventListener('click', async () => {
  (await getScheduler())?.zoomIn();
});
const createSeries = document.querySelector<HTMLButtonElement>('#create-series')!;
createSeries.addEventListener('click', async () => {
  const plugin = await getScheduler();
  if (!plugin) return;
  const status = document.querySelector('#series-status')!;
  try {
    const created = plugin.createRecurringEvents({
      templateId: 'release-readiness',
      startDateTime: '2026-08-03T00:00:00.000Z',
      seriesId: 'release-readiness-series',
      recurrence: { frequency: 'daily', count: 3 },
    });
    status.textContent = `Created ${created.length} daily occurrences from one template.`;
    createSeries.disabled = created.length > 0;
  } catch (error) {
    status.textContent = error instanceof Error ? error.message : 'Could not create series.';
  }
});

if (remote) {
  createSeries.hidden = true;
  document.querySelector('#status')!.textContent = 'Loading the same weekly release fixture over HTTP.';
  scheduler.addEventListener('event-scheduler-remote-load-success', () => {
    document.querySelector('#status')!.textContent = 'Weekly fixture loaded over HTTP (read-only).';
  });
  scheduler.addEventListener('event-scheduler-remote-load-error', () => {
    document.querySelector('#status')!.textContent = 'Could not load the HTTP fixture. Reload to try again.';
  });
}
if (scale) {
  document.querySelector('#scheduler-surface')?.setAttribute('data-fixture', 'scale');
  createSeries.hidden = true;
  document.querySelector('#status')!.textContent =
    '500 resources and 2,000 events. Scroll either timeline to inspect records near the end. This is a virtualization smoke fixture, not a timing ranking.';
}
function mountWhenNear(container: HTMLElement, mount: () => Promise<void>) {
  const observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    observer.disconnect();
    mount().catch((error: unknown) => {
      container.textContent = 'Could not load this timeline. Check the browser console.';
      console.error(error);
    });
  }, { rootMargin: '120px' });
  observer.observe(container);
}

if (import.meta.env.MODE !== 'pages') {
  const bryntumMount = document.querySelector<HTMLElement>('#bryntum-mount')!;
  mountWhenNear(bryntumMount, async () => {
    const { mountBryntum } = await import('./bryntum');
    mountBryntum(bryntumMount, {
      enforceBlocked: true,
      fixture: scale ?? undefined,
      remoteUrl: remote ? fixtureUrl + '?format=bryntum' : undefined,
    });
  });
}
const ganttMount = document.querySelector<HTMLElement>('#gantt-mount')!;
mountWhenNear(ganttMount, async () => {
  const { mountGanttReference } = await import('./gantt-reference');
  mountGanttReference(ganttMount);
});

function onGanttCaseClick(id: string, more: boolean) {
  document.querySelector(id)!.addEventListener('click', async () => {
    const output = document.querySelector('#gantt-case-results')!;
    try {
      const cases = await import('./gantt-article-cases');
      output.textContent = JSON.stringify(more
        ? cases.reproduceMoreGanttArticleCases()
        : cases.reproduceGanttArticleCases(), null, 2);
    } catch (error) {
      output.textContent = error instanceof Error ? error.message : 'Could not run engine cases.';
    }
  });
}
onGanttCaseClick('#run-gantt-cases', false);
onGanttCaseClick('#run-more-gantt-cases', true);
