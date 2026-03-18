// src/controllers/curdController.ts
import { Request, Response } from "express";
import pool, { getGeomColumns } from "../db"; // PostgreSQL 连接池


// 允许操作的表白名单
const allowTables = ['people','mark', 
  'building', 
  'image',
  'people_mark',
  'people_building',
  'people_house',
  'people_jl_house',
  'people_photo',
  'police_room',
  'people_police_room',
  'jl_house',
  'camera',
  'symbol',
  'people_focus',
  'house',
  'zhian',
  'people_zhian',
];

// 特殊字段处理
function processValue(col: string, val: any) {
  if (col === "include_villages" && Array.isArray(val)) return JSON.stringify(val);
  return val?.trim?.() ?? val;
}

// ====================== CREATE ======================
export async function createRecord(req: Request, res: Response) {
  console.log('create',req.params.table)
  try {
    const table = req.params.table as string;
    const data = req.body;

    if (!allowTables.includes(table)) {
      return res.status(400).json({ error: "非法表名" });
    }

    // 获取表的几何列
    const geomCols = await getGeomColumns(pool, table, "mengjin");

    const entries = Object.entries(data).filter(([_, v]) => v !== undefined);
    const columns = entries.map(([k]) => k);
    const values = entries.map(([k, v]) => processValue(k, v));

    if (columns.length === 0) return res.status(400).json({ error: "没有可插入字段" });

    const placeholders = columns.map((col, idx) =>
      geomCols.includes(col) ? `ST_GeomFromText($${idx + 1},4326)` : `$${idx + 1}`
    );

    const sql = `INSERT INTO ${table} (${columns.join(",")}) VALUES (${placeholders.join(",")}) RETURNING id`;
    console.log(sql,values)
    const { rows } = await pool.query(sql, values);

    res.json({ message: "插入成功", id: rows[0].id });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
}

// ====================== UPDATE ======================
export async function updateRecord(req: Request, res: Response) {
  try {
    const table = req.params.table as string;
    const id = req.params.id;
    const data = req.body;

    if (!allowTables.includes(table)) {
      return res.status(400).json({ error: "非法表名" });
    }

    const entries = Object.entries(data).filter(([_, v]) => v !== undefined);
    if (entries.length === 0) return res.status(400).json({ error: "没有可更新字段" });

    const geomCols = await getGeomColumns(pool, table, "mj_geo");

    const updates = entries
      .map(([col], idx) =>
        geomCols.includes(col) ? `${col} = ST_GeomFromText($${idx + 1},4326)` : `${col} = $${idx + 1}`
      )
      .join(", ");

    const values = entries.map(([k, v]) => processValue(k, v));
    values.push(id); // id 放最后

    const sql = `UPDATE ${table} SET ${updates} WHERE id = $${entries.length + 1}`;
    const result = await pool.query(sql, values);

    res.json({ message: "更新成功", rowCount: result.rowCount });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
}

// ====================== DELETE ======================
export async function deleteRecord(req: Request, res: Response) {
  try {
    const table = req.params.table as string;
    const id = req.params.id;

    if (!allowTables.includes(table)) {
      return res.status(400).json({ error: "非法表名" });
    }

    const sql = `DELETE FROM ${table} WHERE id = $1`;
    const result = await pool.query(sql, [id]);

    res.json({ message: "删除成功", rowCount: result.rowCount });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
}

// export async function deleteImage(req: Request, res: Response) {
//   try {
//     const table = req.params.table as string;
//     const id = req.params.id;

//     if (!allowTables.includes(table)) {
//       return res.status(400).json({ error: "非法表名" });
//     }

//     let filePath: string | null = null;
//     let thumbPath: string | null = null;

//     const { rows } = await pool.query(`SELECT image_url,thumb_url FROM ${table} WHERE id = $1`, [id]);
//     if (rows.length > 0) {
//       const imageUrl = rows[0].image_url;
//       const thumbUrl = rows[0].thumb_url;
//       filePath = path.join(ROOT_UPLOAD_DIR, imageUrl);
//       thumbPath = path.join(ROOT_UPLOAD_DIR, thumbUrl);
//     }

//     const sql = `DELETE FROM ${table} WHERE id = $1`;
//     const result = await pool.query(sql, [id]);

//     if (filePath) {
//       fs.unlink(filePath, (err) => {
//         if (err) console.error("删除文件失败", err);
//         else console.log("本地文件已删除", filePath);
//       });
//       fs.unlink(thumbPath,(err)=>{
//         if (err) console.error("删除文件失败", err);
//         else console.log("本地文件已删除", filePath);
//       })
//     }

//     res.json({ message: "删除成功", rowCount: result.rowCount });
//   } catch (err) {
//     res.status(500).json({ error: (err as Error).message });
//   }
// }

// ====================== UPLOAD ======================


