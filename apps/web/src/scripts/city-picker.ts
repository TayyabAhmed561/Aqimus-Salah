import { createCitySearch, type City, type CityIndex, type CitySearch } from '@aqimus/core';
import citiesUrl from '../../../../data/cities.min.json?url';

let loading: Promise<CitySearch> | null = null;

/** The 0.8 MB index loads once, on first use: never on page load. */
export function loadCities(): Promise<CitySearch> {
  loading ??= fetch(citiesUrl)
    .then((res) => res.json() as Promise<CityIndex>)
    .then(createCitySearch);
  return loading;
}

/** An accessible combobox over the city index (arrow keys, Enter, Escape, pointer). */
export function initCityPicker(
  input: HTMLInputElement,
  list: HTMLUListElement,
  onPick: (city: City) => void,
): void {
  let results: City[] = [];
  let active = -1;

  const render = () => {
    list.replaceChildren(
      ...results.map((city, i) => {
        const li = document.createElement('li');
        li.id = `city-${i}`;
        li.role = 'option';
        li.textContent = city.label;
        li.setAttribute('aria-selected', String(i === active));
        return li;
      }),
    );
    const open = results.length > 0;
    list.hidden = !open;
    input.setAttribute('aria-expanded', String(open));
    input.setAttribute('aria-activedescendant', active >= 0 ? `city-${active}` : '');
  };
  const close = () => {
    results = [];
    active = -1;
    render();
  };
  const pick = (i: number) => {
    const city = results[i];
    if (!city) return;
    input.value = city.label;
    close();
    onPick(city);
  };

  input.addEventListener('focus', () => void loadCities(), { once: true });
  input.addEventListener('input', async () => {
    const query = input.value;
    const search = await loadCities();
    if (input.value !== query) return; // a newer keystroke will render
    results = search.search(query);
    active = results.length ? 0 : -1;
    render();
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!results.length) return;
      e.preventDefault();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      active = (active + step + results.length) % results.length;
      render();
    } else if (e.key === 'Enter' && active >= 0) {
      e.preventDefault();
      pick(active);
    } else if (e.key === 'Escape') {
      close();
    }
  });
  // pointerdown fires before the input's blur, so the pick isn't lost.
  list.addEventListener('pointerdown', (e) => {
    const li = (e.target as Element).closest('li');
    if (li) pick([...list.children].indexOf(li));
  });
  input.addEventListener('blur', close);
}
