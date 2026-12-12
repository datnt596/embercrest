// EMBERCREST — Main Game Loop, Rendering Pipeline, Input & Progression Engine
window.EC = window.EC || {};

EC.Game = (function () {
  const game = {
    canvas: null,
    ctx: null,
    save: null,
    world: null,
    mode: 'title', // 'title' | 'frontier' | 'sector_arena' | 'quickclash' | 'survival' | 'duel'
    paused: false,
    player: null,
    allies: [],
    enemies: [],
    projectiles: [],
    turrets: [],
    hazards: [],
    effects: [],
    telegraphs: [],
    particles: [],
    loot: [],
    floatTexts: [],
    activeBoss: null,
    quickClash: null,
    sectorArena: null,
    survival: null,
    duel: null,
    overworldReturnPos: null,
    nearbyInteract: null,
    banner: null,
    toastQueue: [],

    // Camera & feel
    camX: 0,
    camY: 0,
    shakeTime: 0,
    shakeMag: 0,
    hitstop: 0,
    time: 0,
    passiveTimer: 0,
    saveTimer: 0,
    activeSectorId: 'camp',
    engagedSectorId: null, // Strictly null until player clicks ENTER AREA!
    currentSectorName: 'Hearth Camp',

    // Input state
    keys: {},
    mouse: { x: 0, y: 0, down: false, worldX: 0, worldY: 0, active: false },
    touch: { moveX: 0, moveY: 0, attackHeld: false, active: false }
  };

  function init() {
    game.canvas = document.getElementById('gameCanvas');
    game.ctx = game.canvas.getContext('2d');
    game.ctx.imageSmoothingEnabled = false;

    EC.Sprites.init();

    const boot = EC.Storage.init();
    game.hasExistingSave = boot.isExisting;
    game.save = boot.save;
    EC.Audio.init(game.save.settings);

    // Load Frontier world in background so Title screen showcases a living Hearth Camp!
    setupFrontier(true);
    game.mode = 'title';

    bindInputs();
    handleResize();
    window.addEventListener('resize', handleResize);

    EC.UI.init(game);

    let last = performance.now();
    function loop(now) {
      const rawDt = (now - last) / 1000;
      last = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));
      update(dt);
      render();
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
  }

  function handleResize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    game.viewW = w;
    game.viewH = h;
    game.canvas.width = Math.floor(w * dpr);
    game.canvas.height = Math.floor(h * dpr);
    game.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    game.ctx.imageSmoothingEnabled = false;
  }

  function setupFrontier(isTitlePreview = false, spawnPos = null) {
    game.world = EC.World.createFrontierWorld(game.save);
    game.quickClash = null;
    game.sectorArena = null;
    game.survival = null;
    game.duel = null;
    game.allies = [];
    game.enemies = [];
    game.projectiles = [];
    game.turrets = [];
    game.hazards = [];
    game.effects = [];
    game.telegraphs = [];
    game.particles = [];
    game.loot = [];
    game.floatTexts = [];
    game.activeBoss = null;

    const sx = spawnPos ? spawnPos.x : game.world.campX;
    const sy = spawnPos ? spawnPos.y : (game.world.campY + 62);
    game.player = EC.Entities.createPlayer(sx, sy, game.save);
    const sec = game.world.getSectorAt(sx, sy);
    game.activeSectorId = sec.id;
    game.engagedSectorId = null;
    game.currentSectorName = sec.name;
    // Overworld is 100% static with 0 enemies — combat happens inside isolated Sector Arenas
    game.enemies = [];
    game.camX = game.player.x;
    game.camY = game.player.y;

    if (!isTitlePreview) {
      game.mode = 'frontier';
      game.paused = false;
      EC.Audio.setIntensity('calm');
      if (!spawnPos) {
        showBanner('HEARTH CAMP', 'Explore the valley & press ENTER ARENA inside any sector to battle.', '#ffd166');
      }
    }
  }

  function startFrontier() {
    EC.Audio.unlock();
    if (game.mode !== 'frontier') {
      setupFrontier(false);
    }
    game.paused = false;
    EC.UI.hideTitle();
    EC.UI.hideSummary();
  }

  function startQuickClash(forcedModeId) {
    EC.Audio.unlock();
    EC.UI.hideTitle();
    EC.UI.hideSummary();
    EC.UI.closeModal();
    game.paused = false;
    game.survival = null;
    game.duel = null;
    game.allies = [];
    EC.QuickClash.start(game, forcedModeId);
  }

  function startSurvival(opts) {
    EC.Audio.unlock();
    EC.UI.hideTitle();
    EC.UI.hideSummary();
    EC.UI.closeModal();
    EC.UI.flashTransition();
    game.paused = false;
    game.allies = [];
    EC.Survival.start(game, opts);
  }

  function startDuel(championOrOpts, difficulty) {
    EC.Audio.unlock();
    EC.UI.hideTitle();
    EC.UI.hideSummary();
    EC.UI.closeModal();
    EC.UI.flashTransition();
    game.paused = false;
    game.allies = [];
    EC.Duel.start(game, championOrOpts, difficulty);
  }

  function returnToCamp() {
    EC.UI.hideSummary();
    EC.UI.closeModal();
    setupFrontier(false);
    EC.Storage.save(game.save);
  }

  function returnToTitleAndSave(skipSave = false) {
    if (!skipSave) {
      EC.Storage.save(game.save);
      game.hasExistingSave = true;
    }
    EC.UI.hideSummary();
    EC.UI.closeModal();
    setupFrontier(true);
    game.mode = 'title';
    EC.Audio.setIntensity('calm');
    EC.UI.showTitle(game);
  }

  function applyLoadedProfile(save, isExisting) {
    game.save = save;
    game.hasExistingSave = !!isExisting;
    EC.Audio.updateSettings(game.save.settings);
    EC.UI.hideSummary();
    const wasTitle = game.mode === 'title';
    setupFrontier(wasTitle);
    if (wasTitle) {
      game.mode = 'title';
      EC.Audio.setIntensity('calm');
      EC.UI.showTitle(game);
    } else {
      EC.UI.updateTouchVisibility();
    }
  }

  function switchProfile(slotId) {
    if (game.save && game.save.profileId === slotId) return { ok: true, unchanged: true };
    if (game.save && (game.hasExistingSave || game.mode !== 'title')) {
      EC.Storage.save(game.save);
    }
    const res = EC.Storage.switchProfile(slotId);
    if (!res.ok) return res;
    applyLoadedProfile(res.save, res.isExisting);
    return res;
  }

  function createProfile(name, badge, classId = 'fire') {
    if (game.save && (game.hasExistingSave || game.mode !== 'title')) {
      EC.Storage.save(game.save);
    }
    const res = EC.Storage.createProfile(name, badge, classId);
    if (!res.ok) return res;
    applyLoadedProfile(res.save, false);
    return res;
  }

  function setActiveClass(classId) {
    if (!game.save || !EC.CLASSES[classId]) return false;
    const cls = EC.getClassDef(classId);
    game.save.classId = classId;
    game.save.classChosen = true;
    game.save.profileBadge = cls.icon;
    game.save.equippedSkills = { ...cls.defaultSkills };
    EC.Storage.save(game.save);
    if (game.player) {
      const p = game.player;
      p.classId = classId;
      p.transformTimer = 0;
      p.overdriveTimer = 0;
      p.transformType = null;
      p.transparentTimer = 0;
      p.counterStanceTimer = 0;
      p.blockTimer = 0;
      p.blockPerfectWindow = 0;
      p.burrowTimer = 0;
      p.burrowGraceTimer = 0;
      p.sprintTimer = 0;
      p.armorBuffTimer = 0;
      p.armorPerfectWindow = 0;
      p.fireTrailTimer = 0;
      p.cdQ = 0;
      p.cdE = 0;
      p.dashCd = 0;
      EC.Entities.refreshPlayerStats(p, game.save, 1.0);
    }
    return true;
  }

  function duplicateProfile(slotId) {
    if (game.save && game.save.profileId === slotId) {
      EC.Storage.save(game.save);
    }
    return EC.Storage.duplicateProfile(slotId);
  }

  function renameProfile(slotId, name, badge) {
    const res = EC.Storage.renameProfile(slotId, name, badge);
    if (!res.ok) return res;
    if (game.save && game.save.profileId === slotId) {
      game.save.profileName = res.name;
      game.save.profileBadge = res.badge;
      if (game.mode === 'title') EC.UI.showTitle(game);
    }
    return res;
  }

  function deleteProfile(slotId) {
    const res = EC.Storage.deleteProfile(slotId);
    if (!res.ok) return res;
    if (res.activeChanged && res.save) {
      applyLoadedProfile(res.save, res.isExisting);
    }
    return res;
  }

  function importProfile(rawInput, mode = 'new') {
    if (mode === 'new' && game.save && (game.hasExistingSave || game.mode !== 'title')) {
      EC.Storage.save(game.save);
    }
    const res = EC.Storage.importSave(rawInput, mode);
    if (!res.ok) return res;
    applyLoadedProfile(res.save, true);
    return res;
  }

  // --- INPUT BINDING ---
  function bindInputs() {
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      const activeTag = document.activeElement && document.activeElement.tagName;
      const isTyping = activeTag === 'INPUT' || activeTag === 'TEXTAREA';

      if (k === 'escape') {
        if (EC.UI.isModalOpen()) {
          EC.UI.closeModal();
        } else if (game.mode !== 'title') {
          EC.UI.openModal('settings');
        }
        return;
      }
      if (game.mode === 'title' || isTyping) return;
      game.keys[k] = true;

      if (EC.UI.isModalOpen()) return;
      if (game.paused) return;

      if (k === 'shift' || k === 'k') {
        e.preventDefault();
        const mv = getMoveVector();
        EC.Entities.performDash(game, mv.x, mv.y);
      } else if (k === ' ' || k === 'j') {
        e.preventDefault();
        EC.Audio.unlock();
        EC.Entities.performPrimaryAttack(game);
      } else if (k === 'q' || k === '1') {
        EC.Entities.performSkillQ(game);
      } else if (k === 'e' || k === '2') {
        EC.Entities.performSkillE(game);
      } else if (k === 'r') {
        EC.Entities.performEmberSurge(game);
      } else if (k === 'f') {
        handleInteract();
      } else if (k === 'b' || k === 'tab') {
        e.preventDefault();
        EC.UI.openModal('camp');
      }
    });

    window.addEventListener('keyup', (e) => {
      game.keys[e.key.toLowerCase()] = false;
    });

    game.canvas.addEventListener('mousemove', (e) => {
      const rect = game.canvas.getBoundingClientRect();
      game.mouse.x = e.clientX - rect.left;
      game.mouse.y = e.clientY - rect.top;
      game.mouse.active = true;
    });

    game.canvas.addEventListener('mousedown', (e) => {
      if (game.mode === 'title' || game.paused || EC.UI.isModalOpen()) return;
      EC.Audio.unlock();
      if (e.button === 0) {
        game.mouse.down = true;
        EC.Entities.performPrimaryAttack(game);
      } else if (e.button === 2) {
        const mv = getMoveVector();
        EC.Entities.performDash(game, mv.x, mv.y);
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) game.mouse.down = false;
    });

    game.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  function getMoveVector() {
    let x = 0, y = 0;
    if (game.keys['w'] || game.keys['arrowup']) y -= 1;
    if (game.keys['s'] || game.keys['arrowdown']) y += 1;
    if (game.keys['a'] || game.keys['arrowleft']) x -= 1;
    if (game.keys['d'] || game.keys['arrowright']) x += 1;
    if (game.touch.active && (Math.abs(game.touch.moveX) > 0.05 || Math.abs(game.touch.moveY) > 0.05)) {
      x = game.touch.moveX;
      y = game.touch.moveY;
    }
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    return { x, y };
  }

  function handleInteract() {
    if (game.nearbyInteract) {
      const it = game.nearbyInteract;
      if (it.type === 'building') {
        EC.UI.openModal('camp', it.id);
      } else if (it.type === 'chest') {
        openRelicChest(it.chest);
      } else if (it.type === 'hearth') {
        EC.UI.openModal('camp');
      }
      return;
    }
    // If standing inside any sector on the static Overworld, [F] transitions into its isolated Battle Arena!
    if (game.mode === 'frontier' && game.activeSectorId && game.activeSectorId !== 'camp') {
      enterCurrentArea();
      return;
    }
    EC.UI.openModal('camp');
  }

  function enterSectorArena(sectorId) {
    const sec = EC.SECTORS.find(s => s.id === sectorId);
    if (!sec) return;

    EC.Audio.unlock();
    EC.UI.hideSummary();
    EC.UI.closeModal();
    EC.UI.flashTransition();

    // Remember exact overworld spot so leaving returns you cleanly right back!
    if (game.mode === 'frontier' && game.player) {
      game.overworldReturnPos = { x: game.player.x, y: game.player.y };
    }

    game.world = EC.World.createSectorArenaWorld(sec.id);
    game.mode = 'sector_arena';
    game.quickClash = null;
    game.survival = null;
    game.duel = null;
    game.activeSectorId = sec.id;
    game.engagedSectorId = sec.id;
    game.currentSectorName = `${sec.name} Arena`;
    game.allies = [];
    game.enemies = [];
    game.projectiles = [];
    game.turrets = [];
    game.hazards = [];
    game.effects = [];
    game.telegraphs = [];
    game.particles = [];
    game.loot = [];
    game.floatTexts = [];
    game.activeBoss = null;
    game.paused = false;

    const cx = game.world.campX;
    const cy = game.world.campY;
    game.player = EC.Entities.createPlayer(cx - 210, cy, game.save);
    game.player.surge = 30;
    game.camX = game.player.x;
    game.camY = game.player.y;

    game.sectorArena = {
      sectorId: sec.id,
      sector: sec,
      stage: 1, // Stage 1: Rival Squad, Stage 2: Sector Rival Champion
      stageDelay: 0,
      finished: false,
      won: false,
      elapsed: 0,
      kills: 0,
      beaconClaimedNow: false,
      totalWood: 0,
      totalIron: 0,
      totalShards: 0,
      totalXp: 0
    };

    // Spawn Stage 1 Sector Squad across the isolated arena
    const squad = sec.tier >= 3 ? ['rival', 'brute', 'striker', 'scout', 'striker'] : ['rival', 'striker', 'scout', 'scout'];
    squad.forEach((kind, idx) => {
      const ang = (Math.PI * 2 * idx) / squad.length - 0.6;
      const ex = cx + 110 + Math.cos(ang) * 125;
      const ey = cy + Math.sin(ang) * 125;
      const e = EC.AI.createEnemy(kind, ex, ey, sec.tier, { sectorId: sec.id });
      game.enemies.push(e);
      game.effects.push({ type: 'ring', x: ex, y: ey, radius: 10, maxRadius: 48, color: sec.color, life: 0.35, maxLife: 0.35 });
    });

    EC.Audio.play('beacon');
    EC.Audio.setIntensity('action');
    showBanner(`${sec.name.toUpperCase()} ARENA`, 'Stage 1/2 — Defeat the Sector Rival Squad!', sec.color);
  }

  function enterCurrentArea() {
    if (game.mode !== 'frontier') return;
    if (!game.activeSectorId || game.activeSectorId === 'camp') return;
    enterSectorArena(game.activeSectorId);
  }

  function leaveSectorArena(toCamp = false) {
    EC.UI.hideSummary();
    EC.UI.closeModal();
    EC.UI.flashTransition();
    const pos = toCamp ? null : game.overworldReturnPos;
    setupFrontier(false, pos);
    EC.Storage.save(game.save);
  }

  function exitCurrentArea() {
    if (game.mode === 'sector_arena') {
      leaveSectorArena(false);
    }
  }

  // --- PROGRESSION, REWARDS & COMBAT HELPERS ---
  function grantResources(wood, iron, shards) {
    game.save.resources.wood += wood;
    game.save.resources.iron += iron;
    game.save.resources.shards += shards;
  }

  function grantXp(amount) {
    const s = game.save;
    s.xp += amount;
    let leveled = false;
    while (s.xp >= EC.xpForLevel(s.level)) {
      s.xp -= EC.xpForLevel(s.level);
      s.level++;
      leveled = true;
    }
    if (leveled && game.player) {
      EC.Entities.refreshPlayerStats(game.player, s, 0.5);
      EC.Audio.play('victory');
      game.effects.push({
        type: 'ring', x: game.player.x, y: game.player.y,
        radius: 14, maxRadius: 96, color: '#ffd166',
        life: 0.45, maxLife: 0.45
      });
      addFloatText(game.player.x, game.player.y - 44, `★ WARDEN LV ${s.level}!`, '#ffd166', 17);
    }
  }

  function triggerPassiveHarvestCycle(autoBank = false) {
    const s = game.save;
    const cls = EC.getClassDef(s.classId);
    const outMult = (cls.bonus && cls.bonus.passiveOutputMult) ? cls.bonus.passiveOutputMult : 1.0;
    const extLv = s.buildings.extractor || 0;
    const conLv = s.buildings.condenser || 0;
    let wood = Math.round([0, 12, 24, 38, 55][extLv] * outMult);
    let iron = Math.round([0, 8, 16, 28, 42][extLv] * outMult);
    let shards = Math.round([0, 6, 13, 22, 34][conLv] * outMult);

    for (const secId of s.claimedBeacons) {
      const sec = EC.SECTORS.find(x => x.id === secId);
      if (sec) {
        wood += sec.passiveYield.wood;
        iron += sec.passiveYield.iron;
        shards += sec.passiveYield.shards;
      }
    }

    if (wood + iron + shards === 0) return { wood: 0, iron: 0, shards: 0 };

    if (autoBank) {
      grantResources(wood, iron, shards);
    } else {
      s.pendingHarvest.wood = Math.min(240, s.pendingHarvest.wood + wood);
      s.pendingHarvest.iron = Math.min(240, s.pendingHarvest.iron + iron);
      s.pendingHarvest.shards = Math.min(180, s.pendingHarvest.shards + shards);
    }
    return { wood, iron, shards };
  }

  function collectPendingHarvest() {
    const p = game.save.pendingHarvest;
    if (p.wood + p.iron + p.shards <= 0) return;
    grantResources(p.wood, p.iron, p.shards);
    addFloatText(game.player.x, game.player.y - 36, `+${p.wood}🪵 +${p.iron}⚙️ +${p.shards}💎 SUPPLY`, '#ffd166', 14);
    EC.Audio.play('pickup');
    p.wood = 0; p.iron = 0; p.shards = 0;
    EC.Storage.save(game.save);
  }

  function damageEnemy(e, rawAmount, opts = {}) {
    if (e.dead) return;
    if (game.mode === 'duel' && game.duel && game.duel.roundState !== 'fight') return;
    const eTeam = e.team || 'enemy';
    const isAllyUnit = eTeam === 'player';

    // Elemental Duelist AI defensive skills & reactive defense!
    if (e.isElementalDuelist) {
      if (e.invulnTimer > 0 || e.burrowTimer > 0) {
        return;
      }
      const srcX = opts.sourceX !== undefined ? opts.sourceX : (game.player ? game.player.x : e.x);
      const srcY = opts.sourceY !== undefined ? opts.sourceY : (game.player ? game.player.y : e.y);
      if (!opts.noReact && e.counterStanceTimer <= 0 && e.transparentTimer <= 0 && EC.AI && EC.AI.tryDuelistReact) {
        if (EC.AI.tryDuelistReact(game, e, srcX, srcY, false)) {
          // If Water reacted with Riposte, fall through to trigger the counter-wave immediately!
          if (e.counterStanceTimer <= 0 && (e.invulnTimer > 0 || e.burrowTimer > 0 || e.transparentTimer > 0)) {
            return;
          }
        }
      }
      if (e.counterStanceTimer > 0) {
        e.counterStanceTimer = 0;
        e.cdQ *= 0.5; // Same Riposte CD refund as player!
        if (e.transformTimer <= 0) e.surge = Math.min(100, (e.surge || 0) + 16);
        const ang = Math.atan2(srcY - e.y, srcX - e.x);
        EC.Entities.moveWithCollision(e, -Math.cos(ang) * 34, -Math.sin(ang) * 34, game.world);
        EC.Audio.play('parry');
        game.effects.push({ type: 'ring', x: e.x, y: e.y, radius: 12, maxRadius: 88, color: '#48cae4', life: 0.3, maxLife: 0.3 });
        addFloatText(e.x, e.y - 34, '💧 RIPOSTE!', '#90e0ef', 15);
        game.projectiles.push({
          team: eTeam, owner: e, kind: 'hydro_counter',
          x: e.x + Math.cos(ang) * 18, y: e.y + Math.sin(ang) * 18,
          vx: Math.cos(ang) * 560, vy: Math.sin(ang) * 560, angle: ang,
          radius: 34, pierce: 5, hitIds: new Set(),
          damage: Math.round(e.damage * 1.85 * ((e.stats && e.stats.skillDmg) || 1.0)), color: '#48cae4', life: 0.65
        });
        return;
      }
      if (e.transparentTimer > 0) {
        spawnParticles(e.x, e.y, '#caf0f8', 5);
        addFloatText(e.x, e.y - 24, 'PHASED!', '#90e0ef', 12);
        return;
      }
      if (e.blockTimer > 0) {
        const blkDmg = Math.max(1, Math.round(rawAmount * 0.20));
        e.hp -= blkDmg;
        e.hitFlash = 0.08;
        EC.Audio.play('hit');
        spawnParticles(e.x, e.y, '#c77dff', 6);
        addFloatText(e.x, e.y - 24, `BLOCKED -${blkDmg}`, '#e0aaff', 12);
        if (e.hp <= 0) { e.hp = 0; e.dead = true; onEnemyKilled(e); }
        return;
      }
    }

    const vulnMult = e.vulnTimer > 0 ? 1.3 : 1.0;
    let enemyDR = e.dmgReduce || 0;
    if (e.inSanctuary) enemyDR += e.isElementalDuelist ? 0.33 : 0.28;
    if (e.armorBuffTimer > 0) enemyDR += 0.22;
    if (e.isElementalDuelist && e.transformTimer > 0) {
      if (e.classId === 'earth') enemyDR += 0.21;
      else if (e.classId === 'iron') enemyDR += 0.22;
    }
    // Organic Wu Xing: Scorch softens armor/DR (-25%)!
    if (e.scorchTimer > 0) enemyDR *= 0.75;
    let dmg = Math.max(1, Math.round(rawAmount * vulnMult * (1 - Math.min(e.isElementalDuelist ? 0.75 : 0.65, enemyDR))));
    const isFireAtt = opts.attacker
      ? (opts.attacker.classId === 'fire')
      : (!isAllyUnit && game.player && game.player.classId === 'fire');
    // Provoke enemy on any hit (and alert very close squadmates in Survival)
    if (!isAllyUnit && !e.provoked) {
      e.provoked = true;
      if (game.mode === 'survival') {
        for (const ally of game.enemies) {
          if (!ally.dead && !ally.provoked && Math.hypot(ally.x - e.x, ally.y - e.y) <= 130) {
            ally.provoked = true;
          }
        }
      }
    }
    if (!isAllyUnit && (game.mode === 'survival' || game.mode === 'duel') && e.isBoss && !opts.attacker) {
      game.activeBoss = e;
    }
    if (e.shield > 0) {
      // Organic Wu Xing: Fire melts Shields (+65% shield damage)!
      const shieldHit = isFireAtt ? Math.round(dmg * 1.65) : dmg;
      const abs = Math.min(e.shield, shieldHit);
      e.shield -= abs;
      dmg = isFireAtt ? Math.max(0, Math.round((shieldHit - abs) / 1.65)) : Math.max(0, dmg - abs);
      spawnParticles(e.x, e.y, isFireAtt ? '#ff6b35' : '#ffd166', 6);
      if (dmg <= 0) {
        EC.Audio.play('hit');
        addFloatText(e.x, e.y - 22, isFireAtt ? '🔥 MELTING SHIELD!' : 'SHIELDED', isFireAtt ? '#ff9f1c' : '#ffd166', 12);
        return;
      }
    }
    e.hp -= dmg;
    e.hitFlash = 0.13;
    if (e.isElementalDuelist && e.transformTimer <= 0) {
      e.surge = Math.min(100, (e.surge || 0) + 4);
    }
    if (opts.knockX || opts.knockY) {
      const earthColossusImmune = e.isElementalDuelist && e.classId === 'earth' && e.transformTimer > 0;
      const resist = earthColossusImmune ? 0 : (e.isElementalDuelist ? 1.0 : (e.isBoss ? 0.25 : (e.kind === 'brute' ? 0.45 : 1.0)));
      e.knockVx += (opts.knockX || 0) * resist;
      e.knockVy += (opts.knockY || 0) * resist;
    }
    if (opts.stun && opts.stun > 0) {
      // Only hard stuns (>= 0.45s) trigger post-stun immunity so tiny LMB/wave micro-stuns never lock out your own combo stuns!
      if (opts.stun < 0.45) {
        const applied = opts.stun * (e.isBoss && !e.isElementalDuelist ? 0.4 : 1.0);
        e.stunTimer = Math.max(e.stunTimer, applied);
      } else if ((e.isBoss || e.isElementalDuelist) && (e.stunImmuneTimer || 0) > 0) {
        addFloatText(e.x, e.y - 34, 'STUN RESIST', '#adb5bd', 10);
      } else {
        const applied = opts.stun * (e.isBoss ? (e.isElementalDuelist ? 0.72 : 0.4) : 1.0);
        e.stunTimer = Math.max(e.stunTimer, applied);
        if (e.isBoss || e.isElementalDuelist) {
          e.stunImmuneTimer = Math.max(e.stunImmuneTimer || 0, applied + 1.4);
        }
      }
    }

    if (!isAllyUnit) {
      if (game.quickClash) game.quickClash.damageDealt += dmg;
      if (game.survival) game.survival.damageDealt += dmg;
      if (game.duel) game.duel.damageDealt += dmg;
    }

    EC.Audio.play(opts.crit ? 'crit' : 'hit');
    spawnParticles(e.x, e.y, opts.crit ? '#ffd166' : '#f8f9fa', opts.crit ? 8 : 5);
    addFloatText(
      e.x + (Math.random() - 0.5) * 14,
      e.y - 20,
      opts.label ? `${opts.label} ${dmg}` : `${dmg}${opts.crit ? '!' : ''}`,
      opts.crit ? '#ffd166' : '#ffffff',
      opts.crit ? 15 : 13
    );

    if (e.hp <= 0) {
      e.hp = 0;
      e.dead = true;
      onEnemyKilled(e);
    }
  }

  function onEnemyKilled(e) {
    // AI Teammate KO'd in 3v3 / 5v5 Elemental Slash
    if (e.team === 'player') {
      spawnParticles(e.x, e.y, e.color || '#4cc9f0', 20);
      if (game.mode === 'duel' && EC.Duel && EC.Duel.onAllyKilled) {
        EC.Duel.onAllyKilled(game, e);
      }
      return;
    }

    game.save.stats.kills = (game.save.stats.kills || 0) + 1;
    if (game.quickClash) game.quickClash.kills++;
    if (game.mode === 'survival') EC.Survival.onEnemyKilled(game, e);
    if (game.mode === 'duel') EC.Duel.onEnemyKilled(game, e);

    spawnParticles(e.x, e.y, e.color || '#ff595e', e.isBoss ? 24 : 11);
    EC.Entities.addSurge(game.player, e.isBoss ? 50 : 12);

    if (game.player.stats.killHeal > 0) {
      game.player.hp = Math.min(game.player.maxHp, game.player.hp + game.player.stats.killHeal);
    }

    if (game.mode === 'frontier' || game.mode === 'sector_arena') {
      grantXp(e.xp || 25);
      if (game.sectorArena) {
        game.sectorArena.kills++;
        game.sectorArena.totalXp += (e.xp || 25);
      }
      // Drop tactile loot burst
      const kinds = ['wood', 'iron', 'shards'];
      const primary = e.tier >= 4 ? 'shards' : (e.tier >= 2 ? 'iron' : 'wood');
      spawnLootBurst(e.x, e.y, primary, Math.round((5 + e.tier * 3) * game.player.stats.resourceMult));
      if (e.kind === 'rival' || Math.random() < 0.45) {
        spawnLootBurst(e.x, e.y, kinds[e.tier % 3], Math.round((4 + e.tier * 2) * game.player.stats.resourceMult));
      }

      if (e.isBoss && e.championId) {
        onChampionDefeated(e);
      }
    }
  }

  function onChampionDefeated(e) {
    const ch = EC.CHAMPIONS[e.championId];
    const arena = game.world.arenas.find(a => a.championId === e.championId);
    if (arena) {
      arena.defeated = true;
      arena.bossActive = false;
    }
    game.activeBoss = null;
    EC.Audio.play('victory');
    EC.Audio.setIntensity('calm');
    game.hitstop = 0.085;
    game.addShake(11);

    const firstTime = !game.save.defeatedChampions.includes(ch.id);
    if (firstTime) game.save.defeatedChampions.push(ch.id);

    grantResources(ch.reward.wood, ch.reward.iron, ch.reward.shards);
    grantXp(ch.reward.xp);
    const passive = triggerPassiveHarvestCycle(true);
    checkAchievements();
    EC.Storage.save(game.save);

    if (game.mode === 'sector_arena' && game.sectorArena) {
      const sa = game.sectorArena;
      sa.finished = true;
      sa.won = true;
      sa.totalWood += ch.reward.wood;
      sa.totalIron += ch.reward.iron;
      sa.totalShards += ch.reward.shards;
      sa.totalXp += ch.reward.xp;
      EC.UI.showSectorArenaSummary(game, {
        won: true,
        sector: sa.sector,
        championName: ch.name,
        durationSec: Math.round(sa.elapsed),
        kills: sa.kills,
        beaconClaimedNow: sa.beaconClaimedNow,
        reward: { wood: sa.totalWood, iron: sa.totalIron, shards: sa.totalShards, xp: sa.totalXp },
        passive
      });
    } else {
      showBanner(`${ch.name} DEFEATED!`, `+${ch.reward.wood}🪵 +${ch.reward.iron}⚙️ +${ch.reward.shards}💎 +${ch.reward.xp} XP`, '#ffd166');
    }
  }

  function openRelicChest(chest) {
    if (chest.opened) return;
    chest.opened = true;
    const r = chest.relic;
    if (!game.save.discoveredRelics.includes(r.id)) {
      game.save.discoveredRelics.push(r.id);
    }
    // Auto-equip if there's an open slot!
    const maxSlots = game.save.buildings.shrine || 1;
    if (game.save.equippedRelics.length < maxSlots && !game.save.equippedRelics.includes(r.id)) {
      game.save.equippedRelics.push(r.id);
      EC.Entities.refreshPlayerStats(game.player, game.save, 0.15);
    }
    EC.Audio.play('relic');
    spawnParticles(chest.x, chest.y, r.color, 18);
    showBanner(`${r.icon} RELIC FOUND: ${r.name}`, r.desc, r.color);
    checkAchievements();
    EC.Storage.save(game.save);
  }

  function openSupplyDrop(sd, who) {
    if (sd.opened) return;
    sd.opened = true;
    spawnParticles(sd.x, sd.y, '#4cc9f0', 18);
    if (who === 'player') {
      game.save.stats.supplyDropsClaimed = (game.save.stats.supplyDropsClaimed || 0) + 1;
      const w = 28, ir = 26, sh = 20;
      grantResources(w, ir, sh);
      grantXp(95);
      EC.Audio.play('beacon');
      showBanner('📦 AETHER DROP SECURED!', `+${w}🪵 +${ir}⚙️ +${sh}💎 +95 XP`, '#4cc9f0');
      EC.Storage.save(game.save);
    } else {
      addFloatText(sd.x, sd.y - 24, 'RIVAL TOOK DROP!', '#ff595e', 14);
    }
    game.world.supplyDrop = null;
    game.world.supplyTimer = 65;
  }

  function onPlayerKO() {
    if (game.mode === 'quickclash') {
      EC.QuickClash.onPlayerKO(game);
      return;
    }
    if (game.mode === 'survival') {
      EC.Survival.onPlayerKO(game);
      return;
    }
    if (game.mode === 'duel') {
      EC.Duel.onPlayerKO(game);
      return;
    }
    if (game.mode === 'sector_arena' && game.sectorArena) {
      const sa = game.sectorArena;
      sa.finished = true;
      sa.won = false;
      EC.Audio.play('ko');
      EC.Audio.setIntensity('calm');
      const consolation = { wood: 14, iron: 12, shards: 8, xp: 45 };
      grantResources(consolation.wood, consolation.iron, consolation.shards);
      grantXp(consolation.xp);
      EC.Storage.save(game.save);
      EC.UI.showSectorArenaSummary(game, {
        won: false,
        sector: sa.sector,
        championName: EC.CHAMPIONS[sa.sector.championId].name,
        durationSec: Math.round(sa.elapsed),
        kills: sa.kills,
        beaconClaimedNow: sa.beaconClaimedNow,
        reward: {
          wood: sa.totalWood + consolation.wood,
          iron: sa.totalIron + consolation.iron,
          shards: sa.totalShards + consolation.shards,
          xp: sa.totalXp + consolation.xp
        },
        passive: { wood: 0, iron: 0, shards: 0 }
      });
      return;
    }
    // Fair recovery in Frontier Overworld
    EC.Audio.play('ko');
    game.player.hp = game.player.maxHp;
    game.player.shield = 0;
    game.player.x = game.world.campX;
    game.player.y = game.world.campY + 58;
    game.player.invulnTimer = 1.6;
    syncActiveSector(true);
    EC.Audio.setIntensity('calm');
    showBanner('RECOVERED AT HEARTH CAMP', 'All loot, XP & upgrades kept safe.', '#ffd166');
    EC.Storage.save(game.save);
  }

  function checkAchievements() {
    const s = game.save;
    const checks = {
      first_beacon: s.claimedBeacons.length >= 1,
      all_beacons: s.claimedBeacons.length >= 5,
      dodge_master: (s.stats.perfectDodges || 0) >= 10,
      first_champ: s.defeatedChampions.length >= 1,
      all_champs: s.defeatedChampions.length >= 5,
      architect: (s.stats.upgradesBuilt || 0) >= 6,
      relic_hunter: s.discoveredRelics.length >= 4,
      quick_winner: (s.stats.quickClashesWon || 0) >= 3,
      survivor: (s.stats.bestSurvivalWave || 0) >= 5,
      duel_champion: (s.stats.duelsWon || 0) >= 3
    };
    for (const ach of EC.ACHIEVEMENTS) {
      if (!s.achievements.includes(ach.id) && checks[ach.id]) {
        s.achievements.push(ach.id);
        grantResources(ach.reward.wood, ach.reward.iron, ach.reward.shards);
        EC.Audio.play('relic');
        EC.UI.showToast(`${ach.icon} Achievement: ${ach.name}! (+${ach.reward.wood}🪵 +${ach.reward.iron}⚙️ +${ach.reward.shards}💎)`);
      }
    }
  }

  function spawnLootBurst(x, y, kind, totalAmt) {
    const pieces = Math.min(4, Math.max(2, Math.ceil(totalAmt / 6)));
    const each = Math.max(1, Math.round(totalAmt / pieces));
    for (let i = 0; i < pieces; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 75 + Math.random() * 85;
      game.loot.push({
        kind,
        amount: i === 0 ? Math.max(1, totalAmt - each * (pieces - 1)) : each,
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 24
      });
    }
  }

  function spawnParticles(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      if (game.particles.length >= 180) game.particles.shift();
      const ang = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 145;
      game.particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 3 + Math.floor(Math.random() * 3),
        color,
        life: 0.22 + Math.random() * 0.22,
        maxLife: 0.44
      });
    }
  }

  function addFloatText(x, y, text, color = '#ffffff', size = 13) {
    game.floatTexts.push({ x, y, text, color, size, life: 0.9, maxLife: 0.9 });
  }

  function addShake(mag) {
    if (!game.save.settings.screenShake) return;
    game.shakeMag = Math.max(game.shakeMag, mag);
    game.shakeTime = Math.max(game.shakeTime, 0.16);
  }

  function showBanner(title, subtitle, color = '#ffd166') {
    game.banner = { title, subtitle, color, life: 3.4, maxLife: 3.4 };
  }

  // --- UPDATE LOOP ---
  function update(dt) {
    game.time += dt;

    if (game.mode === 'title') {
      // Calm, static Hearth Camp backdrop on the Title screen
      game.camX = game.world.campX;
      game.camY = game.world.campY + 24;
      return;
    }

    if (game.paused || EC.UI.isModalOpen()) return;
    if (game.quickClash && game.quickClash.finished) return;
    if (game.sectorArena && game.sectorArena.finished) return;
    if (game.survival && game.survival.finished) return;
    if (game.duel && game.duel.finished) return;

    if (game.hitstop > 0) {
      game.hitstop -= dt;
      updateParticles(dt * 0.25);
      return;
    }

    game.save.stats.playTimeSec = (game.save.stats.playTimeSec || 0) + dt;
    if (game.shakeTime > 0) {
      game.shakeTime -= dt;
      if (game.shakeTime <= 0) game.shakeMag = 0;
    }
    if (game.banner) {
      game.banner.life -= dt;
      if (game.banner.life <= 0) game.banner = null;
    }

    // Periodic autosave & passive harvest
    game.saveTimer += dt;
    if (game.saveTimer >= 25) {
      game.saveTimer = 0;
      EC.Storage.save(game.save);
    }
    if (game.mode === 'frontier') {
      game.passiveTimer += dt;
      if (game.passiveTimer >= 45) {
        game.passiveTimer = 0;
        triggerPassiveHarvestCycle(false);
      }
    }

    updatePlayer(dt);
    EC.AI.updateEnemies(game, dt);
    updateProjectiles(dt);
    updateTurrets(dt);
    updateHazards(dt);
    updateLoot(dt);
    updateEffects(dt);
    updateParticles(dt);

    if (game.mode === 'frontier') {
      updateFrontierSystems(dt);
    } else if (game.mode === 'sector_arena') {
      updateSectorArena(dt);
    } else if (game.mode === 'quickclash') {
      EC.QuickClash.update(game, dt);
    } else if (game.mode === 'survival') {
      EC.Survival.update(game, dt);
    } else if (game.mode === 'duel') {
      EC.Duel.update(game, dt);
    }

    // Clean dead non-boss enemies periodically
    if (game.enemies.length > 40) {
      game.enemies = game.enemies.filter(e => !e.dead);
    }

    // Smooth camera follow
    const lerp = 1 - Math.pow(0.0005, dt);
    game.camX += (game.player.x - game.camX) * lerp;
    game.camY += (game.player.y - game.camY) * lerp;

    EC.UI.updateHUD(game);
  }

  function updatePlayer(dt) {
    const p = game.player;
    if (game.quickClash && game.quickClash.respawnTimer > 0) return;

    const cid = p.classId || 'fire';
    const ekit = EC.getElementKit(cid);

    if (p.atkCd > 0) p.atkCd -= dt;
    if (p.comboResetTimer > 0) p.comboResetTimer -= dt;
    if (p.dashCd > 0) p.dashCd -= dt;
    if (p.cdQ > 0) p.cdQ -= dt;
    if (p.cdE > 0) p.cdE -= dt;
    if (p.invulnTimer > 0) p.invulnTimer -= dt;
    if (p.hitFlash > 0) p.hitFlash -= dt;
    if (p.parryWindow > 0) p.parryWindow -= dt;
    if (p.transparentTimer > 0) p.transparentTimer -= dt;
    if (p.blockTimer > 0) p.blockTimer -= dt;
    if (p.blockPerfectWindow > 0) p.blockPerfectWindow -= dt;
    if (p.burrowGraceTimer > 0) p.burrowGraceTimer -= dt;
    if (p.sprintTimer > 0) p.sprintTimer -= dt;
    if (p.sprintGraceTimer > 0) p.sprintGraceTimer -= dt;
    if (p.armorBuffTimer > 0) p.armorBuffTimer -= dt;
    if (p.armorPerfectWindow > 0) p.armorPerfectWindow -= dt;
    if (p.fireTrailTimer > 0) p.fireTrailTimer -= dt;
    if (p.fireTrailDropCd > 0) p.fireTrailDropCd -= dt;
    if (p.rootTimer > 0) p.rootTimer -= dt;
    if (p.rootImmuneTimer > 0) p.rootImmuneTimer -= dt;

    // Water Q (Tidal Riposte) stance expiry -> fallback splash shot so Q is never wasted!
    if (p.counterStanceTimer > 0) {
      p.counterStanceTimer -= dt;
      if (p.counterStanceTimer <= 0) {
        p.counterStanceTimer = 0;
        EC.Entities.fireWaterRiposteFallback(game);
      }
    }

    if (p.shieldTimer > 0) {
      p.shieldTimer -= dt;
      if (p.shieldTimer <= 0) p.shield = 0;
    }

    // R Elemental Beast Transformation update & distinct movement/passive effects!
    const transformed = p.transformTimer > 0 && p.transformType === cid;
    if (p.transformTimer > 0) {
      p.transformTimer -= dt;
      p.overdriveTimer = p.transformTimer;
      p.beastTrailCd -= dt;
      if (Math.random() < dt * 18) {
        spawnParticles(p.x + (Math.random() - 0.5) * 26, p.y + (Math.random() - 0.5) * 26, ekit.beastColor, 1);
      }
      if (cid === 'wood') {
        // Briar Treant continuous HP regen
        p.beastRegenTick -= dt;
        if (p.beastRegenTick <= 0) {
          p.beastRegenTick = 0.65;
          const healAmt = Math.max(2, Math.round(p.maxHp * 0.012 * (p.scorchTimer > 0 ? 0.60 : 1.0)));
          if (p.hp < p.maxHp) {
            p.hp = Math.min(p.maxHp, p.hp + healAmt);
            addFloatText(p.x, p.y - 28, `+${healAmt}`, '#52b788', 11);
          }
        }
      }
      if (p.transformTimer <= 0) {
        p.transformTimer = 0;
        p.overdriveTimer = 0;
        p.transformType = null;
        game.effects.push({ type: 'ring', x: p.x, y: p.y, radius: 12, maxRadius: 54, color: ekit.beastColor, life: 0.28, maxLife: 0.28 });
      }
    } else if (p.overdriveTimer > 0) {
      p.overdriveTimer -= dt;
    }

    const mv = getMoveVector();
    const moving = Math.hypot(mv.x, mv.y) > 0.1;

    if (p.burrowTimer > 0) {
      p.burrowTimer -= dt;
      const bDirX = moving ? mv.x : p.burrowDirX;
      const bDirY = moving ? mv.y : p.burrowDirY;
      if (moving) { p.burrowDirX = mv.x; p.burrowDirY = mv.y; }
      const bSpd = transformed ? 495 : 435;
      EC.Entities.moveWithCollision(p, bDirX * bSpd * dt, bDirY * bSpd * dt, game.world);
      if (Math.random() < dt * 42) {
        spawnParticles(p.x + (Math.random() - 0.5) * 16, p.y + 6, Math.random() < 0.5 ? '#c77dff' : '#6c757d', 1);
      }
      if (p.burrowGraceTimer > 0 && !p.dodgeTriggeredThisDash) {
        for (const pr of game.projectiles) {
          if (pr.team === 'enemy' && Math.hypot(pr.x - p.x, pr.y - p.y) < 36) {
            EC.Entities.triggerPerfectDodge(game, '🕳️ PERFECT BURROW!');
            break;
          }
        }
      }
      if (p.burrowTimer <= 0) {
        EC.Entities.triggerEarthBurrowErupt(game);
      }
    } else if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      p.vx = p.dashVx;
      p.vy = p.dashVy;
      EC.Entities.moveWithCollision(p, p.dashVx * dt, p.dashVy * dt, game.world);
      p.afterimages.push({ x: p.x, y: p.y, facing: p.facing, life: 0.18 });
      if (Math.random() < dt * 50) {
        spawnParticles(p.x, p.y, p.rushDashActive ? '#ff9f1c' : ekit.dashColor, 1);
      }
      // Fire Blaze Leap leaves scorching fire trails along the dash!
      if (cid === 'fire' && p.fireTrailTimer > 0 && p.fireTrailDropCd <= 0) {
        p.fireTrailDropCd = 0.08;
        game.hazards.push({
          team: 'player', kind: 'phoenix_ember', x: p.x, y: p.y,
          radius: 40, life: 1.7, maxLife: 1.7, tickCd: 0.06,
          damage: Math.round(p.stats.attack * 0.42)
        });
      }
      // Fire E (Inferno Rush): Deal heavy fire damage + 135px AoE Scorch Detonation + CD refund + Flame Shield!
      if (p.rushDashActive && p.rushHitIds) {
        for (const e of game.enemies) {
          if (e.dead || p.rushHitIds.has(e.id)) continue;
          if (Math.hypot(e.x - p.x, e.y - p.y) <= p.radius + e.radius + 28) {
            p.rushHitIds.add(e.id);
            const ang = Math.atan2(p.dashVy, p.dashVx);
            const scorched = (e.scorchTimer || 0) > 0;
            const rushDmg = Math.round(p.stats.attack * 1.74 * p.stats.skillDmg * (transformed ? 1.25 : 1.0));
            damageEnemy(e, rushDmg, {
              crit: scorched,
              knockX: Math.cos(ang) * 240,
              knockY: Math.sin(ang) * 240,
              stun: 0.35,
              label: '🔥 RUSH!'
            });
            EC.Entities.addSurge(p, 9);
            if (scorched) {
              e.scorchTimer = 0;
              const blastRad = 135;
              game.effects.push({ type: 'ring', x: e.x, y: e.y, radius: 14, maxRadius: blastRad, color: '#ffd166', life: 0.34, maxLife: 0.34 });
              game.effects.push({ type: 'ring', x: e.x, y: e.y, radius: 8, maxRadius: blastRad * 0.65, color: '#ff6b35', life: 0.26, maxLife: 0.26 });
              spawnParticles(e.x, e.y, '#ff6b35', 22);
              game.addShake(8);
              // Wide AoE detonation hits ALL nearby enemies!
              const boomDmg = Math.round(p.stats.attack * 1.05 * p.stats.skillDmg);
              for (const other of game.enemies) {
                if (other.dead) continue;
                if (Math.hypot(other.x - e.x, other.y - e.y) <= blastRad + other.radius) {
                  damageEnemy(other, boomDmg, { crit: true, stun: 0.55, label: '💥 SCORCH BOOM!' });
                }
              }
              // Refund 40% of E CD on Scorch Detonation (true glass cannon — no free shield!)
              p.cdE *= 0.60;
            }
          }
        }
      }
      // Also trigger Perfect Dodge if dashing cleanly near an incoming enemy projectile!
      if (!p.dodgeTriggeredThisDash) {
        for (const pr of game.projectiles) {
          if (pr.team === 'enemy' && Math.hypot(pr.x - p.x, pr.y - p.y) < 34) {
            EC.Entities.triggerPerfectDodge(game);
            break;
          }
        }
      }
      if (p.dashTimer <= 0) {
        p.rushDashActive = false;
        p.rushHitIds = null;
      }
    } else {
      let spdMult = 1.0;
      if (p.blockTimer > 0) spdMult *= 0.35;
      if (p.sprintTimer > 0) spdMult *= 1.65;
      if (p.transparentTimer > 0) spdMult *= 1.50;
      if (transformed) {
        if (cid === 'fire') spdMult *= 1.25;
        else if (cid === 'water') spdMult *= 1.35;
        else if (cid === 'earth') spdMult *= 1.20;
        else if (cid === 'wood') spdMult *= 1.35;
        else if (cid === 'iron') spdMult *= 1.18;
      }
      const spd = (p.rootTimer > 0 && p.transparentTimer <= 0) ? 0 : (p.stats.speed * spdMult);
      p.vx = mv.x * spd;
      p.vy = mv.y * spd;
      EC.Entities.moveWithCollision(p, mv.x * spd * dt, mv.y * spd * dt, game.world);
      // Player Scorch burn tick (cleansed by Water skills/Mist Veil!)
      if (p.scorchTimer > 0) {
        if (p.transparentTimer > 0 || (cid === 'water' && p.counterStanceTimer > 0)) {
          p.scorchTimer = 0;
        } else {
          p.scorchTimer -= dt;
          p.scorchTickCd = (p.scorchTickCd || 0) - dt;
          if (p.scorchTickCd <= 0) {
            p.scorchTickCd = 0.50;
            const srcAtk = (game.activeBoss && game.activeBoss.damage) || p.stats.attack;
            const burnDmg = Math.max(4, Math.round(srcAtk * 0.30));
            spawnParticles(p.x, p.y, '#ff6b35', 4);
            p.hp = Math.max(1, p.hp - burnDmg);
            addFloatText(p.x, p.y - 22, `🔥-${burnDmg}`, '#ff9f1c', 11);
          }
        }
      }
      if (moving) {
        p.walkPhase += dt * (10 * Math.min(1.5, spdMult));
        if ((p.sprintTimer > 0 || p.fireTrailTimer > 0 || p.transparentTimer > 0 || transformed) && Math.random() < dt * 18) {
          p.afterimages.push({ x: p.x, y: p.y, facing: p.facing, life: 0.15 });
        }
        // Fire Blaze Leap post-dash scorching fire trails (no extra speed buff)
        if (cid === 'fire' && p.fireTrailTimer > 0 && p.fireTrailDropCd <= 0) {
          p.fireTrailDropCd = 0.20;
          spawnParticles(p.x, p.y, '#ff6b35', 3);
          game.hazards.push({
            team: 'player', kind: 'phoenix_ember', x: p.x, y: p.y,
            radius: 38, life: 1.6, maxLife: 1.6, tickCd: 0.06,
            damage: Math.round(p.stats.attack * 0.42)
          });
        }
        // Pure Elemental Form movement passives!
        if (transformed && p.beastTrailCd <= 0) {
          if (cid === 'fire') {
            p.beastTrailCd = 0.28;
            game.hazards.push({
              team: 'player', kind: 'phoenix_ember', x: p.x, y: p.y,
              radius: 48, life: 1.6, maxLife: 1.6, tickCd: 0.05,
              damage: Math.round(p.stats.attack * 0.52)
            });
          } else if (cid === 'earth') {
            // Tectonic Colossus heavy stomping quake footsteps!
            p.beastTrailCd = 0.62;
            const stompRad = 96;
            game.effects.push({ type: 'ring', x: p.x, y: p.y, radius: 14, maxRadius: stompRad, color: '#c77dff', life: 0.28, maxLife: 0.28 });
            game.addShake(3);
            for (const e of game.enemies) {
              if (e.dead) continue;
              if (Math.hypot(e.x - p.x, e.y - p.y) <= stompRad + e.radius) {
                e.slowTimer = Math.max(e.slowTimer || 0, 1.4);
                damageEnemy(e, Math.round(p.stats.attack * 0.58), { label: 'STOMP!' });
              }
            }
          } else if (cid === 'wood') {
            p.beastTrailCd = 0.65;
            game.hazards.push({
              team: 'player', kind: 'root_zone', x: p.x, y: p.y,
              radius: 54, life: 1.9, maxLife: 1.9, tickCd: 0.12,
              damage: Math.round(p.stats.attack * 0.24)
            });
          } else if (cid === 'iron') {
            p.beastTrailCd = 1.35;
            game.hazards.push({
              team: 'player', kind: 'spikes', x: p.x, y: p.y,
              radius: 46, life: 4.0, maxLife: 4.0, tickCd: 0.08,
              damage: Math.round(p.stats.attack * 0.34)
            });
          }
        }
      }
      // Abyssal Leviathan: gliding near/through enemies splashes them!
      if (transformed && cid === 'water' && p.beastTrailCd <= 0) {
        let splashed = false;
        for (const e of game.enemies) {
          if (e.dead) continue;
          if (Math.hypot(e.x - p.x, e.y - p.y) <= e.radius + 36) {
            e.slowTimer = Math.max(e.slowTimer || 0, 2.0);
            damageEnemy(e, Math.round(p.stats.attack * 0.65), { label: 'SPLASH!' });
            splashed = true;
          }
        }
        if (splashed) {
          p.beastTrailCd = 0.35;
          game.effects.push({ type: 'ring', x: p.x, y: p.y, radius: 12, maxRadius: 52, color: '#48cae4', life: 0.24, maxLife: 0.24 });
        }
      }
    }

    for (let i = p.afterimages.length - 1; i >= 0; i--) {
      p.afterimages[i].life -= dt;
      if (p.afterimages[i].life <= 0) p.afterimages.splice(i, 1);
    }

    // Aim direction: mouse on desktop, smart AoV-style auto-aim on touch or pure keyboard
    if (game.touch.active || !game.mouse.active) {
      // Auto-aim toward nearest alive enemy within 290px, otherwise movement direction
      let best = null, bestD = 290;
      for (const e of game.enemies) {
        if (e.dead) continue;
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if (d < bestD) { bestD = d; best = e; }
      }
      if (best) {
        p.aimAngle = Math.atan2(best.y - p.y, best.x - p.x);
      } else if (Math.hypot(mv.x, mv.y) > 0.15) {
        p.aimAngle = Math.atan2(mv.y, mv.x);
      }
    } else {
      const wx = game.camX - game.viewW / 2 + game.mouse.x;
      const wy = game.camY - game.viewH / 2 + game.mouse.y;
      game.mouse.worldX = wx;
      game.mouse.worldY = wy;
      p.aimAngle = Math.atan2(wy - p.y, wx - p.x);
    }
    p.facing = Math.cos(p.aimAngle) >= 0 ? 1 : -1;

    // Hold-to-combo smoothly (Left Click, Space, J, or Touch)
    if ((game.mouse.down || game.touch.attackHeld || game.keys[' '] || game.keys['j']) && p.atkCd <= 0) {
      EC.Entities.performPrimaryAttack(game);
    }
  }

  function updateSectorArena(dt) {
    const sa = game.sectorArena;
    if (!sa || sa.finished) return;
    sa.elapsed += dt;

    const alive = game.enemies.filter(e => !e.dead);
    if (sa.stage === 1 && alive.length === 0) {
      if (sa.stageDelay === 0) {
        // Stage 1 cleared! Claim sector Beacon if not yet claimed
        const sec = sa.sector;
        if (!game.save.claimedBeacons.includes(sec.id)) {
          game.save.claimedBeacons.push(sec.id);
          sa.beaconClaimedNow = true;
          grantResources(sec.captureReward.wood, sec.captureReward.iron, sec.captureReward.shards);
          grantXp(sec.captureReward.xp);
          sa.totalWood += sec.captureReward.wood;
          sa.totalIron += sec.captureReward.iron;
          sa.totalShards += sec.captureReward.shards;
          sa.totalXp += sec.captureReward.xp;
          checkAchievements();
          EC.Storage.save(game.save);
          EC.Audio.play('beacon');
          showBanner(`${sec.name.toUpperCase()} BEACON CLAIMED!`, 'Champion approaching... (+35% HP restored)', '#ffd166');
        } else {
          EC.Audio.play('beacon');
          showBanner('SQUAD CLEARED!', 'Champion approaching... (+35% HP restored)', sec.color);
        }
        game.player.hp = Math.min(game.player.maxHp, game.player.hp + Math.round(game.player.maxHp * 0.35));
        EC.Entities.addSurge(game.player, 25);
      }
      sa.stageDelay += dt;
      if (sa.stageDelay >= 1.7) {
        sa.stage = 2;
        const ch = EC.CHAMPIONS[sa.sector.championId];
        const boss = EC.AI.createEnemy('champion', game.world.campX + 130, game.world.campY, sa.sector.tier, {
          sectorId: sa.sector.id,
          championId: ch.id
        });
        game.enemies.push(boss);
        game.activeBoss = boss;
        EC.Audio.play('boss_horn');
        EC.Audio.setIntensity('boss');
        showBanner(`CHAMPION: ${ch.name.toUpperCase()}`, ch.title, ch.color);
        game.effects.push({
          type: 'ring', x: boss.x, y: boss.y,
          radius: 18, maxRadius: 120, color: ch.color,
          life: 0.45, maxLife: 0.45
        });
      }
    }
  }

  function syncActiveSector(silent = false) {
    if (!game.world || game.world.mode !== 'frontier' || !game.player) return;
    const sec = game.world.getSectorAt(game.player.x, game.player.y);
    if (sec.id === game.activeSectorId) return;

    game.activeSectorId = sec.id;
    game.currentSectorName = sec.name;

    if (sec.id === 'camp') {
      EC.Audio.setIntensity('calm');
    } else if (!silent) {
      showBanner(sec.name, `${sec.subtitle} • Static Map — Click ENTER ARENA to battle`, sec.color);
    }
  }

  function updateFrontierSystems(dt) {
    const p = game.player;
    const w = game.world;

    // Area-based enemy activation: enemies only exist in the sector you have entered
    syncActiveSector(false);

    // Hearth Camp comfort aura: warm healing + auto-collect passive harvest!
    const dCamp = Math.hypot(p.x - w.campX, p.y - w.campY);
    if (dCamp < 250) {
      if (p.hp < p.maxHp) {
        p.hp = Math.min(p.maxHp, p.hp + 26 * dt);
      }
      collectPendingHarvest();
      // Camp fire ember particles
      if (Math.random() < dt * 7) {
        spawnParticles(w.campX + (Math.random() - 0.5) * 14, w.campY - 6, '#ff9f1c', 1);
      }
    }

    // Camp Watchtowers auto-fire at encroaching foes
    for (const pad of w.buildingPads) {
      if (pad.id !== 'watchtower_n' && pad.id !== 'watchtower_s') continue;
      const lv = game.save.buildings[pad.id] || 0;
      if (lv <= 0) continue;
      if (pad.fireCd > 0) { pad.fireCd -= dt; continue; }
      let target = null, bestD = 300;
      for (const e of game.enemies) {
        if (e.dead) continue;
        const d = Math.hypot(e.x - pad.x, e.y - pad.y);
        if (d < bestD) { bestD = d; target = e; }
      }
      if (target) {
        pad.fireCd = lv >= 2 ? 0.55 : 0.8;
        const ang = Math.atan2(target.y - pad.y, target.x - pad.x);
        const dmg = [0, 18, 28, 38][lv];
        const shots = lv >= 3 ? [-0.08, 0.08] : [0];
        for (const off of shots) {
          game.projectiles.push({
            team: 'player', kind: 'turret_bolt',
            x: pad.x, y: pad.y - 16,
            vx: Math.cos(ang + off) * 480,
            vy: Math.sin(ang + off) * 480,
            angle: ang + off, radius: 7, damage: dmg,
            color: '#06d6a0', life: 0.75
          });
        }
        EC.Audio.play('turret_shot');
      }
    }

    // Sector Beacons capture logic (only active when this sector is explicitly entered!)
    let anyCombatNearby = false;
    for (const b of w.beacons) {
      b.pulse += dt * 3;
      if (b.claimed) continue;
      if (game.engagedSectorId !== b.sectorId) continue;
      const pIn = Math.hypot(p.x - b.x, p.y - b.y) <= b.radius;
      const enemiesIn = game.enemies.filter(e => !e.dead && Math.hypot(e.x - b.x, e.y - b.y) <= b.radius + 35);
      b.contested = pIn && enemiesIn.length > 0;
      if (pIn) {
        anyCombatNearby = true;
        if (!b.guardSpawned) {
          b.guardSpawned = true;
          EC.AI.spawnSquadNear(game, b.x, b.y, b.tier, b.sectorId, ['rival', 'scout']);
          addFloatText(b.x, b.y - 45, 'RIVALS CONTESTING BEACON!', '#ff595e', 14);
        }
        if (!b.contested) {
          b.progress = Math.min(100, b.progress + dt * 18);
          if (b.progress >= 100) {
            b.claimed = true;
            if (!game.save.claimedBeacons.includes(b.sectorId)) {
              game.save.claimedBeacons.push(b.sectorId);
            }
            const secDef = EC.SECTORS.find(s => s.id === b.sectorId);
            grantResources(secDef.captureReward.wood, secDef.captureReward.iron, secDef.captureReward.shards);
            grantXp(secDef.captureReward.xp);
            triggerPassiveHarvestCycle(false);
            EC.Audio.play('beacon');
            game.addShake(7);
            game.effects.push({ type: 'ring', x: b.x, y: b.y, radius: 20, maxRadius: 180, color: '#ffd166', life: 0.55, maxLife: 0.55 });
            showBanner(`🚩 ${secDef.name} CLAIMED!`, `Champion awakened at Arena! +${secDef.captureReward.wood}🪵 +${secDef.captureReward.iron}⚙️ +${secDef.captureReward.shards}💎`, '#ffd166');
            checkAchievements();
            EC.Storage.save(game.save);
          }
        }
      } else if (b.progress > 0 && b.progress < 100) {
        b.progress = Math.max(0, b.progress - dt * 3);
      }
    }

    // Champion Arenas trigger (only when this sector is explicitly entered!)
    for (const a of w.arenas) {
      if (a.defeated || a.bossActive) continue;
      if (game.engagedSectorId !== a.sectorId) continue;
      if (Math.hypot(p.x - a.x, p.y - a.y) < a.radius - 18) {
        EC.AI.spawnChampion(game, a);
      }
    }

    // Dynamic Contested Aether Supply Drops (only inside an explicitly entered sector!)
    if (!w.supplyDrop) {
      if (game.engagedSectorId && game.engagedSectorId !== 'camp') {
        w.supplyTimer -= dt;
        if (w.supplyTimer <= 0) {
          const pick = EC.SECTORS.find(s => s.id === game.engagedSectorId);
          if (pick) {
            const T = EC.TILE_SIZE;
            const sx = (pick.beacon.tx + 4) * T;
            const sy = (pick.beacon.ty - 4) * T;
            w.supplyDrop = { sectorId: pick.id, x: sx, y: sy, hp: 3, maxHp: 3, opened: false, hitFlash: 0, life: 55 };
            const rival = EC.AI.createEnemy('rival', sx + 120, sy + 70, pick.tier, {
              sectorId: pick.id,
              targetObjective: w.supplyDrop
            });
            game.enemies.push(rival);
            EC.UI.showToast(`Aether Drop landed in ${pick.name}!`);
            EC.Audio.play('pickup');
          }
        }
      }
    } else {
      const sd = w.supplyDrop;
      sd.life -= dt;
      if (sd.hitFlash > 0) sd.hitFlash -= dt;
      // Rival raiding the supply drop if player doesn't stop them!
      const rivalNear = game.enemies.some(e => !e.dead && e.kind === 'rival' && Math.hypot(e.x - sd.x, e.y - sd.y) < 48);
      if (rivalNear) {
        sd.rivalClaim = (sd.rivalClaim || 0) + dt * 22;
        if (sd.rivalClaim >= 100) {
          openSupplyDrop(sd, 'rival');
        }
      }
      if (sd.life <= 0) {
        w.supplyDrop = null;
        w.supplyTimer = 60;
      }
    }

    // Resource node respawn & animation
    for (const n of w.resourceNodes) {
      if (n.hitFlash > 0) n.hitFlash -= dt;
      if (n.shake > 0) n.shake -= dt;
      if (n.respawnTimer > 0) {
        n.respawnTimer -= dt;
        if (n.respawnTimer <= 0) n.hp = n.maxHp;
      }
    }

    // Nearby interactive prompts (Building pads, Relic Chests, Hearth)
    game.nearbyInteract = null;
    for (const c of w.relicChests) {
      if (!c.opened && Math.hypot(p.x - c.x, p.y - c.y) < 58) {
        game.nearbyInteract = { type: 'chest', chest: c, label: `Press [F] Open Relic Chest (${c.relic.name})` };
        break;
      }
    }
    if (!game.nearbyInteract) {
      for (const pad of w.buildingPads) {
        if (Math.hypot(p.x - pad.x, p.y - pad.y) < 62) {
          const lv = game.save.buildings[pad.id] || 0;
          game.nearbyInteract = { type: 'building', id: pad.id, label: `Press [F] ${pad.def.name} (Lv ${lv}/${pad.def.maxLevel})` };
          break;
        }
      }
    }
    if (!game.nearbyInteract && dCamp < 82) {
      game.nearbyInteract = { type: 'hearth', label: 'Press [F] or [B] Open Camp, Forge & Loadout' };
    }

    // Adaptive music intensity
    if (!game.activeBoss) {
      const nearFoe = anyCombatNearby || game.enemies.some(e => !e.dead && Math.hypot(e.x - p.x, e.y - p.y) < 280);
      EC.Audio.setIntensity(nearFoe ? 'action' : 'calm');
    }
  }

  function updateProjectiles(dt) {
    const p = game.player;
    for (let i = game.projectiles.length - 1; i >= 0; i--) {
      const pr = game.projectiles[i];
      pr.life -= dt;
      if (pr.kind === 'chakram') {
        pr.spin = (pr.spin || 0) + dt * 22;
        if (pr.returning) {
          const ang = Math.atan2(p.y - pr.y, p.x - pr.x);
          pr.vx = Math.cos(ang) * 520;
          pr.vy = Math.sin(ang) * 520;
          if (Math.hypot(p.x - pr.x, p.y - pr.y) < 26) {
            game.projectiles.splice(i, 1);
            continue;
          }
        }
      }

      if (pr.kind === 'fire_wave' && pr.maxLife) {
        const prog = 1 - Math.max(0, pr.life / pr.maxLife);
        pr.radius = 34 + (pr.maxRadius - 34) * prog;
        pr.trailCd = (pr.trailCd || 0) - dt;
        if (pr.trailCd <= 0) {
          pr.trailCd = 0.11;
          game.hazards.push({
            team: pr.team || 'player', kind: 'phoenix_ember', x: pr.x, y: pr.y,
            radius: Math.round(pr.radius * 0.55), life: 1.5, maxLife: 1.5, tickCd: 0.08,
            damage: Math.round((pr.team === 'enemy' ? pr.damage * 0.35 : p.stats.attack * 0.40))
          });
        }
      }

      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;

      if (pr.life <= 0 || (pr.kind !== 'chakram' && pr.kind !== 'fire_wave' && game.world.isSolidAt(pr.x, pr.y))) {
        spawnParticles(pr.x, pr.y, pr.color, 4);
        game.projectiles.splice(i, 1);
        continue;
      }

      if (pr.team === 'player') {
        // Organic Wu Xing: Fire Cinder Wave melts enemy turrets it sweeps through (+80% turret dmg)!
        if (pr.kind === 'fire_wave') {
          for (const t of game.turrets) {
            if (t.team !== 'enemy' || t.life <= 0) continue;
            if (pr.hitIds && pr.hitIds.has('t_' + t.x + '_' + t.y)) continue;
            if (Math.hypot(t.x - pr.x, t.y - pr.y) <= pr.radius + 18) {
              if (pr.hitIds) pr.hitIds.add('t_' + t.x + '_' + t.y);
              t.hp -= Math.round(pr.damage * 1.8);
              t.hitFlash = 0.14;
              spawnParticles(t.x, t.y, '#ff6b35', 10);
              if (t.hp <= 0) {
                t.life = 0;
                addFloatText(t.x, t.y - 16, '🔥 TURRET MELTED!', '#ff9f1c', 13);
              }
            }
          }
        }
        // Organic Wu Xing: Water projectiles douse enemy fire trails & Tidal Riposte snuffs Fire Waves!
        if (pr.kind === 'aqua_bolt' || pr.kind === 'hydro_counter') {
          for (const h of game.hazards) {
            if (h.team === 'enemy' && h.kind === 'phoenix_ember' && Math.hypot(h.x - pr.x, h.y - pr.y) <= h.radius + pr.radius) {
              h.life = 0;
              spawnParticles(h.x, h.y, '#caf0f8', 6);
            }
          }
          if (pr.kind === 'hydro_counter') {
            for (const other of game.projectiles) {
              if (other.team === 'enemy' && other.kind === 'fire_wave' && Math.hypot(other.x - pr.x, other.y - pr.y) <= other.radius + pr.radius) {
                other.life = 0;
                spawnParticles(other.x, other.y, '#e0fbfc', 10);
                addFloatText(other.x, other.y - 18, '💧 DOUSED!', '#90e0ef', 12);
              }
            }
          }
        }
        // Player projectiles blocked by enemy Earth walls & mountains!
        let hitEnemyWall = false;
        for (const h of game.hazards) {
          if (h.team !== 'enemy') continue;
          if (h.kind === 'earth_wall' && EC.Entities.pointHitsWall(pr.x, pr.y, pr.radius, h)) { hitEnemyWall = true; break; }
          if (h.kind === 'mountain' && Math.hypot(pr.x - h.x, pr.y - h.y) <= (h.solidRadius || 28) + pr.radius) { hitEnemyWall = true; break; }
        }
        if (hitEnemyWall && pr.kind !== 'fire_wave') {
          spawnParticles(pr.x, pr.y, '#c77dff', 6);
          game.projectiles.splice(i, 1);
          continue;
        }
        let remove = false;
        for (const e of game.enemies) {
          if (e.dead) continue;
          if (pr.hitIds && pr.hitIds.has(e.id)) continue;
          if (pr.kind === 'chakram' && pr.lastHitId === e.id) continue;
          if (Math.hypot(e.x - pr.x, e.y - pr.y) <= e.radius + pr.radius) {
            if (pr.kind === 'fire_wave') {
              pr.hitIds.add(e.id);
              e.scorchTimer = Math.max(e.scorchTimer || 0, 4.0);
              damageEnemy(e, pr.damage, {
                crit: Math.random() < p.stats.critChance,
                knockX: Math.cos(pr.angle) * 200,
                knockY: Math.sin(pr.angle) * 200,
                stun: 0.22,
                label: 'SCORCH!'
              });
              spawnParticles(e.x, e.y, '#ff6b35', 7);
              EC.Entities.addSurge(p, 7);
              pr.pierce--;
              if (pr.pierce <= 0) { remove = true; break; }
            } else if (pr.kind === 'hydro_counter') {
              pr.hitIds.add(e.id);
              e.slowTimer = Math.max(e.slowTimer || 0, 3.2);
              damageEnemy(e, pr.damage, {
                crit: true,
                knockX: Math.cos(pr.angle) * 320,
                knockY: Math.sin(pr.angle) * 320,
                stun: 0.65,
                label: 'COUNTER WAVE!'
              });
              spawnParticles(e.x, e.y, '#90e0ef', 8);
              EC.Entities.addSurge(p, 9);
              pr.pierce--;
              if (pr.pierce <= 0) { remove = true; break; }
            } else if (pr.kind === 'flechette') {
              pr.hitIds.add(e.id);
              damageEnemy(e, pr.damage, { crit: Math.random() < p.stats.critChance });
              EC.Entities.addSurge(p, 3);
              pr.pierce--;
              if (pr.pierce <= 0) { remove = true; break; }
            } else if (pr.kind === 'lance') {
              pr.hitIds.add(e.id);
              const el = pr.element || 'fire';
              const distTraveled = Math.hypot(pr.x - pr.startX, pr.y - pr.startY);
              const tipper = distTraveled > 165;
              if (el === 'water' || el === 'wood') e.slowTimer = Math.max(e.slowTimer, el === 'water' ? 2.4 : 1.5);
              if (el === 'wood') {
                p.hp = Math.min(p.maxHp, p.hp + 5);
                addFloatText(p.x, p.y - 24, '+5', '#52b788', 11);
              }
              const knock = el === 'earth' ? 240 : 140;
              const stun = el === 'earth' ? (tipper ? 0.85 : 0.35) : (tipper ? 0.55 : 0.12);
              const tipLabel = el === 'fire' ? 'SCORCH!' : (el === 'iron' ? 'PIERCE!' : 'TIPPER!');
              damageEnemy(e, Math.round(pr.damage * (tipper ? 1.35 : 1.0)), {
                crit: tipper || el === 'iron',
                stun,
                knockX: Math.cos(pr.angle) * knock,
                knockY: Math.sin(pr.angle) * knock,
                label: tipper ? tipLabel : null
              });
              spawnParticles(pr.x, pr.y, pr.color || '#ff6b35', 6);
              if (el === 'fire' && tipper) {
                game.effects.push({ type: 'ring', x: e.x, y: e.y, radius: 8, maxRadius: 46, color: '#ff6b35', life: 0.22, maxLife: 0.22 });
              }
              EC.Entities.addSurge(p, 7);
              pr.pierce--;
              if (pr.pierce <= 0) { remove = true; break; }
            } else if (pr.kind === 'aqua_bolt') {
              pr.hitIds.add(e.id);
              damageEnemy(e, pr.damage, {
                crit: pr.crit,
                knockX: Math.cos(pr.angle) * (pr.empowered ? 140 : 65),
                knockY: Math.sin(pr.angle) * (pr.empowered ? 140 : 65),
                label: pr.empowered ? 'TIDAL!' : null
              });
              // Water 3rd shot / Leviathan AoE Tidal Splash (85px) for smooth crowd clearing!
              if (pr.aoeSplash && !pr.splashed) {
                pr.splashed = true;
                const sRad = 85;
                game.effects.push({ type: 'ring', x: e.x, y: e.y, radius: 12, maxRadius: sRad, color: '#48cae4', life: 0.26, maxLife: 0.26 });
                spawnParticles(e.x, e.y, '#90e0ef', 8);
                for (const other of game.enemies) {
                  if (other.dead || other.id === e.id) continue;
                  if (Math.hypot(other.x - e.x, other.y - e.y) <= sRad + other.radius) {
                    damageEnemy(other, Math.round(pr.damage * 0.55), { label: 'SPLASH' });
                  }
                }
              }
              EC.Entities.addSurge(p, pr.empowered ? 9 : 6);
              pr.pierce--;
              if (pr.pierce <= 0) { remove = true; break; }
            } else if (pr.kind === 'chakram') {
              pr.lastHitId = e.id;
              damageEnemy(e, pr.damage, { crit: Math.random() < p.stats.critChance });
              EC.Entities.addSurge(p, 6);
              if (pr.bouncesLeft > 0) {
                pr.bouncesLeft--;
                // Find next nearest target!
                let next = null, bestD = 260;
                for (const other of game.enemies) {
                  if (other.dead || other.id === e.id) continue;
                  const d = Math.hypot(other.x - pr.x, other.y - pr.y);
                  if (d < bestD) { bestD = d; next = other; }
                }
                if (next) {
                  const a = Math.atan2(next.y - pr.y, next.x - pr.x);
                  pr.vx = Math.cos(a) * 490;
                  pr.vy = Math.sin(a) * 490;
                } else {
                  pr.returning = true;
                }
              } else {
                pr.returning = true;
              }
              break;
            } else {
              // Turret bolt
              damageEnemy(e, pr.damage);
              EC.Entities.addSurge(p, 3);
              remove = true;
              break;
            }
          }
        }
        if (remove) game.projectiles.splice(i, 1);
      } else {
        // Enemy Fire Wave melts player-team Iron Turrets!
        if (pr.kind === 'fire_wave') {
          if (!pr.hitIds) pr.hitIds = new Set();
          for (const t of game.turrets) {
            if (t.team !== 'player' || t.life <= 0) continue;
            const tk = 't_' + t.x + '_' + t.y;
            if (pr.hitIds.has(tk)) continue;
            if (Math.hypot(t.x - pr.x, t.y - pr.y) <= pr.radius + 18) {
              pr.hitIds.add(tk);
              t.hp -= Math.round(pr.damage * 1.8);
              t.hitFlash = 0.14;
              spawnParticles(t.x, t.y, '#ff6b35', 10);
              if (t.hp <= 0) {
                t.life = 0;
                addFloatText(t.x, t.y - 16, '🔥 TURRET MELTED!', '#ff9f1c', 13);
              }
            }
          }
        }
        // Enemy Water projectiles douse player-team fire trails & Fire Waves!
        if (pr.kind === 'aqua_bolt' || pr.kind === 'hydro_counter') {
          for (const h of game.hazards) {
            if (h.team !== 'enemy' && h.kind === 'phoenix_ember' && Math.hypot(h.x - pr.x, h.y - pr.y) <= h.radius + pr.radius) {
              h.life = 0;
              spawnParticles(h.x, h.y, '#caf0f8', 6);
            }
          }
          if (pr.kind === 'hydro_counter') {
            for (const other of game.projectiles) {
              if (other.team === 'player' && other.kind === 'fire_wave' && Math.hypot(other.x - pr.x, other.y - pr.y) <= other.radius + pr.radius) {
                other.life = 0;
                spawnParticles(other.x, other.y, '#e0fbfc', 10);
                addFloatText(other.x, other.y - 18, '💧 DOUSED!', '#90e0ef', 12);
              }
            }
          }
        }
        // Enemy projectile vs player Earth's Stone Rampart wall or Erupting Peak mountain!
        let blockedByTerrain = false;
        for (const h of game.hazards) {
          if (h.team === 'enemy') continue;
          if (h.kind === 'earth_wall' && EC.Entities.pointHitsWall(pr.x, pr.y, pr.radius, h)) {
            blockedByTerrain = true; break;
          }
          if (h.kind === 'mountain' && Math.hypot(pr.x - h.x, pr.y - h.y) <= (h.solidRadius || 28) + pr.radius) {
            blockedByTerrain = true; break;
          }
        }
        if (blockedByTerrain && pr.kind !== 'fire_wave') {
          spawnParticles(pr.x, pr.y, '#c77dff', 6);
          EC.Audio.play('hit');
          game.projectiles.splice(i, 1);
          continue;
        }
        const isPierceWave = pr.kind === 'fire_wave' || pr.kind === 'hydro_counter';
        if (isPierceWave && !pr.hitIds) pr.hitIds = new Set();
        let consumed = false;
        // Enemy projectile vs player (Water transparent Mist Veil lets shots pass right through!)
        if (p && p.hp > 0 && (!pr.hitIds || !pr.hitIds.has('player')) && Math.hypot(p.x - pr.x, p.y - pr.y) <= p.radius + pr.radius) {
          if (p.transparentTimer > 0) {
            if (Math.random() < 0.35) spawnParticles(p.x, p.y, '#caf0f8', 2);
          } else {
            if (pr.kind === 'fire_wave' && p.classId !== 'water') {
              p.scorchTimer = Math.max(p.scorchTimer || 0, 4.0);
            }
            EC.Entities.damagePlayer(game, pr.damage, pr.x, pr.y);
            if (isPierceWave) {
              pr.hitIds.add('player');
            } else {
              consumed = true;
            }
          }
        }
        // Enemy projectile vs AI allies in 3v3 / 5v5 Elemental Slash!
        if (!consumed && game.allies && game.allies.length > 0) {
          for (const a of game.allies) {
            if (a.dead) continue;
            if (pr.hitIds && pr.hitIds.has(a.id)) continue;
            if (Math.hypot(a.x - pr.x, a.y - pr.y) <= a.radius + pr.radius) {
              if (a.transparentTimer > 0) {
                if (Math.random() < 0.35) spawnParticles(a.x, a.y, '#caf0f8', 2);
                continue;
              }
              if (pr.kind === 'fire_wave' && a.classId !== 'water') {
                a.scorchTimer = Math.max(a.scorchTimer || 0, 4.0);
              }
              if (pr.kind === 'hydro_counter') {
                a.slowTimer = Math.max(a.slowTimer || 0, 3.0);
              }
              damageEnemy(a, pr.damage, {
                sourceX: pr.x, sourceY: pr.y, attacker: pr.owner || null,
                knockX: Math.cos(pr.angle || 0) * (pr.kind === 'hydro_counter' ? 280 : 120),
                knockY: Math.sin(pr.angle || 0) * (pr.kind === 'hydro_counter' ? 280 : 120),
                stun: pr.kind === 'hydro_counter' ? 0.55 : 0
              });
              if (isPierceWave) {
                pr.hitIds.add(a.id);
              } else {
                consumed = true;
                break;
              }
            }
          }
        }
        if (consumed) game.projectiles.splice(i, 1);
      }
    }
  }

  function updateTurrets(dt) {
    for (let i = game.turrets.length - 1; i >= 0; i--) {
      const t = game.turrets[i];
      t.life -= dt;
      if (t.hitFlash > 0) t.hitFlash -= dt;
      if (t.life <= 0) {
        spawnParticles(t.x, t.y, t.team === 'player' ? '#06d6a0' : '#ff9f1c', 8);
        game.turrets.splice(i, 1);
        continue;
      }
      t.fireCd -= dt;
      if (t.fireCd > 0) continue;

      if (t.team === 'player') {
        let target = null, bestD = t.range;
        for (const e of game.enemies) {
          if (e.dead) continue;
          const d = Math.hypot(e.x - t.x, e.y - t.y);
          if (d < bestD) { bestD = d; target = e; }
        }
        if (target) {
          t.fireCd = t.fireInterval;
          t.angle = Math.atan2(target.y - t.y, target.x - t.x);
          game.projectiles.push({
            team: 'player', kind: 'turret_bolt',
            x: t.x, y: t.y - 6,
            vx: Math.cos(t.angle) * 510,
            vy: Math.sin(t.angle) * 510,
            angle: t.angle, radius: 6, damage: t.damage,
            color: '#06d6a0', life: 0.7
          });
          EC.Audio.play('turret_shot');
        }
      } else {
        let target = null, bestD = t.range;
        if (game.player && game.player.hp > 0) {
          const dp = Math.hypot(game.player.x - t.x, game.player.y - t.y);
          if (dp < bestD) { bestD = dp; target = game.player; }
        }
        if (game.allies && game.allies.length > 0) {
          for (const a of game.allies) {
            if (a.dead) continue;
            const da = Math.hypot(a.x - t.x, a.y - t.y);
            if (da < bestD) { bestD = da; target = a; }
          }
        }
        if (target) {
          t.fireCd = t.fireInterval;
          t.angle = Math.atan2(target.y - t.y, target.x - t.x);
          game.projectiles.push({
            team: 'enemy', kind: 'bolt',
            x: t.x, y: t.y - 6,
            vx: Math.cos(t.angle) * 320,
            vy: Math.sin(t.angle) * 320,
            angle: t.angle, radius: 7, damage: t.damage,
            color: '#f77f00', life: 1.2
          });
          EC.Audio.play('turret_shot');
        }
      }
    }
  }

  function updateHazards(dt) {
    if (game.player) game.player.inSanctuary = false;
    for (const e of game.enemies) if (e.isElementalDuelist) e.inSanctuary = false;
    if (game.allies) for (const a of game.allies) a.inSanctuary = false;
    for (let i = game.hazards.length - 1; i >= 0; i--) {
      const h = game.hazards[i];
      h.life -= dt;
      if (h.life <= 0) {
        if (h.kind === 'earth_wall' || h.kind === 'mountain') {
          spawnParticles(h.x, h.y, '#c77dff', 8);
        }
        game.hazards.splice(i, 1);
        continue;
      }
      const isEnemyHazard = h.team === 'enemy';
      if (h.kind === 'snare') {
        h.tickCd -= dt;
        const doTick = h.tickCd <= 0;
        if (doTick) h.tickCd = 0.55;
        for (const e of game.enemies) {
          if (e.dead) continue;
          const dx = h.x - e.x, dy = h.y - e.y, d = Math.hypot(dx, dy);
          if (d <= h.radius) {
            e.slowTimer = Math.max(e.slowTimer, 0.4);
            e.vulnTimer = Math.max(e.vulnTimer, 0.8);
            if (d > 14) {
              const pull = (e.isBoss ? 50 : 140) * dt;
              EC.Entities.moveWithCollision(e, (dx / d) * pull, (dy / d) * pull, game.world);
            }
            if (doTick) damageEnemy(e, h.damage, { noReact: true });
          }
        }
      } else if (h.kind === 'root_zone') {
        h.tickCd -= dt;
        const doTick = h.tickCd <= 0;
        if (doTick) h.tickCd = 0.55;
        if (isEnemyHazard) {
          const p = game.player;
          if (p && Math.hypot(h.x - p.x, h.y - p.y) <= h.radius + p.radius * 0.5) {
            if ((p.rootTimer || 0) <= 0 && (p.rootImmuneTimer || 0) <= 0 && p.transparentTimer <= 0 && p.dashTimer <= 0) {
              p.rootTimer = 1.15;
              p.rootImmuneTimer = 3.8;
              addFloatText(p.x, p.y - 28, '🌿 ROOTED!', '#ff758f', 13);
            }
            if (doTick) EC.Entities.damagePlayer(game, h.damage, h.x, h.y);
          }
          if (game.allies) {
            for (const a of game.allies) {
              if (a.dead) continue;
              if (Math.hypot(h.x - a.x, h.y - a.y) <= h.radius + a.radius * 0.5) {
                if ((a.rootTimer || 0) <= 0 && (a.rootImmuneTimer || 0) <= 0 && a.transparentTimer <= 0) {
                  a.rootTimer = 1.05;
                  a.rootImmuneTimer = 3.6;
                }
                a.slowTimer = Math.max(a.slowTimer || 0, 0.5);
                if (doTick) damageEnemy(a, h.damage, { label: null, noReact: true, sourceX: h.x, sourceY: h.y });
              }
            }
          }
        } else {
          for (const e of game.enemies) {
            if (e.dead) continue;
            if (Math.hypot(h.x - e.x, h.y - e.y) <= h.radius + e.radius * 0.5) {
              if ((e.rootTimer || 0) <= 0 && (e.rootImmuneTimer || 0) <= 0) {
                const rdur = e.isBoss ? 1.0 : 1.75;
                e.rootTimer = rdur;
                e.rootImmuneTimer = rdur + 2.4;
              }
              e.slowTimer = Math.max(e.slowTimer || 0, 0.5);
              if (doTick) {
                damageEnemy(e, h.damage, { label: null, noReact: true });
                EC.Entities.addSurge(game.player, 2);
              }
            }
          }
        }
      } else if (h.kind === 'sanctuary') {
        h.tickCd -= dt;
        const doTick = h.tickCd <= 0;
        if (doTick) h.tickCd = 0.56;
        if (isEnemyHazard) {
          for (const e of game.enemies) {
            if (e.dead || !e.isElementalDuelist) continue;
            if (Math.hypot(e.x - h.x, e.y - h.y) <= h.radius) {
              e.inSanctuary = true;
              if (doTick && e.hp < e.maxHp) {
                const amt = Math.round(12 * (e.scorchTimer > 0 ? 0.60 : 1.0));
                e.hp = Math.min(e.maxHp, e.hp + amt);
                addFloatText(e.x, e.y - 26, `+${amt}`, '#74c69d', 11);
              }
            }
          }
          if (game.allies) {
            for (const a of game.allies) {
              if (!a.dead && Math.hypot(h.x - a.x, h.y - a.y) <= h.radius) {
                a.slowTimer = Math.max(a.slowTimer || 0, 0.35);
              }
            }
          }
        } else {
          if (game.player && Math.hypot(game.player.x - h.x, game.player.y - h.y) <= h.radius) {
            game.player.inSanctuary = true;
            if (doTick && game.player.hp < game.player.maxHp) {
              const amt = Math.round(12 * (game.player.scorchTimer > 0 ? 0.60 : 1.0));
              game.player.hp = Math.min(game.player.maxHp, game.player.hp + amt);
              addFloatText(game.player.x, game.player.y - 26, `+${amt}`, '#74c69d', 11);
            }
          }
          // Teamplay: Wood's Sanctuary Canopy also heals & shields allied teammates!
          if (game.allies) {
            for (const a of game.allies) {
              if (a.dead) continue;
              if (Math.hypot(a.x - h.x, a.y - h.y) <= h.radius) {
                a.inSanctuary = true;
                if (doTick && a.hp < a.maxHp) {
                  const amt = Math.round(12 * (a.scorchTimer > 0 ? 0.60 : 1.0));
                  a.hp = Math.min(a.maxHp, a.hp + amt);
                  addFloatText(a.x, a.y - 26, `+${amt}`, '#74c69d', 11);
                }
              }
            }
          }
          for (const e of game.enemies) {
            if (e.dead) continue;
            if (Math.hypot(h.x - e.x, h.y - e.y) <= h.radius) {
              e.slowTimer = Math.max(e.slowTimer || 0, 0.35);
            }
          }
        }
      } else if (h.kind === 'spikes') {
        if (isEnemyHazard) {
          h.tickCd -= dt;
          if (h.tickCd <= 0) {
            h.tickCd = 0.58;
            const p = game.player;
            if (p && Math.hypot(h.x - p.x, h.y - p.y) <= h.radius + p.radius * 0.5) {
              EC.Entities.damagePlayer(game, h.damage, h.x, h.y);
            }
            if (game.allies) {
              for (const a of game.allies) {
                if (a.dead) continue;
                if (Math.hypot(h.x - a.x, h.y - a.y) <= h.radius + a.radius * 0.5) {
                  a.slowTimer = Math.max(a.slowTimer || 0, 0.65);
                  damageEnemy(a, h.damage, { label: 'SPIKE', noReact: true, sourceX: h.x, sourceY: h.y });
                }
              }
            }
          }
        } else {
          for (const e of game.enemies) {
            if (e.dead) continue;
            if (Math.hypot(h.x - e.x, h.y - e.y) <= h.radius + e.radius * 0.5) {
              e.slowTimer = Math.max(e.slowTimer || 0, 0.65);
              if ((e.spikeTickCd || 0) <= 0) {
                e.spikeTickCd = 0.50;
                damageEnemy(e, h.damage, { label: 'SPIKE', noReact: true });
                spawnParticles(e.x, e.y, '#ced4da', 4);
                EC.Entities.addSurge(game.player, 4);
              }
            }
          }
        }
      } else if (h.kind === 'phoenix_ember') {
        h.tickCd -= dt;
        const doTick = h.tickCd <= 0;
        if (doTick) h.tickCd = 0.42;
        if (isEnemyHazard) {
          const p = game.player;
          if (doTick && p && Math.hypot(h.x - p.x, h.y - p.y) <= h.radius + p.radius * 0.5) {
            EC.Entities.damagePlayer(game, h.damage, h.x, h.y);
          }
          if (doTick && game.allies) {
            for (const a of game.allies) {
              if (!a.dead && Math.hypot(h.x - a.x, h.y - a.y) <= h.radius + a.radius * 0.5) {
                if (a.classId !== 'water') a.scorchTimer = Math.max(a.scorchTimer || 0, 2.5);
                damageEnemy(a, h.damage, { noReact: true, sourceX: h.x, sourceY: h.y });
              }
            }
          }
        } else {
          for (const e of game.enemies) {
            if (e.dead) continue;
            if (Math.hypot(h.x - e.x, h.y - e.y) <= h.radius + e.radius * 0.5) {
              e.scorchTimer = Math.max(e.scorchTimer || 0, 2.5);
              if (doTick) damageEnemy(e, h.damage, { noReact: true });
            }
          }
        }
      } else if (h.kind === 'bramble') {
        h.tickCd -= dt;
        const doTick = h.tickCd <= 0;
        if (doTick) h.tickCd = 0.5;
        if (doTick && game.player && Math.hypot(game.player.x - h.x, game.player.y - h.y) <= h.radius) {
          const heal = 6;
          game.player.hp = Math.min(game.player.maxHp, game.player.hp + heal);
          addFloatText(game.player.x, game.player.y - 26, `+${heal}`, '#52b788', 11);
        }
        for (const e of game.enemies) {
          if (e.dead) continue;
          if (Math.hypot(h.x - e.x, h.y - e.y) <= h.radius) {
            e.slowTimer = Math.max(e.slowTimer, 0.5);
            if (doTick) damageEnemy(e, h.damage, { noReact: true });
          }
        }
      }
    }
  }

  function updateLoot(dt) {
    const p = game.player;
    for (let i = game.loot.length - 1; i >= 0; i--) {
      const l = game.loot[i];
      l.life -= dt;
      l.x += l.vx * dt;
      l.y += l.vy * dt;
      l.vx *= Math.pow(0.01, dt);
      l.vy *= Math.pow(0.01, dt);

      const dx = p.x - l.x;
      const dy = p.y - l.y;
      const d = Math.hypot(dx, dy);
      if (d < p.stats.pickupRadius) {
        l.x += (dx / Math.max(1, d)) * 340 * dt;
        l.y += (dy / Math.max(1, d)) * 340 * dt;
      }
      if (d < 22) {
        game.save.resources[l.kind] += l.amount;
        const icon = l.kind === 'wood' ? '🪵' : (l.kind === 'iron' ? '⚙️' : '💎');
        const col = l.kind === 'wood' ? '#95d5b2' : (l.kind === 'iron' ? '#dee2e6' : '#4cc9f0');
        addFloatText(p.x, p.y - 24, `+${l.amount} ${icon}`, col, 12);
        EC.Audio.play('pickup');
        game.loot.splice(i, 1);
      } else if (l.life <= 0) {
        game.loot.splice(i, 1);
      }
    }
  }

  function updateEffects(dt) {
    for (let i = game.effects.length - 1; i >= 0; i--) {
      game.effects[i].life -= dt;
      if (game.effects[i].life <= 0) game.effects.splice(i, 1);
    }
    for (let i = game.telegraphs.length - 1; i >= 0; i--) {
      const t = game.telegraphs[i];
      t.life -= dt;
      if (t.owner && t.owner.dead) { game.telegraphs.splice(i, 1); continue; }
      if (t.trackOwnerAngle && t.owner) {
        t.x = t.owner.x;
        t.y = t.owner.y;
        t.angle = t.owner.windupAngle;
      }
      if (t.life <= 0) game.telegraphs.splice(i, 1);
    }
    for (let i = game.floatTexts.length - 1; i >= 0; i--) {
      const ft = game.floatTexts[i];
      ft.life -= dt;
      ft.y -= 34 * dt;
      if (ft.life <= 0) game.floatTexts.splice(i, 1);
    }
  }

  function updateParticles(dt) {
    for (let i = game.particles.length - 1; i >= 0; i--) {
      const pt = game.particles[i];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= Math.pow(0.05, dt);
      pt.vy *= Math.pow(0.05, dt);
      if (pt.life <= 0) game.particles.splice(i, 1);
    }
  }

  // --- LAYERED 2D PIXEL RENDERER ---
  function render() {
    const ctx = game.ctx;
    const W = game.viewW;
    const H = game.viewH;
    ctx.fillStyle = '#12151f';
    ctx.fillRect(0, 0, W, H);

    const shakeX = game.shakeTime > 0 ? (Math.random() - 0.5) * 2 * game.shakeMag : 0;
    const shakeY = game.shakeTime > 0 ? (Math.random() - 0.5) * 2 * game.shakeMag : 0;
    const offX = Math.round(W / 2 - game.camX + shakeX);
    const offY = Math.round(H / 2 - game.camY + shakeY);

    ctx.save();
    ctx.translate(offX, offY);

    renderTiles(ctx, W, H);
    renderGroundLandmarks(ctx);
    renderTelegraphs(ctx);
    renderHazards(ctx);
    renderYSortedEntities(ctx);
    renderProjectiles(ctx);
    renderEffects(ctx);
    renderParticles(ctx);
    renderFloatTexts(ctx);

    ctx.restore();

    // Subtle objective compass edge-indicator in Frontier Mode
    if (game.mode === 'frontier') {
      renderCompassHints(ctx, W, H);
    }
  }

  function renderTiles(ctx, W, H) {
    const world = game.world;
    if (world.staticChunks) {
      const left = game.camX - W / 2 - 32;
      const right = game.camX + W / 2 + 32;
      const top = game.camY - H / 2 - 32;
      const bottom = game.camY + H / 2 + 32;
      for (const ch of world.staticChunks) {
        if (ch.x + ch.w < left || ch.x > right || ch.y + ch.h < top || ch.y > bottom) continue;
        ctx.drawImage(ch.canvas, ch.x, ch.y);
      }
      return;
    }
    const T = EC.TILE_SIZE;
    const startX = Math.max(0, Math.floor((game.camX - W / 2) / T) - 1);
    const endX = Math.min(world.width - 1, Math.ceil((game.camX + W / 2) / T) + 1);
    const startY = Math.max(0, Math.floor((game.camY - H / 2) / T) - 1);
    const endY = Math.min(world.height - 1, Math.ceil((game.camY + H / 2) / T) + 1);

    for (let y = startY; y <= endY; y++) {
      for (let x = startX; x <= endX; x++) {
        const idx = y * world.width + x;
        const img = EC.Sprites.getTile(world.tiles[idx], world.variants[idx]);
        ctx.drawImage(img, x * T, y * T);
      }
    }
  }

  function renderGroundLandmarks(ctx) {
    const w = game.world;

    // 1. Hearth Camp central bonfire & warm light aura
    if (w.mode === 'frontier') {
      const grd = ctx.createRadialGradient(w.campX, w.campY, 12, w.campX, w.campY, 210);
      grd.addColorStop(0, 'rgba(255, 165, 40, 0.24)');
      grd.addColorStop(0.55, 'rgba(255, 120, 30, 0.08)');
      grd.addColorStop(1, 'rgba(255, 120, 30, 0)');
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.arc(w.campX, w.campY, 210, 0, Math.PI * 2);
      ctx.fill();

      // Camp Plaza outer banner ring
      ctx.strokeStyle = 'rgba(255, 209, 102, 0.28)';
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.arc(w.campX, w.campY, 252, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Bonfire pit
      ctx.fillStyle = '#3d342d';
      ctx.beginPath(); ctx.arc(w.campX, w.campY, 22, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#7f4f24';
      ctx.fillRect(w.campX - 12, w.campY - 4, 24, 8);
      const flick = Math.sin(game.time * 14) * 3;
      ctx.fillStyle = '#f77f00';
      ctx.beginPath(); ctx.arc(w.campX, w.campY - 4, 12 + flick * 0.3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(w.campX, w.campY - 6, 7 + flick * 0.2, 0, Math.PI * 2); ctx.fill();
    }

    // 2. Road Lanterns (light up warmly as sectors are claimed!)
    for (const l of w.lanterns) {
      const lit = l.sectorId === 'clash' || game.save.claimedBeacons.includes(l.sectorId);
      ctx.fillStyle = '#343a40';
      ctx.fillRect(l.x - 3, l.y - 16, 6, 18);
      ctx.fillStyle = lit ? '#ffd166' : '#5c677d';
      ctx.fillRect(l.x - 5, l.y - 22, 10, 8);
      if (lit) {
        const lg = ctx.createRadialGradient(l.x, l.y - 18, 4, l.x, l.y - 18, 54);
        lg.addColorStop(0, 'rgba(255, 209, 102, 0.28)');
        lg.addColorStop(1, 'rgba(255, 209, 102, 0)');
        ctx.fillStyle = lg;
        ctx.beginPath(); ctx.arc(l.x, l.y - 18, 54, 0, Math.PI * 2); ctx.fill();
      }
    }

    // 3. Sector Beacons
    for (const b of w.beacons) {
      const col = b.claimed ? '#ffd166' : (b.contested ? '#ff595e' : b.color);
      ctx.strokeStyle = col;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.stroke();

      // Progress fill ring
      if (b.progress > 0 && !b.claimed) {
        ctx.fillStyle = 'rgba(255, 209, 102, 0.16)';
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.arc(b.x, b.y, b.radius, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * b.progress) / 100);
        ctx.closePath();
        ctx.fill();
      } else if (b.claimed) {
        ctx.fillStyle = 'rgba(255, 209, 102, 0.09)';
        ctx.beginPath(); ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2); ctx.fill();
      }

      // Beacon pillar crystal
      ctx.fillStyle = '#2b2d42';
      ctx.fillRect(b.x - 12, b.y - 10, 24, 16);
      ctx.fillStyle = col;
      const bob = Math.sin(b.pulse) * 3;
      ctx.fillRect(b.x - 7, b.y - 32 + bob, 14, 20);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(b.x - 3, b.y - 28 + bob, 6, 8);

      // Label
      ctx.font = '700 10px "Silkscreen", monospace';
      ctx.textAlign = 'center';
      const statusTxt = b.claimed ? '★ CLAIMED' : 'ENTER ARENA [F]';
      ctx.fillStyle = '#090b12';
      ctx.fillText(statusTxt, b.x + 2, b.y + 28);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(statusTxt, b.x, b.y + 26);
    }

    // 4. Champion Arenas
    for (const a of w.arenas) {
      const ch = EC.CHAMPIONS[a.championId];
      ctx.strokeStyle = a.defeated ? 'rgba(255,209,102,0.35)' : ch.color;
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 6]);
      ctx.beginPath();
      ctx.arc(a.x, a.y, a.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.font = '700 10px "Silkscreen", monospace';
      ctx.textAlign = 'center';
      const aTxt = a.defeated ? `${ch.name} (DEFEATED)` : `ARENA: ${ch.name}`;
      ctx.fillStyle = '#090b12';
      ctx.fillText(aTxt, a.x + 2, a.y - a.radius - 8);
      ctx.fillStyle = a.defeated ? '#ffd166' : ch.accent;
      ctx.fillText(aTxt, a.x, a.y - a.radius - 10);
    }

    // 5. Quick Clash Beacon & Power Orbs
    if (game.quickClash) {
      const qc = game.quickClash;
      if (qc.beacon) {
        const b = qc.beacon;
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = 'rgba(255, 209, 102, 0.14)';
        ctx.beginPath(); ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2); ctx.fill();
        ctx.font = '700 10px "Silkscreen", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#090b12';
        ctx.fillText('CAPTURE ZONE', b.x + 2, b.y - b.radius - 8);
        ctx.fillStyle = '#ffd166';
        ctx.fillText('CAPTURE ZONE', b.x, b.y - b.radius - 10);
      }
      for (const o of qc.orbs) {
        const by = o.y + Math.sin(o.bob) * 4;
        ctx.fillStyle = o.kind === 'heal' ? '#52b788' : '#ff9f1c';
        ctx.beginPath(); ctx.arc(o.x, by, 12, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 12px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(o.kind === 'heal' ? '+' : '⚡', o.x, by + 4);
      }
    }

    // 5b. Endless Survival Power Orbs
    if (game.survival && game.survival.orbs) {
      for (const o of game.survival.orbs) {
        const by = o.y + Math.sin(o.bob) * 4;
        ctx.fillStyle = o.kind === 'heal' ? '#52b788' : (o.kind === 'surge' ? '#ff9f1c' : '#e63946');
        ctx.beginPath(); ctx.arc(o.x, by, 13, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 12px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(o.kind === 'heal' ? '+' : (o.kind === 'surge' ? '⚡' : '🔥'), o.x, by + 4);
      }
    }

    // 5c. 1v1 Duel Ring & Center Surge Orb
    if (game.duel) {
      ctx.strokeStyle = 'rgba(255, 209, 102, 0.32)';
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.arc(w.campX, w.campY, 210, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      if (game.duel.orb) {
        const o = game.duel.orb;
        const by = o.y + Math.sin(o.bob) * 4;
        ctx.fillStyle = '#ffd166';
        ctx.beginPath(); ctx.arc(o.x, by, 14, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#170e07';
        ctx.font = 'bold 13px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('⚡', o.x, by + 4);
      }
    }

    // 6. Camp Building Foundation Pads
    for (const pad of w.buildingPads) {
      const lv = game.save.buildings[pad.id] || 0;
      ctx.fillStyle = lv > 0 ? 'rgba(255, 209, 102, 0.14)' : 'rgba(255, 255, 255, 0.08)';
      ctx.strokeStyle = lv > 0 ? 'rgba(255, 209, 102, 0.5)' : 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 2;
      ctx.fillRect(pad.x - 32, pad.y - 24, 64, 48);
      ctx.strokeRect(pad.x - 32, pad.y - 24, 64, 48);
      if (lv === 0) {
        ctx.font = '700 9px "Silkscreen", monospace';
        ctx.textAlign = 'center';
        const pTxt = `+ ${pad.def.name.split(' ')[0].toUpperCase()}`;
        ctx.fillStyle = '#090b12';
        ctx.fillText(pTxt, pad.x + 1, pad.y + 5);
        ctx.fillStyle = '#ffd166';
        ctx.fillText(pTxt, pad.x, pad.y + 4);
      }
    }
  }

  function renderTelegraphs(ctx) {
    for (const t of game.telegraphs) {
      const progress = 1 - Math.max(0, t.life / t.maxLife);
      const isAllyTele = t.team === 'player' || (t.owner && t.owner.team === 'player');
      const strokeCol = isAllyTele ? '#4cc9f0' : '#ff2a55';
      const fillCol = isAllyTele ? '#4cc9f0' : '#ff3b5c';
      ctx.save();
      if (t.kind === 'circle') {
        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = isAllyTele ? 1.5 : 2.5;
        if (isAllyTele) ctx.setLineDash([5, 5]);
        ctx.beginPath(); ctx.arc(t.x, t.y, t.radius, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = fillCol;
        ctx.globalAlpha = isAllyTele ? 0.11 : 0.28;
        ctx.beginPath(); ctx.arc(t.x, t.y, t.radius * progress, 0, Math.PI * 2); ctx.fill();
      } else if (t.kind === 'line') {
        ctx.translate(t.x, t.y);
        ctx.rotate(t.angle);
        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = isAllyTele ? 1.5 : 2.5;
        if (isAllyTele) ctx.setLineDash([5, 5]);
        ctx.strokeRect(0, -t.width / 2, t.length, t.width);
        ctx.setLineDash([]);
        ctx.fillStyle = fillCol;
        ctx.globalAlpha = isAllyTele ? 0.12 : 0.30;
        ctx.fillRect(0, -t.width / 2, t.length * progress, t.width);
      }
      ctx.restore();
    }
  }

  function renderHazards(ctx) {
    for (const h of game.hazards) {
      const fade = Math.min(1, h.life / 0.5);
      const isEnemy = h.team === 'enemy';
      if (h.kind === 'snare') {
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.strokeStyle = isEnemy ? '#ff3b5c' : '#c77dff';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = isEnemy ? 'rgba(255, 42, 85, 0.24)' : 'rgba(181, 23, 158, 0.22)';
        ctx.beginPath(); ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = isEnemy ? '#ff8fa3' : '#f72585';
        ctx.beginPath();
        ctx.arc(h.x, h.y, (h.radius * ((game.time * 2) % 1)), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (h.kind === 'root_zone') {
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.fillStyle = isEnemy ? 'rgba(165, 22, 54, 0.30)' : 'rgba(45, 106, 79, 0.28)';
        ctx.beginPath(); ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = isEnemy ? '#ff3b5c' : '#52b788';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2); ctx.stroke();
        // Tangled vine spokes radiating out
        ctx.strokeStyle = isEnemy ? '#9b1b3a' : '#2d6a4f';
        ctx.lineWidth = 3;
        for (let k = 0; k < 8; k++) {
          const a = (Math.PI * 2 * k) / 8 + Math.sin(game.time * 2 + k) * 0.08;
          ctx.beginPath();
          ctx.moveTo(h.x, h.y);
          ctx.lineTo(h.x + Math.cos(a) * h.radius * 0.88, h.y + Math.sin(a) * h.radius * 0.88);
          ctx.stroke();
        }
        ctx.strokeStyle = isEnemy ? '#ff8fa3' : '#95d5b2';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.beginPath(); ctx.arc(h.x, h.y, h.radius * 0.58, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      } else if (h.kind === 'sanctuary') {
        ctx.save();
        ctx.globalAlpha = fade;
        const grd = ctx.createRadialGradient(h.x, h.y, 10, h.x, h.y, h.radius);
        if (isEnemy) {
          grd.addColorStop(0, 'rgba(255, 59, 92, 0.30)');
          grd.addColorStop(0.75, 'rgba(200, 28, 62, 0.16)');
          grd.addColorStop(1, 'rgba(200, 28, 62, 0.04)');
        } else {
          grd.addColorStop(0, 'rgba(116, 198, 157, 0.34)');
          grd.addColorStop(0.75, 'rgba(76, 201, 240, 0.16)');
          grd.addColorStop(1, 'rgba(82, 183, 136, 0.04)');
        }
        ctx.fillStyle = grd;
        ctx.beginPath(); ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = isEnemy ? '#ff3b5c' : '#74c69d';
        ctx.lineWidth = 3;
        if (isEnemy) ctx.setLineDash([10, 6]);
        ctx.beginPath(); ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        // Rotating protective nodes
        for (let k = 0; k < 6; k++) {
          const a = game.time * 1.1 + (Math.PI * 2 * k) / 6;
          ctx.fillStyle = isEnemy ? '#ff8fa3' : '#b7e4c7';
          ctx.fillRect(h.x + Math.cos(a) * (h.radius - 6) - 3, h.y + Math.sin(a) * (h.radius - 6) - 3, 6, 6);
        }
        ctx.restore();
      } else if (h.kind === 'spikes') {
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.fillStyle = isEnemy ? 'rgba(165, 24, 52, 0.34)' : 'rgba(73, 80, 87, 0.30)';
        ctx.beginPath(); ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = isEnemy ? '#ff3b5c' : '#90e0ef';
        ctx.lineWidth = isEnemy ? 2.5 : 2;
        ctx.setLineDash([6, 5]);
        ctx.beginPath(); ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        // Draw razor iron spikes clustered inside the zone
        const rings = [
          { r: 0, n: 1 },
          { r: h.radius * 0.42, n: 5 },
          { r: h.radius * 0.76, n: 8 }
        ];
        for (const rg of rings) {
          for (let k = 0; k < rg.n; k++) {
            const a = (Math.PI * 2 * k) / rg.n + rg.r * 0.03;
            const sx = h.x + Math.cos(a) * rg.r;
            const sy = h.y + Math.sin(a) * rg.r;
            ctx.fillStyle = isEnemy ? '#4a1525' : '#343a40';
            ctx.beginPath();
            ctx.moveTo(sx - 6, sy + 5);
            ctx.lineTo(sx, sy - 11);
            ctx.lineTo(sx + 6, sy + 5);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = isEnemy ? '#ff4d6d' : '#f8f9fa';
            ctx.beginPath();
            ctx.moveTo(sx - 2, sy + 3);
            ctx.lineTo(sx, sy - 10);
            ctx.lineTo(sx + 3, sy + 3);
            ctx.closePath();
            ctx.fill();
          }
        }
        ctx.restore();
      } else if (h.kind === 'phoenix_ember') {
        ctx.save();
        ctx.globalAlpha = fade * 0.72;
        ctx.fillStyle = isEnemy ? 'rgba(217, 4, 41, 0.42)' : 'rgba(255, 130, 40, 0.32)';
        ctx.beginPath(); ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = isEnemy ? '#ff2a55' : '#ffd166';
        ctx.lineWidth = isEnemy ? 2.5 : 2;
        ctx.beginPath(); ctx.arc(h.x, h.y, h.radius * (isEnemy ? 0.92 : 0.7), 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      } else if (h.kind === 'earth_wall') {
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(h.x, h.y);
        ctx.rotate(h.angle);
        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.36)';
        ctx.fillRect(-h.halfLen - 2, -h.halfThick + 4, h.halfLen * 2 + 4, h.halfThick * 2);
        // Main stone wall body (Ally = Amethyst, Enemy = Crimson Obsidian)
        ctx.fillStyle = isEnemy ? '#3d1c2a' : '#3d3448';
        ctx.fillRect(-h.halfLen, -h.halfThick, h.halfLen * 2, h.halfThick * 2);
        ctx.fillStyle = isEnemy ? '#63283d' : '#5c4b6e';
        ctx.fillRect(-h.halfLen + 3, -h.halfThick + 2, h.halfLen * 2 - 6, h.halfThick * 1.1);
        const ridgeCol = isEnemy ? '#ff3b5c' : '#c77dff';
        const ridgeHi = isEnemy ? '#ffb3c1' : '#e0aaff';
        ctx.fillStyle = ridgeCol;
        for (let bx = -h.halfLen + 8; bx < h.halfLen - 8; bx += 22) {
          ctx.fillRect(bx, -h.halfThick + 4, 14, 5);
          ctx.fillStyle = ridgeHi;
          ctx.fillRect(bx + 3, -h.halfThick + 5, 6, 2);
          ctx.fillStyle = ridgeCol;
        }
        ctx.strokeStyle = isEnemy ? '#ff4d6d' : '#90e0ef';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(-h.halfLen, -h.halfThick, h.halfLen * 2, h.halfThick * 2);
        ctx.restore();
      } else if (h.kind === 'mountain') {
        ctx.save();
        ctx.globalAlpha = fade;
        // Ground fracture ring
        ctx.fillStyle = isEnemy ? 'rgba(255, 42, 85, 0.26)' : 'rgba(157, 78, 221, 0.22)';
        ctx.beginPath(); ctx.ellipse(h.x, h.y + 8, 40, 18, 0, 0, Math.PI * 2); ctx.fill();
        // Jagged rock peak silhouette
        ctx.fillStyle = isEnemy ? '#361622' : '#2b2430';
        ctx.beginPath();
        ctx.moveTo(h.x - 36, h.y + 12);
        ctx.lineTo(h.x - 16, h.y - 34);
        ctx.lineTo(h.x, h.y - 52);
        ctx.lineTo(h.x + 18, h.y - 28);
        ctx.lineTo(h.x + 36, h.y + 12);
        ctx.closePath();
        ctx.fill();
        // Lit facet
        ctx.fillStyle = isEnemy ? '#63283d' : '#5c4b6e';
        ctx.beginPath();
        ctx.moveTo(h.x - 26, h.y + 10);
        ctx.lineTo(h.x, h.y - 48);
        ctx.lineTo(h.x + 10, h.y + 10);
        ctx.closePath();
        ctx.fill();
        // Glowing crystal vein
        ctx.fillStyle = isEnemy ? '#ff3b5c' : '#c77dff';
        ctx.beginPath();
        ctx.moveTo(h.x - 4, h.y - 44);
        ctx.lineTo(h.x + 4, h.y - 18);
        ctx.lineTo(h.x - 6, h.y - 8);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = isEnemy ? '#ff4d6d' : '#e0aaff';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      } else if (h.kind === 'bramble') {
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.strokeStyle = '#52b788';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = 'rgba(82, 183, 136, 0.22)';
        ctx.beginPath(); ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#95d5b2';
        ctx.setLineDash([8, 8]);
        ctx.beginPath(); ctx.arc(h.x, h.y, h.radius * 0.65, game.time, game.time + Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
    }
  }

  function renderYSortedEntities(ctx) {
    const list = [];

    // Resource Nodes
    for (const n of game.world.resourceNodes) {
      if (n.respawnTimer > 0) continue;
      list.push({
        y: n.y,
        draw: () => {
          const sp = EC.Sprites.get(`node_${n.kind}`);
          const sx = n.shake > 0 ? Math.sin(game.time * 60) * 3 : 0;
          ctx.fillStyle = 'rgba(0,0,0,0.28)';
          ctx.beginPath(); ctx.ellipse(n.x, n.y + 12, 18, 8, 0, 0, Math.PI * 2); ctx.fill();
          ctx.drawImage(sp, Math.round(n.x - sp.width / 2 + sx), Math.round(n.y - sp.height + 16));
        }
      });
    }

    // Camp Buildings
    for (const pad of game.world.buildingPads) {
      const lv = game.save.buildings[pad.id] || 0;
      if (lv <= 0) continue;
      list.push({
        y: pad.y + 6,
        draw: () => {
          const sp = EC.Sprites.get(`bld_${pad.id}`);
          ctx.fillStyle = 'rgba(0,0,0,0.32)';
          ctx.beginPath(); ctx.ellipse(pad.x, pad.y + 14, 28, 10, 0, 0, Math.PI * 2); ctx.fill();
          if (sp) ctx.drawImage(sp, Math.round(pad.x - sp.width / 2), Math.round(pad.y - sp.height + 20));
          ctx.font = '700 9px "Silkscreen", monospace';
          ctx.textAlign = 'center';
          const bTxt = `${pad.def.name} LV${lv}`;
          ctx.fillStyle = '#090b12';
          ctx.fillText(bTxt, pad.x + 1, pad.y + 31);
          ctx.fillStyle = '#ffd166';
          ctx.fillText(bTxt, pad.x, pad.y + 30);
        }
      });
    }

    // Relic Chests
    for (const c of game.world.relicChests) {
      if (c.opened) continue;
      list.push({
        y: c.y,
        draw: () => {
          const sp = EC.Sprites.get('chest');
          const glow = Math.sin(game.time * 4) * 3;
          ctx.strokeStyle = c.relic.color;
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(c.x, c.y, 20 + glow * 0.5, 0, Math.PI * 2); ctx.stroke();
          ctx.drawImage(sp, Math.round(c.x - sp.width / 2), Math.round(c.y - sp.height / 2));
        }
      });
    }

    // Supply Drop & Quick Clash Crates
    const crates = [];
    if (game.world.supplyDrop && !game.world.supplyDrop.opened) crates.push(game.world.supplyDrop);
    if (game.quickClash && game.quickClash.crates) {
      for (const cr of game.quickClash.crates) if (!cr.opened) crates.push(cr);
    }
    for (const cr of crates) {
      list.push({
        y: cr.y,
        draw: () => {
          const sp = EC.Sprites.get('crate');
          ctx.strokeStyle = '#4cc9f0';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(cr.x, cr.y, 24, 0, Math.PI * 2); ctx.stroke();
          ctx.drawImage(sp, Math.round(cr.x - sp.width / 2), Math.round(cr.y - sp.height / 2));
          // HP pips
          ctx.fillStyle = '#1b1e2b';
          ctx.fillRect(cr.x - 16, cr.y - 24, 32, 5);
          ctx.fillStyle = '#4cc9f0';
          ctx.fillRect(cr.x - 15, cr.y - 23, 30 * (cr.hp / cr.maxHp), 3);
        }
      });
    }

    // Turrets
    for (const t of game.turrets) {
      list.push({
        y: t.y,
        draw: () => {
          const isAllyT = t.team === 'player';
          const sp = EC.Sprites.get(isAllyT ? 'turret' : 'enemy_turret');
          ctx.fillStyle = 'rgba(0,0,0,0.3)';
          ctx.beginPath(); ctx.ellipse(t.x, t.y + 8, 13, 6, 0, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = isAllyT ? '#4cc9f0' : '#ff3b5c';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.ellipse(t.x, t.y + 8, 16, 7.5, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.drawImage(sp, Math.round(t.x - sp.width / 2), Math.round(t.y - sp.height / 2 - 4));
          // Life bar
          ctx.fillStyle = 'rgba(0,0,0,0.6)';
          ctx.fillRect(t.x - 14, t.y - 22, 28, 4);
          ctx.fillStyle = isAllyT ? '#06d6a0' : '#ff3b5c';
          ctx.fillRect(t.x - 14, t.y - 22, 28 * Math.max(0, t.life / t.maxLife), 4);
        }
      });
    }

    // Loot Gems
    for (const l of game.loot) {
      list.push({
        y: l.y,
        draw: () => {
          const bob = Math.sin(game.time * 7 + l.x) * 2.5;
          ctx.fillStyle = l.kind === 'wood' ? '#52b788' : (l.kind === 'iron' ? '#ced4da' : '#4cc9f0');
          ctx.fillRect(Math.round(l.x - 5), Math.round(l.y - 5 + bob), 10, 10);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(Math.round(l.x - 3), Math.round(l.y - 3 + bob), 4, 4);
        }
      });
    }

    // Enemies & Champions
    for (const e of game.enemies) {
      if (e.dead) continue;
      list.push({
        y: e.y,
        draw: () => drawEnemy(ctx, e)
      });
    }

    // Allied Elemental Wardens (3v3 / 5v5 Elemental Slash)
    if (game.allies && game.allies.length > 0) {
      for (const a of game.allies) {
        if (a.dead) continue;
        list.push({
          y: a.y,
          draw: () => drawEnemy(ctx, a)
        });
      }
    }

    // Player Warden
    if (game.player && !(game.quickClash && game.quickClash.respawnTimer > 0)) {
      list.push({
        y: game.player.y,
        draw: () => drawPlayer(ctx, game.player)
      });
    }

    list.sort((a, b) => a.y - b.y);
    for (const item of list) item.draw();
  }

  function drawPlayer(ctx, p) {
    const cid = p.classId || (game.save && game.save.classId) || 'fire';
    const clsDef = EC.getClassDef(cid);
    const ekit = EC.getElementKit(cid);
    const transformed = p.transformTimer > 0 && p.transformType === cid;

    // Dash / Sprint / Mist / Beast afterimages
    const baseSp = transformed
      ? (EC.Sprites.get(`beast_${cid}_0`) || EC.Sprites.get(`player_${cid}_0`))
      : (EC.Sprites.get(`player_${cid}_0`) || EC.Sprites.get('player_0'));
    for (const ai of p.afterimages) {
      ctx.save();
      ctx.globalAlpha = (ai.life / 0.18) * (p.transparentTimer > 0 ? 0.26 : 0.4);
      ctx.translate(Math.round(ai.x), Math.round(ai.y));
      ctx.scale(ai.facing, 1);
      ctx.drawImage(baseSp, -baseSp.width / 2, -baseSp.height / 2 - 4);
      ctx.restore();
    }

    // Earth Burrow underground dust-mound visual (replaces standing sprite while underground!)
    if (p.burrowTimer > 0) {
      ctx.save();
      const wobble = Math.sin(game.time * 36) * 2.5;
      // Cracked ground halo
      ctx.fillStyle = 'rgba(157, 78, 221, 0.26)';
      ctx.beginPath(); ctx.ellipse(p.x, p.y + 4, 24 + wobble, 12, 0, 0, Math.PI * 2); ctx.fill();
      // Rumbling rock/dirt mound
      ctx.fillStyle = '#3d3448';
      ctx.beginPath(); ctx.ellipse(p.x, p.y + 3, 18, 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#5c4b6e';
      ctx.beginPath(); ctx.ellipse(p.x + wobble * 0.4, p.y, 13, 7, 0, 0, Math.PI * 2); ctx.fill();
      // Glowing amethyst ridge peaking through dirt
      ctx.fillStyle = p.burrowGraceTimer > 0 ? '#ffffff' : '#c77dff';
      ctx.fillRect(p.x - 5 + wobble * 0.3, p.y - 6, 4, 7);
      ctx.fillRect(p.x + 2 - wobble * 0.3, p.y - 8, 4, 9);
      ctx.restore();
      return;
    }

    // Ground shadow
    ctx.fillStyle = p.transparentTimer > 0 ? 'rgba(72,202,228,0.22)' : 'rgba(0,0,0,0.34)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + (transformed ? 14 : 11), transformed ? 19 : 13, transformed ? 8 : 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Directional aim indicator pip (clean MOBA clarity!)
    if (game.mode !== 'title') {
      const ax = p.x + Math.cos(p.aimAngle) * (transformed ? 32 : 26);
      const ay = p.y + Math.sin(p.aimAngle) * (transformed ? 32 : 26);
      ctx.fillStyle = p.empoweredCounter ? '#ffd166' : clsDef.color;
      ctx.beginPath(); ctx.arc(ax, ay, p.empoweredCounter ? 4.5 : 3.2, 0, Math.PI * 2); ctx.fill();
    }

    // Beast Transformation radiant aura ring
    if (transformed) {
      ctx.save();
      ctx.strokeStyle = ekit.beastColor;
      ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(p.x, p.y, 28 + Math.sin(game.time * 16) * 3, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 0.20;
      ctx.fillStyle = ekit.beastAccent;
      ctx.beginPath(); ctx.arc(p.x, p.y, 26, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else if (p.empoweredCounter) {
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(p.x, p.y, 20 + Math.sin(game.time * 16) * 2, 0, Math.PI * 2); ctx.stroke();
    }

    // Sprite (Standard Warden OR 22x22 Elemental Beast Form!)
    const frame = Math.floor(transformed ? game.time * 7 : p.walkPhase) % 2;
    const sp = transformed
      ? (p.hitFlash > 0 ? EC.Sprites.get(`beast_${cid}_flash`) : EC.Sprites.get(`beast_${cid}_${frame}`))
      : (p.hitFlash > 0
        ? (EC.Sprites.get(`player_${cid}_flash`) || EC.Sprites.get('player_flash'))
        : (EC.Sprites.get(`player_${cid}_${frame}`) || EC.Sprites.get(`player_${frame}`)));
    ctx.save();
    if (p.transparentTimer > 0) ctx.globalAlpha = 0.34;
    ctx.translate(Math.round(p.x), Math.round(p.y));
    ctx.scale(p.facing, 1);
    ctx.drawImage(sp, -sp.width / 2, -sp.height / 2 - (transformed ? 6 : 4));
    ctx.restore();

    // Bright "YOU" ring & indicator in 3v3 / 5v5 Elemental Slash so you never lose track of your active hero!
    if (game.mode === 'duel' && game.duel && game.duel.teamSize > 1) {
      ctx.save();
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + p.radius - 1, p.radius + 8, (p.radius + 8) * 0.48, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.font = '700 9px "Silkscreen", monospace';
      ctx.textAlign = 'center';
      const yTxt = `▼ YOU (${clsDef.icon})`;
      ctx.fillStyle = '#090b12';
      ctx.fillText(yTxt, p.x + 1, p.y - p.radius - (transformed ? 22 : 14));
      ctx.fillStyle = '#ffd166';
      ctx.fillText(yTxt, p.x, p.y - p.radius - (transformed ? 23 : 15));
      ctx.restore();
    }

    // Beast form label & remaining bar
    if (transformed) {
      const pct = Math.max(0, p.transformTimer / Math.max(0.1, p.transformDur));
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(p.x - 20, p.y - 34, 40, 4);
      ctx.fillStyle = ekit.beastColor;
      ctx.fillRect(p.x - 20, p.y - 34, 40 * pct, 4);
    }

    // Water E (Mist Veil) shimmering mist ring
    if (p.transparentTimer > 0) {
      ctx.save();
      ctx.strokeStyle = '#caf0f8';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath(); ctx.arc(p.x, p.y, 22, game.time * 4, game.time * 4 + Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Water Q (Tidal Riposte) spinning counter stance ring
    if (p.counterStanceTimer > 0) {
      ctx.save();
      ctx.strokeStyle = '#90e0ef';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(p.x, p.y, 24, game.time * 12, game.time * 12 + Math.PI * 1.4); ctx.stroke();
      ctx.restore();
    }

    // Earth Shift (Stone Brace Block) chunky shield arc
    if (p.blockTimer > 0) {
      ctx.save();
      ctx.strokeStyle = p.blockPerfectWindow > 0 ? '#ffffff' : '#c77dff';
      ctx.lineWidth = p.blockPerfectWindow > 0 ? 6 : 4.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 25, p.aimAngle - 1.25, p.aimAngle + 1.25);
      ctx.stroke();
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = '#c77dff';
      ctx.beginPath(); ctx.arc(p.x, p.y, 24, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Iron Shift (Ironclad Plating) orbiting steel plates
    if (p.armorBuffTimer > 0) {
      ctx.save();
      for (let k = 0; k < 4; k++) {
        const a = game.time * 4 + (Math.PI / 2) * k;
        const px = p.x + Math.cos(a) * 24;
        const py = p.y + Math.sin(a) * 24;
        ctx.fillStyle = p.armorPerfectWindow > 0 ? '#ffffff' : '#4cc9f0';
        ctx.fillRect(px - 4, py - 4, 8, 8);
      }
      ctx.restore();
    }

    // Wood E (Sanctuary Canopy) DR indicator ring on player
    if (p.inSanctuary) {
      ctx.save();
      ctx.strokeStyle = '#74c69d';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p.x, p.y, 19, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    // Rooted vine bindings on player (from Wood AI duel!)
    if (p.rootTimer > 0) {
      ctx.save();
      ctx.strokeStyle = '#52b788';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.x - 13, p.y + 4); ctx.lineTo(p.x + 13, p.y + 12);
      ctx.moveTo(p.x + 13, p.y + 4); ctx.lineTo(p.x - 13, p.y + 12);
      ctx.stroke();
      ctx.restore();
    }

    // Shield ring (Iron Armor / Tortoise Stone Shield / White Tiger)
    if (p.shield > 0) {
      ctx.save();
      ctx.strokeStyle = p.armorPerfectWindow > 0 ? '#ffffff' : ekit.shieldColor;
      ctx.lineWidth = p.armorPerfectWindow > 0 ? 4 : 2.5;
      ctx.beginPath(); ctx.arc(p.x, p.y, transformed ? 31 : 23, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 0.14;
      ctx.fillStyle = ekit.shieldColor;
      ctx.beginPath(); ctx.arc(p.x, p.y, transformed ? 30 : 22, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  function drawEnemy(ctx, e) {
    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.beginPath(); ctx.ellipse(e.x, e.y + e.radius - 2, e.radius, e.radius * 0.45, 0, 0, Math.PI * 2); ctx.fill();

    // Team affiliation ring in 3v3 / 5v5 Elemental Slash (Cyan = Ally, Crimson = Enemy)
    if (game.mode === 'duel' && game.duel && game.duel.teamSize > 1 && e.isElementalDuelist) {
      const isAlly = e.team === 'player';
      ctx.save();
      ctx.strokeStyle = isAlly ? '#4cc9f0' : '#ff4d6d';
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.ellipse(e.x, e.y + e.radius - 1, e.radius + 7, (e.radius + 7) * 0.48, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Earth AI Duelist underground burrow dust-mound visual!
    if (e.isElementalDuelist && e.burrowTimer > 0) {
      ctx.save();
      const wobble = Math.sin(game.time * 36) * 2.5;
      ctx.fillStyle = 'rgba(157, 78, 221, 0.28)';
      ctx.beginPath(); ctx.ellipse(e.x, e.y + 4, 24 + wobble, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3d3448';
      ctx.beginPath(); ctx.ellipse(e.x, e.y + 3, 18, 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#5c4b6e';
      ctx.beginPath(); ctx.ellipse(e.x + wobble * 0.4, e.y, 13, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c77dff';
      ctx.fillRect(e.x - 5 + wobble * 0.3, e.y - 6, 4, 7);
      ctx.fillRect(e.x + 2 - wobble * 0.3, e.y - 8, 4, 9);
      ctx.restore();
      return;
    }

    // Pick sprite (including Elemental Warden Duelists & their 22x22 Pure Elemental R Forms!)
    let key = 'scout_0';
    let flashKey = `${e.kind}_flash`;
    const duelistTransformed = e.isElementalDuelist && e.transformTimer > 0;
    if (e.isElementalDuelist) {
      const ecid = e.classId || 'fire';
      const fr = Math.floor(duelistTransformed ? game.time * 7 : e.walkPhase) % 2;
      key = duelistTransformed ? `beast_${ecid}_${fr}` : `player_${ecid}_${fr}`;
      flashKey = duelistTransformed ? `beast_${ecid}_flash` : `player_${ecid}_flash`;
    } else if (e.kind === 'scout') key = `scout_${Math.floor(e.walkPhase) % 2}`;
    else if (e.kind === 'striker') key = 'striker_0';
    else if (e.kind === 'brute') key = 'brute_0';
    else if (e.kind === 'rival') key = 'rival_0';
    else if (e.kind === 'champion') {
      key = `champ_${e.championId}`;
      flashKey = `champ_${e.championId}_flash`;
    }

    const sp = e.hitFlash > 0 ? (EC.Sprites.get(flashKey) || EC.Sprites.get(key)) : EC.Sprites.get(key);

    if (e.isBoss && (e.phase2 || duelistTransformed)) {
      ctx.strokeStyle = e.color;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.radius + (duelistTransformed ? 14 : 8) + Math.sin(game.time * 12) * 2, 0, Math.PI * 2); ctx.stroke();
    }

    ctx.save();
    if (e.transparentTimer > 0) ctx.globalAlpha = 0.34;
    ctx.translate(Math.round(e.x), Math.round(e.y));
    ctx.scale(e.facing, 1);
    ctx.drawImage(sp, -sp.width / 2, -sp.height / 2 - (duelistTransformed ? 6 : 4));
    ctx.restore();

    // On-enemy "about to fire" glow & muzzle flash cue for normal ranged shooters!
    if (e.chargeCueTimer > 0 && e.chargeCueMax > 0) {
      const prog = 1 - Math.max(0, e.chargeCueTimer / e.chargeCueMax);
      const col = e.chargeCueColor || '#c77dff';
      const flashNow = prog > 0.65;
      const fx = e.x + Math.cos(e.windupAngle || 0) * 14;
      const fy = e.y + Math.sin(e.windupAngle || 0) * 14 - 4;
      ctx.save();
      // Subtle body glow ring on the shooter
      ctx.strokeStyle = flashNow ? '#ffffff' : col;
      ctx.lineWidth = flashNow ? 3 : 2;
      ctx.globalAlpha = 0.55 + prog * 0.45;
      ctx.beginPath();
      ctx.arc(e.x, e.y - 2, e.radius + 5 - prog * 3, 0, Math.PI * 2);
      ctx.stroke();
      // Charging orb + crisp 4-point muzzle flash right before firing
      const orbR = 3.5 + prog * 5;
      ctx.fillStyle = col;
      ctx.globalAlpha = 0.55;
      ctx.beginPath(); ctx.arc(fx, fy, orbR + 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = flashNow ? '#ffffff' : col;
      ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.arc(fx, fy, orbR * 0.72, 0, Math.PI * 2); ctx.fill();
      if (flashNow) {
        const starLen = 8 + (prog - 0.65) * 16;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(fx - starLen, fy); ctx.lineTo(fx + starLen, fy);
        ctx.moveTo(fx, fy - starLen); ctx.lineTo(fx, fy + starLen);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Elemental Duelist active defense rings (Riposte / Block / Armor / Shield)
    if (e.isElementalDuelist) {
      if (e.counterStanceTimer > 0) {
        ctx.save();
        ctx.strokeStyle = '#90e0ef'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(e.x, e.y, 24, game.time * 12, game.time * 12 + Math.PI * 1.4); ctx.stroke();
        ctx.restore();
      }
      if (e.blockTimer > 0) {
        ctx.save();
        ctx.strokeStyle = '#c77dff'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(e.x, e.y, 24, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
      if (e.armorBuffTimer > 0) {
        for (let k = 0; k < 4; k++) {
          const a = game.time * 4 + (Math.PI / 2) * k;
          ctx.fillStyle = '#4cc9f0';
          ctx.fillRect(e.x + Math.cos(a) * 24 - 4, e.y + Math.sin(a) * 24 - 4, 8, 8);
        }
      }
      if (e.shield > 0) {
        ctx.save();
        ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(e.x, e.y, duelistTransformed ? 31 : 23, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
    }

    // Rooted vine bindings (Wood Q) & Scorch fire mark (Fire Q)
    if (e.rootTimer > 0) {
      ctx.save();
      ctx.strokeStyle = '#52b788';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(e.x - e.radius, e.y + 4); ctx.lineTo(e.x + e.radius, e.y + 12);
      ctx.moveTo(e.x + e.radius, e.y + 4); ctx.lineTo(e.x - e.radius, e.y + 12);
      ctx.stroke();
      ctx.font = '700 9px "Silkscreen", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#090b12';
      ctx.fillText('ROOTED', e.x + 1, e.y + e.radius + 14);
      ctx.fillStyle = '#95d5b2';
      ctx.fillText('ROOTED', e.x, e.y + e.radius + 13);
      ctx.restore();
    }
    if (e.scorchTimer > 0) {
      ctx.save();
      ctx.strokeStyle = '#ff6b35';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.arc(e.x, e.y, e.radius + 6, game.time * 5, game.time * 5 + Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Stun stars or Vulnerable mark
    if (e.stunTimer > 0) {
      ctx.font = '700 10px "Silkscreen", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#090b12';
      ctx.fillText('STUN!', e.x + 1, e.y - e.radius - 15);
      ctx.fillStyle = '#ffd166';
      ctx.fillText('STUN!', e.x, e.y - e.radius - 16);
    } else if (e.vulnTimer > 0) {
      ctx.strokeStyle = '#ff4d6d';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.radius + 4, 0, Math.PI * 2); ctx.stroke();
    }

    // Mini HP bar above enemy (and compact nameplate + HP bar on Survival bosses & Elemental Slash team wardens)
    if (game.mode === 'duel' && game.duel && game.duel.teamSize > 1 && e.isElementalDuelist) {
      const isAlly = e.team === 'player';
      const cls = EC.getClassDef(e.classId || 'fire');
      const bw = 46;
      ctx.fillStyle = 'rgba(0,0,0,0.75)';
      ctx.fillRect(e.x - bw / 2, e.y - e.radius - 15, bw, 6);
      ctx.fillStyle = isAlly ? '#4cc9f0' : '#ff4d6d';
      ctx.fillRect(e.x - bw / 2 + 1, e.y - e.radius - 14, (bw - 2) * Math.max(0, e.hp / e.maxHp), 4);
      if (e.shield > 0) {
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(e.x - bw / 2 + 1, e.y - e.radius - 14, (bw - 2) * Math.min(1, e.shield / e.maxHp), 2);
      }
      ctx.font = '700 9px "Silkscreen", monospace';
      ctx.textAlign = 'center';
      const tag = `${cls.icon} ${isAlly ? 'ALLY' : cls.element.toUpperCase()}`;
      ctx.fillStyle = '#090b12';
      ctx.fillText(tag, e.x + 1, e.y - e.radius - 18);
      ctx.fillStyle = isAlly ? '#90e0ef' : '#ff8fa3';
      ctx.fillText(tag, e.x, e.y - e.radius - 19);
    } else if (!e.isBoss) {
      const bw = e.kind === 'rival' ? 36 : 28;
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(e.x - bw / 2, e.y - e.radius - 12, bw, 5);
      ctx.fillStyle = e.kind === 'rival' ? '#ff4d6d' : '#e63946';
      ctx.fillRect(e.x - bw / 2 + 1, e.y - e.radius - 11, (bw - 2) * Math.max(0, e.hp / e.maxHp), 3);
      if (e.kind === 'rival' && e.name) {
        ctx.font = '700 9px "Silkscreen", monospace';
        ctx.textAlign = 'center';
        const rTxt = `RIVAL ${e.name.toUpperCase()}`;
        ctx.fillStyle = '#090b12';
        ctx.fillText(rTxt, e.x + 1, e.y - e.radius - 15);
        ctx.fillStyle = '#ffd166';
        ctx.fillText(rTxt, e.x, e.y - e.radius - 16);
      }
    } else if (game.mode === 'survival') {
      const bw = 54;
      ctx.fillStyle = 'rgba(0,0,0,0.75)';
      ctx.fillRect(e.x - bw / 2, e.y - e.radius - 15, bw, 6);
      ctx.fillStyle = e.color || '#e63946';
      ctx.fillRect(e.x - bw / 2 + 1, e.y - e.radius - 14, (bw - 2) * Math.max(0, e.hp / e.maxHp), 4);
      if (e.name) {
        ctx.font = '700 9px "Silkscreen", monospace';
        ctx.textAlign = 'center';
        const bTxt = `💀 ${e.name.split(' ')[0].toUpperCase()}`;
        ctx.fillStyle = '#090b12';
        ctx.fillText(bTxt, e.x + 1, e.y - e.radius - 18);
        ctx.fillStyle = e.color || '#ffd166';
        ctx.fillText(bTxt, e.x, e.y - e.radius - 19);
      }
    }
  }

  function renderProjectiles(ctx) {
    for (const pr of game.projectiles) {
      const isEnemy = pr.team === 'enemy';
      ctx.save();
      ctx.translate(pr.x, pr.y);
      if (pr.kind === 'fire_wave') {
        // Wide expanding crescent Fire Wave (Ally = Orange-Gold, Enemy = Crimson-Scarlet)
        ctx.rotate(pr.angle);
        const r = pr.radius || 34;
        ctx.strokeStyle = isEnemy ? '#d90429' : '#ff6b35';
        ctx.lineWidth = 14;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(-r * 0.35, 0, r, -0.95, 0.95);
        ctx.stroke();
        ctx.strokeStyle = isEnemy ? '#ff4d6d' : '#ffd166';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(-r * 0.35, 0, r * 0.95, -0.82, 0.82);
        ctx.stroke();
        ctx.strokeStyle = isEnemy ? '#ffd6e0' : '#ffffff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(-r * 0.35, 0, r * 0.92, -0.6, 0.6);
        ctx.stroke();
        if (Math.random() < 0.6) spawnParticles(pr.x, pr.y, isEnemy ? '#ff3b5c' : '#ff6b35', 1);
      } else if (pr.kind === 'hydro_counter') {
        // Surging Tidal Riposte Counter Wave (Ally = Aqua-Cyan, Enemy = Crimson-Rimmed)
        ctx.rotate(pr.angle);
        const r = pr.radius || 26;
        ctx.strokeStyle = isEnemy ? '#ff2a55' : '#48cae4';
        ctx.lineWidth = isEnemy ? 14 : 12;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(-r * 0.3, 0, r * 1.15, -1.0, 1.0);
        ctx.stroke();
        ctx.strokeStyle = isEnemy ? '#ff8fa3' : '#ffffff';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(-r * 0.3, 0, r * 1.08, -0.75, 0.75);
        ctx.stroke();
        if (Math.random() < 0.65) spawnParticles(pr.x, pr.y, isEnemy ? '#ff4d6d' : '#90e0ef', 1);
      } else if (pr.kind === 'flechette') {
        // Armored twin flechette (Ally = Cyan-Chrome, Enemy = Crimson)
        ctx.rotate(pr.angle);
        ctx.fillStyle = isEnemy ? '#ff2a55' : '#4cc9f0';
        ctx.beginPath();
        ctx.moveTo(12, 0);
        ctx.lineTo(-8, -4.5);
        ctx.lineTo(-4, 0);
        ctx.lineTo(-8, 4.5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = isEnemy ? '#ffd6e0' : '#ffffff';
        ctx.fillRect(-4, -1.5, 12, 3);
      } else if (pr.kind === 'lance') {
        // Piercing Elementball
        const r = pr.radius || 12;
        ctx.fillStyle = isEnemy ? '#ff2a55' : (pr.color || '#ff6b35');
        ctx.globalAlpha = 0.35;
        ctx.beginPath(); ctx.arc(0, 0, r + 5, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = isEnemy ? '#ff3b5c' : (pr.color || '#ff6b35');
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = pr.coreColor || '#ffffff';
        ctx.beginPath(); ctx.arc(-2, -2, r * 0.48, 0, Math.PI * 2); ctx.fill();
        if (Math.random() < 0.45) {
          spawnParticles(pr.x, pr.y, isEnemy ? '#ff3b5c' : (pr.color || '#ff6b35'), 1);
        }
      } else if (pr.kind === 'chakram') {
        ctx.rotate(pr.spin || 0);
        ctx.strokeStyle = isEnemy ? '#ff3b5c' : '#c77dff';
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-13, -2, 26, 4);
        ctx.fillRect(-2, -13, 4, 26);
      } else {
        if (isEnemy) {
          // Bold crimson danger outline on all enemy bolts & enemy Aqua Bolts!
          ctx.fillStyle = 'rgba(255, 42, 85, 0.35)';
          ctx.beginPath(); ctx.arc(0, 0, pr.radius + 4, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = pr.kind === 'aqua_bolt' ? '#ff3b5c' : '#ff4d6d';
          ctx.beginPath(); ctx.arc(0, 0, pr.radius, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#ff2a55';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = pr.kind === 'aqua_bolt' ? '#ffd6e0' : '#ffffff';
          ctx.beginPath(); ctx.arc(0, 0, pr.radius * 0.45, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.fillStyle = pr.color;
          ctx.beginPath(); ctx.arc(0, 0, pr.radius, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(0, 0, pr.radius * 0.45, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  function renderEffects(ctx) {
    for (const ef of game.effects) {
      const t = 1 - Math.max(0, ef.life / ef.maxLife);
      const isEnemy = ef.team === 'enemy';
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t);
      if (ef.type === 'slash') {
        ctx.lineCap = 'round';
        if (isEnemy) {
          ctx.strokeStyle = '#ff2a55';
          ctx.lineWidth = 13 * (1 - t * 0.5);
          ctx.beginPath();
          ctx.arc(ef.x, ef.y, ef.radius * (0.72 + t * 0.2), ef.angle - ef.arcHalf, ef.angle + ef.arcHalf);
          ctx.stroke();
        }
        ctx.strokeStyle = isEnemy ? '#ff8fa3' : ef.color;
        ctx.lineWidth = (isEnemy ? 6 : 9) * (1 - t * 0.5);
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, ef.radius * (0.72 + t * 0.2), ef.angle - ef.arcHalf, ef.angle + ef.arcHalf);
        ctx.stroke();
      } else if (ef.type === 'ring') {
        const r = ef.radius + (ef.maxRadius - ef.radius) * t;
        ctx.strokeStyle = isEnemy ? '#ff3b5c' : ef.color;
        ctx.lineWidth = (isEnemy ? 4.5 : 4) * (1 - t * 0.6);
        ctx.beginPath(); ctx.arc(ef.x, ef.y, r, 0, Math.PI * 2); ctx.stroke();
      } else if (ef.type === 'beam') {
        ctx.strokeStyle = isEnemy ? '#ff3b5c' : ef.color;
        ctx.lineWidth = ef.width * (1 - t);
        ctx.beginPath(); ctx.moveTo(ef.x1, ef.y1); ctx.lineTo(ef.x2, ef.y2); ctx.stroke();
      }
      ctx.restore();
    }
  }

  function renderParticles(ctx) {
    for (const pt of game.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.round(pt.x - pt.size / 2), Math.round(pt.y - pt.size / 2), pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
  }

  function renderFloatTexts(ctx) {
    ctx.textAlign = 'center';
    for (const ft of game.floatTexts) {
      ctx.globalAlpha = Math.min(1, ft.life / 0.35);
      const sz = Math.max(10, Math.round(ft.size * 0.88));
      ctx.font = `700 ${sz}px "Silkscreen", monospace`;
      ctx.fillStyle = '#090b12';
      ctx.fillText(ft.text, Math.round(ft.x) + 2, Math.round(ft.y) + 2);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
    }
    ctx.globalAlpha = 1;
  }

  function renderCompassHints(ctx, W, H) {
    // Point subtly to an active Supply Drop OR nearest unclaimed Beacon
    const p = game.player;
    let target = null, label = '', col = '#ffd166';
    if (game.world.supplyDrop && !game.world.supplyDrop.opened) {
      target = game.world.supplyDrop;
      label = '📦 DROP';
      col = '#4cc9f0';
    } else {
      let bestD = Infinity;
      for (const b of game.world.beacons) {
        if (b.claimed) continue;
        const d = Math.hypot(b.x - p.x, b.y - p.y);
        if (d < bestD) { bestD = d; target = b; label = `🚩 ${b.name.split(' ')[0]}`; col = b.color; }
      }
    }
    if (!target) return;
    const dx = target.x - game.camX;
    const dy = target.y - game.camY;
    if (Math.abs(dx) < W / 2 - 40 && Math.abs(dy) < H / 2 - 40) return;

    const ang = Math.atan2(dy, dx);
    const padX = W / 2 - 58;
    const padY = H / 2 - 68;
    const px = W / 2 + Math.cos(ang) * Math.min(padX, Math.abs(padY / (Math.sin(ang) || 0.001)));
    const py = H / 2 + Math.sin(ang) * Math.min(padY, Math.abs(padX / (Math.cos(ang) || 0.001)));

    ctx.save();
    ctx.translate(px, py);
    ctx.fillStyle = 'rgba(18, 21, 31, 0.85)';
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.rotate(ang);
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-5, -6); ctx.lineTo(-5, 6); ctx.closePath(); ctx.fill();
    ctx.restore();

    ctx.font = '700 9px "Silkscreen", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#090b12';
    ctx.fillText(label, px + 1, py + 30);
    ctx.fillStyle = col;
    ctx.fillText(label, px, py + 29);
  }

  // Expose public actions on game object
  game.init = init;
  game.startFrontier = startFrontier;
  game.startQuickClash = startQuickClash;
  game.startSurvival = startSurvival;
  game.startDuel = startDuel;
  game.returnToCamp = returnToCamp;
  game.returnToTitleAndSave = returnToTitleAndSave;
  game.switchProfile = switchProfile;
  game.createProfile = createProfile;
  game.setActiveClass = setActiveClass;
  game.duplicateProfile = duplicateProfile;
  game.renameProfile = renameProfile;
  game.deleteProfile = deleteProfile;
  game.importProfile = importProfile;
  game.handleInteract = handleInteract;
  game.enterSectorArena = enterSectorArena;
  game.leaveSectorArena = leaveSectorArena;
  game.enterCurrentArea = enterCurrentArea;
  game.exitCurrentArea = exitCurrentArea;
  game.damageEnemy = damageEnemy;
  game.grantResources = grantResources;
  game.grantXp = grantXp;
  game.triggerPassiveHarvestCycle = triggerPassiveHarvestCycle;
  game.spawnLootBurst = spawnLootBurst;
  game.spawnParticles = spawnParticles;
  game.addFloatText = addFloatText;
  game.addShake = addShake;
  game.showBanner = showBanner;
  game.openSupplyDrop = openSupplyDrop;
  game.onPlayerKO = onPlayerKO;
  game.syncActiveSector = syncActiveSector;
  game.checkAchievements = checkAchievements;

  return game;
})();

window.addEventListener('DOMContentLoaded', () => {
  if (window.EC && EC.Game) EC.Game.init();
});
