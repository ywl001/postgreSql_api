// src/controllers/mapController.ts
import { Request, Response } from "express";
import pool, { getGeomColumns, getTableCols } from "../db"; // 确认你已经使用 PostgreSQL 的连接池

/**
 * 构造矩形范围的 POLYGON WKT
 */
function makeExtentPolygonWKT(minx: number, miny: number, maxx: number, maxy: number) {
  return `POLYGON((${minx} ${miny}, ${maxx} ${miny}, ${maxx} ${maxy}, ${minx} ${maxy}, ${minx} ${miny}))`;
}

/**
 * 查询矩形范围内的点
 */
// export async function getFeaturesInExtent(req: Request, res: Response) {
//   const { layer, minx, miny, maxx, maxy } = req.params;
//   // const scale = req.query.scale ? Number(req.query.scale) : undefined;

//   const polygonWKT = makeExtentPolygonWKT(+minx, +miny, +maxx, +maxy);

//   //获取地理列
//   const geomCols = await getGeomColumns(pool, layer);

//   //获取所有列
//   const cols = await getTableCols(pool, layer)

//   const normalCols = cols.filter(c => !geomCols.includes(c)); // 普通列

//   // console.log(cols,normalCols)
//   const geomSelects = geomCols.map(c => `ST_AsGeoJSON(${c}) AS ${c}_geojson`); // 地理列

//   const finalCols = [...normalCols, ...geomSelects];

//   // 3. 构建完整的 SQL Query 2 (通用查询)
//   let sql = `SELECT ${finalCols.join(', ')}
//            FROM ${layer}
//            WHERE ST_Intersects(geom, ST_GeomFromText($1, 4326)) 
//              AND is_delete = false`;

//   const params: any[] = [polygonWKT];

//   let paramIndex = 2;

//   // ⭐ display_scale 特殊处理
//   const displayScale = req.query.display_scale;
//   if (displayScale !== undefined) {
//     sql += ` AND display_scale >= $${paramIndex++}`;
//     params.push(parseInt(displayScale as string));
//   }

//   // ⭐ extra 就是所有额外的查询条件
//   const extra = { ...req.query };
//   delete extra['display_scale']; // 避免误处理

//   for (const key of Object.keys(extra)) {
//     const value = extra[key];

//     if (value === undefined || value === null || value === '') continue;

//     if (Array.isArray(value)) {
//       const placeholders = value.map(() => `$${paramIndex++}`).join(",");
//       sql += ` AND ${key} IN (${placeholders})`;
//       params.push(...value);
//     } else if (value === 'true') {
//       sql += ` AND ${key} is not null`;
//     } else {
//       sql += ` AND ${key} = $${paramIndex++}`;
//       params.push(value);
//     }
//   }

//   // console.log(sql)

//   const { rows } = await pool.query(sql, params);
//   const result = (rows as any[]).map(r => {
//     const newRow: any = { ...r }; // 先拷贝
//     Object.keys(r).forEach(key => {
//       if (key.endsWith('_geojson')) {
//         const originalKey = key.slice(0, -8); // 去掉 '_geojson'
//         // 对地理列处理，并且重命名
//         newRow[originalKey] = geoJsonToShape(newRow[key]);
//         delete newRow[key];
//       }
//     });
//     return newRow;
//   });
//   return result;
// }


export async function getFeaturesInExtent(req: Request, res: Response) {

  const { layer, minx, miny, maxx, maxy } = req.params;

  const polygonWKT = makeExtentPolygonWKT(+minx, +miny, +maxx, +maxy);

  // ===== 1. 获取字段 =====
  // 获取地理列和所有列
  const geomCols = await getGeomColumns(pool, layer);
  const cols = await getTableCols(pool, layer);

  // ===== 2. fields（字段选择）=====
  // 前端传了 fields 参数，优先使用；没有则默认全选，angular中的例子是 fields=id,name,category
  //   const extra = {
  //   fields: 'id,name,category'
  // }
  let selectCols: string[];

  if (req.query.fields) {

    const requested = (req.query.fields as string).split(',');

    // 防止非法字段
    selectCols = requested.filter(f => cols.includes(f));

  } else {
    selectCols = cols;
  }

  const normalCols = selectCols.filter(c => !geomCols.includes(c));
  const geomSelects = geomCols
    .filter(c => selectCols.includes(c))
    .map(c => `ST_AsGeoJSON(${c}) AS ${c}_geojson`);

  const finalCols = [...normalCols, ...geomSelects];

  // ===== 3. 基础 SQL =====
  let sql = `
    SELECT ${finalCols.join(', ')}
    FROM ${layer}
    WHERE ST_Intersects(geom, ST_GeomFromText($1,4326))
    AND is_delete = false
  `;

  const params: any[] = [polygonWKT];
  let paramIndex = 2;

  const query = { ...req.query };

  // 删除控制参数
  delete query.fields;
  delete query.limit;
  delete query.offset;
  delete query.sort;

  // ===== 4. 通用过滤 =====
  for (const key of Object.keys(query)) {

    const value = query[key];
    if (value === undefined || value === null || value === '') continue;

    // ARRAY
    if (key.endsWith('_array')) {

      const col = key.replace('_array', '');
      const values = Array.isArray(value) ? value : [value];

      sql += ` AND ${col} && $${paramIndex++}::text[]`;
      params.push(values);
      continue;
    }

    // LIKE
    if (key.endsWith('_like')) {

      const col = key.replace('_like', '');
      sql += ` AND ${col} ILIKE $${paramIndex++}`;
      params.push(`%${value}%`);
      continue;
    }

    // >=
    if (key.endsWith('_gte')) {

      const col = key.replace('_gte', '');
      sql += ` AND ${col} >= $${paramIndex++}`;
      params.push(value);
      continue;
    }

    // <=
    if (key.endsWith('_lte')) {

      const col = key.replace('_lte', '');
      sql += ` AND ${col} <= $${paramIndex++}`;
      params.push(value);
      continue;
    }

    // >
    if (key.endsWith('_gt')) {

      const col = key.replace('_gt', '');
      sql += ` AND ${col} > $${paramIndex++}`;
      params.push(value);
      continue;
    }

    // <
    if (key.endsWith('_lt')) {

      const col = key.replace('_lt', '');
      sql += ` AND ${col} < $${paramIndex++}`;
      params.push(value);
      continue;
    }

    // IN
    if (Array.isArray(value)) {

      const placeholders = value.map(() => `$${paramIndex++}`).join(',');
      sql += ` AND ${key} IN (${placeholders})`;
      params.push(...value);
      continue;
    }

    // IS NOT NULL
    if (value === 'true') {

      sql += ` AND ${key} IS NOT NULL`;
      continue;
    }

    // IS NULL
    if (value === 'false') {

      sql += ` AND ${key} IS NULL`;
      continue;
    }

    // =
    sql += ` AND ${key} = $${paramIndex++}`;
    params.push(value);

  }

  // ===== 5. 排序 =====
  if (req.query.sort) {

    const sort = req.query.sort as string;

    // 支持 id_desc / name_asc
    const [field, order] = sort.split('_');

    if (cols.includes(field)) {

      const dir = order === 'desc' ? 'DESC' : 'ASC';
      sql += ` ORDER BY ${field} ${dir}`;

    }
  }

  // ===== 6. 分页 =====
  if (req.query.limit) {

    sql += ` LIMIT ${Number(req.query.limit)}`;

  }

  if (req.query.offset) {

    sql += ` OFFSET ${Number(req.query.offset)}`;

  }

  // ===== 7. 执行 =====
  const { rows } = await pool.query(sql, params);
  const result = (rows as any[]).map(r => {
    const newRow: any = { ...r }; // 先拷贝
    Object.keys(r).forEach(key => {
      if (key.endsWith('_geojson')) {
        const originalKey = key.slice(0, -8); // 去掉 '_geojson'
        // 对地理列处理，并且重命名
        newRow[originalKey] = geoJsonToShape(newRow[key]);
        delete newRow[key];
      }
    });
    return newRow;
  });
  return result;
}

function geoJsonToShape(obj: any): any {
  if (!obj) return null;
  if (typeof obj === "string") obj = JSON.parse(obj);

  function convert(coords: any): any {
    if (typeof coords[0] === "number") {
      return { x: coords[0], y: coords[1] };
    }
    return coords.map(convert);
  }
  return convert(obj.coordinates);
}

/**
 * 根据人员ID获取其关联 mark / house / building 的位置
 */
export async function getPeoplePosition(req: Request, res: Response) {
  const { id } = req.params;
  const peopleId = Number(id);

  if (isNaN(peopleId)) {
    return res.status(400).json({ success: false, message: "无效的人员ID" });
  }

  // mark 查询，增加 department、job 字段
  const markQuery = `
    SELECT m.id, m.name, m.display_scale, pm.department, pm.title,
           ST_AsGeoJSON(m.geom) AS geojson, ST_GeometryType(m.geom) AS geom_type, 
           'mark' AS table_name
    FROM mark m
    JOIN people_mark pm ON m.id = pm.mark_id
    WHERE pm.people_id = $1 and pm.is_delete=false
  `;

  // house 查询，不变
  const houseQuery = `
    SELECT h.id, h.name, h.display_scale,
           ST_AsGeoJSON(h.geom) AS geojson, ST_GeometryType(h.geom) AS geom_type, 
           'house' AS table_name
    FROM house h
    JOIN people_house ph ON h.id = ph.house_id
    WHERE ph.people_id = $1 and ph.is_delete=false
  `;

  // building 查询，增加 room_number 字段
  const buildingQuery = `
    SELECT b.id, b.name, b.display_scale, pb.room_number,
           ST_AsGeoJSON(b.geom) AS geojson, ST_GeometryType(b.geom) AS geom_type, 
           'building' AS table_name
    FROM building b
    JOIN people_building pb ON b.id = pb.building_id
    WHERE pb.people_id = $1 and pb.is_delete=false
  `;

  // jl_house 查询，不变
  const jlHouseQuery = `
    SELECT h.id, h.name, h.display_scale,
           ST_AsGeoJSON(h.geom) AS geojson, ST_GeometryType(h.geom) AS geom_type, 
           'jl_house' AS table_name
    FROM jl_house h
    JOIN people_jl_house ph ON h.id = ph.jl_house_id
    WHERE ph.people_id = $1 and ph.is_delete=false
  `;

  const queries = [
    { key: 'mark', sql: markQuery },
    { key: 'house', sql: houseQuery },
    { key: 'building', sql: buildingQuery },
    { key: 'jl_house', sql: jlHouseQuery },
  ];

  const results: Record<string, any[]> = {};

  for (const { key, sql } of queries) {
    const result = await pool.query(sql, [peopleId]);
    results[key] = result.rows.map((r: any) => {
      const { geojson, ...rest } = r;
      return { ...rest, shape: geoJsonToShape(r.geojson) };
    });
  }

  return results
}

/**
 * 根据名称查询 mark / house / building
 */
export async function getPosition(req: Request, res: Response) {
  const { name } = req.params;
  if (!name) {
    return res.status(400).json({ success: false, message: "缺少名称参数" });
  }

  const markQuery = `
    SELECT  id,name, display_scale, ST_AsGeoJSON(geom) AS geojson, ST_GeometryType(geom) AS geom_type, 'mark' as table_name
    FROM mark
    WHERE name LIKE '%' || $1 || '%'
  `;

  const houseQuery = `
    SELECT id,name,display_scale, ST_AsGeoJSON(geom) AS geojson, ST_GeometryType(geom) AS geom_type, 'house' as table_name
    FROM house
    WHERE name LIKE '%' || $1 || '%'
  `;

  const buildingQuery = `
    SELECT id,name,display_scale, ST_AsGeoJSON(geom) AS geojson, ST_GeometryType(geom) AS geom_type , 'building' as table_name
    FROM building
    WHERE name LIKE '%' || $1 || '%'
  `;

  const jlHouseQuery = `
  SELECT id,name,display_scale, ST_AsGeoJSON(geom) AS geojson, ST_GeometryType(geom) AS geom_type , 'jl_house' as table_name
  FROM jl_house 
  WHERE name LIKE '%' || $1 || '%'
`;

  let result = await pool.query(markQuery, [name]);
  const markResults = (result.rows as any[]).map(r => {
    const { geojson, ...rest } = r;
    return { ...rest, shape: geoJsonToShape(r.geojson) };
  });

  result = await pool.query(houseQuery, [name]);
  const houseResults = (result.rows as any[]).map(r => {
    const { geojson, ...rest } = r;
    return { ...rest, shape: geoJsonToShape(r.geojson) };
  });

  result = await pool.query(buildingQuery, [name]);
  const buildingResults = (result.rows as any[]).map(r => {
    const { geojson, ...rest } = r;
    return { ...rest, shape: geoJsonToShape(r.geojson) };
  });

  result = await pool.query(jlHouseQuery, [name]);
  const jlHouseResults = (result.rows as any[]).map(r => {
    const { geojson, ...rest } = r;
    return { ...rest, shape: geoJsonToShape(r.geojson) };
  });

  return {
    mark: markResults,
    house: houseResults,
    building: buildingResults,
    jl_house: jlHouseResults
  };
}

export async function getZhianPosition(req: Request, res: Response) {
  const { name } = req.params;
  if (!name) {
    return res.status(400).json({ success: false, message: "缺少名称参数" });
  }

  const markQuery = `
    SELECT  id,name, ST_AsGeoJSON(geom) AS geojson, ST_GeometryType(geom) AS geom_type, 'zhian' as table_name
    FROM zhian
    WHERE name LIKE '%' || $1 || '%'
  `;

  let result = await pool.query(markQuery, [name]);
  console.log(result.rows)
  const markResults = (result.rows as any[]).map(r => {
    const { geojson, ...rest } = r;
    return { ...rest, shape: geoJsonToShape(r.geojson) };
  });

  return markResults
}


export async function getBuildingIdsByNames(req: Request, res: Response) {
  const { names } = req.body;
  if (!Array.isArray(names) || names.length === 0) {
    return res.status(400).json({ success: false, message: "缺少楼栋名称参数" });
  }

  // 一次性查出所有匹配结果
  const { rows } = await pool.query(
    'SELECT id, name FROM building WHERE name = ANY($1)',
    [names]
  );

  const results: any[] = [];
  for (const name of names) {
    const matched = rows.filter(r => r.name === name);
    if (matched.length === 1) {
      results.push({ name, id: matched[0].id });
    } else if (matched.length === 0) {
      results.push({ name, id: null, reason: '未找到该楼栋' });
    } else {
      results.push({ name, id: null, reason: '匹配到多条记录' });
    }
  }

  res.json(results);
}

export async function getTownByPoint(req: Request, res: Response) {
  const { lng, lat } = req.params;

  const townSql = `
      SELECT name
      FROM town
      WHERE ST_Contains(
          geom,
          ST_SetSRID(ST_Point($1, $2), 4326)
      )
      LIMIT 1;
  `;
  const townResult = await pool.query(townSql, [lng, lat]);

  if (townResult.rows.length === 0) {
    // 将会被 handleRequest 捕获
    throw new Error("该点不在孟津区范围，不属于任何乡镇");
  }

  const townName = townResult.rows[0].name;

  const villageSql = `
      SELECT *,ST_AsGeoJSON(geom) AS geojson 
      FROM village
      WHERE town = $1
      ORDER BY name;
  `;
  const { rows } = await pool.query(villageSql, [townName]);

  const result = (rows as any[]).map(r => {
    const { geojson, geom, ...rest } = r;
    return { ...rest, shape: geoJsonToShape(r.geojson) };
  });


  return {
    town: townName,
    villages: result,
  };
}

export async function getTownByName(req: Request, res: Response) {
  const { name } = req.params;
  console.log(name)

  const townSql = `
      SELECT ST_AsGeoJSON(geom) as geom,name
      FROM town
      WHERE name = $1 LIMIT 1;
  `;
  const townResult = await pool.query(townSql, [name]);
  if (townResult.rows.length === 0) {
    // 将会被 handleRequest 捕获
    throw new Error("未查询到该乡镇");
  }
  const town = townResult.rows[0];

  town.geom = geoJsonToShape(town.geom)

  res.json(town)
}

export async function getSymbols(req: Request, res: Response) {
  const { category } = req.query;
  console.log(category)
  const { rows } = await pool.query(
    'SELECT * from symbol',
  );
  return rows
}

export async function getZhianStatus(req: Request, res: Response) {

  const { ids } = req.body; // [1,2,3...]

  if (!ids || ids.length === 0) {
    return [];
  }

  const sql = `
    SELECT DISTINCT ON (zhian_id)
      zhian_id,
      problem
    FROM zhian_inspection
    WHERE zhian_id = ANY($1)
    ORDER BY zhian_id, create_time DESC
  `;

  const { rows } = await pool.query(sql, [ids]);

  return rows;
}



