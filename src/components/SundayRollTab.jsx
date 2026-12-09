import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Coins,
  Plus,
  Save,
  Search,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {
  formatDisplayDate,
  getMostRecentSunday,
  isSundayDate,
  shiftSunday,
  snapToNearestSunday,
} from '../utils/dates';

export default function SundayRollTab({
  classId,
  sundayDate,
  onChangeDate,
  currencySymbol,
  sheet,
  loading,
  saving,
  onSaveSheet,
  onQuickAddStudent,
}) {
  const [sessionMeta, setSessionMeta] = useState({
    lesson_title: '',
    memory_verse_ref: '',
    memory_verse_text: '',
    teacher_notes: '',
  });
  const [records, setRecords] = useState([]);
  const [dirty, setDirty] = useState(false);
  const [search, setSearch] = useState('');
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [mobileMetaOpen, setMobileMetaOpen] = useState(false);

  useEffect(() => {
    if (!sheet) return;
    setSessionMeta({
      lesson_title: sheet.session?.lesson_title || '',
      memory_verse_ref: sheet.session?.memory_verse_ref || '',
      memory_verse_text: sheet.session?.memory_verse_text || '',
      teacher_notes: sheet.session?.teacher_notes || '',
    });
    setRecords(
      (sheet.records || []).map((r) => ({
        ...r,
        offeringInput: r.offering_amount ? String(r.offering_amount) : '',
      }))
    );
    setDirty(false);
  }, [sheet]);

  const summary = useMemo(() => {
    return records.reduce(
      (acc, r) => {
        acc.totalStudents += 1;
        if (r.is_present) acc.presentCount += 1;
        if (r.said_verse) acc.versesCount += 1;
        const val = parseFloat(r.offeringInput);
        if (!Number.isNaN(val) && val > 0) {
          acc.totalOffering = Math.round((acc.totalOffering + val) * 100) / 100;
        }
        return acc;
      },
      { totalStudents: 0, presentCount: 0, versesCount: 0, totalOffering: 0 }
    );
  }, [records]);

  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return records;
    return records.filter(
      (r) =>
        r.full_name.toLowerCase().includes(q) ||
        (r.parent_name && r.parent_name.toLowerCase().includes(q))
    );
  }, [records, search]);

  const updateRecord = (studentId, patch) => {
    setRecords((prev) =>
      prev.map((r) => (r.student_id === studentId ? { ...r, ...patch } : r))
    );
    setDirty(true);
    setSaveSuccess(false);
  };

  const updateMeta = (field, value) => {
    setSessionMeta((prev) => ({ ...prev, [field]: value }));
    setDirty(true);
    setSaveSuccess(false);
  };

  const markAllPresent = (present) => {
    setRecords((prev) => prev.map((r) => ({ ...r, is_present: present })));
    setDirty(true);
    setSaveSuccess(false);
  };

  const markPresentVerses = () => {
    setRecords((prev) =>
      prev.map((r) => (r.is_present ? { ...r, said_verse: true } : r))
    );
    setDirty(true);
    setSaveSuccess(false);
  };

  const handleSave = async () => {
    const payloadRecords = records.map((r) => ({
      student_id: r.student_id,
      is_present: Boolean(r.is_present),
      said_verse: Boolean(r.said_verse),
      offering_amount: r.offeringInput === '' ? 0 : Math.max(0, Number(r.offeringInput) || 0),
      notes: r.notes || '',
    }));

    const ok = await onSaveSheet({
      classId,
      sundayDate,
      sessionMeta,
      records: payloadRecords,
    });
    if (ok) {
      setDirty(false);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    }
  };

  const handleDateChange = (newDate) => {
    if (!newDate) return;
    if (dirty && !window.confirm('You have unsaved changes for this Sunday. Switch date anyway?')) {
      return;
    }
    onChangeDate(newDate);
  };

  const dateIsSunday = isSundayDate(sundayDate);
  const attendancePct =
    summary.totalStudents > 0
      ? Math.round((summary.presentCount / summary.totalStudents) * 100)
      : 0;
  const versePctOfPresent =
    summary.presentCount > 0
      ? Math.round((summary.versesCount / summary.presentCount) * 100)
      : 0;

  return (
    <div className="stack-lg">
      {/* Sunday Date & Lesson Card */}
      <section className="card">
        <div className="sunday-toolbar">
          <div className="date-nav">
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => handleDateChange(shiftSunday(sundayDate, -1))}
              title="Previous Sunday"
            >
              <ChevronLeft size={16} />
              Prev Sunday
            </button>

            <button
              type="button"
              className="btn btn-sm"
              onClick={() => handleDateChange(shiftSunday(sundayDate, 1))}
              title="Next Sunday"
            >
              Next Sunday
              <ChevronRight size={16} />
            </button>

            <div className="date-display">
              <Calendar size={16} color="#2d6a4f" />
              <input
                type="date"
                aria-label="Sunday Date"
                value={sundayDate}
                onChange={(e) => handleDateChange(e.target.value)}
              />
              <span className={`sunday-badge ${dateIsSunday ? '' : 'warn'}`}>
                {dateIsSunday ? 'Sunday' : 'Not Sunday'}
              </span>
            </div>

            <button
              type="button"
              className="btn btn-sm"
              onClick={() => handleDateChange(getMostRecentSunday())}
            >
              This Sunday
            </button>

            {!dateIsSunday && (
              <button
                type="button"
                className="btn btn-sm btn-gold"
                onClick={() => handleDateChange(snapToNearestSunday(sundayDate))}
              >
                Snap to Sunday
              </button>
            )}
          </div>

          <div className="sunday-actions-right">
            <span style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--ink-muted)' }}>
              {formatDisplayDate(sundayDate)}
            </span>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleSave}
              disabled={saving || loading}
            >
              <Save size={16} />
              {saving ? 'Saving...' : 'Save Sunday Roll'}
            </button>
          </div>
        </div>

        <button
          type="button"
          className="btn btn-sm meta-toggle-btn"
          onClick={() => setMobileMetaOpen((o) => !o)}
        >
          <span>
            {sessionMeta.lesson_title || sessionMeta.memory_verse_ref
              ? `Lesson: ${sessionMeta.lesson_title || '—'} • Verse: ${sessionMeta.memory_verse_ref || '—'}`
              : 'Lesson Title & Memory Verse (Optional)'}
          </span>
          {mobileMetaOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>

        <div className={`meta-grid ${mobileMetaOpen ? '' : 'collapsed-mobile'}`}>
          <div className="field">
            <label htmlFor="lesson-title">Sunday Lesson Title</label>
            <input
              id="lesson-title"
              className="input"
              placeholder="e.g. The Good Shepherd"
              value={sessionMeta.lesson_title}
              onChange={(e) => updateMeta('lesson_title', e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="verse-ref">Memory Verse Reference</label>
            <input
              id="verse-ref"
              className="input"
              placeholder="e.g. John 10:11"
              value={sessionMeta.memory_verse_ref}
              onChange={(e) => updateMeta('memory_verse_ref', e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="teacher-notes">Class Notes (Optional)</label>
            <input
              id="teacher-notes"
              className="input"
              placeholder="Visitors, announcements, prayer requests..."
              value={sessionMeta.teacher_notes}
              onChange={(e) => updateMeta('teacher_notes', e.target.value)}
            />
          </div>
        </div>
      </section>

      {/* KPI Strip */}
      <section className="kpi-grid">
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Attendance</div>
            <div className="kpi-value">
              {summary.presentCount}{' '}
              <span style={{ fontSize: '0.95rem', color: 'var(--ink-muted)' }}>/ {summary.totalStudents}</span>
            </div>
            <div className="kpi-sub">{attendancePct}% present</div>
          </div>
          <div className="kpi-icon green">
            <Users size={18} />
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <div className="kpi-label">Said Verses</div>
            <div className="kpi-value">{summary.versesCount}</div>
            <div className="kpi-sub">{versePctOfPresent}% of present</div>
          </div>
          <div className="kpi-icon gold">
            <BookOpen size={18} />
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <div className="kpi-label">Total Offering</div>
            <div className="kpi-value">
              {currencySymbol}
              {summary.totalOffering.toFixed(2)}
            </div>
            <div className="kpi-sub">{sundayDate}</div>
          </div>
          <div className="kpi-icon green">
            <Coins size={18} />
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <div className="kpi-label">Status</div>
            <div className="kpi-value" style={{ fontSize: '1.08rem', marginTop: '0.35rem' }}>
              {saveSuccess ? 'Saved!' : dirty ? 'Unsaved' : sheet?.session?.id ? 'Saved' : 'Ready'}
            </div>
            <div className="kpi-sub">
              {dirty ? 'Tap Save' : 'Synced with MySQL'}
            </div>
          </div>
          <div className="kpi-icon slate">
            <Sparkles size={18} />
          </div>
        </div>
      </section>

      {/* Student Roll List */}
      <section className="card">
        <div className="roll-header-bar">
          <div className="search-box">
            <Search size={16} />
            <input
              className="input"
              placeholder="Search student or parent..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="quick-actions">
            <button type="button" className="btn btn-sm" onClick={() => markAllPresent(true)}>
              All Present
            </button>
            <button type="button" className="btn btn-sm" onClick={() => markAllPresent(false)}>
              Clear Roll
            </button>
            <button type="button" className="btn btn-sm btn-gold" onClick={markPresentVerses}>
              Present Verses
            </button>
            <button type="button" className="btn btn-sm btn-primary" onClick={onQuickAddStudent}>
              <Plus size={15} />
              Add Student
            </button>
          </div>
        </div>

        {loading ? (
          <div className="empty-state">Loading Sunday roll...</div>
        ) : records.length === 0 ? (
          <div className="empty-state">
            <Users size={34} />
            <h3>No students in this class yet</h3>
            <p>Add students to start marking Sunday attendance, offerings, and memory verses.</p>
            <button type="button" className="btn btn-primary" onClick={onQuickAddStudent}>
              <Plus size={16} />
              Add First Student
            </button>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="table-wrap desktop-table-only">
              <table className="roll-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Attendance</th>
                    <th>Offering ({currencySymbol})</th>
                    <th>Said Verse</th>
                    <th>Sunday Note</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRecords.map((rec) => (
                    <tr key={rec.student_id} className={rec.is_present ? 'row-present' : ''}>
                      <td>
                        <div className="student-name">{rec.full_name}</div>
                        <div className="student-meta">
                          {rec.age ? `Age ${rec.age}` : ''}
                          {rec.age && rec.parent_name ? ' • ' : ''}
                          {rec.parent_name ? `Parent: ${rec.parent_name}` : ''}
                        </div>
                      </td>

                      <td>
                        <button
                          type="button"
                          className={`toggle-pill ${rec.is_present ? 'present-on' : ''}`}
                          onClick={() =>
                            updateRecord(rec.student_id, { is_present: !rec.is_present })
                          }
                        >
                          {rec.is_present ? (
                            <>
                              <Check size={15} /> Present
                            </>
                          ) : (
                            <>
                              <X size={15} /> Absent
                            </>
                          )}
                        </button>
                      </td>

                      <td>
                        <div className="offering-cell">
                          <div className="currency-input-wrap">
                            <span className="currency-prefix">{currencySymbol}</span>
                            <input
                              type="number"
                              min="0"
                              step="0.5"
                              placeholder="0.00"
                              className="currency-input"
                              aria-label={`Offering for ${rec.full_name}`}
                              value={rec.offeringInput}
                              onChange={(e) =>
                                updateRecord(rec.student_id, {
                                  offeringInput: e.target.value,
                                })
                              }
                            />
                          </div>
                          {[10, 20, 50].map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              className="chip-btn"
                              title={`Set offering to ${currencySymbol}${preset}`}
                              onClick={() =>
                                updateRecord(rec.student_id, {
                                  offeringInput: String(preset),
                                  is_present: true,
                                })
                              }
                            >
                              {currencySymbol}
                              {preset}
                            </button>
                          ))}
                        </div>
                      </td>

                      <td>
                        <button
                          type="button"
                          className={`toggle-pill ${rec.said_verse ? 'verse-on' : ''}`}
                          onClick={() =>
                            updateRecord(rec.student_id, {
                              said_verse: !rec.said_verse,
                              is_present: !rec.said_verse ? true : rec.is_present,
                            })
                          }
                        >
                          <BookOpen size={15} />
                          {rec.said_verse ? 'Said Verse' : 'Not Said'}
                        </button>
                      </td>

                      <td>
                        <input
                          className="input"
                          style={{ minWidth: '160px', padding: '0.38rem 0.6rem' }}
                          placeholder="Optional note..."
                          value={rec.notes || ''}
                          onChange={(e) =>
                            updateRecord(rec.student_id, { notes: e.target.value })
                          }
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List */}
            <div className="mobile-cards-list">
              {filteredRecords.map((rec) => (
                <div
                  key={rec.student_id}
                  className={`mobile-student-card ${rec.is_present ? 'row-present' : ''}`}
                >
                  <div className="mobile-card-top">
                    <div>
                      <div className="student-name">{rec.full_name}</div>
                      <div className="student-meta">
                        {rec.age ? `Age ${rec.age}` : ''}
                        {rec.age && rec.parent_name ? ' • ' : ''}
                        {rec.parent_name ? rec.parent_name : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      className={`toggle-pill ${rec.is_present ? 'present-on' : ''}`}
                      onClick={() =>
                        updateRecord(rec.student_id, { is_present: !rec.is_present })
                      }
                    >
                      {rec.is_present ? (
                        <>
                          <Check size={16} /> Present
                        </>
                      ) : (
                        <>
                          <X size={16} /> Absent
                        </>
                      )}
                    </button>
                  </div>

                  <div className="mobile-card-controls">
                    <div>
                      <div className="mobile-card-label">Offering ({currencySymbol})</div>
                      <div className="offering-cell">
                        <div className="currency-input-wrap">
                          <span className="currency-prefix">{currencySymbol}</span>
                          <input
                            type="number"
                            inputMode="decimal"
                            min="0"
                            step="0.5"
                            placeholder="0.00"
                            className="currency-input"
                            aria-label={`Offering for ${rec.full_name}`}
                            value={rec.offeringInput}
                            onChange={(e) =>
                              updateRecord(rec.student_id, {
                                offeringInput: e.target.value,
                              })
                            }
                          />
                        </div>
                        {[10, 20, 50].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            className="chip-btn"
                            onClick={() =>
                              updateRecord(rec.student_id, {
                                offeringInput: String(preset),
                                is_present: true,
                              })
                            }
                          >
                            {currencySymbol}
                            {preset}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="mobile-card-label">Memory Verse</div>
                      <button
                        type="button"
                        style={{ width: '100%' }}
                        className={`toggle-pill ${rec.said_verse ? 'verse-on' : ''}`}
                        onClick={() =>
                          updateRecord(rec.student_id, {
                            said_verse: !rec.said_verse,
                            is_present: !rec.said_verse ? true : rec.is_present,
                          })
                        }
                      >
                        <BookOpen size={16} />
                        {rec.said_verse ? 'Said Verse' : 'Not Said'}
                      </button>
                    </div>
                  </div>

                  <input
                    className="input"
                    placeholder="Sunday note (optional)..."
                    value={rec.notes || ''}
                    onChange={(e) =>
                      updateRecord(rec.student_id, { notes: e.target.value })
                    }
                  />
                </div>
              ))}
            </div>
          </>
        )}

        <div className="save-bar">
          <div className={`save-status ${dirty ? 'dirty' : ''}`}>
            {saveSuccess
              ? 'Saved! Sunday attendance, offerings, and verses recorded in MySQL.'
              : dirty
              ? 'You have unsaved changes for this Sunday.'
              : 'Tip: Clicking a verse or offering preset automatically marks the student Present.'}
          </div>

          <button
            type="button"
            className="btn btn-primary"
            onClick={handleSave}
            disabled={saving || loading || records.length === 0}
          >
            <Save size={16} />
            {saving ? 'Saving...' : 'Save Sunday Roll'}
          </button>
        </div>
      </section>

      {/* Mobile Sticky Save Bar */}
      {records.length > 0 && (
        <div className="mobile-sticky-save">
          <div className="mobile-sticky-summary">
            <strong>
              {summary.presentCount}/{summary.totalStudents} Present • {summary.versesCount} Verses
            </strong>
            <span>
              Offering: {currencySymbol}
              {summary.totalOffering.toFixed(2)}
              {saveSuccess ? ' • Saved!' : dirty ? ' • Unsaved' : ''}
            </span>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleSave}
            disabled={saving || loading}
          >
            <Save size={16} />
            {saving ? 'Saving...' : 'Save Roll'}
          </button>
        </div>
      )}
    </div>
  );
}
