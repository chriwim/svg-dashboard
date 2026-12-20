// Run "node tools/timetable.mjs path/to/gtfs.zip" with the Wiener Linien GTFS download.
// Requires Node.js and unzip only when updating the published timetable.
import { execFileSync, spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { writeFileSync } from 'node:fs';

const zip = process.argv[2];
if (!zip) throw Error('Provide the Wiener Linien gtfs.zip file');
const stations = ['951', '1735', '607'];
// Fields in this feed are quoted, including names with commas.
const fields = line => line.slice(1, -1).split('","').map(s => s.replaceAll('""', '"'));
function table(name) {
  return execFileSync('unzip', ['-p', zip, name+'.txt'], {encoding:'utf8', maxBuffer: 64e6})
    .trim().split(/\r?\n/).slice(1).map(fields);
}
const routes = new Map(table('routes').map(([id,,name,,mode]) => [id, [name, mode === '0' ? 'tram' : 'bus']]));
const trips = new Map(table('trips').map(([route,service,id,,to,direction]) =>
  [id, [service,...routes.get(route),to.replace(/^Wien /,''),direction==='0'?'H':'R']]));
const calls = new Map();
const child = spawn('unzip', ['-p',zip,'stop_times.txt']);
const finished = new Promise(resolve => child.on('close',resolve));
for await (const line of createInterface({input:child.stdout})) {
  if (!stations.some(id => line.includes('at:49:'+id+':'))) continue;
  const [trip, arrival,, stop,, pickup] = fields(line);
  if (pickup === '1') continue;
  const station = stations.indexOf(stop.split(':')[2]);
  const [h,m] = arrival.split(':').map(Number);
  if (!calls.has(trip)) calls.set(trip,[]);
  calls.get(trip).push({station,time:h*60+m});
}
if (await finished !== 0) throw Error('Could not read stop_times');
// Group only runs that serve the same local stops. Some lines have short turns
// and occasional trips that call at a different set of stops.
const schedules = new Map();
for (const [trip,visits] of calls) {
  const stops = [...new Set(visits.map(v=>v.station))].sort();
  for (const {station,time} of visits) {
    const key = JSON.stringify([station,...trips.get(trip),stops]);
    if (!schedules.has(key)) schedules.set(key,[]);
    schedules.get(key).push(time);
  }
}
const rows = Array.from(schedules, ([key,times]) => [...JSON.parse(key),times.sort((a,b)=>a-b)]);
if (!stations.every((_,i)=>rows.some(row=>row[0]===i))) throw Error('Missing stop');
const used = new Set(rows.map(row=>row[1]));
const calendar = {};
for (const [service,...days] of table('calendar')) {
  if (used.has(service)) calendar[service] = {week:days.slice(0,7).join(''),start:days[7],end:days[8],exceptions:{}};
}
for (const [service,date,type] of table('calendar_dates')) {
  if (!used.has(service)) continue;
  calendar[service] ??= {week:'0000000',exceptions:{}};
  calendar[service].exceptions[date] = type === '1';
}
const output = `// Adapted from Stadt Wien – Wiener Linien GTFS, CC BY 4.0. See tools/timetable.mjs.
// Rows contain stop index, service, line, mode, destination, direction, local stops and minutes since service midnight.
const timetable = {
  calendar: ${JSON.stringify(calendar)},
  rows: [
    ${rows.map(row=>JSON.stringify(row)).join(',\n    ')}
  ]
};
`;
writeFileSync(new URL('../timetable.js',import.meta.url), output);
