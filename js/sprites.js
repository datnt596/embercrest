// EMBERCREST — 16-bit Pixel Art Sprite & Tile Cache Engine
window.EC = window.EC || {};

EC.Sprites = (function () {
  const cache = {};
  const tileCache = {};

  function createCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    return { c, g };
  }

  // Render an ASCII pixel grid with palette dictionary at pixel scale
  function makeSprite(grid, palette, scale = 2) {
    const h = grid.length;
    const w = grid[0].length;
    const { c, g } = createCanvas(w * scale, h * scale);
    for (let y = 0; y < h; y++) {
      const row = grid[y];
      for (let x = 0; x < w; x++) {
        const ch = row[x];
        if (ch === '.' || ch === ' ') continue;
        const col = palette[ch];
        if (!col) continue;
        g.fillStyle = col;
        g.fillRect(x * scale, y * scale, scale, scale);
      }
    }
    return c;
  }

  // Create white hit-flash silhouette from any sprite canvas
  function makeFlash(srcCanvas) {
    const { c, g } = createCanvas(srcCanvas.width, srcCanvas.height);
    g.drawImage(srcCanvas, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, c.width, c.height);
    return c;
  }

  // --- PURE ELEMENTAL TRANSFORMATION SPRITES (22x22, 2 frames each) ---
  // 1. Fire: Living Inferno (roaring flame avatar with blazing crown & fire vortex base)
  const BEAST_FIRE_0 = [
    '..........rr..........',
    '.......r.rOOr.r.......',
    '......rOrOYYOrOr......',
    '.....rOYYOYYOYYOr.....',
    '.....rOYYYYYYYYOr.....',
    '....rOOYYWWWWYYOOr....',
    '....rOOYWkWWkWYOOr....',
    '...rOYYOYYYYYYOYYOr...',
    '..rOYYrOOOOOOOOYrYOr..',
    '.rOYYOrOOYYYYOOOrYYOr.',
    '.rOYYOrOOYWWYOOOrYYOr.',
    '..rOOr.rOYYYYOr.rOOr..',
    '...rr..rOOYYOOr..rr...',
    '.......rOOYYOOr.......',
    '......rOOYYYYOOr......',
    '.....rOYYOrrOYYOr.....',
    '......rOOr..rOOr......',
    '.......rOr..rOr.......',
    '........r....r........',
    '......................',
    '......................',
    '......................'
  ];
  const BEAST_FIRE_1 = [
    '.........r..r.........',
    '........rOrOr.........',
    '.....r.rOYYYYr.r......',
    '....rOrOYYYYYYOrOr....',
    '....rOYYYYYYYYYYOr....',
    '....rOOYYWWWWYYOOr....',
    '....rOOYWkWWkWYOOr....',
    '...rOYYOYYYYYYOYYOr...',
    '..rOYYOrOOOOOOrOYYOr..',
    '..rOYYrOOYYYYOOrYYOr..',
    '...rOOrOOYWWYOOrOOr...',
    '....rr.rOYYYYOr.rr....',
    '.......rOOYYOOr.......',
    '......rOYYOOYYOr......',
    '......rOOrOOOrOr......',
    '.......rOr..rOr.......',
    '........r....r........',
    '......................',
    '......................',
    '......................',
    '......................',
    '......................'
  ];

  // 2. Water: Living Tide (surging liquid hydro elemental with swirling wave vortex)
  const BEAST_WATER_0 = [
    '.........cccc.........',
    '.......ccCCCCcc.......',
    '......cCCWWWWCCc......',
    '.....cCCWCCCCWCCc.....',
    '....cCCcCWkkWCcCCc....',
    '....cCCCWWWWWWCCCc....',
    '...ccCCCBBBBBBCCCcc...',
    '..cCCBBBBWWWWBBBBCCc..',
    '.cCCBBCCcCCCCcCCBBCCc.',
    '.cCBBc..cCWWCc..cBBCc.',
    '..ccc...cCCCCc...ccc..',
    '.......cCCBBCCc.......',
    '......cCCBBBBCCc......',
    '.....cCCBBWWBBCCc.....',
    '....cCCBBCCCCBBCCc....',
    '...cCBBBCCCCCCBBBCc...',
    '....ccCCCCCCCCCCcc....',
    '......ccccWWcccc......',
    '........cccccc........',
    '......................',
    '......................',
    '......................'
  ];
  const BEAST_WATER_1 = [
    '........cccccc........',
    '......ccCCWWCCcc......',
    '.....cCCWWWWWWCCc.....',
    '.....cCCWCCCCWCCc.....',
    '....cCCcCWkkWCcCCc....',
    '....cCCCWWWWWWCCCc....',
    '..cccCCCBBBBBBCCCccc..',
    '.cCCBBBBWWWWWWBBBBCCc.',
    '.cCBBCCccCCCCccCCBBCc.',
    '..ccc...cCWWCc...ccc..',
    '.......cCCCCCCc.......',
    '......cCCBBBBCCc......',
    '.....cCCBBWWBBCCc.....',
    '....cCCBBCCCCBBCCc....',
    '....cCBBBWWWWBBBCc....',
    '...ccCCCCCCCCCCCCcc...',
    '.....ccccCCCCcccc.....',
    '........cccccc........',
    '......................',
    '......................',
    '......................',
    '......................'
  ];

  // 3. Earth: Tectonic Colossus (floating crystal-veined stone monolith & giant fists)
  const BEAST_EARTH_0 = [
    '........pp..pp........',
    '.......pPPppPPp.......',
    '......ddPPPPPPdd......',
    '.....dDDdPWWPdDDd.....',
    '.....dDDdPPPPdDDd.....',
    '..dd.dDDDkPPkDDDd.dd..',
    '.dDDddDDDDDDDDDDddDDd.',
    'dDDDDdDDPPWWPPDDdDDDDd',
    'dDDPPdDDPWWWWPDDdPPDDd',
    'dDDDDdDDPPWWPPDDdDDDDd',
    '.dDDd.dDDDDDDDDd.dDDd.',
    '.dDDd..dDDPPDDd..dDDd.',
    '..dd...dDDDDDDd...dd..',
    '.......dDDddDDd.......',
    '......dDDd..dDDd......',
    '......dDDd..dDDd......',
    '......kkk....kkk......',
    '......................',
    '......................',
    '......................',
    '......................',
    '......................'
  ];
  const BEAST_EARTH_1 = [
    '......................',
    '........pp..pp........',
    '.......pPPppPPp.......',
    '......ddPPPPPPdd......',
    '.....dDDdPWWPdDDd.....',
    '..dd.dDDdPPPPdDDd.dd..',
    '.dDDddDDDkPPkDDDddDDd.',
    'dDDDDdDDDDDDDDDDdDDDDd',
    'dDDPPdDDPPWWPPDDdPPDDd',
    'dDDDDdDDPWWWWPDDdDDDDd',
    '.dDDd.dDDPPWWDDd.dDDd.',
    '.dDDd..dDDDDDDd..dDDd.',
    '..dd...dDDPPDDd...dd..',
    '.......dDDddDDd.......',
    '......dDDd..dDDd......',
    '......kkk....kkk......',
    '......................',
    '......................',
    '......................',
    '......................',
    '......................',
    '......................'
  ];

  // 4. Wood: Briar Treant (towering bark-and-leaf spirit with whipping vine arms & roots)
  const BEAST_WOOD_0 = [
    '.....ggLLLLLLLLgg.....',
    '...ggGGLLLLLLLLGGgg...',
    '..gGGGLLGGGGGGLLGGGg..',
    '..gGGGGGGGGGGGGGGGGg..',
    '...gGGGddddddddGGGg...',
    '....ggdDDLLLLDDdgg....',
    '.....gdDLkDDkLDdg.....',
    '..gg..dDDDDDDDDd..gg..',
    '.gGGggdDDGGGGDDdggGGg.',
    'gGLLGGdDDGLLGDDdGGLLGg',
    'gGGgg.dDDGGGGDDd.ggGGg',
    '.gg...dDDDDDDDDd...gg.',
    '......dDDddddDDd......',
    '.....dDDd.dd.dDDd.....',
    '....dDDd..dd..dDDd....',
    '...gDDd..dDDd..dDDg...',
    '...ggg...gggg...ggg...',
    '......................',
    '......................',
    '......................',
    '......................',
    '......................'
  ];
  const BEAST_WOOD_1 = [
    '......................',
    '.....ggLLLLLLLLgg.....',
    '...ggGGLLLLLLLLGGgg...',
    '..gGGGLLGGGGGGLLGGGg..',
    '..gGGGGGGGGGGGGGGGGg..',
    '...gGGGddddddddGGGg...',
    '....ggdDDLLLLDDdgg....',
    '.gg..gdDLkDDkLDdg..gg.',
    'gGGgg.dDDDDDDDDd.ggGGg',
    'gGLLGgdDDGGGGDDdgGLLGg',
    '.gGGg.dDDGLLGDDd.gGGg.',
    '..gg..dDDGGGGDDd..gg..',
    '......dDDDDDDDDd......',
    '.....dDDdd..ddDDd.....',
    '....dDDd......dDDd....',
    '....ggg........ggg....',
    '......................',
    '......................',
    '......................',
    '......................',
    '......................',
    '......................'
  ];

  // 5. Iron: Siege Automaton (heavy chrome mech with twin shoulder turrets & reactor core)
  const BEAST_IRON_0 = [
    '..cc..............cc..',
    '.cCCc...mmmmmm...cCCc.',
    '.cMMc..mMMMMMMm..cMMc.',
    '..mm..mMMCCCCMMm..mm..',
    '..mm..mMCWWWWCMm..mm..',
    '.mMMmmMMMMMMMMMMmmMMm.',
    'mMMMMMMMWWWWWWWMMMMMMm',
    'mMMCCMMMWCCCCCWMMCCMMm',
    'mMMMMMMMWCWWWCWMMMMMMm',
    'mMMmmMMMWCCCCCWMMmmMMm',
    '.mm..mMMMWWWWWMMm..mm.',
    '.....mMMMMMMMMMMm.....',
    '.....mMMmmmmmmMMm.....',
    '....mMMMm....mMMMm....',
    '....mMMm......mMMm....',
    '...mMMMm......mMMMm...',
    '...ccccc......ccccc...',
    '......................',
    '......................',
    '......................',
    '......................',
    '......................'
  ];
  const BEAST_IRON_1 = [
    '......................',
    '..cc..............cc..',
    '.cCCc...mmmmmm...cCCc.',
    '.cMMc..mMMMMMMm..cMMc.',
    '..mm..mMMCCCCMMm..mm..',
    '.mMMmmMMMCWWCMMMmmMMm.',
    'mMMMMMMMWWWWWWWMMMMMMm',
    'mMMCCMMMWCCCCCWMMCCMMm',
    'mMMMMMMMWCWWWCWMMMMMMm',
    'mMMmmMMMWCCCCCWMMmmMMm',
    '.mm..mMMMWWWWWMMm..mm.',
    '.....mMMMMMMMMMMm.....',
    '.....mMMmmmmmmMMm.....',
    '.....mMMm....mMMm.....',
    '....mMMMm....mMMMm....',
    '....cccc......cccc....',
    '......................',
    '......................',
    '......................',
    '......................',
    '......................',
    '......................'
  ];

  // --- PLAYER WARDEN SPRITES (16x16, 2 frames) ---
  const WARDEN_F1 = [
    '.....yyyyyy.....',
    '....yYYYYYYy....',
    '....yssWWssy....',
    '....ysbkbsby....',
    '....yssssssy....',
    '...rrBBBBBBrr...',
    '..rrBGGGGGBBrr..',
    '..r.BGGGGGBB.r..',
    '..r.BBYYYYBB.r..',
    '....BBBBBBBB....',
    '....BBddddBB....',
    '....dd....dd....',
    '...ddd....ddd...',
    '...bb......bb...',
    '................',
    '................'
  ];
  const WARDEN_F2 = [
    '................',
    '.....yyyyyy.....',
    '....yYYYYYYy....',
    '....yssWWssy....',
    '....ysbkbsby....',
    '....yssssssy....',
    '...rrBBBBBBrr...',
    '..rrBGGGGGBBrr..',
    '..r.BBYYYYBB.r..',
    '....BBBBBBBB....',
    '....BBddddBB....',
    '...ddd....dd....',
    '...bb.....ddd...',
    '..........bb....',
    '................',
    '................'
  ];

  // --- ENEMY SKIRMISHER / RAIDER (16x16) ---
  const SCOUT_F1 = [
    '.....cccccc.....',
    '....cCCCCCCc....',
    '....cddddddC....',
    '....cdeddedC....',
    '....cddddddc....',
    '...kkRRRRRRkk...',
    '..kkRrrrrrrRkk..',
    '..k.RrrYYrrR.k..',
    '....RRRRRRRR....',
    '....dd....dd....',
    '...ddd....ddd...',
    '...kk......kk...',
    '................',
    '................',
    '................',
    '................'
  ];
  const SCOUT_F2 = [
    '................',
    '.....cccccc.....',
    '....cCCCCCCc....',
    '....cddddddC....',
    '....cdeddedC....',
    '....cddddddc....',
    '...kkRRRRRRkk...',
    '..kkRrrYYrrRkk..',
    '....RRRRRRRR....',
    '...ddd....dd....',
    '...kk.....ddd...',
    '..........kk....',
    '................',
    '................',
    '................',
    '................'
  ];

  // --- RANGED BOLT STRIKER (16x16) ---
  const STRIKER_F1 = [
    '....bbbbbbbb....',
    '...bBBBBBBBBb...',
    '...bBccccccBb...',
    '...bBcwcwcwBb...',
    '....bBBBBBBb....',
    '...ppPPPPPPpp...',
    '..pppPYYYYPppp..',
    '....pPPPPPPp....',
    '....pPddddPp....',
    '....dd....dd....',
    '...ddd....ddd...',
    '................',
    '................',
    '................',
    '................',
    '................'
  ];

  // --- HEAVY BRUTE (18x18) ---
  const BRUTE_F1 = [
    '.....mmmmmmmm.....',
    '....mMMMMMMMMm....',
    '...mMMddddddMMm...',
    '...mMdeeddeedMm...',
    '...mMMddddddMMm...',
    '..mMMMMRRRRMMMMm..',
    '.mmMMMRRRRRRMMMmm.',
    '.m.MMMRRYYRRMMM.m.',
    '.m.MMMMMMMMMMMM.m.',
    '...MMddddddddMM...',
    '...dddd....dddd...',
    '..ddddd....ddddd..',
    '..kkkk......kkkk..',
    '..................',
    '..................',
    '..................',
    '..................',
    '..................'
  ];

  // --- RIVAL CHAMPION / CHALLENGER (18x18) ---
  const CHAMP_F1 = [
    '....y..yyyy..y....',
    '....yyyyYYYYyy....',
    '....yAAAAAAAAy....',
    '....yAddddddAy....',
    '....yAdwdwdwAy....',
    '...ccAAAAAAAAcc...',
    '..cccAAYYYYAAccc..',
    '..c.cAAAAAAAAc.c..',
    '..c..AAYYYYAA..c..',
    '.....AAAAAAAA.....',
    '.....AAddddAA.....',
    '....ddd....ddd....',
    '....kk......kk....',
    '..................',
    '..................',
    '..................',
    '..................',
    '..................'
  ];

  // --- AUTO-TURRET (14x14) ---
  const TURRET_GRID = [
    '....cccccc....',
    '...cCCCCCCc...',
    '..cCggggggCc..',
    '..cCgGGGGgCc..',
    '..cCggggggCc..',
    '...cCCCCCCc...',
    '....mmMMmm....',
    '...mMMMMMMm...',
    '..mmMddddMmm..',
    '..mm......mm..',
    '.mmm......mmm.',
    '..............',
    '..............',
    '..............'
  ];

  // --- RESOURCE NODES ---
  const TREE_GRID = [
    '.....gggggg.....',
    '...ggGGGGGGgg...',
    '..gGGLLLLLLGGg..',
    '.gGGLLLLLLLLGGg.',
    '.gGGLLGGGGLLGGg.',
    '.gGGGGGGGGGGGGg.',
    '..gGGGddddGGGg..',
    '...gggddddggg...',
    '.....dddddd.....',
    '......bbbb......',
    '......bBBb......',
    '......bBBb......',
    '.....bbBBbb.....',
    '....dddddddd....',
    '................',
    '................'
  ];

  const IRON_GRID = [
    '................',
    '......mmmm......',
    '....mmMMMMmm....',
    '...mMMllllMMm...',
    '..mMMllMMllMMm..',
    '.mMMMmmMMmmMMMm.',
    '.mMMddddddddMMm.',
    '.mmMdddssdddMmm.',
    '..mmddddddddmm..',
    '...mmmmmmmmmm...',
    '................',
    '................'
  ];

  const CRYSTAL_GRID = [
    '.......cc.......',
    '......cCCc......',
    '.....cCwwCc.....',
    '...cccCwwCccc...',
    '..cCCcCwwCcCCc..',
    '..cCwCCwwCCwCc..',
    '...cCCppppCCc...',
    '....ccppppcc....',
    '...mMMppppMMm...',
    '..mmMMMMMMMMmm..',
    '................',
    '................'
  ];

  const CHEST_GRID = [
    '................',
    '..yyyyyyyyyyyy..',
    '.yYYYYYYYYYYYYy.',
    '.yYbbbbbbbbbbYy.',
    '.yYbbbbYYbbbbYy.',
    '.yYYYYYwwYYYYYy.',
    '.yYbbbbYYbbbbYy.',
    '.yYbbbbbbbbbbYy.',
    '.yYYYYYYYYYYYYy.',
    '..yyyyyyyyyyyy..',
    '................',
    '................'
  ];

  const CRATE_GRID = [
    '..cccccccccccc..',
    '.cCCCCCCCCCCCCc.',
    '.cCbbYYYYYYbbCc.',
    '.cCbYYwwwwYYbCc.',
    '.cCbYYwCCwYYbCc.',
    '.cCbYYwwwwYYbCc.',
    '.cCbbYYYYYYbbCc.',
    '.cCCCCCCCCCCCCc.',
    '..cccccccccccc..'
  ];

  // --- CAMP BUILDING SPRITES (20x20) ---
  const BLD_FORGE = [
    '........ssss........',
    '.......sSSSSs.......',
    '......sSSooSSs......',
    '....bbbbbbbbbbbb....',
    '...bBBBBBBBBBBBBb...',
    '..bBrrrrrrrrrrrrBb..',
    '..bBrRRRRRRRRRRrBb..',
    '..bBBBBBBBBBBBBBBb..',
    '..bBBddddddddddBBb..',
    '..bBBdOOOOOOOOdBBb..',
    '..bBBdOOYYYYOOdBBb..',
    '..bBBdOOYwwYOOdBBb..',
    '..bBBdOOOOOOOOdBBb..',
    '..bBBddddddddddBBb..',
    '..bbbbbbbbbbbbbbbb..',
    '....................'
  ];

  const BLD_EXTRACTOR = [
    '.......yyyyyy.......',
    '......yYYYYYYy......',
    '....mmmmmmmmmmmm....',
    '...mMMbbbbbbbbMMm...',
    '..mMMbBBBBBBBBbMMm..',
    '..mMMbBggggggBbMMm..',
    '..mMMbBgGGGGgBbMMm..',
    '..mMMbBggggggBbMMm..',
    '..mMMbBBBBBBBBbMMm..',
    '..mMMbbbbbbbbbbMMm..',
    '..mMMddddddddddMMm..',
    '..mMMdYYYYYYYYdMMm..',
    '..mMMddddddddddMMm..',
    '..mmmmmmmmmmmmmmmm..',
    '....................',
    '....................'
  ];

  const BLD_CONDENSER = [
    '........cc..........',
    '.......cCCc.........',
    '......cCwwCc........',
    '.....cCwwwwCc.......',
    '....cCCppppCCc......',
    '.....ccppppcc.......',
    '....mmmmmmmmmm......',
    '...mMMccccccMMm.....',
    '..mMMcCCCCCCcMMm....',
    '..mMMcCwwwwCcMMm....',
    '..mMMcCCCCCCcMMm....',
    '..mMMddddddddMMm....',
    '..mMMMMMMMMMMMMm....',
    '..mmmmmmmmmmmmmm....',
    '....................',
    '....................'
  ];

  const BLD_TACTICS = [
    '.......rrrrrr.......',
    '......rRRRRRRr......',
    '....yyyyyyyyyyyy....',
    '...yYYYYYYYYYYYYy...',
    '..yYssssssssssssYy..',
    '..yYsSSSSSSSSSSsYy..',
    '..yYssSSyyyySSssYy..',
    '..yYsSSyYYYYySSsYy..',
    '..yYsSSyYwwYySSsYy..',
    '..yYsSSyYYYYySSsYy..',
    '..yYsSSddddddSSsYy..',
    '..yYsSSdBBBBdSSsYy..',
    '..yYsSSdBBBBdSSsYy..',
    '..yyyyyyyyyyyyyyyy..',
    '....................',
    '....................'
  ];

  const BLD_SHRINE = [
    '.......yyyyyy.......',
    '......yYwwwwYy......',
    '.....yYwCCCCwYy.....',
    '......yYwwwwYy......',
    '.......yyyyyy.......',
    '.....ssssssssss.....',
    '....sSSSSSSSSSSs....',
    '...sSSccccccccSSs...',
    '...sSScCCCCCCcSSs...',
    '...sSSccccccccSSs...',
    '..sSSSSSSSSSSSSSSs..',
    '..sSSddddddddddSSs..',
    '..ssssssssssssssss..',
    '....................',
    '....................',
    '....................'
  ];

  const BLD_TOWER = [
    '......cccccccc......',
    '.....cCCCCCCCCc.....',
    '.....cCggggggCc.....',
    '.....cCgGGGGgCc.....',
    '......cCCCCCCc......',
    '.....mmmmmmmmmm.....',
    '....mMMMMMMMMMMm....',
    '....mMMssYYssMMm....',
    '....mMMssssssMMm....',
    '....mMMssssssMMm....',
    '...mMMMddddddMMMm...',
    '...mMMMddddddMMMm...',
    '..mMMMMMMMMMMMMMMm..',
    '..mmmmmmmmmmmmmmmm..',
    '....................',
    '....................'
  ];

  function buildTile(type, variant) {
    const key = `${type}_${variant}`;
    if (tileCache[key]) return tileCache[key];
    const T = EC.TILE_SIZE;
    const { c, g } = createCanvas(T, T);
    const seed = (variant * 7919 + type * 101) % 997;

    function px(x, y, w, h, col) {
      g.fillStyle = col;
      g.fillRect(x, y, w, h);
    }

    switch (type) {
      case EC.TILES.GRASS:
        px(0, 0, T, T, '#4d9058');
        px(0, 0, T, 2, '#53995f');
        if (seed % 3 === 0) { px(6, 10, 4, 2, '#62ab6a'); px(8, 8, 2, 2, '#62ab6a'); }
        if (seed % 4 === 1) { px(20, 22, 4, 2, '#3f7b4a'); }
        if (seed % 5 === 2) { px(14, 6, 2, 4, '#6ab872'); }
        break;
      case EC.TILES.FLOWERS:
        px(0, 0, T, T, '#4d9058');
        px(8, 10, 4, 4, '#ffd166');
        px(10, 12, 2, 2, '#f77f00');
        px(20, 20, 4, 4, '#ff758f');
        px(22, 22, 2, 2, '#fff3b0');
        px(16, 6, 2, 4, '#6ab872');
        break;
      case EC.TILES.PATH:
        px(0, 0, T, T, '#c29b6b');
        px(2, 2, 12, 10, '#cba575');
        px(16, 14, 14, 12, '#b89060');
        if (seed % 2 === 0) px(8, 22, 6, 4, '#ab8455');
        else px(20, 6, 6, 4, '#d4af7e');
        break;
      case EC.TILES.CAMP_FLOOR:
        px(0, 0, T, T, '#8a7f72');
        px(1, 1, 14, 14, '#9a8f80');
        px(17, 1, 14, 14, '#94897a');
        px(1, 17, 14, 14, '#928778');
        px(17, 17, 14, 14, '#9c9182');
        break;
      case EC.TILES.RUINS_FLOOR:
        px(0, 0, T, T, '#3a606e');
        px(1, 1, 14, 14, '#446e7d');
        px(17, 17, 14, 14, '#3e6675');
        if (seed % 3 === 0) px(18, 4, 6, 4, '#529471'); // moss patch
        break;
      case EC.TILES.QUARRY_FLOOR:
        px(0, 0, T, T, '#4a4e69');
        px(3, 5, 10, 8, '#555a78');
        px(18, 16, 10, 10, '#41455e');
        if (seed % 4 === 0) px(10, 22, 4, 4, '#9d4edd'); // crystal glint
        break;
      case EC.TILES.CINDER_FLOOR:
        px(0, 0, T, T, '#5e3c33');
        px(4, 4, 10, 8, '#694338');
        px(18, 18, 10, 8, '#52332b');
        if (seed % 5 === 0) px(12, 16, 6, 2, '#f77f00'); // warm cinder spark
        break;
      case EC.TILES.LAVA_CRACK:
        px(0, 0, T, T, '#4d2d26');
        px(4, 14, 24, 4, '#e85d04');
        px(8, 15, 16, 2, '#ffba08');
        break;
      case EC.TILES.BASTION_FLOOR:
        px(0, 0, T, T, '#2b2d42');
        px(1, 1, 30, 30, '#33364f');
        px(2, 2, 28, 2, '#3d405b');
        if (seed % 4 === 0) px(14, 14, 4, 4, '#d90429');
        break;
      case EC.TILES.ARENA_FLOOR:
        px(0, 0, T, T, '#6e655f');
        px(2, 2, 28, 28, '#7c726b');
        px(4, 4, 24, 2, '#8c8179');
        break;
      case EC.TILES.WATER:
        px(0, 0, T, T, '#1d6f8a');
        px(4, 8, 10, 2, '#48cae4');
        px(16, 20, 10, 2, '#48cae4');
        px(10, 26, 6, 2, '#90e0ef');
        break;
      case EC.TILES.WALL_STONE:
        px(0, 0, T, T, '#3a3f4b');
        px(0, 0, T, 14, '#5a6275');
        px(2, 2, 12, 10, '#6a7388');
        px(18, 2, 12, 10, '#626b80');
        px(0, 14, T, 4, '#2c303a');
        px(4, 18, 10, 10, '#495060');
        px(18, 18, 10, 10, '#444b5a');
        break;
      case EC.TILES.WALL_CLIFF:
        px(0, 0, T, T, '#3d3028');
        px(0, 0, T, 12, '#695244');
        px(2, 2, 28, 8, '#7a6050');
        px(0, 12, T, 4, '#2e241e');
        px(4, 18, 24, 10, '#4f3e34');
        break;
      case EC.TILES.WALL_BASTION:
        px(0, 0, T, T, '#1b1d2b');
        px(0, 0, T, 14, '#32364f');
        px(2, 2, 28, 10, '#3e4361');
        px(0, 12, T, 2, '#e63946');
        px(6, 18, 20, 10, '#25283b');
        break;
      default:
        px(0, 0, T, T, '#4d9058');
    }

    tileCache[key] = c;
    return c;
  }

  function init() {
    // Player Wardens (5 Wu Xing Elemental Palettes)
    const classPalettes = {
      fire: {
        y: '#c87d1a', Y: '#ffd166', s: '#f5cfa0', W: '#ffffff', b: '#1d1e2c',
        k: '#1d1e2c', r: '#c1121f', B: '#9d0208', G: '#ff6b35', d: '#2b1818'
      },
      water: {
        y: '#0077b6', Y: '#90e0ef', s: '#f5cfa0', W: '#ffffff', b: '#1d1e2c',
        k: '#1d1e2c', r: '#00b4d8', B: '#1d4e89', G: '#48cae4', d: '#102542'
      },
      earth: {
        y: '#7b2cbf', Y: '#e0aaff', s: '#f5cfa0', W: '#ffffff', b: '#1d1e2c',
        k: '#1d1e2c', r: '#b5835a', B: '#5c4b51', G: '#c77dff', d: '#2b2430'
      },
      wood: {
        y: '#2d6a4f', Y: '#95d5b2', s: '#f5cfa0', W: '#ffffff', b: '#1d1e2c',
        k: '#1d1e2c', r: '#40916c', B: '#1b4332', G: '#52b788', d: '#132a1e'
      },
      iron: {
        y: '#495057', Y: '#f8f9fa', s: '#f5cfa0', W: '#ffffff', b: '#1d1e2c',
        k: '#1d1e2c', r: '#d90429', B: '#343a40', G: '#adb5bd', d: '#1b1d24'
      }
    };
    for (const cid of Object.keys(classPalettes)) {
      cache[`player_${cid}_0`] = makeSprite(WARDEN_F1, classPalettes[cid], 2);
      cache[`player_${cid}_1`] = makeSprite(WARDEN_F2, classPalettes[cid], 2);
      cache[`player_${cid}_flash`] = makeFlash(cache[`player_${cid}_0`]);
    }
    // Backwards-compatible aliases
    cache.player_0 = cache.player_fire_0;
    cache.player_1 = cache.player_fire_1;
    cache.player_flash = cache.player_fire_flash;

    // 5 Elemental R Beast Transformation Sprites (22x22 scaled 2x = 44x44px)
    const beastSpecs = {
      fire: {
        f0: BEAST_FIRE_0, f1: BEAST_FIRE_1,
        pal: { r: '#c1121f', O: '#ff6b35', Y: '#ffd166', W: '#ffffff', k: '#1d1e2c' }
      },
      water: {
        f0: BEAST_WATER_0, f1: BEAST_WATER_1,
        pal: { c: '#0077b6', C: '#48cae4', B: '#1d4e89', W: '#e0fbfc', k: '#091526' }
      },
      earth: {
        f0: BEAST_EARTH_0, f1: BEAST_EARTH_1,
        pal: { d: '#2b2430', D: '#5c4b51', p: '#7b2cbf', P: '#c77dff', W: '#f3d9fa', S: '#9d4edd', k: '#111218' }
      },
      wood: {
        f0: BEAST_WOOD_0, f1: BEAST_WOOD_1,
        pal: { g: '#1b4332', G: '#52b788', L: '#d8f3dc', d: '#4a311f', D: '#7f5539', k: '#0f1f17' }
      },
      iron: {
        f0: BEAST_IRON_0, f1: BEAST_IRON_1,
        pal: { m: '#343a40', M: '#adb5bd', W: '#f8f9fa', c: '#0077b6', C: '#4cc9f0', k: '#14171f' }
      }
    };
    for (const cid of Object.keys(beastSpecs)) {
      const b = beastSpecs[cid];
      cache[`beast_${cid}_0`] = makeSprite(b.f0, b.pal, 2);
      cache[`beast_${cid}_1`] = makeSprite(b.f1, b.pal, 2);
      cache[`beast_${cid}_flash`] = makeFlash(cache[`beast_${cid}_0`]);
    }

    // Enemy Scout
    const sPal = {
      c: '#4a1c24', C: '#a4161a', d: '#2b2d42', e: '#ffbe0b',
      k: '#1a1a24', R: '#ba181b', r: '#e5383b', Y: '#ffd166'
    };
    cache.scout_0 = makeSprite(SCOUT_F1, sPal, 2);
    cache.scout_1 = makeSprite(SCOUT_F2, sPal, 2);
    cache.scout_flash = makeFlash(cache.scout_0);

    // Enemy Striker
    const stPal = {
      b: '#240046', B: '#5a189a', c: '#00b4d8', w: '#ffffff',
      p: '#3c096c', P: '#7b2cbf', Y: '#ffd166', d: '#1d1e2c'
    };
    cache.striker_0 = makeSprite(STRIKER_F1, stPal, 2);
    cache.striker_flash = makeFlash(cache.striker_0);

    // Enemy Brute
    const bPal = {
      m: '#2b2d42', M: '#5c677d', d: '#1d1e2c', e: '#ff6b35',
      R: '#c1121f', Y: '#ffd166', k: '#111218'
    };
    cache.brute_0 = makeSprite(BRUTE_F1, bPal, 2);
    cache.brute_flash = makeFlash(cache.brute_0);

    // Rival Challenger (generic AI rival)
    const rPal = {
      y: '#e85d04', Y: '#ffba08', A: '#ff4d6d', d: '#1d1e2c',
      w: '#ffffff', c: '#800f2f', k: '#14141d'
    };
    cache.rival_0 = makeSprite(CHAMP_F1, rPal, 2);
    cache.rival_flash = makeFlash(cache.rival_0);

    // Per-Champion themed sprites
    for (const id of Object.keys(EC.CHAMPIONS)) {
      const ch = EC.CHAMPIONS[id];
      const pal = {
        y: '#b57b14', Y: '#ffd700', A: ch.color, d: '#181a24',
        w: '#ffffff', c: ch.accent, k: '#111218'
      };
      cache[`champ_${id}`] = makeSprite(CHAMP_F1, pal, 3);
      cache[`champ_${id}_flash`] = makeFlash(cache[`champ_${id}`]);
    }

    // Player Auto-Turret
    cache.turret = makeSprite(TURRET_GRID, {
      c: '#184e77', C: '#34a0a4', g: '#06d6a0', G: '#b5ffe9',
      m: '#2b2d42', M: '#6c757d', d: '#1d1e2c'
    }, 2);

    // Enemy Flame-Turret
    cache.enemy_turret = makeSprite(TURRET_GRID, {
      c: '#6a040f', C: '#d00000', g: '#f48c06', G: '#ffea00',
      m: '#2b2d42', M: '#5c677d', d: '#1d1e2c'
    }, 2);

    // Resource Nodes
    cache.node_wood = makeSprite(TREE_GRID, {
      g: '#1b4332', G: '#2d6a4f', L: '#52b788', d: '#143326',
      b: '#5c3a21', B: '#8d5524'
    }, 3);
    cache.node_iron = makeSprite(IRON_GRID, {
      m: '#2b2d42', M: '#6c757d', l: '#adb5bd', d: '#343a40', s: '#f8f9fa'
    }, 3);
    cache.node_shards = makeSprite(CRYSTAL_GRID, {
      c: '#0077b6', C: '#48cae4', w: '#e0fbfc', p: '#9d4edd',
      m: '#2b2d42', M: '#495057'
    }, 3);
    cache.chest = makeSprite(CHEST_GRID, {
      y: '#b57b14', Y: '#ffd166', b: '#6f3e1d', w: '#ffffff'
    }, 2);
    cache.crate = makeSprite(CRATE_GRID, {
      c: '#0077b6', C: '#48cae4', b: '#1d3557', Y: '#ffd166', w: '#ffffff'
    }, 3);

    // Camp Buildings
    const bldPal = {
      s: '#495057', S: '#adb5bd', o: '#f77f00', O: '#ff6b35',
      b: '#5c3a21', B: '#8d5524', r: '#9d0208', R: '#dc2f02',
      d: '#1d1e2c', Y: '#ffd166', y: '#b57b14', w: '#ffffff',
      m: '#2b2d42', M: '#6c757d', g: '#06d6a0', G: '#b5ffe9',
      c: '#0096c7', C: '#48cae4', p: '#9d4edd'
    };
    cache.bld_forge = makeSprite(BLD_FORGE, bldPal, 3);
    cache.bld_extractor = makeSprite(BLD_EXTRACTOR, bldPal, 3);
    cache.bld_condenser = makeSprite(BLD_CONDENSER, bldPal, 3);
    cache.bld_tactics = makeSprite(BLD_TACTICS, bldPal, 3);
    cache.bld_shrine = makeSprite(BLD_SHRINE, bldPal, 3);
    cache.bld_watchtower_n = makeSprite(BLD_TOWER, bldPal, 3);
    cache.bld_watchtower_s = makeSprite(BLD_TOWER, bldPal, 3);
  }

  return {
    init,
    get(key) { return cache[key]; },
    getTile(type, variant) { return buildTile(type, variant); }
  };
})();
