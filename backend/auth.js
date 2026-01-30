/** Utilidades de autenticacion: JWT y hashing de passwords. */
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const dotenv = require('dotenv');

dotenv.config();

/** Genera un token JWT con id, email y rol del usuario. */
function generarToken(usuario) {
  const payload = { id: usuario.id, email: usuario.email, rol: usuario.rol };
  return jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '1h' });
}

/** Verifica un token JWT; devuelve el payload o null si falla. */
function verificarToken(token) {
  try {
    return jwt.verify(token, process.env.JWT_SECRET);
  } catch (_err) {
    return null;
  }
}

/** Hashea una contrasena en bcrypt. */
async function hashPassword(password) {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

/** Compara texto plano con un hash bcrypt. */
async function comparePassword(password, hash) {
  return bcrypt.compare(password, hash);
}

module.exports = {
  generarToken,
  verificarToken,
  hashPassword,
  comparePassword,
};
