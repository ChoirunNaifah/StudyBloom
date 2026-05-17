// /script.js

const QUOTES = [
  "The secret of getting ahead is getting started.",
  "It always seems impossible until it's done.",
  "Focus on being productive instead of busy.",
  "Small daily improvements are the key to staggering long-term results.",
  "Study while others are sleeping; work while others are loafing.",
  "Grow at your own pace."
];

class StudyBloomApp {
  constructor() {
    this.currentUser = JSON.parse(localStorage.getItem('sb_current_user')) || null;
    this.users = JSON.parse(localStorage.getItem('sb_users')) || {};
    
    this.pomoState = {
      timer: null,
      timeLeft: 25 * 60,
      totalTime: 25 * 60,
      isRunning: false,
      mode: 'focus'
    };

    this.audioCtx = null;
    this.init();
  }

  init() {
    // Sembunyikan loading screen segera agar terasa cepat
    const loadingEl = document.getElementById('loading');
    if (loadingEl) loadingEl.style.display = 'none';

    lucide.createIcons();
    this.setupAuthListeners();
    
    if (this.currentUser) {
      this.showApp();
    } else {
      this.showAuth();
    }
  }

  // ---- AUTH SYSTEM ----
  setupAuthListeners() {
    const showRegister = document.getElementById('show-register');
    const showLogin = document.getElementById('show-login');
    const loginFormDiv = document.getElementById('login-form-div');
    const registerFormDiv = document.getElementById('register-form-div');

    showRegister.addEventListener('click', (e) => {
      e.preventDefault();
      loginFormDiv.style.display = 'none';
      registerFormDiv.style.display = 'block';
    });

    showLogin.addEventListener('click', (e) => {
      e.preventDefault();
      registerFormDiv.style.display = 'none';
      loginFormDiv.style.display = 'block';
    });

    document.getElementById('login-form').addEventListener('submit', (e) => {
      e.preventDefault();
      this.handleLogin();
    });

    document.getElementById('register-form').addEventListener('submit', (e) => {
      e.preventDefault();
      this.handleRegister();
    });

    document.getElementById('logout-btn').addEventListener('click', () => {
      this.handleLogout();
    });
  }

  handleRegister() {
    const username = document.getElementById('reg-username').value.trim();
    const password = document.getElementById('reg-password').value;

    if (this.users[username]) {
      this.showToast("Username already exists!");
      return;
    }

    const newUser = {
      username,
      password,
      profile: {
        avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${username}`,
        displayName: username
      },
      tasks: [
        { id: Date.now(), title: "Welcome to StudyBloom!", date: new Date().toISOString().split('T')[0], priority: "Medium", completed: false }
      ],
      notes: [
        { id: Date.now(), title: "Quick Note", tag: "General", content: "Tap here to edit your first note.", date: new Date().toLocaleDateString() }
      ],
      stats: {
        completedToday: 0,
        focusMinutes: 0,
        lastDate: new Date().toLocaleDateString(),
        history: {} // { 'date': minutes }
      }
    };

    this.users[username] = newUser;
    this.saveUsers();
    this.showToast("Account created! Please login.");
    document.getElementById('show-login').click();
    document.getElementById('register-form').reset();
  }

  handleLogin() {
    const username = document.getElementById('login-username').value.trim();
    const password = document.getElementById('login-password').value;

    const user = this.users[username];
    if (user && user.password === password) {
      this.currentUser = username;
      localStorage.setItem('sb_current_user', JSON.stringify(username));
      this.showToast(`Welcome back, ${username}!`);
      this.showApp();
    } else {
      this.showToast("Invalid username or password.");
    }
  }

  handleLogout() {
    this.currentUser = null;
    localStorage.removeItem('sb_current_user');
    clearInterval(this.pomoState.timer);
    this.pomoState.isRunning = false;
    document.getElementById('bg-audio').pause();
    document.getElementById('visualizer').classList.remove('active');
    this.showAuth();
  }

  showAuth() {
    document.getElementById('auth-view').classList.add('active');
    document.getElementById('main-app').style.display = 'none';
  }

  showApp() {
    document.getElementById('auth-view').classList.remove('active');
    document.getElementById('main-app').style.display = 'flex';
    this.initAppLogic();
  }

  // ---- APP LOGIC ----
  initAppLogic() {
    const user = this.userData;
    // Sync stats for new day
    const today = new Date().toLocaleDateString();
    if (user.stats.lastDate !== today) {
      user.stats.completedToday = 0;
      user.stats.focusMinutes = 0;
      user.stats.lastDate = today;
      this.saveUsers();
    }

    // Tab Setup
    document.querySelectorAll('.nav-btn').forEach(btn => {
      if (btn.dataset.target) {
        btn.onclick = () => this.switchTab(btn.dataset.target);
      }
    });

    // Profile Interaction
    document.getElementById('change-avatar').onclick = () => this.randomizeAvatar();
    document.getElementById('username-input').onblur = (e) => {
      user.profile.displayName = e.target.value || user.username;
      this.saveUsers();
      this.renderDashboard();
    };

    // Initialize Components
    this.renderDashboard();
    this.initPomodoro();
    this.initTodos();
    this.initNotes();
    this.initMusic();

    // Reset views
    this.switchTab('dashboard');
  }

  get userData() {
    return this.users[this.currentUser];
  }

  saveUsers() {
    localStorage.setItem('sb_users', JSON.stringify(this.users));
  }

  switchTab(tabId) {
    document.querySelectorAll('.view').forEach(v => {
      v.classList.remove('active');
      v.style.display = 'none';
    });
    document.querySelectorAll('.nav-btn').forEach(btn => btn.classList.remove('active'));

    const target = document.getElementById(tabId);
    if (target) {
      target.style.display = 'block';
      target.classList.add('active');
    }
    const btn = document.querySelector(`.nav-btn[data-target="${tabId}"]`);
    if (btn) btn.classList.add('active');
    
    if (tabId === 'dashboard') this.renderDashboard();
  }

  // ---- UI RENDERING ----
  renderDashboard() {
    const user = this.userData;
    const hour = new Date().getHours();
    const greet = hour < 12 ? 'Good Morning' : hour < 18 ? 'Good Afternoon' : 'Good Evening';
    
    document.getElementById('greeting').innerText = `${greet}, `;
    document.getElementById('username-input').value = user.profile.displayName;
    document.getElementById('user-avatar').src = user.profile.avatar;
    
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    document.getElementById('current-date').innerText = new Date().toLocaleDateString('en-US', options);

    const todayIndex = new Date().getDay() % QUOTES.length;
    document.getElementById('daily-quote').innerText = `"${QUOTES[todayIndex]}"`;

    document.getElementById('stat-tasks').innerText = user.stats.completedToday;
    document.getElementById('stat-minutes').innerText = user.stats.focusMinutes;

    // Progress Ring
    const goalPercent = Math.min(100, Math.round((user.stats.completedToday / 5) * 100));
    const circle = document.getElementById('goal-progress');
    const radius = 50;
    const circumference = radius * 2 * Math.PI;
    circle.style.strokeDashoffset = circumference - (goalPercent / 100) * circumference;
    document.getElementById('goal-text').innerText = `${goalPercent}%`;

    this.renderWeeklyChart();
    this.renderDashTodos();
  }

  renderWeeklyChart() {
    const chart = document.getElementById('weekly-chart');
    if (!chart) return;
    chart.innerHTML = '';
    const user = this.userData;
    const now = new Date();
    
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(now.getDate() - i);
      const dateKey = d.toLocaleDateString();
      const val = user.stats.history[dateKey] || 0;
      const dayLabel = d.toLocaleDateString('en-US', { weekday: 'short' });
      
      const maxVal = 180; // Scale 3 hours
      const heightPercent = Math.max(5, Math.min(100, (val / maxVal) * 100));
      
      const container = document.createElement('div');
      container.className = 'chart-bar-container';
      container.innerHTML = `
        <div class="chart-bar" style="height: ${heightPercent}%;" data-value="${val}"></div>
        <span class="chart-label">${dayLabel}</span>
      `;
      chart.appendChild(container);
    }
  }

  renderDashTodos() {
    const pending = this.userData.tasks.filter(t => !t.completed).slice(0, 3);
    const container = document.getElementById('dash-todos');
    if (!container) return;
    container.innerHTML = pending.length ? pending.map(t => this.createTodoHTML(t)).join('') : '<p class="empty-state">No urgent tasks.</p>';
    lucide.createIcons();
  }

  // ---- POMODORO ----
  initPomodoro() {
    document.querySelectorAll('.timer-tab').forEach(t => {
      t.onclick = (e) => {
        document.querySelectorAll('.timer-tab').forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        this.setPomoMode(e.target.dataset.mode);
      };
    });

    document.getElementById('pomo-toggle').onclick = () => this.togglePomo();
    document.getElementById('pomo-reset').onclick = () => this.resetPomo();
    this.updatePomoDisplay();
  }

  setPomoMode(mode) {
    this.pomoState.mode = mode;
    this.pomoState.isRunning = false;
    clearInterval(this.pomoState.timer);
    
    if (mode === 'focus') this.pomoState.totalTime = 25 * 60;
    else if (mode === 'short') this.pomoState.totalTime = 5 * 60;
    else if (mode === 'long') this.pomoState.totalTime = 15 * 60;
    
    this.pomoState.timeLeft = this.pomoState.totalTime;
    document.getElementById('pomo-toggle').innerHTML = '<i data-lucide="play"></i> Start';
    this.updatePomoDisplay();
    lucide.createIcons();
  }

  togglePomo() {
    if (this.pomoState.isRunning) {
      clearInterval(this.pomoState.timer);
      this.pomoState.isRunning = false;
      document.getElementById('pomo-toggle').innerHTML = '<i data-lucide="play"></i> Resume';
    } else {
      this.initAudioContext();
      this.pomoState.isRunning = true;
      document.getElementById('pomo-toggle').innerHTML = '<i data-lucide="pause"></i> Pause';
      this.pomoState.timer = setInterval(() => {
        this.pomoState.timeLeft--;
        this.updatePomoDisplay();
        
        if (this.pomoState.timeLeft <= 0) {
          clearInterval(this.pomoState.timer);
          this.pomoState.isRunning = false;
          this.playPomoAlarm();
          
          if (this.pomoState.mode === 'focus') {
             this.recordFocusTime(25);
             this.showToast('Focus session complete!');
          }
          this.setPomoMode(this.pomoState.mode);
        }
      }, 1000);
    }
    lucide.createIcons();
  }

  recordFocusTime(mins) {
    const user = this.userData;
    const today = new Date().toLocaleDateString();
    user.stats.focusMinutes += mins;
    user.stats.history[today] = (user.stats.history[today] || 0) + mins;
    this.saveUsers();
    this.renderDashboard();
  }

  resetPomo() {
    this.setPomoMode(this.pomoState.mode);
  }

  updatePomoDisplay() {
    const m = Math.floor(this.pomoState.timeLeft / 60).toString().padStart(2, '0');
    const s = (this.pomoState.timeLeft % 60).toString().padStart(2, '0');
    document.getElementById('timer-text').innerText = `${m}:${s}`;
    
    const circle = document.getElementById('timer-progress');
    const fraction = this.pomoState.timeLeft / this.pomoState.totalTime;
    circle.style.strokeDashoffset = 879.6 - (fraction * 879.6);
  }

  initAudioContext() {
    if (!this.audioCtx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.audioCtx = new AudioCtx();
    }
    if (this.audioCtx.state === 'suspended') this.audioCtx.resume();
  }

  playPomoAlarm() {
    if (!this.audioCtx) return;
    const soundType = document.getElementById('pomo-sound-select').value;
    const osc = this.audioCtx.createOscillator();
    const gain = this.audioCtx.createGain();
    osc.connect(gain);
    gain.connect(this.audioCtx.destination);

    if (soundType === 'bell') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, this.audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, this.audioCtx.currentTime + 1);
      osc.start();
      osc.stop(this.audioCtx.currentTime + 1);
    } else if (soundType === 'beep') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(440, this.audioCtx.currentTime);
      gain.gain.setValueAtTime(0.3, this.audioCtx.currentTime);
      gain.gain.setValueAtTime(0, this.audioCtx.currentTime + 0.1);
      osc.start();
      osc.stop(this.audioCtx.currentTime + 0.2);
    } else { // gong
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(110, this.audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, this.audioCtx.currentTime + 2);
      osc.start();
      osc.stop(this.audioCtx.currentTime + 2);
    }
  }

  // ---- TODOS ----
  initTodos() {
    const form = document.getElementById('todo-form');
    if (!form) return;
    form.onsubmit = (e) => {
      e.preventDefault();
      const title = document.getElementById('todo-title').value;
      const date = document.getElementById('todo-date').value;
      const priority = document.getElementById('todo-priority').value;
      this.userData.tasks.push({ id: Date.now(), title, date, priority, completed: false });
      this.saveUsers();
      this.renderTodos();
      e.target.reset();
      this.showToast("Task added.");
    };

    document.querySelectorAll('.todo-filter').forEach(f => {
      f.onclick = (e) => {
        document.querySelectorAll('.todo-filter').forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        this.renderTodos(e.target.dataset.filter);
      };
    });
    this.renderTodos();
  }

  renderTodos(filter = 'all') {
    const list = document.getElementById('main-todo-list');
    if (!list) return;
    let tasks = this.userData.tasks;
    if (filter === 'pending') tasks = tasks.filter(t => !t.completed);
    if (filter === 'completed') tasks = tasks.filter(t => t.completed);
    
    list.innerHTML = tasks.length ? tasks.map(t => this.createTodoHTML(t)).join('') : '<p class="empty-state">Nothing here!</p>';
    lucide.createIcons();
  }

  createTodoHTML(task) {
    return `
      <div class="todo-item ${task.completed ? 'completed' : ''}">
        <div class="todo-checkbox ${task.completed ? 'checked' : ''}" onclick="window.app.toggleTodo(${task.id})">
          ${task.completed ? '<i data-lucide="check" style="width:14px;"></i>' : ''}
        </div>
        <div class="todo-content">
          <div class="todo-title">${task.title}</div>
          <div class="todo-meta">
            ${task.date ? `<span>${task.date}</span>` : ''}
            <span class="priority-badge priority-${task.priority}">${task.priority}</span>
          </div>
        </div>
        <button class="btn-icon btn-outline" style="border:none" onclick="window.app.deleteTodo(${task.id})"><i data-lucide="trash-2" style="width:16px"></i></button>
      </div>
    `;
  }

  toggleTodo(id) {
    const task = this.userData.tasks.find(t => t.id === id);
    if (task) {
      task.completed = !task.completed;
      if (task.completed) this.userData.stats.completedToday++;
      else this.userData.stats.completedToday = Math.max(0, this.userData.stats.completedToday - 1);
      this.saveUsers();
      this.renderTodos(document.querySelector('.todo-filter.active')?.dataset.filter || 'all');
      this.renderDashboard();
    }
  }

  deleteTodo(id) {
    const taskId = Number(id);
    this.userData.tasks = this.userData.tasks.filter(t => t.id !== taskId);
    this.saveUsers();
    this.renderTodos(document.querySelector('.todo-filter.active')?.dataset.filter || 'all');
    this.renderDashboard();
    this.showToast("Task deleted.");
  }

  // ---- NOTES ----
  initNotes() {
    const form = document.getElementById('note-form');
    if (!form) return;
    form.onsubmit = (e) => {
      e.preventDefault();
      const id = document.getElementById('note-id').value;
      const title = document.getElementById('note-ti').value;
      const tag = document.getElementById('note-tag').value;
      const content = document.getElementById('note-content').value;

      if (id) {
        const noteId = Number(id);
        const note = this.userData.notes.find(n => n.id === noteId);
        if (note) Object.assign(note, { title, tag, content, date: new Date().toLocaleDateString() });
      } else {
        this.userData.notes.unshift({ id: Date.now(), title, tag, content, date: new Date().toLocaleDateString() });
      }
      this.saveUsers();
      this.renderNotes();
      this.closeNoteModal();
    };

    const search = document.getElementById('note-search');
    if (search) search.oninput = (e) => this.renderNotes(e.target.value);
    this.renderNotes();
  }

  renderNotes(query = '') {
    const grid = document.getElementById('notes-grid');
    if (!grid) return;
    const filtered = this.userData.notes.filter(n => 
      n.title.toLowerCase().includes(query.toLowerCase()) || 
      n.content.toLowerCase().includes(query.toLowerCase()) ||
      n.tag.toLowerCase().includes(query.toLowerCase())
    );
    grid.innerHTML = filtered.length ? filtered.map(n => `
      <div class="note-card" onclick="window.app.editNote(${n.id})">
        <span class="note-tag">${n.tag}</span>
        <h4 class="note-title">${n.title}</h4>
        <p class="note-preview">${n.content}</p>
        <div class="note-footer">
          <span>${n.date}</span>
          <div class="note-actions">
            <button class="btn-icon delete-note-btn" style="background:transparent; border:none; padding: 5px; cursor: pointer;" onclick="event.stopPropagation(); window.app.deleteNote(${n.id})">
              <i data-lucide="trash-2" style="width:16px"></i>
            </button>
          </div>
        </div>
      </div>
    `).join('') : '<p class="empty-state">No notes found.</p>';
    lucide.createIcons();
  }

  editNote(id) {
    const note = this.userData.notes.find(n => n.id === id);
    if (note) this.openNoteModal(note);
  }

  deleteNote(id) {
    if (confirm("Are you sure you want to delete this note?")) {
      const noteId = Number(id);
      this.userData.notes = this.userData.notes.filter(n => n.id !== noteId);
      this.saveUsers();
      this.renderNotes();
      this.showToast("Note deleted successfully.");
    }
  }

  openNoteModal(note = null) {
    const modal = document.getElementById('note-modal');
    const form = document.getElementById('note-form');
    if (!modal || !form) return;
    form.reset();
    if (note) {
      document.getElementById('note-id').value = note.id;
      document.getElementById('note-ti').value = note.title;
      document.getElementById('note-tag').value = note.tag;
      document.getElementById('note-content').value = note.content;
    } else {
      document.getElementById('note-id').value = "";
    }
    modal.classList.add('active');
  }

  closeNoteModal() {
    const modal = document.getElementById('note-modal');
    if (modal) modal.classList.remove('active');
  }

  // ---- MUSIC ----
  initMusic() {
    const audio = document.getElementById('bg-audio');
    const playBtn = document.getElementById('music-play-btn');
    const selector = document.getElementById('music-select');
    const viz = document.getElementById('visualizer');

    if (!audio || !playBtn || !selector) return;

    selector.onchange = (e) => {
      const opt = e.target.options[e.target.selectedIndex];
      audio.src = opt.dataset.src;
      document.getElementById('music-icon-bg').style.background = opt.dataset.color;
      document.getElementById('music-icon').setAttribute('data-lucide', opt.dataset.icon);
      lucide.createIcons();
      if (!audio.paused) audio.play();
    };

    playBtn.onclick = () => {
      if (audio.paused) {
        audio.play().then(() => viz.classList.add('active'));
        playBtn.innerHTML = '<i data-lucide="pause"></i>';
      } else {
        audio.pause();
        viz.classList.remove('active');
        playBtn.innerHTML = '<i data-lucide="play"></i>';
      }
      lucide.createIcons();
    };

    const volume = document.getElementById('music-volume');
    if (volume) volume.oninput = (e) => audio.volume = e.target.value;
  }

  randomizeAvatar() {
    const seeds = ['Felix', 'Aneka', 'Mason', 'Luna', 'Cookie', 'Willow', 'Oliver'];
    const randomSeed = seeds[Math.floor(Math.random() * seeds.length)];
    this.userData.profile.avatar = `https://api.dicebear.com/7.x/avataaars/svg?seed=${randomSeed}`;
    this.saveUsers();
    this.renderDashboard();
  }

  showToast(msg) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = `<i data-lucide="info" style="color:var(--primary)"></i><span>${msg}</span>`;
    container.appendChild(toast);
    lucide.createIcons();
    setTimeout(() => {
      toast.classList.add('hide');
      setTimeout(() => toast.remove(), 300);
    }, 3000);
  }
}

window.app = new StudyBloomApp();
