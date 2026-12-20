import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const BASE = 'https://dmrc-rest-api.vercel.app';
const OUT = path.resolve('src/data/dmrc-stations.json');

async function getJson(url, attempts = 3) {
  let lastError;
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      return await res.json();
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, 500 * (i + 1)));
    }
  }
  throw lastError;
}

const lines = await getJson(`${BASE}/api/v1/dmrc/lines`);
const codes = new Set();
for (const line of lines) {
  const lineCode = line.line_code ?? line.code;
  if (!lineCode) continue;
  const stations = await getJson(`${BASE}/api/v1/dmrc/lines/${encodeURIComponent(lineCode)}/stations`);
  for (const station of stations) {
    if (station.station_code) codes.add(station.station_code);
  }
}

const out = [];
const codeList = [...codes];
let next = 0;
let done = 0;

async function worker() {
  while (next < codeList.length) {
    const code = codeList[next++];
    const station = await getJson(`${BASE}/api/v1/dmrc/stations/${encodeURIComponent(code)}`);
    const lat = Number(station.latitude);
    const lon = Number(station.longitude);
    if (Number.isFinite(lat) && Number.isFinite(lon) && station.station_name) {
      out.push({
        code: station.station_code ?? code,
        name: station.station_name,
        latitude: lat,
        longitude: lon,
      });
    }
    done++;
    process.stdout.write(`\r${done}/${codeList.length}`);
  }
}

await Promise.all(Array.from({ length: 8 }, () => worker()));

out.sort((a, b) => a.code.localeCompare(b.code));
await mkdir(path.dirname(OUT), { recursive: true });
await writeFile(OUT, JSON.stringify(out, null, 2) + '\n');
process.stdout.write(`\nWrote ${out.length} stations to ${OUT}\n`);
