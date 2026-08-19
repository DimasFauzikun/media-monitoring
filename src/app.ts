import express from 'express';
import { bulkIngest, searchMentions, getStats } from './controllers/mentions';

const app = express();
app.use(express.json());

// Pastikan endpoint ini terdaftar
app.post('/internal/mentions/bulk', bulkIngest);
app.get('/mentions', searchMentions);
app.get('/stats', getStats); // <-- Tambahkan baris ini jika belum ada

export default app;