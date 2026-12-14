import { useState, useEffect } from 'react';
import { supabase } from './supabaseClient';
import FloorMap from './FloorMap';
import SubmitModal from './SubmitModal';
import ReviewModal from './ReviewModal';
import './index.css';

const normalizeRoom = (row) => ({
  id: row.id,
  name: row.name,
  category: row.category || 'Umum',
  status: row.status,
  managerNotes: row.manager_notes || '',
  submission: row.submission || null,
});

export default function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [pinInput, setPinInput] = useState('');
  const [error, setError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const [rooms, setRooms] = useState([]);
  const [loadingData, setLoadingData] = useState(true);
  const [selectedRoom, setSelectedRoom] = useState(null);

  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);

  const [popupMessage, setPopupMessage] = useState(null);
  const [confirmModal, setConfirmModal] = useState(null);

  const [activityLog, setActivityLog] = useState([]);
  const [showLogTab, setShowLogTab] = useState(false);

  useEffect(() => {
    const savedUser = localStorage.getItem('inventory_user');
    if (savedUser) {
      setCurrentUser(JSON.parse(savedUser));
    }
  }, []);

  const fetchSupabaseData = async () => {
    setLoadingData(true);
    try {
      const [{ data: roomsData, error: roomsError }, { data: logsData, error: logsError }] =
        await Promise.all([
          supabase.from('rooms').select('*').order('id', { ascending: true }),
          supabase.from('activity_logs').select('*').order('id', { ascending: false }),
        ]);
      const sortedRooms = (roomsData || [])
        .map(normalizeRoom)
        .sort((a, b) => a.name.localeCompare(b.name, 'id', { numeric: true }));

      setRooms(sortedRooms);
      if (roomsError) throw roomsError;
      if (logsError) throw logsError;
        
      setRooms((roomsData || []).map(normalizeRoom));
      setActivityLog(logsData || []);
    } catch (err) {
      setPopupMessage(`Gagal memuat data dari Supabase: ${err.message}`);
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    fetchSupabaseData();
  }, []);

  const handleNumberClick = (num) => {
    if (pinInput.length < 4) {
      setPinInput((prev) => prev + num);
      setError('');
    }
  };

  const handleClear = () => {
    setPinInput('');
    setError('');
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    if (pinInput.length !== 4 || loggingIn) return;

    setLoggingIn(true);
    setError('');

    try {
      const { data: foundUser, error: loginError } = await supabase
        .from('users')
        .select('*')
        .eq('pin', pinInput)
        .maybeSingle();

      if (loginError) throw loginError;

      if (foundUser) {
        setCurrentUser(foundUser);
        localStorage.setItem('inventory_user', JSON.stringify(foundUser));
        setPinInput('');
      } else {
        setError('PIN tidak terdaftar. Silakan periksa kembali PIN Anda.');
        setPinInput('');
      }
    } catch (err) {
      setError(`Gagal memverifikasi PIN: ${err.message}`);
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    localStorage.removeItem('inventory_user');
    setShowLogTab(false);
  };

  const getStatusIndonesian = (status) => {
    if (status === 'red') return 'MERAH';
    if (status === 'yellow') return 'KUNING';
    if (status === 'green') return 'HIJAU';
    return status.toUpperCase();
  };

  const handleRoomClick = (room) => {
    setSelectedRoom(room);

    if (currentUser.role === 'staff') {
      if (room.status === 'red') {
        setIsSubmitModalOpen(true);
      } else {
        setPopupMessage(`Ruangan ini berstatus ${getStatusIndonesian(room.status)}. Staf hanya dapat mengisi laporan untuk ruangan MERAH.`);
      }
    } else if (currentUser.role === 'manager') {
      if (room.status === 'yellow') {
        setIsReviewModalOpen(true);
      } else if (room.status === 'green') {
        setConfirmModal({
          title: 'Buka Kembali Ruangan',
          text: `Ruangan ${room.name} sudah disetujui (Hijau). Apakah Anda ingin membukanya kembali untuk peninjauan atau perubahan?`,
          onConfirm: () => {
            setConfirmModal(null);
            setIsReviewModalOpen(true);
          },
        });
      } else {
        setPopupMessage(`Ruangan ini berstatus MERAH. Tunggu staf mengirimkan laporan.`);
      }
    }
  };

  const handleStaffSubmission = async (roomId, submissionData) => {
    const room = rooms.find((r) => r.id === roomId);

    const { error: updateError } = await supabase
      .from('rooms')
      .update({
        status: 'yellow',
        manager_notes: '',
        submission: submissionData,
      })
      .eq('id', roomId);

    if (updateError) {
      setPopupMessage(`Gagal menyimpan laporan: ${updateError.message}`);
      return;
    }

    const logText = `${submissionData.submittedBy} mengirim laporan inventaris untuk ${room.name} (${submissionData.items.length} barang).`;
    const { data: insertedLog } = await supabase
      .from('activity_logs')
      .insert([{ text: logText, time: submissionData.timestamp, role: 'staff' }])
      .select()
      .single();

    setRooms((prevRooms) =>
      prevRooms.map((r) =>
        r.id === roomId
          ? { ...r, status: 'yellow', managerNotes: '', submission: submissionData }
          : r
      )
    );

    if (insertedLog) {
      setActivityLog((prev) => [insertedLog, ...prev]);
    }
    setSelectedRoom(null);
  };

  const handleManagerReview = async (roomId, newStatus, notes) => {
    const room = rooms.find((r) => r.id === roomId);
    const timeNow = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    const nextNotes = newStatus === 'red' ? notes : '';

    const { error: updateError } = await supabase
      .from('rooms')
      .update({
        status: newStatus,
        manager_notes: nextNotes,
      })
      .eq('id', roomId);

    if (updateError) {
      setPopupMessage(`Gagal memperbarui status ruangan: ${updateError.message}`);
      return;
    }

    const logText =
      newStatus === 'green'
        ? `${currentUser.name} MENYETUJUI inventaris untuk ${room.name}.`
        : `${currentUser.name} MENOLAK inventaris untuk ${room.name}. Catatan: "${notes}"`;

    const { data: insertedLog } = await supabase
      .from('activity_logs')
      .insert([{ text: logText, time: timeNow, role: 'manager' }])
      .select()
      .single();

    setRooms((prevRooms) =>
      prevRooms.map((r) =>
        r.id === roomId
          ? { ...r, status: newStatus, managerNotes: nextNotes }
          : r
      )
    );

    if (insertedLog) {
      setActivityLog((prev) => [insertedLog, ...prev]);
    }
    setSelectedRoom(null);
  };

  if (!currentUser) {
    return (
      <div className="login-container">
        <div className="login-card">
          <h2>Login Inventaris Ruangan</h2>
          <p className="subtitle">Masukkan 4-digit PIN Anda</p>

          <div className="pin-display">
            {[0, 1, 2, 3].map((index) => (
              <span
                key={index}
                className={`pin-dot ${pinInput.length > index ? 'filled' : ''}`}
              />
            ))}
          </div>

          {error && <p className="error-text">{error}</p>}

          <div className="keypad">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => handleNumberClick(num.toString())}
                disabled={loggingIn}
              >
                {num}
              </button>
            ))}
            <button type="button" className="btn-clear" onClick={handleClear} disabled={loggingIn}>
              Hapus
            </button>
            <button type="button" onClick={() => handleNumberClick('0')} disabled={loggingIn}>
              0
            </button>
            <button
              type="button"
              className="btn-enter"
              onClick={handleLogin}
              disabled={pinInput.length !== 4 || loggingIn}
            >
              {loggingIn ? '...' : 'Masuk'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="app-container">
      <header className="top-bar">
        <div>
          <h1>Inventaris Fasilitas</h1>
          <span className={`role-badge ${currentUser.role}`}>
            {currentUser.role === 'staff' ? 'STAF' : 'MANAJER'}
          </span>
        </div>
        <div className="user-controls">
          <button
            onClick={() => setShowLogTab(!showLogTab)}
            className={`btn-log-toggle ${showLogTab ? 'active' : ''}`}
          >
            📋 Riwayat Aktivitas ({activityLog.length})
          </button>
          <span>Masuk sebagai <strong>{currentUser.name}</strong></span>
          <button onClick={handleLogout} className="btn-logout">Keluar</button>
        </div>
      </header>

      <main className="dashboard-main">
        {loadingData ? (
          <div className="map-wrapper">
            <p className="map-hint">Memuat data ruangan dari Supabase...</p>
          </div>
        ) : showLogTab ? (
          <div className="activity-log-card">
            <h2>Riwayat Aktivitas Sistem</h2>
            <p className="map-hint">Catatan lengkap seluruh laporan staf dan tinjauan manajer.</p>
            <ul className="log-list">
              {activityLog.map((log) => (
                <li key={log.id} className={`log-item role-${log.role}`}>
                  <div className="log-content">
                    <span className="log-text">{log.text}</span>
                    <span className="log-time">{log.time}</span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <FloorMap
            rooms={rooms}
            onRoomClick={handleRoomClick}
            userRole={currentUser.role}
          />
        )}
      </main>

      {isSubmitModalOpen && selectedRoom && (
        <SubmitModal
          room={selectedRoom}
          currentUser={currentUser}
          onClose={() => setIsSubmitModalOpen(false)}
          onSubmitSuccess={handleStaffSubmission}
        />
      )}

      {isReviewModalOpen && selectedRoom && (
        <ReviewModal
          room={selectedRoom}
          onClose={() => setIsReviewModalOpen(false)}
          onReviewAction={handleManagerReview}
        />
      )}

      {popupMessage && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: '400px', textAlign: 'center' }}>
            <h3 style={{ marginBottom: '12px' }}>Perhatian</h3>
            <p style={{ color: '#475569', marginBottom: '24px', lineHeight: '1.5' }}>{popupMessage}</p>
            <button
              onClick={() => setPopupMessage(null)}
              className="btn-primary"
              style={{ width: '100%' }}
            >
              OK
            </button>
          </div>
        </div>
      )}

      {confirmModal && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: '420px' }}>
            <h3 style={{ marginBottom: '12px' }}>{confirmModal.title}</h3>
            <p style={{ color: '#475569', marginBottom: '24px', lineHeight: '1.5' }}>{confirmModal.text}</p>
            <div className="modal-buttons" style={{ justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                className="btn-secondary"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={confirmModal.onConfirm}
                className="btn-primary"
              >
                Ya, Buka
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}