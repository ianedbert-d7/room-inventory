import { useState } from 'react';

export default function FloorMap({ rooms, onRoomClick, userRole }) {
  // Get unique categories from the rooms list (e.g., 'Koridor N', 'Koridor S', 'Area Umum')
  const categories = ['Semua', ...new Set(rooms.map((r) => r.category || 'Umum'))];
  const [activeCategory, setActiveCategory] = useState('Semua');

  const getStatusText = (status) => {
    if (status === 'red') return 'Perlu Input';
    if (status === 'yellow') return 'Menunggu Review';
    if (status === 'green') return 'Selesai';
    return status;
  };

  // Filter rooms based on selected tab
  const filteredRooms =
    activeCategory === 'Semua'
      ? rooms
      : rooms.filter((room) => (room.category || 'Umum') === activeCategory);

  // Group rooms by category when viewing "Semua" so each corridor is clearly separated
  const groupedRooms = filteredRooms.reduce((acc, room) => {
    const cat = room.category || 'Umum';
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(room);
    return acc;
  }, {});

  return (
    <div className="map-wrapper">
      <div className="map-header">
        <div>
          <h2>Denah Ruangan</h2>
          <p className="map-hint">
            {userRole === 'staff'
              ? 'Pilih koridor, lalu klik ruangan MERAH untuk melapor.'
              : 'Pilih koridor, lalu klik ruangan KUNING untuk meninjau.'}
          </p>
        </div>

        {/* Status Legend */}
        <div className="legend">
          <span className="legend-item"><i className="dot red" /> Perlu Input</span>
          <span className="legend-item"><i className="dot yellow" /> Menunggu Review</span>
          <span className="legend-item"><i className="dot green" /> Selesai</span>
        </div>
      </div>

      {/* Category / Corridor Tabs */}
      <div className="category-tabs">
        {categories.map((cat) => {
          const catRooms = cat === 'Semua' ? rooms : rooms.filter((r) => (r.category || 'Umum') === cat);
          const redCount = catRooms.filter((r) => r.status === 'red').length;
          const yellowCount = catRooms.filter((r) => r.status === 'yellow').length;

          return (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              className={`category-tab ${activeCategory === cat ? 'active' : ''}`}
            >
              <span>{cat}</span>
              {redCount > 0 && <span className="tab-badge red">{redCount}</span>}
              {yellowCount > 0 && <span className="tab-badge yellow">{yellowCount}</span>}
            </button>
          );
        })}
      </div>

      {/* Grouped Corridor Sections */}
      <div className="corridor-sections">
        {Object.entries(groupedRooms).map(([categoryName, categoryRooms]) => (
          <div key={categoryName} className="corridor-block">
            <div className="corridor-title-bar">
              <span>{categoryName.toUpperCase()}</span>
              <span className="corridor-count">{categoryRooms.length} Ruangan</span>
            </div>

            <div className="responsive-room-grid">
              {categoryRooms.map((room) => (
                <div
                  key={room.id}
                  onClick={() => onRoomClick(room)}
                  className={`room-box status-${room.status}`}
                >
                  <div className="room-top">
                    <span className="room-name">{room.name}</span>
                    {room.status === 'red' && room.managerNotes && (
                      <span className="note-badge" title={room.managerNotes}>
                        ! Notes Pak Fer
                      </span>
                    )}
                  </div>

                  <span className="room-status-label">{getStatusText(room.status)}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}