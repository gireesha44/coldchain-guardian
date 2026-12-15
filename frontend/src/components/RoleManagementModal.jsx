import { useState } from 'react';

export function RoleManagementModal({
  isOpen,
  onClose,
  currentUser,
  onUpdateRole,
}) {
  const [userId, setUserId] = useState('');
  const [role, setRole] = useState('OPERATOR');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  if (!isOpen) {
    return null;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    const trimmedId = userId.trim();
    if (!trimmedId) {
      setErrorMessage('Enter the target user MongoDB ID.');
      return;
    }

    setSubmitting(true);
    try {
      const updatedUser = await onUpdateRole(trimmedId, role);
      setSuccessMessage(
        `Updated ${updatedUser.name} (${updatedUser.email}) to ${updatedUser.role}.`
      );
      setUserId('');
    } catch (error) {
      setErrorMessage(error.message || 'Failed to update user role.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="role-modal-title"
    >
      <div className="modal-card">
        <div className="modal-header">
          <h2 id="role-modal-title">Admin Role Management</h2>
          <button
            type="button"
            className="btn-icon-close"
            onClick={onClose}
            aria-label="Close modal"
          >
            ×
          </button>
        </div>

        <p className="panel-subtitle role-modal-note">
          Promote or update a registered user&apos;s role via{' '}
          <code>PATCH /api/auth/users/:id/role</code>. Your Admin ID:{' '}
          <code className="mono-id">{currentUser?._id}</code>
        </p>

        <form className="modal-form" onSubmit={handleSubmit}>
          <div className="form-grid">
            <label>
              <span>Target User ID</span>
              <input
                type="text"
                placeholder="Paste user _id (24-char ObjectId)"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
              />
            </label>

            <label>
              <span>Assigned Role</span>
              <select value={role} onChange={(e) => setRole(e.target.value)}>
                <option value="VIEWER">VIEWER (Read-Only)</option>
                <option value="OPERATOR">OPERATOR (Operations)</option>
                <option value="ADMIN">ADMIN (Full Access)</option>
              </select>
            </label>
          </div>

          {errorMessage && (
            <p className="inline-error" role="alert">
              {errorMessage}
            </p>
          )}

          {successMessage && (
            <p className="inline-feedback feedback-safe" role="status">
              {successMessage}
            </p>
          )}

          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Close
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Updating...' : 'Update Role'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
