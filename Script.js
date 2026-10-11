/* ============================================================
   Student Notes Sharing System — Shared Core Library
   Data Manager, RBAC Guards, Activity Logger, File Downloader
   ============================================================ */

const KEYS = {
  students: 'students',
  admins: 'admins',
  notes: 'notes',
  activities: 'activities',
  currentUser: 'currentUser',
  ss_searchKeyword: 'ss_searchKeyword'
};

const API_BASE_URL = (() => {
  if (typeof window === 'undefined' || !window.location) return 'http://localhost:3000/api';
  if (window.STUDYSHARE_API_BASE_URL && window.STUDYSHARE_API_BASE_URL.trim()) {
    return window.STUDYSHARE_API_BASE_URL.trim().replace(/\/$/, '');
  }
  try {
    const savedUrl = localStorage.getItem('studyshare_api_url');
    if (savedUrl && savedUrl.trim()) return savedUrl.trim().replace(/\/$/, '');
  } catch (_e) {}

  const { hostname, origin, port, protocol } = window.location;
  if (protocol === 'http:' || protocol === 'https:') {
    const isLocalHost = hostname === 'localhost' || hostname === '127.0.0.1';
    if (isLocalHost && port !== '3000') return 'http://localhost:3000/api';
    return origin + '/api';
  }
  return 'http://localhost:3000/api';
})();

function isApiUnavailable(error) {
  return error instanceof TypeError || /Failed to fetch|NetworkError|Load failed|ERR_CONNECTION_REFUSED/i.test(error.message || '');
}

async function apiFetch(path, options = {}) {
  const token = localStorage.getItem('studyshareToken');
  const headers = { ...(options.headers || {}) };
  if (token) headers.Authorization = 'Bearer ' + token;
  if (options.body && !(options.body instanceof FormData)) headers['Content-Type'] = 'application/json';

  const response = await fetch(API_BASE_URL + path, { ...options, headers });
  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json().catch(() => ({})) : {};
  if (!response.ok) throw new Error((data && (data.message || data.error)) || 'The request could not be completed.');
  return data;
}

function saveApiSession(data) {
  localStorage.setItem('studyshareToken', data.token);
  saveCurrentUser(data.user);
}

function clearApiSession() { localStorage.removeItem('studyshareToken'); }

const DEMO_ADMIN = {
  id: 'admin_demo_01',
  adminId: 'ADM001',
  name: 'System Administrator',
  email: 'admin@demo.com',
  password: 'admin123',
  role: 'admin'
};

function createSamplePdf() {
  const stream = 'BT /F1 18 Tf 72 720 Td (StudyShare Sample Note) Tj ET\n';
  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    '5 0 obj\n<< /Length ' + stream.length + ' >>\nstream\n' + stream + 'endstream\nendobj\n'
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach(object => {
    offsets.push(pdf.length);
    pdf += object;
  });
  const xrefOffset = pdf.length;
  pdf += 'xref\n0 6\n0000000000 65535 f \n';
  offsets.slice(1).forEach(offset => { pdf += String(offset).padStart(10, '0') + ' 00000 n \n'; });
  pdf += 'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + xrefOffset + '\n%%EOF';
  return 'data:application/pdf;base64,' + btoa(pdf);
}

const SAMPLE_NOTE_FILE = createSamplePdf();
const DEMO_NOTES = [
  {
    id: 'note_demo_01',
    title: 'Data Structures Unit 3 Trees & Graphs Notes',
    subject: 'Data Structures',
    description: 'Comprehensive notes covering Binary Search Trees, AVL Trees, B-Trees, Graph Traversals (BFS, DFS), and Dijkstra Algorithm.',
    semester: 'Semester 3',
    fileName: 'Data_Structures_Unit3_Notes.pdf',
    fileType: 'application/pdf',
    fileSize: 4200000,
    fileData: SAMPLE_NOTE_FILE,
    uploadedBy: 'student@demo.com',
    uploadedByName: 'Alex Rivers',
    studentId: 'STU001',
    uploadedAt: new Date(Date.now() - 86400000 * 2).toISOString(),
    downloads: 14,
    status: 'approved'
  },
  {
    id: 'note_demo_02',
    title: 'Database Management Systems SQL & Normalization',
    subject: 'Database Management',
    description: 'Complete guide on Relational Algebra, ER Diagrams, 1NF to 3NF/BCNF Normalization rules with solved examples.',
    semester: 'Semester 4',
    fileName: 'DBMS_SQL_Normalization_Guide.pdf',
    fileType: 'application/pdf',
    fileSize: 3100000,
    fileData: SAMPLE_NOTE_FILE,
    uploadedBy: 'student@demo.com',
    uploadedByName: 'Alex Rivers',
    studentId: 'STU001',
    uploadedAt: new Date(Date.now() - 86400000 * 5).toISOString(),
    downloads: 28,
    status: 'approved'
  },
  {
    id: 'note_demo_03',
    title: 'Operating Systems Process Scheduling & Memory Management',
    subject: 'Operating Systems',
    description: 'Lecture summary on Process Sync, Semaphores, Deadlock Avoidance (Banker Algorithm), Paging and Virtual Memory.',
    semester: 'Semester 4',
    fileName: 'OS_Process_Scheduling_Summary.docx',
    fileType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    fileSize: 2800000,
    fileData: SAMPLE_NOTE_FILE,
    uploadedBy: 'student@demo.com',
    uploadedByName: 'Alex Rivers',
    studentId: 'STU001',
    uploadedAt: new Date(Date.now() - 86400000 * 8).toISOString(),
    downloads: 19,
    status: 'approved'
  },
  {
    id: 'note_demo_04',
    title: 'Machine Learning Supervised Learning Algorithms Presentation',
    subject: 'Machine Learning',
    description: 'Slide deck covering Linear Regression, Logistic Regression, Decision Trees, SVM, and Model Evaluation Metrics.',
    semester: 'Semester 6',
    fileName: 'ML_Supervised_Learning_Deck.pptx',
    fileType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    fileSize: 6500000,
    fileData: SAMPLE_NOTE_FILE,
    uploadedBy: 'student@demo.com',
    uploadedByName: 'Alex Rivers',
    studentId: 'STU001',
    uploadedAt: new Date(Date.now() - 86400000 * 12).toISOString(),
    downloads: 35,
    status: 'approved'
  }
];

function getStudents() {
  const data = localStorage.getItem(KEYS.students);
  if (!data) {
    const demoStudent = {
      id: 'stu_demo_01',
      studentId: 'STU001',
      name: 'Alex Rivers',
      email: 'student@demo.com',
      password: 'student123',
      branch: 'Computer Science',
      year: '3rd Year',
      status: 'active',
      registeredAt: new Date().toISOString()
    };
    saveStudents([demoStudent]);
    return [demoStudent];
  }
  try { return JSON.parse(data); } catch (e) { return []; }
}
function saveStudents(arr) { localStorage.setItem(KEYS.students, JSON.stringify(arr)); }

function getAdmins() {
  const data = localStorage.getItem(KEYS.admins);
  if (!data) { saveAdmins([DEMO_ADMIN]); return [DEMO_ADMIN]; }
  try { return JSON.parse(data); } catch (e) { return [DEMO_ADMIN]; }
}
function saveAdmins(arr) { localStorage.setItem(KEYS.admins, JSON.stringify(arr)); }

function getNotes() {
  const data = localStorage.getItem(KEYS.notes);
  if (!data) { saveNotes(DEMO_NOTES); return DEMO_NOTES; }
  try {
    const parsed = JSON.parse(data);
    if (!parsed || parsed.length === 0) { saveNotes(DEMO_NOTES); return DEMO_NOTES; }
    return parsed;
  } catch (e) { return DEMO_NOTES; }
}

async function getApiNotes(query = '') {
  try {
    const data = await apiFetch('/notes' + (query ? '?' + query : ''));
    if (Array.isArray(data.notes)) return data.notes;
    return getNotes();
  } catch (error) {
    return getNotes();
  }
}

async function downloadApiNote(id, fileName) {
  const token = localStorage.getItem('studyshareToken');
  try {
    const response = await fetch(API_BASE_URL + '/notes/' + id + '/download', {
      headers: token ? { Authorization: 'Bearer ' + token } : {}
    });
    if (!response.ok) throw new Error('API download failed');
    const blob = await response.blob();
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = fileName || 'study-note.pdf';
    document.body.appendChild(link);
    link.click();
    setTimeout(() => {
      if (document.body.contains(link)) document.body.removeChild(link);
      URL.revokeObjectURL(blobUrl);
    }, 1200);
    return;
  } catch (err) {
    const localNotes = getNotes();
    const localNote = localNotes.find(n => String(n.id) === String(id));
    if (localNote) {
      localNote.downloads = (localNote.downloads || 0) + 1;
      saveNotes(localNotes);
      await triggerFileDownload(localNote.fileName || fileName, localNote.fileData, localNote.fileType, localNote.fileStorageKey || localNote.id);
      return;
    }
    await triggerFileDownload(fileName, SAMPLE_NOTE_FILE, 'application/pdf', null);
  }
}

async function migrateLegacyNotes(user) {
  const legacyNotes = getNotes().filter(note => note.uploadedBy === user.email);
  if (!legacyNotes.length) return 0;

  const existingNotes = await getApiNotes('mine=true');
  let migrated = 0;
  for (const note of legacyNotes) {
    if (existingNotes.some(existing => existing.title === note.title && existing.fileName === note.fileName)) continue;

    let blob = null;
    if (note.fileData && note.fileData.startsWith('data:')) {
      blob = await fetch(note.fileData).then(response => response.blob());
    } else if (note.fileStorageKey || note.id) {
      const storedFile = await getNoteFile(note.fileStorageKey || note.id);
      blob = storedFile ? storedFile.blob : null;
    }
    if (!blob) continue;

    const formData = new FormData();
    formData.append('title', note.title);
    formData.append('subject', note.subject);
    formData.append('semester', note.semester || 'Semester 1');
    formData.append('description', note.description || '');
    formData.append('file', blob, note.fileName || 'study-note.pdf');
    await apiFetch('/notes', { method: 'POST', body: formData });
    migrated += 1;
  }
  return migrated;
}
function saveNotes(arr) { localStorage.setItem(KEYS.notes, JSON.stringify(arr)); }

function getActivities() {
  const data = localStorage.getItem(KEYS.activities);
  if (!data) return [];
  try { return JSON.parse(data); } catch (e) { return []; }
}
function getActivity() { return getActivities(); }
function saveActivities(arr) { localStorage.setItem(KEYS.activities, JSON.stringify(arr)); }
function saveActivity(arr) { saveActivities(arr); }

function getCurrentUser() {
  const data = localStorage.getItem(KEYS.currentUser);
  if (!data) return null;
  try { return JSON.parse(data); } catch (e) { return null; }
}
function currentUser() { return getCurrentUser(); }
function saveCurrentUser(u) { localStorage.setItem(KEYS.currentUser, JSON.stringify(u)); }
function clearCurrentUser() { localStorage.removeItem(KEYS.currentUser); }

(function initStorage() {
  if (!localStorage.getItem('studyshare_fresh_v4')) {
    localStorage.removeItem(KEYS.students);
    localStorage.removeItem(KEYS.notes);
    localStorage.removeItem(KEYS.activities);
    localStorage.setItem('studyshare_fresh_v4', '1');
  }
  getStudents();
  getAdmins();
})();

function logActivity(user, role, action, description) {
  let entry = {};
  if (typeof role === 'string' && (role === 'student' || role === 'admin')) {
    entry = {
      id: 'act_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
      user: user || 'System',
      role: role,
      action: action || 'System Event',
      description: description || '',
      dateTime: new Date().toISOString()
    };
  } else {
    const cur = getCurrentUser();
    entry = {
      id: 'act_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
      user: cur ? cur.name : 'System',
      role: cur ? cur.role : 'system',
      action: user || 'Event',
      description: (role ? role + ' ' : '') + (action || ''),
      dateTime: new Date().toISOString()
    };
  }
  const list = getActivities();
  list.unshift(entry);
  if (list.length > 300) list.length = 300;
  saveActivities(list);
}

function authGuard(requiredRole) {
  const curUser = getCurrentUser();
  if (!curUser) {
    showToast('⚠️ Please login to access this page.', 'warning');
    setTimeout(() => { window.location.href = 'login.html'; }, 300);
    return null;
  }
  if (requiredRole && curUser.role !== requiredRole) {
    showToast('❌ Access Denied: You do not have permission to view this page.', 'error');
    if (curUser.role === 'admin') {
      setTimeout(() => { window.location.href = 'admin-dashboard.html'; }, 800);
    } else {
      setTimeout(() => { window.location.href = 'student-dashboard.html'; }, 800);
    }
    return null;
  }

  // Background session verification via API if token exists
  if (localStorage.getItem('studyshareToken')) {
    apiFetch('/auth/me').then(data => {
      if (data && data.user) {
        saveCurrentUser({ ...data.user, role: curUser.role });
      }
    }).catch(err => {
      if (err && (err.message.includes('inactive') || err.message.includes('Authentication token'))) {
        clearCurrentUser();
        clearApiSession();
        showToast('⚠️ Session expired or account deactivated.', 'error');
        setTimeout(() => { window.location.href = 'login.html'; }, 600);
      }
    });
  } else if (curUser.role === 'student') {
    const account = getStudents().find(student => student.email.toLowerCase() === (curUser.email || '').toLowerCase());
    if (!account || account.status === 'inactive') {
      clearCurrentUser();
      showToast('Your student account is no longer active.', 'error');
      setTimeout(() => { window.location.href = 'login.html?role=student'; }, 500);
      return null;
    }
  }
  return curUser;
}

document.addEventListener('DOMContentLoaded', () => {
  const curUser = getCurrentUser();
  if (curUser) {
    const avatarEl = document.getElementById('userAvatar');
    if (avatarEl && curUser.role === 'student') {
      avatarEl.style.cursor = 'pointer';
      avatarEl.title = 'View Profile';
      avatarEl.onclick = () => { window.location.href = 'profile.html'; };
    }
  }
});

function logout() {
  const cur = getCurrentUser();
  if (cur) {
    logActivity(cur.name, cur.role, cur.role === 'admin' ? 'Admin logout' : 'Student logout', cur.name + ' logged out of the system.');
  }
  clearCurrentUser();
  clearApiSession();
  showToast('👋 Logged out successfully.', 'success');
  setTimeout(() => { window.location.href = 'index.html'; }, 500);
}

function genId() { return 'id_' + Date.now().toString(36) + '_' + Math.random().toString(36).substr(2, 5); }

const ALLOWED_EXTENSIONS = ['pdf', 'doc', 'docx', 'ppt', 'pptx'];
const MAX_FILE_SIZE = 50 * 1024 * 1024;
const FILE_DB_NAME = 'studyshare-files';
const FILE_STORE_NAME = 'files';

function openFileStore() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(FILE_DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(FILE_STORE_NAME, { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function saveNoteFile(id, file) {
  const db = await openFileStore();
  await new Promise((resolve, reject) => {
    const transaction = db.transaction(FILE_STORE_NAME, 'readwrite');
    transaction.objectStore(FILE_STORE_NAME).put({ id, blob: file, name: file.name, type: file.type });
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error);
  });
  db.close();
}

async function getNoteFile(id) {
  if (!id) return null;
  const db = await openFileStore();
  const file = await new Promise((resolve, reject) => {
    const request = db.transaction(FILE_STORE_NAME, 'readonly').objectStore(FILE_STORE_NAME).get(id);
    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error);
  });
  db.close();
  return file;
}

async function removeNoteFile(id) {
  if (!id) return;
  const db = await openFileStore();
  await new Promise((resolve, reject) => {
    const transaction = db.transaction(FILE_STORE_NAME, 'readwrite');
    transaction.objectStore(FILE_STORE_NAME).delete(id);
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error);
  });
  db.close();
}

function validateFile(file) {
  if (!file) return { ok: false, msg: 'Please select a file to upload.' };
  const ext = (file.name || '').split('.').pop().toLowerCase();
  if (!ALLOWED_EXTENSIONS.includes(ext)) {
    return { ok: false, msg: '❌ Unsupported format! Only PDF, DOC, DOCX, PPT, and PPTX files are allowed.' };
  }
  if (file.size > MAX_FILE_SIZE) {
    return { ok: false, msg: '❌ File exceeds the 50 MB size limit! Please upload a smaller file.' };
  }
  return { ok: true, msg: '✓ ' + file.name + ' (' + (file.size / (1024 * 1024)).toFixed(2) + ' MB) ready for upload.' };
}

function fileTypeLabel(fileName) {
  const ext = (fileName || '').split('.').pop().toUpperCase();
  return ext || 'FILE';
}

function fileIconClass(fileName) {
  const ext = (fileName || '').split('.').pop().toLowerCase();
  if (ext === 'pdf') return 'pdf';
  if (ext === 'ppt' || ext === 'pptx') return 'ppt';
  return 'doc';
}

/* Download the original uploaded blob instead of creating a replacement file. */
async function triggerFileDownload(fileName, fileData, fileType, fileStorageKey) {
  const link = document.createElement('a');
  const safeName = fileName || 'study_note_document.pdf';
  link.download = safeName;

  if (fileData && fileData.startsWith('data:')) {
    link.href = fileData;
  } else if (fileStorageKey) {
    const storedFile = await getNoteFile(fileStorageKey);
    if (!storedFile || !storedFile.blob) {
      showToast('The original file is unavailable in this browser.', 'error');
      return;
    }
    link.href = URL.createObjectURL(storedFile.blob);
  } else {
    showToast('This note has no downloadable file attached.', 'error');
    return;
  }

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  if (link.href.startsWith('blob:')) URL.revokeObjectURL(link.href);
}

function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function formatTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const now = new Date();
  const diffSec = Math.floor((now - d) / 1000);
  if (diffSec < 45) return 'just now';
  if (diffSec < 3600) return Math.floor(diffSec / 60) + ' min ago';
  if (diffSec < 86400) return Math.floor(diffSec / 3600) + ' hr ago';
  const days = Math.floor(diffSec / 86400);
  if (days < 7) return days + ' day' + (days > 1 ? 's' : '') + ' ago';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function showToast(msg, type = 'success') {
  let toastEl = document.getElementById('appToast');
  if (!toastEl) {
    toastEl = document.createElement('div');
    toastEl.id = 'appToast';
    toastEl.style.cssText = `
      position: fixed; bottom: 2rem; left: 50%;
      transform: translateX(-50%) translateY(80px);
      background: #0f172a; color: #f8fafc;
      padding: 0.9rem 1.8rem; border-radius: 12px;
      font-size: 0.9rem; font-weight: 500;
      box-shadow: 0 10px 35px rgba(0,0,0,0.4);
      opacity: 0; transition: all 0.35s cubic-bezier(0.16, 1, 0.3, 1);
      z-index: 99999; border-left: 5px solid #6366f1; white-space: nowrap; pointer-events: none;
    `;
    document.body.appendChild(toastEl);
  }
  toastEl.textContent = msg;
  toastEl.style.borderLeftColor = type === 'error' ? '#ef4444' : type === 'warning' ? '#f59e0b' : '#10b981';
  requestAnimationFrame(() => {
    toastEl.style.opacity = '1';
    toastEl.style.transform = 'translateX(-50%) translateY(0)';
  });
  clearTimeout(toastEl._timer);
  toastEl._timer = setTimeout(() => {
    toastEl.style.opacity = '0';
    toastEl.style.transform = 'translateX(-50%) translateY(80px)';
  }, 3400);
}

function goToSearch(event) {
  if (event) event.preventDefault();
  const input = document.getElementById('dashboardSearch');
  const kw = input ? input.value.trim() : '';
  if (kw) localStorage.setItem(KEYS.ss_searchKeyword, kw);
  window.location.href = 'search.html';
}