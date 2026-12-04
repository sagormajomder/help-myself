import {
  buildFocusDoneMessage,
  buildIndividualDoneMessage,
  buildRangeDoneMessage,
  buildRestDoneMessage,
  formatCompactDurationText,
  formatDurationText,
  normalizeEnglishSpeechText,
} from '../src/i18n/translations';
import type { FocusProfile } from '../src/types/focus';
import {
  buildWindowSchedule,
  findSlotAtTime,
  formatMinuteOfDay,
  resolveProfileWindow,
} from '../src/utils/schedule-calculator';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

function assertEqual<T>(actual: T, expected: T, message: string): void {
  if (actual !== expected) {
    throw new Error(`Assertion failed (${message}): expected ${String(expected)}, got ${String(actual)}`);
  }
}

function runTests(): void {
  const officeProfile: FocusProfile = {
    id: 'office',
    name: 'Office Focus',
    startMinuteOfDay: 10 * 60, // 10:00 AM
    endMinuteOfDay: 17 * 60, // 5:00 PM
    focusMinutes: 60,
    restMinutes: 5,
    activeDays: [0, 1, 2, 3, 4, 5, 6],
    isActive: true,
  };

  // 1. Standard 10:00 AM - 5:00 PM schedule at 10:15 AM
  const morningNow = new Date(2026, 10, 26, 10, 15, 0, 0).getTime();
  const win = resolveProfileWindow(officeProfile, morningNow);
  assert(win !== null, 'Expected resolved window');
  assertEqual(win.isActiveDay, true, 'Expected today to be active');

  const schedule = buildWindowSchedule(officeProfile, win.windowStartAt, win.windowEndAt);
  assert(schedule.slots.length > 0, 'Expected non-empty slots');
  assertEqual(schedule.slots[0].type, 'focus', 'Slot 0 should be focus');
  assertEqual(schedule.slots[0].durationMinutes, 60, 'Slot 0 duration 60');
  assertEqual(schedule.slots[0].cumulativeFocusMinutes, 60, 'Slot 0 cumulative 60');
  assertEqual(schedule.slots[1].type, 'rest', 'Slot 1 should be rest');
  assertEqual(schedule.slots[1].durationMinutes, 5, 'Slot 1 duration 5');
  assertEqual(schedule.slots[2].type, 'focus', 'Slot 2 should be focus');
  assertEqual(schedule.slots[2].cumulativeFocusMinutes, 120, 'Slot 2 cumulative 120');

  const currentSlot = findSlotAtTime(schedule.slots, morningNow, 0);
  assert(currentSlot !== null, 'Expected active slot at 10:15 AM');
  assertEqual(currentSlot.index, 0, 'Active slot index should be 0');

  // 2. Overnight range 10:00 PM - 03:00 AM checked at 01:30 AM next calendar day
  const nightProfile: FocusProfile = {
    ...officeProfile,
    id: 'night',
    startMinuteOfDay: 22 * 60,
    endMinuteOfDay: 3 * 60,
    focusMinutes: 60,
    restMinutes: 10,
  };
  const afterMidnight = new Date(2026, 10, 26, 1, 30, 0, 0).getTime();
  const nightWin = resolveProfileWindow(nightProfile, afterMidnight);
  assert(nightWin !== null, 'Expected overnight window to stay active past midnight');
  assertEqual(nightWin.windowEndAt > afterMidnight, true, 'Overnight end > 1:30 AM');

  const nightSchedule = buildWindowSchedule(
    nightProfile,
    nightWin.windowStartAt,
    nightWin.windowEndAt
  );
  const nightSlot = findSlotAtTime(nightSchedule.slots, afterMidnight, 0);
  assert(nightSlot !== null, 'Expected active slot inside overnight window');

  // 3. Zero-rest profile generates only focus slots
  const noRestProfile: FocusProfile = {
    ...officeProfile,
    endMinuteOfDay: 12 * 60, // 2h window
    focusMinutes: 30,
    restMinutes: 0,
  };
  const noRestSchedule = buildWindowSchedule(
    noRestProfile,
    new Date(2026, 10, 26, 10, 0, 0, 0).getTime(),
    new Date(2026, 10, 26, 12, 0, 0, 0).getTime()
  );
  assertEqual(noRestSchedule.slots.length, 4, 'Zero-rest 2h/30m should have 4 slots');
  assertEqual(
    noRestSchedule.slots.every((s) => s.type === 'focus'),
    true,
    'All slots should be focus'
  );
  assertEqual(noRestSchedule.slots[3].cumulativeFocusMinutes, 120, 'Total 120m');

  // 4. Time & i18n formatting checks
  assertEqual(formatMinuteOfDay(10 * 60), '10:00 AM', '10:00 AM');
  assertEqual(formatMinuteOfDay(17 * 60), '5:00 PM', '5:00 PM');
  assertEqual(formatDurationText(0, 'en'), '0 minutes', 'EN duration 0m');
  assertEqual(formatDurationText(1, 'en'), '1 minute', 'EN duration 1m');
  assertEqual(formatDurationText(25, 'en'), '25 minutes', 'EN duration 25m');
  assertEqual(formatDurationText(60, 'en'), '1 hour', 'EN duration 1h');
  assertEqual(formatDurationText(61, 'en'), '1 hour 1 minute', 'EN duration 1h 1m');
  assertEqual(formatDurationText(90, 'en'), '1 hour 30 minutes', 'EN duration');
  assertEqual(formatDurationText(120, 'en'), '2 hours', 'EN duration 2h');
  assertEqual(formatDurationText(90, 'bn'), '1 ঘণ্টা 30 মিনিট', 'BN duration');
  assertEqual(formatCompactDurationText(90, 'bn'), '1 ঘ. 30 মি.', 'BN compact duration');
  assertEqual(formatCompactDurationText(45, 'bn'), '45 মি.', 'BN compact minutes');
  assertEqual(formatCompactDurationText(120, 'bn'), '2 ঘণ্টা', 'BN compact hours');
  assertEqual(formatCompactDurationText(90, 'en'), '1h 30m', 'EN compact duration');
  assert(buildFocusDoneMessage(60, 5, 'bn').body.includes('5 মিনিট'), 'BN focus message');
  assert(
    buildFocusDoneMessage(60, 5, 'en').body.includes('1 hour') &&
      buildFocusDoneMessage(60, 5, 'en').body.includes('5 minutes') &&
      !/\b\d+\s*[hm]\b/i.test(buildFocusDoneMessage(60, 5, 'en').body),
    'EN focus message uses full minute/hour words'
  );
  assert(buildRestDoneMessage('en').title.includes('Rest Complete'), 'EN rest message');
  assert(buildRangeDoneMessage(120, 'en').body.includes('2 hours'), 'EN range message');
  assert(
    !buildIndividualDoneMessage(25, 'en').body.toLowerCase().includes('rest') &&
      buildIndividualDoneMessage(25, 'en').body.includes('25 minutes'),
    'EN individual message has no rest and uses full minutes'
  );
  assert(
    !buildIndividualDoneMessage(25, 'bn').body.includes('রেস্ট'),
    'BN individual message has no rest'
  );
  assertEqual(
    normalizeEnglishSpeechText('You focused for 1h 30m. Take a 5m rest, 1 min later.'),
    'You focused for 1 hour 30 minutes. Take a 5 minutes rest, 1 minute later.',
    'Speech normalizer expands h/m/min'
  );
  assertEqual(
    normalizeEnglishSpeechText('1h30m done at 10:00 AM, 5pm, minimum 1m, 1.5h, 500ms, 10MB'),
    '1 hour 30 minutes done at 10:00 AM, 5pm, minimum 1 minute, 1.5 hours, 500ms, 10MB',
    'Speech normalizer preserves AM/PM, units like ms/MB, and plain words'
  );

  console.log('All schedule & translation assertions passed!');
}

runTests();
