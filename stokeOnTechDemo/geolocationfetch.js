const userLocEl = document.getElementById('user-loc');
    const userTownEl = document.getElementById('user-town');
    const issLocEl  = document.getElementById('iss-loc');
    const issTownEl = document.getElementById('iss-town');
    const distEl    = document.getElementById('distance');
    const errEl     = document.getElementById('error');
    const fmt = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });

    // ---- BigDataCloud reverse geocode (no key required) ----
    async function reverseTown(lat, lon) {
      const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&localityLanguage=en`;
      try {
        const res = await fetch(url, { cache: 'no-store' });
        if (!res.ok) throw new Error(`BDC HTTP ${res.status}`);
        const data = await res.json();
        // Prefer city/locality; fallbacks if not present
        const town = data.city || data.locality || data.localityInfo?.locality?.name;
        // If still nothing useful, say probably above the sea
        return town && town.trim() ? town : 'probably above the sea';
      } catch {
        return 'probably above the sea';
      }
    }

    async function runOnce() {
      try {
        // 1) Get user position
        const pos = await new Promise((resolve, reject) => {
          if (!('geolocation' in navigator)) return reject(new Error('Geolocation not supported'));
          navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 });
        });

        const { latitude: uLat, longitude: uLon, accuracy } = pos.coords;
        userLocEl.textContent = `lat ${uLat.toFixed(5)}, lon ${uLon.toFixed(5)} (±${Math.round(accuracy)}m)`;
        userTownEl.textContent = 'Looking up town…';
        const userTown = await reverseTown(uLat, uLon);
        userTownEl.textContent = `Nearest town: ${userTown}`;

        // 2) Fetch ISS position (HTTP — use http:// when serving this page)
        const res = await fetch('http://api.open-notify.org/iss-now.json', { cache: 'no-store' });
        if (!res.ok) throw new Error(`ISS HTTP ${res.status}`);
        const data = await res.json();
        const iLat = parseFloat(data.iss_position.latitude);
        const iLon = parseFloat(data.iss_position.longitude);
        issLocEl.textContent = `lat ${iLat.toFixed(5)}, lon ${iLon.toFixed(5)}`;

        issTownEl.textContent = 'Looking up place…';
        const issTown = await reverseTown(iLat, iLon);
        issTownEl.textContent = `Nearest town: ${issTown}`;

        // 3) Distance
        const miles = haversineMiles(uLat, uLon, iLat, iLon);
        distEl.textContent = fmt.format(miles);

      } catch (e) {
        errEl.textContent = e.message.includes('Only secure origins')
          ? 'Your browser blocked geolocation on this page. Try serving this file over http://localhost or https:// with proper permissions.'
          : `Error: ${e.message}`;
      }
    }

    runOnce();

function haversineMiles(lat1, lon1, lat2, lon2) {
    const R = 3958.7613; // Earth radius in miles
    const toRad = d => d * Math.PI / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a = Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
        Math.sin(dLon / 2) ** 2;
    return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}