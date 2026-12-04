(function () {
  'use strict';

  var STORAGE_KEY = 'spacecworp_adventure_v1';
  var STARTING_COINS = 500;
  var WEEKLY_BUDGET = 500;
  var MAX_MISSIONS = 3;
  var modal = document.getElementById('adventure-modal');
  var game = document.getElementById('adventure-game');
  if (!modal || !game) return;

  var form = document.getElementById('game-character-form');
  var createScreen = document.getElementById('game-create');
  var playScreen = document.getElementById('game-play');
  var endScreen = document.getElementById('game-end');
  var feedback = document.getElementById('game-feedback');
  var state = null;
  var previousFocus = null;
  var activeTab = 'journey';
  var professionNames = { druid: 'Druida', cavaleiro: 'Cavaleiro', mercador: 'Mercador', druida: 'Druida' };
  var professionIcons = { druid: '🧙', cavaleiro: '🛡️', mercador: '🧑‍🌾', druida: '🧙' };
  var missions = [
    { id: 'herbs', title: 'Ervas para a curandeira', icon: '🌿', description: 'Encontre ingredientes raros para a curandeira da vila.', reward: 'Até 120 moedas' },
    { id: 'market', title: 'O mercado da vila', icon: '🧺', description: 'Ajude comerciantes a levar suprimentos até a praça.', reward: 'Até 150 moedas' },
    { id: 'dragon', title: 'O dragão da ponte', icon: '🐉', description: 'Escolha como atravessar a ponte e proteja sua reserva.', reward: 'Até 250 moedas' }
  ];
  var actions = [
    { id: 'herbs', icon: '🌿', title: 'Coletar', detail: 'Sem custo · recompensa segura' },
    { id: 'monster', icon: '⚔️', title: 'Enfrentar', detail: 'Poção 100 · recompensa alta' },
    { id: 'map', icon: '🗺️', title: 'Explorar', detail: 'Mapa seguro · custa 25' },
    { id: 'trade', icon: '🪙', title: 'Negociar', detail: 'Troque ervas por moedas' },
    { id: 'rest', icon: '🏕️', title: 'Descansar', detail: 'Recupere-se sem gastar' },
    { id: 'help', icon: '🤝', title: 'Ajudar', detail: 'Apoie a vila e ganhe confiança' }
  ];

  function safeLoad() {
    try {
      var saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (!saved || !saved.character || !Number.isFinite(saved.coins) || !Number.isFinite(saved.missions)) return null;
      if (!['druida', 'druid', 'cavaleiro', 'mercador'].includes(saved.character.profession)) return null;
      saved.coins = Math.max(0, Math.floor(saved.coins));
      saved.missions = Math.max(0, Math.min(MAX_MISSIONS, Math.floor(saved.missions)));
      saved.herbs = Math.max(0, Math.floor(saved.herbs || 0));
      saved.day = Math.max(1, Math.floor(saved.day || 1));
      saved.completedMissionIds = Array.isArray(saved.completedMissionIds)
        ? saved.completedMissionIds.filter(function (id) { return missions.some(function (mission) { return mission.id === id; }); })
        : missions.slice(0, saved.missions).map(function (mission) { return mission.id; });
      saved.missions = saved.completedMissionIds.length;
      if (!missions.some(function (mission) { return mission.id === saved.selectedMissionId && saved.completedMissionIds.indexOf(mission.id) === -1; })) {
        saved.selectedMissionId = missions.find(function (mission) { return saved.completedMissionIds.indexOf(mission.id) === -1; })?.id || missions[0].id;
      }
      return saved;
    } catch (_error) { return null; }
  }

  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_error) { /* Game remains playable without storage. */ }
  }

  function esc(value) {
    return String(value).replace(/[&<>"']/g, function (char) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char];
    });
  }

  function addInterfaceStyles() {
    if (document.getElementById('adventure-polish-styles')) return;
    var style = document.createElement('style');
    style.id = 'adventure-polish-styles';
    style.textContent = '.game-create{background:radial-gradient(ellipse at 50% 5%,#3b3550 0,#171722 62%)}.game-heading{text-align:left}.game-heading h2{font-size:clamp(28px,4vw,40px);letter-spacing:-.04em}.character-form{grid-template-columns:1fr 1fr}.character-form>.game-field:first-child,.character-form>.profession-field,.character-form>button{grid-column:1/-1}.creator-preview{display:grid;grid-template-columns:auto 1fr;align-items:center;gap:14px;margin:18px 0;padding:14px;border:1px solid #d6ad6944;border-radius:14px;background:linear-gradient(120deg,#302b3d,#1d1b27)}.creator-avatar{display:grid;place-items:center;width:66px;height:66px;border-radius:18px;background:radial-gradient(circle at 35% 25%,#77634a,#302b3d);font-size:38px;box-shadow:inset 0 0 0 1px #ffffff22}.creator-preview strong,.creator-preview small{display:block}.creator-preview strong{color:#fff;font-size:15px}.creator-preview small{margin-top:4px;color:#c6bfce}.game-tabs{display:flex;gap:8px;margin:0 0 14px;padding:5px;border:1px solid #ffffff1c;border-radius:12px;background:#171722}.game-tab{flex:1;padding:10px;border:0;border-radius:8px;background:transparent;color:#b9b4c3;font:600 12px inherit;cursor:pointer}.game-tab[aria-selected=true]{background:#42364b;color:#f6d590;box-shadow:inset 0 0 0 1px #d6ad6955}.mission-picker{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:12px 0 18px}.mission-choice{min-height:145px;padding:13px;border:1px solid #ffffff22;border-radius:12px;background:linear-gradient(145deg,#2c2938,#1d1b26);color:#eee;text-align:left;cursor:pointer}.mission-choice:hover:not(:disabled),.mission-choice.is-selected{border-color:#e4bf75;box-shadow:0 0 0 1px #e4bf7544,0 8px 25px #0004}.mission-choice:disabled{opacity:.52;cursor:not-allowed}.mission-choice .choice-icon{display:block;font-size:24px}.mission-choice strong,.mission-choice small{display:block;margin-top:7px}.mission-choice small{color:#bdb7c7;line-height:1.45}.mission-choice .choice-state{color:#e4bf75;font-size:10px;font-weight:700;letter-spacing:.08em;text-transform:uppercase}.mission-picker-panel[hidden],.journey-panel[hidden]{display:none!important}.mission-actions{grid-template-columns:repeat(3,minmax(0,1fr))}.mission-action{min-height:92px}.mission-action .action-cost{color:#e5c779}.game-scene{background-image:linear-gradient(180deg,#1c2633aa,#1b1b25aa),radial-gradient(ellipse at 50% 90%,#76603d 0,#493b35 30%,transparent 65%)}.game-scene:after{content:"✦  ✧  ✦";position:absolute;top:15px;left:18px;color:#f1d89d;letter-spacing:16px;opacity:.5;pointer-events:none}.game-feedback{padding:10px 12px;border:1px solid #e5c77933;border-radius:10px;background:#171722aa}.game-character-portrait{filter:drop-shadow(0 5px 5px #0008)}@media(max-width:720px){.character-form{grid-template-columns:1fr}.character-form>.game-field:first-child,.character-form>.profession-field,.character-form>button{grid-column:auto}.mission-picker{grid-template-columns:1fr}.mission-choice{min-height:0}.game-tabs{position:sticky;top:0;z-index:5}.mission-actions{grid-template-columns:1fr}}@media(prefers-reduced-motion:reduce){.game-tab,.mission-choice{scroll-behavior:auto;transition:none}}';
    document.head.appendChild(style);
  }

  function setupInterface() {
    addInterfaceStyles();
    var creator = document.createElement('div');
    creator.className = 'creator-preview';
    creator.setAttribute('aria-live', 'polite');
    creator.innerHTML = '<span class="creator-avatar" id="creator-avatar">🧙</span><span><strong id="creator-preview-name">Seu aventureiro</strong><small id="creator-preview-details">Druida · pronto para a guilda</small></span>';
    form.insertBefore(creator, form.firstChild);
    function updatePreview() {
      var name = document.getElementById('character-name');
      var profession = form.querySelector('[name="profession"]:checked');
      var skin = form.querySelector('[name="skin"]:checked');
      var previewName = document.getElementById('creator-preview-name');
      var avatar = document.getElementById('creator-avatar');
      if (previewName) previewName.textContent = name && name.value.trim() ? name.value.trim() : 'Seu aventureiro';
      if (avatar) avatar.textContent = professionIcons[profession ? profession.value : 'druida'] || '🧙';
      var detail = document.getElementById('creator-preview-details');
      if (detail) detail.textContent = (professionNames[profession ? profession.value : 'druida'] || 'Aventureiro') + ' · pronto para a guilda';
      if (skin && avatar) avatar.style.setProperty('--character-skin', skin.value);
    }
    form.addEventListener('input', updatePreview);
    form.addEventListener('change', updatePreview);
    updatePreview();

    var tabBar = document.createElement('div');
    tabBar.className = 'game-tabs';
    tabBar.setAttribute('role', 'tablist');
    tabBar.innerHTML = '<button class="game-tab" id="tab-journey" type="button" role="tab" aria-selected="true">⚔️ Jornada</button><button class="game-tab" id="tab-missions" type="button" role="tab" aria-selected="false">📜 Missões</button>';
    var picker = document.createElement('section');
    picker.className = 'mission-picker-panel';
    picker.id = 'mission-picker-panel';
    picker.setAttribute('role', 'tabpanel');
    picker.hidden = true;
    picker.innerHTML = '<h3>Escolha sua próxima missão</h3><p class="mission-picker-intro">Você decide a ordem. Cada missão só pode ser concluída uma vez.</p><div class="mission-picker" id="mission-picker"></div>';
    playScreen.insertBefore(tabBar, playScreen.firstChild);
    playScreen.insertBefore(picker, tabBar.nextSibling);
    var journey = document.createElement('div');
    journey.className = 'journey-panel';
    journey.id = 'journey-panel';
    while (picker.nextSibling) journey.appendChild(picker.nextSibling);
    playScreen.appendChild(journey);
    document.getElementById('tab-journey').addEventListener('click', function () { switchTab('journey'); });
    document.getElementById('tab-missions').addEventListener('click', function () { switchTab('missions'); });

    var actionsContainer = document.getElementById('mission-actions');
    if (actionsContainer) {
      actionsContainer.innerHTML = actions.map(function (action) {
        return '<button type="button" class="mission-action" data-action="' + action.id + '"><span>' + action.icon + '</span><strong>' + action.title + '</strong><small>' + action.detail + '</small></button>';
      }).join('');
    }
  }

  function switchTab(tab) {
    activeTab = tab;
    var missionTab = tab === 'missions';
    var picker = document.getElementById('mission-picker-panel');
    var journey = document.getElementById('journey-panel');
    if (picker) picker.hidden = !missionTab;
    if (journey) journey.hidden = missionTab;
    document.getElementById('tab-journey').setAttribute('aria-selected', String(!missionTab));
    document.getElementById('tab-missions').setAttribute('aria-selected', String(missionTab));
    renderMissionPicker();
  }

  function renderMissionPicker() {
    var list = document.getElementById('mission-picker');
    if (!list || !state) return;
    list.innerHTML = missions.map(function (mission) {
      var completed = state.completedMissionIds.indexOf(mission.id) !== -1;
      var selected = state.selectedMissionId === mission.id;
      return '<button type="button" class="mission-choice' + (selected ? ' is-selected' : '') + '" data-mission="' + mission.id + '"' + (completed ? ' disabled' : '') + ' aria-pressed="' + selected + '"><span class="choice-icon">' + mission.icon + '</span><span class="choice-state">' + (completed ? 'Concluída' : selected ? 'Selecionada' : 'Disponível') + '</span><strong>' + esc(mission.title) + '</strong><small>' + esc(mission.description) + '<br><b>' + esc(mission.reward) + '</b></small></button>';
    }).join('');
  }

  function showScreen(screen) {
    createScreen.hidden = screen !== 'create';
    playScreen.hidden = screen !== 'play';
    endScreen.hidden = screen !== 'end';
  }

  function currentMission() {
    return missions.find(function (mission) { return mission.id === state.selectedMissionId; }) || missions.find(function (mission) { return state.completedMissionIds.indexOf(mission.id) === -1; }) || missions[0];
  }

  function updateHud() {
    if (!state) return;
    var character = state.character;
    var coins = Math.max(0, state.coins);
    document.getElementById('hud-name').textContent = character.name;
    document.getElementById('hud-profession').textContent = professionNames[character.profession] || 'Aventureiro';
    document.getElementById('hud-coins').textContent = coins;
    document.getElementById('hud-herbs').textContent = state.herbs;
    document.getElementById('hud-missions').textContent = state.missions + '/' + MAX_MISSIONS;
    document.getElementById('hud-day').textContent = state.day;
    document.getElementById('hud-level').textContent = Math.floor(state.missions / 2) + 1;
    document.getElementById('scene-character-name').textContent = character.name;
    document.getElementById('character-emoji').textContent = professionIcons[character.profession] || '🧙';
    document.getElementById('scene-character').style.setProperty('--character-skin', character.skin);
    var budgetFill = document.getElementById('budget-fill');
    var percent = Math.max(0, Math.min(100, (coins / WEEKLY_BUDGET) * 100));
    budgetFill.style.width = percent + '%';
    budgetFill.classList.toggle('is-low', coins < 150);
    document.getElementById('budget-label').textContent = coins + ' moedas';
    document.getElementById('budget-hint').textContent = coins < 150 ? 'Atenção: sua reserva está baixa. Prefira opções sem custo.' : 'Planeje seus gastos: sua reserva também é um recurso.';
    var mission = currentMission();
    document.getElementById('mission-title').textContent = mission.title;
    document.getElementById('mission-icon').textContent = mission.icon;
    document.getElementById('mission-description').textContent = mission.description;
    document.getElementById('mission-reward').textContent = mission.reward;
    document.querySelectorAll('[data-action="monster"]').forEach(function (button) { button.disabled = coins < 100; });
    document.querySelectorAll('[data-action="map"]').forEach(function (button) { button.disabled = coins < 25; });
    renderMissionPicker();
    if (state.missions >= MAX_MISSIONS) finishJourney();
  }

  function createCharacter(event) {
    event.preventDefault();
    var data = new FormData(form);
    var name = String(data.get('name') || '').trim().slice(0, 18);
    if (!name) { document.getElementById('character-name').focus(); return; }
    var profession = data.get('profession') || 'druida';
    state = {
      character: { name: name, height: data.get('height') || 'medio', skin: data.get('skin') || '#f2c9a5', profession: profession },
      coins: STARTING_COINS + (profession === 'mercador' ? 100 : 0), herbs: 0, missions: 0, day: 1, spent: 0, earned: 0,
      completedMissionIds: [], selectedMissionId: missions[0].id
    };
    save();
    feedback.textContent = 'A guilda registrou sua ficha. Escolha uma missão na aba Missões!';
    feedback.classList.remove('is-warning');
    showScreen('play');
    switchTab('journey');
    updateHud();
  }

  function act(action) {
    if (!state || state.missions >= MAX_MISSIONS) return;
    var profession = state.character.profession;
    var result = '';
    var warning = false;
    if (action === 'herbs') {
      var herbReward = (currentMission().id === 'herbs' ? 90 : 65) + (profession === 'druida' || profession === 'druid' ? 20 : 0);
      state.herbs += 3; state.coins += herbReward; state.earned += herbReward;
      result = 'Coleta concluída! Você reuniu 3 ervas e recebeu ' + herbReward + ' moedas sem gastar.';
    } else if (action === 'monster') {
      if (state.coins < 100) return;
      var monsterReward = (currentMission().id === 'dragon' ? 250 : 190) + (profession === 'cavaleiro' ? 30 : 0);
      state.coins -= 100; state.spent += 100; state.coins += monsterReward; state.earned += monsterReward;
      result = 'Vitória! A poção custou 100 moedas e a recompensa foi de ' + monsterReward + '.';
    } else if (action === 'map') {
      if (state.coins < 25) return;
      state.coins -= 25; state.spent += 25;
      result = 'Você explorou com segurança usando um mapa. O custo foi de 25 moedas.';
    } else if (action === 'trade') {
      if (state.herbs > 0) {
        var tradeReward = Math.min(state.herbs, 3) * 25;
        state.herbs -= Math.min(state.herbs, 3); state.coins += tradeReward; state.earned += tradeReward;
        result = 'Boa negociação! Suas ervas renderam ' + tradeReward + ' moedas.';
      } else {
        state.coins += profession === 'mercador' ? 75 : 50; state.earned += profession === 'mercador' ? 75 : 50;
        result = 'Você ajudou no mercado e ganhou ' + (profession === 'mercador' ? 75 : 50) + ' moedas.';
      }
    } else if (action === 'rest') {
      state.coins += 15; state.earned += 15;
      result = 'Uma pausa bem planejada recuperou suas forças e rendeu 15 moedas em suprimentos poupados.';
    } else if (action === 'help') {
      var helpReward = currentMission().id === 'market' ? 100 : 70;
      state.coins += helpReward; state.earned += helpReward;
      result = 'A vila agradece sua ajuda! Você ganhou ' + helpReward + ' moedas sem custo.';
    } else return;

    var completedId = currentMission().id;
    if (state.completedMissionIds.indexOf(completedId) === -1) state.completedMissionIds.push(completedId);
    state.missions = state.completedMissionIds.length;
    state.selectedMissionId = (missions.find(function (mission) { return state.completedMissionIds.indexOf(mission.id) === -1; }) || missions[0]).id;
    state.day += 1;
    feedback.textContent = result + (state.coins < 150 ? ' Sua reserva está baixa; prefira escolhas sem custo.' : '');
    warning = state.coins < 150;
    feedback.classList.toggle('is-warning', warning);
    var character = document.getElementById('scene-character');
    character.style.left = (42 + Math.min(state.missions * 9, 24)) + '%';
    save();
    updateHud();
    if (state.missions < MAX_MISSIONS) {
      document.getElementById('mission-actions').querySelectorAll('button').forEach(function (button) { button.disabled = true; });
      window.setTimeout(function () { if (!modal.hidden && state && state.missions < MAX_MISSIONS) updateHud(); }, 900);
    }
  }

  function finishJourney() {
    if (!state || state.finished) return;
    state.finished = true;
    save();
    var balanced = state.coins >= 350;
    var title = balanced ? 'A guilda celebra sua sabedoria!' : 'Missões concluídas — lição aprendida!';
    var text = 'Você concluiu as 3 missões com ' + state.coins + ' moedas, reuniu ' + state.herbs + ' ervas e recebeu ' + state.earned + ' moedas em recompensas. ';
    text += balanced ? 'Seu planejamento preservou uma boa reserva. Na vida real, acompanhar entradas e gastos ajuda a manter esse equilíbrio.' : 'Alguns custos reduziram sua reserva. Planejar imprevistos ajuda a fazer escolhas mais conscientes.';
    endScreen.innerHTML = '<div class="end-icon">' + (balanced ? '🏆' : '📜') + '</div><h2>' + title + '</h2><p>' + esc(text) + '</p><button type="button" class="game-primary-button" id="play-again">Começar outra jornada <i class="fa fa-refresh"></i></button>';
    document.getElementById('play-again').addEventListener('click', resetJourney);
    showScreen('end');
  }

  function resetJourney() {
    try { localStorage.removeItem(STORAGE_KEY); } catch (_error) { /* Ignore unavailable storage. */ }
    state = null;
    form.reset();
    document.getElementById('character-name').value = '';
    feedback.textContent = '';
    feedback.classList.remove('is-warning');
    showScreen('create');
    document.getElementById('character-name').focus();
  }

  function openModal() {
    previousFocus = document.activeElement;
    modal.hidden = false;
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('adventure-modal-open');
    state = safeLoad();
    if (state) {
      if (state.finished || state.missions >= MAX_MISSIONS) finishJourney();
      else { showScreen('play'); switchTab('journey'); updateHud(); feedback.textContent = 'Sua jornada está salva. Continue de onde parou!'; }
    } else { state = null; showScreen('create'); document.getElementById('character-name').value = ''; }
    window.setTimeout(function () { var target = state ? modal.querySelector('.adventure-close') : document.getElementById('character-name'); if (target) target.focus(); }, 0);
  }

  function closeModal() {
    modal.hidden = true;
    modal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('adventure-modal-open');
    if (previousFocus && typeof previousFocus.focus === 'function') previousFocus.focus();
  }

  setupInterface();
  document.querySelectorAll('[data-open-adventure]').forEach(function (button) { button.addEventListener('click', openModal); });
  modal.querySelectorAll('[data-close-adventure]').forEach(function (button) { button.addEventListener('click', closeModal); });
  form.addEventListener('submit', createCharacter);
  document.getElementById('mission-actions').addEventListener('click', function (event) {
    var button = event.target.closest('[data-action]');
    if (button && !button.disabled) act(button.dataset.action);
  });
  document.getElementById('mission-picker').addEventListener('click', function (event) {
    var button = event.target.closest('[data-mission]');
    if (!button || button.disabled || !state) return;
    state.selectedMissionId = button.dataset.mission;
    save(); updateHud(); switchTab('journey');
    feedback.textContent = 'Missão selecionada: ' + currentMission().title + '. Escolha como deseja agir.';
  });
  document.getElementById('game-reset').addEventListener('click', resetJourney);
  document.addEventListener('keydown', function (event) {
    if (modal.hidden) return;
    if (event.key === 'Escape') { closeModal(); return; }
    if (event.key !== 'Tab') return;
    var focusable = Array.prototype.slice.call(modal.querySelectorAll('button:not(:disabled),input:not(:disabled),[tabindex]:not([tabindex="-1"])')).filter(function (element) { return !element.closest('[hidden]'); });
    if (!focusable.length) return;
    var first = focusable[0]; var last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  });
})();
