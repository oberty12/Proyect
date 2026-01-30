/** Rutas de autenticacion y gestion de usuarios (registro, login, perfil y roles). */
const express = require('express');
const pool = require('./db');
const { generarToken, hashPassword, comparePassword, verificarToken } = require('./auth');
const authMiddleware = require('./middleware/authMiddleware');

const router = express.Router();

/** Permite continuar solo a administradores. */
const adminOnly = (req, res, next) => {
  if (!req.user || req.user.rol !== 'administrador') {
    return res.status(403).json({ error: 'Solo administradores pueden realizar esta accion' });
  }
  next();
};

// Registro de usuario (rol automatico: primero sera administrador, resto vendedor)
router.post('/register', async (req, res) => {
  try {
    const { email, password, nombre } = req.body;
    // Si no hay usuarios, el primero sera administrador; el resto, vendedor.
    const total = await pool.query('SELECT COUNT(1) FROM usuarios');
    const rol = Number(total.rows[0].count) === 0 ? 'administrador' : 'vendedor';
    if (!email || !password) {
      return res.status(400).json({ error: 'Email y password son requeridos' });
    }

    const existing = await pool.query('SELECT id FROM usuarios WHERE email = $1', [email]);
    if (existing.rowCount > 0) {
      return res.status(400).json({ error: 'El usuario ya existe' });
    }

    const passwordHash = await hashPassword(password);
    const result = await pool.query(
      'INSERT INTO usuarios (email, password_hash, nombre, rol) VALUES ($1, $2, $3, $4) RETURNING id, email, nombre, rol',
      [email, passwordHash, nombre || null, rol]
    );

    const usuario = result.rows[0];
    const token = generarToken(usuario);
    res.status(201).json({ token, usuario });
  } catch (error) {
    console.error('Error en register:', error);
    res.status(500).json({ error: 'Error al registrar usuario' });
  }
});

// Login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email y password son requeridos' });
    }

    const result = await pool.query('SELECT id, email, password_hash, nombre, rol FROM usuarios WHERE email = $1', [email]);
    if (result.rowCount === 0) {
      return res.status(401).json({ error: 'Credenciales incorrectas' });
    }

    const usuario = result.rows[0];
    const match = await comparePassword(password, usuario.password_hash);
    if (!match) {
      return res.status(401).json({ error: 'Credenciales incorrectas' });
    }

    const token = generarToken(usuario);
    const { password_hash, ...safeUser } = usuario;
    res.json({ token, usuario: safeUser });
  } catch (error) {
    console.error('Error en login:', error);
    res.status(500).json({ error: 'Error al autenticar usuario' });
  }
});

// Perfil (requiere token)
router.get('/perfil', (req, res) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : header;
  if (!token) {
    return res.status(401).json({ error: 'Token no proporcionado' });
  }
  const decoded = verificarToken(token);
  if (!decoded) {
    return res.status(401).json({ error: 'Token invalido o expirado' });
  }
  res.json({ message: 'Acceso concedido al perfil', user: decoded });
});

// Listar usuarios (solo admin)
router.get('/users', authMiddleware, adminOnly, async (_req, res) => {
  try {
    const result = await pool.query('SELECT id, email, nombre, rol FROM usuarios ORDER BY id');
    res.json(result.rows);
  } catch (error) {
    console.error('Error al listar usuarios:', error);
    res.status(500).json({ error: 'Error al listar usuarios' });
  }
});

// Actualizar rol de usuario (solo admin)
router.put('/users/:id/role', authMiddleware, adminOnly, async (req, res) => {
  try {
    const { id } = req.params;
    const { rol } = req.body;
    if (!rol || !['administrador', 'gerente', 'vendedor'].includes(rol)) {
      return res.status(400).json({ error: 'Rol invalido' });
    }
    await pool.query('UPDATE usuarios SET rol = $1 WHERE id = $2', [rol, id]);
    res.json({ message: 'Rol actualizado' });
  } catch (error) {
    console.error('Error al actualizar rol:', error);
    res.status(500).json({ error: 'No se pudo actualizar el rol' });
  }
});

module.exports = router;
