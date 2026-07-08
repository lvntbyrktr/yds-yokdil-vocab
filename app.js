const DAY_COUNT = 20;
const WORDS_PER_DAY = 20;
const STORAGE_KEY = "ydsYokdilVocabularyProgress";

const app = document.querySelector("#app");
const title = document.querySelector("#screenTitle");
const backButton = document.querySelector("#backButton");
const resetButton = document.querySelector("#resetButton");
const navButtons = document.querySelectorAll(".nav-button");

let route = { name: "home" };
let flashState = null;
let quizState = null;
let matchState = null;

const defaultProgress = {
  xp: 0,
  streak: 0,
  lastStudyDate: "",
  known: {},
  weak: {},
  reviewLater: {},
  completedDays: {}
};

let progress = loadProgress();

function loadProgress() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) return structuredClone(defaultProgress);

  try {
    return { ...structuredClone(defaultProgress), ...JSON.parse(saved) };
  } catch {
    return structuredClone(defaultProgress);
  }
}

function saveProgress() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
}

function getAllWords() {
  return vocabulary.flatMap(day => day.words.map(word => ({ ...word, day: day.day })));
}

function getDay(dayNumber) {
  return vocabulary.find(day => day.day === dayNumber) || { day: dayNumber, words: [] };
}

function getWordId(word) {
  return `day-${word.day}:${word.word}`;
}

function getTodayKey() {
  return new Date().toISOString().slice(0, 10);
}

function shuffle(items) {
  return [...items].sort(() => Math.random() - 0.5);
}

function sample(items, count) {
  return shuffle(items).slice(0, count);
}

function setRoute(name, params = {}) {
  route = { name, ...params };
  flashState = null;
  quizState = null;
  matchState = null;
  render();
}

function render() {
  updateNavigation();
  backButton.classList.toggle("is-hidden", route.name === "home");

  const renderers = {
    home: renderHome,
    day: renderDay,
    flash: renderFlashcards,
    quiz: renderQuiz,
    match: renderMatching,
    weak: renderWeakWords,
    "flash-weak": renderWeakFlashcards,
    "quiz-weak": renderWeakQuiz
  };

  renderers[route.name]();
}

function updateNavigation() {
  navButtons.forEach(button => {
    button.classList.toggle("is-active", button.dataset.route === route.name);
  });
}

function makeStat(value, label) {
  const template = document.querySelector("#statTemplate");
  const node = template.content.cloneNode(true);
  node.querySelector(".stat-value").textContent = value;
  node.querySelector(".stat-label").textContent = label;
  return node;
}

function getCompletionStats() {
  const words = getAllWords();
  const learnedCount = words.filter(word => progress.known[getWordId(word)]).length;
  const totalAvailable = words.length;
  const expectedTotal = DAY_COUNT * WORDS_PER_DAY;
  const percent = expectedTotal ? Math.round((learnedCount / expectedTotal) * 100) : 0;

  return { words, learnedCount, totalAvailable, expectedTotal, percent };
}

function renderHome() {
  title.textContent = "Vocabulary Coach";
  const stats = getCompletionStats();

  app.innerHTML = `
    <section class="hero-panel">
      <div>
        <h2>Total Progress</h2>
        <div class="progress-track" aria-label="Total progress">
          <div class="progress-fill" style="width: ${stats.percent}%"></div>
        </div>
      </div>
      <div class="stats-grid" id="statsGrid"></div>
    </section>
    <section class="panel">
      <h2>Study Days</h2>
      <div class="day-grid" id="dayGrid"></div>
    </section>
  `;

  const statsGrid = document.querySelector("#statsGrid");
  statsGrid.append(
    makeStat(`${stats.learnedCount}/${stats.expectedTotal}`, "Words"),
    makeStat(progress.xp, "XP"),
    makeStat(progress.streak, "Streak")
  );

  const dayGrid = document.querySelector("#dayGrid");
  for (let day = 1; day <= DAY_COUNT; day += 1) {
    const dayData = getDay(day);
    const learned = dayData.words.filter(word => progress.known[getWordId({ ...word, day })]).length;
    const button = document.createElement("button");
    button.className = "day-button";
    button.classList.toggle("is-complete", progress.completedDays[day]);
    button.innerHTML = `<span>Day ${day}</span><small>${learned}/${WORDS_PER_DAY} learned${dayData.words.length ? "" : " · add words later"}</small>`;
    button.addEventListener("click", () => setRoute("day", { day }));
    dayGrid.append(button);
  }
}

function renderDay() {
  const dayData = getDay(route.day);
  title.textContent = `Day ${route.day}`;

  if (!dayData.words.length) {
    app.innerHTML = `
      <section class="panel empty-state">
        <h2>Day ${route.day} is ready for words</h2>
        <p class="muted">Add 20 words for this day in words.js using the same structure as Day 1.</p>
      </section>
    `;
    return;
  }

  app.innerHTML = `
    <section class="panel">
      <div class="mode-row">
        <button class="secondary-button" id="flashButton">Flashcards</button>
        <button class="secondary-button" id="quizButton">Quiz</button>
        <button class="secondary-button" id="matchButton">Match</button>
      </div>
    </section>
    <section class="word-list" id="wordList"></section>
  `;

  document.querySelector("#flashButton").addEventListener("click", () => setRoute("flash", { day: route.day }));
  document.querySelector("#quizButton").addEventListener("click", () => setRoute("quiz", { day: route.day }));
  document.querySelector("#matchButton").addEventListener("click", () => setRoute("match", { day: route.day }));

  const wordList = document.querySelector("#wordList");
  dayData.words.forEach(word => {
    const card = document.createElement("article");
    card.className = "word-card";
    card.innerHTML = `
      <button class="word-summary">
        <span>${word.word}</span>
        <span>+</span>
      </button>
      <div class="word-details">
        <p class="meaning">${word.meaning}</p>
        ${renderPills("Synonyms", word.synonyms)}
        ${renderPills("Antonyms", word.antonyms)}
        ${word.example ? `<p class="detail-line"><strong>Example:</strong> ${word.example}</p>` : ""}
      </div>
    `;
    card.querySelector(".word-summary").addEventListener("click", () => {
      card.classList.toggle("is-open");
      card.querySelector(".word-summary span:last-child").textContent = card.classList.contains("is-open") ? "−" : "+";
    });
    wordList.append(card);
  });
}

function renderPills(label, values = []) {
  if (!values.length) return "";
  return `
    <p class="detail-line"><strong>${label}:</strong></p>
    <div class="pill-row">${values.map(value => `<span class="pill">${value}</span>`).join("")}</div>
  `;
}

function createFlashState(words) {
  return { words: shuffle(words), index: 0, isShowingMeaning: false, done: false };
}

function renderFlashcards() {
  const words = getDay(route.day).words.map(word => ({ ...word, day: route.day }));
  title.textContent = `Day ${route.day} Flashcards`;
  renderFlashcardScreen(words, () => setRoute("day", { day: route.day }));
}

function renderWeakFlashcards() {
  title.textContent = "Weak Review";
  renderFlashcardScreen(getWeakWords(), () => setRoute("weak"));
}

function renderFlashcardScreen(words, doneRoute) {
  if (!words.length) {
    renderEmptyWeakState();
    return;
  }

  if (!flashState) flashState = createFlashState(words);
  const word = flashState.words[flashState.index];

  if (flashState.done) {
    renderCompletion(`Nice work. You reviewed ${flashState.words.length} words.`, doneRoute);
    return;
  }

  app.innerHTML = `
    <section class="study-card ${flashState.isShowingMeaning ? "is-flipped" : ""}">
      <p class="muted">${flashState.index + 1} / ${flashState.words.length}</p>
      <h2 class="big-word">${word.word}</h2>
      ${flashState.isShowingMeaning ? `
        <p class="meaning">${word.meaning}</p>
        <p class="muted">${word.example || ""}</p>
      ` : `<p class="muted">Tap to reveal the meaning.</p>`}
    </section>
    <section class="panel" id="flashActions"></section>
  `;

  const actions = document.querySelector("#flashActions");
  if (!flashState.isShowingMeaning) {
    actions.innerHTML = `<button class="primary-button" id="showMeaning">Show Meaning</button>`;
    document.querySelector("#showMeaning").addEventListener("click", () => {
      flashState.isShowingMeaning = true;
      renderFlashcardScreen(words, doneRoute);
    });
    return;
  }

  actions.innerHTML = `
    <div class="action-row">
      <button class="primary-button" data-rating="known">I know</button>
      <button class="secondary-button" data-rating="weak">I don't know</button>
    </div>
    <button class="secondary-button" data-rating="review" style="width: 100%; margin-top: 10px;">Review later</button>
  `;

  actions.querySelectorAll("[data-rating]").forEach(button => {
    button.addEventListener("click", () => rateWord(word, button.dataset.rating, () => {
      flashState.index += 1;
      flashState.isShowingMeaning = false;
      flashState.done = flashState.index >= flashState.words.length;
      renderFlashcardScreen(words, doneRoute);
    }));
  });
}

function rateWord(word, rating, next) {
  const id = getWordId(word);
  updateStreak();

  if (rating === "known") {
    progress.known[id] = true;
    delete progress.weak[id];
    delete progress.reviewLater[id];
    progress.xp += 10;
  }

  if (rating === "weak") {
    progress.weak[id] = true;
    delete progress.known[id];
    progress.xp += 2;
  }

  if (rating === "review") {
    progress.reviewLater[id] = true;
    progress.weak[id] = true;
    progress.xp += 4;
  }

  checkDayCompletion(word.day);
  saveProgress();
  next();
}

function updateStreak() {
  const today = getTodayKey();
  if (progress.lastStudyDate === today) return;

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = yesterday.toISOString().slice(0, 10);

  progress.streak = progress.lastStudyDate === yesterdayKey ? progress.streak + 1 : 1;
  progress.lastStudyDate = today;
}

function checkDayCompletion(dayNumber) {
  const dayData = getDay(dayNumber);
  if (!dayData.words.length) return;

  const complete = dayData.words.every(word => progress.known[getWordId({ ...word, day: dayNumber })]);
  if (complete && !progress.completedDays[dayNumber]) {
    progress.completedDays[dayNumber] = true;
    progress.xp += 50;
  }
}

function createQuizState(words) {
  const questionWords = shuffle(words);
  return {
    words: questionWords,
    index: 0,
    selected: "",
    feedback: "",
    feedbackType: "",
    currentChoices: [],
    done: false
  };
}

function renderQuiz() {
  const words = getDay(route.day).words.map(word => ({ ...word, day: route.day }));
  title.textContent = `Day ${route.day} Quiz`;
  renderQuizScreen(words, () => setRoute("day", { day: route.day }));
}

function renderWeakQuiz() {
  title.textContent = "Weak Quiz";
  renderQuizScreen(getWeakWords(), () => setRoute("weak"));
}

function renderQuizScreen(words, doneRoute) {
  if (!words.length) {
    renderEmptyWeakState();
    return;
  }

  if (!quizState) quizState = createQuizState(words);
  if (quizState.done) {
    renderCompletion("Quiz complete. Your memory got another rep.", doneRoute);
    return;
  }

  const word = quizState.words[quizState.index];
  const askEnglish = quizState.index % 2 === 0;
  if (!quizState.currentChoices.length) {
    const allWords = getAllWords();
    const distractors = sample(allWords.filter(item => item.word !== word.word), 3);
    quizState.currentChoices = shuffle([word, ...distractors]);
  }
  const choices = quizState.currentChoices;
  const prompt = askEnglish ? word.meaning : word.word;

  app.innerHTML = `
    <section class="panel">
      <p class="muted">${quizState.index + 1} / ${quizState.words.length}</p>
      <h2>${askEnglish ? "Choose the English word" : "Choose the Turkish meaning"}</h2>
      <p class="big-word" style="font-size: 1.8rem;">${prompt}</p>
    </section>
    <section class="choice-grid" id="choiceGrid"></section>
    <p class="feedback ${quizState.feedbackType}">${quizState.feedback}</p>
  `;

  const choiceGrid = document.querySelector("#choiceGrid");
  choices.forEach(choice => {
    const button = document.createElement("button");
    const isCorrect = choice.word === word.word;
    button.className = "choice-button";
    button.textContent = askEnglish ? choice.word : choice.meaning;
    if (quizState.selected) {
      button.disabled = true;
      if (isCorrect) button.classList.add("is-correct");
      if (quizState.selected === button.textContent && !isCorrect) button.classList.add("is-wrong");
    }
    button.addEventListener("click", () => {
      quizState.selected = button.textContent;
      quizState.feedback = isCorrect ? "Correct +8 XP" : `Wrong. Correct answer: ${askEnglish ? word.word : word.meaning}`;
      quizState.feedbackType = isCorrect ? "good" : "bad";
      if (isCorrect) {
        updateStreak();
        progress.xp += 8;
        progress.known[getWordId(word)] = true;
        delete progress.weak[getWordId(word)];
      } else {
        progress.weak[getWordId(word)] = true;
      }
      checkDayCompletion(word.day);
      saveProgress();
      renderQuizScreen(words, doneRoute);
      setTimeout(() => {
        quizState.index += 1;
        quizState.selected = "";
        quizState.feedback = "";
        quizState.feedbackType = "";
        quizState.currentChoices = [];
        quizState.done = quizState.index >= quizState.words.length;
        renderQuizScreen(words, doneRoute);
      }, isCorrect ? 1100 : 2200);
    });
    choiceGrid.append(button);
  });
}

function renderMatching() {
  title.textContent = `Day ${route.day} Matching`;
  const words = getDay(route.day).words.map(word => ({ ...word, day: route.day }));
  if (!words.length) {
    renderEmptyWeakState();
    return;
  }

  if (!matchState) {
    const selectedWords = sample(words, Math.min(8, words.length));
    matchState = {
      left: shuffle(selectedWords),
      right: shuffle(selectedWords),
      selectedWord: "",
      lastWord: "",
      lastMeaning: "",
      feedbackType: "",
      readyToComplete: false,
      matched: {},
      feedback: ""
    };
  }

  const completed = Object.keys(matchState.matched).length === matchState.left.length;
  if (completed && matchState.readyToComplete) {
    renderCompletion("Matching complete. Clean set.", () => setRoute("day", { day: route.day }));
    return;
  }

  app.innerHTML = `
    <section class="panel">
      <h2>Match words with meanings</h2>
      <p class="feedback ${matchState.feedbackType}">${matchState.feedback}</p>
    </section>
    <section class="match-board">
      <div class="match-column" id="leftMatches"></div>
      <div class="match-column" id="rightMatches"></div>
    </section>
  `;

  const left = document.querySelector("#leftMatches");
  const right = document.querySelector("#rightMatches");

  matchState.left.forEach(word => {
    const id = getWordId(word);
    const button = document.createElement("button");
    button.className = "match-item";
    button.textContent = word.word;
    button.classList.toggle("is-selected", matchState.selectedWord === id);
    button.classList.toggle("is-correct", matchState.lastWord === id && matchState.feedbackType === "good");
    button.classList.toggle("is-wrong", matchState.lastWord === id && matchState.feedbackType === "bad");
    button.classList.toggle("is-disabled", Boolean(matchState.matched[id]));
    button.addEventListener("click", () => {
      matchState.selectedWord = id;
      matchState.feedback = "";
      matchState.feedbackType = "";
      matchState.lastWord = "";
      matchState.lastMeaning = "";
      renderMatching();
    });
    left.append(button);
  });

  matchState.right.forEach(word => {
    const id = getWordId(word);
    const button = document.createElement("button");
    button.className = "match-item";
    button.textContent = word.meaning;
    button.classList.toggle("is-correct", matchState.lastMeaning === id && matchState.feedbackType === "good");
    button.classList.toggle("is-wrong", matchState.lastMeaning === id && matchState.feedbackType === "bad");
    button.classList.toggle("is-disabled", Boolean(matchState.matched[id]));
    button.addEventListener("click", () => checkMatch(word));
    right.append(button);
  });
}

function checkMatch(word) {
  const id = getWordId(word);
  if (!matchState.selectedWord) {
    matchState.feedback = "Choose an English word first.";
    matchState.feedbackType = "bad";
    matchState.lastWord = "";
    matchState.lastMeaning = id;
    renderMatching();
    return;
  }

  matchState.lastWord = matchState.selectedWord;
  matchState.lastMeaning = id;

  if (matchState.selectedWord === id) {
    matchState.matched[id] = true;
    matchState.feedback = "Correct +6 XP";
    matchState.feedbackType = "good";
    progress.xp += 6;
    updateStreak();
    saveProgress();
  } else {
    matchState.feedback = "Wrong match. Try again.";
    matchState.feedbackType = "bad";
  }

  matchState.selectedWord = "";
  renderMatching();

  const completed = Object.keys(matchState.matched).length === matchState.left.length;
  if (completed) {
    setTimeout(() => {
      if (!matchState) return;
      matchState.readyToComplete = true;
      renderMatching();
    }, 1000);
  }
}

function getWeakWords() {
  return getAllWords().filter(word => progress.weak[getWordId(word)] || progress.reviewLater[getWordId(word)]);
}

function renderWeakWords() {
  title.textContent = "Weak Words";
  const weakWords = getWeakWords();

  if (!weakWords.length) {
    renderEmptyWeakState();
    return;
  }

  app.innerHTML = `
    <section class="panel">
      <h2>${weakWords.length} weak words</h2>
      <div class="action-row">
        <button class="primary-button" id="weakFlash">Flashcards</button>
        <button class="secondary-button" id="weakQuiz">Quiz</button>
      </div>
    </section>
    <section class="word-list" id="wordList"></section>
  `;

  document.querySelector("#weakFlash").addEventListener("click", () => setRoute("flash-weak"));
  document.querySelector("#weakQuiz").addEventListener("click", () => setRoute("quiz-weak"));

  const wordList = document.querySelector("#wordList");
  weakWords.forEach(word => {
    const card = document.createElement("article");
    card.className = "word-card is-open";
    card.innerHTML = `
      <button class="word-summary"><span>${word.word}</span><span>−</span></button>
      <div class="word-details">
        <p class="meaning">${word.meaning}</p>
        <p class="detail-line"><strong>Day:</strong> ${word.day}</p>
      </div>
    `;
    wordList.append(card);
  });
}

function renderEmptyWeakState() {
  app.innerHTML = `
    <section class="panel empty-state">
      <h2>No words here yet</h2>
      <p class="muted">Words marked as “I don't know” or “Review later” will appear here.</p>
      <button class="primary-button" id="goHome">Go Home</button>
    </section>
  `;
  document.querySelector("#goHome").addEventListener("click", () => setRoute("home"));
}

function renderCompletion(message, nextRoute) {
  app.innerHTML = `
    <section class="hero-panel empty-state">
      <h2>Session Complete</h2>
      <p>${message}</p>
      <p class="meaning">XP: ${progress.xp} · Streak: ${progress.streak}</p>
      <button class="primary-button" id="continueButton">Continue</button>
    </section>
  `;
  document.querySelector("#continueButton").addEventListener("click", nextRoute);
}

backButton.addEventListener("click", () => {
  if (route.name === "day") setRoute("home");
  else if (route.day) setRoute("day", { day: route.day });
  else setRoute("home");
});

resetButton.addEventListener("click", () => {
  const shouldReset = confirm("Reset all local progress?");
  if (!shouldReset) return;
  progress = structuredClone(defaultProgress);
  saveProgress();
  setRoute("home");
});

navButtons.forEach(button => {
  button.addEventListener("click", () => setRoute(button.dataset.route));
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("service-worker.js");
  });
}

render();
