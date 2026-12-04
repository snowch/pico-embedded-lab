// Runner availability is independent of the last learner-program result.
// Workers are created on demand; before a real attempt the tool is unchecked.
let stable = 'neutral';

export function reportRunnerStatus(text, state) {
  const status = document.getElementById('status');
  if (state === 'ready' || state === 'unavailable') stable = state;
  status.dataset.runnerState = state || stable;
  status.textContent = text;
}
