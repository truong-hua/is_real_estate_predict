import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router';

const AdminLogin = () => {
  const [credentials, setCredentials] = useState({ username: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (localStorage.getItem('adminAuth') === 'true') {
      navigate('/admin/dashboard');
    }
  }, [navigate]);

  const handleSubmit = (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setTimeout(() => {
      if (credentials.username === 'admin' && credentials.password === 'admin123') {
        localStorage.setItem('adminAuth', 'true');
        navigate('/admin/dashboard');
      } else {
        setError('Tên đăng nhập hoặc mật khẩu không đúng');
        setLoading(false);
      }
    }, 700);
  };

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #1a56db 0%, #0e9f6e 100%)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '20px',
      position: 'relative',
      overflow: 'hidden',
    }}>
      {/* Decorative circles */}
      <div style={{
        position: 'absolute', width: '500px', height: '500px', borderRadius: '50%',
        background: 'rgba(255,255,255,0.05)', top: '-150px', left: '-150px', pointerEvents: 'none',
      }} />
      <div style={{
        position: 'absolute', width: '350px', height: '350px', borderRadius: '50%',
        background: 'rgba(255,255,255,0.06)', bottom: '-80px', right: '80px', pointerEvents: 'none',
      }} />
      <div style={{
        position: 'absolute', width: '200px', height: '200px', borderRadius: '50%',
        background: 'rgba(255,255,255,0.04)', top: '60%', left: '10%', pointerEvents: 'none',
      }} />

      <div
        className="card shadow-lg"
        style={{ width: '100%', maxWidth: '420px', borderRadius: '20px', border: 'none', position: 'relative', zIndex: 1 }}
      >
        <div className="card-body p-5">
          {/* Logo / Brand */}
          <div className="text-center mb-4">
            <div style={{
              width: '72px', height: '72px', borderRadius: '18px',
              background: 'linear-gradient(135deg, #1a56db, #0e9f6e)',
              margin: '0 auto 16px',
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '34px',
              boxShadow: '0 8px 24px rgba(26, 86, 219, 0.35)',
            }}>
              🏢
            </div>
            <h4 className="fw-bold mb-1" style={{ color: '#111827' }}>Long Mạch Admin</h4>
            <p className="text-muted mb-0" style={{ fontSize: '13px' }}>
              Hệ thống quản trị phân tích bất động sản
            </p>
          </div>

          {error && (
            <div
              className="alert d-flex align-items-center gap-2 py-2 px-3 mb-3"
              style={{ borderRadius: '10px', fontSize: '14px', background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626' }}
            >
              <span>⚠️</span> {error}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="mb-3">
              <label
                className="form-label fw-semibold"
                style={{ fontSize: '11px', letterSpacing: '0.07em', textTransform: 'uppercase', color: '#6b7280' }}
              >
                Tên đăng nhập
              </label>
              <input
                type="text"
                className="form-control form-control-lg"
                placeholder="Nhập tên đăng nhập"
                value={credentials.username}
                onChange={(e) => setCredentials({ ...credentials, username: e.target.value })}
                required
                autoFocus
                style={{ borderRadius: '12px', border: '2px solid #e5e7eb', fontSize: '15px', transition: 'border-color 0.2s' }}
                onFocus={(e) => (e.target.style.borderColor = '#1a56db')}
                onBlur={(e) => (e.target.style.borderColor = '#e5e7eb')}
              />
            </div>
            <div className="mb-4">
              <label
                className="form-label fw-semibold"
                style={{ fontSize: '11px', letterSpacing: '0.07em', textTransform: 'uppercase', color: '#6b7280' }}
              >
                Mật khẩu
              </label>
              <input
                type="password"
                className="form-control form-control-lg"
                placeholder="Nhập mật khẩu"
                value={credentials.password}
                onChange={(e) => setCredentials({ ...credentials, password: e.target.value })}
                required
                style={{ borderRadius: '12px', border: '2px solid #e5e7eb', fontSize: '15px', transition: 'border-color 0.2s' }}
                onFocus={(e) => (e.target.style.borderColor = '#1a56db')}
                onBlur={(e) => (e.target.style.borderColor = '#e5e7eb')}
              />
            </div>

            <button
              type="submit"
              className="btn btn-lg w-100 fw-semibold"
              disabled={loading}
              style={{
                borderRadius: '12px',
                background: loading ? '#9ca3af' : 'linear-gradient(135deg, #1a56db, #0e9f6e)',
                border: 'none',
                color: 'white',
                fontSize: '15px',
                padding: '13px',
                boxShadow: loading ? 'none' : '0 4px 16px rgba(26, 86, 219, 0.4)',
                transition: 'all 0.2s',
              }}
            >
              {loading && <span className="spinner-border spinner-border-sm me-2" style={{ width: '16px', height: '16px' }} />}
              {loading ? 'Đang đăng nhập...' : 'Đăng nhập'}
            </button>
          </form>

          <p className="text-center text-muted mt-4 mb-0" style={{ fontSize: '12px' }}>
            Long Mạch © 2026 · Phân tích bất động sản thông minh
          </p>
        </div>
      </div>
    </div>
  );
};

export default AdminLogin;
