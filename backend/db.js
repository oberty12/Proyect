/** 
 * Cliente de conexión a PostgreSQL utilizando variables de entorno.
 * 
 * Este código crea una instancia de `Pool` de `pg` para gestionar las conexiones a la base de datos PostgreSQL. 
 * Las credenciales de la base de datos (usuario, host, base de datos, contraseña y puerto) se obtienen 
 * de las variables de entorno definidas en el archivo `.env`.
 * 
 * Utilizando el `Pool`, se gestionan las conexiones de manera eficiente, permitiendo reutilizar conexiones 
 * en lugar de crear nuevas en cada solicitud, lo cual mejora el rendimiento.
 * 
 * @module pool
 */

const { Pool } = require('pg');
const dotenv = require('dotenv');

// Cargar las variables de entorno desde el archivo .env
dotenv.config();

// Crear una instancia de Pool para gestionar las conexiones a la base de datos PostgreSQL
const pool = new Pool({
  user: process.env.DB_USER,        // Nombre de usuario de la base de datos
  host: process.env.DB_HOST,        // Dirección del host donde se encuentra la base de datos
  database: process.env.DB_DATABASE, // Nombre de la base de datos a la que se desea conectar
  password: process.env.DB_PASSWORD, // Contraseña del usuario para acceder a la base de datos
  port: process.env.DB_PORT,        // Puerto en el que la base de datos está escuchando (por defecto 5432)
});

// Exportar la instancia de pool para usarla en otras partes de la aplicación
module.exports = pool;