// Smart Study Planner - Local Storage App
// Works standalone: open index.html in browser

const LS_KEY = 'smartStudyData_v1';

let data = {
  goals: [] // each goal: { id, title, desc, createdAt, dueDateISO, reminderISO, tasks: [{id,title,done,createdAt}], notifiedReminders: [] }
};

const goalForm = document.getElementById('goalForm');
const goalTitle = document.getElementById('goalTitle');
const goalDue = document.getElementById('goalDue');
const goalTime = document.getElementById('goalTime');
const goalDesc = document.getElementById('goalDesc');
const reminderDate = document.getElementById('reminderDate');

const goalsList = document.getElementById('goalsList');
const statsContent = document.getElementById('statsContent');
const searchInput = document.getElementById('searchInput');
const sortSelect = document.getElementById('sortSelect');
const clearAllBtn = document.getElementById('clearAllBtn');
const importDemo = document.getElementById('importDemo');

const editModal = document.getElementById('editModal');
const editTitle = document.getElementById('editTitle');
const editDue = document.getElementById('editDue');
const editTime = document.getElementById('editTime');
const editDesc = document.getElementById('editDesc');
const editReminder = document.getElementById('editReminder');
const saveEdit = document.getElementById('saveEdit');
const cancelEdit = document.getElementById('cancelEdit');

let editingGoalId = null;

// Utilities
const uid = () => '_' + Math.random().toString(36).slice(2, 9);
const nowISO = () => (new Date()).toISOString();

function loadData() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) data = JSON.parse(raw);
  } catch (e) {
    console.error('Load failed', e);
  }
}

function saveData() {
  localStorage.setItem(LS_KEY, JSON.stringify(data));
}

// Renderers
function render() {
  renderGoals();
  renderStats();
}

function renderStats() {
  const totalGoals = data.goals.length;
  let totalTasks = 0, completed = 0;
  let upcoming = 0;
  const now = new Date();
  data.goals.forEach(g => {
    g.tasks.forEach(t => {
      totalTasks++;
      if (t.done) completed++;
    });
    if (g.dueDateISO) {
      const d = new Date(g.dueDateISO);
      const diff = (d - now) / (1000*60*60*24);
      if (diff <= 7 && diff >= 0) upcoming++;
    }
  });
  statsContent.innerHTML = `
    <div class="small">Goals: <strong>${totalGoals}</strong></div>
    <div class="small">Tasks: <strong>${totalTasks}</strong></div>
    <div class="small">Completed: <strong>${completed}</strong></div>
    <div class="small">Due this week: <strong>${upcoming}</strong></div>
  `;
}

function formatDateShort(iso){
  if(!iso) return '-';
  const d = new Date(iso);
  return d.toLocaleString();
}

function renderGoals() {
  const q = searchInput.value.trim().toLowerCase();
  let goals = [...data.goals];

  // search filter
  if (q) {
    goals = goals.filter(g => {
      if (g.title.toLowerCase().includes(q) || (g.desc||'').toLowerCase().includes(q)) return true;
      if (g.tasks.some(t=>t.title.toLowerCase().includes(q))) return true;
      return false;
    });
  }

  // sort
  const s = sortSelect.value;
  if (s === 'newest') goals.sort((a,b)=> new Date(b.createdAt) - new Date(a.createdAt));
  if (s === 'oldest') goals.sort((a,b)=> new Date(a.createdAt) - new Date(b.createdAt));
  if (s === 'duedate') goals.sort((a,b)=>{
    if(!a.dueDateISO) return 1;
    if(!b.dueDateISO) return -1;
    return new Date(a.dueDateISO) - new Date(b.dueDateISO);
  });
  if (s === 'progress') goals.sort((a,b)=>{
    const pa = progressOf(a), pb = progressOf(b);
    return pa - pb;
  });

  goalsList.innerHTML = '';
  if (goals.length === 0) {
    goalsList.innerHTML = `<div class="card small">No goals yet. Add one on the left.</div>`;
    return;
  }

  goals.forEach(g => {
    const el = document.createElement('div');
    el.className = 'card goal-card';

    const head = document.createElement('div');
    head.className = 'goal-header';
    head.innerHTML = `
      <div>
        <div class="goal-title">${escapeHTML(g.title)}</div>
        <div class="goal-meta small">${escapeHTML(g.desc || '')}</div>
        <div class="goal-meta small">Due: ${g.dueDateISO ? formatDateShort(g.dueDateISO) : '-'}</div>
      </div>
      <div style="text-align:right">
        <div class="small">Created: ${new Date(g.createdAt).toLocaleString()}</div>
        <div style="margin-top:8px">
          <button data-id="${g.id}" class="btn addTaskBtn">+ Task</button>
          <button data-id="${g.id}" class="btn editBtn">Edit</button>
          <button data-id="${g.id}" class="btn" style="color:#ff8b8b" title="Delete goal">Delete</button>
        </div>
      </div>
    `;
    el.appendChild(head);

    // progress
    const progressWrap = document.createElement('div');
    progressWrap.innerHTML = `<div class="progress-bar"><div class="progress-inner" style="width:${progressOf(g)}%"></div></div>
      <div class="small" style="margin-top:6px">Progress: ${progressOf(g)}% (${g.tasks.filter(t=>t.done).length}/${g.tasks.length})</div>
    `;
    el.appendChild(progressWrap);

    // tasks
    const tasksWrap = document.createElement('div');
    tasksWrap.className = 'tasks';
    g.tasks.forEach(task => {
      const tdiv = document.createElement('div');
      tdiv.className = 'task';
      tdiv.innerHTML = `
        <input type="checkbox" data-goal="${g.id}" data-task="${task.id}" ${task.done ? 'checked':''}/>
        <div class="title">${escapeHTML(task.title)}</div>
        <div class="meta small">${new Date(task.createdAt).toLocaleString()}</div>
        <div class="task-actions">
          <button data-goal="${g.id}" data-task="${task.id}" class="btn editTask">Edit</button>
          <button data-goal="${g.id}" data-task="${task.id}" class="btn" style="color:#ff8b8b">Del</button>
        </div>
      `;
      tasksWrap.appendChild(tdiv);
    });

    // add task inline
    const addInline = document.createElement('div');
    addInline.className = 'input-inline';
    addInline.innerHTML = `
      <input placeholder="New task title" data-goal="${g.id}" class="taskInput" />
      <button data-goal="${g.id}" class="btn addTaskInline">Add</button>
    `;

    el.appendChild(tasksWrap);
    el.appendChild(addInline);

    goalsList.appendChild(el);
  });

  // wire up handlers
  document.querySelectorAll('.addTaskBtn').forEach(b => b.onclick = () => {
    const id = b.dataset.id;
    const title = prompt('Task title');
    if (title) {
      addTask(id, title);
    }
  });

  document.querySelectorAll('.addTaskInline').forEach(b => {
    b.onclick = () => {
      const id = b.dataset.goal;
      const inp = document.querySelector(`.taskInput[data-goal="${id}"]`);
      const val = inp.value.trim();
      if (!val) return;
      addTask(id, val);
      inp.value = '';
    };
  });

  document.querySelectorAll('.editBtn').forEach(b => {
    b.onclick = () => openEditModal(b.dataset.id);
  });

  document.querySelectorAll('.btn[title="Delete goal"]').forEach(b => {
    b.onclick = () => {
      if (confirm('Delete this goal and its tasks?')) {
        deleteGoal(b.dataset.id);
      }
    };
  });

  document.querySelectorAll('.task input[type="checkbox"]').forEach(ch => {
    ch.onchange = e => {
      toggleTaskDone(ch.dataset.goal, ch.dataset.task, ch.checked);
    };
  });

  document.querySelectorAll('.task .btn[style*="Del"]').forEach(b => {
    b.onclick = () => {
      if(confirm('Delete task?')) deleteTask(b.dataset.goal, b.dataset.task);
    };
  });

  document.querySelectorAll('.task .editTask').forEach(b => {
    b.onclick = () => {
      const gId = b.dataset.goal, tId = b.dataset.task;
      const g = data.goals.find(x=>x.id===gId);
      if(!g) return;
      const t = g.tasks.find(x=>x.id===tId);
      const newTitle = prompt('Edit task title', t.title);
      if(newTitle!=null){
        t.title = newTitle.trim();
        saveData(); render();
      }
    };
  });
}

// progress percent (rounded)
function progressOf(g){
  if(!g.tasks || g.tasks.length===0) return 0;
  const done = g.tasks.filter(t=>t.done).length;
  return Math.round((done / g.tasks.length) * 100);
}

// actions
function addGoalFromForm(evt){
  evt.preventDefault();
  const title = goalTitle.value.trim();
  if(!title) return alert('Add a title');
  const id = uid();
  const createdAt = nowISO();
  const dueDateISO = combineDateTimeISO(goalDue.value, goalTime.value);
  const reminderISO = reminderDate.value ? new Date(reminderDate.value).toISOString() : null;
  data.goals.push({
    id, title, desc: goalDesc.value.trim(), createdAt, dueDateISO, reminderISO,
    tasks: [], notifiedReminders: []
  });
  saveData();
  goalForm.reset();
  render();
}

function combineDateTimeISO(dateStr, timeStr){
  if(!dateStr) return null;
  if(!timeStr) timeStr = '00:00';
  // produce local datetime string and convert to ISO
  const iso = new Date(dateStr + 'T' + timeStr).toISOString();
  return iso;
}

function addTask(goalId, title){
  const g = data.goals.find(x=>x.id===goalId);
  if(!g) return;
  g.tasks.push({ id: uid(), title: title.trim(), done:false, createdAt: nowISO() });
  saveData();
  render();
}

function toggleTaskDone(goalId, taskId, done){
  const g = data.goals.find(x=>x.id===goalId);
  if(!g) return;
  const t = g.tasks.find(x=>x.id===taskId);
  if(!t) return;
  t.done = done;
  saveData();
  render();
}

function deleteTask(goalId, taskId){
  const g = data.goals.find(x=>x.id===goalId);
  if(!g) return;
  g.tasks = g.tasks.filter(t=>t.id !== taskId);
  saveData(); render();
}

function deleteGoal(goalId){
  data.goals = data.goals.filter(g=>g.id !== goalId);
  saveData(); render();
}

// Edit modal
function openEditModal(goalId){
  const g = data.goals.find(x=>x.id===goalId);
  if(!g) return;
  editingGoalId = goalId;
  editTitle.value = g.title;
  editDue.value = g.dueDateISO ? new Date(g.dueDateISO).toISOString().slice(0,10) : '';
  editTime.value = g.dueDateISO ? new Date(g.dueDateISO).toISOString().slice(11,16) : '';
  editDesc.value = g.desc || '';
  editReminder.value = g.reminderISO ? new Date(g.reminderISO).toISOString().slice(0,16) : '';
  editModal.classList.remove('hidden');
}

function closeEditModal(){
  editingGoalId = null;
  editModal.classList.add('hidden');
}

function saveEditHandler(){
  if(!editingGoalId) return;
  const g = data.goals.find(x=>x.id===editingGoalId);
  if(!g) return;
  g.title = editTitle.value.trim();
  g.desc = editDesc.value.trim();
  g.dueDateISO = combineDateTimeISO(editDue.value, editTime.value);
  g.reminderISO = editReminder.value ? new Date(editReminder.value).toISOString() : null;
  saveData(); render(); closeEditModal();
}

// small helper
function escapeHTML(s){ if(!s) return ''; return s.replace(/[&<>"']/g, m=> ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":"&#39;"}[m])); }

// Reminders & notifications
function askNotificationPermission(){
  if(!("Notification" in window)) return;
  if(Notification.permission === "default") Notification.requestPermission().then(p => {
    console.log('Notification permission:', p);
  });
}

function checkReminders(){
  const now = new Date();
  data.goals.forEach(g => {
    if(!g.reminderISO) return;
    // if already notified for same reminder, skip
    if(!g.notifiedReminders) g.notifiedReminders = [];
    if(g.notifiedReminders.includes(g.reminderISO)) return;

    const rDate = new Date(g.reminderISO);
    // trigger if reminder time <= now + 1 minute (to avoid missing close times)
    if(rDate <= now){
      // show notification or alert
      const title = `Reminder: ${g.title}`;
      const body = g.desc ? g.desc : 'Study goal reminder';
      if (Notification && Notification.permission === 'granted') {
        try {
          new Notification(title, { body });
        } catch(e){
          alert(`${title}\n${body}`);
        }
      } else {
        alert(`${title}\n${body}`);
      }
      g.notifiedReminders.push(g.reminderISO);
      saveData();
      render();
    }
  });
}

// demo content
function loadDemo(){
  data = {
    goals: [
      {
        id: uid(),
        title: "Algorithms revision - Week 1",
        desc: "Arrays, Sorting, Searching - prepare notes and 10 practice problems",
        createdAt: nowISO(),
        dueDateISO: new Date(Date.now() + 3*24*3600*1000).toISOString(),
        reminderISO: new Date(Date.now() + 2*24*3600*1000).toISOString(),
        tasks: [
          { id: uid(), title: "Make summary notes on sorting", done: false, createdAt: nowISO() },
          { id: uid(), title: "Practice quicksort problems", done: false, createdAt: nowISO() },
          { id: uid(), title: "Record weak points", done: true, createdAt: nowISO() },
        ],
        notifiedReminders: []
      },
      {
        id: uid(),
        title: "Project Report Draft",
        desc: "Write introduction + methodology",
        createdAt: nowISO(),
        dueDateISO: new Date(Date.now() + 7*24*3600*1000).toISOString(),
        reminderISO: null,
        tasks: [
          { id: uid(), title: "Outline report structure", done: true, createdAt: nowISO() },
          { id: uid(), title: "Write intro", done: false, createdAt: nowISO() },
        ],
        notifiedReminders: []
      }
    ]
  };
  saveData(); render();
}

// persistence clear
function clearAllData(){
  if(confirm('Clear all saved planner data? This cannot be undone.')) {
    data = { goals: [] };
    saveData(); render();
  }
}

// small helpers
function findGoalIndex(id){ return data.goals.findIndex(g=>g.id===id) }

// Wire UI
goalForm.addEventListener('submit', addGoalFromForm);
searchInput.addEventListener('input', debounce(render, 200));
sortSelect.addEventListener('change', render);
clearAllBtn.addEventListener('click', clearAllData);
importDemo.addEventListener('click', loadDemo);

saveEdit.addEventListener('click', saveEditHandler);
cancelEdit.addEventListener('click', closeEditModal);

document.addEventListener('keydown', (e)=> {
  if(e.key === 'Escape') closeEditModal();
});

// small debounce
function debounce(fn,ms=150){ let t; return function(...args){ clearTimeout(t); t=setTimeout(()=>fn.apply(this,args),ms)} }

// initial load
loadData();
render();
askNotificationPermission();

// reminder check every 30s
setInterval(checkReminders, 30*1000);
checkReminders(); // initial

// Utilities for external quick use
window._planner = {
  data, saveData, render
};
