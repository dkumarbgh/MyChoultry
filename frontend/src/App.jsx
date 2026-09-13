import React, { useState, useEffect, useMemo } from "react";
import {
  LayoutGrid,
  Building2,
  CalendarDays,
  Receipt,
  Plus,
  X,
  Phone,
  MapPin,
  Users,
  UserCog,
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
  IndianRupee,
  CheckCircle2,
  Clock3,
  Trash2,
  Lock,
  LogOut,
  Eye,
  EyeOff,
  Pencil,
  ScrollText,
  BarChart3,
  Menu,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import { api, getToken, getStoredUser, setSession, clearSession, resolveUrl } from "./api";

// ---------- helpers ----------
const fmtINR = (n) => "₹" + Math.round(n || 0).toLocaleString("en-IN");

const fmtDate = (iso) => {
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
};

const monthLabel = (year, month) =>
  new Date(year, month, 1).toLocaleDateString("en-IN", { month: "long", year: "numeric" });

const todayISO = () => new Date().toISOString().slice(0, 10);

const EVENT_COLORS = {
  Wedding: "#6B1E2B",
  Reception: "#A87C1F",
  Engagement: "#1F5C56",
  "Naming Ceremony": "#7A4B9E",
  Birthday: "#B5502E",
};

const roleLabel = (role) => (role === "super_admin" ? "Super Admin" : "Hall Manager");

const NAV = [
  { key: "dashboard", label: "Dashboard", icon: LayoutGrid },
  { key: "halls", label: "Halls", icon: Building2 },
  { key: "bookings", label: "Bookings", icon: CalendarDays },
  { key: "billing", label: "Billing", icon: Receipt },
  { key: "reports", label: "Reports", icon: BarChart3 },
  { key: "team", label: "Team", icon: UserCog, superOnly: true },
  { key: "audit", label: "Audit Log", icon: ScrollText, superOnly: true },
];

// ============================================================
// Root: decides between the login screen and the signed-in app
// ============================================================
export default function App() {
  const [user, setUser] = useState(getStoredUser());
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (!getToken()) {
      setChecked(true);
      return;
    }
    api
      .me()
      .then(({ user }) => setUser(user))
      .catch(() => {
        clearSession();
        setUser(null);
      })
      .finally(() => setChecked(true));
  }, []);

  function handleLogin(token, user) {
    setSession(token, user);
    setUser(user);
  }

  function handleLogout() {
    clearSession();
    setUser(null);
  }

  if (!checked) return <div className="cm-empty">Loading…</div>;
  if (!user) return <Login onLogin={handleLogin} />;
  return <Shell user={user} onLogout={handleLogout} />;
}

// ---------- Login ----------
function Login({ onLogin }) {
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [testing, setTesting] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const { token, user } = await api.login(phone.trim(), password);
      onLogin(token, user);
    } catch (err) {
      setError(err.message || "Could not sign in");
    } finally {
      setLoading(false);
    }
  }

  async function testConnection() {
    setTesting(true);
    setTestResult(null);
    const url = resolveUrl("/api/health");
    try {
      const data = await api.health();
      setTestResult({ ok: true, message: `Reached ${url} — server responded: ${JSON.stringify(data)}` });
    } catch (err) {
      setTestResult({ ok: false, message: err.message || `Could not reach ${url}` });
    } finally {
      setTesting(false);
    }
  }

  return (
    <div className="cm-login-wrap">
      <div className="cm-login-card">
        <div className="cm-login-title">Shubha Mangala Group</div>
        <div className="cm-login-sub">Sign in to manage your halls</div>
        <form onSubmit={submit}>
          {error && <div className="cm-form-error">{error}</div>}
          <div className="cm-field">
            <label>Phone</label>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="9448010001" autoFocus />
          </div>
          <div className="cm-field">
            <label>Password</label>
            <div className="cm-password-wrap">
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
              <button type="button" className="cm-password-toggle" onClick={() => setShowPassword((s) => !s)} tabIndex={-1}>
                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>
          <button className="cm-btn" style={{ width: "100%", justifyContent: "center" }} disabled={loading}>
            {loading ? "Signing in…" : "Sign in"}
          </button>
        </form>

        <div className="cm-diagnostics">
          <div className="cm-diagnostics-row">
            <span>API target: <code>{resolveUrl("") === "" ? window.location.origin : resolveUrl("")}</code></span>
            <button type="button" className="cm-btn small secondary" onClick={testConnection} disabled={testing}>
              {testing ? "Testing…" : "Test connection"}
            </button>
          </div>
          {testResult && (
            <div className={testResult.ok ? "cm-diagnostics-ok" : "cm-diagnostics-fail"}>
              {testResult.message}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================
// Shell: signed-in app — fetches from the API and owns navigation
// ============================================================
function Shell({ user, onLogout }) {
  const [view, setView] = useState("dashboard");
  const [halls, setHalls] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [showBookingForm, setShowBookingForm] = useState(false);
  const [showHallForm, setShowHallForm] = useState(false);
  const [showUserForm, setShowUserForm] = useState(false);
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [resetPasswordUser, setResetPasswordUser] = useState(null);
  const [prefill, setPrefill] = useState(null);
  const [editingBooking, setEditingBooking] = useState(null);
  const [billBooking, setBillBooking] = useState(null);
  const [paymentBooking, setPaymentBooking] = useState(null);

  const isSuperAdmin = user.role === "super_admin";
  const today = todayISO();
  const thisMonth = today.slice(0, 7);

  const hallById = (id) => halls.find((h) => h.id === Number(id));

  async function refreshHalls() {
    setHalls(await api.getHalls());
  }
  async function refreshBookings() {
    setBookings(await api.getBookings());
  }
  async function refreshUsers() {
    if (!isSuperAdmin) return;
    setUsers(await api.getUsers());
  }

  useEffect(() => {
    setLoading(true);
    Promise.all([refreshHalls(), refreshBookings(), refreshUsers()])
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stats = useMemo(() => {
    const bookingsThisMonth = bookings.filter((b) => b.event_date.slice(0, 7) === thisMonth);
    const revenueThisMonth = bookingsThisMonth.reduce((s, b) => s + b.advance, 0);
    const pending = bookings.reduce((s, b) => s + b.balance, 0);
    return { halls: halls.length, bookingsThisMonth: bookingsThisMonth.length, revenueThisMonth, pending };
  }, [bookings, halls, thisMonth]);

  const revenueByMonth = useMemo(() => {
    const map = {};
    bookings.forEach((b) => {
      const key = b.event_date.slice(0, 7);
      map[key] = (map[key] || 0) + b.advance;
    });
    return Object.keys(map)
      .sort()
      .slice(-6)
      .map((k) => ({ month: new Date(k + "-01").toLocaleDateString("en-IN", { month: "short" }), revenue: map[k] }));
  }, [bookings]);

  const upcoming = useMemo(
    () => bookings.filter((b) => b.event_date >= today).sort((a, b) => a.event_date.localeCompare(b.event_date)).slice(0, 6),
    [bookings, today]
  );

  async function handleAddBooking(data) {
    await api.createBooking(data);
    await refreshBookings();
    setShowBookingForm(false);
    setPrefill(null);
  }

  async function handleUpdateBooking(id, data) {
    await api.updateBooking(id, data);
    await refreshBookings();
    setEditingBooking(null);
  }

  async function handleAddHall(data) {
    await api.createHall(data);
    await refreshHalls();
    setShowHallForm(false);
  }

  async function handleRemoveHall(id) {
    await api.deleteHall(id);
    await Promise.all([refreshHalls(), refreshBookings()]);
  }

  async function handleRecordPayment(bookingId, amount) {
    await api.recordPayment(bookingId, amount);
    await refreshBookings();
    setPaymentBooking(null);
  }

  async function handleAddUser(data) {
    await api.createUser(data);
    await refreshUsers();
    setShowUserForm(false);
  }

  async function handleRemoveUser(id) {
    await api.deleteUser(id);
    await refreshUsers();
  }

  async function handleUpdateUserHalls(id, hallIds) {
    await api.updateUserHalls(id, hallIds);
    await refreshUsers();
  }

  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  return (
    <div className="cm-root">
      {mobileNavOpen && <div className="cm-nav-backdrop" onClick={() => setMobileNavOpen(false)} />}

      <div className="cm-mobile-topbar">
        <button className="cm-hamburger" onClick={() => setMobileNavOpen(true)} aria-label="Open menu">
          <Menu size={20} />
        </button>
        <div className="cm-brand" style={{ fontSize: 18 }}>Shubha Mangala Group</div>
      </div>

      <div className={`cm-sidebar ${mobileNavOpen ? "cm-sidebar-open" : ""}`}>
        <button className="cm-sidebar-close" onClick={() => setMobileNavOpen(false)} aria-label="Close menu">
          <X size={18} />
        </button>
        <div className="cm-brand">Shubha Mangala Group</div>
        <div className="cm-brand-sub">Multi-hall choultry management</div>
        <div>
          {NAV.filter((n) => !n.superOnly || isSuperAdmin).map((n) => {
            const Icon = n.icon;
            return (
              <div
                key={n.key}
                className={`cm-nav-item ${view === n.key ? "active" : ""}`}
                onClick={() => {
                  setView(n.key);
                  setMobileNavOpen(false);
                }}
              >
                <Icon size={16} />
                {n.label}
              </div>
            );
          })}
        </div>
        <div className="cm-sidebar-footer">
          <div style={{ fontWeight: 600, color: "#FBF6ED", fontSize: 13 }}>{user.name}</div>
          <div style={{ display: "flex", alignItems: "center", gap: 5, marginTop: 3 }}>
            {isSuperAdmin ? <ShieldCheck size={12} /> : <Lock size={12} />}
            {roleLabel(user.role)}
          </div>
          <button className="cm-logout-btn" onClick={() => setShowChangePassword(true)}>
            <Lock size={13} /> Change password
          </button>
          <button className="cm-logout-btn" onClick={onLogout}>
            <LogOut size={13} /> Sign out
          </button>
        </div>
      </div>

      <div className="cm-main">
        <div className="cm-topbar">
          <div className="cm-title">
            {view === "dashboard" && "Dashboard"}
            {view === "halls" && "Halls"}
            {view === "bookings" && "Bookings"}
            {view === "billing" && "Billing"}
            {view === "reports" && "Reports"}
            {view === "team" && "Team"}
            {view === "audit" && "Audit Log"}
          </div>
          <div className="cm-date">{fmtDate(today)}</div>
        </div>

        {error && <div className="cm-form-error">{error}</div>}
        {loading ? (
          <div className="cm-empty">Loading your halls…</div>
        ) : (
          <>
            {view === "dashboard" && (
              <Dashboard stats={stats} revenueByMonth={revenueByMonth} upcoming={upcoming} hallById={hallById} />
            )}

            {view === "halls" && (
              <HallsView
                halls={halls}
                bookings={bookings}
                canManage={isSuperAdmin}
                onAdd={() => setShowHallForm(true)}
                onRemove={handleRemoveHall}
              />
            )}

            {view === "bookings" && (
              <BookingsView
                halls={halls}
                bookings={bookings}
                hallById={hallById}
                today={today}
                onNewBooking={(pf) => {
                  setPrefill(pf || null);
                  setShowBookingForm(true);
                }}
                onEditBooking={(b) => setEditingBooking(b)}
              />
            )}

            {view === "billing" && (
              <BillingView
                bookings={bookings}
                hallById={hallById}
                onViewBill={(b) => setBillBooking(b)}
                onRecordPayment={(b) => setPaymentBooking(b)}
              />
            )}

            {view === "reports" && <ReportsView halls={halls} />}

            {view === "team" && !isSuperAdmin && (
              <div className="cm-empty">
                <Lock size={18} style={{ marginBottom: 8 }} />
                <br />
                Only a super admin can manage the team.
              </div>
            )}

            {view === "team" && isSuperAdmin && (
              <TeamView
                users={users}
                halls={halls}
                currentUserId={user.id}
                onAdd={() => setShowUserForm(true)}
                onRemove={handleRemoveUser}
                onUpdateHalls={handleUpdateUserHalls}
                onResetPassword={(u) => setResetPasswordUser(u)}
              />
            )}

            {view === "audit" && !isSuperAdmin && (
              <div className="cm-empty">
                <Lock size={18} style={{ marginBottom: 8 }} />
                <br />
                Only a super admin can view the audit log.
              </div>
            )}

            {view === "audit" && isSuperAdmin && <AuditLogView />}
          </>
        )}
      </div>

      {showBookingForm && (
        <BookingFormModal
          halls={halls}
          prefill={prefill}
          onClose={() => {
            setShowBookingForm(false);
            setPrefill(null);
          }}
          onSubmit={handleAddBooking}
        />
      )}

      {editingBooking && (
        <BookingFormModal
          halls={halls}
          editing={editingBooking}
          onClose={() => setEditingBooking(null)}
          onSubmit={(data) => handleUpdateBooking(editingBooking.id, data)}
        />
      )}

      {showHallForm && <HallFormModal onClose={() => setShowHallForm(false)} onSubmit={handleAddHall} />}

      {showUserForm && <UserFormModal halls={halls} onClose={() => setShowUserForm(false)} onSubmit={handleAddUser} />}

      {showChangePassword && <ChangePasswordModal onClose={() => setShowChangePassword(false)} />}

      {resetPasswordUser && (
        <ResetPasswordModal
          user={resetPasswordUser}
          onClose={() => setResetPasswordUser(null)}
          onSubmit={async (newPassword) => {
            await api.resetUserPassword(resetPasswordUser.id, newPassword);
            setResetPasswordUser(null);
          }}
        />
      )}

      {billBooking && (
        <BillModal booking={billBooking} hall={hallById(billBooking.hall_id)} onClose={() => setBillBooking(null)} />
      )}

      {paymentBooking && (
        <PaymentModal
          booking={paymentBooking}
          onClose={() => setPaymentBooking(null)}
          onSubmit={(amt) => handleRecordPayment(paymentBooking.id, amt)}
        />
      )}
    </div>
  );
}

// ---------- Dashboard ----------
function Dashboard({ stats, revenueByMonth, upcoming, hallById }) {
  return (
    <div>
      <div className="cm-stats-row">
        <div className="cm-stat" style={{ borderBottom: "3px solid #6B1E2B" }}>
          <div className="cm-stat-num" style={{ color: "#6B1E2B" }}>{stats.halls}</div>
          <div className="cm-stat-label">Halls managed</div>
        </div>
        <div className="cm-stat" style={{ borderBottom: "3px solid #1F5C56" }}>
          <div className="cm-stat-num" style={{ color: "#1F5C56" }}>{stats.bookingsThisMonth}</div>
          <div className="cm-stat-label">Bookings this month</div>
        </div>
        <div className="cm-stat" style={{ borderBottom: "3px solid #A87C1F" }}>
          <div className="cm-stat-num" style={{ color: "#A87C1F" }}>{fmtINR(stats.revenueThisMonth)}</div>
          <div className="cm-stat-label">Collected this month</div>
        </div>
        <div className="cm-stat" style={{ borderBottom: "3px solid #B5502E" }}>
          <div className="cm-stat-num" style={{ color: "#B5502E" }}>{fmtINR(stats.pending)}</div>
          <div className="cm-stat-label">Pending balance</div>
        </div>
      </div>

      <div style={{ display: "flex", gap: 28, flexWrap: "wrap" }}>
        <div style={{ flex: "1 1 320px" }}>
          <div className="cm-section-title">Collections, recent months</div>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={revenueByMonth}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E3D8C4" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 12, fill: "#6B6055" }} axisLine={{ stroke: "#E3D8C4" }} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: "#6B6055" }} axisLine={false} tickLine={false} width={40} />
              <Tooltip formatter={(v) => fmtINR(v)} contentStyle={{ fontSize: 12, borderRadius: 4, borderColor: "#E3D8C4" }} />
              <Bar dataKey="revenue" fill="#A87C1F" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div style={{ flex: "1 1 320px" }}>
          <div className="cm-section-title">Upcoming functions</div>
            <div className="cm-table-wrap">
          <table className="cm-table">
            <thead>
              <tr><th>Date</th><th>Hall</th><th>Customer</th><th>Event</th></tr>
            </thead>
            <tbody>
              {upcoming.map((b) => (
                <tr key={b.id}>
                  <td>{fmtDate(b.event_date)}</td>
                  <td>{hallById(b.hall_id)?.name}</td>
                  <td>{b.customer_name}</td>
                  <td>
                    <span className="cm-badge" style={{ background: EVENT_COLORS[b.event_type] + "22", color: EVENT_COLORS[b.event_type] }}>
                      {b.event_type}
                    </span>
                  </td>
                </tr>
              ))}
              {upcoming.length === 0 && (
                <tr><td colSpan={4} className="cm-empty">No upcoming functions booked yet.</td></tr>
              )}
            </tbody>
          </table>
            </div>
        </div>
      </div>
    </div>
  );
}

// ---------- Halls ----------
function HallsView({ halls, bookings, canManage, onAdd, onRemove }) {
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
        <div className="cm-section-title" style={{ marginBottom: 0 }}>All halls</div>
        {canManage && <button className="cm-btn" onClick={onAdd}><Plus size={14} /> Add hall</button>}
      </div>
      {halls.length === 0 && <div className="cm-empty">No halls assigned to this account yet.</div>}
      <div className="cm-halls-grid">
        {halls.map((h) => {
          const count = bookings.filter((b) => b.hall_id === h.id).length;
          return (
            <div key={h.id} className="cm-hall-card">
              <h3>{h.name}</h3>
              <div className="cm-hall-meta"><MapPin size={13} /> {h.location}</div>
              <div className="cm-hall-meta"><Users size={13} /> Seats up to {h.capacity}</div>
              <div className="cm-hall-meta"><IndianRupee size={13} /> {fmtINR(h.rate)} per function</div>
              <div style={{ marginTop: 10, fontSize: 12.5, color: "#6B6055" }}>{count} booking{count !== 1 ? "s" : ""} on record</div>
              {canManage && (
                <button className="cm-btn small secondary" style={{ marginTop: 12 }} onClick={() => onRemove(h.id)}>
                  <Trash2 size={12} /> Remove
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------- Team ----------
function TeamView({ users, halls, currentUserId, onAdd, onRemove, onUpdateHalls, onResetPassword }) {
  function toggleHall(u, hallId) {
    const has = u.hallIds.includes(hallId);
    const next = has ? u.hallIds.filter((id) => id !== hallId) : [...u.hallIds, hallId];
    onUpdateHalls(u.id, next);
  }

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
        <div className="cm-section-title" style={{ marginBottom: 0 }}>Users &amp; hall access</div>
        <button className="cm-btn" onClick={onAdd}><Plus size={14} /> Add user</button>
      </div>

            <div className="cm-table-wrap">
      <table className="cm-table">
        <thead>
          <tr><th>Name</th><th>Phone</th><th>Role</th><th>Assigned halls</th><th></th></tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id}>
              <td style={{ fontWeight: 600 }}>
                {u.name}
                {u.id === currentUserId && <span style={{ color: "#6B6055", fontWeight: 400 }}> (you)</span>}
              </td>
              <td>{u.phone}</td>
              <td>
                <span className="cm-badge" style={{ background: u.role === "super_admin" ? "#6B1E2B22" : "#1F5C5622", color: u.role === "super_admin" ? "#6B1E2B" : "#1F5C56" }}>
                  {roleLabel(u.role)}
                </span>
              </td>
              <td>
                {u.role === "super_admin" ? (
                  <span style={{ color: "#6B6055", fontSize: 12.5 }}>All halls</span>
                ) : (
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    {halls.map((h) => {
                      const active = u.hallIds.includes(h.id);
                      return (
                        <span
                          key={h.id}
                          onClick={() => toggleHall(u, h.id)}
                          className="cm-badge"
                          style={{
                            cursor: "pointer",
                            background: active ? "#A87C1F22" : "transparent",
                            color: active ? "#A87C1F" : "#B0A18C",
                            border: `1px solid ${active ? "#A87C1F" : "#E3D8C4"}`,
                          }}
                        >
                          {h.name}
                        </span>
                      );
                    })}
                  </div>
                )}
              </td>
              <td style={{ whiteSpace: "nowrap" }}>
                <button className="cm-btn small secondary" style={{ marginRight: 6 }} onClick={() => onResetPassword(u)}>
                  <Lock size={12} /> Reset password
                </button>
                {u.role !== "super_admin" && u.id !== currentUserId && (
                  <button className="cm-btn small secondary" onClick={() => onRemove(u.id)}>
                    <Trash2 size={12} /> Remove
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
            </div>
      <div style={{ fontSize: 12, color: "#6B6055", marginTop: 12 }}>
        Click a hall badge to grant or revoke a manager's access to that hall.
      </div>
    </div>
  );
}

// ---------- Bookings (list + calendar) ----------
function BookingsView({ halls, bookings, hallById, today, onNewBooking, onEditBooking }) {
  const [mode, setMode] = useState("calendar");
  const [selectedHall, setSelectedHall] = useState(halls[0]?.id);
  const [cursor, setCursor] = useState(() => {
    const d = new Date(today);
    return { year: d.getFullYear(), month: d.getMonth() };
  });

  useEffect(() => {
    if (!selectedHall && halls[0]) setSelectedHall(halls[0].id);
  }, [halls, selectedHall]);

  if (halls.length === 0) {
    return <div className="cm-empty">No hall is assigned to this account yet. Ask your super admin for access.</div>;
  }

  const monthBookings = useMemo(() => {
    const map = {};
    bookings.filter((b) => b.hall_id === selectedHall).forEach((b) => {
      const d = new Date(b.event_date + "T00:00:00");
      if (d.getFullYear() === cursor.year && d.getMonth() === cursor.month) map[d.getDate()] = b;
    });
    return map;
  }, [bookings, selectedHall, cursor]);

  const firstDay = new Date(cursor.year, cursor.month, 1).getDay();
  const daysInMonth = new Date(cursor.year, cursor.month + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  function cellDateISO(day) {
    const mm = String(cursor.month + 1).padStart(2, "0");
    const dd = String(day).padStart(2, "0");
    return `${cursor.year}-${mm}-${dd}`;
  }

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18, flexWrap: "wrap", gap: 10 }}>
        <div style={{ display: "flex", gap: 8 }}>
          <button className={`cm-btn small ${mode === "calendar" ? "" : "secondary"}`} onClick={() => setMode("calendar")}>Calendar</button>
          <button className={`cm-btn small ${mode === "list" ? "" : "secondary"}`} onClick={() => setMode("list")}>List</button>
        </div>
        <button className="cm-btn" onClick={() => onNewBooking()}><Plus size={14} /> New booking</button>
      </div>

      {mode === "calendar" && (
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 14, flexWrap: "wrap" }}>
            <select
              value={selectedHall}
              onChange={(e) => setSelectedHall(Number(e.target.value))}
              style={{ padding: "7px 10px", borderRadius: 4, border: "1px solid #E3D8C4", fontSize: 13.5, fontFamily: "'Work Sans', sans-serif" }}
            >
              {halls.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
            </select>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <ChevronLeft size={16} style={{ cursor: "pointer" }} onClick={() =>
                setCursor((c) => (c.month === 0 ? { year: c.year - 1, month: 11 } : { year: c.year, month: c.month - 1 }))
              } />
              <div className="cm-h" style={{ fontSize: 17, fontWeight: 600, minWidth: 150, textAlign: "center" }}>
                {monthLabel(cursor.year, cursor.month)}
              </div>
              <ChevronRight size={16} style={{ cursor: "pointer" }} onClick={() =>
                setCursor((c) => (c.month === 11 ? { year: c.year + 1, month: 0 } : { year: c.year, month: c.month + 1 }))
              } />
            </div>
          </div>

          <div className="cm-cal-grid" style={{ marginBottom: 4 }}>
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
              <div key={d} style={{ fontSize: 11.5, color: "#6B6055", fontWeight: 600, textAlign: "center", paddingBottom: 4 }}>{d}</div>
            ))}
          </div>
          <div className="cm-cal-grid">
            {cells.map((day, i) => {
              if (!day) return <div key={i} className="cm-cal-cell empty" />;
              const booking = monthBookings[day];
              const iso = cellDateISO(day);
              return (
                <div
                  key={i}
                  className="cm-cal-cell"
                  onClick={() => (booking ? onEditBooking(booking) : onNewBooking({ hallId: selectedHall, date: iso }))}
                  title={booking ? `${booking.customer_name} — ${booking.event_type} (click to edit)` : "Available — click to book"}
                >
                  <div className="cm-cal-daynum">{day}</div>
                  {booking && (
                    <div className="cm-cal-event" style={{ background: EVENT_COLORS[booking.event_type] }}>
                      {booking.event_type}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {mode === "list" && (
            <div className="cm-table-wrap">
        <table className="cm-table">
          <thead>
            <tr><th>Date</th><th>Hall</th><th>Customer</th><th>Phone</th><th>Event</th><th>Total</th><th>Balance</th><th></th></tr>
          </thead>
          <tbody>
            {[...bookings].sort((a, b) => a.event_date.localeCompare(b.event_date)).map((b) => (
              <tr key={b.id}>
                <td>{fmtDate(b.event_date)}</td>
                <td>{hallById(b.hall_id)?.name}</td>
                <td>{b.customer_name}</td>
                <td>{b.phone}</td>
                <td>
                  <span className="cm-badge" style={{ background: EVENT_COLORS[b.event_type] + "22", color: EVENT_COLORS[b.event_type] }}>
                    {b.event_type}
                  </span>
                </td>
                <td>{fmtINR(b.total)}</td>
                <td style={{ color: b.balance > 0 ? "#B5502E" : "#3F7D57", fontWeight: 600 }}>{fmtINR(b.balance)}</td>
                <td>
                  <button className="cm-btn small secondary" onClick={() => onEditBooking(b)}>
                    <Pencil size={12} /> Edit
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
            </div>
      )}
    </div>
  );
}

// ---------- Billing ----------
function BillingView({ bookings, hallById, onViewBill, onRecordPayment }) {
  const sorted = [...bookings].sort((a, b) => b.event_date.localeCompare(a.event_date));
  return (
    <div>
      <div className="cm-section-title">Invoices &amp; payments</div>
            <div className="cm-table-wrap">
      <table className="cm-table">
        <thead>
          <tr><th>Date</th><th>Hall</th><th>Customer</th><th>Total</th><th>Received</th><th>Balance</th><th>Status</th><th></th></tr>
        </thead>
        <tbody>
          {sorted.map((b) => {
            const paid = b.balance === 0;
            return (
              <tr key={b.id}>
                <td>{fmtDate(b.event_date)}</td>
                <td>{hallById(b.hall_id)?.name}</td>
                <td>{b.customer_name}</td>
                <td>{fmtINR(b.total)}</td>
                <td>{fmtINR(b.advance)}</td>
                <td style={{ fontWeight: 600, color: paid ? "#3F7D57" : "#B5502E" }}>{fmtINR(b.balance)}</td>
                <td>
                  <span className="cm-badge" style={{ background: paid ? "#3F7D5722" : "#B5502E22", color: paid ? "#3F7D57" : "#B5502E", display: "inline-flex", alignItems: "center", gap: 4 }}>
                    {paid ? <CheckCircle2 size={11} /> : <Clock3 size={11} />} {paid ? "Paid" : "Due"}
                  </span>
                </td>
                <td style={{ whiteSpace: "nowrap" }}>
                  <button className="cm-btn small secondary" style={{ marginRight: 6 }} onClick={() => onViewBill(b)}>Bill</button>
                  {!paid && <button className="cm-btn small" onClick={() => onRecordPayment(b)}>Record payment</button>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
            </div>
    </div>
  );
}

// ---------- Reports ----------
function ReportsView({ halls }) {
  const firstOfMonth = todayISO().slice(0, 8) + "01";
  const [from, setFrom] = useState(firstOfMonth);
  const [to, setTo] = useState(todayISO());
  const [hallId, setHallId] = useState("");
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    setError("");
    api
      .getReport(from, to)
      .then(setReport)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [from, to]);

  const filteredByHall = useMemo(() => {
    if (!report) return null;
    if (!hallId) return report;
    const hid = Number(hallId);
    const bookings = report.bookings.filter((b) => b.hall_id === hid);
    return {
      totalBookings: bookings.length,
      totalCollected: bookings.reduce((s, b) => s + b.advance, 0),
      totalPending: bookings.reduce((s, b) => s + b.balance, 0),
      byHall: report.byHall.filter((h) => h.hallId === hid),
      byMonth: report.byMonth, // month chart left as-is for context; hall filter mainly narrows the totals/table
      bookings,
    };
  }, [report, hallId]);

  const data = filteredByHall;

  return (
    <div>
      <div style={{ display: "flex", gap: 14, flexWrap: "wrap", alignItems: "flex-end", marginBottom: 22 }}>
        <div className="cm-field" style={{ marginBottom: 0 }}>
          <label>From</label>
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div className="cm-field" style={{ marginBottom: 0 }}>
          <label>To</label>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
        <div className="cm-field" style={{ marginBottom: 0, minWidth: 180 }}>
          <label>Hall</label>
          <select value={hallId} onChange={(e) => setHallId(e.target.value)}>
            <option value="">All halls</option>
            {halls.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
          </select>
        </div>
      </div>

      {error && <div className="cm-form-error">{error}</div>}
      {loading && <div className="cm-empty">Loading report…</div>}

      {!loading && data && (
        <>
          <div className="cm-stats-row">
            <div className="cm-stat" style={{ borderBottom: "3px solid #1F5C56" }}>
              <div className="cm-stat-num" style={{ color: "#1F5C56" }}>{data.totalBookings}</div>
              <div className="cm-stat-label">Bookings in range</div>
            </div>
            <div className="cm-stat" style={{ borderBottom: "3px solid #A87C1F" }}>
              <div className="cm-stat-num" style={{ color: "#A87C1F" }}>{fmtINR(data.totalCollected)}</div>
              <div className="cm-stat-label">Collected in range</div>
            </div>
            <div className="cm-stat" style={{ borderBottom: "3px solid #B5502E" }}>
              <div className="cm-stat-num" style={{ color: "#B5502E" }}>{fmtINR(data.totalPending)}</div>
              <div className="cm-stat-label">Pending in range</div>
            </div>
          </div>

          <div style={{ display: "flex", gap: 28, flexWrap: "wrap" }}>
            <div style={{ flex: "1 1 320px" }}>
              <div className="cm-section-title">Bookings &amp; collections by month</div>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={report.byMonth}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E3D8C4" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: "#6B6055" }} axisLine={{ stroke: "#E3D8C4" }} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "#6B6055" }} axisLine={false} tickLine={false} width={40} />
                  <Tooltip formatter={(v) => fmtINR(v)} contentStyle={{ fontSize: 12, borderRadius: 4, borderColor: "#E3D8C4" }} />
                  <Bar dataKey="collected" fill="#A87C1F" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div style={{ flex: "1 1 320px" }}>
              <div className="cm-section-title">By hall</div>
            <div className="cm-table-wrap">
              <table className="cm-table">
                <thead>
                  <tr><th>Hall</th><th>Bookings</th><th>Collected</th></tr>
                </thead>
                <tbody>
                  {data.byHall.map((h) => (
                    <tr key={h.hallId}>
                      <td>{h.hallName}</td>
                      <td>{h.bookings}</td>
                      <td>{fmtINR(h.collected)}</td>
                    </tr>
                  ))}
                  {data.byHall.length === 0 && <tr><td colSpan={3} className="cm-empty">No bookings in this range.</td></tr>}
                </tbody>
              </table>
            </div>
            </div>
          </div>

          <div style={{ marginTop: 26 }}>
            <div className="cm-section-title">Bookings in range</div>
            <div className="cm-table-wrap">
            <table className="cm-table">
              <thead>
                <tr><th>Date</th><th>Hall</th><th>Customer</th><th>Event</th><th>Total</th><th>Collected</th><th>Balance</th></tr>
              </thead>
              <tbody>
                {data.bookings.map((b) => (
                  <tr key={b.id}>
                    <td>{fmtDate(b.event_date)}</td>
                    <td>{halls.find((h) => h.id === b.hall_id)?.name}</td>
                    <td>{b.customer_name}</td>
                    <td>{b.event_type}</td>
                    <td>{fmtINR(b.total)}</td>
                    <td>{fmtINR(b.advance)}</td>
                    <td style={{ color: b.balance > 0 ? "#B5502E" : "#3F7D57", fontWeight: 600 }}>{fmtINR(b.balance)}</td>
                  </tr>
                ))}
                {data.bookings.length === 0 && <tr><td colSpan={7} className="cm-empty">No bookings in this range.</td></tr>}
              </tbody>
            </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// ---------- Audit Log ----------
function describeAudit(entry) {
  const d = entry.details || {};
  switch (`${entry.action}:${entry.entity_type}`) {
    case "create:hall":
      return `Added hall "${d.name}"`;
    case "delete:hall":
      return `Removed hall "${d.name}"`;
    case "create:booking":
      return `Created booking for ${d.customerName} (${d.eventType}, ${d.date})`;
    case "update:booking":
      return `Edited booking — ${d.before?.customerName || ""} → ${d.after?.customerName || ""}, ${d.before?.date} → ${d.after?.date}`;
    case "payment:booking":
      return `Recorded payment of ${fmtINR(d.amount)} for ${d.customerName}`;
    case "create:user":
      return `Added user "${d.name}" (${roleLabel(d.role)})`;
    case "update:user":
      return `Updated hall access for "${d.name}"`;
    case "delete:user":
      return `Removed user "${d.name}"`;
    default:
      return `${entry.action} ${entry.entity_type} #${entry.entity_id}`;
  }
}

function AuditLogView() {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .getAuditLog()
      .then(setEntries)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <div className="cm-section-title">Recent changes</div>
      {error && <div className="cm-form-error">{error}</div>}
      {loading ? (
        <div className="cm-empty">Loading audit log…</div>
      ) : (
            <div className="cm-table-wrap">
        <table className="cm-table">
          <thead>
            <tr><th>When</th><th>By</th><th>Action</th></tr>
          </thead>
          <tbody>
            {entries.map((e) => (
              <tr key={e.id}>
                <td style={{ whiteSpace: "nowrap" }}>{e.created_at}</td>
                <td>{e.user_name || "—"}</td>
                <td>{describeAudit(e)}</td>
              </tr>
            ))}
            {entries.length === 0 && <tr><td colSpan={3} className="cm-empty">No activity recorded yet.</td></tr>}
          </tbody>
        </table>
            </div>
      )}
    </div>
  );
}


function BookingFormModal({ halls, prefill, editing, onClose, onSubmit }) {
  const isEdit = Boolean(editing);
  const initialHallId = editing ? editing.hall_id : prefill?.hallId || halls[0]?.id;

  const [form, setForm] = useState({
    hallId: initialHallId,
    date: editing ? editing.event_date : prefill?.date || todayISO(),
    customerName: editing ? editing.customer_name : "",
    phone: editing ? editing.phone : "",
    eventType: editing ? editing.event_type : "Wedding",
    total: editing ? editing.total : halls.find((h) => h.id === initialHallId)?.rate || 0,
    advance: "",
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function update(k, v) {
    setForm((f) => {
      const next = { ...f, [k]: v };
      if (k === "hallId" && !isEdit) {
        const h = halls.find((h) => h.id === Number(v));
        next.total = h ? h.rate : f.total;
      }
      return next;
    });
  }

  async function submit() {
    if (!form.customerName || !form.date) return;
    setError("");
    setSaving(true);
    try {
      const payload = {
        customerName: form.customerName,
        phone: form.phone,
        eventType: form.eventType,
        date: form.date,
        total: Number(form.total) || 0,
      };
      if (isEdit) {
        await onSubmit(payload);
      } else {
        await onSubmit({ ...payload, hallId: Number(form.hallId), advance: Number(form.advance) || 0 });
      }
    } catch (err) {
      setError(err.message || `Could not ${isEdit ? "update" : "create"} booking`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="cm-modal-backdrop" onClick={onClose}>
      <div className="cm-modal" onClick={(e) => e.stopPropagation()}>
        <div className="cm-modal-head">
          <h3>{isEdit ? "Edit booking" : "New booking"}</h3>
          <X size={18} style={{ cursor: "pointer" }} onClick={onClose} />
        </div>
        {error && <div className="cm-form-error">{error}</div>}

        <div className="cm-field">
          <label>Hall</label>
          {isEdit ? (
            <input value={halls.find((h) => h.id === form.hallId)?.name || ""} disabled />
          ) : (
            <select value={form.hallId} onChange={(e) => update("hallId", e.target.value)}>
              {halls.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
            </select>
          )}
        </div>
        <div className="cm-row2">
          <div className="cm-field">
            <label>Function date</label>
            <input type="date" value={form.date} onChange={(e) => update("date", e.target.value)} />
          </div>
          <div className="cm-field">
            <label>Event type</label>
            <select value={form.eventType} onChange={(e) => update("eventType", e.target.value)}>
              {Object.keys(EVENT_COLORS).map((e) => <option key={e} value={e}>{e}</option>)}
            </select>
          </div>
        </div>
        <div className="cm-field">
          <label>Customer name</label>
          <input value={form.customerName} onChange={(e) => update("customerName", e.target.value)} placeholder="e.g. Nataraj & Shwetha" />
        </div>
        <div className="cm-field">
          <label>Phone</label>
          <input value={form.phone} onChange={(e) => update("phone", e.target.value)} placeholder="98450 12233" />
        </div>
        <div className="cm-row2">
          <div className="cm-field">
            <label>Total amount (₹)</label>
            <input type="number" value={form.total} onChange={(e) => update("total", e.target.value)} />
          </div>
          {!isEdit && (
            <div className="cm-field">
              <label>Advance received (₹)</label>
              <input type="number" value={form.advance} onChange={(e) => update("advance", e.target.value)} placeholder="0" />
            </div>
          )}
        </div>
        {isEdit && (
          <div style={{ fontSize: 12, color: "#6B6055", marginBottom: 6 }}>
            To record a new payment, use "Record payment" from the Billing tab instead — this form only edits the booking's details.
          </div>
        )}

        <button className="cm-btn" style={{ width: "100%", justifyContent: "center", marginTop: 6 }} onClick={submit} disabled={saving}>
          {saving ? "Saving…" : isEdit ? "Save changes" : "Confirm booking"}
        </button>
      </div>
    </div>
  );
}

function HallFormModal({ onClose, onSubmit }) {
  const [form, setForm] = useState({ name: "", location: "", capacity: "", rate: "" });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit() {
    if (!form.name) return;
    setError("");
    setSaving(true);
    try {
      await onSubmit({ name: form.name, location: form.location, capacity: Number(form.capacity) || 0, rate: Number(form.rate) || 0 });
    } catch (err) {
      setError(err.message || "Could not add hall");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="cm-modal-backdrop" onClick={onClose}>
      <div className="cm-modal" onClick={(e) => e.stopPropagation()}>
        <div className="cm-modal-head">
          <h3>Add a hall</h3>
          <X size={18} style={{ cursor: "pointer" }} onClick={onClose} />
        </div>
        {error && <div className="cm-form-error">{error}</div>}
        <div className="cm-field">
          <label>Hall name</label>
          <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Chamundi Kalyana Mantapa" />
        </div>
        <div className="cm-field">
          <label>Location</label>
          <input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="Area, city" />
        </div>
        <div className="cm-row2">
          <div className="cm-field">
            <label>Seating capacity</label>
            <input type="number" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} />
          </div>
          <div className="cm-field">
            <label>Rate per function (₹)</label>
            <input type="number" value={form.rate} onChange={(e) => setForm({ ...form, rate: e.target.value })} />
          </div>
        </div>
        <button className="cm-btn" style={{ width: "100%", justifyContent: "center", marginTop: 6 }} onClick={submit} disabled={saving}>
          {saving ? "Saving…" : "Add hall"}
        </button>
      </div>
    </div>
  );
}

function UserFormModal({ halls, onClose, onSubmit }) {
  const [form, setForm] = useState({ name: "", phone: "", password: "", role: "hall_manager", hallIds: [] });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function toggleHall(id) {
    setForm((f) => ({ ...f, hallIds: f.hallIds.includes(id) ? f.hallIds.filter((h) => h !== id) : [...f.hallIds, id] }));
  }

  async function submit() {
    if (!form.name || !form.phone || !form.password) return;
    setError("");
    setSaving(true);
    try {
      await onSubmit({
        name: form.name,
        phone: form.phone,
        password: form.password,
        role: form.role,
        hallIds: form.role === "super_admin" ? [] : form.hallIds,
      });
    } catch (err) {
      setError(err.message || "Could not add user");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="cm-modal-backdrop" onClick={onClose}>
      <div className="cm-modal" onClick={(e) => e.stopPropagation()}>
        <div className="cm-modal-head">
          <h3>Add a user</h3>
          <X size={18} style={{ cursor: "pointer" }} onClick={onClose} />
        </div>
        {error && <div className="cm-form-error">{error}</div>}
        <div className="cm-field">
          <label>Full name</label>
          <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Suresh Patil" />
        </div>
        <div className="cm-row2">
          <div className="cm-field">
            <label>Phone (used to sign in)</label>
            <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="9845000000" />
          </div>
          <div className="cm-field">
            <label>Temporary password</label>
            <div className="cm-password-wrap">
              <input
                type={showPassword ? "text" : "password"}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="At least 8 characters"
              />
              <button type="button" className="cm-password-toggle" onClick={() => setShowPassword((s) => !s)} tabIndex={-1}>
                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>
        </div>
        <div className="cm-field">
          <label>Role</label>
          <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
            <option value="hall_manager">Hall Manager</option>
            <option value="super_admin">Super Admin</option>
          </select>
        </div>
        {form.role === "hall_manager" && (
          <div className="cm-field">
            <label>Assign to hall(s)</label>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {halls.map((h) => {
                const active = form.hallIds.includes(h.id);
                return (
                  <span
                    key={h.id}
                    onClick={() => toggleHall(h.id)}
                    className="cm-badge"
                    style={{ cursor: "pointer", background: active ? "#A87C1F22" : "transparent", color: active ? "#A87C1F" : "#B0A18C", border: `1px solid ${active ? "#A87C1F" : "#E3D8C4"}` }}
                  >
                    {h.name}
                  </span>
                );
              })}
            </div>
          </div>
        )}
        {form.role === "super_admin" && (
          <div style={{ fontSize: 12, color: "#6B6055", marginBottom: 12 }}>Super admins automatically get access to every hall.</div>
        )}
        <button className="cm-btn" style={{ width: "100%", justifyContent: "center", marginTop: 6 }} onClick={submit} disabled={saving}>
          {saving ? "Saving…" : "Add user"}
        </button>
      </div>
    </div>
  );
}

function BillModal({ booking, hall, onClose }) {
  return (
    <div className="cm-modal-backdrop" onClick={onClose}>
      <div className="cm-modal" onClick={(e) => e.stopPropagation()}>
        <div className="cm-modal-head">
          <h3>Bill — #{String(booking.id).padStart(4, "0")}</h3>
          <X size={18} style={{ cursor: "pointer" }} onClick={onClose} />
        </div>
        <div style={{ fontSize: 13.5, lineHeight: 1.9 }}>
          <div><strong>{hall?.name}</strong></div>
          <div style={{ color: "#6B6055", marginBottom: 12 }}>{hall?.location}</div>
          <div style={{ display: "flex", justifyContent: "space-between" }}><span>Customer</span><span>{booking.customer_name}</span></div>
          <div style={{ display: "flex", justifyContent: "space-between" }}><span><Phone size={12} style={{ verticalAlign: -1 }} /> Phone</span><span>{booking.phone || "—"}</span></div>
          <div style={{ display: "flex", justifyContent: "space-between" }}><span>Function date</span><span>{fmtDate(booking.event_date)}</span></div>
          <div style={{ display: "flex", justifyContent: "space-between" }}><span>Event type</span><span>{booking.event_type}</span></div>
          <hr style={{ border: "none", borderTop: "1px solid #E3D8C4", margin: "10px 0" }} />
          <div style={{ display: "flex", justifyContent: "space-between" }}><span>Hall charges</span><span>{fmtINR(booking.total)}</span></div>
          <div style={{ display: "flex", justifyContent: "space-between" }}><span>Received</span><span>{fmtINR(booking.advance)}</span></div>
          <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, color: booking.balance > 0 ? "#B5502E" : "#3F7D57" }}>
            <span>Balance due</span><span>{fmtINR(booking.balance)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function PaymentModal({ booking, onClose, onSubmit }) {
  const [amount, setAmount] = useState(booking.balance);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit() {
    setError("");
    setSaving(true);
    try {
      await onSubmit(Number(amount) || 0);
    } catch (err) {
      setError(err.message || "Could not record payment");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="cm-modal-backdrop" onClick={onClose}>
      <div className="cm-modal" onClick={(e) => e.stopPropagation()}>
        <div className="cm-modal-head">
          <h3>Record payment</h3>
          <X size={18} style={{ cursor: "pointer" }} onClick={onClose} />
        </div>
        {error && <div className="cm-form-error">{error}</div>}
        <div style={{ fontSize: 13.5, marginBottom: 14, color: "#6B6055" }}>
          {booking.customer_name} — balance due {fmtINR(booking.balance)}
        </div>
        <div className="cm-field">
          <label>Amount received (₹)</label>
          <input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </div>
        <button className="cm-btn" style={{ width: "100%", justifyContent: "center" }} onClick={submit} disabled={saving}>
          {saving ? "Saving…" : "Save payment"}
        </button>
      </div>
    </div>
  );
}

function ChangePasswordModal({ onClose }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNext, setShowNext] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [saving, setSaving] = useState(false);

  async function submit() {
    setError("");
    if (next.length < 8) {
      setError("New password must be at least 8 characters");
      return;
    }
    if (next !== confirm) {
      setError("New password and confirmation don't match");
      return;
    }
    setSaving(true);
    try {
      await api.changeOwnPassword(current, next);
      setSuccess(true);
    } catch (err) {
      setError(err.message || "Could not change password");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="cm-modal-backdrop" onClick={onClose}>
      <div className="cm-modal" onClick={(e) => e.stopPropagation()}>
        <div className="cm-modal-head">
          <h3>Change password</h3>
          <X size={18} style={{ cursor: "pointer" }} onClick={onClose} />
        </div>

        {success ? (
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, color: "#3F7D57", fontSize: 13.5, marginBottom: 16 }}>
              <CheckCircle2 size={16} /> Password updated.
            </div>
            <button className="cm-btn" style={{ width: "100%", justifyContent: "center" }} onClick={onClose}>
              Done
            </button>
          </div>
        ) : (
          <>
            {error && <div className="cm-form-error">{error}</div>}
            <div className="cm-field">
              <label>Current password</label>
              <div className="cm-password-wrap">
                <input type={showCurrent ? "text" : "password"} value={current} onChange={(e) => setCurrent(e.target.value)} />
                <button type="button" className="cm-password-toggle" onClick={() => setShowCurrent((s) => !s)} tabIndex={-1}>
                  {showCurrent ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>
            <div className="cm-field">
              <label>New password</label>
              <div className="cm-password-wrap">
                <input type={showNext ? "text" : "password"} value={next} onChange={(e) => setNext(e.target.value)} placeholder="At least 8 characters" />
                <button type="button" className="cm-password-toggle" onClick={() => setShowNext((s) => !s)} tabIndex={-1}>
                  {showNext ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>
            <div className="cm-field">
              <label>Confirm new password</label>
              <input type={showNext ? "text" : "password"} value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            </div>
            <button className="cm-btn" style={{ width: "100%", justifyContent: "center", marginTop: 6 }} onClick={submit} disabled={saving}>
              {saving ? "Saving…" : "Update password"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function ResetPasswordModal({ user, onClose, onSubmit }) {
  const [next, setNext] = useState("");
  const [showNext, setShowNext] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit() {
    setError("");
    if (next.length < 8) {
      setError("New password must be at least 8 characters");
      return;
    }
    setSaving(true);
    try {
      await onSubmit(next);
    } catch (err) {
      setError(err.message || "Could not reset password");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="cm-modal-backdrop" onClick={onClose}>
      <div className="cm-modal" onClick={(e) => e.stopPropagation()}>
        <div className="cm-modal-head">
          <h3>Reset password</h3>
          <X size={18} style={{ cursor: "pointer" }} onClick={onClose} />
        </div>
        {error && <div className="cm-form-error">{error}</div>}
        <div style={{ fontSize: 13.5, color: "#6B6055", marginBottom: 14 }}>
          Setting a new password for <strong>{user.name}</strong>. They'll need to use it the next time they sign in.
        </div>
        <div className="cm-field">
          <label>New password</label>
          <div className="cm-password-wrap">
            <input type={showNext ? "text" : "password"} value={next} onChange={(e) => setNext(e.target.value)} placeholder="At least 8 characters" />
            <button type="button" className="cm-password-toggle" onClick={() => setShowNext((s) => !s)} tabIndex={-1}>
              {showNext ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
        </div>
        <button className="cm-btn" style={{ width: "100%", justifyContent: "center", marginTop: 6 }} onClick={submit} disabled={saving}>
          {saving ? "Saving…" : "Set new password"}
        </button>
      </div>
    </div>
  );
}
