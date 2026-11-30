import { useEffect, useMemo, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { useSearchParams } from 'react-router-dom';
import { api } from '../services/api';
import { mockTickets, mockCustomerTickets } from '../data/mock';
import StatusBadge from '../components/StatusBadge';
import toast from 'react-hot-toast';
import {
  Plus,
  Search,
  SlidersHorizontal,
  X,
  Send,
  Paperclip,
  MoreHorizontal,
} from 'lucide-react';
export default function Tickets() {
  const [tickets, setTickets] = useState([]),
    [customers, setCustomers] = useState([]),
    [customerError, setCustomerError] = useState(''),
    [customerId, setCustomerId] = useState(''),
    [messages, setMessages] = useState([]),
    [search, setSearch] = useState(''),
    [status, setStatus] = useState('All status'),
    [priority, setPriority] = useState('All priorities'),
    [selected, setSelected] = useState(null),
    [subject, setSubject] = useState(''),
    [description, setDescription] = useState(''),
    [ticketPriority, setTicketPriority] = useState('Medium'),
    [category, setCategory] = useState('General'),
    [reply, setReply] = useState(''),
    [modal, setModal] = useState(false),
    [offline, setOffline] = useState(false),
    [requestError, setRequestError] = useState(''),
    [loading, setLoading] = useState(true),
    [page, setPage] = useState(1),
    [pages, setPages] = useState(0),
    [total, setTotal] = useState(0),
    [params, setParams] = useSearchParams();
  const loadVersion = useRef(0);
  const user = useSelector((state) => state.session.user);
  const isCustomer = user?.role === 'Customer';
  useEffect(() => {
    const controller = new AbortController();
    if (params.get('new')) {
      setModal(true);
      setParams({});
    }
    if (!isCustomer) {
      api
        .get('/customers', { signal: controller.signal })
        .then(({ data }) => {
          if (
            !Array.isArray(data) ||
            data.some((customer) => !customer || typeof customer !== 'object')
          ) throw new Error('Invalid customer response');
          setCustomers(data);
        })
        .catch((error) => {
          if (controller.signal.aborted) return;
          setCustomers([]);
          setCustomerError(
            error.response?.data?.message || 'Could not load customers',
          );
        });
    }
    return () => controller.abort();
  }, [isCustomer]);
  useEffect(() => {
    const timer = setTimeout(() => load(page), search ? 250 : 0);
    return () => clearTimeout(timer);
  }, [page, search, status, priority]);
  async function load(requestedPage = page) {
    const version = ++loadVersion.current;
    setLoading(true);
    try {
      const { data } = await api.get('/tickets', {
        params: {
          page: requestedPage,
          ...(search ? { search } : {}),
          ...(status !== 'All status' ? { status } : {}),
          ...(priority !== 'All priorities' ? { priority } : {}),
        },
      });
      if (version !== loadVersion.current) return;
      if (
        !Array.isArray(data?.items) ||
        data.items.some((ticket) => !ticket || typeof ticket !== 'object') ||
        !Number.isSafeInteger(data.total) ||
        data.total < 0 ||
        !Number.isSafeInteger(data.page) ||
        data.page < 1 ||
        !Number.isSafeInteger(data.pages) ||
        data.pages !== Math.ceil(data.total / 10) ||
        (data.pages > 0 && data.page > data.pages) ||
        (data.pages === 0 && data.page !== 1)
      ) {
        const error = new Error('The server returned an invalid ticket list');
        error.invalidResponse = true;
        throw error;
      }
      setTickets(data.items);
      setPage(data.page);
      setPages(data.pages);
      setTotal(data.total);
      setOffline(false);
      setRequestError('');
      setLoading(false);
    } catch (error) {
      if (version !== loadVersion.current) return;
      if (error.response || error.invalidResponse) {
        setRequestError(
          error.response?.data?.message || error.message || 'Could not load tickets',
        );
        setOffline(false);
        setLoading(false);
        return;
      }
      setTickets(isCustomer ? mockCustomerTickets : mockTickets);
      setPage(1);
      setPages(1);
      setTotal((isCustomer ? mockCustomerTickets : mockTickets).length);
      setOffline(true);
      setRequestError('');
      setLoading(false);
    }
  }
  const visible = useMemo(
    () => tickets,
    [tickets],
  );
  async function create(e) {
    e.preventDefault();
    if (!isCustomer && !customerId) {
      toast.error('Choose a customer for this ticket');
      return;
    }
    try {
      await api.post('/tickets', {
        subject,
        description,
        priority: ticketPriority,
        category,
        ...(isCustomer ? {} : { customerId }),
      });
      toast.success('Ticket created');
      setModal(false);
      setSubject('');
      setDescription('');
      setCustomerId('');
      setTicketPriority('Medium');
      setCategory('General');
      load();
    } catch (err) {
      toast.error(
        offline
          ? 'Demo mode is read-only. Reconnect to create tickets.'
          : err.response?.data?.message || 'Could not create ticket',
      );
    }
  }
  async function openTicket(ticket) {
    setSelected(ticket);
    setMessages([]);
    try {
      const { data } = await api.get(`/tickets/${ticket._id}`);
      if (
        !data?.ticket ||
        typeof data.ticket !== 'object' ||
        !Array.isArray(data.messages) ||
        data.messages.some((message) => !message || typeof message !== 'object')
      ) {
        throw new Error('Invalid ticket detail response');
      }
      setSelected(data.ticket);
      setMessages(data.messages);
    } catch (error) {
      setMessages([]);
      toast.error(
        error.response?.data?.message || 'Could not load ticket conversation',
      );
    }
  }
  async function sendReply(e) {
    e.preventDefault();
    if (!reply.trim()) return;
    try {
      await api.post(`/tickets/${selected._id}/messages`, { body: reply });
      toast.success('Reply sent');
      setReply('');
      await openTicket(selected);
      load();
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          (offline
            ? 'Demo mode is read-only. Reconnect to reply.'
            : 'Could not send reply'),
      );
    }
  }
  async function update(field, value) {
    try {
      await api.patch(`/tickets/${selected._id}`, { [field]: value });
      setSelected({ ...selected, [field]: value });
      toast.success('Ticket updated');
      load();
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          (offline ? 'Demo mode is read-only.' : 'Could not update ticket'),
      );
    }
  }
  return (
    <section className="content">
      <div className="page-heading">
        <div>
          <div className="eyebrow">SUPPORT WORKSPACE</div>
          <h1>Tickets</h1>
          <p>Manage, prioritize, and resolve customer requests.</p>
        </div>
        <button className="primary-button" onClick={() => setModal(true)}>
          <Plus size={17} /> Create ticket
        </button>
      </div>
      {offline && (
        <div className="demo-banner">
          Demo data · API is unavailable. Changes are disabled while offline.
        </div>
      )}
      {requestError && <div className="demo-banner">{requestError}</div>}
      <div className="panel tickets-panel">
        <div className="ticket-toolbar">
          <div className="search-field">
            <Search size={17} />
            <input
              placeholder="Search tickets…"
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
            />
            <kbd>⌘ K</kbd>
          </div>
          <div className="filters">
            <SlidersHorizontal size={16} />
            <select
              value={status}
              onChange={(e) => {
                setPage(1);
                setStatus(e.target.value);
              }}
            >
              <option>All status</option>
              {['Open', 'In Progress', 'Pending', 'Resolved', 'Closed'].map(
                (x) => (
                  <option key={x}>{x}</option>
                ),
              )}
            </select>
            <select
              value={priority}
              onChange={(e) => {
                setPage(1);
                setPriority(e.target.value);
              }}
            >
              <option>All priorities</option>
              {['Low', 'Medium', 'High', 'Urgent'].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>
                  <input type="checkbox" />
                </th>
                <th>TICKET</th>
                <th>SUBJECT</th>
                <th>CUSTOMER</th>
                <th>ASSIGNEE</th>
                <th>STATUS</th>
                <th>PRIORITY</th>
                <th>UPDATED</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {visible.map((t, i) => (
                <tr key={t._id} onClick={() => openTicket(t)}>
                  <td>
                    <input
                      type="checkbox"
                      onClick={(e) => e.stopPropagation()}
                    />
                  </td>
                  <td className="ticket-id">#RD-{2048 - i}</td>
                  <td className="subject-cell">{t.subject}</td>
                  <td>
                    <span className="table-person">
                      <i>{(t.customerId?.name || 'S')[0]}</i>
                      {t.customerId?.name || 'Sam Rivera'}
                    </span>
                  </td>
                  <td>{t.assigneeId?.name || 'Unassigned'}</td>
                  <td>
                    <StatusBadge value={t.status} />
                  </td>
                  <td>
                    <span className={`priority ${typeof t.priority === 'string' ? t.priority.toLowerCase() : ''}`}>
                      <i />
                      {t.priority}
                    </span>
                  </td>
                  <td className="muted">
                    {new Date(t.updatedAt).toLocaleDateString()}
                  </td>
                  <td>
                    <button className="icon-button">
                      <MoreHorizontal size={17} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!visible.length && (
            <div className="empty-state">
              <Search size={30} />
              <h3>{loading ? 'Loading tickets…' : 'No tickets found'}</h3>
              {!loading && (
                <p>Try adjusting your filters or create a new ticket.</p>
              )}
            </div>
          )}
        </div>
        <div className="table-footer">
          Showing{' '}
          <b>
            {total === 0 ? 0 : (page - 1) * 10 + (tickets.length ? 1 : 0)}-
            {Math.min(page * 10, total)}
          </b>{' '}
          of <b>{total} tickets</b>
          <div className="pager">
            <button
              disabled={page <= 1 || offline}
              onClick={() => setPage((current) => current - 1)}
            >
              Previous
            </button>
            <button className="current-page" disabled>{page}</button>
            <button
              disabled={offline || pages === 0 || page >= pages}
              onClick={() => setPage((current) => current + 1)}
            >
              Next
            </button>
          </div>
        </div>
      </div>
      {modal && (
        <div className="modal-backdrop" onClick={() => setModal(false)}>
          <form
            className="modal-card"
            onSubmit={create}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-heading">
              <div>
                <h2>Create ticket</h2>
                <p>Add a new customer request to your queue.</p>
              </div>
              <button
                type="button"
                className="icon-button"
                onClick={() => setModal(false)}
              >
                <X />
              </button>
            </div>
            {!isCustomer && (
              <>
                {customerError && (
                  <div className="demo-banner">{customerError}</div>
                )}
                <label>
                  Customer
                  <select
                    required
                    value={customerId}
                    onChange={(e) => setCustomerId(e.target.value)}
                  >
                    <option value="">Choose a customer</option>
                    {customers.map((customer) => (
                      <option key={customer._id || customer.id} value={customer._id || customer.id}>
                        {customer.name} ({customer.email})
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}
            <label>
              Subject
              <input
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="What does the customer need help with?"
              />
            </label>
            <label>
              Description
              <textarea
                required
                rows="5"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Add details about the request…"
              />
            </label>
            <div className="modal-row">
              <label>
                Priority
                <select
                  value={ticketPriority}
                  onChange={(e) => setTicketPriority(e.target.value)}
                >
                  {['Low', 'Medium', 'High', 'Urgent'].map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </select>
              </label>
              <label>
                Category
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {['General', 'Billing', 'Technical'].map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </select>
              </label>
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => setModal(false)}
              >
                Cancel
              </button>
              <button className="primary-button">
                <Plus size={16} /> Create ticket
              </button>
            </div>
          </form>
        </div>
      )}
      {selected && (
        <div className="drawer-backdrop" onClick={() => setSelected(null)}>
          <aside className="ticket-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-head">
              <span className="ticket-id">#RD-2048</span>
              <button className="icon-button" onClick={() => setSelected(null)}>
                <X />
              </button>
            </div>
            <h2>{selected.subject}</h2>
            <div className="drawer-meta">
              Submitted by <b>{selected.customerId?.name || 'Sam Rivera'}</b> ·{' '}
              {new Date(selected.updatedAt).toLocaleDateString()}
            </div>
            {!isCustomer && (
              <div className="drawer-controls">
                <label>
                  Status
                  <select
                    value={selected.status}
                    onChange={(e) => update('status', e.target.value)}
                  >
                    {[
                      'Open',
                      'In Progress',
                      'Pending',
                      'Resolved',
                      'Closed',
                    ].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Priority
                  <select
                    value={selected.priority}
                    onChange={(e) => update('priority', e.target.value)}
                  >
                    {['Low', 'Medium', 'High', 'Urgent'].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
              </div>
            )}
            <div className="conversation">
              <h4>
                Conversation <span>{messages.length} messages</span>
              </h4>
              {messages.map((message) => (
                <div className="message" key={message._id}>
                  <div className="avatar">
                    {message.authorId?.name?.[0] || 'U'}
                  </div>
                  <div>
                    <b>
                      {message.authorId?.name || 'Workspace member'}
                      <small>
                        {message.internal
                          ? 'Internal note'
                          : message.authorId?.role}
                        {' · '}
                        {new Date(message.createdAt).toLocaleString()}
                      </small>
                    </b>
                    <p>{message.body}</p>
                  </div>
                </div>
              ))}
              {!messages.length && (
                <p className="muted">
                  {offline
                    ? 'Conversation details are unavailable in demo mode.'
                    : 'No messages yet.'}
                </p>
              )}
            </div>
            <div className="reply-box">
              <textarea
                placeholder="Write a reply…"
                value={reply}
                onChange={(e) => setReply(e.target.value)}
              />
              <div>
                <button className="icon-button" type="button">
                  <Paperclip size={17} />
                </button>
                <span>Attachment UI</span>
                <button className="primary-button" onClick={sendReply}>
                  <Send size={15} /> Send reply
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}
    </section>
  );
}
