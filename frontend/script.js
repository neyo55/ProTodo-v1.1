// script.js - ProTodo v1.1 Final Fix
const API_BASE = 'http://127.0.0.1:5000/api'; 
let todos = [];
let editModeId = null;

// === GLOBAL INIT (Runs on ALL pages) ===
document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    
    // Theme Toggle Logic
    const themeBtn = document.getElementById('theme-toggle');
    if (themeBtn) themeBtn.addEventListener('click', toggleTheme);

    // APP PAGE LOGIC
    if (document.getElementById('todo-list')) {
        initAppPage();
    }
    
    // LOGIN PAGE LOGIC
    const loginBtn = document.getElementById('login-btn');
    if (loginBtn) loginBtn.addEventListener('click', handleLogin);

    // SIGNUP PAGE LOGIC
    const signupBtn = document.getElementById('signup-btn');
    if (signupBtn) signupBtn.addEventListener('click', handleSignup);
});

// === APP PAGE INITIALIZATION ===
function initAppPage() {
    if (localStorage.getItem('token')) {
        loadTodos();
        loadHeaderInfo();
    } else {
        console.log("UI Mode: Loading Mock Data");
        loadMockTodos();
    }

    // Attach App Listeners
    document.getElementById('add-todo-btn').addEventListener('click', handleAddOrUpdate);
    document.getElementById('logout-btn').addEventListener('click', logout);
    document.getElementById('profile-btn').addEventListener('click', () => {
        switchView('profile');
        loadProfileData();
    });
}

// === AUTH LOGIC ===
async function handleLogin() {
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;
    try {
        const res = await fetch(`${API_BASE}/login`, {
            method: 'POST', headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({ email, password })
        });
        const data = await res.json();
        if (res.ok) {
            localStorage.setItem('token', data.token);
            localStorage.setItem('user', JSON.stringify(data.user));
            window.location.href = 'app.html';
        } else { alert(data.message); }
    } catch(e) { alert("Connection Error"); }
}

async function handleSignup() {
    const name = document.getElementById('signup-name').value;
    const email = document.getElementById('signup-email').value;
    const phone = document.getElementById('signup-phone').value;
    const password = document.getElementById('signup-password').value;
    const confirm = document.getElementById('signup-confirm-password').value;

    if (password !== confirm) return alert("Passwords do not match!");

    try {
        const res = await fetch(`${API_BASE}/signup`, {
            method: 'POST', headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({ name, email, phone, password })
        });
        if (res.ok) {
            alert('Account created! Please login.');
            window.location.href = 'login.html';
        } else {
            const data = await res.json();
            alert(data.message);
        }
    } catch(e) { alert("Connection Error"); }
}

function logout() {
    localStorage.removeItem('token');
    window.location.href = 'login.html';
}

// === TODO LOGIC ===
async function loadTodos() {
    const res = await fetch(`${API_BASE}/todos`, {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
    });
    if (res.ok) {
        todos = await res.json();
        renderTodos();
        updateDashboard();
    }
}

function renderTodos() {
    const list = document.getElementById('todo-list');
    list.innerHTML = '';
    
    const search = document.getElementById('search-input').value.toLowerCase();
    const filtered = todos.filter(t => t.title.toLowerCase().includes(search));

    if (filtered.length === 0) {
        document.getElementById('empty-state').classList.remove('hidden');
        return;
    }
    document.getElementById('empty-state').classList.add('hidden');

    filtered.forEach(todo => {
        const li = document.createElement('li');
        li.className = 'todo-item';
        const dateStr = todo.due_date ? new Date(todo.due_date).toLocaleString([], {month:'short', day:'numeric', hour:'2-digit', minute:'2-digit'}) : '';
        const priorityClass = `badge-priority ${todo.priority || 'medium'}`;

        li.innerHTML = `
            <div class="todo-check-wrapper">
                <input type="checkbox" class="todo-check bulk-check" value="${todo.id}" onchange="updateBulkUI()">
            </div>
            <div class="todo-content">
                <div class="todo-header">
                    <span class="todo-title">${todo.title}</span>
                    <span class="badge ${priorityClass}">${todo.priority || 'medium'}</span>
                </div>
                ${todo.notes ? `<div class="todo-notes">${todo.notes}</div>` : ''}
                <div class="todo-meta">
                    <span class="badge badge-category">${todo.category || 'other'}</span>
                    ${dateStr ? `<span><i class="far fa-clock"></i> ${dateStr}</span>` : ''}
                </div>
            </div>
            <div class="todo-actions">
                <button onclick="startEdit(${todo.id})" title="Edit"><i class="fas fa-pen"></i></button>
                <button class="delete-btn" onclick="deleteTodo(${todo.id})" title="Delete"><i class="fas fa-trash"></i></button>
            </div>
        `;
        list.appendChild(li);
    });
}

async function handleAddOrUpdate() {
    const title = document.getElementById('todo-title').value;
    const notes = document.getElementById('todo-notes').value;
    const due = document.getElementById('todo-due').value;
    const reminder = document.getElementById('todo-reminder').value;
    const category = document.getElementById('todo-category').value;
    const priority = document.getElementById('todo-priority').value;

    if (!title) return alert('Title is required');

    const payload = { title, notes, due_date: due || null, reminder_minutes: parseInt(reminder), category, priority };

    if (localStorage.getItem('token')) {
        const url = editModeId ? `${API_BASE}/todos/${editModeId}` : `${API_BASE}/todos`;
        const method = editModeId ? 'PUT' : 'POST';
        
        await fetch(url, {
            method: method,
            headers: {'Content-Type': 'application/json', 'Authorization': `Bearer ${localStorage.getItem('token')}`},
            body: JSON.stringify(payload)
        });
        loadTodos();
    } else {
        // Mock Update
        if (editModeId) {
            const idx = todos.findIndex(t => t.id === editModeId);
            todos[idx] = { ...todos[idx], ...payload };
        } else {
            payload.id = Date.now();
            todos.unshift(payload);
        }
        renderTodos();
    }

    // Reset Form
    editModeId = null;
    document.getElementById('todo-title').value = '';
    document.getElementById('todo-notes').value = '';
    document.getElementById('add-todo-btn').innerHTML = '<i class="fas fa-plus"></i> Add Task';
}

function startEdit(id) {
    const todo = todos.find(t => t.id === id);
    if (!todo) return;
    document.getElementById('todo-title').value = todo.title;
    document.getElementById('todo-notes').value = todo.notes || '';
    document.getElementById('todo-priority').value = todo.priority || 'medium';
    document.getElementById('todo-category').value = todo.category || 'other';
    editModeId = id;
    document.getElementById('add-todo-btn').innerHTML = '<i class="fas fa-save"></i> Update Task';
    window.scrollTo(0,0);
}

async function deleteTodo(id) {
    if(!confirm("Delete this task?")) return;
    if (localStorage.getItem('token')) {
        await fetch(`${API_BASE}/todos/${id}`, {
            method: 'DELETE', headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
        });
        loadTodos();
    } else {
        todos = todos.filter(t => t.id !== id);
        renderTodos();
    }
}

// === UTILS ===
function initTheme() {
    if (localStorage.getItem('theme') === 'dark') document.body.classList.add('dark-mode');
    updateThemeIcon();
}
function toggleTheme() {
    document.body.classList.toggle('dark-mode');
    localStorage.setItem('theme', document.body.classList.contains('dark-mode') ? 'dark' : 'light');
    updateThemeIcon();
}
function updateThemeIcon() {
    const icon = document.querySelector('#theme-toggle i');
    if(icon) icon.className = document.body.classList.contains('dark-mode') ? 'fas fa-sun' : 'fas fa-moon';
}

function switchView(view) {
    ['todos', 'dashboard', 'profile'].forEach(v => document.getElementById(`${v}-view`).classList.add('hidden'));
    document.getElementById(`${view}-view`).classList.remove('hidden');
    
    document.querySelectorAll('.tabs button').forEach(b => b.classList.remove('active'));
    if(view === 'todos' || view === 'dashboard') document.querySelector(`.tabs button[data-view="${view}"]`).classList.add('active');
    
    if (view === 'dashboard') updateDashboard();
}

function loadMockTodos() {
    todos = [
        { id: 1, title: "Design Review", notes: "Check contrast ratios.", priority: "high", category: "work", due_date: "2026-01-10T10:00", reminder_minutes: 60 },
        { id: 2, title: "Grocery Run", notes: "Milk, Bread", priority: "medium", category: "personal", due_date: null, reminder_minutes: 30 }
    ];
    renderTodos();
    updateDashboard();
}

function updateDashboard() {
    document.getElementById('stat-total').innerText = todos.length;
    // Basic chart placeholder
    const canvas = document.getElementById('category-chart');
    if(canvas) {
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#4F46E5'; ctx.beginPath(); ctx.arc(175,175,100,0,2*Math.PI); ctx.fill();
    }
}

// Profile & Header
function loadHeaderInfo() {
    const user = JSON.parse(localStorage.getItem('user')) || {};
    if(user.nickname) document.getElementById('header-nickname').innerText = user.nickname;
    if(user.avatar) document.getElementById('header-avatar').src = user.avatar;
    document.getElementById('user-header').classList.remove('hidden');
}
function loadProfileData() {
    const user = JSON.parse(localStorage.getItem('user')) || {};
    document.getElementById('profile-name').value = user.name || '';
    document.getElementById('profile-nickname').value = user.nickname || '';
    document.getElementById('profile-phone').value = user.phone || '';
}

// === BULK UI FIX ===
function toggleSelectAll() {
    const master = document.getElementById('select-all');
    // Important: Use querySelectorAll on the specific class we added to items
    const checkboxes = document.querySelectorAll('.bulk-check');
    
    checkboxes.forEach(cb => {
        cb.checked = master.checked;
    });
    updateBulkUI();
}

function updateBulkUI() {
    const count = document.querySelectorAll('.bulk-check:checked').length;
    document.getElementById('selected-count').innerText = count;
    
    const bulkBar = document.getElementById('bulk-bar');
    if (count > 0) {
        bulkBar.classList.remove('hidden');
    } else {
        bulkBar.classList.add('hidden');
    }
}

async function deleteSelected() {
    const checked = document.querySelectorAll('.bulk-check:checked');
    if (checked.length === 0) return;
    
    if(!confirm(`Permanently delete ${checked.length} tasks?`)) return;

    const ids = Array.from(checked).map(cb => cb.value);

    // Call Backend
    if (localStorage.getItem('token')) {
        await fetch(`${API_BASE}/todos/bulk`, {
            method: 'DELETE',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            },
            body: JSON.stringify({ ids })
        });
        loadTodos();
    } else {
        // Mock Delete
        ids.forEach(id => {
            todos = todos.filter(t => t.id != id);
        });
        renderTodos();
    }
    
    document.getElementById('select-all').checked = false;
    updateBulkUI();
}