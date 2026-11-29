/**
 * A form whose input names are URL params, read and written as URLSearchParams.
 * Parsing and validation stay in core's decode(); this only moves strings.
 *
 * Conventions in the markup:
 * - Repeated inputs (x, rem, adj) are joined: letters for `x`, commas otherwise.
 * - A hidden input before a checkbox group (or a lone checkbox) supplies the
 *   "nothing checked" value, so unchecking is distinguishable from "not sent".
 */
const JOIN: Record<string, string> = { x: '', rem: ',', adj: ',' };

type Field = HTMLInputElement | HTMLSelectElement;

export function readParams(form: HTMLFormElement): URLSearchParams {
  const data = new FormData(form);
  const params = new URLSearchParams();
  for (const key of new Set(data.keys())) {
    const values = data.getAll(key).map(String);
    const sep = JOIN[key];
    params.set(key, sep === undefined ? (values.at(-1) ?? '') : values.join(sep));
  }
  return params;
}

export function applyParams(form: HTMLFormElement, params: URLSearchParams): void {
  for (const [key, value] of params) {
    const fields = [...form.querySelectorAll<Field>(`[name="${CSS.escape(key)}"]`)];
    const sep = JOIN[key];
    const parts = sep === undefined ? [value] : sep === '' ? [...value] : value.split(sep);
    let slot = 0;
    for (const field of fields) {
      if (field instanceof HTMLInputElement && field.type === 'radio') {
        field.checked = field.value === value;
      } else if (field instanceof HTMLInputElement && field.type === 'checkbox') {
        field.checked = parts.includes(field.value);
      } else if (
        field instanceof HTMLInputElement &&
        field.type === 'hidden' &&
        fields.length > 1
      ) {
        continue; // the "nothing checked" placeholder
      } else {
        field.value = parts[slot++] ?? '';
      }
    }
  }
}
