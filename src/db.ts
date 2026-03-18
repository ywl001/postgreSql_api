import { Pool } from "pg";

const pool = new Pool({
  host: "localhost",
  port: 5432,
  user: "postgres",
  password: "123",
  database: "mengjin",
  max: 10,
});

const geomCache = new Map<string, string[]>();
const tableColsCache = new Map<string, string[]>()

/** 获取表中几何字段列表（带缓存） */
export async function getGeomColumns(pool: Pool, table: string, schema: string = "public"): Promise<string[]> {
  if (geomCache.has(table)) return geomCache.get(table)!;

  const sql = `
    SELECT column_name
    FROM information_schema.columns
    WHERE table_schema = $1
      AND table_name = $2
      AND udt_name = 'geometry'
  `;
  const { rows } = await pool.query(sql, [schema, table]);
  const geomCols = rows.map(r => r.column_name);
  geomCache.set(table, geomCols);
  return geomCols;
}

export async function getTableCols(pool: Pool, table: string, schema: string = "public"): Promise<string[]> {
  if (tableColsCache.has(table)) return tableColsCache.get(table)!;

  const sql = `
    SELECT column_name
    FROM information_schema.columns
    WHERE table_schema = $1
      AND table_name = $2;
  `;
  const { rows } = await pool.query(sql, [schema, table]);
  const cols = rows.map(r => r.column_name);
  tableColsCache.set(table, cols);
  return cols;
}

// 测试连接
export async function testConnection() {
  try {
    const client = await pool.connect();
    console.log("✅ PostgreSQL 连接成功！");
    client.release();
  } catch (error) {
    console.error("❌ PostgreSQL 连接失败：", error);
  }
}

export default pool;
