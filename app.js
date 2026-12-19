"use strict";

const STORAGE_KEY = "todo-app.items";
const EMPTY_MESSAGES = {
  all: "TODOはまだありません。上の欄から追加できます。",
  active: "未完了のTODOはありません。",
  done: "完了済みのTODOはありません。",
};

const $ = (id) => document.getElementById(id);

let todos = load(); // { id, text, due: "YYYY-MM-DD" | "", done }
let filter = "all";
let editingId = null;

function load() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
    $("error").hidden = true;
  } catch {
    $("error").textContent = "保存できませんでした。ページを閉じると変更が失われます。";
    $("error").hidden = false;
  }
}

function update(nextTodos) {
  todos = nextTodos;
  save();
  render();
}

// ローカル時刻での今日(toISOStringはUTCになるため使わない)
function today() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function render() {
  const visible = todos.filter(
    (t) => filter === "all" || t.done === (filter === "done")
  );
  $("list").replaceChildren(
    ...visible.map((t) => (t.id === editingId ? editRow(t) : viewRow(t)))
  );

  $("count").textContent = `残り ${todos.filter((t) => !t.done).length} 件`;
  $("empty").textContent = EMPTY_MESSAGES[filter];
  $("empty").hidden = visible.length > 0;
  $("clear-done").hidden = !todos.some((t) => t.done);
  for (const button of $("filters").children) {
    button.setAttribute("aria-pressed", String(button.dataset.filter === filter));
  }
}

function viewRow(todo) {
  const checkboxId = `todo-${todo.id}`;
  const checkbox = el("input", {
    type: "checkbox",
    id: checkboxId,
    checked: todo.done,
    onchange: () => {
      update(todos.map((t) => (t.id === todo.id ? { ...t, done: !t.done } : t)));
      $(checkboxId)?.focus();
    },
  });

  const body = el(
    "div",
    { className: "body" },
    el("label", { className: "text", htmlFor: checkboxId, textContent: todo.text })
  );
  const overdue = Boolean(todo.due) && !todo.done && todo.due < today();
  if (todo.due) {
    const label = `期限 ${todo.due.replaceAll("-", "/")}${overdue ? "(期限切れ)" : ""}`;
    body.append(el("span", { className: "due", textContent: label }));
  }

  const edit = el("button", {
    type: "button",
    textContent: "編集",
    ariaLabel: `「${todo.text}」を編集`,
    onclick: () => {
      editingId = todo.id;
      render();
      $("list").querySelector(".edit-form input").select();
    },
  });
  const remove = el("button", {
    type: "button",
    className: "delete",
    textContent: "削除",
    ariaLabel: `「${todo.text}」を削除`,
    onclick: () => {
      update(todos.filter((t) => t.id !== todo.id));
      $("new-text").focus();
    },
  });

  const row = el("li", {}, checkbox, body, edit, remove);
  row.classList.toggle("done", todo.done);
  row.classList.toggle("overdue", overdue);
  return row;
}

function editRow(todo) {
  const text = el("input", {
    type: "text",
    value: todo.text,
    maxLength: 200,
    ariaLabel: "やること",
  });
  const due = el("input", { type: "date", value: todo.due, ariaLabel: "期限(任意)" });
  const cancel = () => {
    editingId = null;
    render();
  };

  const form = el(
    "form",
    {
      className: "edit-form",
      onsubmit: (e) => {
        e.preventDefault();
        const value = text.value.trim();
        if (!value) return text.focus();
        editingId = null;
        update(
          todos.map((t) => (t.id === todo.id ? { ...t, text: value, due: due.value } : t))
        );
      },
      onkeydown: (e) => {
        // 日本語変換の取り消しのEscでは編集を閉じない
        if (e.key === "Escape" && !e.isComposing) cancel();
      },
    },
    text,
    due,
    el("button", { type: "submit", textContent: "保存" }),
    el("button", { type: "button", textContent: "キャンセル", onclick: cancel })
  );
  return el("li", {}, form);
}

$("add-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const text = $("new-text").value.trim();
  if (text) {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    if (filter === "done") filter = "all"; // 追加したものが見えるようにする
    update([...todos, { id, text, due: $("new-due").value, done: false }]);
    e.target.reset();
  }
  $("new-text").focus();
});

$("filters").addEventListener("click", (e) => {
  const next = e.target.dataset.filter;
  if (!next) return;
  filter = next;
  editingId = null;
  render();
});

$("clear-done").addEventListener("click", () => {
  const count = todos.filter((t) => t.done).length;
  if (confirm(`完了済みの ${count} 件を削除しますか?`)) {
    update(todos.filter((t) => !t.done));
  }
});

// 別タブでの変更を反映する
window.addEventListener("storage", (e) => {
  if (e.key !== STORAGE_KEY && e.key !== null) return;
  todos = load();
  if (editingId === null) render();
});

render();
