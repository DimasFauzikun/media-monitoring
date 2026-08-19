import { Pool } from 'pg';
import dotenv from 'dotenv';

// Wajib dipanggil paling atas agar variabel .env terbaca
dotenv.config();

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgres://postgres:dimasfauzi@localhost:5432/media_monitoring',
});