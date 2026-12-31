// Scalable, inline cover graphics for the two starting events.
function cover(kind,n) {
  const pool=kind==='pool';
  const football=kind==='football';
  const base=pool?['#0b334c','#1d99ad','#5bd1cf']:football?['#12362e','#47985a','#b4e85d']:['#242449','#6660bb','#9d97fc'];
  const art=`<svg class="art" viewBox="0 0 640 360" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id="groundN" x1=".1" y1=".9" x2=".92" y2=".05"><stop stop-color="${base[0]}"/><stop offset=".78" stop-color="${base[1]}"/><stop offset="1" stop-color="${base[2]}"/></linearGradient>
      <radialGradient id="shadeN" cx=".67" cy=".28" r=".75"><stop stop-color="white" stop-opacity=".45"/><stop offset=".4" stop-color="white" stop-opacity="0"/><stop offset=".8" stop-color="#001527" stop-opacity=".36"/><stop offset=".97" stop-color="#030e1c" stop-opacity=".79"/><stop offset="1" stop-color="#8ee1dd" stop-opacity=".59"/></radialGradient>
      <radialGradient id="blackN" cx=".67" cy=".23" r=".83"><stop stop-color="#556679"/><stop offset=".35" stop-color="#181f30"/><stop offset=".8" stop-color="#020a15"/><stop offset=".93" stop-color="#081a2a"/><stop offset="1" stop-color="#4fc2c4"/></radialGradient>
      <radialGradient id="shadowN"><stop stop-color="#031119" stop-opacity=".94"/><stop offset="1" stop-color="#04151e" stop-opacity="0"/></radialGradient>
      <linearGradient id="cueN" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#7f5124"/><stop offset=".32" stop-color="#fff0bc"/><stop offset="1" stop-color="#bd8142"/></linearGradient>
      <clipPath id="discN"><circle r="118"/></clipPath>
      <pattern id="netN" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="2.5" cy="2.5" r=".85" fill="white" opacity=".14"/></pattern>
    </defs>
    <path fill="url(#groundN)" d="M0 0H640V360H0z"/>
    ${pool?`
      <path d="M-17 168L594 -35" stroke="#092534" stroke-width="54" opacity=".55"/>
      <path d="M-17 182L594 -21" stroke="#7adddc" stroke-width="3" opacity=".6"/>
      <g transform="translate(342 54) rotate(150)">
       <path d="M0 2l440 -9v36L0 14" fill="#0c2334" opacity=".27" transform="translate(0 -26)"/>
       <path d="M0 -8L465 -16V16L0 8" fill="url(#cueN)"/><path d="M0 -8h24V8H0" fill="#e4ebce"/><path d="M0 -8h6V8H0" fill="#144360"/>
      </g>
      <ellipse cx="424" cy="246" rx="190" ry="71" fill="url(#shadowN)" transform="rotate(-23 424 246)"/>
      <g transform="translate(497 152) rotate(-20)">
       <circle r="121" fill="url(#blackN)"/>
       <ellipse rx="56" ry="54" cy="-7" cx="4" fill="#eef4e8"/>
       <text x="4" y="24" font-size="91" font-family="Arial" font-weight="bold" text-anchor="middle" fill="#121927">8</text>
       <path d="M22 -104Q69 -98 91 -61Q65 -72 40 -71Z" fill="white" opacity=".75"/>
       <path d="M-83 -63Q-59 -97 -18 -102L-20 -95Q-55 -89 -83 -63" fill="white" opacity=".32"/>
       <path d="M103 8Q110 32 86 60" fill="none" stroke="#64c1d0" stroke-width="4" opacity=".49"/>
      </g>`:football?`
      <g transform="rotate(31 320 180)">
        <path d="M-22 -210v750M222 -210v750M466 -210v750M710 -210v750" stroke="white" opacity=".088" stroke-width="122"/>
        <path d="M322 -200V530" stroke="white" stroke-width="6" opacity=".7"/>
        <circle cx="322" cy="180" r="195" stroke="white" stroke-width="6" fill="none" opacity=".7"/>
        <circle cx="322" cy="180" r="7" fill="white" opacity=".7"/>
      </g>
      <ellipse cx="420" cy="239" rx="189" ry="88" fill="url(#shadowN)" transform="rotate(-38 420 239)"/>
      <g transform="translate(489 151) rotate(-14)">
        <circle r="118" fill="#f6f5df"/>
        <g clip-path="url(#discN)" fill="#142326" stroke="#142326" stroke-width="2" stroke-linejoin="round">
          <path d="M-3 -49 44 -15 27 37 -31 37 -48 -15Z"/>
          ${Array.from({length:5},(_,i)=>`<g transform="rotate(${i*72} -2 -1)">
          <path d="M-3 -49L-3 -87M-65 -76L-33 -96M30 -96L66 -76M-33 -96L-25 -121M30 -96L23 -121" fill="none" stroke="#38473f" stroke-width="2"/>
          <path d="M-3 -85L-34 -96 -26 -120 25 -120 31 -96Z"/>
          </g>`).join('')}
        </g>
        <circle r="118.5" fill="url(#shadeN)"/>
      </g>`:`
      <g fill="none" stroke="white" opacity=".3" stroke-width="14" transform="translate(513 141) skewX(-17)">
      ${Array.from({length:7},(_,i)=>`<circle r="${i*34+50}"/>`).join('')}</g>
      <path d="M474 70L575 148 443 231Z" fill="#fff" opacity=".8"/>`}
    <path fill="url(#netN)" d="M0 0H640V360H0z"/>
  </svg>`;
  return art.replace(/(ground|shade|black|shadow|cue|disc|net)N/g,'$1'+n);
}
