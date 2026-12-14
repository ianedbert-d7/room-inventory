import { useState } from 'react';

export default function ReviewModal({ room, onClose, onReviewAction }) {
  const [rejectionNote, setRejectionNote] = useState('');
  const [isDeclining, setIsDeclining] = useState(false);
  const [processing, setProcessing] = useState(false);

  const submission = room.submission || { items: [], submittedBy: 'Tidak diketahui' };

  const handleApprove = () => {
    setProcessing(true);
    setTimeout(() => {
      onReviewAction(room.id, 'green', '');
      setProcessing(false);
      onClose();
    }, 400);
  };

  const handleDeclineSubmit = (e) => {
    e.preventDefault();
    if (!rejectionNote.trim()) return;

    setProcessing(true);
    setTimeout(() => {
      onReviewAction(room.id, 'red', rejectionNote.trim());
      setProcessing(false);
      onClose();
    }, 400);
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-card modal-wide">
        <div className="modal-header-row">
          <h3>Review Laporan: {room.name}</h3>
          <button onClick={onClose} className="btn-close">×</button>
        </div>

        <div className="submission-meta">
          <span>Dilaporkan oleh: <strong>{submission.submittedBy}</strong></span>
          {submission.timestamp && <span className="timestamp">Waktu: {submission.timestamp}</span>}
        </div>

        {/* Inspected Items List */}
        <div className="review-section">
          <h4>List item ({submission.items?.length || 0})</h4>
          
          {!submission.items || submission.items.length === 0 ? (
            <p className="empty-list-hint">Tidak ada barang dalam laporan ini.</p>
          ) : (
            <ul className="inventory-list">
              {submission.items.map((item) => (
                <li key={item.id} className="inventory-list-item">
                  <div className="item-info">
                    {item.photoUrl ? (
                      <a href={item.photoUrl} target="_blank" rel="noreferrer" title="Klik untuk melihat foto">
                        <img src={item.photoUrl} alt={item.name} className="item-thumb clickable" />
                      </a>
                    ) : (
                      <div className="item-thumb placeholder">Tanpa Foto</div>
                    )}
                    <div>
                      <strong>{item.name}</strong>
                      <span className="item-qty">Jumlah: {item.quantity}</span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Decline Note Input View */}
        {isDeclining ? (
          <form onSubmit={handleDeclineSubmit} className="decline-form">
            <div className="form-group">
              <label>Alasan Ditolak / Catatan untuk Staff <span className="required">*</span></label>
              <textarea
                rows="3"
                placeholder="Jelaskan apa yang kurang atau salah (misal: foto buram, jumlah barang tidak sesuai)..."
                value={rejectionNote}
                onChange={(e) => setRejectionNote(e.target.value)}
                required
              />
            </div>
            <div className="modal-buttons">
              <button type="button" onClick={() => setIsDeclining(false)} className="btn-secondary">
                Kembali
              </button>
              <button type="submit" className="btn-danger" disabled={processing || !rejectionNote.trim()}>
                {processing ? 'Memproses...' : 'Konfirmasi Penolakan (Ubah ke Merah)'}
              </button>
            </div>
          </form>
        ) : (
          <div className="modal-buttons review-actions">
            <button type="button" onClick={onClose} className="btn-secondary">
              Tutup
            </button>
            <div className="approval-buttons">
              <button
                type="button"
                onClick={() => setIsDeclining(true)}
                className="btn-decline-toggle"
                disabled={processing}
              >
                Tolak ❌
              </button>
              <button
                type="button"
                onClick={handleApprove}
                className="btn-approve"
                disabled={processing}
              >
                {processing ? 'Memproses...' : 'Setujui & Selesai (Hijau) ✔️'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}