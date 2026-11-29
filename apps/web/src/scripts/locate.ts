import type { City } from '@aqimus/core';
import { loadCities } from './city-picker';

/**
 * "Use my location": the browser's position, labelled with the nearest city.
 * Everything happens on the device; the position is never sent anywhere.
 */
export async function locateCity(): Promise<City> {
  const position = await new Promise<GeolocationPosition>((resolve, reject) =>
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: false,
      timeout: 15_000,
      maximumAge: 10 * 60_000,
    }),
  );
  const { latitude: lat, longitude: lng } = position.coords;
  const nearest = (await loadCities()).nearest(lat, lng);
  if (!nearest) throw new Error('No nearby city found');
  // Keep the real position for the times; the nearest city supplies the zone and label.
  return { ...nearest, lat, lng };
}

export function locationErrorMessage(error: unknown): string {
  if (error instanceof GeolocationPositionError && error.code === error.PERMISSION_DENIED) {
    return 'Location permission was declined. Search for your city instead.';
  }
  return 'Couldn’t get your location. Search for your city instead.';
}
