// EMBERCREST — Player Combat System, Skills, Turrets, Effects & Loot
window.EC = window.EC || {};

EC.Entities = (function () {

  function computePlayerStats(save) {
    const forgeLv = save.buildings.forge || 1;
    const tacticsLv = save.buildings.tactics || 0;
    const condenserLv = save.buildings.condenser || 0;
    const shrineLv = save.buildings.shrine || 1;
    const cls = EC.getClassDef(save.classId);
    const cb = cls.bonus || {};

    const lv = save.level || 1;
    let maxHp = 135 + (lv - 1) * 14 + [0, 25, 55, 90, 135][tacticsLv] + (cb.maxHp || 0);
    let attack = 22 + (lv - 1) * 2.5;
    attack *= [1, 1, 1.18, 1.36, 1.58][forgeLv];
    if (cb.atkMult) attack *= (1 + cb.atkMult);
    let speed = 198 * (1 + [0, 0.05, 0.10, 0.15, 0.20][tacticsLv] + (cb.speedMult || 0));
    let critChance = 0.10 + (forgeLv >= 4 ? 0.12 : 0) + (cb.critChance || 0);
    let cdr = cb.cdr || 0;
    let atkSpeed = 1.0 + (cb.atkSpeed || 0);
    let skillDmg = 1.0;
    let dmgReduce = cb.dmgReduce || 0;
    let dashCdMult = 1.0 + (cb.dashCdMult || 0);
    let counterMult = 1.8 + [0, 0, 0.2, 0.4, 0.65][tacticsLv];
    let surgeGain = 1.0 + [0, 0.12, 0.24, 0.36, 0.50][condenserLv] + (cb.surgeGain || 0);
    let overdriveDur = 6.0;
    let resourceMult = 1.0 + (cb.resourceMult || 0);
    let pickupRadius = 72 * (1 + (cb.pickupRadius || 0));
    let comboHeal = cb.comboHeal || 0;
    let killHeal = cb.killHeal || 0;
    let dodgeZap = false;

    const synergy = shrineLv >= 3 ? 1.1 : 1.0;
    for (const rid of save.equippedRelics) {
      const r = EC.RELICS.find(x => x.id === rid);
      if (!r) continue;
      const b = r.bonus;
      if (b.speedMult) speed *= (1 + b.speedMult * synergy);
      if (b.dashCdMult) dashCdMult *= (1 + b.dashCdMult);
      if (b.comboHeal) comboHeal += Math.round(b.comboHeal * synergy);
      if (b.killHeal) killHeal += Math.round(b.killHeal * synergy);
      if (b.cdr) cdr += b.cdr * synergy;
      if (b.atkSpeed) atkSpeed += b.atkSpeed * synergy;
      if (b.skillDmg) skillDmg += b.skillDmg * synergy;
      if (b.dodgeZap) dodgeZap = true;
      if (b.maxHp) maxHp += Math.round(b.maxHp * synergy);
      if (b.dmgReduce) dmgReduce += b.dmgReduce * synergy;
      if (b.resourceMult) resourceMult += b.resourceMult * synergy;
      if (b.pickupRadius) pickupRadius *= (1 + b.pickupRadius);
      if (b.surgeGain) surgeGain += b.surgeGain * synergy;
      if (b.overdriveDur) overdriveDur *= (1 + b.overdriveDur * synergy);
      if (b.allDmg) attack *= (1 + b.allDmg * synergy);
      if (b.critChance) critChance += b.critChance * synergy;
    }

    return {
      maxHp: Math.round(maxHp),
      attack: Math.round(attack),
      speed: Math.round(speed),
      critChance: Math.min(0.65, critChance),
      cdr: Math.min(0.45, cdr),
      atkSpeed,
      skillDmg,
      dmgReduce: Math.min(0.45, dmgReduce),
      dashCd: Math.max(0.75, 1.35 * dashCdMult),
      counterMult,
      surgeGain,
      overdriveDur,
      resourceMult,
      pickupRadius,
      comboHeal,
      killHeal,
      dodgeZap
    };
  }

  function createPlayer(x, y, save) {
    const stats = computePlayerStats(save);
    return {
      classId: (save && save.classId && EC.CLASSES[save.classId]) ? save.classId : 'fire',
      x, y,
      vx: 0, vy: 0,
      radius: 13,
      aimAngle: 0,
      facing: 1,
      hp: stats.maxHp,
      maxHp: stats.maxHp,
      shield: 0,
      shieldTimer: 0,
      parryWindow: 0,
      surge: 0,
      overdriveTimer: 0,
      // Combo state
      comboStep: 0,
      comboResetTimer: 0,
      atkCd: 0,
      empoweredCounter: false,
      // Dash & Perfect Dodge
      dashCd: 0,
      dashTimer: 0,
      dashVx: 0,
      dashVy: 0,
      invulnTimer: 0,
      dodgeTriggeredThisDash: false,
      // Skill cooldowns
      cdQ: 0,
      cdE: 0,
      // Visual state
      walkPhase: 0,
      hitFlash: 0,
      afterimages: [],
      stats
    };
  }

  function refreshPlayerStats(player, save, healPct = 0) {
    const oldMax = player.maxHp;
    const stats = computePlayerStats(save);
    player.stats = stats;
    player.maxHp = stats.maxHp;
    if (stats.maxHp > oldMax) {
      player.hp += (stats.maxHp - oldMax);
    }
    if (healPct > 0) {
      player.hp = Math.min(player.maxHp, player.hp + player.maxHp * healPct);
    }
    player.hp = Math.min(player.maxHp, player.hp);
  }

  function moveWithCollision(ent, dx, dy, world) {
    const r = ent.radius || 12;
    const check = (nx, ny) => {
      return (
        !world.isSolidAt(nx - r, ny - r) &&
        !world.isSolidAt(nx + r, ny - r) &&
        !world.isSolidAt(nx - r, ny + r) &&
        !world.isSolidAt(nx + r, ny + r)
      );
    };
    if (check(ent.x + dx, ent.y)) ent.x += dx;
    if (check(ent.x, ent.y + dy)) ent.y += dy;
    // Clamp inside world bounds
    const maxW = world.width * EC.TILE_SIZE - r - 4;
    const maxH = world.height * EC.TILE_SIZE - r - 4;
    ent.x = Math.max(r + 4, Math.min(maxW, ent.x));
    ent.y = Math.max(r + 4, Math.min(maxH, ent.y));
  }

  function performPrimaryAttack(game) {
    const p = game.player;
    if (p.atkCd > 0 || p.dashTimer > 0) return false;

    const overdrive = p.overdriveTimer > 0;
    const speedMult = p.stats.atkSpeed * (overdrive ? 1.35 : 1.0);

    p.comboStep = (p.comboResetTimer > 0) ? ((p.comboStep % 3) + 1) : 1;
    p.comboResetTimer = 0.95;

    const isThird = p.comboStep === 3;
    const isCounter = p.empoweredCounter;
    p.empoweredCounter = false;

    p.atkCd = (isThird ? 0.34 : 0.22) / speedMult;

    const angle = p.aimAngle;
    p.facing = Math.cos(angle) >= 0 ? 1 : -1;
    const cid = p.classId || 'fire';

    // WATER (Flexibility): Aimed ranged Aqua Bolts (3rd shot fires a piercing Tidal Wave that slows!)
    if (cid === 'water') {
      p.atkCd = (isThird ? 0.32 : 0.23) / speedMult;
      let boltDmg = p.stats.attack * (isThird ? 1.42 : 0.96);
      if (isCounter) boltDmg *= p.stats.counterMult;
      if (overdrive) boltDmg *= 1.2;
      const crit = isCounter || Math.random() < p.stats.critChance;
      EC.Audio.play(isThird ? 'lance' : 'turret_shot');
      game.projectiles.push({
        team: 'player',
        kind: 'aqua_bolt',
        x: p.x + Math.cos(angle) * 18,
        y: p.y + Math.sin(angle) * 18,
        vx: Math.cos(angle) * (isThird ? 540 : 490),
        vy: Math.sin(angle) * (isThird ? 540 : 490),
        angle,
        radius: isThird ? 14 : 9,
        damage: Math.round(boltDmg * (crit ? 1.4 : 1.0)),
        crit,
        pierce: isThird || isCounter ? 4 : 1,
        slows: isThird || isCounter,
        hitIds: new Set(),
        color: isCounter ? '#ffd166' : (isThird ? '#90e0ef' : '#48cae4'),
        life: 0.62
      });
      // Allow close-range harvesting & crate breaking smoothly for Water too
      for (const n of game.world.resourceNodes) {
        if (n.respawnTimer > 0) continue;
        if (Math.hypot(n.x - p.x, n.y - p.y) <= 84) {
          n.hp -= 1; n.hitFlash = 0.14; n.shake = 0.18;
          EC.Audio.play('harvest');
          game.spawnParticles(n.x, n.y, '#48cae4', 6);
          if (n.hp <= 0) {
            n.respawnTimer = 42;
            game.spawnLootBurst(n.x, n.y, n.kind, Math.round(n.yieldAmt * p.stats.resourceMult));
          }
        }
      }
      if (game.world.supplyDrop && !game.world.supplyDrop.opened && Math.hypot(game.world.supplyDrop.x - p.x, game.world.supplyDrop.y - p.y) <= 88) {
        game.world.supplyDrop.hp -= 1; game.world.supplyDrop.hitFlash = 0.14;
        if (game.world.supplyDrop.hp <= 0) game.openSupplyDrop(game.world.supplyDrop, 'player');
      }
      if (game.quickClash && game.quickClash.crates) {
        for (const cr of game.quickClash.crates) {
          if (!cr.opened && Math.hypot(cr.x - p.x, cr.y - p.y) <= 88) {
            cr.hp -= 1; cr.hitFlash = 0.12;
            if (cr.hp <= 0) EC.QuickClash.claimCrate(game, cr, 'player');
          }
        }
      }
      return true;
    }

    // Class-tuned melee profiles (Fire / Earth / Wood / Iron)
    const lunge = isCounter ? 24 : (isThird ? 18 : (cid === 'wood' ? 13 : 9));
    moveWithCollision(p, Math.cos(angle) * lunge, Math.sin(angle) * lunge, game.world);

    let reach = isCounter ? 86 : (isThird ? 78 : 64);
    let arcHalf = isThird ? 1.35 : 1.05;
    let knockMult = 1.0;
    let extraStun = 0;
    let slashCol = isCounter ? '#ffd166' : (overdrive ? '#ff6b35' : (isThird ? '#ff9f1c' : '#ffd166'));

    if (cid === 'earth') {
      reach += 16;
      arcHalf += 0.35;
      knockMult = 1.45;
      extraStun = isThird ? 0.32 : 0.08;
      slashCol = isCounter ? '#ffd166' : (isThird ? '#c77dff' : '#e0aaff');
    } else if (cid === 'wood') {
      slashCol = isCounter ? '#ffd166' : (isThird ? '#52b788' : '#b7e4c7');
    } else if (cid === 'iron') {
      reach += 22;
      arcHalf = isThird ? 1.05 : 0.78;
      slashCol = isCounter ? '#ffd166' : (isThird ? '#4cc9f0' : '#f8f9fa');
    }

    let baseDmg = p.stats.attack * (isThird ? 1.48 : (p.comboStep === 2 ? 1.1 : 1.0));
    if (isCounter) baseDmg *= p.stats.counterMult;
    if (overdrive) baseDmg *= 1.25;

    EC.Audio.play('slash', isCounter ? 3 : p.comboStep);

    // Visual slash arc
    game.effects.push({
      type: 'slash',
      x: p.x + Math.cos(angle) * 14,
      y: p.y + Math.sin(angle) * 14,
      angle,
      radius: reach,
      arcHalf,
      color: slashCol,
      life: 0.16,
      maxLife: 0.16,
      flip: p.comboStep === 2
    });

    // Hit enemies
    let hitAny = false;
    for (const e of game.enemies) {
      if (e.dead) continue;
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d > reach + e.radius) continue;
      let diff = Math.atan2(dy, dx) - angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) <= arcHalf || d < 26) {
        hitAny = true;
        const crit = isCounter || Math.random() < p.stats.critChance;
        const dmg = Math.round(baseDmg * (crit ? 1.45 : 1.0));
        game.damageEnemy(e, dmg, {
          crit,
          knockX: Math.cos(angle) * (isThird || isCounter ? 260 : 120) * knockMult,
          knockY: Math.sin(angle) * (isThird || isCounter ? 260 : 120) * knockMult,
          stun: (isCounter ? 0.65 : (isThird ? 0.18 : 0)) + extraStun,
          label: isCounter ? 'COUNTER!' : null
        });
      }
    }

    // Hit enemy turrets
    for (const t of game.turrets) {
      if (t.team !== 'enemy' || t.life <= 0) continue;
      const d = Math.hypot(t.x - p.x, t.y - p.y);
      if (d <= reach + 16) {
        t.hp -= Math.round(baseDmg);
        t.hitFlash = 0.12;
        hitAny = true;
        game.spawnParticles(t.x, t.y, '#ff9f1c', 5);
        if (t.hp <= 0) {
          t.life = 0;
          game.addFloatText(t.x, t.y - 12, 'TURRET DOWN!', '#ffd166');
        }
      }
    }

    // Hit resource nodes (fast 2-hit harvest!)
    for (const n of game.world.resourceNodes) {
      if (n.respawnTimer > 0) continue;
      const d = Math.hypot(n.x - p.x, n.y - p.y);
      if (d <= reach + 20) {
        n.hp -= 1;
        n.hitFlash = 0.14;
        n.shake = 0.18;
        EC.Audio.play('harvest');
        const col = n.kind === 'wood' ? '#52b788' : (n.kind === 'iron' ? '#adb5bd' : '#4cc9f0');
        game.spawnParticles(n.x, n.y, col, 6);
        if (n.hp <= 0) {
          n.respawnTimer = 42;
          const amt = Math.round(n.yieldAmt * p.stats.resourceMult);
          game.spawnLootBurst(n.x, n.y, n.kind, amt);
        }
      }
    }

    // Hit Quick Clash Aether Crates / Frontier Supply Drops
    if (game.world.supplyDrop && !game.world.supplyDrop.opened) {
      const sd = game.world.supplyDrop;
      if (Math.hypot(sd.x - p.x, sd.y - p.y) <= reach + 24) {
        sd.hp -= 1;
        sd.hitFlash = 0.14;
        EC.Audio.play('harvest');
        game.spawnParticles(sd.x, sd.y, '#4cc9f0', 8);
        if (sd.hp <= 0) game.openSupplyDrop(sd, 'player');
      }
    }
    if (game.quickClash && game.quickClash.crates) {
      for (const cr of game.quickClash.crates) {
        if (cr.opened) continue;
        if (Math.hypot(cr.x - p.x, cr.y - p.y) <= reach + 22) {
          cr.hp -= 1;
          cr.hitFlash = 0.12;
          EC.Audio.play('harvest');
          game.spawnParticles(cr.x, cr.y, '#4cc9f0', 7);
          if (cr.hp <= 0) EC.QuickClash.claimCrate(game, cr, 'player');
        }
      }
    }

    if (hitAny) {
      if (isCounter || isThird) {
        game.hitstop = isCounter ? 0.055 : 0.036;
        game.addShake(isCounter ? 7 : 4.5);
      }
      if (isThird && p.stats.comboHeal > 0) {
        p.hp = Math.min(p.maxHp, p.hp + p.stats.comboHeal);
        game.addFloatText(p.x, p.y - 26, `+${p.stats.comboHeal}`, '#52b788');
      }
      addSurge(p, (isThird ? 11 : 6) * (isCounter ? 1.5 : 1));
    }

    return true;
  }

  function performDash(game, moveX, moveY) {
    const p = game.player;
    if (p.dashCd > 0 || p.dashTimer > 0) return false;
    const overdrive = p.overdriveTimer > 0;
    const cid = p.classId || 'fire';
    const ekit = EC.getElementKit(cid);
    const angle = (moveX !== 0 || moveY !== 0) ? Math.atan2(moveY, moveX) : p.aimAngle;
    const dashSpeed = cid === 'water' ? 625 : 560;
    p.dashTimer = 0.18;
    p.invulnTimer = 0.26;
    p.dodgeTriggeredThisDash = false;
    p.dashVx = Math.cos(angle) * dashSpeed;
    p.dashVy = Math.sin(angle) * dashSpeed;
    p.dashCd = p.stats.dashCd * (overdrive ? 0.65 : 1.0);
    p.facing = Math.cos(angle) >= 0 ? 1 : -1;
    EC.Audio.play('dash');
    game.spawnParticles(p.x, p.y, ekit.dashColor, 9);
    game.effects.push({
      type: 'ring', x: p.x, y: p.y,
      radius: 8, maxRadius: 32, color: ekit.dashColor,
      life: 0.2, maxLife: 0.2
    });
    // Elemental Dash signature touch
    if (cid === 'fire' || cid === 'earth') {
      const blastRad = cid === 'earth' ? 78 : 66;
      for (const e of game.enemies) {
        if (e.dead) continue;
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if (d <= blastRad + e.radius) {
          const ang = Math.atan2(e.y - p.y, e.x - p.x);
          game.damageEnemy(e, Math.round(p.stats.attack * 0.45), {
            knockX: Math.cos(ang) * (cid === 'earth' ? 220 : 90),
            knockY: Math.sin(ang) * (cid === 'earth' ? 220 : 90),
            stun: cid === 'earth' ? 0.35 : 0
          });
        }
      }
    }
    return true;
  }

  function triggerPerfectDodge(game) {
    const p = game.player;
    if (p.dodgeTriggeredThisDash) return;
    p.dodgeTriggeredThisDash = true;
    p.empoweredCounter = true;
    p.cdQ = Math.max(0, p.cdQ - 2.5);
    p.cdE = Math.max(0, p.cdE - 2.5);
    addSurge(p, 22);
    game.hitstop = 0.065;
    game.addShake(6);
    EC.Audio.play('perfect_dodge');
    game.save.stats.perfectDodges = (game.save.stats.perfectDodges || 0) + 1;
    if (game.quickClash) game.quickClash.perfectDodges++;
    if (game.survival) game.survival.perfectDodges++;
    if (game.duel) game.duel.perfectDodges++;

    const cid = p.classId || 'fire';
    const ekit = EC.getElementKit(cid);
    if (cid === 'wood') {
      p.hp = Math.min(p.maxHp, p.hp + 8);
    }

    game.effects.push({
      type: 'ring',
      x: p.x, y: p.y,
      radius: 14, maxRadius: 72,
      color: ekit.dashColor,
      life: 0.32, maxLife: 0.32
    });
    game.addFloatText(p.x, p.y - 34, `${ekit.ballIcon} PERFECT DODGE!`, ekit.dashColor, 15);

    // Storm Prism Relic bonus lightning zap!
    if (p.stats.dodgeZap) {
      let nearest = null, bestD = 220;
      for (const e of game.enemies) {
        if (e.dead) continue;
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if (d < bestD) { bestD = d; nearest = e; }
      }
      if (nearest) {
        game.effects.push({
          type: 'beam', x1: p.x, y1: p.y, x2: nearest.x, y2: nearest.y,
          color: '#4cc9f0', width: 5, life: 0.2, maxLife: 0.2
        });
        game.damageEnemy(nearest, Math.round(p.stats.attack * 1.4), { crit: true, stun: 0.45, label: 'STORM ZAP!' });
      }
    }
    game.checkAchievements();
  }

  function performSkillQ(game) {
    const p = game.player;
    if (p.cdQ > 0) return false;
    const skillId = game.save.equippedSkills.q || 'lance';
    const def = EC.SKILLS[skillId];
    const overdrive = p.overdriveTimer > 0;
    p.cdQ = def.cooldown * (1 - p.stats.cdr) * (overdrive ? 0.65 : 1.0);
    const angle = p.aimAngle;
    p.facing = Math.cos(angle) >= 0 ? 1 : -1;
    const dmgScale = p.stats.skillDmg * (overdrive ? 1.25 : 1.0);

    if (skillId === 'lance') {
      const cid = p.classId || 'fire';
      const ekit = EC.getElementKit(cid);
      const speed = cid === 'iron' ? 660 : (cid === 'earth' ? 510 : 580);
      const rad = cid === 'earth' ? 15 : 13;
      const dmgMult = cid === 'fire' ? 1.78 : (cid === 'iron' ? 1.72 : 1.65);
      EC.Audio.play('lance');
      game.projectiles.push({
        team: 'player',
        kind: 'lance',
        element: cid,
        x: p.x + Math.cos(angle) * 18,
        y: p.y + Math.sin(angle) * 18,
        startX: p.x,
        startY: p.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        angle,
        radius: rad,
        damage: Math.round(p.stats.attack * dmgMult * dmgScale),
        pierce: 6,
        hitIds: new Set(),
        color: ekit.ballColor,
        coreColor: ekit.ballCore,
        life: 0.68
      });
      game.spawnParticles(p.x + Math.cos(angle) * 16, p.y + Math.sin(angle) * 16, ekit.ballColor, 6);
      game.addShake(3);
    } else if (skillId === 'slam') {
      EC.Audio.play('slam');
      moveWithCollision(p, Math.cos(angle) * 58, Math.sin(angle) * 58, game.world);
      const rad = 112;
      game.effects.push({
        type: 'ring', x: p.x, y: p.y,
        radius: 18, maxRadius: rad, color: '#ff9f1c',
        life: 0.3, maxLife: 0.3
      });
      game.spawnParticles(p.x, p.y, '#ff9f1c', 16);
      game.addShake(8);
      game.hitstop = 0.04;
      for (const e of game.enemies) {
        if (e.dead) continue;
        const dx = e.x - p.x;
        const dy = e.y - p.y;
        const d = Math.hypot(dx, dy);
        if (d <= rad + e.radius) {
          const ang = Math.atan2(dy, dx);
          e.vulnTimer = Math.max(e.vulnTimer || 0, 3.0);
          game.damageEnemy(e, Math.round(p.stats.attack * 2.1 * dmgScale), {
            crit: true,
            knockX: Math.cos(ang) * 320,
            knockY: Math.sin(ang) * 320,
            stun: 0.55,
            label: 'SHATTER!'
          });
        }
      }
      addSurge(p, 12);
    } else if (skillId === 'chakram') {
      EC.Audio.play('chakram');
      game.projectiles.push({
        team: 'player',
        kind: 'chakram',
        x: p.x + Math.cos(angle) * 16,
        y: p.y + Math.sin(angle) * 16,
        vx: Math.cos(angle) * 440,
        vy: Math.sin(angle) * 440,
        angle,
        spin: 0,
        radius: 13,
        damage: Math.round(p.stats.attack * 1.28 * dmgScale),
        bouncesLeft: 4,
        returning: false,
        lastHitId: null,
        color: '#c77dff',
        life: 2.2
      });
    }
    return true;
  }

  function performSkillE(game) {
    const p = game.player;
    if (p.cdE > 0) return false;
    const skillId = game.save.equippedSkills.e || 'barrier';
    const def = EC.SKILLS[skillId];
    const overdrive = p.overdriveTimer > 0;
    p.cdE = def.cooldown * (1 - p.stats.cdr) * (overdrive ? 0.65 : 1.0);
    const angle = p.aimAngle;
    const dmgScale = p.stats.skillDmg * (overdrive ? 1.25 : 1.0);

    if (skillId === 'barrier') {
      const cid = p.classId || 'fire';
      const ekit = EC.getElementKit(cid);
      EC.Audio.play('barrier');
      const shieldPct = cid === 'earth' ? 0.48 : 0.38;
      p.shield = Math.round(p.maxHp * shieldPct);
      p.shieldTimer = cid === 'earth' ? 3.8 : 3.2;
      p.parryWindow = 0.55;
      if (cid === 'wood') {
        p.hp = Math.min(p.maxHp, p.hp + 8);
      }
      game.effects.push({
        type: 'ring', x: p.x, y: p.y,
        radius: 12, maxRadius: 44, color: ekit.shieldColor,
        life: 0.28, maxLife: 0.28
      });
      game.spawnParticles(p.x, p.y, ekit.shieldColor, 8);
      game.addFloatText(p.x, p.y - 26, `${ekit.shieldIcon} ${ekit.shieldName.toUpperCase()}!`, ekit.shieldColor);
    } else if (skillId === 'turret') {
      EC.Audio.play('turret_deploy');
      // Limit player turrets to 2 active
      const activePlayerTurrets = game.turrets.filter(t => t.team === 'player');
      if (activePlayerTurrets.length >= 2) {
        activePlayerTurrets[0].life = 0;
      }
      const tx = p.x + Math.cos(angle) * 38;
      const ty = p.y + Math.sin(angle) * 38;
      const finalX = game.world.isSolidAt(tx, ty) ? p.x : tx;
      const finalY = game.world.isSolidAt(tx, ty) ? p.y : ty;
      game.turrets.push({
        team: 'player',
        x: finalX,
        y: finalY,
        hp: 90,
        maxHp: 90,
        damage: Math.round(p.stats.attack * 0.62 * dmgScale),
        range: 270,
        fireCd: 0.2,
        fireInterval: 0.44,
        life: 14.0,
        maxLife: 14.0,
        angle: angle,
        hitFlash: 0
      });
      game.spawnParticles(finalX, finalY, '#06d6a0', 10);
      game.addFloatText(finalX, finalY - 22, 'TURRET ONLINE!', '#06d6a0');
    } else if (skillId === 'snare') {
      EC.Audio.play('snare');
      const distThrow = 155;
      let tx = p.x + Math.cos(angle) * distThrow;
      let ty = p.y + Math.sin(angle) * distThrow;
      if (game.world.isSolidAt(tx, ty)) {
        tx = p.x + Math.cos(angle) * 70;
        ty = p.y + Math.sin(angle) * 70;
      }
      game.hazards.push({
        team: 'player',
        kind: 'snare',
        x: tx, y: ty,
        radius: 108,
        life: 3.4,
        maxLife: 3.4,
        tickCd: 0,
        damage: Math.round(p.stats.attack * 0.42 * dmgScale)
      });
      game.effects.push({
        type: 'ring', x: tx, y: ty,
        radius: 108, maxRadius: 20, color: '#b5179e',
        life: 0.32, maxLife: 0.32
      });
    }
    return true;
  }

  function performEmberSurge(game) {
    const p = game.player;
    if (p.surge < 100) return false;
    p.surge = 0;
    p.invulnTimer = Math.max(p.invulnTimer, 0.55);
    p.cdQ = 0;
    p.cdE = 0;

    const cid = p.classId || 'fire';
    EC.Audio.play('surge');
    game.hitstop = 0.075;
    game.addShake(11);

    if (cid === 'water') {
      // WATER (Flexibility): Maelstrom — 360° tidal shockwave + slow + resets Q/E + 4s flow haste
      p.overdriveTimer = Math.max(4.0, p.stats.overdriveDur * 0.65);
      p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.16));
      const rad = 195;
      game.effects.push({ type: 'ring', x: p.x, y: p.y, radius: 16, maxRadius: rad, color: '#48cae4', life: 0.45, maxLife: 0.45 });
      game.effects.push({ type: 'ring', x: p.x, y: p.y, radius: 8, maxRadius: rad * 0.7, color: '#caf0f8', life: 0.34, maxLife: 0.34 });
      game.spawnParticles(p.x, p.y, '#48cae4', 24);
      game.addFloatText(p.x, p.y - 40, '🌊 MAELSTROM! CDs RESET', '#90e0ef', 17);
      const burstDmg = Math.round(p.stats.attack * 2.4 * p.stats.skillDmg);
      for (const e of game.enemies) {
        if (e.dead) continue;
        const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy);
        if (d <= rad + e.radius) {
          const ang = Math.atan2(dy, dx);
          e.slowTimer = Math.max(e.slowTimer, 3.8);
          game.damageEnemy(e, burstDmg, { crit: true, knockX: Math.cos(ang) * 420, knockY: Math.sin(ang) * 420, stun: 0.6, label: 'TIDAL!' });
        }
      }
      return true;
    }

    if (cid === 'earth') {
      // EARTH (Stability): Tectonic Fortress — giant seismic stun slam + 65% Max HP Stone Shield
      p.shield = Math.max(p.shield, Math.round(p.maxHp * 0.65));
      p.shieldTimer = 6.5;
      const rad = 200;
      game.effects.push({ type: 'ring', x: p.x, y: p.y, radius: 20, maxRadius: rad, color: '#c77dff', life: 0.48, maxLife: 0.48 });
      game.spawnParticles(p.x, p.y, '#c77dff', 24);
      game.addFloatText(p.x, p.y - 40, '⛰️ TECTONIC FORTRESS!', '#e0aaff', 17);
      const burstDmg = Math.round(p.stats.attack * 2.7 * p.stats.skillDmg);
      for (const e of game.enemies) {
        if (e.dead) continue;
        const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy);
        if (d <= rad + e.radius) {
          const ang = Math.atan2(dy, dx);
          game.damageEnemy(e, burstDmg, { crit: true, knockX: Math.cos(ang) * 380, knockY: Math.sin(ang) * 380, stun: 1.5, label: 'QUAKE!' });
        }
      }
      return true;
    }

    if (cid === 'wood') {
      // WOOD (Environmental): Briar Tempest — lingering 7s Living Bramble Field (damages/slows foes + heals you)
      p.overdriveTimer = Math.max(4.5, p.stats.overdriveDur * 0.75);
      p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.24));
      const rad = 160;
      game.hazards.push({
        team: 'player',
        kind: 'bramble',
        x: p.x, y: p.y,
        radius: rad,
        life: 7.0,
        maxLife: 7.0,
        tickCd: 0,
        damage: Math.round(p.stats.attack * 0.55 * p.stats.skillDmg)
      });
      game.effects.push({ type: 'ring', x: p.x, y: p.y, radius: 14, maxRadius: rad, color: '#52b788', life: 0.45, maxLife: 0.45 });
      game.spawnParticles(p.x, p.y, '#52b788', 24);
      game.addFloatText(p.x, p.y - 40, '🌿 BRIAR TEMPEST!', '#95d5b2', 17);
      return true;
    }

    if (cid === 'iron') {
      // IRON (Construction): Iron Bastion — deploys 2 Overclocked Battle Turrets + 35% Iron Shield
      p.shield = Math.max(p.shield, Math.round(p.maxHp * 0.35));
      p.shieldTimer = 5.5;
      const perp = p.aimAngle + Math.PI / 2;
      [-46, 46].forEach(offset => {
        const tx = p.x + Math.cos(perp) * offset;
        const ty = p.y + Math.sin(perp) * offset;
        const fx = game.world.isSolidAt(tx, ty) ? p.x : tx;
        const fy = game.world.isSolidAt(tx, ty) ? p.y : ty;
        game.turrets.push({
          team: 'player',
          x: fx, y: fy,
          hp: 130, maxHp: 130,
          damage: Math.round(p.stats.attack * 0.78 * p.stats.skillDmg),
          range: 310,
          fireCd: 0.15,
          fireInterval: 0.34,
          life: 16.0, maxLife: 16.0,
          angle: p.aimAngle,
          hitFlash: 0
        });
        game.spawnParticles(fx, fy, '#06d6a0', 12);
      });
      game.effects.push({ type: 'ring', x: p.x, y: p.y, radius: 14, maxRadius: 135, color: '#adb5bd', life: 0.4, maxLife: 0.4 });
      game.addFloatText(p.x, p.y - 40, '⚙️ IRON BASTION! TWIN TURRETS', '#f8f9fa', 16);
      const burstDmg = Math.round(p.stats.attack * 1.8 * p.stats.skillDmg);
      for (const e of game.enemies) {
        if (e.dead) continue;
        const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy);
        if (d <= 140 + e.radius) {
          const ang = Math.atan2(dy, dx);
          game.damageEnemy(e, burstDmg, { crit: true, knockX: Math.cos(ang) * 320, knockY: Math.sin(ang) * 320, stun: 0.7 });
        }
      }
      return true;
    }

    // FIRE (Damage): Ember Surge — massive fiery nova + 6s Overdrive
    p.overdriveTimer = p.stats.overdriveDur;
    p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.18));
    const rad = 165;
    game.effects.push({
      type: 'ring', x: p.x, y: p.y,
      radius: 16, maxRadius: rad, color: '#ff6b35',
      life: 0.42, maxLife: 0.42
    });
    game.effects.push({
      type: 'ring', x: p.x, y: p.y,
      radius: 8, maxRadius: rad * 0.72, color: '#ffd166',
      life: 0.32, maxLife: 0.32
    });
    game.spawnParticles(p.x, p.y, '#ff6b35', 22);
    game.spawnParticles(p.x, p.y, '#ffd166', 14);
    game.addFloatText(p.x, p.y - 40, '🔥 EMBER SURGE!', '#ff9f1c', 18);

    const burstDmg = Math.round(p.stats.attack * 3.2 * p.stats.skillDmg);
    for (const e of game.enemies) {
      if (e.dead) continue;
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d <= rad + e.radius) {
        const ang = Math.atan2(dy, dx);
        game.damageEnemy(e, burstDmg, {
          crit: true,
          knockX: Math.cos(ang) * 380,
          knockY: Math.sin(ang) * 380,
          stun: 0.9,
          label: 'SURGE!'
        });
      }
    }
    return true;
  }

  function addSurge(player, amount) {
    if (player.overdriveTimer > 0) return;
    player.surge = Math.min(100, player.surge + amount * player.stats.surgeGain);
  }

  function damagePlayer(game, rawAmount, srcX, srcY) {
    const p = game.player;
    // Check Perfect Dodge window!
    if (p.dashTimer > 0 || p.invulnTimer > 0) {
      if (p.dashTimer > 0 && !p.dodgeTriggeredThisDash) {
        triggerPerfectDodge(game);
      }
      return false;
    }

    // Check Barrier Counter-Parry window!
    if (p.parryWindow > 0 && p.shield > 0) {
      const cid = p.classId || 'fire';
      const ekit = EC.getElementKit(cid);
      p.parryWindow = 0;
      p.invulnTimer = 0.4;
      addSurge(p, 24);
      EC.Audio.play('parry');
      game.hitstop = 0.065;
      game.addShake(8);
      game.effects.push({
        type: 'ring', x: p.x, y: p.y,
        radius: 16, maxRadius: 125, color: ekit.shieldColor,
        life: 0.34, maxLife: 0.34
      });
      game.spawnParticles(p.x, p.y, ekit.shieldColor, 14);
      game.addFloatText(p.x, p.y - 34, ekit.parryLabel, ekit.shieldColor, 15);
      const parryMult = (cid === 'fire' || cid === 'iron') ? 2.25 : 2.0;
      const parryStun = cid === 'earth' ? 1.4 : 1.0;
      for (const e of game.enemies) {
        if (e.dead) continue;
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if (d <= 140) {
          const ang = Math.atan2(e.y - p.y, e.x - p.x);
          if (cid === 'water' || cid === 'wood') e.slowTimer = Math.max(e.slowTimer, 2.5);
          game.damageEnemy(e, Math.round(p.stats.attack * parryMult), {
            crit: true,
            knockX: Math.cos(ang) * 330,
            knockY: Math.sin(ang) * 330,
            stun: parryStun
          });
        }
      }
      return false;
    }

    let dmg = Math.max(1, Math.round(rawAmount * (1 - p.stats.dmgReduce)));
    if (p.shield > 0) {
      const absorbed = Math.min(p.shield, dmg);
      p.shield -= absorbed;
      dmg -= absorbed;
      game.spawnParticles(p.x, p.y, '#ffd166', 6);
      if (dmg <= 0) {
        EC.Audio.play('hit');
        game.addFloatText(p.x, p.y - 24, 'BLOCKED', '#ffd166');
        return false;
      }
    }

    p.hp -= dmg;
    p.hitFlash = 0.16;
    p.invulnTimer = 0.28;
    EC.Audio.play('hurt');
    game.addShake(6);
    game.spawnParticles(p.x, p.y, '#e63946', 8);
    game.addFloatText(p.x, p.y - 26, `-${dmg}`, '#ff595e', 14);
    if (srcX !== undefined) {
      const ang = Math.atan2(p.y - srcY, p.x - srcX);
      moveWithCollision(p, Math.cos(ang) * 14, Math.sin(ang) * 14, game.world);
    }

    if (p.hp <= 0) {
      p.hp = 0;
      game.onPlayerKO();
    }
    return true;
  }

  return {
    computePlayerStats,
    createPlayer,
    refreshPlayerStats,
    moveWithCollision,
    performPrimaryAttack,
    performDash,
    triggerPerfectDodge,
    performSkillQ,
    performSkillE,
    performEmberSurge,
    addSurge,
    damagePlayer
  };
})();
