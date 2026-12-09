import React, { useEffect, useState } from 'react';
import { Database, X } from 'lucide-react';

export function StudentModal({
  open,
  onClose,
  onSubmit,
  initialStudent,
  classes,
  defaultClassId,
  teachers = [],
  currentTeacher = null,
}) {
  const isAdmin = currentTeacher?.role === 'admin';
  const [form, setForm] = useState({
    full_name: '',
    class_id: defaultClassId || '',
    teacher_id: '',
    age: '',
    parent_name: '',
    parent_phone: '',
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (initialStudent) {
      setForm({
        full_name: initialStudent.full_name || '',
        class_id: initialStudent.class_id || defaultClassId || '',
        teacher_id: initialStudent.teacher_id || '',
        age: initialStudent.age ?? '',
        parent_name: initialStudent.parent_name || '',
        parent_phone: initialStudent.parent_phone || '',
        notes: initialStudent.notes || '',
      });
    } else {
      const cls = classes.find((c) => c.id === defaultClassId) || classes[0];
      setForm({
        full_name: '',
        class_id: defaultClassId || (classes[0]?.id ?? ''),
        teacher_id: isAdmin ? cls?.teacher_id || '' : currentTeacher?.id || '',
        age: '',
        parent_name: '',
        parent_phone: '',
        notes: '',
      });
    }
    setError('');
  }, [open, initialStudent, defaultClassId, classes, isAdmin, currentTeacher]);

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await onSubmit(form);
      onClose();
    } catch (err) {
      setError(err.message || 'Could not save student.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>{initialStudent ? 'Edit Student' : 'Add Student to Class'}</h3>
          <button type="button" className="btn btn-icon" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="field full">
              <label htmlFor="st-name">Student Full Name *</label>
              <input
                id="st-name"
                className="input"
                required
                autoFocus
                placeholder="e.g. Hannah Grace"
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              />
            </div>

            <div className="field">
              <label htmlFor="st-class">Class *</label>
              <select
                id="st-class"
                className="select"
                required
                value={form.class_id}
                onChange={(e) => setForm({ ...form, class_id: Number(e.target.value) })}
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="st-age">Age</label>
              <input
                id="st-age"
                type="number"
                min="1"
                max="120"
                className="input"
                placeholder="e.g. 9"
                value={form.age}
                onChange={(e) => setForm({ ...form, age: e.target.value })}
              />
            </div>

            {isAdmin && teachers.length > 0 && (
              <div className="field full">
                <label htmlFor="st-teacher">Assigned Teacher</label>
                <select
                  id="st-teacher"
                  className="select"
                  value={form.teacher_id}
                  onChange={(e) =>
                    setForm({ ...form, teacher_id: e.target.value ? Number(e.target.value) : '' })
                  }
                >
                  <option value="">Unassigned</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.full_name} (@{t.username})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="field">
              <label htmlFor="st-parent">Parent / Guardian Name</label>
              <input
                id="st-parent"
                className="input"
                placeholder="e.g. Sarah Grace"
                value={form.parent_name}
                onChange={(e) => setForm({ ...form, parent_name: e.target.value })}
              />
            </div>

            <div className="field">
              <label htmlFor="st-phone">Parent Phone</label>
              <input
                id="st-phone"
                className="input"
                placeholder="e.g. 555-0123"
                value={form.parent_phone}
                onChange={(e) => setForm({ ...form, parent_phone: e.target.value })}
              />
            </div>

            <div className="field full">
              <label htmlFor="st-notes">Notes (Allergies, special care, etc.)</label>
              <textarea
                id="st-notes"
                rows={2}
                className="textarea"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </div>
          </div>

          {error && (
            <div className="banner error" style={{ marginTop: '0.85rem' }}>
              {error}
            </div>
          )}

          <div className="modal-footer">
            <button type="button" className="btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Saving...' : initialStudent ? 'Save Changes' : 'Add Student'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function ClassModal({ open, onClose, onSubmit, teachers = [], currentTeacher = null }) {
  const isAdmin = currentTeacher?.role === 'admin';
  const [form, setForm] = useState({ name: '', teacher_id: '', teacher_name: '', age_range: '' });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setForm({
        name: '',
        teacher_id: isAdmin ? '' : currentTeacher?.id || '',
        teacher_name: currentTeacher?.full_name || '',
        age_range: '',
      });
      setError('');
    }
  }, [open, isAdmin, currentTeacher]);

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await onSubmit(form);
      onClose();
    } catch (err) {
      setError(err.message || 'Could not create class.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>Create Sunday Class</h3>
          <button type="button" className="btn btn-icon" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="stack-md">
            <div className="field">
              <label htmlFor="cls-name">Class Name *</label>
              <input
                id="cls-name"
                className="input"
                required
                autoFocus
                placeholder="e.g. Junior Youth Class"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            {isAdmin && teachers.length > 0 ? (
              <div className="field">
                <label htmlFor="cls-teacher-id">Assigned Teacher</label>
                <select
                  id="cls-teacher-id"
                  className="select"
                  value={form.teacher_id}
                  onChange={(e) => {
                    const tid = e.target.value ? Number(e.target.value) : '';
                    const found = teachers.find((t) => t.id === tid);
                    setForm({
                      ...form,
                      teacher_id: tid,
                      teacher_name: found ? found.full_name : form.teacher_name,
                    });
                  }}
                >
                  <option value="">Select a teacher...</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.full_name} (@{t.username})
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="field">
                <label htmlFor="cls-teacher">Teacher Name</label>
                <input
                  id="cls-teacher"
                  className="input"
                  placeholder="e.g. Sister Rachel"
                  value={form.teacher_name}
                  onChange={(e) => setForm({ ...form, teacher_name: e.target.value })}
                />
              </div>
            )}
            <div className="field">
              <label htmlFor="cls-age">Age Range</label>
              <input
                id="cls-age"
                className="input"
                placeholder="e.g. Ages 8-11"
                value={form.age_range}
                onChange={(e) => setForm({ ...form, age_range: e.target.value })}
              />
            </div>
          </div>

          {error && (
            <div className="banner error" style={{ marginTop: '0.85rem' }}>
              {error}
            </div>
          )}

          <div className="modal-footer">
            <button type="button" className="btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Creating...' : 'Create Class'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function MysqlSetupModal({ open, onClose, health, onInitDb, onConfigureDb, onRefreshHealth }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [form, setForm] = useState({
    host: '127.0.0.1',
    port: '3306',
    user: 'root',
    password: '',
    database: 'attendance',
    currencySymbol: '₹',
    seedSample: true,
  });

  useEffect(() => {
    if (!open) return;
    setForm((prev) => ({
      ...prev,
      host: health?.mysql?.host || '127.0.0.1',
      port: String(health?.mysql?.port || 3306),
      user: health?.mysql?.user || 'root',
      database: health?.mysql?.database || 'attendance',
      currencySymbol: health?.currencySymbol || '₹',
    }));
  }, [open, health]);

  if (!open) return null;

  const handleConnectAndInit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMsg('');
    try {
      await onConfigureDb(form);
      await onRefreshHealth();
      setMsg(
        `Connected and initialized "${form.database}" in MySQL! Open MySQL Workbench and click Refresh Schemas to view the tables.`
      );
    } catch (err) {
      setMsg(`Error: ${err.message}`);
    } finally {
      setBusy(false);
    }
  };

  const runInit = async (seedSample) => {
    setBusy(true);
    setMsg('');
    try {
      await onInitDb(seedSample);
      await onRefreshHealth();
      setMsg(
        seedSample
          ? 'Tables created & sample students seeded! You can inspect them in MySQL Workbench.'
          : 'Tables initialized successfully in MySQL!'
      );
    } catch (err) {
      setMsg(`Error: ${err.message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" style={{ maxWidth: '620px' }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Database size={20} color="#2d6a4f" />
            <h3>MySQL &amp; MySQL Workbench Connection</h3>
          </div>
          <button type="button" className="btn btn-icon" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="stack-md">
          <div className={`banner ${health?.mysql?.connected ? 'success' : 'warn'}`}>
            <div>
              <strong>
                {health?.mysql?.connected
                  ? 'Connected to MySQL Server'
                  : 'Enter your MySQL Workbench credentials below'}
              </strong>
              <div style={{ fontSize: '0.84rem', marginTop: '0.2rem' }}>
                Target: <code>{health?.mysql?.host || '127.0.0.1'}:{health?.mysql?.port || 3306}</code> /{' '}
                <code>{health?.mysql?.database || 'attendance'}</code>
                {!health?.mysql?.connected && health?.mysql?.error ? ` — ${health.mysql.error}` : ''}
              </div>
            </div>
            <button type="button" className="btn btn-sm" onClick={onRefreshHealth} disabled={busy}>
              Test Again
            </button>
          </div>

          <form onSubmit={handleConnectAndInit} className="stack-md">
            <div className="form-grid">
              <div className="field">
                <label htmlFor="db-host">MySQL Host</label>
                <input
                  id="db-host"
                  className="input"
                  value={form.host}
                  onChange={(e) => setForm({ ...form, host: e.target.value })}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="db-port">Port</label>
                <input
                  id="db-port"
                  className="input"
                  value={form.port}
                  onChange={(e) => setForm({ ...form, port: e.target.value })}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="db-user">Username (from MySQL Workbench)</label>
                <input
                  id="db-user"
                  className="input"
                  value={form.user}
                  onChange={(e) => setForm({ ...form, user: e.target.value })}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="db-pass">Password</label>
                <input
                  id="db-pass"
                  type="password"
                  className="input"
                  placeholder="Enter your MySQL password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="db-name">Schema / Database Name</label>
                <input
                  id="db-name"
                  className="input"
                  value={form.database}
                  onChange={(e) => setForm({ ...form, database: e.target.value })}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="db-currency">Offering Currency Symbol</label>
                <input
                  id="db-currency"
                  className="input"
                  value={form.currencySymbol}
                  onChange={(e) => setForm({ ...form, currencySymbol: e.target.value })}
                  placeholder="₹ or $"
                />
              </div>
            </div>

            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.86rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={form.seedSample}
                onChange={(e) => setForm({ ...form, seedSample: e.target.checked })}
              />
              Add sample students if class is empty
            </label>

            {msg && (
              <div className={`banner ${msg.startsWith('Error') ? 'error' : 'success'}`}>
                {msg}
              </div>
            )}

            <div className="modal-footer">
              {health?.mysql?.connected && (
                <button
                  type="button"
                  className="btn"
                  disabled={busy}
                  onClick={() => runInit(false)}
                >
                  Re-verify Tables
                </button>
              )}
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? 'Connecting...' : 'Save & Connect MySQL'}
              </button>
              <button type="button" className="btn" onClick={onClose}>
                Close
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
