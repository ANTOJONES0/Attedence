import React, { useMemo, useState } from 'react';
import { Archive, Edit2, Plus, RotateCcw, Search, Trash2, Users } from 'lucide-react';

export default function StudentsTab({
  students,
  loading,
  includeInactive,
  onToggleIncludeInactive,
  onAddStudent,
  onEditStudent,
  onToggleActive,
  onDeleteStudent,
}) {
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.full_name.toLowerCase().includes(q) ||
        (s.parent_name && s.parent_name.toLowerCase().includes(q)) ||
        (s.parent_phone && s.parent_phone.toLowerCase().includes(q))
    );
  }, [students, search]);

  return (
    <div className="stack-lg">
      <section className="card">
        <div className="roll-header-bar">
          <div>
            <h2 style={{ margin: 0, fontSize: '1.3rem' }}>Class Students Roster</h2>
            <p style={{ margin: '0.2rem 0 0', color: 'var(--ink-muted)', fontSize: '0.86rem' }}>
              Manage students enrolled in this Sunday class. Archived students keep their historical Sunday records.
            </p>
          </div>
          <button type="button" className="btn btn-primary" onClick={onAddStudent}>
            <Plus size={16} />
            Add Student
          </button>
        </div>

        <div className="roll-header-bar">
          <div className="search-box">
            <Search size={16} />
            <input
              className="input"
              placeholder="Search name, parent, phone..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.88rem', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={includeInactive}
              onChange={(e) => onToggleIncludeInactive(e.target.checked)}
            />
            Show archived students
          </label>
        </div>

        {loading ? (
          <div className="empty-state">Loading students...</div>
        ) : filtered.length === 0 ? (
          <div className="empty-state">
            <Users size={34} />
            <h3>No students found</h3>
            <p>Add students to this class to begin tracking Sunday attendance and verses.</p>
            <button type="button" className="btn btn-primary" onClick={onAddStudent}>
              <Plus size={16} />
              Add Student
            </button>
          </div>
        ) : (
          <>
            <div className="table-wrap desktop-table-only">
              <table className="roll-table">
                <thead>
                  <tr>
                    <th>Student Name</th>
                    <th>Age</th>
                    <th>Parent / Guardian</th>
                    <th>Phone</th>
                    <th>Teacher</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((s) => (
                    <tr key={s.id}>
                      <td>
                        <div className="student-name">{s.full_name}</div>
                        {s.notes && <div className="student-meta">{s.notes}</div>}
                      </td>
                      <td>{s.age ?? '—'}</td>
                      <td>{s.parent_name || '—'}</td>
                      <td>{s.parent_phone || '—'}</td>
                      <td>{s.assigned_teacher_name || '—'}</td>
                      <td>
                        <span className={`badge ${s.is_active ? 'badge-green' : 'badge-muted'}`}>
                          {s.is_active ? 'Active' : 'Archived'}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '0.4rem' }}>
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => onEditStudent(s)}
                            title="Edit student"
                          >
                            <Edit2 size={14} />
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => onToggleActive(s)}
                            title={s.is_active ? 'Archive student' : 'Restore student'}
                          >
                            {s.is_active ? <Archive size={14} /> : <RotateCcw size={14} />}
                            {s.is_active ? 'Archive' : 'Restore'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            onClick={() => onDeleteStudent(s)}
                            title="Permanently delete student"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mobile-cards-list">
              {filtered.map((s) => (
                <div key={s.id} className="mobile-student-card">
                  <div className="mobile-card-top">
                    <div>
                      <div className="student-name">{s.full_name}</div>
                      {s.notes && <div className="student-meta">{s.notes}</div>}
                    </div>
                    <span className={`badge ${s.is_active ? 'badge-green' : 'badge-muted'}`}>
                      {s.is_active ? 'Active' : 'Archived'}
                    </span>
                  </div>

                  <div className="mobile-kv-grid">
                    <div className="mobile-kv-item">
                      <span>Age</span>
                      <strong>{s.age ?? '—'}</strong>
                    </div>
                    <div className="mobile-kv-item">
                      <span>Parent</span>
                      <strong>{s.parent_name || '—'}</strong>
                    </div>
                    <div className="mobile-kv-item">
                      <span>Phone</span>
                      <strong>{s.parent_phone || '—'}</strong>
                    </div>
                    <div className="mobile-kv-item">
                      <span>Teacher</span>
                      <strong>{s.assigned_teacher_name || '—'}</strong>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '0.45rem' }}>
                    <button
                      type="button"
                      className="btn btn-sm"
                      style={{ flex: 1 }}
                      onClick={() => onEditStudent(s)}
                    >
                      <Edit2 size={14} />
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      style={{ flex: 1 }}
                      onClick={() => onToggleActive(s)}
                    >
                      {s.is_active ? <Archive size={14} /> : <RotateCcw size={14} />}
                      {s.is_active ? 'Archive' : 'Restore'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      onClick={() => onDeleteStudent(s)}
                      aria-label={`Delete ${s.full_name}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
