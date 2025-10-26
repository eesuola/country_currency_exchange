const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const { open } = require('sqlite');
const axios = require('axios');
require('dotenv').config();

const app = express();
app.use(express.json());

let db;

// Initialize SQLite database
async function initDatabase() {
  db = await open({
    filename: './database.sqlite',
    driver: sqlite3.Database
  });

  await db.exec(`
    CREATE TABLE IF NOT EXISTS countries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      capital TEXT,
      region TEXT,
      population INTEGER NOT NULL,
      currency_code TEXT,
      exchange_rate REAL,
      estimated_gdp REAL,
      flag_url TEXT,
      last_refreshed_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await db.exec(`
    CREATE TABLE IF NOT EXISTS refresh_status (
      id INTEGER PRIMARY KEY DEFAULT 1,
      last_refreshed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      total_countries INTEGER DEFAULT 0
    )
  `);

  await db.run(`INSERT OR IGNORE INTO refresh_status (id) VALUES (1)`);
  
  console.log('Database initialized');
}

// POST /countries/refresh
app.post('/countries/refresh', async (req, res) => {
  try {
    // Fetch countries
    const countriesResponse = await axios.get(
      'https://restcountries.com/v2/all?fields=name,capital,region,population,flag,currencies',
      { timeout: 10000 }
    );

    // Fetch exchange rates
    const ratesResponse = await axios.get(
      'https://open.er-api.com/v6/latest/USD',
      { timeout: 10000 }
    );

    const countries = countriesResponse.data;
    const rates = ratesResponse.data.rates;

    await db.run('BEGIN TRANSACTION');

    try {
      for (const country of countries) {
        let currencyCode = null;
        let exchangeRate = null;
        let estimatedGdp = null;

        if (country.currencies && country.currencies.length > 0) {
          currencyCode = country.currencies[0].code;

          if (rates[currencyCode]) {
            exchangeRate = rates[currencyCode];
            const randomMultiplier = Math.random() * (2000 - 1000) + 1000;
            estimatedGdp = (country.population * randomMultiplier) / exchangeRate;
          }
        } else {
          estimatedGdp = 0;
        }

        await db.run(`
          INSERT INTO countries (name, capital, region, population, currency_code, exchange_rate, estimated_gdp, flag_url, last_refreshed_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
          ON CONFLICT(name) DO UPDATE SET
            capital = excluded.capital,
            region = excluded.region,
            population = excluded.population,
            currency_code = excluded.currency_code,
            exchange_rate = excluded.exchange_rate,
            estimated_gdp = excluded.estimated_gdp,
            flag_url = excluded.flag_url,
            last_refreshed_at = datetime('now')
        `, [
          country.name,
          country.capital || null,
          country.region || null,
          country.population,
          currencyCode,
          exchangeRate,
          estimatedGdp,
          country.flag || null
        ]);
      }

      await db.run(`
        UPDATE refresh_status 
        SET last_refreshed_at = datetime('now'),
            total_countries = ?
        WHERE id = 1
      `, [countries.length]);

      await db.run('COMMIT');

      res.json({
        message: 'Countries refreshed successfully',
        total_countries: countries.length
      });

    } catch (error) {
      await db.run('ROLLBACK');
      throw error;
    }

  } catch (error) {
    if (error.code === 'ECONNABORTED' || error.message.includes('timeout')) {
      return res.status(503).json({
        error: 'External data source unavailable',
        details: 'Could not fetch data from external API'
      });
    }

    res.status(503).json({
      error: 'External data source unavailable',
      details: error.message
    });
  }
});

// GET /countries
app.get('/countries', async (req, res) => {
  try {
    const { region, currency, sort } = req.query;

    let query = 'SELECT * FROM countries WHERE 1=1';
    const params = [];

    if (region) {
      query += ' AND region = ?';
      params.push(region);
    }

    if (currency) {
      query += ' AND currency_code = ?';
      params.push(currency);
    }

    if (sort === 'gdp_desc') {
      query += ' ORDER BY estimated_gdp DESC';
    } else if (sort === 'gdp_asc') {
      query += ' ORDER BY estimated_gdp ASC';
    }

    const rows = await db.all(query, params);
    res.json(rows);

  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /countries/:name
app.get('/countries/:name', async (req, res) => {
  try {
    const row = await db.get(
      'SELECT * FROM countries WHERE LOWER(name) = LOWER(?)',
      [req.params.name]
    );

    if (!row) {
      return res.status(404).json({ error: 'Country not found' });
    }

    res.json(row);

  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE /countries/:name
app.delete('/countries/:name', async (req, res) => {
  try {
    const result = await db.run(
      'DELETE FROM countries WHERE LOWER(name) = LOWER(?)',
      [req.params.name]
    );

    if (result.changes === 0) {
      return res.status(404).json({ error: 'Country not found' });
    }

    res.json({ message: 'Country deleted successfully' });

  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /status
app.get('/status', async (req, res) => {
  try {
    const row = await db.get('SELECT * FROM refresh_status WHERE id = 1');

    if (!row) {
      return res.json({
        total_countries: 0,
        last_refreshed_at: null
      });
    }

    res.json({
      total_countries: row.total_countries,
      last_refreshed_at: row.last_refreshed_at
    });

  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /countries/image - Returns error as image generation not available
app.get('/countries/image', async (req, res) => {
  res.status(404).json({ error: 'Summary image not found' });
});

// Initialize and start server
const PORT = process.env.PORT || 3000;

initDatabase().then(() => {
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}).catch(err => {
  console.error('Failed to initialize database:', err);
  process.exit(1);
});