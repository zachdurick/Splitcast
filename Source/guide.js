(() => {
  const rows = [], seen = new Set();
  const clean = s => (s || '').replace(/\s+/g,' ').replace(/\s*[▶►›→]\s*$/,'').trim();
  const supported = /^(?:www\.)?vipbox\.gd$/;
  for (const a of document.querySelectorAll('a[href*="/stream/"]')) {
    if(rows.length >= 500)break;
    let u;
    try { u=new URL(a.getAttribute('href'),'https://vipbox.gd/'); }catch{continue}
    if (!supported.test(u.hostname) || u.protocol!=='https:' || u.port || u.username || u.password)continue;
    const path=u.pathname.replace(/\/$/,'');
    if(seen.has(path) || !/^\/(?:[\w.%~-]+\/)*stream\/[\w.%~-]+$/.test(path))continue;
    const full=clean(a.innerText || a.textContent);
    const bits=[...a.querySelectorAll('*')].filter(x=>!x.children.length && !x.closest('svg,[aria-hidden="true"]')).map(x=>clean(x.textContent)).filter(Boolean);
    const time=(clean(a.querySelector('time')?.textContent||full).match(/\b\d{1,2}:\d{2}\b/)||[])[0]||'';
    const info=clean(full.replace(time,'')).replace(/^(LIVE|ON NOW)\s*/i,'');
    let sport=clean(info.split(/[·•]/)[0]);
    if(sport===info || sport.length>23)sport='';
    const pretty=s=>s.replace(/-/g,' ').replace(/\b\w/g,c=>c.toUpperCase());
    let league=pretty(path.split('/stream/')[0].split('/').pop());
    let title=clean(bits.at(-1));
    const named=a.querySelector('[class*="event-title"],[class*="event-name"],[class*="match-name"],[class*="fixture-title"],h3,strong');
    if (named && clean(named.textContent).length>4)title=clean(named.textContent);
    let tail=clean(info.split(/[·•]/).at(-1));
    if(!title || title.includes('·') || title===time || title===info || title.length<3) {
      title=tail.toLowerCase().startsWith(league.toLowerCase())?clean(tail.slice(league.length)):tail;
    }
    if(title && tail.endsWith(title) && tail.length>title.length)league=clean(tail.slice(0,-title.length));
    const category=bits.find(s=>s.length<80 && s.includes(' · '));
    if(category)[sport,league]=category.split(' · ').map(clean);
    // Match rows can wrap both names and their logo initials separately.
    // Use only the labels next to the separator. Dates and SVG text aren't teams.
    const sep=bits.findIndex(s=>/^(?:vs?\.?|versus|@|at|–)$/i.test(s));
    if(sep>0 && bits[sep+1] && !bits[sep-1].includes(' · ')){
      title=bits[sep-1]+' vs '+bits[sep+1];
    }
    if(!title || title.length>160)title=pretty(path.split('/').pop());
    seen.add(path);
    rows.push({url:'https://vipbox.gd'+path,title:title.slice(0,130),sport:sport.slice(0,23),league:league.slice(0,52),time});
  }
  return rows;
})()
