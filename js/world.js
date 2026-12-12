// EMBERCREST — Interconnected Frontier World & Quick Clash Arena Generator
window.EC = window.EC || {};

EC.World = (function () {
  // Deterministic PRNG for consistent valley geography
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function dist(ax, ay, bx, by) {
    return Math.hypot(ax - bx, ay - by);
  }

  // Pre-bake static tilemap into crisp offscreen chunks (24x24 tiles = 768x768px each)
  function buildStaticChunks(world) {
    const T = EC.TILE_SIZE;
    const chunkTiles = 24;
    const chunkPx = chunkTiles * T;
    const cols = Math.ceil(world.width / chunkTiles);
    const rows = Math.ceil(world.height / chunkTiles);
    const chunks = [];

    for (let cy = 0; cy < rows; cy++) {
      for (let cx = 0; cx < cols; cx++) {
        const tx0 = cx * chunkTiles;
        const ty0 = cy * chunkTiles;
        const tw = Math.min(chunkTiles, world.width - tx0);
        const th = Math.min(chunkTiles, world.height - ty0);
        const c = document.createElement('canvas');
        c.width = tw * T;
        c.height = th * T;
        const g = c.getContext('2d');
        g.imageSmoothingEnabled = false;

        for (let y = 0; y < th; y++) {
          for (let x = 0; x < tw; x++) {
            const idx = (ty0 + y) * world.width + (tx0 + x);
            const img = EC.Sprites.getTile(world.tiles[idx], world.variants[idx]);
            g.drawImage(img, x * T, y * T);
          }
        }
        chunks.push({
          canvas: c,
          x: tx0 * T,
          y: ty0 * T,
          w: tw * T,
          h: th * T
        });
      }
    }
    world.staticChunks = chunks;
    return world;
  }

  function createFrontierWorld(save) {
    const W = EC.MAP_W;
    const H = EC.MAP_H;
    const T = EC.TILE_SIZE;
    const tiles = new Uint8Array(W * H);
    const variants = new Uint8Array(W * H);
    const rng = mulberry32(42077);

    const setTile = (tx, ty, id) => {
      if (tx < 0 || ty < 0 || tx >= W || ty >= H) return;
      tiles[ty * W + tx] = id;
    };
    const getTile = (tx, ty) => {
      if (tx < 0 || ty < 0 || tx >= W || ty >= H) return EC.TILES.WALL_CLIFF;
      return tiles[ty * W + tx];
    };

    // 1. Paint base biome floors
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        variants[y * W + x] = Math.floor(rng() * 12);
        // Outer mountain border
        if (x < 3 || y < 3 || x >= W - 3 || y >= H - 3) {
          setTile(x, y, y < 30 ? EC.TILES.WALL_BASTION : EC.TILES.WALL_CLIFF);
          continue;
        }
        const dCamp = dist(x, y, EC.CAMP_CENTER.tx, EC.CAMP_CENTER.ty);
        if (dCamp < 13) {
          setTile(x, y, dCamp < 8.5 ? EC.TILES.CAMP_FLOOR : EC.TILES.GRASS);
          continue;
        }
        // Determine closest sector influence
        if (y < 32 && x > 28 && x < 68) {
          setTile(x, y, EC.TILES.BASTION_FLOOR);
        } else if (y < 60 && x < 48) {
          setTile(x, y, rng() < 0.08 ? EC.TILES.FLOWERS : EC.TILES.GRASS);
        } else if (y < 60 && x >= 48) {
          setTile(x, y, EC.TILES.RUINS_FLOOR);
        } else if (y >= 60 && x < 48) {
          setTile(x, y, EC.TILES.QUARRY_FLOOR);
        } else {
          setTile(x, y, rng() < 0.035 ? EC.TILES.LAVA_CRACK : EC.TILES.CINDER_FLOOR);
        }
      }
    }

    // 2. Scenic terrain features (ruins ponds, quarry pillars, bastion walls)
    const paintBlob = (cx, cy, r, tileId) => {
      for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
        for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
          if (dist(x, y, cx, cy) <= r) setTile(x, y, tileId);
        }
      }
    };
    // Sunken Ruins pools
    paintBlob(63, 34, 3.2, EC.TILES.WATER);
    paintBlob(75, 55, 3.6, EC.TILES.WATER);
    paintBlob(87, 36, 2.8, EC.TILES.WATER);
    // Meadow pond
    paintBlob(20, 32, 3.0, EC.TILES.WATER);
    // Quarry rocky ridges
    paintBlob(34, 62, 2.4, EC.TILES.WALL_CLIFF);
    paintBlob(14, 73, 2.2, EC.TILES.WALL_CLIFF);
    // Cinder basalt pillars
    paintBlob(60, 81, 2.3, EC.TILES.WALL_CLIFF);
    paintBlob(85, 74, 2.5, EC.TILES.WALL_CLIFF);
    // Bastion flank walls (leaving clean central grand approach!)
    for (let x = 30; x <= 66; x++) {
      if (Math.abs(x - 48) > 4) {
        setTile(x, 32, EC.TILES.WALL_BASTION);
        setTile(x, 31, EC.TILES.WALL_BASTION);
      }
    }
    // Ruins decorative stone pillars
    [[64, 48], [72, 38], [84, 48], [70, 50]].forEach(([px, py]) => {
      setTile(px, py, EC.TILES.WALL_STONE);
    });

    // 3. Carve clean roads & lanterns from Camp -> each Sector Beacon -> Sector Arena
    const lanterns = [];
    const carveRoad = (x0, y0, x1, y1, sectorId) => {
      const steps = Math.ceil(dist(x0, y0, x1, y1) * 2);
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const cx = Math.round(x0 + (x1 - x0) * t);
        const cy = Math.round(y0 + (y1 - y0) * t);
        for (let oy = -1; oy <= 1; oy++) {
          for (let ox = -1; ox <= 1; ox++) {
            const tx = cx + ox;
            const ty = cy + oy;
            if (tx > 3 && ty > 3 && tx < W - 4 && ty < H - 4) {
              const cur = getTile(tx, ty);
              if (cur !== EC.TILES.CAMP_FLOOR && cur !== EC.TILES.ARENA_FLOOR) {
                setTile(tx, ty, EC.TILES.PATH);
              }
            }
          }
        }
        if (i > 12 && i < steps - 8 && i % 16 === 0) {
          lanterns.push({
            x: (cx + 2) * T + T / 2,
            y: (cy - 1) * T + T / 2,
            sectorId
          });
        }
      }
    };

    for (const sec of EC.SECTORS) {
      carveRoad(EC.CAMP_CENTER.tx, EC.CAMP_CENTER.ty, sec.beacon.tx, sec.beacon.ty, sec.id);
      carveRoad(sec.beacon.tx, sec.beacon.ty, sec.arena.tx, sec.arena.ty, sec.id);
    }

    // 4. Carve clean Beacon Pads & Champion Arenas
    const beacons = [];
    const arenas = [];
    for (const sec of EC.SECTORS) {
      paintBlob(sec.beacon.tx, sec.beacon.ty, 4.2, EC.TILES.ARENA_FLOOR);
      paintBlob(sec.arena.tx, sec.arena.ty, 5.8, EC.TILES.ARENA_FLOOR);
      const claimed = save.claimedBeacons.includes(sec.id);
      beacons.push({
        sectorId: sec.id,
        name: sec.name,
        tier: sec.tier,
        color: sec.color,
        x: sec.beacon.tx * T + T / 2,
        y: sec.beacon.ty * T + T / 2,
        radius: 108,
        progress: claimed ? 100 : 0,
        claimed,
        contested: false,
        pulse: 0,
        guardSpawned: false
      });
      arenas.push({
        sectorId: sec.id,
        championId: sec.championId,
        x: sec.arena.tx * T + T / 2,
        y: sec.arena.ty * T + T / 2,
        radius: 170,
        defeated: save.defeatedChampions.includes(sec.championId),
        bossActive: false
      });
    }

    // Ensure all 8 Relic spots are clear and reachable
    const relicChests = EC.RELICS.map(r => {
      paintBlob(r.pos.tx, r.pos.ty, 2.4, EC.TILES.PATH);
      return {
        id: r.id,
        relic: r,
        x: r.pos.tx * T + T / 2,
        y: r.pos.ty * T + T / 2,
        opened: save.discoveredRelics.includes(r.id)
      };
    });

    // Re-stamp Hearth Camp Plaza cleanly
    paintBlob(EC.CAMP_CENTER.tx, EC.CAMP_CENTER.ty, 8.2, EC.TILES.CAMP_FLOOR);

    // 5. Camp Building Pads
    const buildingPads = Object.values(EC.BUILDINGS).map(b => ({
      id: b.id,
      def: b,
      x: (EC.CAMP_CENTER.tx + b.offset.dx) * T + T / 2,
      y: (EC.CAMP_CENTER.ty + b.offset.dy) * T + T / 2,
      fireCd: 0
    }));

    // 6. Place Interactive Resource Nodes (Wood, Iron, Aether Shards) cleanly away from roads & pads
    const resourceNodes = [];
    const isClearForNode = (tx, ty) => {
      const tile = getTile(tx, ty);
      if (EC.SOLID_TILES.has(tile) || tile === EC.TILES.PATH || tile === EC.TILES.CAMP_FLOOR || tile === EC.TILES.ARENA_FLOOR) return false;
      const wx = tx * T + T / 2;
      const wy = ty * T + T / 2;
      if (dist(wx, wy, EC.CAMP_CENTER.tx * T, EC.CAMP_CENTER.ty * T) < 330) return false;
      for (const b of beacons) if (dist(wx, wy, b.x, b.y) < 165) return false;
      for (const a of arenas) if (dist(wx, wy, a.x, a.y) < 220) return false;
      for (const c of relicChests) if (dist(wx, wy, c.x, c.y) < 100) return false;
      for (const n of resourceNodes) if (dist(wx, wy, n.x, n.y) < 88) return false;
      return true;
    };

    const spawnNodes = (kind, count, xMin, xMax, yMin, yMax, yieldAmt) => {
      let placed = 0, attempts = 0;
      while (placed < count && attempts < count * 25) {
        attempts++;
        const tx = Math.floor(xMin + rng() * (xMax - xMin));
        const ty = Math.floor(yMin + rng() * (yMax - yMin));
        if (!isClearForNode(tx, ty)) continue;
        resourceNodes.push({
          id: `${kind}_${placed}_${tx}_${ty}`,
          kind, // 'wood' | 'iron' | 'shards'
          x: tx * T + T / 2,
          y: ty * T + T / 2,
          hp: 2,
          maxHp: 2,
          yieldAmt,
          respawnTimer: 0,
          hitFlash: 0,
          shake: 0
        });
        placed++;
      }
    };

    spawnNodes('wood', 28, 6, 46, 30, 58, 12);
    spawnNodes('wood', 10, 52, 86, 30, 56, 12);
    spawnNodes('iron', 12, 54, 88, 30, 58, 11);
    spawnNodes('iron', 24, 6, 46, 60, 89, 14);
    spawnNodes('shards', 10, 8, 44, 62, 88, 8);
    spawnNodes('shards', 18, 52, 89, 60, 89, 11);
    spawnNodes('shards', 10, 32, 64, 6, 30, 14);

    return buildStaticChunks({
      mode: 'frontier',
      width: W,
      height: H,
      tiles,
      variants,
      lanterns,
      beacons,
      arenas,
      relicChests,
      buildingPads,
      resourceNodes,
      supplyDrop: null,
      supplyTimer: 40,
      campX: EC.CAMP_CENTER.tx * T + T / 2,
      campY: EC.CAMP_CENTER.ty * T + T / 2,
      getTile,
      isSolidAt(wx, wy) {
        const tx = Math.floor(wx / T);
        const ty = Math.floor(wy / T);
        return EC.SOLID_TILES.has(getTile(tx, ty));
      },
      getSectorAt(wx, wy) {
        const tx = wx / T;
        const ty = wy / T;
        if (dist(tx, ty, EC.CAMP_CENTER.tx, EC.CAMP_CENTER.ty) < 11.5) {
          return { id: 'camp', name: 'Hearth Camp', subtitle: 'Safe Haven & Base', color: '#ffd166', tier: 0 };
        }
        if (ty < 32 && tx > 28 && tx < 68) return EC.SECTORS[4];
        if (ty < 60 && tx < 48) return EC.SECTORS[0];
        if (ty < 60 && tx >= 48) return EC.SECTORS[1];
        if (ty >= 60 && tx < 48) return EC.SECTORS[2];
        return EC.SECTORS[3];
      }
    });
  }

  // Compact competitive arena for 1-click Quick Clash mode
  function createQuickClashWorld() {
    const W = 38;
    const H = 28;
    const T = EC.TILE_SIZE;
    const tiles = new Uint8Array(W * H);
    const variants = new Uint8Array(W * H);
    const rng = mulberry32(99105);

    const setTile = (tx, ty, id) => {
      if (tx < 0 || ty < 0 || tx >= W || ty >= H) return;
      tiles[ty * W + tx] = id;
    };
    const getTile = (tx, ty) => {
      if (tx < 0 || ty < 0 || tx >= W || ty >= H) return EC.TILES.WALL_BASTION;
      return tiles[ty * W + tx];
    };

    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        variants[y * W + x] = Math.floor(rng() * 10);
        if (x < 2 || y < 2 || x >= W - 2 || y >= H - 2) {
          setTile(x, y, EC.TILES.WALL_BASTION);
        } else {
          const dCenter = dist(x, y, W / 2, H / 2);
          if (dCenter < 5.5) setTile(x, y, EC.TILES.ARENA_FLOOR);
          else if (Math.abs(x - W / 2) <= 1.5 || Math.abs(y - H / 2) <= 1.5) setTile(x, y, EC.TILES.PATH);
          else setTile(x, y, EC.TILES.CAMP_FLOOR);
        }
      }
    }

    // 4 tactical cover pillars (classic Tanki / MOBA arena sightlines)
    const pillars = [
      [11, 8], [12, 8], [11, 9],
      [25, 8], [26, 8], [26, 9],
      [11, 18], [11, 19], [12, 19],
      [26, 18], [25, 19], [26, 19]
    ];
    for (const [px, py] of pillars) setTile(px, py, EC.TILES.WALL_STONE);

    return buildStaticChunks({
      mode: 'quickclash',
      width: W,
      height: H,
      tiles,
      variants,
      lanterns: [
        { x: 14 * T, y: 11 * T, sectorId: 'clash' },
        { x: 24 * T, y: 11 * T, sectorId: 'clash' },
        { x: 14 * T, y: 17 * T, sectorId: 'clash' },
        { x: 24 * T, y: 17 * T, sectorId: 'clash' }
      ],
      beacons: [],
      arenas: [],
      relicChests: [],
      buildingPads: [],
      resourceNodes: [],
      supplyDrop: null,
      campX: (W / 2) * T,
      campY: (H / 2) * T,
      getTile,
      isSolidAt(wx, wy) {
        const tx = Math.floor(wx / T);
        const ty = Math.floor(wy / T);
        return EC.SOLID_TILES.has(getTile(tx, ty));
      },
      getSectorAt() {
        return { id: 'clash', name: 'Quick Clash Arena', subtitle: 'Competitive Skirmish', color: '#ff9f1c', tier: 2 };
      }
    });
  }

  // Isolated Biome-Themed Sector Battle Arena (38x28 tiles, pre-baked static chunks)
  function createSectorArenaWorld(sectorId) {
    const sec = EC.SECTORS.find(s => s.id === sectorId) || EC.SECTORS[0];
    const W = 38;
    const H = 28;
    const T = EC.TILE_SIZE;
    const tiles = new Uint8Array(W * H);
    const variants = new Uint8Array(W * H);
    const rng = mulberry32(71000 + sec.tier * 1337);

    const themes = {
      meadow:  { floor: EC.TILES.GRASS,         accent: EC.TILES.FLOWERS,    wall: EC.TILES.WALL_CLIFF,   pillar: EC.TILES.WALL_STONE,   trim: EC.TILES.PATH },
      ruins:   { floor: EC.TILES.RUINS_FLOOR,   accent: EC.TILES.RUINS_FLOOR, wall: EC.TILES.WALL_STONE,  pillar: EC.TILES.WALL_STONE,   trim: EC.TILES.CAMP_FLOOR },
      quarry:  { floor: EC.TILES.QUARRY_FLOOR,  accent: EC.TILES.QUARRY_FLOOR, wall: EC.TILES.WALL_CLIFF, pillar: EC.TILES.WALL_CLIFF,   trim: EC.TILES.ARENA_FLOOR },
      wastes:  { floor: EC.TILES.CINDER_FLOOR,  accent: EC.TILES.LAVA_CRACK, wall: EC.TILES.WALL_CLIFF,   pillar: EC.TILES.WALL_BASTION, trim: EC.TILES.ARENA_FLOOR },
      bastion: { floor: EC.TILES.BASTION_FLOOR, accent: EC.TILES.BASTION_FLOOR, wall: EC.TILES.WALL_BASTION, pillar: EC.TILES.WALL_BASTION, trim: EC.TILES.ARENA_FLOOR }
    };
    const th = themes[sec.id] || themes.meadow;

    const setTile = (tx, ty, id) => {
      if (tx < 0 || ty < 0 || tx >= W || ty >= H) return;
      tiles[ty * W + tx] = id;
    };
    const getTile = (tx, ty) => {
      if (tx < 0 || ty < 0 || tx >= W || ty >= H) return th.wall;
      return tiles[ty * W + tx];
    };

    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        variants[y * W + x] = Math.floor(rng() * 12);
        if (x < 2 || y < 2 || x >= W - 2 || y >= H - 2) {
          setTile(x, y, th.wall);
        } else {
          const dCenter = dist(x, y, W / 2, H / 2);
          if (dCenter < 5.6) {
            setTile(x, y, EC.TILES.ARENA_FLOOR);
          } else if (Math.abs(x - W / 2) <= 1.2 || Math.abs(y - H / 2) <= 1.2) {
            setTile(x, y, th.trim);
          } else {
            setTile(x, y, rng() < 0.06 ? th.accent : th.floor);
          }
        }
      }
    }

    // Ruins decorative shallow water corners
    if (sec.id === 'ruins') {
      [[3, 3], [4, 3], [3, 4], [W - 4, 3], [W - 5, 3], [W - 4, 4], [3, H - 4], [3, H - 5], [4, H - 4], [W - 4, H - 4], [W - 5, H - 4], [W - 4, H - 5]]
        .forEach(([wx, wy]) => setTile(wx, wy, EC.TILES.WATER));
    }

    // 4 clean tactical cover pillars inside the isolated arena
    const pillars = [
      [11, 8], [12, 8], [11, 9],
      [25, 8], [26, 8], [26, 9],
      [11, 18], [11, 19], [12, 19],
      [26, 18], [25, 19], [26, 19]
    ];
    for (const [px, py] of pillars) setTile(px, py, th.pillar);

    return buildStaticChunks({
      mode: 'sector_arena',
      sectorId: sec.id,
      sector: sec,
      width: W,
      height: H,
      tiles,
      variants,
      lanterns: [
        { x: 14 * T, y: 11 * T, sectorId: 'clash' },
        { x: 24 * T, y: 11 * T, sectorId: 'clash' },
        { x: 14 * T, y: 17 * T, sectorId: 'clash' },
        { x: 24 * T, y: 17 * T, sectorId: 'clash' }
      ],
      beacons: [],
      arenas: [],
      relicChests: [],
      buildingPads: [],
      resourceNodes: [],
      supplyDrop: null,
      campX: (W / 2) * T,
      campY: (H / 2) * T,
      getTile,
      isSolidAt(wx, wy) {
        const tx = Math.floor(wx / T);
        const ty = Math.floor(wy / T);
        return EC.SOLID_TILES.has(getTile(tx, ty));
      },
      getSectorAt() {
        return sec;
      }
    });
  }

  // Endless Survival Arena (expandable from 42x32 up to 96x74 tiles — selectable stage biomes & layouts!)
  function createSurvivalWorld(stageId = 'wastes', sizeOpts = null) {
    const W = (sizeOpts && sizeOpts.w) ? sizeOpts.w : 42;
    const H = (sizeOpts && sizeOpts.h) ? sizeOpts.h : 32;
    const arenaTier = (sizeOpts && sizeOpts.tier != null) ? sizeOpts.tier : 0;
    const T = EC.TILE_SIZE;
    const tiles = new Uint8Array(W * H);
    const variants = new Uint8Array(W * H);
    const seedMap = { meadow: 11203, ruins: 22409, quarry: 33617, wastes: 55219, bastion: 77813 };
    const rng = mulberry32((seedMap[stageId] || 55219) + W * 31 + H * 17);

    const setTile = (tx, ty, id) => {
      if (tx < 0 || ty < 0 || tx >= W || ty >= H) return;
      tiles[ty * W + tx] = id;
    };
    const getTile = (tx, ty) => {
      if (tx < 0 || ty < 0 || tx >= W || ty >= H) return EC.TILES.WALL_BASTION;
      return tiles[ty * W + tx];
    };

    const wallMap = {
      meadow: EC.TILES.WALL_CLIFF,
      ruins: EC.TILES.WALL_STONE,
      quarry: EC.TILES.WALL_CLIFF,
      wastes: EC.TILES.WALL_BASTION,
      bastion: EC.TILES.WALL_BASTION
    };
    const wallTile = wallMap[stageId] || EC.TILES.WALL_BASTION;
    const centerRadius = Math.max(6.2, Math.min(W, H) * 0.19);
    const pathHalf = Math.max(1.2, Math.min(2.2, Math.min(W, H) * 0.035));

    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        variants[y * W + x] = Math.floor(rng() * 12);
        if (x < 2 || y < 2 || x >= W - 2 || y >= H - 2) {
          setTile(x, y, wallTile);
        } else {
          const dCenter = dist(x, y, W / 2, H / 2);
          if (dCenter < centerRadius) {
            setTile(x, y, EC.TILES.ARENA_FLOOR);
          } else if (Math.abs(x - W / 2) <= pathHalf || Math.abs(y - H / 2) <= pathHalf) {
            setTile(x, y, EC.TILES.PATH);
          } else if (stageId === 'meadow') {
            setTile(x, y, rng() < 0.08 ? EC.TILES.FLOWERS : EC.TILES.GRASS);
          } else if (stageId === 'ruins') {
            setTile(x, y, EC.TILES.RUINS_FLOOR);
          } else if (stageId === 'quarry') {
            setTile(x, y, EC.TILES.QUARRY_FLOOR);
          } else if (stageId === 'bastion') {
            setTile(x, y, EC.TILES.BASTION_FLOOR);
          } else {
            setTile(x, y, rng() < 0.045 ? EC.TILES.LAVA_CRACK : EC.TILES.CINDER_FLOOR);
          }
        }
      }
    }

    // Distinct cover layouts per Survival stage (scaled proportionally to arena size)
    const lx = Math.round(W * 0.27);
    const rx = W - 1 - lx;
    const ty = Math.round(H * 0.29);
    const by = H - 1 - ty;
    const cx = Math.floor(W / 2);
    const cy = Math.floor(H / 2);

    if (stageId === 'ruins') {
      // Twin flooded pools + inner pillars
      const poolR = W >= 70 ? 2 : 1;
      for (let dy = -poolR; dy <= poolR; dy++) {
        for (let dx = -poolR; dx <= poolR; dx++) {
          setTile(lx + dx, cy + dy, EC.TILES.WATER);
          setTile(rx + dx, cy + dy, EC.TILES.WATER);
        }
      }
      const pxL = Math.round(W * 0.36);
      const pxR = W - 1 - pxL;
      [[pxL, ty], [pxR, ty], [pxL, by], [pxR, by]].forEach(([px, py]) => setTile(px, py, EC.TILES.WALL_STONE));
    } else if (stageId === 'bastion') {
      // Twin fortress flank walls
      const wallSpan = Math.max(4, Math.round(W * 0.11));
      for (let i = 0; i <= wallSpan; i++) {
        setTile(lx + i, ty, wallTile);
        setTile(lx + i, by, wallTile);
        setTile(rx - i, ty, wallTile);
        setTile(rx - i, by, wallTile);
      }
    } else if (stageId === 'meadow') {
      // Open glade with light corner cover
      [[lx, ty], [rx, ty], [lx, by], [rx, by]].forEach(([px, py]) => setTile(px, py, EC.TILES.WALL_STONE));
    } else {
      const pillars = [
        [lx, ty], [lx + 1, ty], [lx, ty + 1],
        [rx, ty], [rx - 1, ty], [rx, ty + 1],
        [lx, by], [lx + 1, by], [lx, by - 1],
        [rx, by], [rx - 1, by], [rx, by - 1]
      ];
      for (const [px, py] of pillars) setTile(px, py, wallTile);
    }

    const stageMeta = (EC.SECTORS && EC.SECTORS.find(s => s.id === stageId)) || {
      id: 'wastes', name: 'Cinder Wastes', subtitle: 'Horde Colosseum', color: '#e63946', tier: 3
    };

    const lanX1 = Math.round(W * 0.36);
    const lanX2 = W - lanX1;
    const lanY1 = Math.round(H * 0.37);
    const lanY2 = H - lanY1;

    return buildStaticChunks({
      mode: 'survival',
      stageId,
      arenaTier,
      width: W,
      height: H,
      tiles,
      variants,
      lanterns: [
        { x: lanX1 * T, y: lanY1 * T, sectorId: 'clash' },
        { x: lanX2 * T, y: lanY1 * T, sectorId: 'clash' },
        { x: lanX1 * T, y: lanY2 * T, sectorId: 'clash' },
        { x: lanX2 * T, y: lanY2 * T, sectorId: 'clash' }
      ],
      beacons: [],
      arenas: [],
      relicChests: [],
      buildingPads: [],
      resourceNodes: [],
      supplyDrop: null,
      campX: (W / 2) * T,
      campY: (H / 2) * T,
      getTile,
      isSolidAt(wx, wy) {
        const tx = Math.floor(wx / T);
        const ty = Math.floor(wy / T);
        return EC.SOLID_TILES.has(getTile(tx, ty));
      },
      getSectorAt() {
        return { id: stageId, name: `${stageMeta.name} Survival`, subtitle: stageMeta.subtitle, color: stageMeta.color, tier: stageMeta.tier };
      }
    });
  }

  // Elemental Slash Colosseum (scales cleanly: 1v1 = 34x24, 3v3 = 54x38, 5v5 = 68x48)
  function createDuelWorld(teamSize = 1) {
    const size = teamSize >= 5 ? 5 : (teamSize >= 3 ? 3 : 1);
    const W = size === 5 ? 68 : (size === 3 ? 54 : 34);
    const H = size === 5 ? 48 : (size === 3 ? 38 : 24);
    const T = EC.TILE_SIZE;
    const tiles = new Uint8Array(W * H);
    const variants = new Uint8Array(W * H);
    const rng = mulberry32(88301 + size * 97);

    const setTile = (tx, ty, id) => {
      if (tx < 0 || ty < 0 || tx >= W || ty >= H) return;
      tiles[ty * W + tx] = id;
    };
    const getTile = (tx, ty) => {
      if (tx < 0 || ty < 0 || tx >= W || ty >= H) return EC.TILES.WALL_BASTION;
      return tiles[ty * W + tx];
    };

    const ringRad = size === 5 ? 13.0 : (size === 3 ? 10.2 : 6.8);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        variants[y * W + x] = Math.floor(rng() * 10);
        if (x < 2 || y < 2 || x >= W - 2 || y >= H - 2) {
          setTile(x, y, EC.TILES.WALL_BASTION);
        } else {
          const dCenter = dist(x, y, W / 2, H / 2);
          if (dCenter < ringRad) setTile(x, y, EC.TILES.ARENA_FLOOR);
          else if (Math.abs(y - H / 2) <= (size > 1 ? 2.0 : 1.2)) setTile(x, y, EC.TILES.PATH);
          else setTile(x, y, EC.TILES.BASTION_FLOOR);
        }
      }
    }

    // Symmetrical tactical pillars for teamfights & line-of-sight
    const pillars = [];
    if (size === 1) {
      pillars.push([16, 6], [17, 6], [16, 17], [17, 17]);
    } else if (size === 3) {
      pillars.push(
        [17, 11], [18, 11], [35, 11], [36, 11],
        [17, 26], [18, 26], [35, 26], [36, 26]
      );
    } else {
      pillars.push(
        [21, 12], [22, 12], [21, 13],
        [45, 12], [46, 12], [46, 13],
        [21, 34], [21, 35], [22, 35],
        [46, 34], [45, 35], [46, 35]
      );
    }
    for (const [px, py] of pillars) setTile(px, py, EC.TILES.WALL_STONE);

    const lanX1 = Math.round(W * 0.29);
    const lanX2 = W - lanX1;
    const lanY1 = Math.round(H * 0.32);
    const lanY2 = H - lanY1;
    const fmtLabel = size === 5 ? '5v5 Full Elements • BO7' : (size === 3 ? '3v3 Squad Clash • BO5' : '1v1 Showdown • BO3');

    return buildStaticChunks({
      mode: 'duel',
      teamSize: size,
      width: W,
      height: H,
      tiles,
      variants,
      lanterns: [
        { x: lanX1 * T, y: lanY1 * T, sectorId: 'clash' },
        { x: lanX2 * T, y: lanY1 * T, sectorId: 'clash' },
        { x: lanX1 * T, y: lanY2 * T, sectorId: 'clash' },
        { x: lanX2 * T, y: lanY2 * T, sectorId: 'clash' }
      ],
      beacons: [],
      arenas: [],
      relicChests: [],
      buildingPads: [],
      resourceNodes: [],
      supplyDrop: null,
      campX: (W / 2) * T,
      campY: (H / 2) * T,
      getTile,
      isSolidAt(wx, wy) {
        const tx = Math.floor(wx / T);
        const ty = Math.floor(wy / T);
        return EC.SOLID_TILES.has(getTile(tx, ty));
      },
      getSectorAt() {
        return { id: 'duel', name: `Elemental Slash (${size}v${size})`, subtitle: fmtLabel, color: '#ffd166', tier: 3 };
      }
    });
  }

  return {
    createFrontierWorld,
    createQuickClashWorld,
    createSectorArenaWorld,
    createSurvivalWorld,
    createDuelWorld
  };
})();
