// EMBERCREST — Responsive HUD, Live Minimap, Camp Builder, Loadout, Achievements & Touch Controls
window.EC = window.EC || {};

EC.UI = (function () {
  let gameRef = null;
  let modalOpen = false;
  let activeTab = 'camp';
  let confirmReset = false;
  let minimapCanvas = null;
  let minimapCtx = null;
  let minimapTick = 0;

  // Cached DOM references
  const el = {};

  function $(id) { return document.getElementById(id); }

  function init(game) {
    gameRef = game;

    // Collect key DOM elements
    [
      'titleOverlay', 'titleSaveInfo', 'btnPlayFrontier', 'btnTitleQuickClash',
      'hudLayer', 'hudLevel', 'hudXpFill', 'hudHpText', 'hudHpFill', 'hudShieldFill',
      'resWood', 'resIron', 'resShards', 'hudSector', 'hudPendingBadge',
      'bossBarWrap', 'bossName', 'bossTitle', 'bossHpFill',
      'qcBarWrap', 'qcModeTitle', 'qcTimer', 'qcScoreText', 'qcBarPlayer', 'qcBarRival',
      'bannerBox', 'bannerTitle', 'bannerSub', 'enterAreaBtn', 'interactBtn',
      'btnSkillQ', 'btnSkillE', 'btnSkillDash', 'btnSkillR', 'btnSkillAtk',
      'cdQ', 'cdE', 'cdDash', 'surgeFill', 'surgeText', 'qIcon', 'eIcon', 'qName', 'eName',
      'comboDots', 'btnOpenCamp', 'btnHudQuickClash', 'btnOpenSettings',
      'modalBackdrop', 'modalBody', 'modalTitle', 'btnCloseModal',
      'summaryOverlay', 'summaryContent', 'toastContainer',
      'touchLayer', 'stickBase', 'stickKnob',
      'touchAtk', 'touchDash', 'touchQ', 'touchE', 'touchR', 'touchInteract', 'touchEnterArea'
    ].forEach(id => { el[id] = $(id); });

    minimapCanvas = $('minimapCanvas');
    if (minimapCanvas) {
      minimapCtx = minimapCanvas.getContext('2d');
      minimapCtx.imageSmoothingEnabled = false;
    }

    // Bind Title & HUD buttons
    el.btnPlayFrontier.onclick = () => { EC.Audio.play('ui'); game.startFrontier(); };
    el.btnTitleQuickClash.onclick = () => { EC.Audio.play('ui'); game.startQuickClash(); };
    el.btnOpenCamp.onclick = () => { EC.Audio.play('ui'); openModal('camp'); };
    el.btnHudQuickClash.onclick = () => {
      EC.Audio.play('ui');
      if (game.mode === 'sector_arena') game.leaveSectorArena(false);
      else if (game.mode === 'quickclash') game.returnToCamp();
      else game.startQuickClash();
    };
    el.btnOpenSettings.onclick = () => { EC.Audio.play('ui'); openModal('settings'); };
    el.btnCloseModal.onclick = () => { EC.Audio.play('ui'); closeModal(); };
    el.interactBtn.onclick = () => { EC.Audio.play('ui'); game.handleInteract(); };
    el.enterAreaBtn.onclick = () => {
      if (game.mode === 'frontier') game.enterCurrentArea();
    };

    // Desktop clickable skill bar too
    el.btnSkillQ.onclick = () => EC.Entities.performSkillQ(game);
    el.btnSkillE.onclick = () => EC.Entities.performSkillE(game);
    el.btnSkillDash.onclick = () => EC.Entities.performDash(game, 0, 0);
    el.btnSkillR.onclick = () => EC.Entities.performEmberSurge(game);
    el.btnSkillAtk.onclick = () => EC.Entities.performPrimaryAttack(game);

    // Modal tab buttons
    document.querySelectorAll('.modal-tab').forEach(btn => {
      btn.onclick = () => {
        EC.Audio.play('ui');
        activeTab = btn.dataset.tab;
        confirmReset = false;
        renderModal();
      };
    });

    el.modalBackdrop.addEventListener('click', (e) => {
      if (e.target === el.modalBackdrop) closeModal();
    });

    setupTouchControls(game);
    updateTouchVisibility();
    showTitle(game);
  }

  function showTitle(game) {
    el.titleOverlay.classList.remove('hidden');
    el.hudLayer.classList.add('hidden');
    el.touchLayer.classList.add('hidden');

    const s = game.save;
    if (game.hasExistingSave || s.stats.playTimeSec > 5) {
      el.btnPlayFrontier.textContent = 'CONTINUE FRONTIER';
      el.titleSaveInfo.textContent = `LV ${s.level} • ${s.claimedBeacons.length}/5 BEACONS • ${s.defeatedChampions.length}/5 CHAMPIONS • ${s.discoveredRelics.length}/8 RELICS`;
      el.titleSaveInfo.classList.remove('hidden');
    } else {
      el.btnPlayFrontier.textContent = 'PLAY FRONTIER';
      el.titleSaveInfo.classList.add('hidden');
    }
  }

  function hideTitle() {
    el.titleOverlay.classList.add('hidden');
    el.hudLayer.classList.remove('hidden');
    updateTouchVisibility();
  }

  function hideSummary() {
    el.summaryOverlay.classList.add('hidden');
  }

  function isModalOpen() { return modalOpen; }

  function openModal(tab = 'camp') {
    if (gameRef.mode === 'title') return;
    activeTab = tab;
    confirmReset = false;
    modalOpen = true;
    el.modalBackdrop.classList.remove('hidden');
    renderModal();
  }

  function closeModal() {
    modalOpen = false;
    confirmReset = false;
    el.modalBackdrop.classList.add('hidden');
  }

  function showToast(msg) {
    const div = document.createElement('div');
    div.className = 'toast-item';
    div.textContent = msg;
    el.toastContainer.appendChild(div);
    setTimeout(() => div.classList.add('fade-out'), 3400);
    setTimeout(() => div.remove(), 4000);
  }

  // --- LIVE HUD & MINIMAP UPDATE ---
  function updateHUD(game) {
    if (game.mode === 'title') return;
    const p = game.player;
    const s = game.save;
    if (!p) return;

    // Warden Level & XP
    el.hudLevel.textContent = `LV ${s.level}`;
    const xpNeed = EC.xpForLevel(s.level);
    el.hudXpFill.style.width = `${Math.min(100, (s.xp / xpNeed) * 100)}%`;

    // HP & Shield
    const hpPct = Math.max(0, (p.hp / p.maxHp) * 100);
    el.hudHpFill.style.width = `${hpPct}%`;
    const shieldPct = p.shield > 0 ? Math.min(100, (p.shield / p.maxHp) * 100) : 0;
    el.hudShieldFill.style.width = `${shieldPct}%`;
    el.hudHpText.textContent = p.shield > 0 ? `${Math.ceil(p.hp)} (+${Math.ceil(p.shield)}) / ${p.maxHp}` : `${Math.ceil(p.hp)} / ${p.maxHp}`;

    // Resources
    el.resWood.textContent = s.resources.wood;
    el.resIron.textContent = s.resources.iron;
    el.resShards.textContent = s.resources.shards;

    // Sector & Pending Passive Supply Badge
    const inArena = game.mode === 'quickclash' || game.mode === 'sector_arena';
    if (game.mode === 'quickclash') {
      el.hudSector.textContent = 'QUICK CLASH ARENA';
    } else if (game.mode === 'sector_arena' && game.sectorArena) {
      el.hudSector.textContent = `${game.sectorArena.sector.name} ARENA`;
    } else if (game.activeSectorId && game.activeSectorId !== 'camp') {
      el.hudSector.textContent = `${game.currentSectorName} (STATIC)`;
    } else {
      el.hudSector.textContent = game.currentSectorName;
    }
    el.btnOpenCamp.textContent = inArena ? 'KIT' : 'CAMP';
    el.btnHudQuickClash.textContent = inArena ? 'LEAVE' : 'CLASH';
    el.btnHudQuickClash.title = game.mode === 'sector_arena'
      ? 'Leave Arena & return to Overworld'
      : (game.mode === 'quickclash' ? 'Return to Hearth Camp' : 'Jump into an instant 2-minute clash');
    const pend = s.pendingHarvest.wood + s.pendingHarvest.iron + s.pendingHarvest.shards;
    if (pend > 0 && game.mode === 'frontier') {
      el.hudPendingBadge.classList.remove('hidden');
      el.hudPendingBadge.textContent = `CAMP SUPPLY READY (+${pend})`;
    } else {
      el.hudPendingBadge.classList.add('hidden');
    }

    // Active Boss Bar
    if (game.activeBoss && !game.activeBoss.dead) {
      el.bossBarWrap.classList.remove('hidden');
      el.bossName.textContent = game.activeBoss.name;
      el.bossTitle.textContent = game.activeBoss.phase2 ? `${game.activeBoss.title} • PHASE II` : game.activeBoss.title;
      el.bossHpFill.style.width = `${Math.max(0, (game.activeBoss.hp / game.activeBoss.maxHp) * 100)}%`;
      el.bossHpFill.style.background = game.activeBoss.color;
    } else {
      el.bossBarWrap.classList.add('hidden');
    }

    // Quick Clash OR Isolated Sector Arena Stage Bar
    if (game.mode === 'quickclash' && game.quickClash) {
      const qc = game.quickClash;
      el.qcBarWrap.classList.remove('hidden');
      el.qcModeTitle.textContent = qc.modeName;
      const secs = Math.max(0, Math.ceil(qc.timeLeft));
      const m = Math.floor(secs / 60);
      const ss = String(secs % 60).padStart(2, '0');
      el.qcTimer.textContent = `${m}:${ss}`;

      if (qc.modeId === 'beacon') {
        el.qcScoreText.textContent = `YOU ${Math.round(qc.playerScore)}%  vs  RIVALS ${Math.round(qc.rivalScore)}%`;
        el.qcBarPlayer.style.width = `${qc.playerScore}%`;
        el.qcBarRival.style.width = `${qc.rivalScore}%`;
      } else if (qc.modeId === 'scramble') {
        el.qcScoreText.textContent = `CRATES: YOU ${qc.playerScore}/5  vs  RIVALS ${qc.rivalScore}/5`;
        el.qcBarPlayer.style.width = `${(qc.playerScore / 5) * 100}%`;
        el.qcBarRival.style.width = `${(qc.rivalScore / 5) * 100}%`;
      } else {
        el.qcScoreText.textContent = `ROUND ${qc.round} / ${qc.maxRounds} • KILLS: ${qc.kills}`;
        el.qcBarPlayer.style.width = `${((qc.round - 1) / qc.maxRounds) * 100}%`;
        el.qcBarRival.style.width = '0%';
      }
    } else if (game.mode === 'sector_arena' && game.sectorArena && !game.activeBoss) {
      const sa = game.sectorArena;
      const alive = game.enemies.filter(e => !e.dead).length;
      el.qcBarWrap.classList.remove('hidden');
      el.qcModeTitle.textContent = `${sa.sector.name} ARENA`;
      el.qcTimer.textContent = `STAGE ${sa.stage}/2`;
      el.qcScoreText.textContent = sa.stage === 1
        ? `DEFEAT SECTOR SQUAD • REMAINING: ${alive}`
        : `CHAMPION APPROACHING...`;
      el.qcBarPlayer.style.width = sa.stage === 1 ? `${Math.max(10, 100 - alive * 22)}%` : '100%';
      el.qcBarRival.style.width = '0%';
    } else {
      el.qcBarWrap.classList.add('hidden');
    }

    // Banner overlay
    if (game.banner) {
      el.bannerBox.classList.remove('hidden');
      el.bannerTitle.textContent = game.banner.title;
      el.bannerTitle.style.color = game.banner.color;
      el.bannerSub.textContent = game.banner.subtitle;
      el.bannerBox.style.opacity = Math.min(1, game.banner.life / 0.5);
    } else {
      el.bannerBox.classList.add('hidden');
    }

    // Enter Isolated Arena Button (shown whenever standing in any static sector on the Overworld!)
    if (game.mode === 'frontier' && game.activeSectorId && game.activeSectorId !== 'camp') {
      el.enterAreaBtn.classList.remove('hidden');
      el.enterAreaBtn.classList.remove('engaged');
      el.enterAreaBtn.textContent = `ENTER ${game.currentSectorName} ARENA [F]`;
      if (el.touchEnterArea) {
        el.touchEnterArea.classList.remove('hidden');
        el.touchEnterArea.textContent = `ENTER ${game.currentSectorName.split(' ')[0].toUpperCase()}`;
      }
    } else {
      el.enterAreaBtn.classList.add('hidden');
      if (el.touchEnterArea) el.touchEnterArea.classList.add('hidden');
    }

    // Nearby Interact prompt
    if (game.nearbyInteract && game.mode === 'frontier') {
      el.interactBtn.classList.remove('hidden');
      el.interactBtn.textContent = game.nearbyInteract.label;
      el.touchInteract.classList.remove('hidden');
    } else {
      el.interactBtn.classList.add('hidden');
      el.touchInteract.classList.add('hidden');
    }

    // Action Bar Skills & Cooldowns
    const qSkill = EC.SKILLS[s.equippedSkills.q || 'lance'];
    const eSkill = EC.SKILLS[s.equippedSkills.e || 'barrier'];
    el.qIcon.textContent = qSkill.icon;
    el.eIcon.textContent = eSkill.icon;
    el.qName.textContent = qSkill.name.split(' ')[0];
    el.eName.textContent = eSkill.name.split(' ')[0];

    setCooldownUI(el.cdQ, el.btnSkillQ, p.cdQ);
    setCooldownUI(el.cdE, el.btnSkillE, p.cdE);
    setCooldownUI(el.cdDash, el.btnSkillDash, p.dashCd);

    // Touch button icon sync
    if (el.touchQ) el.touchQ.textContent = p.cdQ > 0 ? p.cdQ.toFixed(1) : qSkill.icon;
    if (el.touchE) el.touchE.textContent = p.cdE > 0 ? p.cdE.toFixed(1) : eSkill.icon;
    if (el.touchDash) el.touchDash.textContent = p.dashCd > 0 ? p.dashCd.toFixed(1) : '💨';

    // Ember Surge Bar
    const surgePct = p.overdriveTimer > 0 ? (p.overdriveTimer / p.stats.overdriveDur) * 100 : p.surge;
    el.surgeFill.style.height = `${Math.min(100, surgePct)}%`;
    el.surgeText.textContent = p.overdriveTimer > 0 ? 'MAX' : `${Math.floor(p.surge)}%`;
    el.btnSkillR.classList.toggle('ready', p.surge >= 100 || p.overdriveTimer > 0);
    if (el.touchR) el.touchR.classList.toggle('ready', p.surge >= 100 || p.overdriveTimer > 0);

    // Combo step pips
    const dots = el.comboDots.children;
    for (let i = 0; i < 3; i++) {
      dots[i].classList.toggle('lit', p.comboResetTimer > 0 && i < p.comboStep);
    }

    // Minimap (update every 3 frames for zero overhead)
    minimapTick++;
    if (minimapTick % 3 === 0) renderMinimap(game);
  }

  function setCooldownUI(cdEl, btnEl, val) {
    if (val > 0.05) {
      cdEl.textContent = val.toFixed(1);
      cdEl.classList.remove('hidden');
      btnEl.classList.add('on-cd');
    } else {
      cdEl.classList.add('hidden');
      btnEl.classList.remove('on-cd');
    }
  }

  function renderMinimap(game) {
    if (!minimapCtx || !game.world) return;
    const ctx = minimapCtx;
    const W = minimapCanvas.width;
    const H = minimapCanvas.height;
    const w = game.world;
    const sx = W / (w.width * EC.TILE_SIZE);
    const sy = H / (w.height * EC.TILE_SIZE);

    ctx.fillStyle = '#181c28';
    ctx.fillRect(0, 0, W, H);

    if (w.mode === 'frontier') {
      // Soft sector tint quadrants
      ctx.fillStyle = 'rgba(82, 183, 136, 0.24)'; ctx.fillRect(0, H * 0.32, W * 0.5, H * 0.30);
      ctx.fillStyle = 'rgba(72, 202, 228, 0.24)'; ctx.fillRect(W * 0.5, H * 0.32, W * 0.5, H * 0.30);
      ctx.fillStyle = 'rgba(157, 78, 221, 0.24)'; ctx.fillRect(0, H * 0.62, W * 0.5, H * 0.38);
      ctx.fillStyle = 'rgba(247, 127, 0, 0.24)'; ctx.fillRect(W * 0.5, H * 0.62, W * 0.5, H * 0.38);
      ctx.fillStyle = 'rgba(230, 57, 70, 0.28)'; ctx.fillRect(W * 0.28, 0, W * 0.44, H * 0.32);

      // Hearth Camp plaza
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(w.campX * sx - 5, w.campY * sy - 5, 10, 10);

      // Beacons
      for (const b of w.beacons) {
        ctx.fillStyle = b.claimed ? '#ffd166' : b.color;
        ctx.beginPath(); ctx.arc(b.x * sx, b.y * sy, 4, 0, Math.PI * 2); ctx.fill();
        if (!b.claimed) {
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1;
          ctx.stroke();
        }
      }

      // Champion Arenas
      for (const a of w.arenas) {
        ctx.strokeStyle = a.defeated ? 'rgba(255,209,102,0.5)' : '#ff4d6d';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(a.x * sx - 4, a.y * sy - 4, 8, 8);
      }

      // Unopened Relic Chests (subtle sparkles)
      for (const c of w.relicChests) {
        if (c.opened) continue;
        ctx.fillStyle = '#90e0ef';
        ctx.fillRect(c.x * sx - 1.5, c.y * sy - 1.5, 3, 3);
      }

      // Active Supply Drop
      if (w.supplyDrop && !w.supplyDrop.opened) {
        ctx.fillStyle = '#4cc9f0';
        ctx.beginPath(); ctx.arc(w.supplyDrop.x * sx, w.supplyDrop.y * sy, 4.5, 0, Math.PI * 2); ctx.fill();
      }
    } else if (w.mode === 'sector_arena' && game.sectorArena) {
      // Isolated Sector Arena radar
      ctx.strokeStyle = game.sectorArena.sector.color;
      ctx.lineWidth = 2;
      ctx.strokeRect(4, 4, W - 8, H - 8);
      ctx.beginPath();
      ctx.arc(w.campX * sx, w.campY * sy, 14, 0, Math.PI * 2);
      ctx.stroke();
    } else if (game.quickClash) {
      // Quick Clash arena radar
      if (game.quickClash.beacon) {
        const b = game.quickClash.beacon;
        ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(b.x * sx, b.y * sy, 10, 0, Math.PI * 2); ctx.stroke();
      }
      for (const cr of (game.quickClash.crates || [])) {
        if (cr.opened) continue;
        ctx.fillStyle = '#4cc9f0';
        ctx.fillRect(cr.x * sx - 3, cr.y * sy - 3, 6, 6);
      }
    }

    // Enemies
    for (const e of game.enemies) {
      if (e.dead) continue;
      ctx.fillStyle = e.isBoss ? '#ffd166' : (e.kind === 'rival' ? '#ff4d6d' : '#e63946');
      const r = e.isBoss ? 4 : 2;
      ctx.fillRect(e.x * sx - r / 2, e.y * sy - r / 2, r, r);
    }

    // Player dot
    if (game.player) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(game.player.x * sx, game.player.y * sy, 3.5, 0, Math.PI * 2); ctx.fill();
    }
  }

  // --- CAMP / LOADOUT / RELICS / MASTERY / SETTINGS MODAL ---
  function renderModal() {
    const g = gameRef;
    const s = g.save;

    document.querySelectorAll('.modal-tab').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === activeTab);
    });

    const titles = {
      camp: 'HEARTH CAMP // BASE BUILDING',
      loadout: 'COMBAT KIT // SKILLS & STATS',
      relics: 'ANCIENT RELIC SHRINE',
      mastery: 'FRONTIER MASTERY',
      settings: 'SETTINGS & SAVE'
    };
    el.modalTitle.textContent = titles[activeTab] || 'Embercrest';

    let html = '';

    if (activeTab === 'camp') {
      const resBar = `<div class="modal-res-strip">
        <span>🪵 Wood: <b>${s.resources.wood}</b></span>
        <span>⚙️ Iron: <b>${s.resources.iron}</b></span>
        <span>💎 Shards: <b>${s.resources.shards}</b></span>
        ${g.mode === 'frontier' ? `<button class="btn-mini" id="btnFastTravelCamp">🔥 Recall to Camp</button>` : ''}
      </div>`;
      html += resBar + '<div class="card-grid">';
      for (const b of Object.values(EC.BUILDINGS)) {
        const lv = s.buildings[b.id] || 0;
        const maxed = lv >= b.maxLevel;
        const nextCost = maxed ? null : b.costs[lv];
        const canAfford = nextCost && s.resources.wood >= nextCost.wood && s.resources.iron >= nextCost.iron && s.resources.shards >= nextCost.shards;
        const currentNote = lv > 0 ? b.levelNotes[lv - 1] : 'Not built yet';
        const nextNote = maxed ? 'MAX LEVEL REACHED ★' : `Next: ${b.levelNotes[lv]}`;
        html += `<div class="game-card ${lv > 0 ? 'built' : ''}">
          <div class="card-head">
            <span class="card-icon">${b.icon}</span>
            <div>
              <div class="card-name">${b.name}</div>
              <div class="card-sub">Level ${lv} / ${b.maxLevel}</div>
            </div>
          </div>
          <p class="card-desc">${b.desc}</p>
          <div class="card-note">${currentNote}</div>
          <div class="card-next">${nextNote}</div>
          ${maxed ? `<button class="btn-card maxed" disabled>★ MAXED</button>` : `
            <div class="cost-row">
              <span class="${s.resources.wood >= nextCost.wood ? 'ok' : 'no'}">🪵 ${nextCost.wood}</span>
              <span class="${s.resources.iron >= nextCost.iron ? 'ok' : 'no'}">⚙️ ${nextCost.iron}</span>
              <span class="${s.resources.shards >= nextCost.shards ? 'ok' : 'no'}">💎 ${nextCost.shards}</span>
            </div>
            <button class="btn-card ${canAfford ? 'can' : ''}" data-upgrade="${b.id}" ${canAfford ? '' : 'disabled'}>
              ${lv === 0 ? 'BUILD STRUCTURE' : `UPGRADE TO LV ${lv + 1}`}
            </button>
          `}
        </div>`;
      }
      html += '</div>';
    } else if (activeTab === 'loadout') {
      const st = EC.Entities.computePlayerStats(s);
      const forgeLv = s.buildings.forge || 1;
      html += `<div class="stats-strip">
        <div><span>Max HP</span><b>${st.maxHp}</b></div>
        <div><span>Attack</span><b>${st.attack}</b></div>
        <div><span>Crit</span><b>${Math.round(st.critChance * 100)}%</b></div>
        <div><span>Speed</span><b>${st.speed}</b></div>
        <div><span>CDR</span><b>${Math.round(st.cdr * 100)}%</b></div>
        <div><span>Counter</span><b>${Math.round(st.counterMult * 100)}%</b></div>
      </div>`;

      ['q', 'e'].forEach(slot => {
        html += `<h3 class="section-heading">${slot === 'q' ? '⚡ Offense Skill [Q]' : '🛡️ Tactical Skill [E]'}</h3><div class="card-grid three">`;
        for (const sk of Object.values(EC.SKILLS).filter(x => x.slot === slot)) {
          const unlocked = forgeLv >= sk.unlockForgeLv;
          const equipped = s.equippedSkills[slot] === sk.id;
          html += `<div class="game-card ${equipped ? 'equipped' : ''} ${unlocked ? '' : 'locked'}">
            <div class="card-head">
              <span class="card-icon">${sk.icon}</span>
              <div>
                <div class="card-name">${sk.name}</div>
                <div class="card-sub">Cooldown ${sk.cooldown}s</div>
              </div>
            </div>
            <p class="card-desc">${sk.desc}</p>
            ${unlocked
              ? `<button class="btn-card ${equipped ? 'maxed' : 'can'}" data-equip-skill="${sk.id}" data-slot="${slot}">${equipped ? '✓ EQUIPPED' : 'EQUIP SKILL'}</button>`
              : `<button class="btn-card" disabled>🔒 Requires Ember Forge Lv ${sk.unlockForgeLv}</button>`}
          </div>`;
        }
        html += '</div>';
      });
    } else if (activeTab === 'relics') {
      const slots = s.buildings.shrine || 1;
      html += `<div class="modal-res-strip">
        <span>Active Relic Slots: <b>${s.equippedRelics.length} / ${slots}</b></span>
        <span>Discovered: <b>${s.discoveredRelics.length} / ${EC.RELICS.length}</b></span>
        <span>Upgrade Relic Shrine in Camp to unlock up to 3 slots!</span>
      </div><div class="card-grid">`;

      for (const r of EC.RELICS) {
        const found = s.discoveredRelics.includes(r.id);
        const equipped = s.equippedRelics.includes(r.id);
        const sec = EC.SECTORS.find(x => x.id === r.sector);
        html += `<div class="game-card ${equipped ? 'equipped' : ''} ${found ? '' : 'locked'}">
          <div class="card-head">
            <span class="card-icon">${found ? r.icon : '❓'}</span>
            <div>
              <div class="card-name">${found ? r.name : 'Undiscovered Relic'}</div>
              <div class="card-sub">${sec ? sec.name : 'Embercrest'}</div>
            </div>
          </div>
          <p class="card-desc">${found ? r.desc : `Hidden inside a golden chest somewhere in ${sec ? sec.name : 'the valley'}.`}</p>
          ${found ? `<button class="btn-card ${equipped ? 'maxed' : 'can'}" data-toggle-relic="${r.id}">${equipped ? '✓ ATTUNED (UNEQUIP)' : 'ATTUNE RELIC'}</button>` : ''}
        </div>`;
      }
      html += '</div>';
    } else if (activeTab === 'mastery') {
      html += `<div class="stats-strip">
        <div><span>Beacons</span><b>${s.claimedBeacons.length} / 5</b></div>
        <div><span>Champions</span><b>${s.defeatedChampions.length} / 5</b></div>
        <div><span>Eliminations</span><b>${s.stats.kills || 0}</b></div>
        <div><span>Perfect Dodges</span><b>${s.stats.perfectDodges || 0}</b></div>
        <div><span>Quick Clashes Won</span><b>${s.stats.quickClashesWon || 0}</b></div>
      </div>`;

      html += `<h3 class="section-heading">👑 Rival Champions</h3><div class="card-grid">`;
      for (const ch of Object.values(EC.CHAMPIONS)) {
        const beaten = s.defeatedChampions.includes(ch.id);
        const sec = EC.SECTORS.find(x => x.id === ch.sector);
        html += `<div class="game-card ${beaten ? 'equipped' : ''}">
          <div class="card-head">
            <span class="card-icon">${beaten ? '🏆' : '⚔️'}</span>
            <div>
              <div class="card-name" style="color:${ch.color}">${ch.name}</div>
              <div class="card-sub">${ch.title} • ${sec.name}</div>
            </div>
          </div>
          <div class="card-note">${beaten ? '✓ DEFEATED — Trophy earned!' : 'Seek their Arena in ' + sec.name}</div>
        </div>`;
      }
      html += `</div><h3 class="section-heading">🏅 Personal Achievements</h3><div class="card-grid">`;
      for (const a of EC.ACHIEVEMENTS) {
        const done = s.achievements.includes(a.id);
        html += `<div class="game-card ${done ? 'equipped' : 'locked'}">
          <div class="card-head">
            <span class="card-icon">${a.icon}</span>
            <div>
              <div class="card-name">${a.name}</div>
              <div class="card-sub">${done ? '✓ UNLOCKED' : 'In Progress'}</div>
            </div>
          </div>
          <p class="card-desc">${a.desc}</p>
          <div class="card-note">Reward: +${a.reward.wood}🪵 +${a.reward.iron}⚙️ +${a.reward.shards}💎</div>
        </div>`;
      }
      html += '</div>';
    } else if (activeTab === 'settings') {
      const cfg = s.settings;
      html += `<div class="settings-panel">
        <div class="setting-row">
          <label>Master Volume (<span id="lblMaster">${Math.round(cfg.masterVol * 100)}%</span>)</label>
          <input type="range" id="rngMaster" min="0" max="100" value="${Math.round(cfg.masterVol * 100)}">
        </div>
        <div class="setting-row">
          <label>SFX Volume (<span id="lblSfx">${Math.round(cfg.sfxVol * 100)}%</span>)</label>
          <input type="range" id="rngSfx" min="0" max="100" value="${Math.round(cfg.sfxVol * 100)}">
        </div>
        <div class="setting-row">
          <label>Music Volume (<span id="lblMusic">${Math.round(cfg.musicVol * 100)}%</span>)</label>
          <input type="range" id="rngMusic" min="0" max="100" value="${Math.round(cfg.musicVol * 100)}">
        </div>
        <div class="setting-row">
          <label>Audio Mute</label>
          <button class="btn-mini" id="btnToggleMute">${cfg.muted ? '🔇 Muted' : '🔊 Sound On'}</button>
        </div>
        <div class="setting-row">
          <label>Combat Screen Shake</label>
          <button class="btn-mini" id="btnToggleShake">${cfg.screenShake ? '✓ Enabled' : 'Off'}</button>
        </div>
        <div class="setting-row">
          <label>Mobile Touch Controls</label>
          <button class="btn-mini" id="btnCycleTouch">Mode: ${cfg.touchMode.toUpperCase()}</button>
        </div>
        <div class="settings-actions">
          <button class="btn-primary" id="btnManualSave">💾 Save Progress Now</button>
          <button class="btn-secondary" id="btnSaveAndTitle">🌙 Save & Return to Title</button>
          <button class="btn-danger" id="btnResetSave">${confirmReset ? '⚠️ CLICK AGAIN TO CONFIRM RESET' : '🗑️ Reset Save Data'}</button>
        </div>
        <div class="controls-help">
          <b>Controls:</b> WASD / Arrows to Move • Left-Click or J for 3-Hit Combo • Space / Right-Click for Perfect Dodge • Q & E for Skills • R for Ember Surge Ultimate • F to Interact • B for Camp & Kit
        </div>
      </div>`;
    }

    el.modalBody.innerHTML = html;
    bindModalHandlers();
  }

  function bindModalHandlers() {
    const g = gameRef;
    const s = g.save;

    const recallBtn = $('btnFastTravelCamp');
    if (recallBtn) {
      recallBtn.onclick = () => {
        EC.Audio.play('beacon');
        g.player.x = g.world.campX;
        g.player.y = g.world.campY + 62;
        g.player.hp = g.player.maxHp;
        if (g.syncActiveSector) g.syncActiveSector(true);
        closeModal();
        g.showBanner('🔥 Returned to Hearth Camp', 'Rested and ready for your next move!', '#ffd166');
      };
    }

    el.modalBody.querySelectorAll('[data-upgrade]').forEach(btn => {
      btn.onclick = () => {
        const id = btn.dataset.upgrade;
        const b = EC.BUILDINGS[id];
        const lv = s.buildings[id] || 0;
        const cost = b.costs[lv];
        if (!cost || s.resources.wood < cost.wood || s.resources.iron < cost.iron || s.resources.shards < cost.shards) return;
        s.resources.wood -= cost.wood;
        s.resources.iron -= cost.iron;
        s.resources.shards -= cost.shards;
        s.buildings[id] = lv + 1;
        s.stats.upgradesBuilt = (s.stats.upgradesBuilt || 0) + 1;
        EC.Entities.refreshPlayerStats(g.player, s, 0.2);
        EC.Audio.play('build');
        const pad = g.world.buildingPads && g.world.buildingPads.find(p => p.id === id);
        if (pad) {
          g.spawnParticles(pad.x, pad.y, '#ffd166', 18);
          g.effects.push({ type: 'ring', x: pad.x, y: pad.y, radius: 14, maxRadius: 72, color: '#ffd166', life: 0.4, maxLife: 0.4 });
        }
        g.checkAchievements();
        EC.Storage.save(s);
        showToast(`🏗️ ${b.name} upgraded to Level ${lv + 1}!`);
        renderModal();
      };
    });

    el.modalBody.querySelectorAll('[data-equip-skill]').forEach(btn => {
      btn.onclick = () => {
        const id = btn.dataset.equipSkill;
        const slot = btn.dataset.slot;
        s.equippedSkills[slot] = id;
        EC.Audio.play('ui');
        EC.Storage.save(s);
        showToast(`⚔️ Equipped ${EC.SKILLS[id].name} on [${slot.toUpperCase()}]`);
        renderModal();
      };
    });

    el.modalBody.querySelectorAll('[data-toggle-relic]').forEach(btn => {
      btn.onclick = () => {
        const id = btn.dataset.toggleRelic;
        const idx = s.equippedRelics.indexOf(id);
        const maxSlots = s.buildings.shrine || 1;
        if (idx >= 0) {
          s.equippedRelics.splice(idx, 1);
        } else {
          if (s.equippedRelics.length >= maxSlots) {
            s.equippedRelics.shift(); // cleanly swap oldest slot
          }
          s.equippedRelics.push(id);
        }
        EC.Entities.refreshPlayerStats(g.player, s, 0);
        EC.Audio.play('relic');
        EC.Storage.save(s);
        renderModal();
      };
    });

    // Settings inputs
    const rngMaster = $('rngMaster');
    if (rngMaster) {
      rngMaster.oninput = () => {
        s.settings.masterVol = rngMaster.value / 100;
        $('lblMaster').textContent = `${rngMaster.value}%`;
        EC.Audio.updateSettings(s.settings);
      };
      $('rngSfx').oninput = (e) => {
        s.settings.sfxVol = e.target.value / 100;
        $('lblSfx').textContent = `${e.target.value}%`;
        EC.Audio.updateSettings(s.settings);
      };
      $('rngMusic').oninput = (e) => {
        s.settings.musicVol = e.target.value / 100;
        $('lblMusic').textContent = `${e.target.value}%`;
        EC.Audio.updateSettings(s.settings);
      };
      $('btnToggleMute').onclick = () => {
        s.settings.muted = !s.settings.muted;
        EC.Audio.updateSettings(s.settings);
        EC.Storage.save(s);
        renderModal();
      };
      $('btnToggleShake').onclick = () => {
        s.settings.screenShake = !s.settings.screenShake;
        EC.Storage.save(s);
        renderModal();
      };
      $('btnCycleTouch').onclick = () => {
        const order = ['auto', 'on', 'off'];
        s.settings.touchMode = order[(order.indexOf(s.settings.touchMode) + 1) % 3];
        updateTouchVisibility();
        EC.Storage.save(s);
        renderModal();
      };
      $('btnManualSave').onclick = () => {
        EC.Storage.save(s);
        EC.Audio.play('pickup');
        showToast('💾 Progress saved safely!');
      };
      $('btnSaveAndTitle').onclick = () => {
        EC.Audio.play('ui');
        g.returnToTitleAndSave();
      };
      $('btnResetSave').onclick = () => {
        if (!confirmReset) {
          confirmReset = true;
          renderModal();
          return;
        }
        g.save = EC.Storage.reset();
        g.hasExistingSave = false;
        EC.Audio.updateSettings(g.save.settings);
        closeModal();
        g.returnToTitleAndSave();
        showToast('Save data reset.');
      };
    }
  }

  function flashTransition() {
    const f = $('screenFade');
    if (!f) return;
    f.classList.add('active');
    setTimeout(() => f.classList.remove('active'), 160);
  }

  function showSectorArenaSummary(game, info) {
    el.summaryOverlay.classList.remove('hidden');
    const passiveLine = (info.passive.wood + info.passive.iron + info.passive.shards > 0)
      ? `<div class="summary-passive">Camp Extractors Bonus: +${info.passive.wood}🪵 +${info.passive.iron}⚙️ +${info.passive.shards}💎</div>`
      : '';
    const beaconLine = info.beaconClaimedNow
      ? `<div class="summary-passive">★ ${info.sector.name} Beacon Claimed — Overworld Lanterns Lit!</div>`
      : '';

    el.summaryContent.innerHTML = `
      <div class="summary-badge ${info.won ? 'win' : 'draw'}">${info.won ? 'SECTOR CLEARED!' : 'ARENA RETREAT'}</div>
      <div class="summary-mode">${info.sector.name.toUpperCase()} ARENA • ${info.championName.toUpperCase()} • ${info.durationSec}S</div>
      <div class="summary-stats">
        <div><span>KILLS</span><b>${info.kills}</b></div>
        <div><span>TIER</span><b>${info.sector.tier}</b></div>
        <div><span>XP GAINED</span><b>+${info.reward.xp}</b></div>
      </div>
      <div class="summary-rewards">
        <span>🪵 +${info.reward.wood}</span>
        <span>⚙️ +${info.reward.iron}</span>
        <span>💎 +${info.reward.shards}</span>
      </div>
      ${beaconLine}
      ${passiveLine}
      <p class="summary-note">All rewards saved. Return to the static overworld or rematch.</p>
      <div class="summary-actions">
        <button class="btn-primary" id="btnRematchArena">REMATCH ${info.sector.name.toUpperCase()} ARENA</button>
        <button class="btn-secondary" id="btnReturnOverworld">RETURN TO OVERWORLD</button>
        <button class="btn-calm" id="btnArenaToCamp">RETURN TO HEARTH CAMP</button>
      </div>
    `;

    $('btnRematchArena').onclick = () => { EC.Audio.play('ui'); game.enterSectorArena(info.sector.id); };
    $('btnReturnOverworld').onclick = () => { EC.Audio.play('ui'); game.leaveSectorArena(false); };
    $('btnArenaToCamp').onclick = () => { EC.Audio.play('ui'); game.leaveSectorArena(true); };
  }

  // --- QUICK CLASH WRAP-UP SCREEN (Healthy Natural Stopping Point) ---
  function showQuickClashSummary(game, info) {
    el.summaryOverlay.classList.remove('hidden');
    const passiveLine = (info.passive.wood + info.passive.iron + info.passive.shards > 0)
      ? `<div class="summary-passive">🏗️ Camp Extractors & Claimed Turf Bonus: +${info.passive.wood}🪵 +${info.passive.iron}⚙️ +${info.passive.shards}💎</div>`
      : '';

    el.summaryContent.innerHTML = `
      <div class="summary-badge ${info.won ? 'win' : 'draw'}">${info.won ? 'VICTORY!' : 'CLASH COMPLETE'}</div>
      <div class="summary-mode">${info.modeName.toUpperCase()} • ${info.durationSec}S</div>
      <div class="summary-stats">
        <div><span>KILLS</span><b>${info.kills}</b></div>
        <div><span>DODGES</span><b>${info.perfectDodges}</b></div>
        <div><span>XP GAINED</span><b>+${info.reward.xp}</b></div>
      </div>
      <div class="summary-rewards">
        <span>🪵 +${info.reward.wood}</span>
        <span>⚙️ +${info.reward.iron}</span>
        <span>💎 +${info.reward.shards}</span>
      </div>
      ${passiveLine}
      <p class="summary-note">Rewards banked to your Frontier save.</p>
      <div class="summary-actions">
        <button class="btn-primary" id="btnClashAgain">PLAY ANOTHER CLASH</button>
        <button class="btn-secondary" id="btnBackToCamp">RETURN TO HEARTH CAMP</button>
        <button class="btn-calm" id="btnTakeBreak">SAVE &amp; TAKE A BREAK</button>
      </div>
    `;

    $('btnClashAgain').onclick = () => { EC.Audio.play('ui'); game.startQuickClash(); };
    $('btnBackToCamp').onclick = () => { EC.Audio.play('ui'); game.returnToCamp(); };
    $('btnTakeBreak').onclick = () => { EC.Audio.play('ui'); game.returnToTitleAndSave(); };
  }

  // --- RESPONSIVE MOBILE TOUCH CONTROLS ---
  function updateTouchVisibility() {
    if (!gameRef || !el.touchLayer) return;
    if (gameRef.mode === 'title') {
      el.touchLayer.classList.add('hidden');
      return;
    }
    const mode = gameRef.save.settings.touchMode || 'auto';
    const isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
    const show = mode === 'on' || (mode === 'auto' && isTouch);
    el.touchLayer.classList.toggle('hidden', !show);
    document.body.classList.toggle('touch-active', show);
  }

  function setupTouchControls(game) {
    let stickPointerId = null;
    const maxR = 46;

    const updateStick = (clientX, clientY) => {
      const rect = el.stickBase.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) {
        dx = (dx / dist) * maxR;
        dy = (dy / dist) * maxR;
      }
      el.stickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
      game.touch.moveX = dist > 8 ? dx / maxR : 0;
      game.touch.moveY = dist > 8 ? dy / maxR : 0;
      game.touch.active = true;
    };

    el.stickBase.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      EC.Audio.unlock();
      stickPointerId = e.pointerId;
      el.stickBase.setPointerCapture(e.pointerId);
      updateStick(e.clientX, e.clientY);
    });
    el.stickBase.addEventListener('pointermove', (e) => {
      if (e.pointerId !== stickPointerId) return;
      e.preventDefault();
      updateStick(e.clientX, e.clientY);
    });
    const endStick = (e) => {
      if (e.pointerId !== stickPointerId) return;
      stickPointerId = null;
      el.stickKnob.style.transform = 'translate(0px, 0px)';
      game.touch.moveX = 0;
      game.touch.moveY = 0;
    };
    el.stickBase.addEventListener('pointerup', endStick);
    el.stickBase.addEventListener('pointercancel', endStick);

    // Attack hold button
    el.touchAtk.addEventListener('pointerdown', (e) => {
      e.preventDefault(); EC.Audio.unlock();
      game.touch.active = true;
      game.touch.attackHeld = true;
      EC.Entities.performPrimaryAttack(game);
    });
    const stopAtk = () => { game.touch.attackHeld = false; };
    el.touchAtk.addEventListener('pointerup', stopAtk);
    el.touchAtk.addEventListener('pointercancel', stopAtk);

    el.touchDash.addEventListener('pointerdown', (e) => {
      e.preventDefault(); EC.Audio.unlock();
      EC.Entities.performDash(game, game.touch.moveX, game.touch.moveY);
    });
    el.touchQ.addEventListener('pointerdown', (e) => {
      e.preventDefault(); EC.Audio.unlock();
      EC.Entities.performSkillQ(game);
    });
    el.touchE.addEventListener('pointerdown', (e) => {
      e.preventDefault(); EC.Audio.unlock();
      EC.Entities.performSkillE(game);
    });
    el.touchR.addEventListener('pointerdown', (e) => {
      e.preventDefault(); EC.Audio.unlock();
      EC.Entities.performEmberSurge(game);
    });
    el.touchInteract.addEventListener('pointerdown', (e) => {
      e.preventDefault(); EC.Audio.unlock();
      game.handleInteract();
    });
    if (el.touchEnterArea) {
      el.touchEnterArea.addEventListener('pointerdown', (e) => {
        e.preventDefault(); EC.Audio.unlock();
        if (game.mode === 'frontier') game.enterCurrentArea();
      });
    }
  }

  return {
    init,
    showTitle,
    hideTitle,
    hideSummary,
    isModalOpen,
    openModal,
    closeModal,
    updateHUD,
    showToast,
    flashTransition,
    showSectorArenaSummary,
    showQuickClashSummary
  };
})();
