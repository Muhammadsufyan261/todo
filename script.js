// Firebase config (provided by user)
const firebaseConfig = {
  apiKey: "AIzaSyD0xRTOOi3cP0Rp5UIW--do8XC-i13y9_A",
  authDomain: "todo-app-6b9b6.firebaseapp.com",
  databaseURL: "https://todo-app-6b9b6-default-rtdb.firebaseio.com",
  projectId: "todo-app-6b9b6",
  storageBucket: "todo-app-6b9b6.firebasestorage.app",
  messagingSenderId: "237284751069",
  appId: "1:237284751069:web:f61244eb7518138c7a8d34",
  measurementId: "G-B12NWGMYM6"
};

// Initialize Firebase (compat)
firebase.initializeApp(firebaseConfig);
const db = firebase.database();

const elements = {
  todoForm: document.getElementById('todo-form'),
  todoInput: document.getElementById('todo-input'),
  addBtn: document.getElementById('add-btn'),
  saveBtn: document.getElementById('save-btn'),
  cancelBtn: document.getElementById('cancel-btn'),
  todosList: document.getElementById('todos-list'),
  historyList: document.getElementById('history-list'),
  deleteAllBtn: document.getElementById('delete-all'),
  clearHistoryBtn: document.getElementById('clear-history')
};

let editingId = null;

// Helpers
function el(tag, cls, text){ const e = document.createElement(tag); if(cls) e.className=cls; if(text) e.textContent=text; return e; }

function formatTime(ts){
  try{ return new Date(ts).toLocaleString(); }catch(e){ return ''; }
}

// Subscribe to todos
const todosRef = db.ref('todos');
todosRef.on('value', snapshot => {
  const data = snapshot.val() || {};
  const list = Object.keys(data).map(k => ({ id:k, ...data[k] }));
  list.sort((a,b)=> (b.createdAt||0) - (a.createdAt||0));
  renderTodos(list);
});

// Subscribe to history
const histRef = db.ref('history');
histRef.on('value', snapshot => {
  const data = snapshot.val() || {};
  const list = Object.keys(data).map(k => ({ id:k, ...data[k] }));
  list.sort((a,b)=> (b.deletedAt||0) - (a.deletedAt||0));
  renderHistory(list);
});

// Render functions
function renderTodos(list){
  elements.todosList.innerHTML = '';
  if(list.length === 0){
    elements.todosList.appendChild(el('div','empty','No todos yet — add one.'));
    return;
  }
  list.forEach(item=>{
    const node = el('div','item');
    const left = el('div','left');
    const checkbox = el('div','checkbox');
    if(item.done) checkbox.style.background = '#e6f0ff';
    checkbox.addEventListener('click', ()=> toggleDone(item));
    const textWrap = el('div');
    const text = el('div','text',item.text);
    if(item.done) text.style.textDecoration = 'line-through';
    const meta = el('div','meta', formatTime(item.createdAt));
    textWrap.appendChild(text); textWrap.appendChild(meta);
    left.appendChild(checkbox); left.appendChild(textWrap);

    const controls = el('div','controls');
    const editBtn = el('button','btn','Edit'); editBtn.style.marginRight='6px';
    editBtn.addEventListener('click', ()=> startEdit(item));
    const delBtn = el('button','btn danger','Delete');
    delBtn.addEventListener('click', ()=> deleteTodo(item));
    controls.appendChild(editBtn); controls.appendChild(delBtn);

    node.appendChild(left); node.appendChild(controls);
    elements.todosList.appendChild(node);
  });
}

function renderHistory(list){
  elements.historyList.innerHTML = '';
  if(list.length === 0){
    elements.historyList.appendChild(el('div','empty','History is empty.'));
    return;
  }
  list.forEach(item=>{
    const node = el('div','item');
    const left = el('div');
    const text = el('div','text',item.text);
    const meta = el('div','meta','Deleted: ' + formatTime(item.deletedAt));
    left.appendChild(text); left.appendChild(meta);

    const controls = el('div');
    const restoreBtn = el('button','btn','Restore'); restoreBtn.addEventListener('click', ()=> restore(item));
    const remBtn = el('button','btn','Remove'); remBtn.addEventListener('click', ()=> removeHistory(item.id));
    controls.appendChild(restoreBtn); controls.appendChild(remBtn);

    node.appendChild(left); node.appendChild(controls);
    elements.historyList.appendChild(node);
  });
}

// Actions
elements.todoForm.addEventListener('submit', (e)=>{
  e.preventDefault();
  if(editingId) saveEdit();
  else addTodo();
});

function addTodo(){
  const v = elements.todoInput.value.trim();
  if(!v) return;
  const newRef = todosRef.push();
  newRef.set({ text: v, done:false, createdAt: Date.now() })
    .then(()=> { elements.todoInput.value=''; elements.todoInput.focus(); })
    .catch(err=> alert('Add failed: ' + err.message));
}

function startEdit(item){
  editingId = item.id;
  elements.todoInput.value = item.text;
  elements.addBtn.style.display = 'none';
  elements.saveBtn.style.display = 'inline-block';
  elements.cancelBtn.style.display = 'inline-block';
  elements.todoInput.focus();
}

function saveEdit(){
  const v = elements.todoInput.value.trim();
  if(!v) return;
  todosRef.child(editingId).update({ text: v })
    .then(()=> {
      editingId = null;
      elements.todoInput.value = '';
      elements.addBtn.style.display = 'inline-block';
      elements.saveBtn.style.display = 'none';
      elements.cancelBtn.style.display = 'none';
    })
    .catch(err=> alert('Save failed: ' + err.message));
}

elements.cancelBtn.addEventListener('click', ()=> {
  editingId = null;
  elements.todoInput.value='';
  elements.addBtn.style.display = 'inline-block';
  elements.saveBtn.style.display = 'none';
  elements.cancelBtn.style.display = 'none';
});

function toggleDone(item){
  todosRef.child(item.id).update({ done: !item.done })
    .catch(err=> alert('Toggle failed: ' + err.message));
}

function deleteTodo(item){
  if(!confirm('Delete this todo?')) return;
  const h = histRef.push();
  h.set({ text: item.text, deletedAt: Date.now(), originalId: item.id })
    .then(()=> todosRef.child(item.id).remove())
    .catch(err=> alert('Delete failed: ' + err.message));
}

elements.deleteAllBtn.addEventListener('click', ()=>{
  if(!confirm('Delete ALL todos? They will move to history.')) return;
  todosRef.once('value').then(snapshot=>{
    const data = snapshot.val() || {};
    const keys = Object.keys(data);
    const promises = keys.map(k=>{
      const t = data[k];
      const h = histRef.push();
      return h.set({ text: t.text, deletedAt: Date.now(), originalId: k });
    });
    Promise.all(promises).then(()=> todosRef.remove()).catch(err=> alert('Delete all failed: '+err.message));
  });
});

elements.clearHistoryBtn.addEventListener('click', ()=>{
  if(!confirm('Clear entire history?')) return;
  histRef.remove().catch(err=> alert('Clear history failed: '+err.message));
});

function restore(item){
  const t = todosRef.push();
  t.set({ text: item.text, done:false, createdAt: Date.now() })
    .then(()=> histRef.child(item.id).remove())
    .catch(err=> alert('Restore failed: ' + err.message));
}

function removeHistory(id){
  histRef.child(id).remove().catch(err=> alert('Remove failed: ' + err.message));
}
