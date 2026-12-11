import test from 'node:test';
import assert from 'node:assert/strict';
import { readLocation, mountLocationMap } from '../public/location-map.mjs';

test('map uses supplied business coordinates and rejects missing/invalid points', () => {
  assert.deepEqual(readLocation('?lat=-36.625245&lng=-64.301545&label=EcoClean'), { center: [-36.625245, -64.301545], label: 'EcoClean' });
  for (const search of ['', '?lat=&lng=', '?lat=NaN&lng=0', '?lat=90&lng=0', '?lat=0&lng=181']) assert.throws(() => readLocation(search));
});

test('2D tile rendering preserves marker, attribution and directions without a WebGL API', () => {
  const elements = { map: { hidden: false }, status: { hidden: false, textContent: '' }, directions: {} };
  const doc = { getElementById: id => elements[id], createElement: () => ({ textContent: '' }) };
  const observed = {};
  const map = { setView: (center, zoom) => { observed.center = center; observed.zoom = zoom; return map; } };
  const layer = { on: (name, callback) => { observed.tileError = callback; return layer; }, addTo: () => layer };
  const marker = { addTo: () => marker, bindPopup: popup => { observed.popup = popup.textContent; return marker; } };
  const leaflet = {
    map: (_element, options) => { observed.options = options; return map; },
    tileLayer: (url, options) => { observed.url = url; observed.attribution = options.attribution; return layer; },
    divIcon: options => options,
    marker: (center, options) => { observed.marker = { center, options }; return marker; },
    control: { zoom: () => ({ addTo: () => {} }) },
  };
  mountLocationMap(leaflet, doc, '?lat=-36.625245&lng=-64.301545&label=%3Cimg%20src=x%20onerror=alert(1)%3E');
  assert.equal(observed.url, 'https://tile.openstreetmap.org/{z}/{x}/{y}.png');
  assert.match(observed.attribution, /openstreetmap.org\/copyright/);
  assert.equal(observed.options.scrollWheelZoom, false);
  assert.equal(observed.zoom, 16);
  assert.deepEqual(observed.marker.center, [-36.625245, -64.301545]);
  assert.equal(observed.popup, '<img src=x onerror=alert(1)>');
  assert.match(elements.directions.href, /destination=-36.625245%2C-64.301545/);
  assert.equal(elements.status.hidden, true);
  observed.tileError();
  assert.equal(elements.status.hidden, false);
});

test('unavailable library shows a readable fallback while directions remain usable', () => {
  const elements = { map: { hidden: false }, status: { hidden: false, textContent: '' }, directions: {} };
  mountLocationMap(undefined, { getElementById: id => elements[id] }, '?lat=-36.625245&lng=-64.301545');
  assert.equal(elements.map.hidden, true);
  assert.match(elements.status.textContent, /Cómo llegar/);
  assert.match(elements.directions.href, /^https:\/\/www.google.com\/maps\/dir\//);
});
