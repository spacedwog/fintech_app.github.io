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
  var professionNames = { druid: 'Druida', cavaleiro: 'Cavaleiro', mercador: 'Mercador' };
  var professionIcons = { druid: '🧙', cavaleiro: '🛡️', mercador: '🧑‍🌾' };
  // Use the Portuguese value from the form, while keeping a fallback for older saved journeys.
  professionNames.druida = 'Druida';
  professionIcons.druida = '🧙';
  var missions = [
    { title: 'Ervas para a curandeira', icon: '🌿', description: 'A curandeira precisa de ingredientes. Você pode colher sem gastar ou investir numa missão de combate com maior recompensa.' },
    { title: 'O mercado da vila', icon: '🧺', description: 'A vila precisa de suprimentos. Compare o custo da aventura com o que ela pode render antes de escolher.' },
    { title: 'O dragão da ponte', icon: '🐉', description: 'Última missão! Planeje seus recursos: uma vitória vale mais, mas a poção tem um custo.' }
  ];

  function safeLoad() {
    try {
      var saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (!saved || !saved.character || !Number.isFinite(saved.coins) || !Number.isFinite(saved.missions)) return null;
      if (!['druida', 'cavaleiro', 'mercador'].includes(saved.character.profession)) return null;
      saved.coins = Math.max(0, Math.floor(saved.coins));
      saved.missions = Math.max(0, Math.min(MAX_MISSIONS, Math.floor(saved.missions)));
      saved.herbs = Math.max(0, Math.floor(saved.herbs || 0));
      saved.day = Math.max(1, Math.floor(saved.day || 1));
      return saved;
    } catch (_error) {
      return null;
    }
  }

  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_error) { /* Play still works if storage is unavailable. */ }
  }

  function esc(value) {
    return String(value).replace(/[&<>"']/g, function (char) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char];
    });
  }

  function showScreen(screen) {
    createScreen.hidden = screen !== 'create';
    playScreen.hidden = screen !== 'play';
    endScreen.hidden = screen !== 'end';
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
    document.getElementById('budget-hint').textContent = coins < 150
      ? 'Atenção: sua reserva está baixa. Prefira opções sem custo.'
      : 'Planeje seus gastos: sua reserva também é um recurso.';

    var mission = missions[Math.min(state.missions, missions.length - 1)];
    document.getElementById('mission-title').textContent = mission.title;
    document.getElementById('mission-icon').textContent = mission.icon;
    document.getElementById('mission-description').textContent = mission.description;
    document.getElementById('mission-reward').textContent = state.missions === 0 ? '+80 🪙' : state.missions === 1 ? '+100 🪙' : '+220 🪙';
    document.querySelectorAll('[data-action="monster"]').forEach(function (button) {
      button.disabled = coins < 100;
      button.querySelector('small').textContent = coins < 100 ? 'Precisa de 100 moedas para a poção' : 'Poção custa 100 · recompensa 220 🪙';
    });
    if (state.missions >= MAX_MISSIONS) finishJourney();
  }

  function createCharacter(event) {
    event.preventDefault();
    var data = new FormData(form);
    var name = String(data.get('name') || '').trim().slice(0, 18);
    if (!name) {
      document.getElementById('character-name').focus();
      return;
    }
    var profession = data.get('profession') || 'druida';
    state = {
      character: { name: name, height: data.get('height') || 'medio', skin: data.get('skin') || '#f2c9a5', profession: profession },
      coins: STARTING_COINS + (profession === 'mercador' ? 100 : 0),
      herbs: 0,
      missions: 0,
      day: 1,
      spent: 0,
      earned: 0
    };
    save();
    feedback.textContent = 'A guilda registrou sua ficha. Escolha sua primeira missão!';
    feedback.classList.remove('is-warning');
    showScreen('play');
    updateHud();
  }

  function act(action) {
    if (!state || state.missions >= MAX_MISSIONS) return;
    var profession = state.character.profession;
    var result = '';
    var isWarning = false;

    if (action === 'herbs') {
      var herbReward = 80 + (profession === 'druida' ? 20 : 0);
      state.herbs += 3;
      state.coins += herbReward;
      state.earned += herbReward;
      result = 'Boa escolha! Você colheu 3 ervas sem gastar e recebeu ' + herbReward + ' moedas. Evitar um custo também ajuda a cuidar do orçamento.';
    } else if (action === 'monster') {
      if (state.coins < 100) return;
      var monsterReward = 220 + (profession === 'cavaleiro' ? 30 : 0);
      state.coins -= 100;
      state.spent += 100;
      state.coins += monsterReward;
      state.earned += monsterReward;
      result = 'Vitória! A poção custou 100 moedas e a recompensa foi de ' + monsterReward + '. Compare custo e retorno antes de decidir.';
    } else {
      state.coins = Math.max(0, state.coins - 25);
      state.spent += 25;
      result = 'Você pagou 25 moedas por um mapa seguro e avançou sem entrar em combate. Pequenos gastos também merecem atenção.';
      if (state.coins === 0) isWarning = true;
    }

    state.missions += 1;
    state.day += 1;
    feedback.textContent = result;
    feedback.classList.toggle('is-warning', isWarning || state.coins < 150);
    var character = document.getElementById('scene-character');
    character.style.left = (42 + Math.min(state.missions * 9, 24)) + '%';
    save();
    updateHud();
    if (state.missions < MAX_MISSIONS) {
      document.getElementById('mission-actions').querySelectorAll('button').forEach(function (button) { button.disabled = true; });
      window.setTimeout(function () {
        if (!modal.hidden && state && state.missions < MAX_MISSIONS) {
          document.getElementById('mission-actions').querySelectorAll('button').forEach(function (button) { button.disabled = button.dataset.action === 'monster' && state.coins < 100; });
        }
      }, 1200);
    }
  }

  function finishJourney() {
    if (!state || state.finished) return;
    state.finished = true;
    save();
    var balanced = state.coins >= 350;
    var title = balanced ? 'A guilda celebra sua sabedoria!' : 'Missão concluída — lição aprendida!';
    var text = 'Você terminou 3 missões com ' + state.coins + ' moedas, reuniu ' + state.herbs + ' ervas e recebeu ' + state.earned + ' moedas em recompensas. ';
    text += balanced
      ? 'Seu planejamento preservou uma boa reserva. Na vida real, acompanhar entradas e gastos ajuda a manter esse equilíbrio.'
      : 'Alguns custos reduziram sua reserva. Na vida real, registrar despesas e planejar imprevistos ajuda a fazer escolhas mais conscientes.';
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
      if (state.finished || state.missions >= MAX_MISSIONS) {
        finishJourney();
      } else {
        showScreen('play');
        updateHud();
        feedback.textContent = 'Sua jornada está salva. Continue de onde parou!';
      }
    } else {
      state = null;
      showScreen('create');
      document.getElementById('character-name').value = '';
    }
    window.setTimeout(function () {
      var target = state ? modal.querySelector('.adventure-close') : document.getElementById('character-name');
      if (target) target.focus();
    }, 0);
  }

  function closeModal() {
    modal.hidden = true;
    modal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('adventure-modal-open');
    if (previousFocus && typeof previousFocus.focus === 'function') previousFocus.focus();
  }

  document.querySelectorAll('[data-open-adventure]').forEach(function (button) { button.addEventListener('click', openModal); });
  modal.querySelectorAll('[data-close-adventure]').forEach(function (button) { button.addEventListener('click', closeModal); });
  form.addEventListener('submit', createCharacter);
  document.getElementById('mission-actions').addEventListener('click', function (event) {
    var button = event.target.closest('[data-action]');
    if (button && !button.disabled) act(button.dataset.action);
  });
  document.getElementById('game-reset').addEventListener('click', resetJourney);
  document.addEventListener('keydown', function (event) {
    if (modal.hidden) return;
    if (event.key === 'Escape') {
      closeModal();
      return;
    }
    if (event.key !== 'Tab') return;
    var focusable = Array.prototype.slice.call(modal.querySelectorAll('button:not(:disabled),input:not(:disabled),[tabindex]:not([tabindex="-1"])'))
      .filter(function (element) { return !element.closest('[hidden]'); });
    if (!focusable.length) return;
    var first = focusable[0];
    var last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  });
})();
