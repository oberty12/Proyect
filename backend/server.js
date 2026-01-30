/** Servidor principal: API de autenticacion, productos, inspecciones y resultados. */
const express = require('express');
const dotenv = require('dotenv');
const cors = require('cors');
const authRoutes = require('./authRoutes');
const pool = require('./db');
const authMiddleware = require('./middleware/authMiddleware');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(express.json());
app.use(cors());

// Normaliza la URL por si llega con saltos o espacios (evita 404 por %0A)
app.use((req, _res, next) => {
  if (typeof req.url === 'string') {
    req.url = req.url.replace(/%0A/gi, '').trim();
  }
  next();
});

app.use('/auth', authRoutes);

// Ruta raiz
app.get('/', (_req, res) => {
  res.send('Servidor en funcionamiento');
});

// Productos (protegido)
app.post('/productos', authMiddleware, async (req, res) => {
  try {
    const { nombre, descripcion } = req.body;
    if (!nombre) return res.status(400).json({ error: 'Nombre es requerido' });
    await pool.query('INSERT INTO productos (nombre, descripcion) VALUES ($1, $2)', [nombre, descripcion || null]);
    res.status(201).send('Producto creado');
  } catch (error) {
    console.error('Error al crear producto:', error);
    res.status(500).json({ error: 'No se pudo crear el producto' });
  }
});

app.get('/productos', authMiddleware, async (_req, res) => {
  try {
    const result = await pool.query('SELECT * FROM productos');
    res.json(result.rows);
  } catch (error) {
    console.error('Error al consultar productos:', error);
    res.status(500).send('Error al consultar productos');
  }
});

// Inspecciones (protegido)
app.post('/inspecciones', authMiddleware, async (req, res) => {
  try {
    const { producto_id, fecha, responsable } = req.body;
    if (!producto_id || !fecha) {
      return res.status(400).json({ error: 'producto_id y fecha son requeridos' });
    }
    await pool.query(
      'INSERT INTO inspecciones (producto_id, fecha, responsable) VALUES ($1, $2, $3)',
      [producto_id, fecha, responsable || null]
    );
    res.status(201).send('Inspeccion creada');
  } catch (error) {
    console.error('Error al crear inspeccion:', error);
    res.status(500).json({ error: 'No se pudo crear la inspeccion' });
  }
});

app.get('/inspecciones', authMiddleware, async (_req, res) => {
  try {
    const result = await pool.query('SELECT * FROM inspecciones');
    res.json(result.rows);
  } catch (error) {
    console.error('Error al consultar inspecciones:', error);
    res.status(500).json({ error: 'Error al consultar inspecciones' });
  }
});

// Resultados (protegido)
app.post('/resultados', authMiddleware, async (req, res) => {
  try {
    const { inspeccion_id, resultado, observaciones } = req.body;
    if (!inspeccion_id || !resultado) {
      return res.status(400).json({ error: 'inspeccion_id y resultado son requeridos' });
    }
    await pool.query(
      'INSERT INTO resultados (inspeccion_id, resultado, observaciones) VALUES ($1, $2, $3)',
      [inspeccion_id, resultado, observaciones || null]
    );
    res.status(201).send('Resultado registrado');
  } catch (error) {
    console.error('Error al crear resultado:', error);
    res.status(500).json({ error: 'No se pudo registrar el resultado' });
  }
});

app.get('/resultados', authMiddleware, async (_req, res) => {
  try {
    const result = await pool.query('SELECT * FROM resultados');
    res.json(result.rows);
  } catch (error) {
    console.error('Error al consultar resultados:', error);
    res.status(500).json({ error: 'Error al consultar resultados' });
  }
});

// Ventas (solo lectura para reportes)
app.get('/ventas', authMiddleware, async (_req, res) => {
  try {
    const result = await pool.query('SELECT id, fecha, total FROM ventas ORDER BY fecha');
    res.json(result.rows);
  } catch (error) {
    console.error('Error al consultar ventas:', error);
    res.status(500).json({ error: 'Error al consultar ventas' });
  }
});

app.listen(PORT, () => {
  console.log(`Servidor corriendo en puerto ${PORT}`);
});

// Crear tablas basicas si no existen (para evitar errores en registro/login)
(async () => {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS usuarios (
        id SERIAL PRIMARY KEY,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT,
        nombre TEXT,
        rol TEXT DEFAULT 'user'
      );
      ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS password_hash TEXT;
      ALTER TABLE usuarios ALTER COLUMN password_hash DROP NOT NULL;
      DO $$
      BEGIN
        IF EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'usuarios' AND column_name = 'password'
        ) THEN
          EXECUTE 'ALTER TABLE usuarios ALTER COLUMN password DROP NOT NULL';
        END IF;
      END $$;

      CREATE TABLE IF NOT EXISTS productos (
        id SERIAL PRIMARY KEY,
        nombre TEXT NOT NULL,
        descripcion TEXT
      );
      CREATE TABLE IF NOT EXISTS inspecciones (
        id SERIAL PRIMARY KEY,
        producto_id INT REFERENCES productos(id),
        fecha TIMESTAMP NOT NULL,
        responsable TEXT
      );
      ALTER TABLE inspecciones ADD COLUMN IF NOT EXISTS responsable TEXT;
      ALTER TABLE inspecciones ADD COLUMN IF NOT EXISTS fecha TIMESTAMP;

      CREATE TABLE IF NOT EXISTS resultados (
        id SERIAL PRIMARY KEY,
        inspeccion_id INT REFERENCES inspecciones(id),
        resultado TEXT NOT NULL,
        observaciones TEXT
      );
      ALTER TABLE resultados ADD COLUMN IF NOT EXISTS inspeccion_id INT REFERENCES inspecciones(id);
      ALTER TABLE resultados ADD COLUMN IF NOT EXISTS resultado TEXT;
      ALTER TABLE resultados ADD COLUMN IF NOT EXISTS observaciones TEXT;

      CREATE TABLE IF NOT EXISTS ventas (
        id SERIAL PRIMARY KEY,
        fecha DATE NOT NULL,
        total NUMERIC NOT NULL
      );
      ALTER TABLE ventas ADD COLUMN IF NOT EXISTS fecha DATE;
      ALTER TABLE ventas ADD COLUMN IF NOT EXISTS total NUMERIC;
    `);

    // Datos de prueba para ventas (solo si está vacío)
    const ventasCount = await pool.query('SELECT COUNT(1) FROM ventas');
    if (Number(ventasCount.rows[0].count) === 0) {
      await pool.query(
        `
        INSERT INTO ventas (fecha, total) VALUES
        (CURRENT_DATE - INTERVAL '6 day', 1200),
        (CURRENT_DATE - INTERVAL '5 day', 900),
        (CURRENT_DATE - INTERVAL '4 day', 1500),
        (CURRENT_DATE - INTERVAL '3 day', 700),
        (CURRENT_DATE - INTERVAL '2 day', 1800),
        (CURRENT_DATE - INTERVAL '1 day', 2100),
        (CURRENT_DATE, 1600)
      `
      );
    }
    console.log('Tablas verificadas/creadas');
  } catch (err) {
    console.error('Error creando tablas:', err);
  }
})();
