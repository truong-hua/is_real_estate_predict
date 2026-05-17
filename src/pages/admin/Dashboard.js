import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router';
import {
  Chart as ChartJS,
  CategoryScale, LinearScale, BarElement, LineElement, PointElement,
  ArcElement, Title, Tooltip, Legend, Filler,
} from 'chart.js';
import { Bar, Line, Doughnut } from 'react-chartjs-2';
import axios from 'axios';

ChartJS.register(CategoryScale, LinearScale, BarElement, LineElement, PointElement, ArcElement, Title, Tooltip, Legend, Filler);

const ES_URL = process.env.REACT_APP_ES_SEARCH_URL;
const ES_AUTH = { username: 'elastic', password: 'elasticpw' };

const CHART_PALETTE = [
  'rgba(26, 86, 219, 0.85)',
  'rgba(14, 159, 110, 0.85)',
  'rgba(255, 90, 31, 0.85)',
  'rgba(124, 58, 237, 0.85)',
  'rgba(236, 72, 153, 0.85)',
  'rgba(20, 184, 166, 0.85)',
  'rgba(245, 158, 11, 0.85)',
  'rgba(239, 68, 68, 0.85)',
  'rgba(99, 102, 241, 0.85)',
  'rgba(16, 185, 129, 0.85)',
  'rgba(251, 146, 60, 0.85)',
  'rgba(167, 139, 250, 0.85)',
];

const MOCK_LOGS = [
  { id: 'm1', searchedAt: '2026-05-16T08:12:00.000Z', province: 'Hồ Chí Minh', streetName: 'Nguyễn Huệ', propertyType: 'Residential', lotSize: 75, bedrooms: 3, yearBuilt: 2018, result: { minPrice: 9200000000, maxPrice: 13500000000, count: 4 }, isMock: true },
  { id: 'm2', searchedAt: '2026-05-15T10:45:00.000Z', province: 'Hà Nội', streetName: 'Hoàn Kiếm', propertyType: 'Townhouse', lotSize: 60, bedrooms: 4, yearBuilt: 2020, result: { minPrice: 7800000000, maxPrice: 11000000000, count: 3 }, isMock: true },
  { id: 'm3', searchedAt: '2026-05-14T14:20:00.000Z', province: 'Đà Nẵng', streetName: 'Bạch Đằng', propertyType: 'Land', lotSize: 120, bedrooms: null, yearBuilt: null, result: { minPrice: 3500000000, maxPrice: 5200000000, count: 4 }, isMock: true },
  { id: 'm4', searchedAt: '2026-05-13T09:05:00.000Z', province: 'Hồ Chí Minh', streetName: 'Lê Lợi', propertyType: 'Commercial', lotSize: 200, bedrooms: null, yearBuilt: 2010, result: { minPrice: 22000000000, maxPrice: 35000000000, count: 2 }, isMock: true },
  { id: 'm5', searchedAt: '2026-05-12T08:33:00.000Z', province: 'Bình Dương', streetName: 'Thủ Dầu Một', propertyType: 'SingleFamily', lotSize: 90, bedrooms: 3, yearBuilt: 2022, result: { minPrice: 4100000000, maxPrice: 5800000000, count: 4 }, isMock: true },
  { id: 'm6', searchedAt: '2026-05-11T15:17:00.000Z', province: 'Hà Nội', streetName: 'Cầu Giấy', propertyType: 'Multifamily', lotSize: 150, bedrooms: 6, yearBuilt: 2016, result: { minPrice: 15000000000, maxPrice: 21000000000, count: 3 }, isMock: true },
  { id: 'm7', searchedAt: '2026-05-09T09:50:00.000Z', province: 'Khánh Hòa', streetName: 'Trần Phú', propertyType: 'Residential', lotSize: 55, bedrooms: 2, yearBuilt: 2019, result: { minPrice: 2800000000, maxPrice: 4200000000, count: 4 }, isMock: true },
];

const formatPrice = (price) => {
  if (price === null || price === undefined) return 'N/A';
  if (price >= 1e9) return `${(price / 1e9).toFixed(1)} tỷ`;
  if (price >= 1e6) return `${(price / 1e6).toFixed(0)} triệu`;
  return price.toLocaleString('vi-VN');
};

const LoadingChart = () => (
  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: '#9ca3af', flexDirection: 'column', gap: '8px' }}>
    <span className="spinner-border spinner-border-sm text-primary" />
    <span style={{ fontSize: '12px' }}>Đang tải dữ liệu...</span>
  </div>
);

const EmptyChart = () => (
  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: '#9ca3af', flexDirection: 'column', gap: '6px' }}>
    <span style={{ fontSize: '28px' }}>📭</span>
    <span style={{ fontSize: '12px' }}>Không có dữ liệu</span>
  </div>
);

const AdminDashboard = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [data, setData] = useState(null);

  const [pendingFilters, setPendingFilters] = useState({ province: 'all', propertyType: 'all', yearFrom: '', yearTo: '' });
  const [activeFilters, setActiveFilters] = useState({ province: 'all', propertyType: 'all', yearFrom: '', yearTo: '' });
  const [searchLogs, setSearchLogs] = useState([]);

  useEffect(() => {
    const real = JSON.parse(localStorage.getItem('longmach_search_logs') || '[]');
    setSearchLogs([...real, ...MOCK_LOGS]);
  }, []);

  const fetchData = async (filters) => {
    setLoading(true);
    setError(null);

    const filterClauses = [];
    if (filters.province !== 'all') filterClauses.push({ term: { 'stateOrProvince.keyword': filters.province } });
    if (filters.propertyType !== 'all') filterClauses.push({ term: { 'propertyType.keyword': filters.propertyType } });
    if (filters.yearFrom || filters.yearTo) {
      const range = {};
      if (filters.yearFrom) range.gte = parseInt(filters.yearFrom);
      if (filters.yearTo) range.lte = parseInt(filters.yearTo);
      filterClauses.push({ range: { yearBuilt: range } });
    }

    const query = {
      size: 0,
      query: filterClauses.length > 0 ? { bool: { filter: filterClauses } } : { match_all: {} },
      aggs: {
        price_stats: { stats: { field: 'listPrice' } },
        by_province: {
          terms: { field: 'stateOrProvince.keyword', size: 20 },
          aggs: { avg_price: { avg: { field: 'listPrice' } } },
        },
        by_property_type: {
          terms: { field: 'propertyType.keyword', size: 15 },
          aggs: { avg_price: { avg: { field: 'listPrice' } } },
        },
        by_year: {
          terms: { field: 'yearBuilt', size: 60, order: { _key: 'asc' } },
          aggs: { avg_price: { avg: { field: 'listPrice' } } },
        },
      },
    };

    try {
      const res = await axios.post(ES_URL, query, {
        auth: ES_AUTH,
        headers: { 'Content-Type': 'application/json' },
      });
      const aggs = res.data.aggregations;
      setData({
        priceStats: aggs.price_stats,
        byProvince: aggs.by_province?.buckets || [],
        byPropertyType: aggs.by_property_type?.buckets || [],
        byYear: aggs.by_year?.buckets || [],
      });
    } catch (err) {
      const esMsg = err.response?.data?.error?.reason || err.response?.data?.error?.root_cause?.[0]?.reason;
      setError(esMsg || err.message || 'Không thể kết nối đến Elasticsearch.');
      console.error('ES error:', err.response?.data || err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData(activeFilters);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeFilters]);

  const handleApplyFilters = () => setActiveFilters({ ...pendingFilters });

  const handleResetFilters = () => {
    const reset = { province: 'all', propertyType: 'all', yearFrom: '', yearTo: '' };
    setPendingFilters(reset);
    setActiveFilters(reset);
  };

  const handleLogout = () => {
    localStorage.removeItem('adminAuth');
    navigate('/admin/login');
  };

  const hasActiveFilter =
    activeFilters.province !== 'all' ||
    activeFilters.propertyType !== 'all' ||
    activeFilters.yearFrom !== '' ||
    activeFilters.yearTo !== '';

  // --- Chart Data ---
  const provinceCountData = data?.byProvince?.length > 0 ? {
    labels: data.byProvince.slice(0, 10).map((b) => b.key),
    datasets: [{
      label: 'Số lượng BDS',
      data: data.byProvince.slice(0, 10).map((b) => b.doc_count),
      backgroundColor: CHART_PALETTE[0],
      borderRadius: 6,
      borderSkipped: false,
    }],
  } : null;

  const sortedByPrice = data?.byProvince ? [...data.byProvince].sort((a, b) => (b.avg_price?.value || 0) - (a.avg_price?.value || 0)) : [];
  const provincePriceData = sortedByPrice.length > 0 ? {
    labels: sortedByPrice.slice(0, 10).map((b) => b.key),
    datasets: [{
      label: 'Giá TB (tỷ VND)',
      data: sortedByPrice.slice(0, 10).map((b) => ((b.avg_price?.value || 0) / 1e9).toFixed(2)),
      backgroundColor: CHART_PALETTE[2],
      borderRadius: 6,
      borderSkipped: false,
    }],
  } : null;

  const propertyTypeData = data?.byPropertyType?.length > 0 ? {
    labels: data.byPropertyType.map((b) => b.key),
    datasets: [{
      data: data.byPropertyType.map((b) => b.doc_count),
      backgroundColor: CHART_PALETTE,
      borderWidth: 2,
      borderColor: '#fff',
      hoverOffset: 6,
    }],
  } : null;

  const validYearBuckets = data?.byYear?.filter((b) => b.key > 0 && b.avg_price?.value > 0) || [];
  const yearLineData = validYearBuckets.length > 0 ? {
    labels: validYearBuckets.map((b) => b.key),
    datasets: [{
      label: 'Giá TB (tỷ VND)',
      data: validYearBuckets.map((b) => (b.avg_price.value / 1e9).toFixed(2)),
      borderColor: CHART_PALETTE[1],
      backgroundColor: 'rgba(14, 159, 110, 0.12)',
      fill: true,
      tension: 0.4,
      pointRadius: 3,
      pointHoverRadius: 6,
    }],
  } : null;

  // --- Chart Options ---
  const baseBarOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false }, tooltip: { callbacks: {} } },
    scales: {
      x: { grid: { display: false }, ticks: { font: { size: 11 }, maxRotation: 35 } },
      y: { grid: { color: 'rgba(0,0,0,0.05)' }, ticks: { font: { size: 11 } } },
    },
  };

  const priceTooltipCallback = (ctx) => `${Number(ctx.parsed.y ?? ctx.parsed.x).toFixed(2)} tỷ VND`;

  const horizBarOptions = {
    ...baseBarOptions,
    indexAxis: 'y',
    plugins: {
      legend: { display: false },
      tooltip: { callbacks: { label: priceTooltipCallback } },
    },
    scales: {
      x: { grid: { color: 'rgba(0,0,0,0.05)' }, ticks: { font: { size: 11 }, callback: (v) => `${v} tỷ` } },
      y: { grid: { display: false }, ticks: { font: { size: 11 } } },
    },
  };

  const lineOptions = {
    ...baseBarOptions,
    plugins: {
      legend: { display: false },
      tooltip: { callbacks: { label: (ctx) => `${Number(ctx.parsed.y).toFixed(2)} tỷ VND` } },
    },
    scales: {
      x: { grid: { display: false }, ticks: { font: { size: 11 } } },
      y: { grid: { color: 'rgba(0,0,0,0.05)' }, ticks: { font: { size: 11 }, callback: (v) => `${v} tỷ` } },
    },
  };

  const doughnutOptions = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '62%',
    plugins: {
      legend: { position: 'bottom', labels: { padding: 14, font: { size: 11 }, boxWidth: 12, usePointStyle: true } },
      tooltip: { callbacks: { label: (ctx) => ` ${ctx.label}: ${ctx.parsed.toLocaleString('vi-VN')} BDS` } },
    },
  };

  // --- Stat Cards config ---
  const realSearchCount = searchLogs.filter((l) => !l.isMock).length;
  const statCards = [
    { icon: '🏘️', label: 'Tổng BDS', color: '#1a56db', bg: 'rgba(26,86,219,0.1)', value: data?.priceStats?.count?.toLocaleString('vi-VN') || '0' },
    { icon: '💰', label: 'Giá trung bình', color: '#0e9f6e', bg: 'rgba(14,159,110,0.1)', value: formatPrice(data?.priceStats?.avg) },
    { icon: '📉', label: 'Giá thấp nhất', color: '#d97706', bg: 'rgba(245,158,11,0.1)', value: formatPrice(data?.priceStats?.min) },
    { icon: '📈', label: 'Giá cao nhất', color: '#dc2626', bg: 'rgba(239,68,68,0.1)', value: formatPrice(data?.priceStats?.max) },
    { icon: '🔍', label: 'Lượt tìm kiếm', color: '#7c3aed', bg: 'rgba(124,58,237,0.1)', value: `${searchLogs.length}` },
  ];

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#f3f4f6', fontFamily: 'system-ui, sans-serif' }}>

      {/* ── Sidebar ── */}
      <aside style={{
        width: '240px', background: '#111827', color: 'white',
        position: 'fixed', top: 0, left: 0, bottom: 0,
        display: 'flex', flexDirection: 'column', zIndex: 200,
        boxShadow: '4px 0 20px rgba(0,0,0,0.25)',
      }}>
        {/* Brand */}
        <div style={{ padding: '24px 20px 20px', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{
              width: '42px', height: '42px', borderRadius: '12px',
              background: 'linear-gradient(135deg, #1a56db, #0e9f6e)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '22px',
              flexShrink: 0,
            }}>🏢</div>
            <div>
              <div style={{ fontWeight: '700', fontSize: '15px', lineHeight: 1.2 }}>Long Mạch</div>
              <div style={{ fontSize: '11px', color: '#6b7280', marginTop: '2px' }}>Admin Portal</div>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav style={{ flex: 1, padding: '16px 12px', overflowY: 'auto' }}>
          <div style={{ fontSize: '10px', fontWeight: '700', color: '#4b5563', letterSpacing: '0.08em', textTransform: 'uppercase', padding: '0 8px 8px' }}>
            Menu
          </div>
          {[
            { icon: '📊', label: 'Dashboard', active: true, onClick: null },
            { icon: '🏠', label: 'Định giá BDS', active: false, onClick: () => window.open('/', '_blank') },
          ].map((item, i) => (
            <button
              key={i}
              onClick={item.onClick}
              disabled={!item.onClick && item.active}
              style={{
                display: 'flex', alignItems: 'center', gap: '10px',
                width: '100%', padding: '10px 12px', borderRadius: '10px', marginBottom: '4px',
                background: item.active ? 'rgba(26,86,219,0.25)' : 'transparent',
                border: item.active ? '1px solid rgba(26,86,219,0.4)' : '1px solid transparent',
                color: item.active ? 'white' : '#9ca3af',
                fontSize: '14px', fontWeight: item.active ? '600' : '400',
                cursor: item.onClick ? 'pointer' : 'default',
                transition: 'all 0.15s', textAlign: 'left',
              }}
            >
              <span style={{ fontSize: '16px' }}>{item.icon}</span>
              {item.label}
            </button>
          ))}
        </nav>

        {/* User + Logout */}
        <div style={{ padding: '16px', borderTop: '1px solid rgba(255,255,255,0.08)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
            <div style={{
              width: '36px', height: '36px', borderRadius: '50%', flexShrink: 0,
              background: 'linear-gradient(135deg, #1a56db, #0e9f6e)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '16px',
            }}>👤</div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '13px', fontWeight: '600', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Administrator</div>
              <div style={{ fontSize: '11px', color: '#6b7280' }}>admin</div>
            </div>
          </div>
          <button
            onClick={handleLogout}
            style={{
              width: '100%', padding: '8px 12px', borderRadius: '8px',
              background: 'rgba(239,68,68,0.15)', color: '#fca5a5',
              border: '1px solid rgba(239,68,68,0.25)', fontSize: '13px',
              cursor: 'pointer', transition: 'background 0.15s',
            }}
            onMouseEnter={(e) => (e.target.style.background = 'rgba(239,68,68,0.28)')}
            onMouseLeave={(e) => (e.target.style.background = 'rgba(239,68,68,0.15)')}
          >
            🚪 Đăng xuất
          </button>
        </div>
      </aside>

      {/* ── Main ── */}
      <main style={{ marginLeft: '240px', flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>

        {/* Top Header */}
        <header style={{
          background: 'white', borderBottom: '1px solid #e5e7eb',
          padding: '14px 24px', position: 'sticky', top: 0, zIndex: 100,
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
        }}>
          <div>
            <h5 className="mb-0 fw-bold" style={{ color: '#111827', fontSize: '17px' }}>Phân tích Bất động sản</h5>
            <small className="text-muted" style={{ fontSize: '12px' }}>Tổng quan thống kê và biểu đồ phân tích</small>
          </div>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            {loading && <span className="spinner-border spinner-border-sm text-primary" style={{ width: '18px', height: '18px' }} />}
            <button
              onClick={() => fetchData(activeFilters)}
              disabled={loading}
              className="btn btn-sm btn-outline-secondary"
              style={{ borderRadius: '8px', fontSize: '13px' }}
            >
              🔄 Làm mới
            </button>
          </div>
        </header>

        {/* Filter Bar */}
        <div style={{ background: 'white', borderBottom: '1px solid #e5e7eb', padding: '10px 24px' }}>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '12px', fontWeight: '700', color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em', flexShrink: 0 }}>
              🔍 Bộ lọc
            </span>

            <select
              className="form-select form-select-sm"
              value={pendingFilters.province}
              onChange={(e) => setPendingFilters({ ...pendingFilters, province: e.target.value })}
              style={{ width: 'auto', minWidth: '170px', borderRadius: '8px', fontSize: '13px' }}
            >
              <option value="all">Tất cả tỉnh/thành</option>
              {data?.byProvince?.map((b) => (
                <option key={b.key} value={b.key}>{b.key}</option>
              ))}
            </select>

            <select
              className="form-select form-select-sm"
              value={pendingFilters.propertyType}
              onChange={(e) => setPendingFilters({ ...pendingFilters, propertyType: e.target.value })}
              style={{ width: 'auto', minWidth: '160px', borderRadius: '8px', fontSize: '13px' }}
            >
              <option value="all">Tất cả loại BDS</option>
              {data?.byPropertyType?.map((b) => (
                <option key={b.key} value={b.key}>{b.key}</option>
              ))}
            </select>

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '12px', color: '#6b7280', flexShrink: 0 }}>Năm xây:</span>
              <input
                type="number"
                className="form-control form-control-sm"
                placeholder="Từ"
                value={pendingFilters.yearFrom}
                onChange={(e) => setPendingFilters({ ...pendingFilters, yearFrom: e.target.value })}
                style={{ width: '76px', borderRadius: '8px', fontSize: '13px' }}
                min="1900" max="2030"
              />
              <span style={{ color: '#d1d5db', fontSize: '16px' }}>–</span>
              <input
                type="number"
                className="form-control form-control-sm"
                placeholder="Đến"
                value={pendingFilters.yearTo}
                onChange={(e) => setPendingFilters({ ...pendingFilters, yearTo: e.target.value })}
                style={{ width: '76px', borderRadius: '8px', fontSize: '13px' }}
                min="1900" max="2030"
              />
            </div>

            <button
              onClick={handleApplyFilters}
              className="btn btn-sm btn-primary"
              style={{ borderRadius: '8px', fontSize: '13px', padding: '5px 14px' }}
            >
              Áp dụng
            </button>

            {hasActiveFilter && (
              <button
                onClick={handleResetFilters}
                className="btn btn-sm btn-outline-secondary"
                style={{ borderRadius: '8px', fontSize: '13px' }}
              >
                ✕ Xóa lọc
              </button>
            )}

            {hasActiveFilter && (
              <span style={{
                background: 'rgba(26,86,219,0.1)', color: '#1a56db',
                borderRadius: '20px', padding: '2px 10px', fontSize: '11px', fontWeight: '600',
              }}>
                Đang lọc
              </span>
            )}
          </div>
        </div>

        {/* Content */}
        <div style={{ padding: '24px', flex: 1 }}>

          {error ? (
            <div className="alert alert-danger d-flex align-items-start gap-3" style={{ borderRadius: '14px' }}>
              <span style={{ fontSize: '24px' }}>⚠️</span>
              <div>
                <strong>Lỗi kết nối Elasticsearch</strong>
                <p className="mb-0 mt-1" style={{ fontSize: '14px' }}>{error}</p>
              </div>
            </div>
          ) : (
            <>
              {/* Stat Cards */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '16px', marginBottom: '20px' }}>
                {statCards.map((card, i) => (
                  <div key={i} className="card border-0 shadow-sm" style={{ borderRadius: '16px', overflow: 'hidden' }}>
                    <div style={{ height: '3px', background: card.color }} />
                    <div className="card-body" style={{ padding: '18px 20px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                        <div style={{
                          width: '50px', height: '50px', borderRadius: '14px',
                          background: card.bg, flexShrink: 0,
                          display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '24px',
                        }}>
                          {card.icon}
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: '11px', color: '#6b7280', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '3px' }}>
                            {card.label}
                          </div>
                          {loading ? (
                            <div className="placeholder-glow"><span className="placeholder col-8" style={{ borderRadius: '4px' }} /></div>
                          ) : (
                            <div style={{ fontSize: '20px', fontWeight: '800', color: card.color, lineHeight: 1.1 }}>
                              {card.value}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Charts Row 1 */}
              <div style={{ display: 'grid', gridTemplateColumns: '320px 1fr', gap: '16px', marginBottom: '16px' }}>

                {/* Doughnut – Property Types */}
                <div className="card border-0 shadow-sm" style={{ borderRadius: '16px' }}>
                  <div className="card-body" style={{ padding: '20px' }}>
                    <h6 className="fw-bold mb-0" style={{ color: '#111827', fontSize: '14px' }}>Phân loại BDS</h6>
                    <p className="text-muted mb-3 mt-1" style={{ fontSize: '12px' }}>Phân bổ theo loại hình sản phẩm</p>
                    <div style={{ height: '260px' }}>
                      {loading ? <LoadingChart /> : propertyTypeData ? <Doughnut data={propertyTypeData} options={doughnutOptions} /> : <EmptyChart />}
                    </div>
                  </div>
                </div>

                {/* Bar – Province Count */}
                <div className="card border-0 shadow-sm" style={{ borderRadius: '16px' }}>
                  <div className="card-body" style={{ padding: '20px' }}>
                    <h6 className="fw-bold mb-0" style={{ color: '#111827', fontSize: '14px' }}>Số lượng BDS theo Tỉnh/Thành</h6>
                    <p className="text-muted mb-3 mt-1" style={{ fontSize: '12px' }}>Top 10 tỉnh/thành có nhiều bất động sản nhất</p>
                    <div style={{ height: '260px' }}>
                      {loading ? <LoadingChart /> : provinceCountData ? (
                        <Bar data={provinceCountData} options={{
                          ...baseBarOptions,
                          plugins: { legend: { display: false }, tooltip: { callbacks: { label: (ctx) => ` ${ctx.parsed.y?.toLocaleString('vi-VN')} BDS` } } },
                        }} />
                      ) : <EmptyChart />}
                    </div>
                  </div>
                </div>
              </div>

              {/* Charts Row 2 */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>

                {/* Line – Avg Price by Year */}
                <div className="card border-0 shadow-sm" style={{ borderRadius: '16px' }}>
                  <div className="card-body" style={{ padding: '20px' }}>
                    <h6 className="fw-bold mb-0" style={{ color: '#111827', fontSize: '14px' }}>Giá TB theo Năm xây dựng</h6>
                    <p className="text-muted mb-3 mt-1" style={{ fontSize: '12px' }}>Xu hướng giá trung bình qua các năm (đơn vị: tỷ VND)</p>
                    <div style={{ height: '260px' }}>
                      {loading ? <LoadingChart /> : yearLineData ? <Line data={yearLineData} options={lineOptions} /> : <EmptyChart />}
                    </div>
                  </div>
                </div>

                {/* Horizontal Bar – Province Avg Price */}
                <div className="card border-0 shadow-sm" style={{ borderRadius: '16px' }}>
                  <div className="card-body" style={{ padding: '20px' }}>
                    <h6 className="fw-bold mb-0" style={{ color: '#111827', fontSize: '14px' }}>Giá trung bình theo Tỉnh/Thành</h6>
                    <p className="text-muted mb-3 mt-1" style={{ fontSize: '12px' }}>Top 10 theo mức giá bình quân (đơn vị: tỷ VND)</p>
                    <div style={{ height: '260px' }}>
                      {loading ? <LoadingChart /> : provincePriceData ? (
                        <Bar data={provincePriceData} options={horizBarOptions} />
                      ) : <EmptyChart />}
                    </div>
                  </div>
                </div>
              </div>

              {/* Province Table */}
              {!loading && data?.byProvince?.length > 0 && (
                <div className="card border-0 shadow-sm mt-4" style={{ borderRadius: '16px' }}>
                  <div className="card-body" style={{ padding: '20px' }}>
                    <h6 className="fw-bold mb-1" style={{ color: '#111827', fontSize: '14px' }}>Chi tiết theo Tỉnh/Thành</h6>
                    <p className="text-muted mb-3" style={{ fontSize: '12px' }}>Thống kê số lượng và giá trung bình toàn bộ tỉnh/thành</p>
                    <div style={{ overflowX: 'auto' }}>
                      <table className="table table-sm table-hover mb-0" style={{ fontSize: '13px' }}>
                        <thead>
                          <tr style={{ background: '#f9fafb' }}>
                            <th style={{ fontWeight: '700', color: '#374151', border: 'none', padding: '10px 12px' }}>#</th>
                            <th style={{ fontWeight: '700', color: '#374151', border: 'none', padding: '10px 12px' }}>Tỉnh / Thành phố</th>
                            <th style={{ fontWeight: '700', color: '#374151', border: 'none', padding: '10px 12px', textAlign: 'right' }}>Số lượng BDS</th>
                            <th style={{ fontWeight: '700', color: '#374151', border: 'none', padding: '10px 12px', textAlign: 'right' }}>Giá trung bình</th>
                          </tr>
                        </thead>
                        <tbody>
                          {data.byProvince.map((b, i) => (
                            <tr key={b.key} style={{ borderTop: '1px solid #f3f4f6' }}>
                              <td style={{ padding: '9px 12px', color: '#9ca3af' }}>{i + 1}</td>
                              <td style={{ padding: '9px 12px', fontWeight: '500', color: '#111827' }}>{b.key}</td>
                              <td style={{ padding: '9px 12px', textAlign: 'right', color: '#1a56db', fontWeight: '600' }}>
                                {b.doc_count.toLocaleString('vi-VN')}
                              </td>
                              <td style={{ padding: '9px 12px', textAlign: 'right', color: '#0e9f6e', fontWeight: '600' }}>
                                {formatPrice(b.avg_price?.value)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* Search Log Table */}
              <div className="card border-0 shadow-sm mt-4" style={{ borderRadius: '16px' }}>
                <div className="card-body" style={{ padding: '20px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                    <h6 className="fw-bold mb-0" style={{ color: '#111827', fontSize: '14px' }}>Lịch sử tìm kiếm</h6>
                  </div>
                  <p className="text-muted mb-3" style={{ fontSize: '12px' }}>
                    hiển thị {searchLogs.length} gần nhất
                  </p>
                  <div style={{ overflowX: 'auto' }}>
                    <table className="table table-sm table-hover mb-0" style={{ fontSize: '13px' }}>
                      <thead>
                        <tr style={{ background: '#f9fafb' }}>
                          <th style={{ fontWeight: '700', color: '#374151', border: 'none', padding: '10px 12px' }}>Thời gian</th>
                          <th style={{ fontWeight: '700', color: '#374151', border: 'none', padding: '10px 12px' }}>Địa chỉ</th>
                          <th style={{ fontWeight: '700', color: '#374151', border: 'none', padding: '10px 12px' }}>Tỉnh/Thành</th>
                          <th style={{ fontWeight: '700', color: '#374151', border: 'none', padding: '10px 12px' }}>Loại BDS</th>
                          <th style={{ fontWeight: '700', color: '#374151', border: 'none', padding: '10px 12px', textAlign: 'right' }}>Kết quả (min – max)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {searchLogs.map((log) => (
                          <tr key={log.id} style={{ borderTop: '1px solid #f3f4f6' }}>
                            <td style={{ padding: '9px 12px', color: '#6b7280', whiteSpace: 'nowrap' }}>
                              {new Date(log.searchedAt).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' })}
                            </td>
                            <td style={{ padding: '9px 12px', color: '#111827' }}>
                              {log.streetName || <span className="text-muted">—</span>}
                            </td>
                            <td style={{ padding: '9px 12px', color: '#374151' }}>{log.province || '—'}</td>
                            <td style={{ padding: '9px 12px' }}>
                              {log.propertyType ? (
                                <span style={{
                                  background: 'rgba(26,86,219,0.08)', color: '#1a56db',
                                  borderRadius: '20px', padding: '2px 10px', fontSize: '11px', fontWeight: '600',
                                }}>
                                  {log.propertyType}
                                </span>
                              ) : '—'}
                            </td>
                            <td style={{ padding: '9px 12px', textAlign: 'right', fontWeight: '600', color: '#0e9f6e', whiteSpace: 'nowrap' }}>
                              {log.result?.minPrice ? `${formatPrice(log.result.minPrice)} – ${formatPrice(log.result.maxPrice)}` : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <footer style={{ padding: '12px 24px', borderTop: '1px solid #e5e7eb', background: 'white' }}>
          <p className="text-muted mb-0" style={{ fontSize: '12px' }}>
            Long Mạch Admin © 2026 · Nguồn dữ liệu: Elasticsearch
            {!loading && data && ` · ${data.priceStats?.count?.toLocaleString('vi-VN') || 0} bản ghi`}
            {hasActiveFilter && ' · Đang áp dụng bộ lọc'}
          </p>
        </footer>
      </main>
    </div>
  );
};

export default AdminDashboard;
