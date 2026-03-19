const STORAGE_KEY = 'mathPwaV1';
const TEACHER_PASSWORD = '11112222';
const difficultyRanges = {
  '1-3': [1, 3],
  '1-5': [1, 5],
  '1-10': [1, 10],
  '5-10': [5, 10],
  '10-20': [10, 20],
  '20-50': [20, 50],
  '50-100': [50, 100]
};

const state = {
  data: loadData(),
  game: null,
  deferredPrompt: null,
  teacherUnlocked: false,
};

const el = {};

document.addEventListener('DOMContentLoaded', () => {
  cacheEls();
  bindEvents();
  applyTheme();
  registerServiceWorker();
  refreshAllUi();
});

function cacheEls() {
  [
    'studentSelect','newStudentInput','newStudentBtn','durationSelect','operationSelect','difficultySelect','modeSelect','soundSelect',
    'newRoundBtn','startBtn','teacherBtn','studentGoalCard','goalSummary','lastSessionSummary','badgeSummary',
    'countdownNumber','timeLeft','cpmDisplay','accuracyDisplay','streakDisplay','problemDisplay','answerInput','submitAnswerBtn',
    'feedbackBox','questionsDisplay','correctDisplay','incorrectDisplay','bestStreakDisplay','weakFactsList','endEarlyBtn',
    'resultsSummary','playAgainBtn','resultsHomeBtn','teacherBackBtn','teacherPasswordInput','teacherLoginBtn','teacherLoginMsg',
    'teacherContent','teacherLoginBox','overviewStats','progressChart','teacherStudentSelect','studentDetailBox','teacherWeakFacts',
    'goalStudentSelect','goalCpmInput','goalAccuracyInput','goalOperationSelect','goalNoteInput','saveGoalBtn','clearGoalBtn','goalCurrentBox',
    'exportCsvBtn','exportJsonBtn','printReportBtn','clearAllDataBtn','sessionsTable','installBtn','themeBtn'
  ].forEach(id => el[id] = document.getElementById(id));
}

function bindEvents() {
  el.newStudentBtn.addEventListener('click', createStudent);
  el.studentSelect.addEventListener('change', refreshHomeStudentInfo);
  el.startBtn.addEventListener('click', startFlow);
  el.newRoundBtn.addEventListener('click', resetHomeFields);
  el.teacherBtn.addEventListener('click', () => showScreen('teacherScreen'));
  el.teacherBackBtn.addEventListener('click', () => showScreen('homeScreen'));
  el.teacherLoginBtn.addEventListener('click', unlockTeacher);
  el.submitAnswerBtn.addEventListener('click', submitAnswer);
  el.answerInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') submitAnswer(); });
  el.endEarlyBtn.addEventListener('click', () => endGame(true));
  el.playAgainBtn.addEventListener('click', () => showScreen('homeScreen'));
  el.resultsHomeBtn.addEventListener('click', () => showScreen('homeScreen'));
  el.teacherStudentSelect.addEventListener('change', refreshTeacherStudentPanel);
  el.goalStudentSelect.addEventListener('change', loadGoalEditor);
  el.saveGoalBtn.addEventListener('click', saveGoal);
  el.clearGoalBtn.addEventListener('click', clearGoal);
  el.exportCsvBtn.addEventListener('click', exportCsv);
  el.exportJsonBtn.addEventListener('click', exportJson);
  el.printReportBtn.addEventListener('click', printReport);
  el.clearAllDataBtn.addEventListener('click', clearAllData);
  el.installBtn.addEventListener('click', installApp);
  el.themeBtn.addEventListener('click', toggleTheme);

  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => openTab(btn.dataset.tab));
  });

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    state.deferredPrompt = e;
    el.installBtn.classList.remove('hidden');
  });

  window.addEventListener('appinstalled', () => {
    state.deferredPrompt = null;
    el.installBtn.classList.add('hidden');
  });
}

function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultData();
    const parsed = JSON.parse(raw);
    return {
      students: parsed.students || [],
      sessions: parsed.sessions || [],
      highScores: parsed.highScores || {},
      weakFacts: parsed.weakFacts || {},
      goals: parsed.goals || {},
      settings: parsed.settings || { theme: 'light' },
    };
  } catch {
    return defaultData();
  }
}

function defaultData() {
  return { students: [], sessions: [], highScores: {}, weakFacts: {}, goals: {}, settings: { theme: 'light' } };
}

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.data));
}

function refreshAllUi() {
  refreshStudentLists();
  refreshHomeStudentInfo();
  refreshTeacherArea();
  populateSessionsTable();
  updateLastSessionBox();
}

function refreshStudentLists() {
  const names = [...new Set(state.data.students)].sort((a,b) => a.localeCompare(b, 'is'));
  if (!names.length) names.push('');
  const selects = [el.studentSelect, el.teacherStudentSelect, el.goalStudentSelect];
  selects.forEach(select => {
    const current = select.value;
    select.innerHTML = '';
    names.forEach(name => {
      const opt = document.createElement('option');
      opt.value = name;
      opt.textContent = name || 'Veldu nemanda';
      select.appendChild(opt);
    });
    if (names.includes(current)) select.value = current;
  });
}

function createStudent() {
  const name = (el.newStudentInput.value || '').trim();
  if (!name) return showToast('Skrifaðu nafn nemanda.', 'warning');
  if (!state.data.students.includes(name)) state.data.students.push(name);
  saveData();
  refreshStudentLists();
  el.studentSelect.value = name;
  el.newStudentInput.value = '';
  refreshHomeStudentInfo();
  showToast('Nemandi vistaður.', 'success');
}

function resetHomeFields() {
  el.durationSelect.value = '1';
  el.operationSelect.value = '+';
  el.difficultySelect.value = '1-10';
  el.modeSelect.value = 'fluency';
  el.soundSelect.value = 'on';
  refreshHomeStudentInfo();
}

function refreshHomeStudentInfo() {
  const student = el.studentSelect.value;
  const goal = student ? state.data.goals[student] : null;
  if (goal) {
    el.goalSummary.innerHTML = `Rétt á mínútu: <strong>${goal.cpm || '-'}</strong><br>Nákvæmni: <strong>${goal.accuracy || '-'}%</strong><br>Aðgerð: <strong>${goal.operation || 'allt'}</strong><br>${goal.note || ''}`;
  } else {
    el.goalSummary.textContent = 'Engin markmið skráð.';
  }
  updateLastSessionBox(student);
  updateBadgeSummary(student);
}

function updateLastSessionBox(student = el.studentSelect.value) {
  const sessions = state.data.sessions.filter(s => !student || s.student === student);
  const last = sessions[sessions.length - 1];
  if (!last) {
    el.lastSessionSummary.textContent = 'Engin lota enn.';
    return;
  }
  el.lastSessionSummary.innerHTML = `${last.student}<br>${formatDate(last.date)}<br>${last.operation} · ${last.difficulty}<br>Rétt á mínútu: <strong>${last.cpm.toFixed(1)}</strong><br>Nákvæmni: <strong>${last.accuracy.toFixed(0)}%</strong>`;
}

function updateBadgeSummary(student = el.studentSelect.value) {
  const sessions = state.data.sessions.filter(s => !student || s.student === student);
  const badges = collectBadgesFromSessions(sessions);
  el.badgeSummary.innerHTML = badges.length ? `<div class="badges">${badges.map(b => `<span class="badge">${b}</span>`).join('')}</div>` : 'Engin merki enn.';
}

function collectBadgesFromSessions(sessions) {
  const badges = new Set();
  if (sessions.some(s => s.cpm >= 10)) badges.add('10 rétt á mínútu');
  if (sessions.some(s => s.accuracy >= 90)) badges.add('90% nákvæmni');
  if (sessions.some(s => s.bestStreak >= 10)) badges.add('10 í röð');
  if (sessions.length >= 5) badges.add('5 lotur');
  if (sessions.length >= 20) badges.add('20 lotur');
  return [...badges];
}

function startFlow() {
  const student = el.studentSelect.value.trim();
  if (!student) return showToast('Veldu eða búðu til nemanda fyrst.', 'warning');
  const settings = {
    student,
    durationMin: Number(el.durationSelect.value),
    operation: el.operationSelect.value,
    difficulty: el.difficultySelect.value,
    mode: el.modeSelect.value,
    sound: el.soundSelect.value === 'on'
  };
  state.game = makeGameState(settings);
  showScreen('countdownScreen');
  runCountdown(3);
}

function makeGameState(settings) {
  return {
    ...settings,
    startTs: null,
    endTs: null,
    timerId: null,
    questionCount: 0,
    correct: 0,
    incorrect: 0,
    streak: 0,
    bestStreak: 0,
    current: null,
    retryCount: 0,
    sessionWeakFacts: {},
    recentFactsQueue: [],
    askedFacts: [],
    adaptiveStep: 0,
  };
}

function runCountdown(n) {
  el.countdownNumber.textContent = String(n);
  if (n === 0) {
    el.countdownNumber.textContent = 'Byrja!';
    setTimeout(beginGame, 700);
    return;
  }
  setTimeout(() => runCountdown(n - 1), 900);
}

function beginGame() {
  const g = state.game;
  g.startTs = Date.now();
  g.endTs = g.startTs + g.durationMin * 60 * 1000;
  showScreen('gameScreen');
  updateGameStats();
  nextProblem();
  g.timerId = setInterval(tickTimer, 200);
}

function tickTimer() {
  const g = state.game;
  if (!g) return;
  const remaining = Math.max(0, g.endTs - Date.now());
  el.timeLeft.textContent = formatRemaining(remaining);
  updateLiveMetrics();
  if (remaining <= 0) endGame(false);
}

function updateLiveMetrics() {
  const g = state.game;
  const elapsedMin = Math.max((Date.now() - g.startTs) / 60000, 1/60);
  const acc = g.questionCount ? (g.correct / (g.correct + g.incorrect || 1)) * 100 : 0;
  el.cpmDisplay.textContent = (g.correct / elapsedMin).toFixed(1);
  el.accuracyDisplay.textContent = `${acc.toFixed(0)}%`;
  el.streakDisplay.textContent = String(g.streak);
}

function nextProblem() {
  const g = state.game;
  g.retryCount = 0;
  g.current = generateProblem(g);
  renderProblem(g.current);
  el.answerInput.value = '';
  el.answerInput.focus();
  setFeedback('Gangi þér vel!', 'neutral');
  renderWeakFactsList();
}

function chooseOperation(game) {
  if (game.operation !== 'mix') return game.operation;
  const ops = ['+','-','x','/'];
  return ops[Math.floor(Math.random() * ops.length)];
}

function generateProblem(game) {
  const operation = chooseOperation(game);
  const range = adjustRangeForAdaptive(game);
  let [min, max] = range;
  let useWeakFact = game.mode === 'weakfacts' && Math.random() < 0.45;
  const weakPool = getWeakFactPool(game.student, operation);
  if (useWeakFact && weakPool.length) {
    const picked = weakPool[Math.floor(Math.random() * weakPool.length)];
    return factToProblem(picked, operation);
  }

  let a = randInt(min, max);
  let b = randInt(min, max);
  if (operation === '-') {
    if (b > a) [a, b] = [b, a];
  } else if (operation === '/') {
    b = randInt(Math.max(1, min), max);
    const answer = randInt(Math.max(1, min), max);
    a = b * answer;
  }
  const answer = calculateAnswer(a, b, operation);
  return { a, b, operation, answer, factKey: `${a}${operation}${b}`, displayKey: `${a} ${operation} ${b}` };
}

function adjustRangeForAdaptive(game) {
  let [min, max] = difficultyRanges[game.difficulty];
  if (game.mode === 'adaptive') {
    min += game.adaptiveStep;
    max += game.adaptiveStep * 2;
  }
  return [Math.max(1, min), Math.max(1, max)];
}

function calculateAnswer(a, b, operation) {
  if (operation === '+') return a + b;
  if (operation === '-') return a - b;
  if (operation === 'x') return a * b;
  return a / b;
}

function renderProblem(problem) {
  const top = String(problem.a);
  const bottom = String(problem.b);
  const width = Math.max(top.length, bottom.length) + 2;
  const op = problem.operation === 'x' ? '×' : problem.operation;
  const line = '─'.repeat(width);
  const text = `${top.padStart(width, ' ')}\n${(op + ' ' + bottom).padStart(width, ' ')}\n${line}`;
  el.problemDisplay.textContent = text;
}

function submitAnswer() {
  const g = state.game;
  if (!g || !g.current) return;
  const raw = el.answerInput.value.trim().replace(',', '.');
  if (!raw) return;
  const value = Number(raw);
  if (!Number.isFinite(value)) {
    setFeedback('Ógilt svar. Sláðu inn tölu.', 'warning');
    el.answerInput.focus();
    return;
  }

  g.questionCount += 1;
  if (value === g.current.answer) {
    g.correct += 1;
    g.streak += 1;
    g.bestStreak = Math.max(g.bestStreak, g.streak);
    adjustAdaptive(g, true);
    setFeedback('Rétt svar!', 'success');
    playTone(g.sound, 880, 0.09);
    saveFactResult(g.student, g.current, true);
    g.askedFacts.push({ ...g.current, result: 'correct' });
    updateGameStats();
    setTimeout(nextProblem, 250);
  } else {
    g.incorrect += 1;
    g.streak = 0;
    g.retryCount += 1;
    adjustAdaptive(g, false);
    saveFactResult(g.student, g.current, false);
    addWeakFactToSession(g.current);
    g.askedFacts.push({ ...g.current, result: 'incorrect' });
    playTone(g.sound, 240, 0.12);
    if (g.retryCount < 3) {
      setFeedback('Rangt svar, reyndu aftur.', 'warning');
      el.answerInput.select();
      el.answerInput.focus();
    } else {
      setFeedback(`Rangt svar. Rétt svar er ${g.current.answer}.`, 'danger');
      updateGameStats();
      setTimeout(nextProblem, 900);
    }
    updateGameStats();
  }
}

function adjustAdaptive(g, correct) {
  if (g.mode !== 'adaptive') return;
  if (correct && g.streak > 0 && g.streak % 5 === 0) g.adaptiveStep += 1;
  if (!correct && g.adaptiveStep > 0) g.adaptiveStep -= 1;
}

function updateGameStats() {
  const g = state.game;
  el.questionsDisplay.textContent = String(g.questionCount);
  el.correctDisplay.textContent = String(g.correct);
  el.incorrectDisplay.textContent = String(g.incorrect);
  el.bestStreakDisplay.textContent = String(g.bestStreak);
  updateLiveMetrics();
}

function setFeedback(msg, kind='neutral') {
  el.feedbackBox.className = `feedback ${kind}`;
  el.feedbackBox.textContent = msg;
}

function addWeakFactToSession(problem) {
  const key = problem.displayKey;
  state.game.sessionWeakFacts[key] = (state.game.sessionWeakFacts[key] || 0) + 1;
  renderWeakFactsList();
}

function renderWeakFactsList() {
  const entries = Object.entries(state.game?.sessionWeakFacts || {}).sort((a,b) => b[1] - a[1]).slice(0, 8);
  el.weakFactsList.innerHTML = entries.length ? entries.map(([fact, count]) => `<li>${fact} — ${count}x rangt</li>`).join('') : '<li>Engin veik atriði enn.</li>';
}

function endGame(early) {
  const g = state.game;
  if (!g) return;
  clearInterval(g.timerId);
  const elapsedMin = Math.max((Date.now() - g.startTs) / 60000, 1/60);
  const cpm = g.correct / elapsedMin;
  const accuracy = (g.correct + g.incorrect) ? (g.correct / (g.correct + g.incorrect)) * 100 : 0;
  const highKey = `${g.student}|${g.operation}|${g.difficulty}`;
  const previousBest = state.data.highScores[highKey] || 0;
  const newHigh = cpm > previousBest;
  if (newHigh) state.data.highScores[highKey] = cpm;

  const session = {
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    date: new Date().toISOString(),
    student: g.student,
    durationMin: g.durationMin,
    operation: g.operation,
    difficulty: g.difficulty,
    mode: g.mode,
    questionCount: g.questionCount,
    correct: g.correct,
    incorrect: g.incorrect,
    cpm,
    accuracy,
    bestStreak: g.bestStreak,
    weakFacts: g.sessionWeakFacts,
    early,
  };
  state.data.sessions.push(session);
  saveData();
  showResults(session, previousBest, newHigh);
  state.game = null;
  refreshAllUi();
}

function showResults(session, previousBest, newHigh) {
  showScreen('resultsScreen');
  const badges = collectBadgesFromSessions(state.data.sessions.filter(s => s.student === session.student));
  const goal = state.data.goals[session.student];
  let goalText = 'Engin virk markmið.';
  if (goal) {
    const goalOk = (!goal.cpm || session.cpm >= goal.cpm) && (!goal.accuracy || session.accuracy >= goal.accuracy) && (goal.operation === 'all' || goal.operation === session.operation || goal.operation === 'mix');
    goalText = goalOk ? 'Markmið náð í þessari lotu.' : 'Markmið ekki alveg náð enn.';
  }
  el.resultsSummary.innerHTML = `
    <div class="panel inner-panel"><strong>${session.student}</strong> — ${formatDate(session.date)}</div>
    <div class="panel inner-panel">Rétt á mínútu: <strong>${session.cpm.toFixed(1)}</strong><br>Nákvæmni: <strong>${session.accuracy.toFixed(0)}%</strong><br>Rétt: <strong>${session.correct}</strong><br>Rangt: <strong>${session.incorrect}</strong><br>Besta runa: <strong>${session.bestStreak}</strong></div>
    <div class="panel inner-panel">${newHigh ? `Nýtt met! Fyrra met var ${previousBest.toFixed(1)}.` : `Besta fyrra skor: ${previousBest.toFixed(1)}.`}<br>${goalText}</div>
    <div class="panel inner-panel">Merki:<div class="badges">${badges.length ? badges.map(b => `<span class="badge">${b}</span>`).join('') : 'Engin merki enn.'}</div></div>
  `;
}

function saveFactResult(student, problem, correct) {
  if (!state.data.weakFacts[student]) state.data.weakFacts[student] = {};
  const bucket = state.data.weakFacts[student];
  if (!bucket[problem.displayKey]) bucket[problem.displayKey] = { operation: problem.operation, a: problem.a, b: problem.b, wrong: 0, right: 0 };
  if (correct) bucket[problem.displayKey].right += 1;
  else bucket[problem.displayKey].wrong += 1;
  saveData();
}

function getWeakFactPool(student, operation) {
  const bucket = state.data.weakFacts[student] || {};
  return Object.values(bucket)
    .filter(f => operation === 'mix' || f.operation === operation)
    .filter(f => f.wrong > f.right)
    .sort((a,b) => (b.wrong - b.right) - (a.wrong - a.right))
    .slice(0, 12);
}

function factToProblem(fact, selectedOperation) {
  const operation = selectedOperation === 'mix' ? fact.operation : fact.operation;
  const answer = calculateAnswer(fact.a, fact.b, operation);
  return { a: fact.a, b: fact.b, operation, answer, factKey: `${fact.a}${operation}${fact.b}`, displayKey: `${fact.a} ${operation} ${fact.b}` };
}

function refreshTeacherArea() {
  el.teacherContent.classList.toggle('hidden', !state.teacherUnlocked);
  el.teacherLoginBox.classList.toggle('hidden', state.teacherUnlocked);
  refreshTeacherOverview();
  refreshTeacherStudentPanel();
  loadGoalEditor();
}

function unlockTeacher() {
  if (el.teacherPasswordInput.value === TEACHER_PASSWORD) {
    state.teacherUnlocked = true;
    el.teacherLoginMsg.textContent = '';
    refreshTeacherArea();
  } else {
    el.teacherLoginMsg.textContent = 'Rangt lykilorð.';
  }
}

function refreshTeacherOverview() {
  const sessions = state.data.sessions;
  const students = [...new Set(state.data.students)];
  const avgCpm = sessions.length ? sessions.reduce((a,s) => a + s.cpm, 0) / sessions.length : 0;
  const avgAcc = sessions.length ? sessions.reduce((a,s) => a + s.accuracy, 0) / sessions.length : 0;
  el.overviewStats.innerHTML = `Nemendur: <strong>${students.length}</strong><br>Lotur: <strong>${sessions.length}</strong><br>Meðal rétt á mínútu: <strong>${avgCpm.toFixed(1)}</strong><br>Meðal nákvæmni: <strong>${avgAcc.toFixed(0)}%</strong>`;
  drawChart();
}

function refreshTeacherStudentPanel() {
  const student = el.teacherStudentSelect.value;
  if (!student) {
    el.studentDetailBox.textContent = 'Veldu nemanda.';
    el.teacherWeakFacts.innerHTML = '';
    return;
  }
  const sessions = state.data.sessions.filter(s => s.student === student);
  const avgCpm = sessions.length ? sessions.reduce((a,s) => a + s.cpm, 0) / sessions.length : 0;
  const avgAcc = sessions.length ? sessions.reduce((a,s) => a + s.accuracy, 0) / sessions.length : 0;
  el.studentDetailBox.innerHTML = `Lotur: <strong>${sessions.length}</strong><br>Meðal RPM: <strong>${avgCpm.toFixed(1)}</strong><br>Meðal nákvæmni: <strong>${avgAcc.toFixed(0)}%</strong>`;
  const weak = Object.entries(state.data.weakFacts[student] || {}).sort((a,b) => (b[1].wrong - b[1].right) - (a[1].wrong - a[1].right)).slice(0, 10);
  el.teacherWeakFacts.innerHTML = weak.length ? weak.map(([fact, info]) => `<li>${fact} — rangt: ${info.wrong}, rétt: ${info.right}</li>`).join('') : '<li>Engin veik atriði skráð.</li>';
}

function loadGoalEditor() {
  const student = el.goalStudentSelect.value;
  if (!student) {
    el.goalCurrentBox.textContent = 'Veldu nemanda til að sjá markmið.';
    el.goalCpmInput.value = '';
    el.goalAccuracyInput.value = '';
    el.goalOperationSelect.value = 'all';
    el.goalNoteInput.value = '';
    return;
  }
  const goal = state.data.goals[student];
  if (!goal) {
    el.goalCurrentBox.textContent = 'Engin markmið skráð.';
    el.goalCpmInput.value = '';
    el.goalAccuracyInput.value = '';
    el.goalOperationSelect.value = 'all';
    el.goalNoteInput.value = '';
    return;
  }
  el.goalCpmInput.value = goal.cpm ?? '';
  el.goalAccuracyInput.value = goal.accuracy ?? '';
  el.goalOperationSelect.value = goal.operation || 'all';
  el.goalNoteInput.value = goal.note || '';
  el.goalCurrentBox.innerHTML = `Rétt á mínútu: <strong>${goal.cpm || '-'}</strong><br>Nákvæmni: <strong>${goal.accuracy || '-'}%</strong><br>Aðgerð: <strong>${goal.operation || 'all'}</strong><br>${goal.note || ''}`;
}

function saveGoal() {
  const student = el.goalStudentSelect.value;
  if (!student) return showToast('Veldu nemanda.', 'warning');
  state.data.goals[student] = {
    cpm: el.goalCpmInput.value ? Number(el.goalCpmInput.value) : null,
    accuracy: el.goalAccuracyInput.value ? Number(el.goalAccuracyInput.value) : null,
    operation: el.goalOperationSelect.value,
    note: el.goalNoteInput.value.trim(),
  };
  saveData();
  loadGoalEditor();
  refreshHomeStudentInfo();
  showToast('Markmið vistuð.', 'success');
}

function clearGoal() {
  const student = el.goalStudentSelect.value;
  if (!student) return;
  delete state.data.goals[student];
  saveData();
  loadGoalEditor();
  refreshHomeStudentInfo();
  showToast('Markmið eytt.', 'warning');
}

function populateSessionsTable() {
  const tbody = el.sessionsTable.querySelector('tbody');
  tbody.innerHTML = '';
  const sessions = [...state.data.sessions].reverse();
  sessions.forEach(s => {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${formatDate(s.date)}</td><td>${s.student}</td><td>${s.durationMin}</td><td>${s.operation}</td><td>${s.difficulty}</td><td>${s.correct}</td><td>${s.incorrect}</td><td>${s.cpm.toFixed(1)}</td><td>${s.accuracy.toFixed(0)}%</td>`;
    tbody.appendChild(tr);
  });
}

function drawChart() {
  const canvas = el.progressChart;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const sessions = state.data.sessions.slice(-12);
  if (!sessions.length) {
    ctx.fillStyle = getCss('--muted');
    ctx.font = '16px Arial';
    ctx.fillText('Engin gögn til að teikna graf.', 20, 40);
    return;
  }
  const pad = 40;
  const maxY = Math.max(10, ...sessions.map(s => Math.max(s.cpm, s.accuracy/10)));
  ctx.strokeStyle = getCss('--border');
  ctx.lineWidth = 1;
  for (let i = 0; i < 5; i++) {
    const y = pad + ((canvas.height - pad * 2) / 4) * i;
    ctx.beginPath(); ctx.moveTo(pad, y); ctx.lineTo(canvas.width - pad, y); ctx.stroke();
  }
  plotLine(ctx, sessions.map(s => s.cpm), maxY, canvas, pad, getCss('--primary'));
  plotLine(ctx, sessions.map(s => s.accuracy / 10), maxY, canvas, pad, getCss('--success'));
  ctx.fillStyle = getCss('--text');
  ctx.font = '12px Arial';
  ctx.fillText('Blátt: rétt á mínútu', pad, canvas.height - 12);
  ctx.fillText('Grænt: nákvæmni / 10', pad + 160, canvas.height - 12);
}

function plotLine(ctx, values, maxY, canvas, pad, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  values.forEach((val, i) => {
    const x = pad + (i * (canvas.width - pad * 2)) / Math.max(values.length - 1, 1);
    const y = canvas.height - pad - (val / maxY) * (canvas.height - pad * 2);
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.stroke();
}

function exportCsv() {
  const header = ['date','student','durationMin','operation','difficulty','mode','correct','incorrect','cpm','accuracy','bestStreak'];
  const rows = state.data.sessions.map(s => header.map(key => s[key]));
  downloadBlob([header.join(','), ...rows.map(r => r.join(','))].join('\n'), 'math_sessions.csv', 'text/csv;charset=utf-8;');
}

function exportJson() {
  downloadBlob(JSON.stringify(state.data, null, 2), 'math_data_backup.json', 'application/json');
}

function printReport() {
  window.print();
}

function clearAllData() {
  if (!confirm('Ertu viss um að þú viljir eyða öllum gögnum?')) return;
  state.data = defaultData();
  saveData();
  state.teacherUnlocked = false;
  refreshAllUi();
  refreshTeacherArea();
  showToast('Öllum gögnum eytt.', 'warning');
}

function openTab(tabId) {
  document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.toggle('active', btn.dataset.tab === tabId));
  document.querySelectorAll('.tab-panel').forEach(panel => panel.classList.toggle('active', panel.id === tabId));
}

function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === id));
  if (id === 'gameScreen') setTimeout(() => el.answerInput.focus(), 50);
}

function showToast(msg, kind='neutral') {
  setFeedback(msg, kind === 'success' ? 'success' : kind === 'warning' ? 'warning' : 'neutral');
}

function formatRemaining(ms) {
  const total = Math.ceil(ms / 1000);
  const m = Math.floor(total / 60).toString().padStart(2, '0');
  const s = (total % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

function formatDate(iso) {
  const d = new Date(iso);
  return d.toLocaleString('is-IS');
}

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function downloadBlob(content, filename, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function registerServiceWorker() {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
}

async function installApp() {
  if (!state.deferredPrompt) return;
  state.deferredPrompt.prompt();
  await state.deferredPrompt.userChoice;
  state.deferredPrompt = null;
  el.installBtn.classList.add('hidden');
}

function toggleTheme() {
  state.data.settings.theme = state.data.settings.theme === 'dark' ? 'light' : 'dark';
  saveData();
  applyTheme();
  drawChart();
}

function applyTheme() {
  document.body.classList.toggle('dark', state.data.settings.theme === 'dark');
}

function getCss(name) {
  return getComputedStyle(document.body).getPropertyValue(name).trim();
}

function playTone(enabled, frequency = 440, duration = 0.08) {
  if (!enabled) return;
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = frequency;
    gain.gain.value = 0.04;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
    osc.onended = () => ctx.close();
  } catch {}
}
