import { useState } from 'react';

const Login = ({ onLogin }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const response = await fetch('/api/v1/base/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          username: username,
          password: password,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        
        // 🌟 BLINDAJE: Sanitizamos el dato asegurando que sea string y en minúsculas
        const safeRole = data.role ? String(data.role).toLowerCase() : 'cashier';
        
        localStorage.setItem('token', data.access_token);
        localStorage.setItem('role', safeRole);
        
        onLogin(data.access_token);
      } else {
        alert('❌ Credenciales inválidas');
      }
    } catch (error) {
      console.error('Error de login:', error);
      alert('🚫 No se pudo conectar con el servidor');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <h1 style={{ textAlign: 'center', marginBottom: '10px' }}>🥖 El Rincón del Sabor</h1>
        <p style={{ textAlign: 'center', color: '#64748b', marginBottom: '20px' }}>Acceso al Sistema ERP</p>
        
        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: '15px' }}>
            <label style={styles.label}>USUARIO</label>
            <input 
              type="text" 
              value={username} 
              onChange={(e) => setUsername(e.target.value)} 
              style={styles.input} 
              required 
            />
          </div>
          <div style={{ marginBottom: '25px' }}>
            <label style={styles.label}>CONTRASEÑA</label>
            <input 
              type="password" 
              value={password} 
              onChange={(e) => setPassword(e.target.value)} 
              style={styles.input} 
              required 
            />
          </div>
          <button type="submit" disabled={loading} style={styles.button}>
            {loading ? 'AUTENTICANDO...' : 'INGRESAR'}
          </button>
        </form>
      </div>
    </div>
  );
};

const styles = {
  container: { height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#f1f5f9' },
  card: { backgroundColor: 'white', padding: '40px', borderRadius: '24px', boxShadow: '0 10px 25px rgba(0,0,0,0.05)', width: '90%', maxWidth: '400px' },
  label: { fontSize: '12px', fontWeight: 'bold', color: '#64748b', display: 'block', marginBottom: '5px' },
  input: { width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #e2e8f0', boxSizing: 'border-box' },
  button: { width: '100%', padding: '15px', backgroundColor: '#2563eb', color: 'white', border: 'none', borderRadius: '12px', fontWeight: 'bold', cursor: 'pointer' }
};

export default Login;