
import { useCallback, useEffect, useState } from 'react';
import './App.css';

const API = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/$/, '');

const emptyForms = {
  Projects: { name: '', description: '', status: 'Planning' },
  Deployments: {
    project: '',
    version: '',
    environment: 'Development',
    status: 'Pending',
    notes: ''
  },
  Incidents: {
    project: '',
    title: '',
    description: '',
    priority: 'Medium',
    status: 'Open'
  }
};

const menuItems = [
  { name: 'Overview', icon: '▦' },
  { name: 'Projects', icon: '▣' },
  { name: 'Deployments', icon: '↗' },
  { name: 'Deployment History', icon: '◷' },
  { name: 'Incidents', icon: '◇' },
  { name: 'Analytics', icon: '▥' }
];

function App() {
  const [isRegister, setIsRegister] = useState(false);

  const [user, setUser] = useState(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);
  const [loading, setLoading] = useState(false);

  const [projects, setProjects] = useState([]);
  const [deployments, setDeployments] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [deploymentHistory, setDeploymentHistory] = useState([]);

  const [activePage, setActivePage] = useState('Overview');
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState(emptyForms.Projects);
  const [actionMessage, setActionMessage] = useState('');
  const [saving, setSaving] = useState(false);

  // Search and filter
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('All');
  const [filterEnvironment, setFilterEnvironment] = useState('All');
  const [filterPriority, setFilterPriority] = useState('All');

  const getList = (data, key) => {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.[key])) return data[key];
    return [];
  };

  const clearFilters = () => {
    setSearchTerm('');
    setFilterStatus('All');
    setFilterEnvironment('All');
    setFilterPriority('All');
  };

  // Load dashboard data
  const loadDashboard = useCallback(async () => {
    setDataLoading(true);
    setDataError('');

    try {
      const [p, d, i, h] = await Promise.all([
        fetch(`${API}/projects`, { credentials: 'include' }),
        fetch(`${API}/deployments`, { credentials: 'include' }),
        fetch(`${API}/incidents`, { credentials: 'include' }),
        fetch(`${API}/deployments/history`, { credentials: 'include' })
      ]);

      const responses = await Promise.all([
        p.json(),
        d.json(),
        i.json(),
        h.json()
      ]);

      if (!p.ok || !d.ok || !i.ok || !h.ok) {
        throw new Error('Unable to load dashboard data. Please login again.');
      }

      setProjects(getList(responses[0], 'projects'));
      setDeployments(getList(responses[1], 'deployments'));
      setIncidents(getList(responses[2], 'incidents'));
      setDeploymentHistory(getList(responses[3], 'history'));

    } catch (error) {
      setDataError(error.message);
    } finally {
      setDataLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    const restoreSession = async () => {
      try {
        sessionStorage.removeItem('deploytrackToken');
        sessionStorage.removeItem('deploytrackUser');
      } catch (error) {
        console.warn('Unable to clear legacy authentication data:', error);
      }

      try {
        const response = await fetch(`${API}/auth/me`, {
          credentials: 'include'
        });
        if (!response.ok) return;

        const data = await response.json();
        if (active) {
          setUser(data.user);
          await loadDashboard();
        }
      } catch {
        if (active) {
          setDataError('Unable to connect to the server.');
        }
      }
    };

    restoreSession();
    return () => {
      active = false;
    };
  }, [loadDashboard]);

  // Authentication
  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage('');
    setIsError(false);

    if (isRegister && password !== confirmPassword) {
      setMessage('Passwords do not match!');
      setIsError(true);
      return;
    }

    setLoading(true);

    try {
      const endpoint = isRegister ? 'register' : 'login';

      const response = await fetch(`${API}/auth/${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(
          isRegister ? { name, email, password } : { email, password }
        )
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Something went wrong!');
      }

      if (isRegister) {
        setMessage('Account created successfully! Please sign in.');
        setIsError(false);
        setIsRegister(false);
        setName('');
        setEmail('');
        setPassword('');
        setConfirmPassword('');
      } else {
        setUser(data.user);
        setPassword('');
        setConfirmPassword('');

        await loadDashboard();
      }

    } catch (error) {
      setMessage(error.message || 'Unable to connect to server.');
      setIsError(true);
    } finally {
      setLoading(false);
    }
  };

  const switchForm = () => {
    setIsRegister(!isRegister);
    setMessage('');
    setName('');
    setEmail('');
    setPassword('');
    setConfirmPassword('');
  };

  // Logout
  const logout = async () => {
    try {
      const response = await fetch(`${API}/auth/logout`, {
        method: 'POST',
        credentials: 'include'
      });

      if (!response.ok) {
        throw new Error('Unable to securely logout. Please try again.');
      }
    } catch (error) {
      setDataError(error.message || 'Unable to securely logout. Please try again.');
      return;
    }

    setUser(null);
    setProjects([]);
    setDeployments([]);
    setIncidents([]);
    setDeploymentHistory([]);
    setActivePage('Overview');
    setShowForm(false);
    clearFilters();
  };

  // Current records
  const currentRecords =
    activePage === 'Projects' ? projects :
    activePage === 'Deployments' ? deployments :
    activePage === 'Incidents' ? incidents : [];

  // Filter records
  const filteredRecords = currentRecords.filter(item => {
    const search = searchTerm.toLowerCase();

    const searchableText = [
      item.name,
      item.description,
      item.version,
      item.environment,
      item.status,
      item.title,
      item.priority,
      item.project?.name
    ].filter(Boolean).join(' ').toLowerCase();

    const matchesSearch = searchableText.includes(search);

    const matchesStatus =
      filterStatus === 'All' || item.status === filterStatus;

    const matchesEnvironment =
      activePage !== 'Deployments' ||
      filterEnvironment === 'All' ||
      item.environment === filterEnvironment;

    const matchesPriority =
      activePage !== 'Incidents' ||
      filterPriority === 'All' ||
      item.priority === filterPriority;

    return (
      matchesSearch &&
      matchesStatus &&
      matchesEnvironment &&
      matchesPriority
    );
  });

  const singularName =
    activePage === 'Projects' ? 'Project' :
    activePage === 'Deployments' ? 'Deployment' : 'Incident';

  const openCreateForm = () => {
    setEditingId(null);
    setFormData({ ...emptyForms[activePage] });
    setActionMessage('');
    setShowForm(true);
  };

  const openEditForm = (item) => {
    setEditingId(item._id);

    if (activePage === 'Projects') {
      setFormData({
        name: item.name || '',
        description: item.description || '',
        status: item.status || 'Planning'
      });
    }

    if (activePage === 'Deployments') {
      setFormData({
        project: item.project?._id || item.project || '',
        version: item.version || '',
        environment: item.environment || 'Development',
        status: item.status || 'Pending',
        notes: item.notes || ''
      });
    }

    if (activePage === 'Incidents') {
      setFormData({
        project: item.project?._id || item.project || '',
        title: item.title || '',
        description: item.description || '',
        priority: item.priority || 'Medium',
        status: item.status || 'Open'
      });
    }

    setActionMessage('');
    setShowForm(true);
  };

  const handleFormChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  // Create / Update
  const handleSave = async (e) => {
    e.preventDefault();
    setActionMessage('');

    if (
      (activePage === 'Deployments' || activePage === 'Incidents') &&
      !formData.project
    ) {
      setActionMessage('Please select a project.');
      return;
    }

    setSaving(true);

    try {
      const endpoint =
        activePage === 'Projects' ? 'projects' :
        activePage === 'Deployments' ? 'deployments' : 'incidents';

      const url = editingId
        ? `${API}/${endpoint}/${editingId}`
        : `${API}/${endpoint}`;

      const response = await fetch(url, {
        method: editingId ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include',
        body: JSON.stringify(formData)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Unable to save record.');
      }

      setShowForm(false);
      setEditingId(null);
      setActionMessage('');
      await loadDashboard();

    } catch (error) {
      setActionMessage(error.message);
    } finally {
      setSaving(false);
    }
  };

  // Delete
  const handleDelete = async (id) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete this ${singularName.toLowerCase()}?`
    );

    if (!confirmed) return;

    try {
      const endpoint =
        activePage === 'Projects' ? 'projects' :
        activePage === 'Deployments' ? 'deployments' : 'incidents';

      const response = await fetch(`${API}/${endpoint}/${id}`, {
        method: 'DELETE',
        credentials: 'include'
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Unable to delete record.');
      }

      await loadDashboard();

    } catch (error) {
      alert(error.message);
    }
  };

  // Analytics calculations
  const projectStatuses = ['Planning', 'In Progress', 'Completed', 'On Hold'];
  const deploymentStatuses = ['Pending', 'Running', 'Successful', 'Failed'];
  const incidentPriorities = ['Low', 'Medium', 'High', 'Critical'];

  const projectStatusData = projectStatuses.map(status => ({
    name: status,
    count: projects.filter(p => p.status === status).length
  }));

  const deploymentStatusData = deploymentStatuses.map(status => ({
    name: status,
    count: deployments.filter(d => d.status === status).length
  }));

  const incidentPriorityData = incidentPriorities.map(priority => ({
    name: priority,
    count: incidents.filter(i => i.priority === priority).length
  }));

  const getPercentage = (count, total) => {
    if (!total) return 0;
    return Math.round((count / total) * 100);
  };

  // Login / Register Screen
  if (!user) {
    return (
      <div className="app-container">
        <div className="login-section">
          <div className="brand">
            <div className="brand-icon">D</div>
            <span>Deploy<span className="brand-highlight">Track</span></span>
          </div>

          <div className="login-content">
            <div className="welcome-badge">
              <span className="status-dot"></span>
              CLOUD MANAGEMENT PLATFORM
            </div>

            <h1>
              {isRegister ? 'Create Your' : 'Welcome'}
              <br />
              <span>{isRegister ? 'Account!' : 'Back!'}</span>
            </h1>

            <p className="description">
              {isRegister
                ? 'Join DeployTrack and manage your cloud operations smarter.'
                : 'Manage your deployments, monitor projects and keep your infrastructure running smoothly.'}
            </p>

            <form onSubmit={handleSubmit}>
              {isRegister && (
                <div className="form-group">
                  <label>Full Name</label>
                  <input
                    type="text"
                    placeholder="Enter your full name"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    maxLength="80"
                    required
                  />
                </div>
              )}

              <div className="form-group">
                <label>Email Address</label>
                <input
                  type="email"
                  placeholder="name@company.com"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  maxLength="254"
                  required
                />
              </div>

              <div className="form-group">
                <label>Password</label>
                <input
                  type="password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  minLength={isRegister ? 8 : undefined}
                  required
                />
              </div>

              {isRegister && (
                <div className="form-group">
                  <label>Confirm Password</label>
                  <input
                    type="password"
                    placeholder="Confirm your password"
                    value={confirmPassword}
                    onChange={e => setConfirmPassword(e.target.value)}
                    minLength="8"
                    required
                  />
                </div>
              )}

              {message && (
                <p className={isError ? 'auth-error' : 'auth-success'}>
                  {message}
                </p>
              )}

              <button
                type="submit"
                className="login-button"
                disabled={loading}
              >
                {loading
                  ? 'Please wait...'
                  : isRegister ? 'Create Account' : 'Sign In'}
                <span>→</span>
              </button>
            </form>

            <p className="signup">
              {isRegister
                ? 'Already have an account?'
                : 'New to DeployTrack?'}
              <a href="#" onClick={e => {
                e.preventDefault();
                switchForm();
              }}>
                {isRegister ? ' Sign In' : ' Create an account'}
              </a>
            </p>
          </div>

          <div className="login-footer">
            © 2026 DeployTrack. Built for modern development teams.
          </div>
        </div>

        <div className="visual-section">
          <div className="visual-content">
            <div className="visual-tag">✦ SMARTER CLOUD OPERATIONS</div>

            <h2>
              Deploy faster.
              <br />
              <span>Manage smarter.</span>
              <br />
              Grow better.
            </h2>

            <p>
              One powerful workspace to manage projects,
              track deployments and resolve incidents
              with confidence.
            </p>

            <div className="feature-list">
              <div className="feature-item">
                <span className="feature-icon">↗</span>
                <div>
                  <h3>Deployment Tracking</h3>
                  <p>Monitor every release in one place.</p>
                </div>
              </div>

              <div className="feature-item">
                <span className="feature-icon">◇</span>
                <div>
                  <h3>Incident Management</h3>
                  <p>Identify and resolve issues faster.</p>
                </div>
              </div>

              <div className="feature-item">
                <span className="feature-icon">⌘</span>
                <div>
                  <h3>Team Collaboration</h3>
                  <p>Keep your team connected and productive.</p>
                </div>
              </div>
            </div>

            <div className="visual-bottom">
              <span className="live-dot"></span>
              YOUR WORKSPACE, ALL IN ONE PLACE
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Dashboard
  return (
    <div className="dt-dashboard">

      <aside className="dt-sidebar">
        <div className="dt-brand">
          <span className="dt-brand-icon">D</span>
          <span className="dt-brand-name">Deploy<span>Track</span></span>
        </div>

        <p className="dt-menu-label">WORKSPACE</p>

        <nav className="dt-navigation">
          {menuItems.map(page => (
            <button
              key={page.name}
              type="button"
              className={`dt-menu ${activePage === page.name ? 'active' : ''}`}
              onClick={() => {
                setActivePage(page.name);
                setShowForm(false);
                setActionMessage('');
                clearFilters();
              }}
            >
              <span className="dt-menu-icon">{page.icon}</span>
              <span className="dt-menu-text">{page.name}</span>
            </button>
          ))}
        </nav>

        <div className="dt-sidebar-bottom">
          <div className="dt-user">
            <div className="dt-avatar">
              {(user.name || user.email || 'U')[0].toUpperCase()}
            </div>
            <div className="dt-user-details">
              <strong>{user.name || 'User'}</strong>
              <small>{user.email}</small>
            </div>
          </div>

          <button className="dt-logout" onClick={logout}>
            <span>↪</span>
            <span>Logout</span>
          </button>
        </div>
      </aside>

      <main className="dt-main">
        <header className="dt-topbar">
          <div>
            <h2>{activePage}</h2>
            <p>Manage your cloud operations from one place.</p>
          </div>

          <div className="dt-online">
            <span></span>
            System Connected
          </div>
        </header>

        {dataError && <p className="dt-error">{dataError}</p>}

        {/* OVERVIEW */}
        {activePage === 'Overview' && (
          <>
            <section className="dt-welcome">
              <div>
                <span className="dt-welcome-label">✦ YOUR WORKSPACE</span>
                <h1>Welcome back, {user.name || 'User'}!</h1>
                <p>Here's what's happening with your projects today.</p>
              </div>
              <div className="dt-welcome-icon">☁</div>
            </section>

            <section className="dt-stats">
              <div className="dt-stat-card">
                <div className="dt-stat-icon blue">▦</div>
                <p>Total Projects</p>
                <h2>{projects.length}</h2>
                <small>Your managed projects</small>
              </div>

              <div className="dt-stat-card">
                <div className="dt-stat-icon purple">↗</div>
                <p>Total Deployments</p>
                <h2>{deployments.length}</h2>
                <small>Recorded deployments</small>
              </div>

              <div className="dt-stat-card">
                <div className="dt-stat-icon orange">◇</div>
                <p>Total Incidents</p>
                <h2>{incidents.length}</h2>
                <small>Reported issues</small>
              </div>

              <div className="dt-stat-card">
                <div className="dt-stat-icon green">✓</div>
                <p>Successful Deployments</p>
                <h2>
                  {deployments.filter(d => d.status === 'Successful').length}
                </h2>
                <small>Completed successfully</small>
              </div>
            </section>

            <section className="dt-content-grid">
              <div className="dt-panel">
                <div className="dt-panel-heading">
                  <h3>Recent Projects</h3>
                  <span>{projects.length} Projects</span>
                </div>

                {projects.slice(0, 5).map(project => (
                  <div className="dt-list-item" key={project._id}>
                    <div className="dt-item-icon">▦</div>
                    <div className="dt-item-details">
                      <strong>{project.name}</strong>
                      <small>{project.description}</small>
                    </div>
                    <span className="dt-status">{project.status}</span>
                  </div>
                ))}

                {projects.length === 0 && (
                  <p className="dt-empty">No projects available yet.</p>
                )}
              </div>

              <div className="dt-panel">
                <div className="dt-panel-heading">
                  <h3>Recent Deployments</h3>
                  <span>{deployments.length} Total</span>
                </div>

                {deployments.slice(0, 5).map(item => (
                  <div className="dt-list-item" key={item._id}>
                    <div className="dt-item-icon purple">↗</div>
                    <div className="dt-item-details">
                      <strong>{item.version}</strong>
                      <small>
                        {item.project?.name || 'Project'} · {item.environment}
                      </small>
                    </div>
                    <span className="dt-status">{item.status}</span>
                  </div>
                ))}

                {deployments.length === 0 && (
                  <p className="dt-empty">No deployments available yet.</p>
                )}
              </div>
            </section>

            <section className="dt-panel">
              <div className="dt-panel-heading">
                <h3>Recent Incidents</h3>
                <span>{incidents.length} Total</span>
              </div>

              {incidents.slice(0, 5).map(item => (
                <div className="dt-list-item" key={item._id}>
                  <div className="dt-item-icon orange">◇</div>
                  <div className="dt-item-details">
                    <strong>{item.title}</strong>
                    <small>
                      {item.project?.name || 'Project'} · {item.priority} Priority
                    </small>
                  </div>
                  <span className="dt-status">{item.status}</span>
                </div>
              ))}

              {incidents.length === 0 && (
                <p className="dt-empty">No incidents reported yet.</p>
              )}
            </section>
          </>
        )}

        {/* ANALYTICS */}
        {activePage === 'Analytics' && (
          <>
            <section className="dt-page-header">
              <div className="dt-page-heading">
                <h1>Charts & Analytics</h1>
                <p>Understand your project and cloud operation performance.</p>
              </div>
            </section>

            <section className="dt-stats">
              <div className="dt-stat-card">
                <div className="dt-stat-icon blue">▦</div>
                <p>Total Projects</p>
                <h2>{projects.length}</h2>
                <small>All registered projects</small>
              </div>

              <div className="dt-stat-card">
                <div className="dt-stat-icon purple">↗</div>
                <p>Total Deployments</p>
                <h2>{deployments.length}</h2>
                <small>All recorded releases</small>
              </div>

              <div className="dt-stat-card">
                <div className="dt-stat-icon orange">◇</div>
                <p>Total Incidents</p>
                <h2>{incidents.length}</h2>
                <small>All reported incidents</small>
              </div>

              <div className="dt-stat-card">
                <div className="dt-stat-icon green">✓</div>
                <p>Success Rate</p>
                <h2>
                  {getPercentage(
                    deployments.filter(d => d.status === 'Successful').length,
                    deployments.length
                  )}%
                </h2>
                <small>Successful deployments</small>
              </div>
            </section>

            <section className="dt-content-grid">
              <div className="dt-panel">
                <div className="dt-panel-heading">
                  <h3>Project Status</h3>
                  <span>{projects.length} Projects</span>
                </div>

                {projectStatusData.map(item => (
                  <div key={item.name} style={{ marginBottom: '18px' }}>
                    <div style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      marginBottom: '7px',
                      fontSize: '13px'
                    }}>
                      <span>{item.name}</span>
                      <strong>{item.count}</strong>
                    </div>
                    <div style={{
                      height: '9px',
                      background: '#e8edf5',
                      borderRadius: '20px',
                      overflow: 'hidden'
                    }}>
                      <div style={{
                        width: `${getPercentage(item.count, projects.length)}%`,
                        height: '100%',
                        background: '#3978ed',
                        borderRadius: '20px'
                      }} />
                    </div>
                  </div>
                ))}

                {projects.length === 0 && (
                  <p className="dt-empty">No project data available.</p>
                )}
              </div>

              <div className="dt-panel">
                <div className="dt-panel-heading">
                  <h3>Deployment Status</h3>
                  <span>{deployments.length} Deployments</span>
                </div>

                {deploymentStatusData.map(item => (
                  <div key={item.name} style={{ marginBottom: '18px' }}>
                    <div style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      marginBottom: '7px',
                      fontSize: '13px'
                    }}>
                      <span>{item.name}</span>
                      <strong>{item.count}</strong>
                    </div>
                    <div style={{
                      height: '9px',
                      background: '#e8edf5',
                      borderRadius: '20px',
                      overflow: 'hidden'
                    }}>
                      <div style={{
                        width: `${getPercentage(item.count, deployments.length)}%`,
                        height: '100%',
                        background: '#8b5cf6',
                        borderRadius: '20px'
                      }} />
                    </div>
                  </div>
                ))}

                {deployments.length === 0 && (
                  <p className="dt-empty">No deployment data available.</p>
                )}
              </div>
            </section>

            <section className="dt-panel">
              <div className="dt-panel-heading">
                <h3>Incident Priority Analysis</h3>
                <span>{incidents.length} Incidents</span>
              </div>

              <div className="dt-stats">
                {incidentPriorityData.map(item => (
                  <div className="dt-stat-card" key={item.name}>
                    <div className="dt-stat-icon orange">◇</div>
                    <p>{item.name} Priority</p>
                    <h2>{item.count}</h2>
                    <small>
                      {getPercentage(item.count, incidents.length)}% of incidents
                    </small>
                  </div>
                ))}
              </div>

              {incidents.length === 0 && (
                <p className="dt-empty">No incident data available.</p>
              )}
            </section>
          </>
        )}

        {/* DEPLOYMENT HISTORY */}
        {activePage === 'Deployment History' && (
          <section className="dt-panel dt-records-panel">
            <div className="dt-panel-heading">
              <div>
                <h3>Deployment History</h3>
                <p>Track all your deployment activities.</p>
              </div>
              <span>{deploymentHistory.length} Records</span>
            </div>

            {dataLoading ? (
              <p className="dt-empty">Loading history...</p>
            ) : deploymentHistory.length === 0 ? (
              <p className="dt-empty">
                No deployment history yet. Create or update a deployment to record activity.
              </p>
            ) : (
              <div className="dt-table-wrap">
                <table className="dt-table">
                  <thead>
                    <tr>
                      <th>Project</th>
                      <th>Version</th>
                      <th>Environment</th>
                      <th>Status</th>
                      <th>Action</th>
                      <th>Date & Time</th>
                    </tr>
                  </thead>

                  <tbody>
                    {deploymentHistory.map(item => (
                      <tr key={item._id}>
                        <td>{item.project?.name || 'Project'}</td>
                        <td>{item.version}</td>
                        <td>{item.environment}</td>
                        <td>
                          <span className="dt-status">{item.status}</span>
                        </td>
                        <td>
                          <span className="dt-status">{item.action}</span>
                        </td>
                        <td>
                          {item.createdAt
                            ? new Date(item.createdAt).toLocaleString()
                            : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* PROJECTS / DEPLOYMENTS / INCIDENTS */}
        {activePage !== 'Overview' &&
          activePage !== 'Deployment History' &&
          activePage !== 'Analytics' && (
          <>
            <section className="dt-page-header">
              <div className="dt-page-heading">
                <h1>{activePage} Management</h1>
                <p>
                  Create, update and manage your {activePage.toLowerCase()}.
                </p>
              </div>

              <button className="dt-add-button" onClick={openCreateForm}>
                <span>+</span>
                Add {singularName}
              </button>
            </section>

            {/* SEARCH AND FILTER */}
            <section className="dt-panel" style={{ marginBottom: '22px' }}>
              <div className="dt-panel-heading">
                <h3>Search & Filter</h3>
                <button
                  type="button"
                  className="dt-cancel-button"
                  onClick={clearFilters}
                >
                  Clear Filters
                </button>
              </div>

              <div className="dt-record-form">
                <div className="dt-field">
                  <label>Search Records</label>
                  <input
                    type="text"
                    placeholder="Search by name, version, title..."
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                  />
                </div>

                <div className="dt-field">
                  <label>Filter by Status</label>
                  <select
                    value={filterStatus}
                    onChange={e => setFilterStatus(e.target.value)}
                  >
                    <option value="All">All Statuses</option>
                    {(activePage === 'Projects'
                      ? ['Planning', 'In Progress', 'Completed', 'On Hold']
                      : activePage === 'Deployments'
                        ? ['Pending', 'Running', 'Successful', 'Failed']
                        : ['Open', 'In Progress', 'Resolved', 'Closed']
                    ).map(v => <option key={v} value={v}>{v}</option>)}
                  </select>
                </div>

                {activePage === 'Deployments' && (
                  <div className="dt-field">
                    <label>Filter by Environment</label>
                    <select
                      value={filterEnvironment}
                      onChange={e => setFilterEnvironment(e.target.value)}
                    >
                      <option value="All">All Environments</option>
                      {['Development', 'Staging', 'Production'].map(v => (
                        <option key={v} value={v}>{v}</option>
                      ))}
                    </select>
                  </div>
                )}

                {activePage === 'Incidents' && (
                  <div className="dt-field">
                    <label>Filter by Priority</label>
                    <select
                      value={filterPriority}
                      onChange={e => setFilterPriority(e.target.value)}
                    >
                      <option value="All">All Priorities</option>
                      {['Low', 'Medium', 'High', 'Critical'].map(v => (
                        <option key={v} value={v}>{v}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            </section>

            {/* CREATE / EDIT FORM */}
            {showForm && (
              <section className="dt-panel dt-form-panel">
                <div className="dt-panel-heading">
                  <h3>{editingId ? 'Edit' : 'Create'} {singularName}</h3>

                  <button
                    className="dt-close-button"
                    type="button"
                    onClick={() => setShowForm(false)}
                  >
                    ✕
                  </button>
                </div>

                <form onSubmit={handleSave} className="dt-record-form">

                  {activePage === 'Projects' && (
                    <>
                      <div className="dt-field">
                        <label>Project Name</label>
                        <input
                          name="name"
                          value={formData.name}
                          onChange={handleFormChange}
                          placeholder="Enter project name"
                          required
                        />
                      </div>

                      <div className="dt-field">
                        <label>Status</label>
                        <select
                          name="status"
                          value={formData.status}
                          onChange={handleFormChange}
                        >
                          {['Planning', 'In Progress', 'Completed', 'On Hold'].map(v => (
                            <option key={v}>{v}</option>
                          ))}
                        </select>
                      </div>

                      <div className="dt-field full-width">
                        <label>Description</label>
                        <textarea
                          name="description"
                          value={formData.description}
                          onChange={handleFormChange}
                          placeholder="Enter project description"
                        />
                      </div>
                    </>
                  )}

                  {activePage === 'Deployments' && (
                    <>
                      <div className="dt-field">
                        <label>Project</label>
                        <select
                          name="project"
                          value={formData.project}
                          onChange={handleFormChange}
                          required
                        >
                          <option value="">Select Project</option>
                          {projects.map(p => (
                            <option key={p._id} value={p._id}>{p.name}</option>
                          ))}
                        </select>
                      </div>

                      <div className="dt-field">
                        <label>Version</label>
                        <input
                          name="version"
                          value={formData.version}
                          onChange={handleFormChange}
                          placeholder="Example: v1.0.0"
                          required
                        />
                      </div>

                      <div className="dt-field">
                        <label>Environment</label>
                        <select
                          name="environment"
                          value={formData.environment}
                          onChange={handleFormChange}
                        >
                          {['Development', 'Staging', 'Production'].map(v => (
                            <option key={v}>{v}</option>
                          ))}
                        </select>
                      </div>

                      <div className="dt-field">
                        <label>Status</label>
                        <select
                          name="status"
                          value={formData.status}
                          onChange={handleFormChange}
                        >
                          {['Pending', 'Running', 'Successful', 'Failed'].map(v => (
                            <option key={v}>{v}</option>
                          ))}
                        </select>
                      </div>

                      <div className="dt-field full-width">
                        <label>Notes</label>
                        <textarea
                          name="notes"
                          value={formData.notes}
                          onChange={handleFormChange}
                          placeholder="Deployment notes"
                        />
                      </div>
                    </>
                  )}

                  {activePage === 'Incidents' && (
                    <>
                      <div className="dt-field">
                        <label>Project</label>
                        <select
                          name="project"
                          value={formData.project}
                          onChange={handleFormChange}
                          required
                        >
                          <option value="">Select Project</option>
                          {projects.map(p => (
                            <option key={p._id} value={p._id}>{p.name}</option>
                          ))}
                        </select>
                      </div>

                      <div className="dt-field">
                        <label>Incident Title</label>
                        <input
                          name="title"
                          value={formData.title}
                          onChange={handleFormChange}
                          placeholder="Enter incident title"
                          required
                        />
                      </div>

                      <div className="dt-field">
                        <label>Priority</label>
                        <select
                          name="priority"
                          value={formData.priority}
                          onChange={handleFormChange}
                        >
                          {['Low', 'Medium', 'High', 'Critical'].map(v => (
                            <option key={v}>{v}</option>
                          ))}
                        </select>
                      </div>

                      <div className="dt-field">
                        <label>Status</label>
                        <select
                          name="status"
                          value={formData.status}
                          onChange={handleFormChange}
                        >
                          {['Open', 'In Progress', 'Resolved', 'Closed'].map(v => (
                            <option key={v}>{v}</option>
                          ))}
                        </select>
                      </div>

                      <div className="dt-field full-width">
                        <label>Description</label>
                        <textarea
                          name="description"
                          value={formData.description}
                          onChange={handleFormChange}
                          placeholder="Describe the incident"
                        />
                      </div>
                    </>
                  )}

                  {actionMessage && (
                    <p className="dt-error full-width">{actionMessage}</p>
                  )}

                  <div className="dt-form-actions full-width">
                    <button
                      type="submit"
                      className="dt-add-button"
                      disabled={saving}
                    >
                      {saving ? 'Saving...' : editingId ? 'Update' : 'Create'}
                    </button>

                    <button
                      type="button"
                      className="dt-cancel-button"
                      onClick={() => setShowForm(false)}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </section>
            )}

            {/* RECORDS TABLE */}
            <section className="dt-panel dt-records-panel">
              <div className="dt-panel-heading">
                <h3>All {activePage}</h3>
                <span>{filteredRecords.length} Records</span>
              </div>

              {dataLoading ? (
                <p className="dt-empty">Loading data...</p>
              ) : filteredRecords.length === 0 ? (
                <p className="dt-empty">
                  {currentRecords.length === 0
                    ? `No ${activePage.toLowerCase()} found. Click Add to create one.`
                    : 'No matching records found. Try changing your search or filters.'}
                </p>
              ) : (
                <div className="dt-table-wrap">
                  <table className="dt-table">
                    <thead>
                      <tr>
                        <th>Name / Details</th>
                        <th>
                          {activePage === 'Projects' ? 'Description' :
                           activePage === 'Deployments' ? 'Environment' : 'Priority'}
                        </th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>

                    <tbody>
                      {filteredRecords.map(item => (
                        <tr key={item._id}>
                          <td>
                            <strong>
                              {activePage === 'Projects' ? item.name :
                               activePage === 'Deployments' ? item.version : item.title}
                            </strong>
                            <small className="dt-table-sub">
                              {activePage === 'Projects'
                                ? item._id
                                : item.project?.name || 'Project'}
                            </small>
                          </td>

                          <td>
                            {activePage === 'Projects'
                              ? item.description || '—'
                              : activePage === 'Deployments'
                                ? item.environment
                                : item.priority}
                          </td>

                          <td>
                            <span className="dt-status">{item.status}</span>
                          </td>

                          <td>
                            <div className="dt-actions">
                              <button
                                className="dt-edit-button"
                                onClick={() => openEditForm(item)}
                              >
                                Edit
                              </button>

                              <button
                                className="dt-delete-button"
                                onClick={() => handleDelete(item._id)}
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}

        <footer className="dt-footer">
          © 2026 DeployTrack. Built for modern development teams.
        </footer>
      </main>
    </div>
  );
}

export default App;
