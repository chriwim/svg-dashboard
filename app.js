'use strict';

const $ = id => document.getElementById(id);
const icon = name => `<svg class="icon" aria-hidden="true"><use href="#${name}"/></svg>`;
const escapeText = text => String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const vienna = options => new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Vienna',...options});
const clock = vienna({hour:'2-digit',minute:'2-digit'});
const dateLabel = vienna({weekday:'long',day:'numeric',month:'long'});
const weekday = vienna({weekday:'long'});
const isoDate = new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Vienna'});
const minute = 60000;
const dayMs = 1440*minute;
const stations = [
  {name:'Dückegasse',walkMinutes:6},
  {name:'Prandaugasse',walkMinutes:8},
  {name:'Josef-Baumann-Gasse',walkMinutes:12}
];
const modeButtons = [...document.querySelectorAll('#filters button')];
let mode = 'all';
let expanded = false;
let timetableDate, scheduled = [], estimates = [], lastMonitor = 0;
let arrivals = [];
// Set this to true for a custom domain serving the optional Pages Function.
const useMonitor = location.hostname.endsWith('.pages.dev');

function coverage() {
  const entries = Object.values(timetable.calendar);
  const format = key => vienna({day:'numeric', month:'long', year:'numeric'})
    .format(Date.UTC(+key.slice(0,4), +key.slice(4,6)-1, +key.slice(6)));
  const start = entries.map(c=>c.start).filter(Boolean).sort()[0];
  const end = entries.map(c=>c.end).filter(Boolean).sort().at(-1);
  return format(start)+' through '+format(end);
}

function serviceDay(utcDate) {
  const key = new Date(utcDate).toISOString().slice(0,10).replaceAll('-','');
  const weekdayIndex = (new Date(utcDate).getUTCDay()+6)%7;
  const active = new Set();
  for (const [service,c] of Object.entries(timetable.calendar)) {
    const regular = c.start <= key && key <= c.end && c.week[weekdayIndex] === '1';
    if (c.exceptions[key] ?? regular) active.add(service);
  }
  // Compute Vienna midnight independently of the visitor's time zone.
  const midnightAfter = date => date - Number(clock.format(date).slice(0,2))*60*minute;
  const midnights = [0,1,2].map(day=>midnightAfter(utcDate+day*dayMs));
  const trips = [];
  for (const [station,service,line,type,to,direction,stops,times] of timetable.rows) {
    if (!active.has(service)) continue;
    const nearest = stops.reduce((a,b)=>stations[a].walkMinutes<=stations[b].walkMinutes ? a : b);
    for (const m of times) {
      // GTFS times can continue into the following morning beyond 24:00.
      const day = Math.floor(m/1440);
      const local = m%1440;
      const change = midnights[day+1]-midnights[day]-dayMs;
      if (change<0 && local>=120 && local<180) continue;
      const at = midnights[day] + local*minute + (local>=180 ? change : 0);
      trips.push({station,line,type,to,direction,at,nearest});
    }
  }
  return trips;
}

function readMonitor(json) {
  const server = Date.parse(json.message.serverTime);
  if (!Number.isFinite(server) || Math.abs(Date.now()-server)>90000) throw Error('Stale monitor');
  const updates = [];
  for (const monitor of json.data.monitors) {
    const station = stations.findIndex(s=>s.name===monitor.locationStop.properties.title);
    if (station<0) continue;
    for (const line of monitor.lines) {
      for (const d of line.departures.departure) {
        const {timePlanned,timeReal} = d.departureTime;
        const vehicle = d.vehicle || line;
        const at = Date.parse(timeReal || timePlanned);
        if (!Number.isFinite(at)) continue;
        updates.push({station,line:vehicle.name,direction:line.direction,type:vehicle.type==='ptTram'?'tram':'bus',
          to:vehicle.towards,at,planned:Date.parse(timePlanned),live:Boolean(timeReal)});
      }
    }
  }
  estimates = updates;
  lastMonitor = server;
}

const destination = t => t.to.replace(/( S)? U$/,'').replace(/, Betriebsbhf..*$/,'');
const routeKey = t => [t.type,t.line,destination(t)].join('/');
const platformKey = t => [t.station,t.line,t.direction].join('/');

function nearestForEstimate(estimate, recent) {
  // The monitor has no GTFS trip IDs. Match the planned time rather than
  // the delayed estimate so a delay cannot move the trip to a different stop.
  const planned = estimate.planned || estimate.at;
  let best = null;
  let distance = 3*minute;
  for (const t of scheduled) {
    if (t.station!==estimate.station || t.line!==estimate.line || t.direction!==estimate.direction) continue;
    const delta = Math.abs(t.at-planned);
    if (delta<=distance && destination(t)===destination(estimate)) {
      best=t;
      distance=delta;
    }
  }
  if (best) return best.nearest;
  // For unscheduled services, compare the stops reported by the monitor.
  let nearest = estimate.station;
  for (const t of recent) {
    if (t.line===estimate.line && t.direction===estimate.direction && destination(t)===destination(estimate)
      && stations[t.station].walkMinutes<stations[nearest].walkMinutes) nearest=t.station;
  }
  return nearest;
}

function getArrivals(now) {
  const key = isoDate.format(now);
  if (timetableDate !== key) {
    const today = Date.parse(key+'T00:00:00Z');
    scheduled = [-1,0,1].flatMap(delta => serviceDay(today+delta*dayMs));
    timetableDate = key;
  }
  const recent = now-lastMonitor < 90000 ? estimates : [];
  const matches = t => (mode==='all'||mode===t.type) && (!$('station').value || t.station===Number($('station').value));
  // The GTFS and monitor planning times occasionally differ by a few minutes.
  // Use the entire monitor window per direction, then resume the timetable.
  const covered = new Map();
  for (const t of recent) {
    const key = platformKey(t);
    covered.set(key,Math.max(covered.get(key)||0,(t.planned||t.at)+2*minute));
  }
  const allowWalk = $('allowWalk').checked;
  const earliest = stations.map(s => allowWalk
    ? now + s.walkMinutes*minute
    : Math.floor(now/minute)*minute);
  const upcoming = t => t.at>=earliest[t.station] && t.at<now+dayMs && matches(t);
  const trips = scheduled.filter(t=>t.station===t.nearest && upcoming(t) && t.at>(covered.get(platformKey(t))||0));
  trips.push(...recent.filter(t=>upcoming(t) && t.station===nearestForEstimate(t,recent)));
  return trips.sort((a,b)=>a.at-b.at || a.station-b.station || a.line.localeCompare(b.line));
}

function waitLabel(at,now) {
  const mins = Math.floor(at/minute) - Math.floor(now/minute);
  if (mins<=0) return 'Due';
  if (mins>=60) return `${Math.floor(mins/60)}<small> h</small>`+(mins%60 ? ` ${mins%60}<small> min</small>` : '');
  return `${mins} <small>min</small>`;
}
const badge = t => `<span class="badge ${t.type}"><span class="sr-only">${t.type}</span>${icon(t.type)}${escapeText(t.line)}</span>`;
function stationGroup({station, trips}, limit, now) {
  const {name,walkMinutes} = stations[station];
  return `<section class="station-group" aria-labelledby="stop-${station}">
    <h3 class="place" id="stop-${station}">
      ${icon('pin')}${name}
      <span class="walk">${icon('walk')}${walkMinutes} min walk</span>
    </h3>
    ${trips.slice(0,limit).map(({trip:t,index},row)=>`
      <button class="trip" data-trip="${index}" id="trip-${station}-${row}">
        ${badge(t)}
        <span class="direction">${escapeText(t.to)}</span>
        <span class="eta"><strong>${waitLabel(t.at,now)}</strong><time>${t.live?'● ':''}${clock.format(t.at)}</time></span>
        ${icon('right')}
      </button>`).join('')}
  </section>`;
}

function renderBoard() {
  const now = Date.now();
  $('clock').textContent = clock.format(now);
  $('date').textContent = dateLabel.format(now);
  arrivals = getArrivals(now);
  // Apply the limit after grouping so frequent services cannot crowd out other stops.
  const groups = stations.map((_,station)=>({station,trips:[]}));
  arrivals.forEach((trip,index)=>groups[trip.station].trips.push({trip,index}));
  const active = groups.filter(group=>group.trips.length)
    .sort((a,b)=>stations[a.station].walkMinutes-stations[b.station].walkMinutes);
  const initialLimit = active.length===1 ? 8 : 3;
  const limit = expanded ? initialLimit*3 : initialLimit;
  // Distinct runs with the same destination can follow different routes.
  // Only a departure actually shown at a closer stop should hide a farther one.
  const shownRoutes = new Set();
  for (const group of active) {
    group.trips = group.trips.filter(({trip})=>!shownRoutes.has(routeKey(trip)));
    group.trips.slice(0,limit).forEach(({trip})=>shownRoutes.add(routeKey(trip)));
  }
  const hasLive = active.some(group=>group.trips.slice(0,limit).some(({trip})=>trip.live));
  $('statusBtn').classList.toggle('live',hasLive);
  $('status').textContent = hasLive ? 'Live estimates' : 'Scheduled';
  const focused = document.activeElement.closest('.trip')?.id;
  $('list').innerHTML = active.filter(group=>group.trips.length).map(group=>stationGroup(group,limit,now)).join('') ||
    `<p class="empty">${scheduled.length ? 'No matching arrivals in the next 24 hours. Try another stop or transport type.' : 'The local timetable does not cover this date. Check Wiener Linien for current service.'}</p>`;
  if (focused) $(focused)?.focus({preventScroll:true});
  $('more').hidden = !active.some(group=>group.trips.length>initialLimit);
  $('more').setAttribute('aria-expanded',String(expanded));
  $('more').innerHTML = expanded ? 'Show fewer arrivals' : 'Show more arrivals '+icon('down');
}

function showDialog(html) {
  $('details').innerHTML = html;
  $('details').parentElement.showModal();
}
$('list').onclick = event => {
  const button = event.target.closest('.trip');
  if (!button) return;
  const trip = arrivals[button.dataset.trip];
  const s = stations[trip.station];
  const next = arrivals.filter(t=>t.station===trip.station && t.line===trip.line &&
    destination(t)===destination(trip) && t.at>=trip.at).slice(0,5);
  showDialog(`${badge(trip)}<h2 id="dialogTitle">${escapeText(trip.to)}</h2>
    <p>${s.name} · About ${s.walkMinutes} min on foot</p>
    <ul class="times">${next.map(t=>`<li><b>${clock.format(t.at)}</b><span>${isoDate.format(t.at)===isoDate.format(Date.now())?'':'Tomorrow · '}${t.live?'Live estimate':'Scheduled'}</span></li>`).join('')}</ul>
    <a target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent('Haltestelle '+s.name+', Wien, Austria')}&travelmode=walking">Walking directions ↗</a>`);
};
$('statusBtn').onclick = () => showDialog(`
  <h2 id="dialogTitle">Arrival times</h2>
  <p>Times use Vienna local time. This extract of the Wiener Linien timetable covers ${coverage()}, including holiday and overnight service.</p>
  <p>${$('statusBtn').classList.contains('live') ? '● marks a live departure estimate from Wiener Linien. Other times are scheduled.' : 'Scheduled times do not reflect delays or cancellations.'} Each trip appears at the stop with the shortest walk. “Allow walk time” hides trips you would have too little time to reach.</p>
  <p><a href="https://www.wienmobil.at/" target="_blank" rel="noopener">Check WienMobil ↗</a></p>`);
document.querySelector('dialog').onclick = e => {
  if (e.target.tagName==='DIALOG') {
    const {x,y,width,height} = e.target.getBoundingClientRect();
    if (e.clientX<x || e.clientX>x+width || e.clientY<y || e.clientY>y+height) e.target.close();
  }
};
stations.forEach((s,i)=>$('station').add(new Option(s.name,i)));
$('allowWalk').onchange = () => {
  expanded=false;
  renderBoard();
};
$('station').onchange = () => {
  $('stopText').textContent = $('station').selectedOptions[0].text;
  expanded=false;
  renderBoard();
};
modeButtons.forEach(b=>b.onclick = () => {
  mode = b.dataset.mode;
  modeButtons.forEach(button=>button.setAttribute('aria-pressed',String(button===b)));
  expanded=false;
  renderBoard();
});
$('more').onclick = () => {
  const previous = new Set([...document.querySelectorAll('.trip')].map(button=>button.id));
  expanded = !expanded;
  renderBoard();
  if (!expanded) $('arrivals').scrollIntoView({block:'start'});
  else [...document.querySelectorAll('.trip')].find(button=>!previous.has(button.id))?.focus();
};

const descriptions = {
  0:'Clear',1:'Mostly clear',2:'Partly cloudy',3:'Overcast',45:'Fog',48:'Freezing fog',
  51:'Light drizzle',53:'Drizzle',55:'Heavy drizzle',56:'Freezing drizzle',57:'Freezing drizzle',
  61:'Light rain',63:'Rain',65:'Heavy rain',66:'Freezing rain',67:'Freezing rain',
  71:'Light snow',73:'Snow',75:'Heavy snow',77:'Snow grains',80:'Light showers',81:'Showers',
  82:'Heavy showers',85:'Snow showers',86:'Snow showers',95:'Thunderstorm',96:'Storm with hail',99:'Storm with hail'
};
function weatherIcon(code,day,hero=false) {
  const label = descriptions[code] || 'Unknown';
  const snow = (code>=71 && code<=77) || code===85 || code===86;
  const fog = code===45 || code===48;
  const sky = day ? `<circle cx="20" cy="20" r="10" fill="#ffb628"/>
    <path d="M20 3v4m0 26v4M3 20h4m26 0h4M8 8l3 3m18 18 3 3M8 32l3-3m18-18 3-3" stroke="#ffb628" stroke-width="3" stroke-linecap="round"/>` :
    `<path d="M24 5a15 15 0 1 0 11 22A16 16 0 0 1 24 5" fill="${hero?'#fff0bb':'#8595c2'}"/>`;
  const cloud = `<path d="M10 29a8 8 0 0 1-1-16 11 11 0 0 1 21 1 7.5 7.5 0 0 1 0 15Z" fill="${hero?'#f7faff':'#9aacc4'}"/>
    <path d="M10 29a8 8 0 0 1-1-16q6-1 8 6a9 9 0 0 1 15 10" fill="${hero?'#dce8f8':'#c3d1e2'}"/>`;
  let art = cloud;
  if (code===0) art=sky;
  else if (code<=2) art=`<g transform="translate(-2 -2) scale(.8)">${sky}</g><g transform="translate(7 11) scale(.8)">${cloud}</g>`;
  else if (fog) art=`<g transform="translate(2 0) scale(.9)">${cloud}</g><path stroke="${hero?'white':'#8ba0bd'}" d="M4 28h25M12 34h24" stroke-linecap="round" stroke-width="3"/>`;
  else if (code>=95) art+=`<path fill="#f3a927" d="M20 20h8l-6 8h4L15 40l3-10h-5Z"/>`;
  else if (snow) art+='<path d="M11 33h.1m8 4h.1m8-4h.1" stroke="#77b8ed" stroke-width="4" stroke-linecap="round"/>';
  else if (code>=51) art+='<path d="m13 31-2 5m10-5-2 6m10-6-2 5" stroke="#4497eb" stroke-width="3" stroke-linecap="round"/>';
  return `<svg role="img" aria-label="${label}" class="weather-icon" viewBox="0 0 40 40"><title>${label}</title>${art}</svg>`;
}

const forecastOptions = {
  current:'temperature_2m,apparent_temperature,weather_code,is_day',
  hourly:'temperature_2m,weather_code,is_day',
  daily:'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
  timezone:'Europe/Vienna',forecast_days:6,timeformat:'unixtime'
};
let forecastURL;
async function fetchForecast() {
  if (!forecastURL) {
    const data = await request('https://geocoding-api.open-meteo.com/v1/search?name=Donaufeld&countryCode=AT&count=3');
    const district = data.results?.find(place=>place.name==='Donaufeld' && place.timezone==='Europe/Vienna');
    if (!district) throw Error('Donaufeld unavailable');
    const {latitude,longitude} = district;
    forecastURL = 'https://api.open-meteo.com/v1/forecast?' + new URLSearchParams({latitude,longitude,...forecastOptions});
  }
  const {current,hourly,daily} = await request(forecastURL);
  return {current,hourly,daily};
}
let weather,weatherTime=0;
const degrees = value => value==null ? '–' : Math.round(value)+'°';
function renderWeather() {
  const now = Date.now();
  if (!weather || now-weatherTime>2*60*minute) {
    $('skyline').innerHTML = skyline(false);
    $('current').innerHTML='<h2>Local weather</h2><p>Forecast unavailable</p><button id="retry">Try again</button>';
    $('retry').onclick=refresh;
    $('hourly').hidden=true;
    $('daily').innerHTML='<p class="empty">Waiting for weather data.</p>';
    return;
  }
  const {current:c,hourly:h,daily:d} = weather;
  $('skyline').innerHTML=skyline(c.is_day);
  $('current').innerHTML=`<h2>Local weather</h2>
    <div class="temperature">${degrees(c.temperature_2m)}${weatherIcon(c.weather_code,c.is_day,true)}</div>
    <div class="condition">${descriptions[c.weather_code] || ''}</div>
    <div class="feels">Feels like ${degrees(c.apparent_temperature)}C${now-weatherTime>20*minute?' · '+clock.format(weatherTime):''}</div>`;
  const start = h.time.findIndex(t=>t*1000>now);
  $('hourly').hidden=false;
  $('hourly').innerHTML=h.time.slice(start,start+6).map((t,j)=>{
    const i=start+j;
    return `<div class="hour"><time>${clock.format(t*1000)}</time>${weatherIcon(h.weather_code[i],h.is_day[i])}<b>${degrees(h.temperature_2m[i])}</b></div>`;
  }).join('');
  const lo = Math.min(...d.temperature_2m_min);
  const span = Math.max(...d.temperature_2m_max)-lo || 1;
  $('daily').innerHTML=d.time.slice(1,6).map((t,j)=>{
    const i=j+1, min=d.temperature_2m_min[i],max=d.temperature_2m_max[i];
    const rain=d.precipitation_probability_max[i];
    return `<div class="day">
      <span>${weekday.format(t*1000+dayMs/2)}</span>${weatherIcon(d.weather_code[i],true)}
      <span class="rain" title="Precipitation probability">${icon('drop')}${rain==null?'–':rain+'%'}</span>
      <span class="range"><span class="low">${degrees(min)}</span>
        <span class="track"><i style="left:${(min-lo)*100/span}%;width:${(max-min)*100/span}%"></i></span>
        <b>${degrees(max)}</b></span></div>`;
  }).join('');
}

async function request(url) {
  const res=await fetch(url,{signal:AbortSignal.timeout(10000)});
  if (!res.ok) throw Error(res.status);
  return res.json();
}
async function loadWeather() {
  try {
    const data=await fetchForecast();
    if (data.current?.temperature_2m==null || !data.daily?.time || !data.hourly?.time) throw Error('Incomplete forecast');
    weather=data;
    weatherTime=Date.now();
    try { localStorage.setItem('donaufeld-weather',JSON.stringify({weather,weatherTime})); } catch {}
  } catch {
    // Retain a recent cached forecast when the network is down.
  }
  renderWeather();
}
async function loadMonitor() {
  if (!useMonitor) return;
  try { readMonitor(await request('/api/monitor')); } catch { estimates=[]; }
  renderBoard();
}
async function refresh() {
  const button=$('refreshBtn');
  if (button.disabled) return;
  button.disabled=true;
  button.classList.add('busy');
  renderBoard();
  try {
    await Promise.all([loadWeather(),loadMonitor(),new Promise(resolve=>setTimeout(resolve,500))]);
    $('updated').textContent=weatherTime && Date.now()-weatherTime<=2*60*minute
      ? 'Weather updated '+clock.format(weatherTime) : 'Weather unavailable';
  } finally {
    button.disabled=false;
    button.classList.remove('busy');
  }
}
$('refreshBtn').onclick=refresh;
try {
  localStorage.removeItem('vienna-weather');
  const cache=JSON.parse(localStorage.getItem('donaufeld-weather'));
  if (cache?.weatherTime>Date.now()-2*60*minute) {
    ({weather,weatherTime}=cache);
    renderWeather();
  }
} catch {}
if (!weather) $('skyline').innerHTML=skyline(false);
refresh();
let lastMinute = Math.floor(Date.now()/minute);
setInterval(()=>{
  const currentMinute=Math.floor(Date.now()/minute);
  if (document.hidden || currentMinute===lastMinute) return;
  lastMinute=currentMinute;
  renderBoard();
  if (Date.now()-weatherTime>=15*minute || isoDate.format(weatherTime)!==isoDate.format(Date.now())) refresh();
  else if (currentMinute%60===0) renderWeather();
},1000);
if (useMonitor) setInterval(()=>{if(!document.hidden) loadMonitor();},30000);
document.addEventListener('visibilitychange',()=>{
  if (document.hidden) return;
  renderBoard();
  if (Date.now()-weatherTime>=15*minute || isoDate.format(weatherTime)!==isoDate.format(Date.now())) refresh();
  else if (Date.now()-lastMonitor>=30000) loadMonitor();
});
