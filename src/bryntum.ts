import { Scheduler, type EventModel } from '@bryntum/scheduler-enterprise';
import '@bryntum/core-enterprise/fontawesome/css/fontawesome.css';
import '@bryntum/core-enterprise/fontawesome/css/solid.css';
import '@bryntum/scheduler-enterprise/scheduler.css';
import '@bryntum/scheduler-enterprise/stockholm-light.css';
import type {
  EventSchedulerAssignmentEntity, EventSchedulerAvailabilityEntity,
  EventSchedulerEventEntity, EventSchedulerResourceEntity,
} from '@revolist/scheduler';
import { DATE_RANGE, schedulerResources, schedulerAvailability, schedulerEvents, schedulerAssignments } from './data';

export const BRYNTUM_VERSION = '8.0.3';
type Id = string | number;

const utc = (iso: string) => new Date(iso);
const intersects = (aStart: Date, aEnd: Date, bStart: Date, bEnd: Date) =>
  aStart < bEnd && bStart < aEnd;
type Fixture = {
  resources: readonly EventSchedulerResourceEntity[];
  events: readonly EventSchedulerEventEntity[];
  availability?: readonly EventSchedulerAvailabilityEntity[];
  assignments?: readonly EventSchedulerAssignmentEntity[];
};

const defaultFixture = {
  resources: schedulerResources,
  events: schedulerEvents,
  availability: [
    ...schedulerAvailability,
    // Same visible weekend policy as RevoGrid's Ravi weekday calendar. In this fixed
    // operational fixture this is app-validated availability, not date recalculation.
    {
      id: 'ravi-weekend',
      kind: 'blocked',
      resourceId: 'ravi',
      title: 'Weekend',
      startDateTime: '2026-08-08T00:00:00.000Z',
      endDateTime: '2026-08-10T00:00:00.000Z',
    },
  ] satisfies EventSchedulerAvailabilityEntity[],
  assignments: schedulerAssignments,
};

/** Enterprise package; the app, not the shaded range, enforces blocked bookings. */
export function mountBryntum(container: HTMLElement, options: { fixture?: Fixture; enforceBlocked?: boolean; remoteUrl?: string } = {}) {
  const { resources, events, availability: ranges = [], assignments = [] } = options.fixture ?? defaultFixture;
  const availability = ranges.map((range) => ({
    ...range,
    start: utc(range.startDateTime),
    end: utc(range.endDateTime),
  }));
  const blockedOn = (id: Id, start: Date, end: Date) =>
    availability.some((block) => block.kind === 'blocked' &&
      (block.resourceId === id || block.resourceIds?.includes(id)) &&
      intersects(start, end, block.start, block.end));
  const endDate = utc(`${DATE_RANGE.end}T00:00:00Z`);
  endDate.setUTCDate(endDate.getUTCDate() + 1);
  const allowBooking = (ids: Id[], start: Date, end: Date) =>
    start < end && (!options.enforceBlocked || !ids.some((id) => blockedOn(id, start, end)));
  const assignedIds = (record: EventModel) => record.resources.map((resource) => resource.id);
  const explicit = new Map<Id, Id[]>();
  for (const { eventId, resourceId } of assignments) {
    const ids = explicit.get(eventId);
    if (ids) ids.push(resourceId);
    else explicit.set(eventId, [resourceId]);
  }
  const eventAssignments = events.flatMap((event) => {
    const ids = explicit.get(event.id) ??
      event.resourceIds ?? (event.resourceId == null ? [] : [event.resourceId]);
    return ids.map((resourceId) => ({
      id: `${event.id}:${resourceId}`,
      eventId: event.id,
      resourceId,
    }));
  });
  return new Scheduler({
    appendTo: container,
    tier: 'enterprise',
    readOnly: Boolean(options.remoteUrl),
    timeZone: 'UTC',
    height: 478,
    rowHeight: 68,
    barMargin: 6,
    startDate: utc(`${DATE_RANGE.start}T00:00:00Z`),
    endDate,
    viewPreset: {
      base: 'dayAndWeek',
      tickWidth: 124,
      timeResolution: { unit: 'day', increment: 1 },
    },
    snap: true,
    snapRelativeToEventStartDate: true,
    forceFit: false,
    eventLayout: 'stack',
    enableRecurringEvents: true,
    allowOverlap: true,
    // These are bookings, not workload tasks: preserve elapsed dates, including weekends.
    project: {
      timeZone: 'UTC',
      ...(options.remoteUrl ? {
        autoLoad: true,
        transport: { load: { url: options.remoteUrl } },
      } : {
        resources: resources.map(({ id, name }) => ({ id, name })),
        events: events.map((event) => ({
          id: event.id,
          name: event.title,
          startDate: utc(event.startDateTime),
          endDate: utc(event.endDateTime),
          manuallyScheduled: true,
        })),
        assignments: eventAssignments,
      }),
    },
    columns: [{ text: 'Resource', field: 'name', width: matchMedia('(max-width: 640px)').matches ? 144 : 210 }],
    resourceTimeRanges: availability.flatMap((range) =>
      (range.resourceIds ?? (range.resourceId == null ? [] : [range.resourceId])).map((resourceId) => ({
        id: `${range.id}:${resourceId}`,
        resourceId,
        startDate: range.start,
        endDate: range.end,
        name: range.title,
        timeRangeColor: range.kind === 'blocked' ? 'b-red' : 'b-green',
      })),
    ),
    features: {
      resourceTimeRanges: true,
      eventDrag: {
        validatorFn({ eventRecords, assignmentRecords, newResource, startDate }) {
          if (!newResource || !eventRecords.length) return false;
          const offset = +startDate - +eventRecords[0].startDate;
          return eventRecords.every((record) => {
            const moved = new Set(assignmentRecords.filter(({ eventId }) => eventId === record.id)
              .map(({ resourceId }) => resourceId));
            return allowBooking(
              [...assignedIds(record).filter((id) => !moved.has(id)), newResource.id],
              new Date(+record.startDate + offset),
              new Date(+record.endDate + offset),
            );
          });
        },
      },
      eventResize: {
        validatorFn(context) {
          // 8.0.3 exposes eventRecord during live resize; its typings still list record.
          const record = (context as typeof context & { eventRecord?: EventModel }).eventRecord ?? context.record;
          return !!record && allowBooking(assignedIds(record as EventModel), context.startDate, context.endDate);
        },
      },
      eventDragCreate: {
        validatorFn({ resourceRecord, startDate, endDate }) {
          return allowBooking([resourceRecord.id], startDate, endDate);
        },
      },
      eventEdit: !options.remoteUrl,
      ...(options.remoteUrl ? { taskEdit: false } : {}),
      eventTooltip: false, // Keep tooltip chrome out of the side-by-side gesture comparison.
    },
    listeners: {
      beforeEventSave({ eventRecord, resourceRecords, values }) {
        const dates = values as { startDate?: Date; endDate?: Date };
        return allowBooking(
          resourceRecords.map(({ id }) => id),
          dates.startDate ?? eventRecord.startDate,
          dates.endDate ?? eventRecord.endDate,
        );
      },
    },
    eventRenderer({ eventRecord, resourceRecord, renderData }) {
      // Stack natively. This app-level visual marker mirrors RevoGrid's mark policy.
      const collision = resourceRecord.events.some((other) =>
        other !== eventRecord && intersects(eventRecord.startDate, eventRecord.endDate, other.startDate, other.endDate),
      );
      if (blockedOn(resourceRecord.id, eventRecord.startDate, eventRecord.endDate)) {
        renderData.eventColor = 'red';
      } else if (collision) {
        renderData.eventColor = 'orange';
      }
      return { text: eventRecord.name };
    },
  });
}
