// Placeholder food illustrations, carried over from the web prototype.
const rnd=(s: number)=>()=>(s=(s*16807)%2147483647)/2147483647;
const plate='<ellipse cx="212" cy="222" rx="168" ry="164" fill="#0002"/><circle cx="200" cy="200" r="166" fill="#fff"/><circle cx="200" cy="200" r="160" fill="#f6ece8"/><circle cx="196" cy="196" r="126" fill="#fff"/>';
const leaf=(x: number,y: number,r: number)=>`<g transform="translate(${x} ${y}) rotate(${r})"><path d="M0 0Q18-26 52-6Q26 22 0 0" fill="#2f8f3a"/><path d="M4 0Q26-6 46-5" stroke="#1d6a29" stroke-width="2" fill="none"/></g>`;
const draw: Record<string, () => string> = {
 pasta(){const r=rnd(77);let t='';for(let i=0;i<34;i++){const a=i*2.4,d=17*Math.sqrt(i);
  t+=`<g transform="translate(${200+Math.cos(a)*d} ${196+Math.sin(a)*d}) rotate(${r()*180})"><rect x="-28" y="-9" width="58" height="26" rx="9" fill="#8f1408" opacity=".45"/><rect x="-30" y="-14" width="58" height="26" rx="9" fill="${i%3?'#f4b95a':'#ea6a3a'}"/><path d="M-22-7H20M-22-1H20M-22 5H20" stroke="#b9561f" stroke-width="1.6" opacity=".6"/><ellipse cx="26" cy="-1" rx="6" ry="12" fill="#9c3515"/></g>`}
  for(let i=0;i<26;i++)t+=`<rect x="${120+r()*150}" y="${120+r()*150}" width="9" height="4" rx="2" fill="#fff6d8" transform="rotate(${r()*40-20} 200 200)"/>`;
  return plate+'<path d="M92 190Q90 98 190 86Q306 80 312 190Q318 306 204 312Q92 306 92 190" fill="#c92a12"/>'+t+leaf(178,170,-30)+leaf(214,196,40)+leaf(196,206,160)},
 dumpling(){let t='';for(let i=0;i<8;i++)t+=`<g transform="rotate(${i*45} 200 200) translate(200 104)"><path d="M-44 18Q-34-34 0-36Q34-34 44 18Q0 38-44 18" fill="#0002" transform="translate(4 8)"/><path d="M-44 18Q-34-34 0-36Q34-34 44 18Q0 38-44 18" fill="#fbe6bd"/><path d="M-40 18Q0 36 40 18Q0 22-40 18" fill="#c97a2b"/><path d="M-26-20Q-16-8-18 6M-10-32Q-4-14-6 4M8-34Q8-14 7 4M24-24Q18-8 19 6" stroke="#d2a566" stroke-width="3.5" fill="none" stroke-linecap="round"/></g>`;
  const r=rnd(9);let s='';for(let i=0;i<18;i++)s+=`<circle cx="${172+r()*56}" cy="${172+r()*56}" r="${2+r()*3}" fill="${i%3?'#ffc21a':'#3f9a45'}"/>`;
  return plate+t+'<circle cx="204" cy="207" r="50" fill="#0002"/><circle cx="200" cy="200" r="50" fill="#2b0a10"/><circle cx="200" cy="200" r="42" fill="#b81f0d"/><path d="M168 186Q190 164 220 172" stroke="#ff7a4d" stroke-width="6" fill="none" stroke-linecap="round"/>'+s},
 sandwich(){return '<ellipse cx="200" cy="338" rx="168" ry="26" fill="#0002"/><rect x="40" y="304" width="320" height="28" rx="14" fill="#8a4a25"/><rect x="40" y="304" width="320" height="10" rx="5" fill="#a9623a"/>'
  +'<path d="M78 262H322Q326 304 288 306H112Q74 304 78 262" fill="#d98a36"/><path d="M78 262H322V272H78Z" fill="#fbe0ad"/>'
  +'<path d="M66 254Q84 282 104 258Q124 284 148 258Q170 286 194 258Q218 286 242 258Q264 284 288 258Q310 280 334 252L320 238H80Z" fill="#6cb84a"/>'
  +'<path d="M58 232Q48 208 76 200Q78 180 108 186Q128 168 156 180Q182 164 208 180Q236 166 260 182Q290 172 304 194Q344 192 342 222Q346 250 312 248Q290 264 262 250Q232 266 202 252Q168 266 142 250Q108 264 92 248Q62 252 58 232" fill="#c8641c"/><path d="M80 210Q120 190 160 200M190 198Q230 184 270 204M110 232Q150 222 180 236M230 228Q270 218 306 228" stroke="#eda044" stroke-width="9" fill="none" stroke-linecap="round"/>'
  +'<path d="M84 190Q90 224 104 194Q120 190 132 194Q138 236 152 194H250Q258 222 270 194L318 188V172H84Z" fill="#d62a15"/>'
  +'<g fill="#9cc34a" stroke="#5f8f2a" stroke-width="4"><ellipse cx="128" cy="176" rx="34" ry="9"/><ellipse cx="204" cy="174" rx="34" ry="9"/><ellipse cx="278" cy="177" rx="34" ry="9"/></g>'
  +'<path d="M72 168Q70 66 200 62Q330 66 328 168Q200 184 72 168" fill="#e39a40"/><path d="M96 138Q104 88 180 80" stroke="#f8c778" stroke-width="13" fill="none" stroke-linecap="round"/>'
  +[[160,104],[204,90],[248,104],[284,130],[226,126],[182,134]].map(([x,y])=>`<ellipse cx="${x}" cy="${y}" rx="8" ry="5" fill="#fff0cc" transform="rotate(${x} ${x} ${y})"/>`).join('')},
 pie(){let c='';for(let i=0;i<14;i++){const a=i*Math.PI/7+.2;if(a>5.1&&a<6)continue;c+=`<g transform="translate(${200+Math.cos(a)*96} ${200+Math.sin(a)*96})"><circle cx="3" cy="5" r="19" fill="#2b0a1055"/><circle r="19" fill="#fff4e2"/><circle r="12" fill="#ffe3bd"/><circle r="5" fill="#fff"/></g>`}
  return plate+'<circle cx="200" cy="200" r="138" fill="#b86f2c"/><circle cx="200" cy="200" r="138" fill="none" stroke="#e0a052" stroke-width="13" stroke-dasharray="19 8"/><circle cx="200" cy="200" r="122" fill="#4a1c12"/><path d="M104 160Q160 110 216 100M92 206Q170 130 290 130M106 250Q190 160 312 180M146 292Q220 210 316 232" stroke="#e2a04d" stroke-width="7" fill="none" stroke-linecap="round"/>'+c
  +'<path d="M200 200L262 52L350 124Z" fill="#fff"/><path d="M200 200L262 52L254 48L194 192Z" fill="#7a3a1c"/><path d="M200 200L350 124L356 138L206 212Z" fill="#c98a45"/>'}
};

export const art: Record<string, string> = Object.fromEntries(
  Object.entries(draw).map(([k, f]) => [k, `<svg viewBox="0 0 400 400">${f()}</svg>`]),
);
