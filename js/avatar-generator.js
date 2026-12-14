/* Avatares deterministas: cara fija por jugador y uniforme ligado al equipo actual. */
(() => {
  const TEAM_PALETTE = {
    "club-boaco": { color:"#2e7d32", letter:"BO" },
    "club-boer": { color:"#0033a0", letter:"B" },
    "club-carazo": { color:"#6d1b7b", letter:"CA" },
    "club-caribe-norte": { color:"#00838f", letter:"CN" },
    "club-caribe-sur": { color:"#00695c", letter:"CS" },
    "club-chinandega": { color:"#f9a825", letter:"CH" },
    "club-chontales": { color:"#795548", letter:"CT" },
    "club-dantos": { color:"#d32f2f", letter:"D" },
    "club-esteli": { color:"#ef6c00", letter:"E" },
    "club-granada": { color:"#ad1457", letter:"G" },
    "club-jinotega": { color:"#558b2f", letter:"J" },
    "club-las-minas": { color:"#616161", letter:"M" },
    "club-leon": { color:"#fbc02d", letter:"L" },
    "club-madriz": { color:"#5e35b1", letter:"MA" },
    "club-masaya": { color:"#c62828", letter:"MS" },
    "club-matagalpa": { color:"#1565c0", letter:"MT" },
    "club-nueva-segovia": { color:"#00897b", letter:"NS" },
    "club-rio-san-juan": { color:"#0277bd", letter:"RS" },
    "club-rivas": { color:"#4527a0", letter:"R" },
    "club-zelaya-central": { color:"#7b1fa2", letter:"Z" }
  };
  const SKIN = ["#f1c7a5","#c98761","#75452f"];
  const HAIR = ["#211a18","#493126","#171717","#9a6335","#b7a078"];
  const FACE = ["M50 18 C29 18 20 34 23 57 C26 78 38 88 50 89 C62 88 74 78 77 57 C80 34 71 18 50 18Z","M50 17 C30 17 19 33 22 55 C24 77 37 90 50 90 C63 90 76 77 78 55 C81 33 70 17 50 17Z"];
  const roll = value => {
    if (typeof window.stableRoll === "function") return window.stableRoll(value);
    let h=2166136261; for(const ch of String(value)){h^=ch.charCodeAt(0);h=Math.imul(h,16777619);}
    return (h>>>0)/4294967295;
  };
  const pick = (id,key,count) => Math.min(count-1,Math.floor(roll(String(id)+":avatar:"+key)*count));
  function generatePlayerAvatar(playerId, playerData, currentTeam) {
    const p=playerData||{},id=playerId??p.id??"unknown";
    const skin=SKIN[pick(id,"skin",3)],face=FACE[pick(id,"face",2)],hair=HAIR[pick(id,"hair-color",5)];
    const hairStyle=pick(id,"hair-style",3),eyes=pick(id,"eyes",3),mouth=pick(id,"mouth",3),beard=pick(id,"beard",2);
    const retired=p.retired===true||p.status==="retired";
    let team=currentTeam||null,cap="#7f8c8d",letter="FA";
    if(retired){team=(window.PM_DATA?.teams||[]).find(t=>t.id===p.lastTeamId)||team;if(team){const palette=TEAM_PALETTE[team.id];cap=palette?.color||"#7f8c8d";letter=palette?.letter||team.name?.charAt(0)||"R";}else{cap="#7f8c8d";letter="R";}}
    else if(team?.id?.startsWith("allstar-")){const a=team.id==="allstar-A";cap=a?"#2980b9":"#c0392b";letter=a?"A":"B";}
    else if(team){const palette=TEAM_PALETTE[team.id];if(palette){cap=palette.color;letter=palette.letter;}else{cap="#7f8c8d";letter=String(team.name||"T").trim().charAt(0).toUpperCase()||"T";}}
    const bg=cap+"26";
    const hairTop=hairStyle===0?"M24 43 C20 18 37 9 52 11 C74 10 82 27 76 47 L68 34 C57 29 42 30 31 39Z":hairStyle===1?"M23 45 C18 18 36 8 52 12 C75 10 83 29 77 49 L70 39 L66 27 C50 35 39 28 29 42Z":"M24 39 C25 17 39 12 51 12 C67 12 77 23 76 40 L68 33 C57 27 42 29 31 37Z";
    const eyeMarkup=eyes===0?'<path d="M34 51h9 M57 51h9" stroke="#29211e" stroke-width="2.8" stroke-linecap="round"/>':eyes===1?'<ellipse cx="39" cy="51" rx="3.4" ry="2.4" fill="#29211e"/><ellipse cx="61" cy="51" rx="3.4" ry="2.4" fill="#29211e"/>':'<path d="M34 50q5 -5 10 0 M56 50q5 -5 10 0" fill="none" stroke="#29211e" stroke-width="2.5" stroke-linecap="round"/>';
    const mouthMarkup=mouth===0?'<path d="M43 72q7 3 14 0" fill="none" stroke="#713e3a" stroke-width="2" stroke-linecap="round"/>':mouth===1?'<path d="M42 70q8 8 16 0" fill="none" stroke="#713e3a" stroke-width="2.5" stroke-linecap="round"/>':'<ellipse cx="50" cy="71" rx="4" ry="2.5" fill="#713e3a"/>';
    const beardMarkup=beard===1?'<path d="M31 62 Q34 83 50 85 Q66 83 69 62 Q62 72 50 72 Q38 72 31 62Z" fill="'+hair+'"/>':'';
    return '<svg class="player-avatar" viewBox="0 0 100 100" width="100" height="100" role="img" aria-label="Avatar de '+String(p.name||"jugador").replace(/[&<>"]/g,"")+'"><circle cx="50" cy="50" r="49" fill="'+bg+'"/><path d="M12 100 Q15 78 36 75 L64 75 Q85 78 88 100Z" fill="'+cap+'"/><path d="M39 73 L50 84 L61 73 L66 100 L34 100Z" fill="#e7edf1" opacity=".95"/><path d="'+face+'" fill="'+skin+'"/><path d="'+hairTop+'" fill="'+hair+'"/>'+eyeMarkup+'<path d="M50 53 L47 64 Q50 67 54 64" fill="none" stroke="#9b6249" stroke-width="1.7" stroke-linecap="round"/>'+mouthMarkup+beardMarkup+'<path d="M25 31 Q50 4 75 31 L72 39 Q50 26 28 39Z" fill="'+cap+'"/><path d="M25 32 Q48 25 75 33 Q79 37 72 40 Q48 33 28 40Z" fill="'+cap+'"/><path d="M27 38 Q48 31 73 38 L83 43 Q57 47 29 42Z" fill="'+cap+'"/><text x="50" y="32" text-anchor="middle" dominant-baseline="middle" fill="#fff" font-family="Arial,sans-serif" font-size="'+(letter.length>1?9:13)+'" font-weight="700">'+letter+'</text></svg>';
  }
  window.TEAM_PALETTE=TEAM_PALETTE;
  window.generatePlayerAvatar=generatePlayerAvatar;
})();