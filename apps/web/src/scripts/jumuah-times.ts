/**
 * The Jumuʿah time pickers (components/JumuahTimes.astro). Each picker's
 * <input type="time"> is the value the form sends; a tap on a common time sets
 * it and fires `input`, so the settings screen updates as if it were typed.
 * `sync()` redraws the buttons from the fields and is called on every update,
 * including after a link prefills the form.
 */
import { isLocated, observesDst, type Settings } from '@aqimus/core';

const OTHER = 'other';

function timePicker(group: HTMLElement) {
  const input = group.querySelector<HTMLInputElement>('input[type="time"]')!;
  const buttons = [...group.querySelectorAll<HTMLButtonElement>('button[data-time]')];
  const isPreset = (v: string) => buttons.some((b) => b.dataset.time === v);
  // "Other" was tapped: show the time field, even before a time is typed.
  let otherChosen = false;

  const set = (value: string) => {
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  };

  const sync = () => {
    const other = otherChosen || (input.value !== '' && !isPreset(input.value));
    for (const b of buttons) {
      const pressed = other ? b.dataset.time === OTHER : b.dataset.time === input.value;
      b.setAttribute('aria-pressed', String(pressed));
    }
    input.hidden = !other;
  };

  for (const b of buttons) {
    b.addEventListener('click', () => {
      otherChosen = b.dataset.time === OTHER;
      if (!otherChosen) return set(b.dataset.time ?? '');
      sync();
      input.focus();
    });
  }
  return { input, set, sync };
}

export function initJumuahTimes(root: ParentNode) {
  const [usual, summer] = [...root.querySelectorAll<HTMLElement>('[data-time-picker]')].map(
    timePicker,
  );
  const toggle = root.querySelector<HTMLButtonElement>('#jumuah-summer-toggle')!;
  const summerBox = root.querySelector<HTMLElement>('#jumuah-summer')!;
  if (!usual || !summer) throw new Error('JumuahTimes markup is missing a picker');
  let summerOpen = false;
  let clocksChange = true;

  const draw = () => {
    usual.sync();
    summer.sync();
    const open = summerOpen || summer.input.value !== '';
    summerBox.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    toggle.textContent = open ? 'Same time all year' : 'Different in summer?';
    // Where the clocks never change, there is no summer time to set.
    toggle.hidden = !clocksChange && !open;
  };

  toggle.addEventListener('click', () => {
    const open = summerOpen || summer.input.value !== '';
    summerOpen = !open;
    // Closing means "same time all year": the summer time is cleared.
    if (open) summer.set('');
    else draw();
  });

  return {
    /** Redraw from the form's fields, for the location in `s`. */
    sync(s: Settings) {
      clocksChange = !isLocated(s) || observesDst(s.tz, new Date());
      draw();
    },
  };
}
