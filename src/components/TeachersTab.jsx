import React, { useState } from 'react';
import { Edit2, Plus, Shield, UserCheck, Users, X } from 'lucide-react';

export default function TeachersTab({ teachers, loading, onCreateTeacher, onUpdateTeacher }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    username: '',
    full_name: '',
    password: '',
    role: 'teacher',
    is_active: true,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const openCreate = () => {
    setEditing(null);
    setForm({ username: '', full_name: '', password: '', role: 'teacher', is_active: true });
    setError('');
    setModalOpen(true);
  };

  const openEdit = (t) => {
    setEditing(t);
    setForm({
      username: t.username,
      full_name: t.full_name,
      password: '',
      role: t.role,
      is_active: t.is_active,
    });
    setError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (editing) {
        await onUpdateTeacher(editing.id, {
          full_name: form.full_name,
          role: form.role,
          is_active: form.is_active,
          ...(form.password ? { password: form.password } : {}),
        });
      } else {
        await onCreateTeacher(form);
      }
      setModalOpen(false);
    } catch (err) {
      setError(err.message || 'Could not save teacher.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="stack-lg">
      <section className="card">
        <div className="roll-header-bar">
          <div>
            <h2 style={{ margin: 0, fontSize: '1.3rem' }}>Teachers &amp; Accounts</h2>
            <p style={{ margin: '0.2rem 0 0', color: 'var(--ink-muted)', fontSize: '0.86rem' }}>
              Create teacher logins and assign students to each teacher in the Students tab.
            </p>
          </div>
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            <Plus size={16} />
            Add Teacher
          </button>
        </div>

        {loading ? (
          <div className="empty-state">Loading teachers...</div>
        ) : teachers.length === 0 ? (
          <div className="empty-state">
            <Users size={34} />
            <h3>No teachers found</h3>
          </div>
        ) : (
          <>
            <div className="table-wrap desktop-table-only">
              <table className="roll-table">
                <thead>
                  <tr>
                    <th>Full Name</th>
                    <th>Username</th>
                    <th>Role</th>
                    <th>Assigned Students</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {teachers.map((t) => (
                    <tr key={t.id}>
                      <td>
                        <div className="student-name">{t.full_name}</div>
                      </td>
                      <td>
                        <code>{t.username}</code>
                      </td>
                      <td>
                        <span className={`badge ${t.role === 'admin' ? 'badge-green' : 'badge-muted'}`}>
                          {t.role === 'admin' ? 'Admin' : 'Teacher'}
                        </span>
                      </td>
                      <td>{t.student_count}</td>
                      <td>
                        <span className={`badge ${t.is_active ? 'badge-green' : 'badge-muted'}`}>
                          {t.is_active ? 'Active' : 'Disabled'}
                        </span>
                      </td>
                      <td>
                        <button type="button" className="btn btn-sm" onClick={() => openEdit(t)}>
                          <Edit2 size={14} />
                          Edit / Reset Password
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mobile-cards-list">
              {teachers.map((t) => (
                <div key={t.id} className="mobile-student-card">
                  <div className="mobile-card-top">
                    <div>
                      <div className="student-name">{t.full_name}</div>
                      <div className="student-meta">@{t.username}</div>
                    </div>
                    <span className={`badge ${t.role === 'admin' ? 'badge-green' : 'badge-muted'}`}>
                      {t.role === 'admin' ? 'Admin' : 'Teacher'}
                    </span>
                  </div>
                  <div className="mobile-kv-grid">
                    <div className="mobile-kv-item">
                      <span>Assigned Students</span>
                      <strong>{t.student_count}</strong>
                    </div>
                    <div className="mobile-kv-item">
                      <span>Status</span>
                      <strong>{t.is_active ? 'Active' : 'Disabled'}</strong>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ width: '100%' }}
                    onClick={() => openEdit(t)}
                  >
                    <Edit2 size={14} />
                    Edit / Reset Password
                  </button>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      {modalOpen && (
        <div className="modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                {form.role === 'admin' ? <Shield size={18} /> : <UserCheck size={18} />}
                <h3>{editing ? `Edit ${editing.full_name}` : 'Create Teacher Login'}</h3>
              </div>
              <button
                type="button"
                className="btn btn-icon"
                onClick={() => setModalOpen(false)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="stack-md">
              <div className="field">
                <label htmlFor="t-fullname">Full Name *</label>
                <input
                  id="t-fullname"
                  className="input"
                  required
                  placeholder="e.g. Sister Mary"
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                />
              </div>

              <div className="field">
                <label htmlFor="t-username">Username *</label>
                <input
                  id="t-username"
                  className="input"
                  required
                  disabled={Boolean(editing)}
                  placeholder="e.g. mary"
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                />
              </div>

              <div className="field">
                <label htmlFor="t-pass">
                  {editing ? 'New Password (leave blank to keep current)' : 'Password *'}
                </label>
                <input
                  id="t-pass"
                  type="password"
                  className="input"
                  required={!editing}
                  minLength={4}
                  placeholder="Minimum 4 characters"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                />
              </div>

              <div className="field">
                <label htmlFor="t-role">Role</label>
                <select
                  id="t-role"
                  className="select"
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value })}
                >
                  <option value="teacher">Teacher (sees only assigned students)</option>
                  <option value="admin">Admin (manages all teachers &amp; students)</option>
                </select>
              </div>

              {editing && (
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.88rem' }}>
                  <input
                    type="checkbox"
                    checked={form.is_active}
                    onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                  />
                  Account Active
                </label>
              )}

              {error && <div className="banner error">{error}</div>}

              <div className="modal-footer">
                <button type="button" className="btn" onClick={() => setModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : editing ? 'Save Teacher' : 'Create Teacher'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
