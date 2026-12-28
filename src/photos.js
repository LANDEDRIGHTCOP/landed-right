// Placeholder pictures for listings without photos.
let uid=0;
/* photo-style pictures */
const RP=[['#ece5da','#dcd3c5','#c49a6c','#4a6f8a'],['#e3e8ea','#cfd7da','#a77b54','#b5523b'],['#efe9e1','#e0d6c8','#8f6a4b','#5d7a52'],['#e9e4ef','#d8d1e0','#b8906a','#2f5d73'],['#f1ece4','#e2d8ca','#9c7451','#c58b2b']];
export function roomPhoto(n,v=0){
 const [w,s,f,d]=RP[(n+v)%RP.length],id='g'+(uid++),flip=(n+v)%2,winX=flip?40:250,bedX=flip?170:40;
 return `<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
 <defs><linearGradient id="${id}a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dff0fb"/><stop offset="1" stop-color="#fbfdff"/></linearGradient>
 <linearGradient id="${id}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${f}" stop-opacity=".8"/><stop offset="1" stop-color="${f}"/></linearGradient>
 <radialGradient id="${id}c" cx=".5" cy=".4" r=".8"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".18"/></radialGradient></defs>
 <rect width="400" height="300" fill="${w}"/><rect width="${flip?60:24}" height="210" x="${flip?340:0}" fill="${s}" opacity=".7"/>
 <rect y="205" width="400" height="95" fill="url(#${id}b)"/>
 <g stroke="#000" stroke-opacity=".07">${[220,240,262,286].map(y=>`<line x1="0" y1="${y}" x2="400" y2="${y}"/>`).join('')}</g>
 <rect y="200" width="400" height="7" fill="#fff" opacity=".6"/>
 <rect x="${winX}" y="36" width="110" height="122" rx="3" fill="#fff"/><rect x="${winX+6}" y="42" width="98" height="110" fill="url(#${id}a)"/>
 <rect x="${winX+53}" y="42" width="4" height="110" fill="#fff"/><rect x="${winX+6}" y="94" width="98" height="4" fill="#fff"/>
 <path d="M${winX+6} 300 L${winX+30} 207 L${winX+120} 207 L${winX+170} 300Z" fill="#fff" opacity=".22"/>
 <rect x="${bedX+40}" y="62" width="62" height="46" fill="#fff"/><rect x="${bedX+45}" y="67" width="52" height="36" fill="${d}" opacity=".55"/>
 <ellipse cx="${bedX+95}" cy="272" rx="125" ry="18" fill="#000" opacity=".12"/>
 <rect x="${bedX}" y="128" width="190" height="72" rx="8" fill="${s}" stroke="#000" stroke-opacity=".08"/>
 <rect x="${bedX-6}" y="180" width="202" height="62" rx="10" fill="#f7f4ef"/>
 <path d="M${bedX-6} 200 h202 v40 a10 10 0 0 1 -10 10 h-182 a10 10 0 0 1 -10 -10z" fill="${d}"/>
 <path d="M${bedX-6} 200 h202 v8 h-202z" fill="#000" opacity=".08"/>
 <rect x="${bedX+12}" y="164" width="70" height="28" rx="12" fill="#fff"/><rect x="${bedX+100}" y="164" width="70" height="28" rx="12" fill="#fff"/>
 <g transform="translate(${flip?20:360} 200)"><path d="M-14 0 h28 l-4 34 h-20z" fill="#d9cbb7"/><path d="M0 0 C-20 -20 -24 -44 -8 -60 C-2 -40 0 -20 0 0Z M0 0 C14 -22 26 -40 18 -62 C6 -44 2 -22 0 0Z M0 0 C-4 -30 2 -56 4 -74 C10 -50 6 -26 0 0Z" fill="#4f7a4a"/></g>
 <rect width="400" height="300" fill="url(#${id}c)"/></svg>`;
}
const OBJ={
 bike:c=>`<g transform="translate(90 120)" fill="none" stroke-linecap="round"><circle cx="50" cy="90" r="46" stroke="#222" stroke-width="9"/><circle cx="170" cy="90" r="46" stroke="#222" stroke-width="9"/><path d="M50 90 L92 30 L150 30 L170 90 M92 30 L112 90 L150 30 M112 90 L50 90" stroke="${c}" stroke-width="8"/><path d="M84 18 h22 M150 30 L156 10 h18" stroke="#222" stroke-width="7"/></g>`,
 car:c=>`<g transform="translate(40 120)"><path d="M10 100 L22 66 Q32 44 58 40 L110 36 Q140 34 168 50 L210 70 Q232 74 236 88 L238 104 Q238 112 230 112 H18 Q8 112 10 100Z" fill="${c}"/><path d="M60 48 L104 44 L106 70 L46 72Z M116 44 Q140 44 160 56 L176 70 L118 70Z" fill="#cfe2ee"/><path d="M14 92 H236" stroke="#000" stroke-opacity=".15" stroke-width="3"/><circle cx="62" cy="112" r="24" fill="#222"/><circle cx="62" cy="112" r="10" fill="#aaa"/><circle cx="190" cy="112" r="24" fill="#222"/><circle cx="190" cy="112" r="10" fill="#aaa"/></g>`,
 desk:c=>`<g transform="translate(70 110)"><rect x="0" y="40" width="200" height="14" rx="3" fill="${c}"/><rect x="8" y="54" width="10" height="100" fill="${c}" opacity=".85"/><rect x="182" y="54" width="10" height="100" fill="${c}" opacity=".85"/><rect x="120" y="54" width="62" height="50" fill="${c}" opacity=".7"/><rect x="40" y="10" width="40" height="30" rx="3" fill="#333"/><rect x="200" y="70" width="46" height="10" rx="4" fill="#333"/><rect x="214" y="80" width="6" height="74" fill="#333"/><rect x="206" y="20" width="34" height="54" rx="8" fill="#333"/></g>`,
 laptop:c=>`<g transform="translate(100 120)"><rect x="20" y="0" width="160" height="104" rx="8" fill="#2b2f33"/><rect x="28" y="8" width="144" height="88" rx="3" fill="${c}" opacity=".6"/><path d="M0 108 H200 L192 122 H8Z" fill="#b9bdc1"/></g>`,
 pot:c=>`<g transform="translate(70 150)"><rect x="20" y="20" width="120" height="76" rx="14" fill="${c}"/><rect x="0" y="30" width="24" height="10" rx="5" fill="#333"/><rect x="136" y="30" width="24" height="10" rx="5" fill="#333"/><rect x="26" y="8" width="108" height="14" rx="7" fill="${c}" opacity=".8"/><rect x="70" y="0" width="20" height="10" rx="4" fill="#333"/><rect x="170" y="54" width="70" height="40" rx="10" fill="#8a8f94"/><rect x="236" y="68" width="30" height="8" rx="4" fill="#333"/></g>`,
 mattress:c=>`<g transform="translate(60 170)"><rect x="0" y="20" width="280" height="56" rx="14" fill="#f4f1ec"/><rect x="0" y="40" width="280" height="10" fill="${c}" opacity=".35"/><rect x="30" y="0" width="90" height="34" rx="14" fill="#fff" stroke="#000" stroke-opacity=".06"/></g>`,
 coat:c=>`<g transform="translate(140 70)"><path d="M60 0 v14 M60 14 L10 40 M60 14 L110 40" stroke="#666" stroke-width="4" fill="none"/><path d="M30 38 L60 52 L90 38 L120 70 L108 92 L100 84 L100 190 L20 190 L20 84 L12 92 L0 70Z" fill="${c}"/><path d="M60 52 V190" stroke="#000" stroke-opacity=".2" stroke-width="3"/><circle cx="68" cy="90" r="3" fill="#222"/><circle cx="68" cy="120" r="3" fill="#222"/></g>`,
 lamp:c=>`<g transform="translate(150 70)"><path d="M20 0 H80 L100 54 H0Z" fill="${c}"/><rect x="46" y="54" width="8" height="120" fill="#333"/><rect x="16" y="174" width="68" height="12" rx="6" fill="#333"/></g>`,
 micro:c=>`<g transform="translate(85 120)"><rect x="0" y="0" width="230" height="130" rx="12" fill="${c}"/><rect x="16" y="16" width="150" height="98" rx="6" fill="#1f2326"/><rect x="180" y="20" width="34" height="14" rx="3" fill="#ddd"/><circle cx="197" cy="70" r="10" fill="#ddd"/></g>`,
 shelf:c=>`<g transform="translate(120 50)"><rect width="160" height="210" fill="${c}"/>${[16,82,148].map(y=>`<rect x="10" y="${y}" width="140" height="56" fill="#000" opacity=".12"/>${[0,1,2,3,4].map(k=>`<rect x="${16+k*22}" y="${y+10}" width="16" height="46" fill="${['#b5523b','#2f5d73','#e3c46b','#5d7a52','#6b4f7a'][(k+y)%5]}"/>`).join('')}`).join('')}</g>`,
 sofa:c=>`<g transform="translate(50 120)"><rect x="20" y="0" width="260" height="80" rx="18" fill="${c}"/><rect x="0" y="50" width="300" height="70" rx="16" fill="${c}"/><rect x="40" y="56" width="110" height="36" rx="10" fill="#fff" opacity=".18"/><rect x="152" y="56" width="110" height="36" rx="10" fill="#fff" opacity=".18"/><rect x="20" y="120" width="10" height="20" fill="#333"/><rect x="270" y="120" width="10" height="20" fill="#333"/></g>`
};
const OC=['#b5523b','#2f5d73','#5d7a52','#c58b2b','#6b4f7a','#3d4a57'];
const BG=[['#efebe5','#e0d9cf'],['#e9edef','#d6dde0'],['#f1ede6','#e5ddd1'],['#ebe8f0','#dcd8e4']];
export function itemPhoto(k,n,v=0){
 const id='g'+(uid++),[a,b]=BG[(n+v)%BG.length],c=OC[n%OC.length],out=k==='car';
 const z=v===1?'translate(200 160) scale(1.35) translate(-200 -160)':v===2?'translate(200 160) scale(.8) translate(-200 -160)':'';
 return `<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${out?'#cfe3f1':a}"/><stop offset="1" stop-color="${out?'#eef5fa':b}"/></linearGradient></defs>
 <rect width="400" height="300" fill="url(#${id})"/>${out?'<rect x="20" y="110" width="80" height="90" fill="#c9cfd4"/><rect x="300" y="90" width="90" height="110" fill="#bfc6cc"/><rect y="200" width="400" height="100" fill="#7d8287"/><rect y="196" width="400" height="8" fill="#b8bcc0"/>':'<rect y="240" width="400" height="60" fill="#000" opacity=".05"/>'}
 <g transform="${z}"><ellipse cx="200" cy="${out?252:262}" rx="150" ry="14" fill="#000" opacity=".16"/>${OBJ[k](c)}</g></svg>`;
}

