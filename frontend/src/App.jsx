import { useCallback, useEffect, useRef, useState } from 'react';
import { ActiveAlertsPanel } from './components/ActiveAlertsPanel';
import { AuthScreen } from './components/AuthScreen';
import { CreateShipmentModal } from './components/CreateShipmentModal';
import { RoleManagementModal } from './components/RoleManagementModal';
import { ShipmentTable } from './components/ShipmentTable';
import { SummaryCards } from './components/SummaryCards';
import { TemperatureHistoryChart } from './components/TemperatureHistoryChart';
import {
  acknowledgeAlert,
  createShipment,
  deleteShipment,
  fetchAlerts,
  fetchBackendHealth,
  fetchCurrentUser,
  fetchShipmentReadings,
  fetchShipments,
  loginUser,
  recordShipmentReading,
  registerUser,
  resolveAlert,
  setUnauthorizedHandler,
  updateShipment,
  updateUserRole,
} from './services/api';
import { createDashboardSocket } from './services/socket';
import {
  clearStoredAuth,
  getStoredToken,
  getStoredUser,
  setStoredAuth,
} from './utils/authStorage';
import './App.css';

function upsertById(list, incoming, prepend = true) {
  if (!incoming || !incoming._id) return list;
  const exists = list.some((item) => item._id === incoming._id);
  if (exists) {
    return list.map((item) => (item._id === incoming._id ? incoming : item));
  }
  return prepend ? [incoming, ...list] : [...list, incoming];
}

function App() {
  const [healthStatus, setHealthStatus] = useState('loading');
  const [healthDetail, setHealthDetail] = useState(null);

  const [authStatus, setAuthStatus] = useState(() =>
    getStoredToken() ? 'verifying' : 'unauthenticated'
  );
  const [currentUser, setCurrentUser] = useState(() =>
    getStoredToken() ? getStoredUser() : null
  );
  const [authNotice, setAuthNotice] = useState('');
  const [sessionVerifyError, setSessionVerifyError] = useState('');

  const [socketStatus, setSocketStatus] = useState('connecting');
  const [socketError, setSocketError] = useState('');

  const [shipments, setShipments] = useState([]);
  const [shipmentsLoading, setShipmentsLoading] = useState(true);
  const [shipmentsError, setShipmentsError] = useState('');

  const [alerts, setAlerts] = useState([]);
  const [alertsLoading, setAlertsLoading] = useState(true);
  const [alertsError, setAlertsError] = useState('');
  const [busyAlertId, setBusyAlertId] = useState(null);
  const [alertActionError, setAlertActionError] = useState('');

  const [selectedShipmentId, setSelectedShipmentId] = useState(null);
  const selectedShipmentIdRef = useRef(null);

  const [readingsState, setReadingsState] = useState({
    shipmentId: null,
    items: [],
    error: '',
    errorForId: null,
  });

  const [submittingReading, setSubmittingReading] = useState(false);
  const [readingSubmitError, setReadingSubmitError] = useState('');
  const [lastSubmitFeedback, setLastSubmitFeedback] = useState(null);

  const [isShipmentModalOpen, setIsShipmentModalOpen] = useState(false);
  const [editingShipment, setEditingShipment] = useState(null);
  const [savingShipment, setSavingShipment] = useState(false);
  const [shipmentModalError, setShipmentModalError] = useState('');
  const [deletingShipmentId, setDeletingShipmentId] = useState(null);
  const [shipmentActionError, setShipmentActionError] = useState('');

  const [isRoleModalOpen, setIsRoleModalOpen] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);

  useEffect(() => {
    selectedShipmentIdRef.current = selectedShipmentId;
  }, [selectedShipmentId]);

  const resetDashboardState = useCallback(() => {
    setShipments([]);
    setShipmentsError('');
    setAlerts([]);
    setAlertsError('');
    setAlertActionError('');
    setShipmentActionError('');
    setSelectedShipmentId(null);
    setReadingsState({
      shipmentId: null,
      items: [],
      error: '',
      errorForId: null,
    });
    setLastSubmitFeedback(null);
    setIsShipmentModalOpen(false);
    setEditingShipment(null);
    setIsRoleModalOpen(false);
  }, []);

  // Register global 401 handler so invalid/expired tokens clear auth and redirect to login
  useEffect(() => {
    setUnauthorizedHandler((message) => {
      setCurrentUser(null);
      setAuthStatus('unauthenticated');
      setSessionVerifyError('');
      setAuthNotice(message || 'Your session expired. Please sign in again.');
      resetDashboardState();
    });
    return () => setUnauthorizedHandler(null);
  }, [resetDashboardState]);

  // Public health check runs across both login and dashboard views
  useEffect(() => {
    const controller = new AbortController();

    fetchBackendHealth(controller.signal)
      .then((res) => {
        setHealthDetail(res);
        setHealthStatus('connected');
      })
      .catch((error) => {
        if (error.name === 'AbortError') return;
        setHealthDetail(null);
        setHealthStatus('error');
      });

    return () => controller.abort();
  }, []);

  // Restore session from stored JWT via GET /api/auth/me
  useEffect(() => {
    if (authStatus !== 'verifying') {
      return undefined;
    }

    const controller = new AbortController();

    fetchCurrentUser(controller.signal)
      .then((res) => {
        const user = res.data;
        setStoredAuth(getStoredToken(), user);
        setCurrentUser(user);
        setSessionVerifyError('');
        setShipmentsLoading(true);
        setAlertsLoading(true);
        setAuthStatus('authenticated');
      })
      .catch((error) => {
        if (error.name === 'AbortError') return;
        if (getStoredToken()) {
          setSessionVerifyError(error.message || 'Unable to verify your session.');
        }
      });

    return () => controller.abort();
  }, [authStatus]);

  const refreshDashboard = useCallback(async (signal) => {
    fetchBackendHealth(signal)
      .then((res) => {
        setHealthDetail(res);
        setHealthStatus('connected');
      })
      .catch((error) => {
        if (error.name === 'AbortError') return;
        setHealthDetail(null);
        setHealthStatus('error');
      });

    fetchShipments(signal)
      .then((res) => {
        const list = res.data || [];
        setShipments(list);
        setShipmentsError('');
        setShipmentsLoading(false);
        setSelectedShipmentId((prev) => {
          if (prev && list.some((item) => item._id === prev)) {
            return prev;
          }
          return list[0]?._id || null;
        });
        setLastSyncedAt(new Date().toISOString());
      })
      .catch((error) => {
        if (error.name === 'AbortError') return;
        setShipmentsError(error.message || 'Failed to load shipments.');
        setShipmentsLoading(false);
      });

    fetchAlerts(undefined, signal)
      .then((res) => {
        setAlerts(res.data || []);
        setAlertsError('');
        setAlertsLoading(false);
      })
      .catch((error) => {
        if (error.name === 'AbortError') return;
        setAlertsError(error.message || 'Failed to load alerts.');
        setAlertsLoading(false);
      });
  }, []);

  // Load protected dashboard resources only once authenticated
  useEffect(() => {
    if (authStatus !== 'authenticated') {
      return undefined;
    }

    const controller = new AbortController();
    void refreshDashboard(controller.signal);
    return () => controller.abort();
  }, [authStatus, refreshDashboard]);

  // Connect Socket.IO only while authenticated, and clean up all listeners on logout/unmount
  useEffect(() => {
    if (authStatus !== 'authenticated') {
      return undefined;
    }

    const socket = createDashboardSocket();

    const handleConnect = () => {
      setSocketStatus('connected');
      setSocketError('');
    };

    const handleDisconnect = (reason) => {
      if (reason === 'io client disconnect') {
        setSocketStatus('disconnected');
        return;
      }
      setSocketStatus('reconnecting');
    };

    const handleConnectError = (error) => {
      setSocketStatus('error');
      setSocketError(
        error?.message
          ? `Real-time stream unreachable (${error.message}). Retrying...`
          : 'Real-time stream unreachable. Retrying...'
      );
    };

    const handleReconnectAttempt = () => {
      setSocketStatus('reconnecting');
    };

    const handleReconnect = () => {
      setSocketStatus('connected');
      setSocketError('');
      void refreshDashboard();
    };

    const handleTemperatureUpdate = (payload) => {
      if (!payload?.shipmentId) return;

      setShipments((prev) =>
        prev.map((item) =>
          item._id === payload.shipmentId
            ? { ...item, currentTemperature: payload.currentTemperature }
            : item
        )
      );

      if (
        payload.reading &&
        selectedShipmentIdRef.current === payload.shipmentId
      ) {
        setReadingsState((prev) => {
          if (prev.shipmentId !== payload.shipmentId) {
            return prev;
          }
          return {
            ...prev,
            items: upsertById(prev.items, payload.reading, true),
          };
        });
      }

      setLastSyncedAt(new Date().toISOString());
    };

    const handleAlertNew = (alertPayload) => {
      if (!alertPayload?._id) return;
      setAlerts((prev) => upsertById(prev, alertPayload, true));
      setLastSyncedAt(new Date().toISOString());
    };

    const handleAlertUpdate = (alertPayload) => {
      if (!alertPayload?._id) return;
      setAlerts((prev) => upsertById(prev, alertPayload, true));
      setLastSyncedAt(new Date().toISOString());
    };

    const handleShipmentUpdate = (payload) => {
      if (!payload?.action) return;

      if (payload.action === 'created' && payload.shipment) {
        setShipments((prev) => upsertById(prev, payload.shipment, true));
        setSelectedShipmentId((prev) => prev || payload.shipment._id);
      } else if (payload.action === 'updated' && payload.shipment) {
        setShipments((prev) => upsertById(prev, payload.shipment, false));
      } else if (payload.action === 'deleted' && payload.shipmentId) {
        setShipments((prev) =>
          prev.filter((item) => item._id !== payload.shipmentId)
        );
        setSelectedShipmentId((prev) =>
          prev === payload.shipmentId ? null : prev
        );
      }

      setLastSyncedAt(new Date().toISOString());
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('connect_error', handleConnectError);
    socket.on('temperature:update', handleTemperatureUpdate);
    socket.on('alert:new', handleAlertNew);
    socket.on('alert:update', handleAlertUpdate);
    socket.on('shipment:update', handleShipmentUpdate);

    socket.io.on('reconnect_attempt', handleReconnectAttempt);
    socket.io.on('reconnect', handleReconnect);

    socket.connect();

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('connect_error', handleConnectError);
      socket.off('temperature:update', handleTemperatureUpdate);
      socket.off('alert:new', handleAlertNew);
      socket.off('alert:update', handleAlertUpdate);
      socket.off('shipment:update', handleShipmentUpdate);

      socket.io.off('reconnect_attempt', handleReconnectAttempt);
      socket.io.off('reconnect', handleReconnect);

      socket.disconnect();
    };
  }, [authStatus, refreshDashboard]);

  // Fetch selected shipment reading history while authenticated
  useEffect(() => {
    if (authStatus !== 'authenticated' || !selectedShipmentId) {
      return undefined;
    }

    const controller = new AbortController();

    fetchShipmentReadings(selectedShipmentId, controller.signal)
      .then((res) => {
        setReadingsState({
          shipmentId: selectedShipmentId,
          items: res.data || [],
          error: '',
          errorForId: null,
        });
      })
      .catch((error) => {
        if (error.name === 'AbortError') return;
        setReadingsState({
          shipmentId: null,
          items: [],
          error: error.message || 'Failed to load temperature readings.',
          errorForId: selectedShipmentId,
        });
      });

    return () => controller.abort();
  }, [authStatus, selectedShipmentId]);

  async function handleLogin(credentials) {
    const res = await loginUser(credentials);
    setStoredAuth(res.token, res.data);
    setCurrentUser(res.data);
    setAuthNotice('');
    setSessionVerifyError('');
    setShipmentsLoading(true);
    setAlertsLoading(true);
    setSocketStatus('connecting');
    setAuthStatus('authenticated');
  }

  async function handleRegister(credentials) {
    const res = await registerUser(credentials);
    setStoredAuth(res.token, res.data);
    setCurrentUser(res.data);
    setAuthNotice('');
    setSessionVerifyError('');
    setShipmentsLoading(true);
    setAlertsLoading(true);
    setSocketStatus('connecting');
    setAuthStatus('authenticated');
  }

  function handleLogout() {
    clearStoredAuth();
    setCurrentUser(null);
    setAuthStatus('unauthenticated');
    setSessionVerifyError('');
    setAuthNotice('You have signed out cleanly.');
    resetDashboardState();
  }

  function handleManualRefresh() {
    setShipmentsLoading(true);
    setAlertsLoading(true);
    setAlertActionError('');
    setShipmentActionError('');
    void refreshDashboard();
  }

  function handleSelectShipment(shipmentId) {
    setSelectedShipmentId(shipmentId);
    setReadingSubmitError('');
    setLastSubmitFeedback(null);
  }

  async function handleAcknowledgeAlert(alertId) {
    setBusyAlertId(alertId);
    setAlertActionError('');
    try {
      const res = await acknowledgeAlert(alertId);
      if (res.data) {
        setAlerts((prev) => upsertById(prev, res.data, true));
      }
    } catch (error) {
      setAlertActionError(error.message || 'Failed to acknowledge alert.');
    } finally {
      setBusyAlertId(null);
    }
  }

  async function handleResolveAlert(alertId) {
    setBusyAlertId(alertId);
    setAlertActionError('');
    try {
      const res = await resolveAlert(alertId);
      if (res.data) {
        setAlerts((prev) => upsertById(prev, res.data, true));
      }
    } catch (error) {
      setAlertActionError(error.message || 'Failed to resolve alert.');
    } finally {
      setBusyAlertId(null);
    }
  }

  async function handleSubmitReading(shipmentId, payload) {
    setSubmittingReading(true);
    setReadingSubmitError('');
    setLastSubmitFeedback(null);

    try {
      const response = await recordShipmentReading(shipmentId, payload);
      setLastSubmitFeedback({
        isUnsafe: Boolean(response.alert?.isUnsafe),
        message:
          response.alert?.message || 'Simulated temperature reading recorded.',
      });

      const updatedReading = response.data?.reading;
      const updatedShipment = response.data?.shipment;

      if (updatedShipment) {
        setShipments((prev) =>
          prev.map((item) =>
            item._id === updatedShipment._id
              ? { ...item, currentTemperature: updatedShipment.currentTemperature }
              : item
          )
        );
      }

      if (updatedReading) {
        setReadingsState((prev) =>
          prev.shipmentId === shipmentId
            ? { ...prev, items: upsertById(prev.items, updatedReading, true) }
            : prev
        );
      }

      if (response.data?.alertRecord) {
        const resAlerts = await fetchAlerts();
        setAlerts(resAlerts.data || []);
      }

      setLastSyncedAt(new Date().toISOString());
      return true;
    } catch (error) {
      setReadingSubmitError(error.message || 'Failed to record temperature reading.');
      return false;
    } finally {
      setSubmittingReading(false);
    }
  }

  async function handleSaveShipment(payload, editingId) {
    setSavingShipment(true);
    setShipmentModalError('');

    try {
      if (editingId) {
        const res = await updateShipment(editingId, payload);
        if (res.data) {
          setShipments((prev) => upsertById(prev, res.data, false));
        }
      } else {
        const res = await createShipment(payload);
        if (res.data) {
          setShipments((prev) => upsertById(prev, res.data, true));
          setSelectedShipmentId(res.data._id);
        }
      }
      setLastSyncedAt(new Date().toISOString());
      return true;
    } catch (error) {
      setShipmentModalError(
        error.message || (editingId ? 'Failed to update shipment.' : 'Failed to create shipment.')
      );
      return false;
    } finally {
      setSavingShipment(false);
    }
  }

  async function handleDeleteShipment(shipmentId) {
    setDeletingShipmentId(shipmentId);
    setShipmentActionError('');
    try {
      await deleteShipment(shipmentId);
      setShipments((prev) => {
        const remaining = prev.filter((item) => item._id !== shipmentId);
        if (selectedShipmentId === shipmentId) {
          setSelectedShipmentId(remaining[0]?._id || null);
        }
        return remaining;
      });
      setLastSyncedAt(new Date().toISOString());
    } catch (error) {
      setShipmentActionError(error.message || 'Failed to delete shipment.');
    } finally {
      setDeletingShipmentId(null);
    }
  }

  async function handleUpdateUserRole(targetUserId, nextRole) {
    const res = await updateUserRole(targetUserId, nextRole);
    const updatedUser = res.data;
    if (updatedUser && updatedUser._id === currentUser?._id) {
      setStoredAuth(getStoredToken(), updatedUser);
      setCurrentUser(updatedUser);
    }
    return updatedUser;
  }

  if (authStatus === 'verifying') {
    return (
      <div className="dashboard-shell">
        <header className="topbar">
          <div className="brand-block">
            <div className="brand-badge">CC</div>
            <div>
              <h1>ColdChain Guardian</h1>
              <p className="topbar-subtitle">
                Pharmaceutical Cold-Chain Monitoring &amp; Excursion Operations
              </p>
            </div>
          </div>
        </header>

        <main className="auth-main">
          <section className="auth-card">
            <h2 className="auth-title">Restoring Session</h2>
            {!sessionVerifyError ? (
              <p className="auth-subtitle">
                Verifying your authentication token with the backend...
              </p>
            ) : (
              <>
                <div className="banner-error" role="alert">
                  {sessionVerifyError}
                </div>
                <div className="modal-actions">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={handleLogout}
                  >
                    Sign Out
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => {
                      setSessionVerifyError('');
                      setAuthStatus('unauthenticated');
                      setTimeout(() => setAuthStatus('verifying'), 0);
                    }}
                  >
                    Retry
                  </button>
                </div>
              </>
            )}
          </section>
        </main>
      </div>
    );
  }

  if (authStatus !== 'authenticated' || !currentUser) {
    return (
      <AuthScreen
        healthStatus={healthStatus}
        healthDetail={healthDetail}
        notice={authNotice}
        onLogin={handleLogin}
        onRegister={handleRegister}
      />
    );
  }

  const isAdmin = currentUser.role === 'ADMIN';
  const canOperate = isAdmin || currentUser.role === 'OPERATOR';

  const selectedShipment =
    shipments.find((item) => item._id === selectedShipmentId) || null;

  const isReadingsLoading = Boolean(
    selectedShipmentId &&
      readingsState.shipmentId !== selectedShipmentId &&
      readingsState.errorForId !== selectedShipmentId
  );

  const activeReadings =
    selectedShipmentId && readingsState.shipmentId === selectedShipmentId
      ? readingsState.items
      : [];

  const readingsError =
    selectedShipmentId && readingsState.errorForId === selectedShipmentId
      ? readingsState.error
      : '';

  return (
    <div className="dashboard-shell">
      <header className="topbar">
        <div className="brand-block">
          <div className="brand-badge">CC</div>
          <div>
            <h1>ColdChain Guardian</h1>
            <p className="topbar-subtitle">
              Pharmaceutical Cold-Chain Monitoring &amp; Excursion Operations
            </p>
          </div>
        </div>

        <div className="topbar-actions">
          <div className={`health-pill health-${healthStatus}`}>
            <span className="health-dot" />
            <span>
              {healthStatus === 'loading' && 'API Checking...'}
              {healthStatus === 'connected' &&
                `API Connected${healthDetail?.environment ? ` (${healthDetail.environment})` : ''}`}
              {healthStatus === 'error' && 'API Disconnected'}
            </span>
          </div>

          <div className={`health-pill stream-${socketStatus}`}>
            <span className="health-dot" />
            <span>
              {socketStatus === 'connected' && 'Live Stream On'}
              {(socketStatus === 'connecting' || socketStatus === 'reconnecting') &&
                'Stream Reconnecting...'}
              {(socketStatus === 'error' || socketStatus === 'disconnected') &&
                'Stream Offline'}
            </span>
          </div>

          {lastSyncedAt && (
            <span className="sync-time">
              Synced {new Date(lastSyncedAt).toLocaleTimeString()}
            </span>
          )}

          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleManualRefresh}
            disabled={shipmentsLoading && alertsLoading}
          >
            Refresh
          </button>

          <div className="user-chip">
            <span className="user-name">{currentUser.name}</span>
            <span className={`role-pill role-${currentUser.role.toLowerCase()}`}>
              {currentUser.role}
            </span>
          </div>

          {isAdmin && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setIsRoleModalOpen(true)}
            >
              Manage Roles
            </button>
          )}

          <button
            type="button"
            className="btn btn-outline-light"
            onClick={handleLogout}
          >
            Sign Out
          </button>
        </div>
      </header>

      <main className="dashboard-main">
        {!canOperate && (
          <div className="banner-info" role="status">
            Signed in as <strong>VIEWER</strong> (read-only). Creating shipments,
            recording readings, and managing alerts require <strong>OPERATOR</strong> or{' '}
            <strong>ADMIN</strong> permissions.
          </div>
        )}

        {socketError && (
          <div className="banner-warning" role="status">
            {socketError}
          </div>
        )}

        {(alertActionError || shipmentActionError) && (
          <div className="banner-error" role="alert">
            {alertActionError || shipmentActionError}
          </div>
        )}

        <SummaryCards
          shipments={shipments}
          alerts={alerts}
          loading={shipmentsLoading || alertsLoading}
        />

        <div className="workspace-grid">
          <div className="workspace-primary">
            <ShipmentTable
              shipments={shipments}
              selectedShipmentId={selectedShipmentId}
              onSelectShipment={handleSelectShipment}
              onOpenCreateModal={() => {
                setEditingShipment(null);
                setShipmentModalError('');
                setIsShipmentModalOpen(true);
              }}
              onEditShipment={(shipment) => {
                setEditingShipment(shipment);
                setShipmentModalError('');
                setIsShipmentModalOpen(true);
              }}
              onDeleteShipment={handleDeleteShipment}
              deletingShipmentId={deletingShipmentId}
              canOperate={canOperate}
              isAdmin={isAdmin}
              loading={shipmentsLoading}
              error={shipmentsError}
              onRetry={handleManualRefresh}
            />

            <TemperatureHistoryChart
              shipment={selectedShipment}
              readings={activeReadings}
              loading={isReadingsLoading}
              error={readingsError}
              canOperate={canOperate}
              onSubmitReading={handleSubmitReading}
              submittingReading={submittingReading}
              submitError={readingSubmitError}
              lastSubmitFeedback={lastSubmitFeedback}
            />
          </div>

          <ActiveAlertsPanel
            alerts={alerts}
            loading={alertsLoading}
            error={alertsError}
            busyAlertId={busyAlertId}
            canOperate={canOperate}
            onAcknowledge={handleAcknowledgeAlert}
            onResolve={handleResolveAlert}
            onSelectShipment={handleSelectShipment}
            onRetry={handleManualRefresh}
          />
        </div>
      </main>

      {canOperate && (
        <CreateShipmentModal
          key={editingShipment?._id || (isShipmentModalOpen ? 'create' : 'closed')}
          isOpen={isShipmentModalOpen}
          initialShipment={editingShipment}
          onClose={() => {
            setIsShipmentModalOpen(false);
            setEditingShipment(null);
          }}
          onSubmit={handleSaveShipment}
          submitting={savingShipment}
          apiError={shipmentModalError}
        />
      )}

      {isAdmin && (
        <RoleManagementModal
          isOpen={isRoleModalOpen}
          onClose={() => setIsRoleModalOpen(false)}
          currentUser={currentUser}
          onUpdateRole={handleUpdateUserRole}
        />
      )}
    </div>
  );
}

export default App;
