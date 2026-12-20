// A small, self-contained Vienna streetscape. The sky follows local daylight.
function skyline(day) {
  const repeat = (n, draw) => Array.from({length:n}, (_,i)=>draw(i)).join('');
  const mix = (light,dark) => day ? light : dark;
  const dark = mix('#213e5b','#182041');
  const light = mix('#f8fbff','#ffdb95');
  const tree = mix('#226354','#202855');
  const leaves = mix('#508e52','#393b73');
  const far = mix('#7ba9be','#726a9d');
  const mid = mix('#547996','#4b4d80');
  const windows = (x,y,w,h,dx,dy,n,m) => repeat(n*m,i => {
    const lit = (i*37 + x + Math.floor(i/5)*17)%11 < 4;
    return `<rect x="${x+dx*(i%n)}" y="${y+dy*Math.floor(i/n)}" width="${w}" height="${h}" fill="${lit ? light : dark}" opacity="${lit ? .82 : .25}"/>`;
  });
  const buildings = [[-4,38,33],[28,50,18],[49,47,37],[98,22,22],[129,43,33],[167,63,38],[211,42,19],[238,86,24],[271,42,20],[302,66,33],[342,44,22],[367,28,44],[454,64,32]];
  const trees = [[6,252,31],[40,265,14],[208,252,17],[306,257,19],[328,260,32],[349,259,21],[391,255,16],[424,261,23],[461,250,35],[484,259,25]];
  return `<svg class="${day ? 'daylight' : 'night'}" viewBox="0 0 480 304" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="sky" x2="0" y2="1">
        <stop stop-color="${mix('#2474b5','#19275b')}"/>
        <stop offset=".38" stop-color="${mix('#4ca6df','#41478b')}"/>
        <stop offset=".73" stop-color="${mix('#b4e1f4','#c58ab2')}"/>
        <stop offset="1" stop-color="${mix('#fff4d6','#ffc28d')}"/>
      </linearGradient>
      <radialGradient id="glow"><stop stop-color="#fff5ce" stop-opacity=".33"/><stop offset="1" stop-color="#fff5ce" stop-opacity="0"/></radialGradient>
      <linearGradient id="glass" x2=".2" y2="1"><stop stop-color="${mix('#779bb2','#505679')}"/><stop offset="1" stop-color="#192342"/></linearGradient>
      <linearGradient id="cloud" x2="0" y2="1"><stop stop-color="${mix('#fbfeff','#ecadc4')}"/><stop offset="1" stop-color="${mix('#dbf1ff','#bb90c1')}" stop-opacity=".13"/></linearGradient>
    </defs>
    <path fill="url(#sky)" d="M0 0h480v304H0z"/>
    ${day ? '' : repeat(67,i=>`<circle cx="${(i*179+131)%473}" cy="${(i*i*73+17)%171}" r="${[.45,.7,.95,.6][i%4]}" fill="#fffada" opacity="${(i%6+3)/10}"/>`)}
    <circle cx="388" cy="66" r="72" fill="url(#glow)"/>
    ${day ? '<circle cx="388" cy="66" r="30" fill="#ffdb72"/><circle cx="388" cy="66" r="25" fill="#ffe999"/>' :
    '<path fill="#fff0bd" d="M396 39a28 28 0 1 0 20 40 25 25 0 0 1-20-40"/><path fill="#fff1d2" d="m429 32 1.4 5 4.6 1-4.6 1.2L429 44l-1-4.8-5-1.2 5-1zm-94 36 1 4 4 1-4 1-1 4-1-4-4-1 4-1z"/>'}
    <g fill="url(#cloud)" opacity="${day ? .94 : .38}">
      <path d="M310 119q22-4 31-4 8-7 16-6 7-10 22-4 15-12 33-5 9-7 18-6 14-14 32-13 12-10 29-8v48Z"/>
      <path d="M178 157q10-6 28-5 12-15 24-12 7-7 20-6 18-25 43-14 9-2 15 9 23 0 32 13 27 3 35 15z"/>
      <path d="M217 85q9-4 20-4 10-10 20-7 7-5 14 0 9 0 14 7l19 4z"/>
      <path d="M-20 197q38-19 72-10 37-21 73-3l47 13zm295-20q72-4 90-14 27-9 61-5 32-21 67-22v41z"/>
    </g>
    <path d="M0 220q20-10 40-7l42-14 27 8 44-12 25 5 41-15 47 16 72-14 58 16 84-26v94H0Z" fill="${far}" opacity=".72"/>
    <g fill="${far}">
      ${repeat(34,i=>`<path d="M${i*15} 245v-${24+((i*71)%39)}h${16+i%5}V245Z"/>`)}
      <path d="M201 211v-52l19-9 4 61m39 8v-45l11-3v49m70 0v-51h8v-6h5v6h6v51"/>
    </g>
    <g fill="${mid}">
      ${buildings.map(([x,h,w])=>`<path d="M${x} 249v-${h}h${w}v${h}z"/>${windows(x+4,255-h,3,4,7,9,Math.floor((w-3)/7),Math.floor((h-4)/9))}`).join('')}
      <path d="m238 163 24-8v8h-24m6-2v-8h8v6m-2-2v-11" stroke="${mid}"/>
    </g>
    <!-- Donauturm -->
    <g transform="translate(294 0)">
      <path d="M-7 237-2 109h4l7 128Z" fill="${dark}"/><path d="M0 112 4 233H1Z" fill="#f3c4a4"/>
      <path stroke="${dark}" stroke-width="2" d="M0 110V52"/><path stroke="#f55c5b" stroke-width="2" stroke-dasharray="4 4" d="M0 91V53"/>
      <circle cy="51" r="1.7" fill="#ff6a54"/><path fill="${dark}" d="M-9 90H9l-2 4H-7zm-3 6H12l-2 7h-20zm-3 8h30l-3 5-8 5h-8l-8-5Z"/>
      <path stroke="${light}" stroke-width="2.3" stroke-dasharray="3 1" d="M-10 99h20m-23 7h26"/>
    </g>
    <!-- Giant Ferris wheel -->
    <g transform="translate(397 187)">
      <g fill="none" stroke="${dark}">
        <circle r="58" stroke-width="2"/><circle r="52"/>
        ${repeat(15,i=>`<path transform="rotate(${i*24})" d="M0 0V-58l11 7 12-2" stroke-width="1"/>`)}
        <path d="M-31 81 0 0l32 81m-57-14h50" stroke-width="5"/><path d="M-19 82 0 0l20 82" stroke-width="2"/>
      </g>
      <circle r="7" fill="${dark}"/><circle r="3" fill="${light}"/>
      ${repeat(15,i=>`<g transform="translate(${58*Math.sin(i*Math.PI*2/15)} ${-58*Math.cos(i*Math.PI*2/15)})"><rect x="-5" width="10" height="9" rx="1" fill="#d44248" stroke="${dark}"/><path d="M-5 0H5" stroke="${dark}" stroke-width="2"/><path d="M-4 4h8" stroke="${light}" stroke-width="3" stroke-dasharray="2 1"/></g>`)}
    </g>
    <path d="M0 236h480v42H0z" fill="${mid}"/>
    ${trees.map(([x,y,r])=>`<g transform="translate(${x} ${y}) scale(${r/30})">
      <path d="M-3 27-2-10l-14-17 16 13 2-23 1 18 13-9L4-12 3 27Z" fill="${dark}"/>
      <path fill="${leaves}" d="M-28-19a15 15 0 0 1 1-23 19 19 0 0 1 16-17 18 18 0 0 1 28 3 16 16 0 0 1 10 16 20 20 0 0 1-2 22Z"/>
      <path fill="${tree}" d="M-10-6a18 18 0 0 1-19-27q5-6 12-5 1-15 18-11 13-9 21 5 14 2 9 18 5 19-16 18-13 10-25 2"/>
      <path d="M-1 12v-32l-14-12 14 9 4-17v17l13-8-13 13v30" fill="${dark}"/>
    </g>`).join('')}
    <path fill="${dark}" d="M0 267q28-16 61-7l99-9 93 9 79-2q12-13 24-5 10-12 24 2 15-6 27 4 28-12 43-1l30-6v52H0z"/>
    <g stroke="${dark}" fill="none">
      <path d="M-5 174Q100 205 219 182T490 194M0 177Q95 209 217 185T490 197" stroke-width="1.2"/>
      <path d="M26 278V168m305 111V158" stroke-width="4"/><path d="M26 169l32 19m272-27-23 15" stroke-width="2"/>
      <path d="M91 214l-21-9 33-11m-20 20-16-9 33-11m-15 0h33" stroke-width="2.8"/>
    </g>
    <path d="M0 278h480v26H0Z" fill="${mix('#697889','#373955')}"/>
    <path stroke="${dark}" stroke-width="3" d="M0 287h480M0 299h480"/><path stroke="#bac1ce" d="M0 285h480M0 297h480"/>
    <g stroke="${dark}" stroke-width="3">
      <path d="M363 272v-65q0-12 10-12h6m75 83v-87q0-11-9-11h-7" fill="none"/>
      <path d="M374 197q4-8 10 0zm59-15q5-8 11 0z"/>
    </g>
    <g fill="#ffdf92"><ellipse cx="379" cy="198" rx="5" ry="2"/><ellipse cx="439" cy="183" rx="5" ry="2"/></g>
    <!-- Red and ivory Vienna tram -->
    <g transform="translate(39 206)">
      <path d="M9 67h227v10H9Z" fill="#14192f"/>
      ${[20,40,114,135,182,214].map(x=>`<circle cx="${x}" cy="77" r="8" fill="#13192e"/><circle cx="${x}" cy="77" r="4" fill="#555569"/>`).join('')}
      <path d="M16 9V4h27v4h61V2h38v5h31V4h31v7Z" fill="${dark}"/>
      <path fill="#b41d32" d="M0 73V25Q0 14 14 13l165-7v72Z"/>
      <path d="M0 25q0-11 14-12l165-7v45L0 50Z" fill="#f9e3bf"/>
      <path d="m1 22 178-6" stroke="#dc2a36" stroke-width="4"/>
      <path d="M0 66l178 3" stroke="#ffbdaa" stroke-width="1.5"/>
      ${[6,33,57,81,105,132,155].map((x,i)=>[0,4].includes(i)?
        `<g fill="#24233c" stroke="#faf0cf" stroke-width="1.5"><rect x="${x}" y="23" width="20" height="46"/><path d="M${x+10} 23v46"/></g><path stroke="#ffcf88" stroke-width="6" stroke-dasharray="5 5" d="M${x+3} 34h15"/>` :
        `<rect x="${x}" y="${24-i*.5}" width="20" height="${20+i*.5}" rx="2" fill="url(#glass)"/><rect x="${x+2}" y="${26-i*.5}" width="16" height="${14+i*.5}" fill="${light}"/><path d="M${x+1} 30h18m-10 0v12" stroke="#775c59"/><path fill="#383346" d="M${x+1} 43v-4h3q-2-7 4-6 4 3 2 6l6 4Z"/>`).join('')}
      <path d="M178 76V18q0-12 12-12h39q10 0 12 13l4 25v29q0 6-7 6h-53q-7 0-7-3" fill="#f2383d"/>
      <path d="M178 51V19q0-11 11-11h41q9 0 11 10l4 26v7" fill="#fff3d8"/>
      <rect x="187" y="10" width="46" height="11" rx="2" fill="#212335"/>
      <text x="190" y="19" font-size="10" font-family="Arial" font-weight="bold" fill="#ffd58d">25</text>
      <path d="M205 14h25m-25 3h18" stroke="#ffe0a6" stroke-width="1.4"/>
      <path fill="url(#glass)" d="M182 46V26q0-3 3-3h49q3 0 4 4l3 19Z"/>
      <path stroke="#fff0d4" stroke-width="2" d="M195 22v25m33-25 3 25"/>
      <path d="m211 45 14-21h-6l-14 21zm-10 0 13-21h-3l-13 21Z" fill="#fff" opacity=".17"/>
      <path d="M178 69h67" stroke="#ffe3c3" stroke-width="2"/>
      <path d="M183 77h58" stroke="#202235" stroke-width="6"/>
      <circle cx="190" cy="60" r="4" fill="#ffedac"/><circle cx="234" cy="60" r="4" fill="#ffedac"/>
      <path d="m205 57 7 6 7-6m-10 0 3 2 3-2" stroke="#fff2cd" stroke-width="1.5" fill="none"/>
    </g>
    <path d="M0 287q15-9 36 3l34 14H0zm356 17 42-11q8-11 24-6 6-8 16-5 5-11 16-7 6-9 26-9v38Z" fill="${tree}"/>
  </svg>`;
}
