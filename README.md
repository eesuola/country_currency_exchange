# Country Currency & Exchange API

RESTful API that fetches country data, stores it in MySQL, and provides CRUD operations.

## Quick Setup

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment
Create a `.env` file:
```
PORT=3000
DB_HOST=your_mysql_host
DB_USER=your_mysql_user
DB_PASSWORD=your_mysql_password
DB_NAME=countries_db
```

### 3. Run Locally
```bash
npm start
```

## API Endpoints

### POST /countries/refresh
Fetches countries and exchange rates, stores in database
```bash
curl -X POST https://yourapp.com/countries/refresh
```

### GET /countries
Get all countries (supports filters)
```bash
# All countries
curl https://yourapp.com/countries

# Filter by region
curl https://yourapp.com/countries?region=Africa

# Filter by currency
curl https://yourapp.com/countries?currency=NGN

# Sort by GDP
curl https://yourapp.com/countries?sort=gdp_desc
```

### GET /countries/:name
Get single country by name
```bash
curl https://yourapp.com/countries/Nigeria
```

### DELETE /countries/:name
Delete a country record
```bash
curl -X DELETE https://yourapp.com/countries/Nigeria
```

### GET /status
Get total countries and last refresh time
```bash
curl https://yourapp.com/status
```

### GET /countries/image
Get summary image (PNG)
```bash
curl https://yourapp.com/countries/image --output summary.png
```

## Deployment

### Railway (Recommended)
```bash
npm i -g @railway/cli
railway login
railway init
railway up
```

Add environment variables in Railway dashboard.

### Heroku
```bash
heroku create your-app-name
heroku addons:create jawsdb:kitefin
git push heroku main
```

## Dependencies
- express: Web framework
- mysql2: MySQL database driver
- axios: HTTP client
- dotenv: Environment variables
- canvas: Image generation

## Database
MySQL database with automatic table creation on startup.

## Tech Stack
- Node.js
- Express.js
- MySQL
- Canvas (for image generation)