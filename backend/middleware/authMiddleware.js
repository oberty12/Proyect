/** Verifica el JWT en Authorization y adjunta el usuario decodificado. */
const { verificarToken } = require('../auth');

function authMiddleware(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : header;

  if (!token) {
    return res.status(401).json({ error: 'Token no proporcionado' });
  }

  const decoded = verificarToken(token);
  if (!decoded) {
    return res.status(401).json({ error: 'Token invalido o expirado' });
  }

  req.user = decoded;
  next();
}

module.exports = authMiddleware;
