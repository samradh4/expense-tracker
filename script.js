const STORAGE_KEY = "splitmate-final-v1";

function makeDemo() {
  const members = [
    { id: crypto.randomUUID(), name: "Samradh" },
    { id: crypto.randomUUID(), name: "Riona" },
    { id: crypto.randomUUID(), name: "Kanishk" },
    { id: crypto.randomUUID(), name: "Kashish" }
  ];

  return {
    members,
    expenses: [
      {
        id: crypto.randomUUID(),
        title: "Dinner",
        amount: 1240,
        category: "Food",
        paidBy: members[0].id,
        splitBetween: members.map(m => m.id),
        createdAt: Date.now() - 780000
      },
      {
        id: crypto.randomUUID(),
        title: "Metro + Auto",
        amount: 480,
        category: "Travel",
        paidBy: members[1].id,
        splitBetween: members.map(m => m.id),
        createdAt: Date.now() - 420000
      },
      {
        id: crypto.randomUUID(),
        title: "Movie Tickets",
        amount: 900,
        category: "Tickets",
        paidBy: members[2].id,
        splitBetween: members.map(m => m.id),
        createdAt: Date.now() - 180000
      }
    ]
  };
}

let state = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") || makeDemo();

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  render();
}

function money(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2
  }).format(value);
}

function memberName(id) {
  return state.members.find(m => m.id === id)?.name || "Unknown";
}

function initials(name) {
  return name.split(" ").map(p => p[0]).join("").slice(0, 2).toUpperCase();
}

function categoryIcon(category) {
  const icons = {
    Food: "🍽️",
    Travel: "🚕",
    Shopping: "🛍️",
    Tickets: "🎟️",
    Stay: "🏨",
    Other: "📌"
  };
  return icons[category] || "📌";
}

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, c => ({
    "&":"&amp;",
    "<":"&lt;",
    ">":"&gt;",
    '"':"&quot;",
    "'":"&#039;"
  }[c]));
}

function getBalances() {
  const balances = Object.fromEntries(state.members.map(m => [m.id, 0]));

  state.expenses.forEach(expense => {
    balances[expense.paidBy] += Number(expense.amount);
    const share = Number(expense.amount) / expense.splitBetween.length;

    expense.splitBetween.forEach(id => {
      if (balances[id] !== undefined) {
        balances[id] -= share;
      }
    });
  });

  return balances;
}

function getSettlements() {
  const balances = getBalances();

  const creditors = Object.entries(balances)
    .filter(([, amount]) => amount > 0.01)
    .map(([id, amount]) => ({ id, amount }))
    .sort((a,b) => b.amount - a.amount);

  const debtors = Object.entries(balances)
    .filter(([, amount]) => amount < -0.01)
    .map(([id, amount]) => ({ id, amount: -amount }))
    .sort((a,b) => b.amount - a.amount);

  const result = [];
  let i = 0, j = 0;

  while (i < debtors.length && j < creditors.length) {
    const amount = Math.min(debtors[i].amount, creditors[j].amount);

    result.push({
      from: debtors[i].id,
      to: creditors[j].id,
      amount
    });

    debtors[i].amount -= amount;
    creditors[j].amount -= amount;

    if (debtors[i].amount < 0.01) i++;
    if (creditors[j].amount < 0.01) j++;
  }

  return result;
}

function renderStats() {
  const total = state.expenses.reduce((sum, e) => sum + Number(e.amount), 0);
  document.getElementById("totalSpent").textContent = money(total);
  document.getElementById("memberCount").textContent = state.members.length;
  document.getElementById("settlementCount").textContent = getSettlements().length;
}

function renderExpenses() {
  const sorted = [...state.expenses].sort((a,b) => b.createdAt - a.createdAt);

  document.getElementById("expenseList").innerHTML = sorted.length ? sorted.map(e => `
    <div class="expense-item">
      <div class="expense-left">
        <div class="icon">${categoryIcon(e.category)}</div>
        <div class="expense-copy">
          <strong>${escapeHtml(e.title)}</strong>
          <span>${escapeHtml(e.category)} • Paid by ${escapeHtml(memberName(e.paidBy))}</span>
        </div>
      </div>
      <div class="amount">${money(e.amount)}</div>
    </div>
  `).join("") : `<div class="empty">No expenses added yet.</div>`;
}

function renderBalances() {
  const balances = getBalances();

  document.getElementById("balanceSummary").innerHTML = state.members.map(member => {
    const value = balances[member.id] || 0;
    const text = value > 0.01 ? "gets back" : value < -0.01 ? "owes" : "settled";
    const cls = value > 0.01 ? "green" : value < -0.01 ? "red" : "";

    return `
      <div class="balance-card">
        <span>${escapeHtml(member.name)} • ${text}</span>
        <strong class="${cls}">${money(Math.abs(value))}</strong>
      </div>
    `;
  }).join("");

  const settlements = getSettlements();

  document.getElementById("settlementList").innerHTML = settlements.length ? settlements.map(item => `
    <div class="settlement-item">
      <div class="settlement-left">
        <div class="avatar">${initials(memberName(item.from))}</div>
        <div class="expense-copy">
          <strong>${escapeHtml(memberName(item.from))}</strong>
          <span>pays ${escapeHtml(memberName(item.to))}</span>
        </div>
      </div>
      <div class="amount red">${money(item.amount)}</div>
    </div>
  `).join("") : `<div class="empty">Everyone is settled 🎉</div>`;
}

function renderMembers() {
  const balances = getBalances();

  document.getElementById("memberList").innerHTML = state.members.map(member => {
    const value = balances[member.id] || 0;

    let text = "All settled";
    if (value > 0.01) text = `Gets ${money(value)}`;
    if (value < -0.01) text = `Owes ${money(Math.abs(value))}`;

    return `
      <div class="member-card">
        <div class="avatar">${initials(member.name)}</div>
        <div class="member-info">
          <strong>${escapeHtml(member.name)}</strong>
          <span>${text}</span>
        </div>
      </div>
    `;
  }).join("");
}

function renderFormMembers() {
  document.getElementById("paidBy").innerHTML = state.members.map(member => `
    <option value="${member.id}">${escapeHtml(member.name)}</option>
  `).join("");

  document.getElementById("splitMembers").innerHTML = state.members.map(member => `
    <label class="check">
      <input type="checkbox" value="${member.id}" checked />
      <span>${escapeHtml(member.name)}</span>
    </label>
  `).join("");
}

function render() {
  renderStats();
  renderExpenses();
  renderBalances();
  renderMembers();
  renderFormMembers();
}

function openModal(id) {
  document.getElementById(id).classList.remove("hidden");
}

function closeModal(id) {
  document.getElementById(id).classList.add("hidden");
}

document.getElementById("addExpenseBtn").onclick = () => openModal("expenseModal");
document.getElementById("addMemberBtn").onclick = () => openModal("memberModal");
document.getElementById("addMemberBtn2").onclick = () => openModal("memberModal");

document.querySelectorAll("[data-close]").forEach(btn => {
  btn.addEventListener("click", () => {
    closeModal(btn.dataset.close === "expense" ? "expenseModal" : "memberModal");
  });
});

document.getElementById("expenseForm").addEventListener("submit", event => {
  event.preventDefault();

  const selected = [...document.querySelectorAll("#splitMembers input:checked")].map(input => input.value);

  if (!selected.length) {
    showToast("Select at least one member");
    return;
  }

  state.expenses.push({
    id: crypto.randomUUID(),
    title: document.getElementById("expenseTitle").value.trim(),
    amount: Number(document.getElementById("expenseAmount").value),
    category: document.getElementById("expenseCategory").value,
    paidBy: document.getElementById("paidBy").value,
    splitBetween: selected,
    createdAt: Date.now()
  });

  save();
  event.target.reset();
  closeModal("expenseModal");
  showToast("Expense added");
});

document.getElementById("memberForm").addEventListener("submit", event => {
  event.preventDefault();

  const name = document.getElementById("memberName").value.trim();
  if (!name) return;

  state.members.push({
    id: crypto.randomUUID(),
    name
  });

  save();
  event.target.reset();
  closeModal("memberModal");
  showToast("Member added");
});

document.getElementById("resetBtn").addEventListener("click", () => {
  if (confirm("Reset all data and restore the demo?")) {
    state = makeDemo();
    save();
    showToast("Demo restored");
  }
});

document.querySelectorAll(".tab").forEach(tab => {
  tab.addEventListener("click", () => {
    const target = tab.dataset.tab;

    document.querySelectorAll(".tab").forEach(t => t.classList.toggle("active", t === tab));
    document.querySelectorAll(".tab-panel").forEach(panel => panel.classList.remove("active"));
    document.getElementById(target + "Panel").classList.add("active");
  });
});

function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 1600);
}

render();
