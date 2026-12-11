export function readLocation(search) {
  const params = new URLSearchParams(search);
  const raw = [params.get('lat'), params.get('lng')];
  const center = raw.map(Number);
  if (raw.some(value => value === null || !value.trim()) || !center.every(Number.isFinite) || Math.abs(center[0]) > 85.05112878 || Math.abs(center[1]) > 180) throw new Error('Ubicación inválida.');
  return { center, label: (params.get('label') || 'EcoClean').slice(0, 200) };
}

export function mountLocationMap(leaflet, doc, search) {
  const container = doc.getElementById('map');
  const status = doc.getElementById('status');
  const directions = doc.getElementById('directions');
  try {
    const { center, label } = readLocation(search);
    directions.href = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(center.join(','))}`;
    if (!leaflet) throw new Error('Map library unavailable.');
    const map = leaflet.map(container, { scrollWheelZoom: false, zoomControl: false }).setView(center, 16);
    leaflet.control.zoom({ zoomInTitle: 'Acercar', zoomOutTitle: 'Alejar' }).addTo(map);
    leaflet.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">Colaboradores de OpenStreetMap</a>',
    }).on('tileerror', () => {
      status.textContent = 'No pudimos cargar algunas imágenes del mapa. Podés usar Cómo llegar.';
      status.hidden = false;
    }).addTo(map);
    const popup = doc.createElement('p');
    popup.textContent = label;
    leaflet.marker(center, {
      title: 'EcoClean', keyboard: true,
      icon: leaflet.divIcon({ className: 'ecoclean-marker', html: '', iconSize: [24, 24], iconAnchor: [12, 12] }),
    }).addTo(map).bindPopup(popup);
    status.hidden = true;
    return map;
  } catch {
    container.hidden = true;
    status.textContent = 'No pudimos cargar el mapa. Usá Cómo llegar para ver la ubicación.';
    status.hidden = false;
    return null;
  }
}

if (typeof window !== 'undefined') mountLocationMap(window.L, document, window.location.search);
