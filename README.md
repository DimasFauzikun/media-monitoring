# Media Monitoring Backend API

A production-ready RESTful backend service built with Node.js, Express, TypeScript, and PostgreSQL for ingesting, querying, and aggregating media mention data.

---

## How to Run (From Clone to Working Endpoint)

Follow these steps sequentially to set up and run the service locally.

### 1. Prerequisites

- Node.js (v18 or higher)
- PostgreSQL (v12 or higher)

### 2. Clone & Install Dependencies

```bash
git clone <your-repository-url>
cd media-monitoring
npm install
```

### 3. Database Setup

1. Log in to PostgreSQL and create the database:

```sql
CREATE DATABASE media_monitoring;
```

2. Execute the schema migration file to create tables and indexes:

```bash
psql -U postgres -d media_monitoring -f sql/schema.sql
```

### 4. Environment Configuration

Create a `.env` file in the root directory (refer to `.env.example`):

```env
PORT=3000
DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=your_postgres_password
DB_NAME=media_monitoring
DATABASE_URL=postgres://postgres:your_postgres_password@localhost:5432/media_monitoring
```

### 5. Start the Application

Run the development server using `tsx`:

```bash
npm run dev
```

The server will start listening on:

```text
http://127.0.0.1:3000
```

### 6. Verify Endpoints (PowerShell)

#### Bulk Ingestion

```powershell
Invoke-RestMethod -Uri "http://127.0.0.1:3000/internal/mentions/bulk" -Method POST -InFile "seed_mentions.json" -ContentType "application/json"
```

#### Search Mentions

```powershell
Invoke-RestMethod -Uri "http://127.0.0.1:3000/mentions?q=pelayanan&source=twitter" -Method GET
```

#### Aggregation Stats

```powershell
Invoke-RestMethod -Uri "http://127.0.0.1:3000/stats?group_by=source" -Method GET
```

---

## Schema & Data Modeling

### Table Structure (`mentions`)

```sql
CREATE TABLE IF NOT EXISTS mentions (
    id SERIAL PRIMARY KEY,
    external_id VARCHAR(255),
    source VARCHAR(50) NOT NULL,
    title TEXT,
    content TEXT NOT NULL,
    url TEXT,
    author VARCHAR(255),
    published_at TIMESTAMPTZ,
    engagement INT DEFAULT 0,
    content_hash CHAR(64) UNIQUE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_mentions_published_at ON mentions(published_at DESC NULLS LAST);
CREATE INDEX idx_mentions_source ON mentions(source);
```

### Why Modelled This Way?

1. **Separation of Primary Key (`id`) and Business ID (`external_id`)**  
   `external_id` comes from upstream raw data and can be null or non-unique across different platforms. An auto-incrementing surrogate `id` guarantees consistent internal relational references.

2. **`TIMESTAMPTZ` for `published_at`**  
   Media mentions span multiple time zones. Storing UTC timestamps with timezone awareness prevents region display bugs.

3. **Dedicated Performance Indexes**  
   Indexes were placed on `published_at` and `source` to accelerate search filters (`WHERE source = ...`) and sorting operations (`ORDER BY published_at DESC`).

---

## Duplicate-Detection Rule

### Rule Definition

A mention is defined as a duplicate if it shares the exact same combination of **`source`**, **`title`**, and **`content`**.

Before insertion, the application generates a SHA-256 string hash:

```text
content_hash = SHA256(source || title || content)
```

Database insertion uses atomic conflict resolution:

```sql
INSERT INTO mentions (...) VALUES (...)
ON CONFLICT (content_hash) DO NOTHING;
```

### Why This Rule?

- **Upstream ID Unreliability:** Ingested data feeds from multiple scrapers often lack reliable external IDs or generate random IDs for identical news articles.
- **Content Integrity:** Media articles duplicated across syndication platforms typically keep the exact title and body content. SHA-256 produces a fixed 64-character hash string, making unique index lookups extremely fast compared to full-text comparisons.

---

## Assumptions Made

1. **Query Filtering (`q`)**  
   Assumed case-insensitive substring matching (`ILIKE`) across both `title` and `content` columns simultaneously.

2. **Date Format**  
   Assumed incoming date parameters (`from`, `to`) follow standard ISO 8601 strings, for example:

   ```text
   2024-01-01T00:00:00Z
   ```

3. **Payload Structure**  
   Assumed bulk ingestion receives a JSON array of raw mention objects.

---

## Trade-offs Accepted

### 1. Row-by-Row Transaction Loop vs. Single Multi-Row `INSERT`

- **Trade-off:** Iterating with individual `pool.query()` calls inside a loop during bulk ingestion.
- **Why:** Simplifies tracking exact numbers of `inserted` vs. `ignored_duplicates` using PostgreSQL `rowCount`. For massive production volume (10k+ rows/sec), a single parameterized `unnest`/multi-row `INSERT` would be refactored for speed.

### 2. `ILIKE` Pattern Matching vs. PostgreSQL Full-Text Search (`TSVECTOR`)

- **Trade-off:** Used standard `ILIKE %q%` instead of PostgreSQL TSVector / GIN indexes.
- **Why:** Sufficient for small-to-medium dataset benchmarks without requiring complex language stemming dictionaries or database-specific extensions.

---

## Development Time & Sessions

- **Total Hours Spent:** ~4 to 5 hours
- **Number of Sessions:** 2 sessions
  - **Session 1 (2.5 hrs):** Schema design, normalizer logic, idempotency implementation, and bulk ingestion endpoint.
  - **Session 2 (2 hrs):** Search/filtering logic, stats aggregation queries, environment bug fixing (`tsx` & `dotenv`), and API testing.

---

## "With Another Week, I Would…"

1. **Implement PostgreSQL Full-Text Search**  
   Upgrade `title` and `content` searching to `tsvector` with `GIN` indexing for sub-millisecond keyword queries on large datasets.

2. **Add Input Validation Schema**  
   Integrate `Zod` or `Joi` middleware to validate incoming JSON payloads and query parameters before reaching controller logic.

3. **Database Migration Tooling**  
   Replace raw SQL script executions with a structured migration framework like `db-migrate` or `Prisma Migrations`.

4. **Automated Integration Tests**  
   Write automated test suites using `Jest` and `Supertest` to test endpoints and edge-case duplicate payloads automatically.
