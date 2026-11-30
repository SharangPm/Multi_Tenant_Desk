import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { setUser } from '../redux/store';
import { api } from '../services/api';
import { mockCustomerTickets } from '../data/mock';
import StatusBadge from '../components/StatusBadge';
import {
  Plus,
  Search,
  Download,
  Users,
  Clock3,
  ChartNoAxesCombined,
  Settings as SettingsIcon,
  UserRound,
  Save,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
function useRows(endpoint, fallback = []) {
  const [rows, setRows] = useState(fallback),
    [offline, setOffline] = useState(false),
    [loadError, setLoadError] = useState('');
  const requestVersion = useRef(0);
  useEffect(() => {
    const version = ++requestVersion.current;
    let mounted = true;
    api
      .get(endpoint)
      .then((r) => {
        if (!mounted || version !== requestVersion.current) return;
        const responseRows = Array.isArray(r.data)
          ? r.data
          : Array.isArray(r.data?.items)
            ? r.data.items
            : null;
        if (
          !responseRows ||
          responseRows.some((item) => !item || typeof item !== 'object')
        ) {
          const error = new Error('Unexpected list response');
          error.invalidResponse = true;
          throw error;
        }
        setRows(responseRows);
        setOffline(false);
        setLoadError('');
      })
      .catch((error) => {
        if (!mounted || version !== requestVersion.current) return;
        const unavailable = !error.response && !error.invalidResponse;
        setOffline(unavailable);
        setLoadError(
          unavailable
            ? ''
            : error.response?.data?.message ||
                error.message ||
                'Could not load data',
        );
        if (!unavailable) setRows([]);
      });
    return () => {
      mounted = false;
    };
  }, [endpoint]);

  function appendRow(row) {
    const normalizedRow = { ...row, _id: row._id || row.id };
    if (!normalizedRow._id) return;
    requestVersion.current += 1;
    setRows((current) => [
      normalizedRow,
      ...current.filter((item) => item._id !== normalizedRow._id),
    ]);
    setOffline(false);
  }

  function updateRow(row) {
    const normalizedRow = { ...row, _id: row._id || row.id };
    if (!normalizedRow._id) return;
    requestVersion.current += 1;
    setRows((current) => {
      const exists = current.some((item) => item._id === normalizedRow._id);
      return exists
        ? current.map((item) =>
            item._id === normalizedRow._id
              ? { ...item, ...normalizedRow }
              : item,
          )
        : [normalizedRow, ...current];
    });
    setOffline(false);
  }

  return [rows, offline, appendRow, updateRow, loadError];
}
export function Customers() {
  const [rows, offline, appendRow, , loadError] = useRows('/customers', []),
    [q, setQ] = useState(''),
    [modal, setModal] = useState(false),
    [saving, setSaving] = useState(false),
    [name, setName] = useState(''),
    [email, setEmail] = useState('');
  const filtered = rows.filter(
    (x) =>
      (typeof x.name === 'string' &&
        x.name.toLowerCase().includes(q.toLowerCase())) ||
      (typeof x.email === 'string' && x.email.includes(q)),
  );
  async function add(e) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const { data } = await api.post('/customers', {
        name,
        email,
        password: 'TempPass123!',
      });
      if (!data || typeof data !== 'object' || !(data.id || data._id)) {
        throw new Error('Invalid customer response');
      }
      appendRow({
        ...data,
        createdAt: data.createdAt || new Date().toISOString(),
      });
      toast.success('Customer added');
      setModal(false);
      setName('');
      setEmail('');
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          (offline
            ? 'API unavailable; customer data is not mocked.'
            : 'Could not add customer'),
      );
    } finally {
      setSaving(false);
    }
  }
  return (
    <section className="content">
      <div className="page-heading">
        <div>
          <div className="eyebrow">RELATIONSHIPS</div>
          <h1>Customers</h1>
          <p>Keep customer details and support history in one place.</p>
        </div>
        <button className="primary-button" onClick={() => setModal(true)}>
          <Plus size={17} /> Add customer
        </button>
      </div>
      {offline && (
        <div className="demo-banner">
          Customer directory unavailable while the API is offline.
        </div>
      )}
      {loadError && <div className="demo-banner">{loadError}</div>}
      <div className="panel">
        <div className="ticket-toolbar">
          <div className="search-field">
            <Search size={17} />
            <input
              placeholder="Search customers…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>CUSTOMER</th>
                <th>EMAIL</th>
                <th>COMPANY</th>
                <th>STATUS</th>
                <th>JOINED</th>
                <th>TICKETS</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => (
                <tr key={c._id}>
                  <td>
                    <span className="table-person">
                      <i>{c.name?.[0]}</i>
                      <b>{c.name}</b>
                    </span>
                  </td>
                  <td>{c.email}</td>
                  <td>—</td>
                  <td>
                    <span className="availability available">Active</span>
                  </td>
                  <td>{new Date(c.createdAt).toLocaleDateString()}</td>
                  <td>View history</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!filtered.length && (
            <div className="empty-state">
              <Users size={30} />
              <h3>No customers to show</h3>
              <p>
                Add a customer or check back once your workspace has activity.
              </p>
            </div>
          )}
        </div>
      </div>
      {modal && (
        <div className="modal-backdrop" onClick={() => setModal(false)}>
          <form
            className="modal-card"
            onSubmit={add}
            onClick={(e) => e.stopPropagation()}
          >
            <h2>Add customer</h2>
            <label>
              Name
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label>
              Email
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <div className="modal-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => setModal(false)}
              >
                Cancel
              </button>
              <button className="primary-button" disabled={saving}>
                {saving ? 'Adding…' : 'Add customer'}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
export function Team() {
  const [rows, offline, appendRow, updateRow, loadError] = useRows('/team', []),
    [modal, setModal] = useState(false),
    [saving, setSaving] = useState(false),
    [updatingIds, setUpdatingIds] = useState(() => new Set()),
    [name, setName] = useState(''),
    [email, setEmail] = useState('');
  async function add(e) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const { data } = await api.post('/team', {
        name,
        email,
        role: 'Agent',
      });
      if (!data || typeof data !== 'object' || !(data.id || data._id)) {
        throw new Error('Invalid team response');
      }
      appendRow({
        ...data,
        availability: data.availability || 'Available',
        createdAt: data.createdAt || new Date().toISOString(),
      });
      toast.success('Invitation created');
      setModal(false);
      setName('');
      setEmail('');
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          (offline ? 'API unavailable; invite not sent.' : 'Could not invite teammate'),
      );
    } finally {
      setSaving(false);
    }
  }
  async function active(u) {
    if (updatingIds.has(u._id)) return;
    setUpdatingIds((current) => new Set(current).add(u._id));
    try {
      const { data } = await api.patch(`/team/${u._id}`, {
        active: !u.active,
      });
      updateRow(data);
      toast.success('Team member updated');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not update team member');
    } finally {
      setUpdatingIds((current) => {
        const next = new Set(current);
        next.delete(u._id);
        return next;
      });
    }
  }
  return (
    <section className="content">
      <div className="page-heading">
        <div>
          <div className="eyebrow">YOUR PEOPLE</div>
          <h1>Team</h1>
          <p>Manage your support crew and keep an eye on workload.</p>
        </div>
        <button className="primary-button" onClick={() => setModal(true)}>
          <Plus size={17} /> Invite teammate
        </button>
      </div>
      {offline && (
        <div className="demo-banner">
          Team data unavailable while the API is offline.
        </div>
      )}
      {loadError && <div className="demo-banner">{loadError}</div>}
      <div className="metric-grid three">
        <div className="metric-card">
          <div className="metric-top">
            Team members
            <i className="metric-icon blue">
              <Users size={17} />
            </i>
          </div>
          <div className="metric-value">{rows.length}</div>
          <div className="metric-foot">Across all roles</div>
        </div>
        <div className="metric-card">
          <div className="metric-top">
            Available now
            <i className="metric-icon green">
              <UserRound size={17} />
            </i>
          </div>
          <div className="metric-value">
            {rows.filter((x) => x.availability === 'Available').length}
          </div>
          <div className="metric-foot">Ready to help</div>
        </div>
        <div className="metric-card">
          <div className="metric-top">
            Avg. resolution
            <i className="metric-icon violet">
              <Clock3 size={17} />
            </i>
          </div>
          <div className="metric-value">3.2h</div>
          <div className="metric-foot">Across your team</div>
        </div>
      </div>
      <div className="panel">
        <div className="panel-heading pad">
          <div>
            <h3>Team members</h3>
            <p>People with access to your workspace</p>
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>MEMBER</th>
                <th>ROLE</th>
                <th>AVAILABILITY</th>
                <th>STATUS</th>
                <th>JOINED</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((u, i) => (
                <tr key={u._id}>
                  <td>
                    <span className="table-person">
                      <i>{u.name?.[0]}</i>
                      <b>{u.name}</b>
                    </span>
                  </td>
                  <td>{u.role}</td>
                  <td>
                    <span
                      className={`availability ${u.availability === 'Away' ? 'away' : 'available'}`}
                    >
                      {u.availability || 'Available'}
                    </span>
                  </td>
                  <td>{u.active === false ? 'Inactive' : 'Active'}</td>
                  <td>{new Date(u.createdAt).toLocaleDateString()}</td>
                  <td>
                    <button
                      className="secondary-button small"
                      disabled={updatingIds.has(u._id)}
                      onClick={() => active(u)}
                    >
                      {u.active === false ? 'Activate' : 'Deactivate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && (
            <div className="empty-state">
              <Users size={30} />
              <h3>Your team is just getting started</h3>
              <p>Invite an agent to share the support queue.</p>
            </div>
          )}
        </div>
      </div>
      {modal && (
        <div className="modal-backdrop" onClick={() => setModal(false)}>
          <form
            className="modal-card"
            onSubmit={add}
            onClick={(e) => e.stopPropagation()}
          >
            <h2>Invite teammate</h2>
            <p>They’ll receive a temporary password to access the workspace.</p>
            <label>
              Name
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label>
              Email
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <div className="modal-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => setModal(false)}
              >
                Cancel
              </button>
              <button className="primary-button" disabled={saving}>
                {saving ? 'Creating…' : 'Create invite'}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
export function Reports() {
  const [data, setData] = useState(null),
    [offline, setOffline] = useState(false),
    [analyticsError, setAnalyticsError] = useState(''),
    [period, setPeriod] = useState('30d'),
    [loading, setLoading] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    setData(null);
    setOffline(false);
    setAnalyticsError('');
    setLoading(true);
    api
      .get('/analytics', {
        params: { period },
        signal: controller.signal,
      })
      .then((r) => {
        if (!r.data || typeof r.data !== 'object' || Array.isArray(r.data)) {
          const error = new Error('The server returned invalid analytics data');
          error.invalidResponse = true;
          throw error;
        }
        setData(r.data);
        setLoading(false);
        if (
          !Array.isArray(r.data.byStatus) ||
          !Array.isArray(r.data.byAgent) ||
          !Number.isFinite(r.data.total)
        ) {
          setAnalyticsError('Some analytics data is unavailable.');
        }
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        setLoading(false);
        setOffline(!error.response && !error.invalidResponse);
        setAnalyticsError(
          error.response?.data?.message || error.message || 'Could not load analytics',
        );
      });
    return () => controller.abort();
  }, [period]);
  const rows = Array.isArray(data?.byAgent)
    ? data.byAgent.filter((item) => item && typeof item === 'object')
    : [];
  const byStatus = Array.isArray(data?.byStatus)
    ? data.byStatus.filter((item) => item && typeof item === 'object')
    : null;
  const total = Number.isFinite(data?.total) ? data.total : null;
  const resolved = byStatus?.find((x) => x?._id === 'Resolved')?.count ?? 0;
  function csv() {
    if (loading || !data) {
      return toast.error(
        loading ? 'Reports are still loading' : 'Reports are unavailable to export',
      );
    }
    if (!Array.isArray(data.byAgent)) {
      return toast.error('Agent report data is unavailable to export');
    }
    const text =
      'Agent,Resolved tickets\n' +
      rows.map((x) => `${x.name},${x.count}`).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
    a.download = 'resolvedesk-report.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  }
  return (
    <section className="content">
      <div className="page-heading">
        <div>
          <div className="eyebrow">INSIGHTS</div>
          <h1>Reports</h1>
          <p>Understand volume, resolution trends, and team performance.</p>
        </div>
        <div className="heading-actions">
          <select
            className="select-control"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
          >
            <option value="30d">Last 30 days</option>
            <option value="7d">Last 7 days</option>
            <option value="90d">Last 90 days</option>
          </select>
          <button className="secondary-button" onClick={csv}>
            <Download size={16} /> Export CSV
          </button>
        </div>
      </div>
      {offline && (
        <div className="demo-banner">
          Reports are unavailable while the API is offline.
        </div>
      )}
      {loading && <div className="demo-banner">Loading reports…</div>}
      {analyticsError && !offline && (
        <div className="demo-banner">{analyticsError}</div>
      )}
      <div className="metric-grid four">
        <div className="metric-card">
          <div className="metric-top">
            Total tickets
            <i className="metric-icon blue">
              <ChartNoAxesCombined size={17} />
            </i>
          </div>
          <div className="metric-value">{total ?? '—'}</div>
          <div className="metric-foot">Selected period</div>
        </div>
        <div className="metric-card">
          <div className="metric-top">
            Resolution rate
            <i className="metric-icon green">
              <ChartNoAxesCombined size={17} />
            </i>
          </div>
          <div className="metric-value">
            {total !== null && byStatus !== null
              ? `${total ? Math.round((resolved / total) * 100) : 0}%`
              : '—'}
          </div>
          <div className="metric-foot">Resolved tickets</div>
        </div>
        <div className="metric-card">
          <div className="metric-top">
            Avg. resolution
            <i className="metric-icon violet">
              <Clock3 size={17} />
            </i>
          </div>
          <div className="metric-value">—</div>
          <div className="metric-foot">No resolution time data</div>
        </div>
        <div className="metric-card">
          <div className="metric-top">
            SLA breaches
            <i className="metric-icon red">
              <Clock3 size={17} />
            </i>
          </div>
          <div className="metric-value">—</div>
          <div className="metric-foot">No SLA event data</div>
        </div>
      </div>
      <div className="chart-grid">
        <div className="panel chart-panel">
          <div className="panel-heading">
            <div>
              <h3>Ticket volume trend</h3>
              <p>Ticket count over the reporting period</p>
            </div>
          </div>
          <div className="chart">
            <ResponsiveContainer>
              <AreaChart
                data={(byStatus || []).map((x) => ({
                  day: x._id,
                  value: x.count,
                }))}
              >
                <CartesianGrid vertical={false} stroke="#eff1f6" />
                <XAxis dataKey="day" axisLine={false} tickLine={false} />
                <YAxis axisLine={false} tickLine={false} />
                <Tooltip />
                <Area dataKey="value" stroke="#7766ed" fill="#edeaff" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="panel">
          <div className="panel-heading pad">
            <div>
              <h3>Agent performance</h3>
              <p>Assigned ticket counts</p>
            </div>
          </div>
          {rows.map((r, i) => (
            <div className="agent-row" key={r.name}>
                <div className={`avatar av${i}`}>
                  {typeof r.name === 'string' ? r.name[0] : ''}
                </div>
              <div className="agent-name">
                <b>{r.name}</b>
                <small>Tickets assigned</small>
              </div>
              <strong>{r.count}</strong>
            </div>
          ))}
          {!rows.length && (
            <div className="empty-state">
              <p>Agent metrics will appear after tickets are assigned.</p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
export function Settings() {
  const user = useSelector((state) => state.session.user);
  const dispatch = useDispatch();
  const [displayName, setDisplayName] = useState(user?.name || '');
  const [profile, setProfile] = useState({
      name: '',
      sla: 24,
      categories: 'General, Billing, Technical',
      notifications: true,
    }),
    [offline, setOffline] = useState(false),
    [settingsError, setSettingsError] = useState('');
  useEffect(() => {
    api
      .get('/settings')
      .then((r) => {
        if (!r.data || typeof r.data !== 'object' || Array.isArray(r.data)) {
          const error = new Error('Invalid settings response');
          error.invalidResponse = true;
          throw error;
        }
        setProfile((p) => ({
          ...p,
          ...r.data,
          categories: Array.isArray(r.data.categories)
            ? r.data.categories.join(', ')
            : p.categories,
        }));
      })
      .catch((error) => {
        setOffline(!error.response && !error.invalidResponse);
        setSettingsError(
          error.response?.data?.message ||
            (error.invalidResponse ? error.message : ''),
        );
      });
  }, []);
  async function save(e) {
    e.preventDefault();
    try {
      await api.patch('/settings', {
        name: profile.name,
        sla: Number(profile.sla),
        categories: profile.categories.split(',').map((x) => x.trim()),
        notifications: profile.notifications,
      });
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          (offline
            ? 'Settings unavailable while API is offline'
            : 'Could not save settings'),
      );
      return;
    }
    if (displayName.trim() && displayName.trim() !== user?.name) {
      try {
        const { data } = await api.patch('/profile', {
          name: displayName.trim(),
        });
        if (typeof data?.name !== 'string') {
          throw new Error('Invalid profile response');
        }
        dispatch(setUser({ ...user, ...data }));
      } catch (error) {
        toast.error(
          error.response?.data?.message ||
            'Organization settings saved, but profile update failed',
        );
        return;
      }
    }
    toast.success('Settings saved');
  }
  return (
    <section className="content">
      <div className="page-heading">
        <div>
          <div className="eyebrow">PREFERENCES</div>
          <h1>Settings</h1>
          <p>Manage your organization, support workflows, and profile.</p>
        </div>
      </div>
      {offline && (
        <div className="demo-banner">
          Settings are unavailable while the API is offline.
        </div>
      )}
      {settingsError && <div className="demo-banner">{settingsError}</div>}
      <form onSubmit={save}>
        <div className="panel settings-panel">
          <div className="settings-title">
            <span className="metric-icon blue">
              <SettingsIcon size={18} />
            </span>
            <div>
              <h3>Organization profile</h3>
              <p>Basic details for your workspace.</p>
            </div>
          </div>
          <label>
            Organization name
            <input
              value={profile.name || ''}
              onChange={(e) => setProfile({ ...profile, name: e.target.value })}
              placeholder="Organization name"
            />
          </label>
          <label>
            Support categories
            <input
              value={profile.categories || ''}
              onChange={(e) =>
                setProfile({ ...profile, categories: e.target.value })
              }
            />
            <small>Separate categories with commas.</small>
          </label>
          <label>
            SLA target (hours)
            <input
              type="number"
              min="1"
              value={profile.sla || 24}
              onChange={(e) => setProfile({ ...profile, sla: e.target.value })}
            />
          </label>
          <div className="settings-title spaced">
            <span className="metric-icon violet">
              <UserRound size={18} />
            </span>
            <div>
              <h3>Profile</h3>
              <p>Update your personal account details.</p>
            </div>
          </div>
          <label>
            Display name
            <input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
          </label>
          <div className="settings-title spaced">
            <span className="metric-icon green">
              <Save size={18} />
            </span>
            <div>
              <h3>Notifications</h3>
              <p>Choose how you hear about updates.</p>
            </div>
          </div>
          <label className="toggle-line">
            Email ticket notifications{' '}
            <input
              type="checkbox"
              checked={profile.notifications ?? true}
              onChange={(e) =>
                setProfile({ ...profile, notifications: e.target.checked })
              }
            />
          </label>
          <div className="modal-actions">
            <button className="primary-button">
              <Save size={16} /> Save changes
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}
export function Portal() {
  const [rows, offline, , , loadError] = useRows('/tickets', mockCustomerTickets);
  return (
    <section className="content">
      <div className="page-heading">
        <div>
          <div className="eyebrow">CUSTOMER PORTAL</div>
          <h1>Your requests</h1>
          <p>Follow your support requests and get help from our team.</p>
        </div>
        <Link className="primary-button" to="/tickets?new=1">
          <Plus size={17} /> New request
        </Link>
      </div>
      {offline && (
        <div className="demo-banner">
          Demo data · API is unavailable. Requests are read-only.
        </div>
      )}
      {loadError && <div className="demo-banner">{loadError}</div>}
      <div className="panel">
        <div className="panel-heading pad">
          <div>
            <h3>My tickets</h3>
            <p>Updates to your support requests</p>
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>TICKET</th>
                <th>SUBJECT</th>
                <th>STATUS</th>
                <th>PRIORITY</th>
                <th>LAST UPDATED</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((t, i) => (
                <tr key={t._id}>
                  <td className="ticket-id">#RD-{2048 - i}</td>
                  <td className="subject-cell">{t.subject}</td>
                  <td>
                    <StatusBadge value={t.status} />
                  </td>
                  <td>
                    <span className={`priority ${typeof t.priority === 'string' ? t.priority.toLowerCase() : ''}`}>
                      <i />
                      {t.priority}
                    </span>
                  </td>
                  <td>{new Date(t.updatedAt).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
