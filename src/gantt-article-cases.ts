import { createSchedulerEngine, type ProjectSnapshot, type TaskEntity } from '@revolist/gantt';

const calendar: ProjectSnapshot['calendars'][number] = {
  id: 'business', name: 'Business (Mon–Fri)', timeZone: 'UTC',
  workingDays: [1, 2, 3, 4, 5], holidays: [], hoursPerDay: 8,
};

function task(
  id: string, name: string, startDate: TaskEntity['startDate'],
  endDate: TaskEntity['endDate'], days: number, manuallyScheduled = false,
): TaskEntity {
  return {
    id, name, startDate, endDate, duration: days * 8, durationUnit: 'day',
    manuallyScheduled, projectId: 'p1', parentId: null, wbsCode: id,
    type: 'task', calendarId: 'business', isCritical: false, progressPercent: 0, tags: [],
  };
}

function dependency(from: string, to: string, lagDays = 0): ProjectSnapshot['dependencies'][number] {
  return { id: from === 'f1' ? 'fd1' : from === 'f2' && to === 'f3' ? 'fd2' : from + '-' + to,
    predecessorTaskId: from, successorTaskId: to, type: 'finish-to-start', lagDays };
}

function run(
  tasks: TaskEntity[], lagDays: number,
  settings: Partial<Pick<ProjectSnapshot, 'calendars' | 'assignments' | 'resources' | 'dependencies'>> = {},
) {
  const project: ProjectSnapshot = {
    id: 'p1', name: 'Bryntum article focus cases', version: '1.0.0', timeZone: 'UTC',
    currency: 'USD', primaryCalendarId: 'business',
    updatedAt: '2026-08-01T00:00:00.000Z', statusDate: '2026-08-03',
    tasks, calendars: [calendar], resources: [], assignments: [], baselines: [],
    dependencies: [dependency('f1', 'f2', lagDays), dependency('f2', 'f3')],
    ...settings,
  };
  const result = createSchedulerEngine().recalculate(project, {
    excludeHolidaysFromDuration: true, lagCalendar: 'working-days',
    taskModeDefault: 'auto', manualDependencyViolationBehavior: 'warn',
  });
  return {
    ok: result.ok,
    issues: result.issues,
    conflicts: result.conflicts,
    tasks: result.tasks.map(({ id, name, startDate, endDate, duration, workHours, manuallyScheduled, scheduleOrigin }) =>
      ({ id, name, startDate, endDate, duration, workHours, manuallyScheduled, scheduleOrigin })),
  };
}

/** Article cases 2 and 13, focus tasks only. This exercises the Gantt engine, not Scheduler. */
export function reproduceGanttArticleCases() {
  const countersign = task('f2', 'Countersign', '2026-08-11', '2026-08-11', 1);
  const file = task('f3', 'File contract', '2026-08-12', '2026-08-12', 1);
  const deploy = task('f2', 'Deploy staging', '2026-08-06', '2026-08-07', 2);
  const maintenance = task('f3', 'Maintenance window', '2026-08-12', '2026-08-12', 1, true);
  return {
    lagBaseline: run([task('f1', 'Contract draft', '2026-08-07', '2026-08-07', 1), countersign, file], 1),
    lagEarlier: run([task('f1', 'Contract draft', '2026-08-06', '2026-08-06', 1), countersign, file], 1),
    lagLater: run([task('f1', 'Contract draft', '2026-08-10', '2026-08-10', 1), countersign, file], 1),
    pinBaseline: run([task('f1', 'Build pipeline', '2026-08-03', '2026-08-05', 3), deploy, maintenance], 0),
    pinCollision: run([task('f1', 'Build pipeline', '2026-08-10', '2026-08-12', 3), deploy, maintenance], 0),
  };
}

function resource(id: string, name: string, calendarId = 'business'): ProjectSnapshot['resources'][number] {
  return { id, name, role: 'Release team', calendarId, allocationCapacity: 100, hourlyCost: 0 };
}

function assign(taskId: string, resourceId: string): ProjectSnapshot['assignments'][number] {
  return { id: taskId + '-' + resourceId, taskId, resourceId, allocationUnits: 100, responsibility: 'Owner' };
}

/** Component-engine witnesses, not interactive editor or historical score replays. */
export function reproduceMoreGanttArticleCases() {
  const illustration = task('f1', 'Illustration pass', '2026-08-03', '2026-08-05', 3);
  const assets = task('f2', 'Asset handoff', '2026-08-07', '2026-08-07', 1);
  const board: TaskEntity = {
    ...task('f2', 'Board review', '2026-08-12', '2026-08-12', 1),
    constraintType: 'must-start-on', constraintDate: '2026-08-12',
  };
  const publish = task('f3', 'Publish decision', '2026-08-13', '2026-08-13', 1);
  const ports = task('f1', 'Configure ports', '2026-08-03', '2026-08-04', 2);
  const tests = task('f2', 'Run tests', '2026-08-05', '2026-08-06', 2);
  const packageBuild = task('f3', 'Package build', '2026-08-07', '2026-08-07', 1);
  const migration: TaskEntity = {
    ...task('f1', 'Data migration', '2026-08-03', '2026-08-06', 4),
    workHours: 32, effortMode: 'fixed-work', effortDriven: true,
  };
  const migrationChecks = task('f2', 'Migration checks', '2026-08-07', '2026-08-07', 1);
  const effort = (addNina: boolean) => run([migration, migrationChecks], 0, {
    resources: [resource('r1', 'Alex'), resource('r2', 'Nina'), resource('r7', 'Migration QA')],
    assignments: [assign('f1', 'r1'), ...(addNina ? [assign('f1', 'r2')] : []), assign('f2', 'r7')],
    dependencies: [dependency('f1', 'f2')],
  });
  return {
    workerCalendar: run([illustration, assets], 0, {
      calendars: [calendar, { ...calendar, id: 'tue-thu', name: 'Tue–Thu', workingDays: [2, 3, 4] }],
      resources: [resource('r3', 'Ravi', 'tue-thu'), resource('r2', 'Nina')],
      assignments: [assign('f1', 'r3'), assign('f2', 'r2')],
      dependencies: [dependency('f1', 'f2')],
    }),
    constraintCollision: run([
      task('f1', 'Prepare board pack', '2026-08-03', '2026-08-13', 9), board, publish,
    ], 0),
    cycle: run([ports, tests, packageBuild], 0, {
      dependencies: [dependency('f1', 'f2'), dependency('f2', 'f3'), dependency('f2', 'f1')],
    }),
    effortOne: effort(false),
    effortTwo: effort(true),
  };
}
