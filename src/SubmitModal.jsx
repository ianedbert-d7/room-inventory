import { useState } from 'react';
import { supabase } from './supabaseClient';

export default function SubmitModal({ room, currentUser, onClose, onSubmitSuccess }) {
  const [items, setItems] = useState(room.submission?.items || []);
  const [itemName, setItemName] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handlePhotoChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setPhotoFile(file);
      setPhotoPreview(URL.createObjectURL(file));
    }
  };

  const uploadPhotoToSupabase = async (file) => {
    const fileExt = file.name.split('.').pop() || 'jpg';
    const filePath = `${room.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from('inventory-photos')
      .upload(filePath, file);

    if (uploadError) throw uploadError;

    const { data } = supabase.storage
      .from('inventory-photos')
      .getPublicUrl(filePath);

    return data.publicUrl;
  };

  const handleAddItem = async () => {
    if (!itemName.trim()) return;

    setUploadingPhoto(true);
    try {
      let publicPhotoUrl = null;
      if (photoFile) {
        publicPhotoUrl = await uploadPhotoToSupabase(photoFile);
      }

      const newItem = {
        id: Date.now(),
        name: itemName.trim(),
        quantity: Number(quantity) || 1,
        photoName: photoFile ? photoFile.name : null,
        photoUrl: publicPhotoUrl,
      };

      setItems((prevItems) => [...prevItems, newItem]);
      setItemName('');
      setQuantity(1);
      setPhotoFile(null);
      setPhotoPreview(null);
    } catch (err) {
      alert(`Gagal mengunggah foto: ${err.message}`);
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRemoveItem = (id) => {
    setItems((prevItems) => prevItems.filter((item) => item.id !== id));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (items.length === 0) return;

    setSubmitting(true);
    try {
      await onSubmitSuccess(room.id, {
        items,
        submittedBy: currentUser.name,
        timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-card modal-wide">
        <div className="modal-header-row">
          <h3>Inventaris Ruangan: {room.name}</h3>
          <button onClick={onClose} className="btn-close">×</button>
        </div>

        {room.managerNotes && (
          <div className="rejection-alert">
            <strong>Catatan Penolakan Manajer Sebelumnya:</strong>
            <p>"{room.managerNotes}"</p>
          </div>
        )}

        <div className="item-builder-box">
          <div className="builder-row">
            <div className="form-group flex-2">
              <label>Nama Barang</label>
              <input
                type="text"
                placeholder="Contoh: Kursi Kantor, Proyektor"
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
              />
            </div>

            <div className="form-group flex-1">
              <label>Jumlah</label>
              <input
                type="number"
                min="1"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
              />
            </div>
          </div>

          <div className="builder-actions">
            <label className="btn-camera">
              📷 {photoFile ? 'Ambil Ulang Foto' : 'Ambil / Unggah Foto (Opsional)'}
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handlePhotoChange}
                hidden
              />
            </label>

            <button
              type="button"
              onClick={handleAddItem}
              disabled={!itemName.trim() || uploadingPhoto}
              className="btn-add-item"
            >
              {uploadingPhoto ? 'Mengunggah...' : '+ Tambah Barang'}
            </button>
          </div>

          {photoPreview && (
            <div className="photo-preview-strip">
              <img src={photoPreview} alt="Pratinjau" />
              <span>{photoFile?.name}</span>
            </div>
          )}
        </div>

        <div className="items-list-section">
          <h4>Daftar Barang ({items.length})</h4>

          {items.length === 0 ? (
            <p className="empty-list-hint">Belum ada barang ditambahkan. Gunakan formulir di atas untuk menambah barang.</p>
          ) : (
            <ul className="inventory-list">
              {items.map((item) => (
                <li key={item.id} className="inventory-list-item">
                  <div className="item-info">
                    {item.photoUrl ? (
                      <img src={item.photoUrl} alt={item.name} className="item-thumb" />
                    ) : (
                      <div className="item-thumb placeholder">Tanpa Foto</div>
                    )}
                    <div>
                      <strong>{item.name}</strong>
                      <span className="item-qty">Jumlah: {item.quantity}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleRemoveItem(item.id)}
                    className="btn-remove-item"
                  >
                    Hapus
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <form onSubmit={handleSubmit} className="modal-buttons">
          <button type="button" onClick={onClose} className="btn-secondary">
            Batal
          </button>
          <button
            type="submit"
            className="btn-primary"
            disabled={submitting || uploadingPhoto || items.length === 0}
          >
            {submitting ? 'Mengirim...' : `Kirim ${items.length} Barang ke Manajer`}
          </button>
        </form>
      </div>
    </div>
  );
}