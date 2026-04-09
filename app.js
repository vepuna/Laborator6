const express = require('express');
const mysql = require('mysql2/promise');

const app = express();
const PORT = process.env.PORT || 3000;

const dbConfig = {
  host: process.env.DB_HOST || 'db',
  user: process.env.DB_USER || 'app_user',
  password: process.env.DB_PASSWORD || 'app_password',
  database: process.env.DB_NAME || 'myapp_base',
  waitForConnections: true,
  connectionLimit: 10
};

let pool;

async function initDB() {
  pool = mysql.createPool(dbConfig);

  const connection = await pool.getConnection();
  await connection.execute(`
    CREATE TABLE IF NOT EXISTS messages (
      id INT AUTO_INCREMENT PRIMARY KEY,
      text VARCHAR(255) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);
  connection.release();
  console.log('Database initialized successfully');
}

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get('/', async (req, res) => {
  try {
    const [rows] = await pool.execute('SELECT * FROM messages ORDER BY created_at DESC');
    let html = `
    <!DOCTYPE html>
    <html lang="ro">
    <head>
      <meta charset="UTF-8">
      <title>Myapp_base - Laborator 6</title>
      <style>
        body { font-family: Arial, sans-serif; max-width: 700px; margin: 40px auto; padding: 0 20px; background: #f5f5f5; }
        h1 { color: #333; }
        form { margin: 20px 0; }
        input[type="text"] { padding: 10px; width: 60%; border: 1px solid #ccc; border-radius: 4px; }
        button { padding: 10px 20px; background: #0066cc; color: white; border: none; border-radius: 4px; cursor: pointer; }
        button:hover { background: #0052a3; }
        .message { background: white; padding: 12px; margin: 8px 0; border-radius: 4px; box-shadow: 0 1px 3px rgba(0,0,0,0.1); }
        .time { color: #999; font-size: 0.85em; }
        .status { color: green; font-weight: bold; }
      </style>
    </head>
    <body>
      <h1>Myapp_base</h1>
      <p class="status">Conectat la MySQL</p>
      <form method="POST" action="/messages">
        <input type="text" name="text" placeholder="Scrie un mesaj..." required>
        <button type="submit">Add 09.03.26</button>
      </form>
      <h2>Mesaje (${rows.length})</h2>`;

    for (const row of rows) {
      html += `<div class="message"><strong>${escapeHtml(row.text)}</strong><br><span class="time">${row.created_at}</span></div>`;
    }

    html += `</body></html>`;
    res.send(html);
  } catch (err) {
    res.status(500).send('Eroare la conectarea cu baza de date: ' + err.message);
  }
});

app.post('/messages', async (req, res) => {
  try {
    const text = req.body.text;
    if (!text || text.trim().length === 0) {
      return res.redirect('/');
    }
    await pool.execute('INSERT INTO messages (text) VALUES (?)', [text.trim()]);
    res.redirect('/');
  } catch (err) {
    res.status(500).send('Eroare: ' + err.message);
  }
});

app.get('/health', async (req, res) => {
  try {
    await pool.execute('SELECT 1');
    res.json({ status: 'healthy', database: 'connected' });
  } catch (err) {
    res.status(503).json({ status: 'unhealthy', database: 'disconnected' });
  }
});

function escapeHtml(text) {
  const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' };
  return String(text).replace(/[&<>"']/g, (m) => map[m]);
}

async function start() {
  let retries = 10;
  while (retries > 0) {
    try {
      await initDB();
      break;
    } catch (err) {
      retries--;
      console.log(`Waiting for database... (${retries} retries left)`);
      await new Promise(resolve => setTimeout(resolve, 3000));
    }
  }
  if (retries === 0) {
    console.error('Could not connect to database. Exiting.');
    process.exit(1);
  }

  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

start();
