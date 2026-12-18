import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Connect, Plugin } from 'vite';
import { schedulerAssignments, schedulerAvailability, schedulerEvents, schedulerResources } from './data';

export const SCHEDULER_FIXTURE_PATH = '/api/scheduler-fixture';

const serveFixture: Connect.NextHandleFunction = (request: IncomingMessage, response: ServerResponse, next) => {
  const url = new URL(request.url ?? '/', 'http://localhost');
  if (url.pathname !== SCHEDULER_FIXTURE_PATH) return next();
  if (request.method !== 'GET') {
    response.writeHead(405, { Allow: 'GET' });
    response.end();
    return;
  }
  const start = url.searchParams.get('start');
  const end = url.searchParams.get('end');
  const filterRange = ({ startDateTime, endDateTime }: { startDateTime: string; endDateTime: string }) =>
    (!start || Date.parse(endDateTime) > Date.parse(start)) &&
    (!end || Date.parse(startDateTime) < Date.parse(end));
  const events = schedulerEvents.filter(filterRange);
  const eventIds = new Set(events.map(({ id }) => id));
  const assignments = schedulerAssignments.filter(({ eventId }) => eventIds.has(eventId));
  const resources = schedulerResources.map(resource =>
    resource.id === 'ravi' ? { ...resource, calendarId: 'rehearsal-weekdays' } : resource);
  const slices = { events: { events, assignments }, resources: { resources },
    availability: { availability: schedulerAvailability.filter(filterRange) } };
  const kind = url.searchParams.get('kind');
  const data = url.searchParams.get('format') === 'bryntum' ? {
    success: true,
    resources: { rows: resources.map(({ id, name }) => ({ id, name })) },
    events: { rows: events.map(row => ({
      id: row.id, name: row.title, startDate: row.startDateTime,
      endDate: row.endDateTime, manuallyScheduled: true,
    })) },
    assignments: { rows: [
      ...assignments,
      ...events.flatMap(({ id, resourceId }) => resourceId != null
        ? [{ id: String(id) + ':' + String(resourceId), eventId: id, resourceId }] : []),
    ] },
  } : kind === 'resources' || kind === 'availability' ? slices[kind] : slices.events;
  response.writeHead(200, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  response.end(JSON.stringify(data));
};

export function localFixtureApi(): Plugin {
  return {
    name: 'local-scheduler-fixture',
    configureServer(server) { server.middlewares.use(serveFixture); },
    configurePreviewServer(server) { server.middlewares.use(serveFixture); },
  };
}
