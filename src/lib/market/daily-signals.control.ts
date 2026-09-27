let stopRequested = false;

export function requestDailySignalsStop() {
  stopRequested = true;
}

export function isDailySignalsStopRequested() {
  return stopRequested;
}

export function resetDailySignalsStop() {
  stopRequested = false;
}
