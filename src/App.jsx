import { useState, useEffect } from "react";

const API_URL = "http://localhost:5000/api/transactions";
const KHR_RATE = 4000; // អត្រាប្តូរប្រាក់៖ $1 = 4,100៛ (អាចកែតាមតម្រូវការ)

function formatKHR(usdAmount) {
  const khr = Math.round(Number(usdAmount) * KHR_RATE);
  return `${khr.toLocaleString()}៛`;
}

function getDateKey(createdAt) {
  if (!createdAt) return null;
  const d = new Date(createdAt);
  if (isNaN(d.getTime())) return null;
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`; // YYYY-MM-DD
}

function getMonthKey(createdAt) {
  const dateKey = getDateKey(createdAt);
  return dateKey ? dateKey.slice(0, 7) : null; // YYYY-MM
}

function formatDisplayDate(createdAt) {
  if (!createdAt) return "ទិន្នន័យចាស់";
  const d = new Date(createdAt);
  if (isNaN(d.getTime())) return "ទិន្នន័យចាស់";
  return d.toLocaleString("km-KH", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function App() {
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [type, setType] = useState("expense"); // "income" ឬ "expense"

  const [filterType, setFilterType] = useState("all"); // "all" | "income" | "expense"
  const [searchQuery, setSearchQuery] = useState("");
  const [periodMode, setPeriodMode] = useState("all"); // "all" | "day" | "month"
  const [selectedDay, setSelectedDay] = useState("");
  const [selectedMonth, setSelectedMonth] = useState("");

  // State សម្រាប់ Edit
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState("");
  const [editAmount, setEditAmount] = useState("");
  const [editType, setEditType] = useState("expense");

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(API_URL)
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setItems(data);
          const firstWithDate = data.find((i) => getDateKey(i.created_at));
          if (firstWithDate) {
            setSelectedDay(getDateKey(firstWithDate.created_at));
            setSelectedMonth(getMonthKey(firstWithDate.created_at));
          } else {
            const today = new Date();
            const y = today.getFullYear();
            const m = String(today.getMonth() + 1).padStart(2, "0");
            const d = String(today.getDate()).padStart(2, "0");
            setSelectedDay(`${y}-${m}-${d}`);
            setSelectedMonth(`${y}-${m}`);
          }
        }
      })
      .catch((err) => console.error("Error loading transactions:", err))
      .finally(() => setLoading(false));
  }, []);

  async function handleAdd(e) {
    e.preventDefault();
    const numAmount = parseFloat(amount);
    if (!title.trim() || isNaN(numAmount) || numAmount <= 0) return;

    try {
      const res = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          amount: numAmount,
          type,
        }),
      });

      if (res.ok) {
        const created = await res.json();
        setItems((prev) => [created, ...prev]);
        setTitle("");
        setAmount("");
        if (created.created_at) {
          setSelectedDay(getDateKey(created.created_at));
          setSelectedMonth(getMonthKey(created.created_at));
        }
      }
    } catch (err) {
      console.error("Error adding transaction:", err);
    }
  }

  function startEdit(item) {
    setEditingId(item.id);
    setEditTitle(item.title);
    setEditAmount(String(item.amount));
    setEditType(item.type);
  }

  function cancelEdit() {
    setEditingId(null);
    setEditTitle("");
    setEditAmount("");
    setEditType("expense");
  }

  async function handleUpdate(e, id) {
    e.preventDefault();
    const numAmount = parseFloat(editAmount);
    if (!editTitle.trim() || isNaN(numAmount) || numAmount <= 0) return;

    try {
      const res = await fetch(`${API_URL}/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editTitle.trim(),
          amount: numAmount,
          type: editType,
        }),
      });

      if (res.ok) {
        const updated = await res.json();
        setItems((prev) =>
          prev.map((item) => (item.id === id ? updated : item))
        );
        cancelEdit();
      }
    } catch (err) {
      console.error("Error updating transaction:", err);
    }
  }

  async function handleDelete(id) {
    try {
      const res = await fetch(`${API_URL}/${id}`, {
        method: "DELETE",
      });

      if (res.ok) {
        setItems((prev) => prev.filter((item) => item.id !== id));
        if (editingId === id) cancelEdit();
      }
    } catch (err) {
      console.error("Error deleting transaction:", err);
    }
  }

  // ត្រងតាម ថ្ងៃ / ខែ / ទាំងអស់ ជាមុន ដើម្បីគណនាសង្ខេបតាមរយៈពេលនោះផងដែរ
  const periodItems = items.filter((item) => {
    if (periodMode === "day") {
      return getDateKey(item.created_at) === selectedDay;
    }
    if (periodMode === "month") {
      return getMonthKey(item.created_at) === selectedMonth;
    }
    return true;
  });

  const incomeItems = periodItems.filter((i) => i.type === "income");
  const expenseItems = periodItems.filter((i) => i.type === "expense");

  const totalIncome = incomeItems.reduce((sum, i) => sum + Number(i.amount), 0);
  const totalExpense = expenseItems.reduce((sum, i) => sum + Number(i.amount), 0);
  const balance = totalIncome - totalExpense;

  // ត្រងបន្តតាម ប្រភេទ (all/income/expense) និង ស្វែងរក (Search) តាមចំណងជើង
  const filteredItems = periodItems.filter((item) => {
    const matchesType = filterType === "all" || item.type === filterType;
    const matchesSearch = item.title
      .toLowerCase()
      .includes(searchQuery.trim().toLowerCase());
    return matchesType && matchesSearch;
  });

  return (
    <div style={{ maxWidth: 520, margin: "40px auto", fontFamily: "sans-serif", padding: 16 }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 10, marginBottom: 16 }}>
        <img
          src="/photo_2026-06-09_03-10-52.jpg"
          alt="Expense Tracker Logo"
          width={40}
          height={40}
          style={{ borderRadius: "8px", objectFit: "cover" }}
        />
        <h2 style={{ margin: 0 }}>Expense Tracker</h2>
      </div>

      {/* ជ្រើសរើសបង្ហាញតាម ទាំងអស់ / ថ្ងៃ / ខែ */}
      <div style={styles.periodBox}>
        <div style={styles.periodTabs}>
          <button
            type="button"
            onClick={() => setPeriodMode("all")}
            style={{
              ...styles.periodBtn,
              ...(periodMode === "all" ? styles.periodBtnActive : {}),
            }}
          >
            ទាំងអស់
          </button>
          <button
            type="button"
            onClick={() => setPeriodMode("day")}
            style={{
              ...styles.periodBtn,
              ...(periodMode === "day" ? styles.periodBtnActive : {}),
            }}
          >
            តាមថ្ងៃ
          </button>
          <button
            type="button"
            onClick={() => setPeriodMode("month")}
            style={{
              ...styles.periodBtn,
              ...(periodMode === "month" ? styles.periodBtnActive : {}),
            }}
          >
            តាមខែ
          </button>
        </div>

        {periodMode === "day" && (
          <input
            type="date"
            value={selectedDay}
            onChange={(e) => setSelectedDay(e.target.value)}
            style={styles.dateInput}
          />
        )}

        {periodMode === "month" && (
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            style={styles.dateInput}
          />
        )}
      </div>

      {/* Summary Cards ($ + ៛) */}
      <div style={styles.summaryGrid}>
        <div style={{ ...styles.card, borderTop: "4px solid #3b82f6" }}>
          <span style={styles.cardLabel}>សមតុល្យសរុប (Balance)</span>
          <h2 style={{ ...styles.cardValue, color: balance >= 0 ? "#1f2937" : "#ef4444" }}>
            ${balance.toFixed(2)}
          </h2>
          <span style={styles.subCurrency}>≈ {formatKHR(balance)}</span>
        </div>

        <div style={{ ...styles.card, borderTop: "4px solid #10b981", backgroundColor: "#ecfdf5" }}>
          <span style={{ ...styles.cardLabel, color: "#065f46" }}>ចំណូល (Income)</span>
          <h2 style={{ ...styles.cardValue, color: "#10b981" }}>
            +${totalIncome.toFixed(2)}
          </h2>
          <span style={{ ...styles.subCurrency, color: "#047857" }}>
            ≈ +{formatKHR(totalIncome)}
          </span>
        </div>

        <div style={{ ...styles.card, borderTop: "4px solid #ef4444", backgroundColor: "#fef2f2" }}>
          <span style={{ ...styles.cardLabel, color: "#991b1b" }}>ចំណាយ (Expense)</span>
          <h2 style={{ ...styles.cardValue, color: "#ef4444" }}>
            -${totalExpense.toFixed(2)}
          </h2>
          <span style={{ ...styles.subCurrency, color: "#b91c1c" }}>
            ≈ -{formatKHR(totalExpense)}
          </span>
        </div>
      </div>

      {/* ចំនួនប្រតិបត្តិការសរុប */}
      <div style={styles.statsBar}>
        <span>
          ប្រតិបត្តិការសរុប: <strong>{periodItems.length}</strong>
        </span>
        <span style={{ color: "#10b981" }}>
          ចំណូល: <strong>{incomeItems.length}</strong>
        </span>
        <span style={{ color: "#ef4444" }}>
          ចំណាយ: <strong>{expenseItems.length}</strong>
        </span>
      </div>

      {/* Add Transaction Form Card */}
      <div style={styles.formCard}>
        <h3 style={styles.sectionTitle}>បន្ថែមប្រតិបត្តិការថ្មី</h3>
        <form onSubmit={handleAdd} style={styles.form}>
          <input
            type="text"
            placeholder="ចំណងជើង (ឧ. អាហារថ្ងៃត្រង់)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            style={styles.input}
          />
          <div style={styles.formRow}>
            <input
              type="number"
              step="0.01"
              placeholder="ចំនួនទឹកប្រាក់ ($)"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              style={{ ...styles.input, flex: 1 }}
            />
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              style={styles.select}
            >
              <option value="expense">ចំណាយ (-)</option>
              <option value="income">ចំណូល (+)</option>
            </select>
          </div>
          <button type="submit" style={styles.addButton}>
            + បន្ថែមទិន្នន័យ
          </button>
        </form>
      </div>

      {/* Search + Filter + Transaction History List */}
      <div style={styles.listSection}>
        <div style={styles.listHeader}>
          <h3 style={{ ...styles.sectionTitle, marginBottom: 0 }}>
            ប្រវត្តិ ({filteredItems.length})
          </h3>
          <div style={styles.filterGroup}>
            <button
              type="button"
              onClick={() => setFilterType("all")}
              style={{
                ...styles.filterBtn,
                ...(filterType === "all" ? styles.filterBtnActive : {}),
              }}
            >
              ទាំងអស់
            </button>
            <button
              type="button"
              onClick={() => setFilterType("income")}
              style={{
                ...styles.filterBtn,
                ...(filterType === "income" ? styles.filterBtnIncomeActive : {}),
              }}
            >
              ចំណូល
            </button>
            <button
              type="button"
              onClick={() => setFilterType("expense")}
              style={{
                ...styles.filterBtn,
                ...(filterType === "expense" ? styles.filterBtnExpenseActive : {}),
              }}
            >
              ចំណាយ
            </button>
          </div>
        </div>

        {/* ប្រអប់ស្វែងរកតាមចំណងជើង */}
        <div style={styles.searchRow}>
          <input
            type="text"
            placeholder="🔍 ស្វែងរកតាមចំណងជើង..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={styles.searchInput}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              style={styles.clearBtn}
            >
              សម្អាត
            </button>
          )}
        </div>

        {loading ? (
          <p style={styles.emptyText}>កំពុងទាញទិន្នន័យ...</p>
        ) : filteredItems.length === 0 ? (
          <p style={styles.emptyText}>រកមិនឃើញទិន្នន័យទេ...</p>
        ) : (
          <ul style={styles.list}>
            {filteredItems.map((item) => {
              const isIncome = item.type === "income";
              const isEditing = editingId === item.id;

              return (
                <li
                  key={item.id}
                  style={{
                    ...styles.listItem,
                    borderLeft: `5px solid ${isIncome ? "#10b981" : "#ef4444"}`,
                  }}
                >
                  {isEditing ? (
                    <form
                      onSubmit={(e) => handleUpdate(e, item.id)}
                      style={styles.editForm}
                    >
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        style={styles.smallInput}
                        placeholder="ចំណងជើង"
                      />
                      <div style={styles.editRow}>
                        <input
                          type="number"
                          step="0.01"
                          value={editAmount}
                          onChange={(e) => setEditAmount(e.target.value)}
                          style={{ ...styles.smallInput, flex: 1 }}
                          placeholder="ចំនួន ($)"
                        />
                        <select
                          value={editType}
                          onChange={(e) => setEditType(e.target.value)}
                          style={styles.smallSelect}
                        >
                          <option value="expense">ចំណាយ (-)</option>
                          <option value="income">ចំណូល (+)</option>
                        </select>
                      </div>
                      <div style={styles.editActions}>
                        <button type="submit" style={styles.saveEditBtn}>
                          រក្សាទុក
                        </button>
                        <button
                          type="button"
                          onClick={cancelEdit}
                          style={styles.cancelEditBtn}
                        >
                          បោះបង់
                        </button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <div>
                        <div style={styles.itemTitle}>{item.title}</div>
                        <div style={styles.metaRow}>
                          <span
                            style={{
                              ...styles.badge,
                              backgroundColor: isIncome ? "#d1fae5" : "#fee2e2",
                              color: isIncome ? "#065f46" : "#991b1b",
                            }}
                          >
                            {isIncome ? "ចំណូល" : "ចំណាយ"}
                          </span>
                          <span style={styles.itemDate}>
                            {formatDisplayDate(item.created_at)}
                          </span>
                        </div>
                      </div>

                      <div style={styles.itemRight}>
                        <div style={{ textAlign: "right" }}>
                          <div
                            style={{
                              ...styles.itemAmount,
                              color: isIncome ? "#10b981" : "#ef4444",
                            }}
                          >
                            {isIncome ? "+" : "-"}${Number(item.amount).toFixed(2)}
                          </div>
                          <div style={styles.itemKHR}>
                            {isIncome ? "+" : "-"}
                            {formatKHR(item.amount)}
                          </div>
                        </div>

                        <div style={styles.actionBtns}>
                          <button
                            type="button"
                            onClick={() => startEdit(item)}
                            style={styles.editButton}
                            title="កែប្រែទិន្នន័យ"
                          >
                            កែ
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(item.id)}
                            style={styles.deleteButton}
                            title="លុបទិន្នន័យ"
                          >
                            លុប
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

const styles = {
  periodBox: {
    backgroundColor: "#ffffff",
    padding: "10px 12px",
    borderRadius: "10px",
    boxShadow: "0 1px 4px rgba(0,0,0,0.05)",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "8px",
    marginBottom: "12px",
    flexWrap: "wrap",
  },
  periodTabs: {
    display: "flex",
    gap: "6px",
  },
  periodBtn: {
    padding: "6px 10px",
    borderRadius: "8px",
    border: "1px solid #d1d5db",
    backgroundColor: "#ffffff",
    color: "#374151",
    fontSize: "12px",
    fontWeight: "600",
    cursor: "pointer",
  },
  periodBtnActive: {
    backgroundColor: "#1f2937",
    borderColor: "#1f2937",
    color: "#ffffff",
  },
  dateInput: {
    padding: "6px 10px",
    borderRadius: "8px",
    border: "1px solid #d1d5db",
    fontSize: "13px",
    color: "#1f2937",
  },
  summaryGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(135px, 1fr))",
    gap: "12px",
    marginBottom: "12px",
  },
  card: {
    backgroundColor: "#ffffff",
    padding: "14px",
    borderRadius: "12px",
    boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
    display: "flex",
    flexDirection: "column",
    gap: "4px",
  },
  cardLabel: {
    fontSize: "13px",
    fontWeight: "600",
    color: "#6b7280",
  },
  cardValue: {
    fontSize: "20px",
    fontWeight: "700",
    margin: 0,
  },
  subCurrency: {
    fontSize: "12px",
    fontWeight: "600",
    color: "#4b5563",
  },
  statsBar: {
    backgroundColor: "#ffffff",
    padding: "10px 14px",
    borderRadius: "10px",
    boxShadow: "0 1px 4px rgba(0,0,0,0.05)",
    display: "flex",
    justifyContent: "space-between",
    fontSize: "13px",
    color: "#374151",
    marginBottom: "20px",
  },
  formCard: {
    backgroundColor: "#ffffff",
    padding: "20px",
    borderRadius: "12px",
    boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
    marginBottom: "24px",
  },
  sectionTitle: {
    fontSize: "16px",
    fontWeight: "600",
    marginBottom: "14px",
    color: "#374151",
  },
  form: {
    display: "flex",
    flexDirection: "column",
    gap: "12px",
  },
  formRow: {
    display: "flex",
    gap: "10px",
    flexWrap: "wrap",
  },
  input: {
    padding: "11px 14px",
    borderRadius: "8px",
    border: "1px solid #d1d5db",
    fontSize: "15px",
    outline: "none",
    width: "100%",
    boxSizing: "border-box",
  },
  select: {
    padding: "11px 14px",
    borderRadius: "8px",
    border: "1px solid #d1d5db",
    fontSize: "15px",
    backgroundColor: "#ffffff",
    cursor: "pointer",
  },
  addButton: {
    padding: "12px 16px",
    borderRadius: "8px",
    border: "none",
    backgroundColor: "#2563eb",
    color: "#ffffff",
    fontSize: "15px",
    fontWeight: "600",
    cursor: "pointer",
  },
  listSection: {
    marginTop: "8px",
  },
  listHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "8px",
    marginBottom: "10px",
    flexWrap: "wrap",
  },
  filterGroup: {
    display: "flex",
    gap: "6px",
  },
  filterBtn: {
    padding: "6px 10px",
    borderRadius: "8px",
    border: "1px solid #d1d5db",
    backgroundColor: "#ffffff",
    color: "#374151",
    fontSize: "12px",
    fontWeight: "600",
    cursor: "pointer",
  },
  filterBtnActive: {
    backgroundColor: "#2563eb",
    borderColor: "#2563eb",
    color: "#ffffff",
  },
  filterBtnIncomeActive: {
    backgroundColor: "#10b981",
    borderColor: "#10b981",
    color: "#ffffff",
  },
  filterBtnExpenseActive: {
    backgroundColor: "#ef4444",
    borderColor: "#ef4444",
    color: "#ffffff",
  },
  searchRow: {
    display: "flex",
    gap: "8px",
    marginBottom: "12px",
  },
  searchInput: {
    flex: 1,
    padding: "9px 12px",
    borderRadius: "8px",
    border: "1px solid #d1d5db",
    fontSize: "14px",
    outline: "none",
    backgroundColor: "#ffffff",
    boxSizing: "border-box",
  },
  clearBtn: {
    padding: "0 12px",
    borderRadius: "8px",
    border: "1px solid #d1d5db",
    backgroundColor: "#f9fafb",
    color: "#374151",
    fontSize: "13px",
    fontWeight: "600",
    cursor: "pointer",
  },
  emptyText: {
    textAlign: "center",
    color: "#9ca3af",
    padding: "20px",
    backgroundColor: "#ffffff",
    borderRadius: "12px",
  },
  list: {
    listStyle: "none",
    padding: 0,
    margin: 0,
    display: "flex",
    flexDirection: "column",
    gap: "10px",
  },
  listItem: {
    backgroundColor: "#ffffff",
    padding: "14px 16px",
    borderRadius: "10px",
    boxShadow: "0 1px 4px rgba(0,0,0,0.05)",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "12px",
  },
  itemTitle: {
    fontSize: "15px",
    fontWeight: "600",
    color: "#1f2937",
    marginBottom: "4px",
  },
  metaRow: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    flexWrap: "wrap",
  },
  badge: {
    fontSize: "11px",
    fontWeight: "600",
    padding: "2px 8px",
    borderRadius: "999px",
  },
  itemDate: {
    fontSize: "11px",
    color: "#9ca3af",
  },
  itemRight: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
  },
  itemAmount: {
    fontSize: "16px",
    fontWeight: "700",
  },
  itemKHR: {
    fontSize: "12px",
    color: "#6b7280",
    fontWeight: "500",
  },
  actionBtns: {
    display: "flex",
    gap: "6px",
  },
  editButton: {
    padding: "7px 10px",
    borderRadius: "8px",
    border: "1px solid #bfdbfe",
    backgroundColor: "#eff6ff",
    color: "#1d4ed8",
    fontSize: "13px",
    fontWeight: "600",
    cursor: "pointer",
  },
  deleteButton: {
    padding: "7px 10px",
    borderRadius: "8px",
    border: "1px solid #fecaca",
    backgroundColor: "#fef2f2",
    color: "#dc2626",
    fontSize: "13px",
    fontWeight: "600",
    cursor: "pointer",
  },
  editForm: {
    width: "100%",
    display: "flex",
    flexDirection: "column",
    gap: "8px",
  },
  editRow: {
    display: "flex",
    gap: "8px",
  },
  smallInput: {
    padding: "8px 10px",
    borderRadius: "8px",
    border: "1px solid #d1d5db",
    fontSize: "14px",
    width: "100%",
    boxSizing: "border-box",
  },
  smallSelect: {
    padding: "8px 10px",
    borderRadius: "8px",
    border: "1px solid #d1d5db",
    fontSize: "14px",
    backgroundColor: "#ffffff",
  },
  editActions: {
    display: "flex",
    gap: "8px",
    justifyContent: "flex-end",
  },
  saveEditBtn: {
    padding: "6px 12px",
    borderRadius: "8px",
    border: "none",
    backgroundColor: "#10b981",
    color: "#ffffff",
    fontSize: "13px",
    fontWeight: "600",
    cursor: "pointer",
  },
  cancelEditBtn: {
    padding: "6px 12px",
    borderRadius: "8px",
    border: "1px solid #d1d5db",
    backgroundColor: "#f3f4f6",
    color: "#374151",
    fontSize: "13px",
    fontWeight: "600",
    cursor: "pointer",
  },
};
