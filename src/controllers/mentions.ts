import { Request, Response } from 'express';
import { pool } from '../config/db';
import { normalizeMention, RawMention } from '../utils/normalizer';

export const bulkIngest = async (req: Request, res: Response) => {
  try {
    const records: RawMention[] = req.body;
    if (!Array.isArray(records)) {
      return res.status(400).json({ error: 'Payload harus berupa array/list' });
    }

    let insertedCount = 0;

    for (const raw of records) {
      const item = normalizeMention(raw);

      const query = `
        INSERT INTO mentions 
        (external_id, source, title, content, url, author, published_at, engagement, content_hash)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        ON CONFLICT (content_hash) DO NOTHING;
      `;

      const values = [
        item.external_id,
        item.source,
        item.title,
        item.content,
        item.url,
        item.author,
        item.published_at,
        item.engagement,
        item.content_hash,
      ];

      const result = await pool.query(query, values);
      insertedCount += result.rowCount || 0;
    }

    return res.status(200).json({
      message: 'Ingestion selesai',
      total_received: records.length,
      inserted: insertedCount,
      ignored_duplicates: records.length - insertedCount,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
};

export const searchMentions = async (req: Request, res: Response) => {
  try {
    const { q, source, from, to, page = 1, limit = 10 } = req.query;

    const pageNum = parseInt(page as string, 10);
    const limitNum = parseInt(limit as string, 10);
    const offset = (pageNum - 1) * limitNum;

    const conditions: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (q) {
      // Perbaikan: Tambahkan spasi pada ILIKE $${paramIndex}
      conditions.push(`(title ILIKE $${paramIndex} OR content ILIKE $${paramIndex})`);
      values.push(`%${q}%`);
      paramIndex++;
    }

    if (source) {
      conditions.push(`source ILIKE $${paramIndex}`);
      values.push(source);
      paramIndex++;
    }

    if (from) {
      conditions.push(`published_at >= $${paramIndex}`);
      values.push(from);
      paramIndex++;
    }
    if (to) {
      conditions.push(`published_at <= $${paramIndex}`);
      values.push(to);
      paramIndex++;
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    // Perbaikan: Tambahkan spasi pada OFFSET $${paramIndex + 1}
    const query = `
      SELECT id, external_id, source, title, content, url, author, published_at, engagement
      FROM mentions
      ${whereClause}
      ORDER BY published_at DESC NULLS LAST, id DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1};
    `;

    const dataValues = [...values, limitNum, offset];
    const { rows } = await pool.query(query, dataValues);

    return res.status(200).json({
      page: pageNum,
      limit: limitNum,
      data: rows,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
};

export const getStats = async (req: Request, res: Response) => {
  try {
    const { group_by } = req.query;

    let query = '';

    if (group_by === 'source') {
      query = `
        SELECT source, COUNT(*)::int as count 
        FROM mentions 
        GROUP BY source 
        ORDER BY count DESC;
      `;
    } else if (group_by === 'day') {
      query = `
        SELECT TO_CHAR(published_at, 'YYYY-MM-DD') as day, COUNT(*)::int as count 
        FROM mentions 
        WHERE published_at IS NOT NULL 
        GROUP BY day 
        ORDER BY day ASC;
      `;
    } else {
      return res.status(400).json({ error: "Parameter 'group_by' harus bernilai 'source' atau 'day'" });
    }

    const { rows } = await pool.query(query);
    return res.status(200).json({ data: rows });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
};