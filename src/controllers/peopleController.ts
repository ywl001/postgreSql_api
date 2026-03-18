import { Request, Response } from "express";
import pool from "../db";

const relationMap = {
  mark: {
    table: "people_mark",
    foreignKey: "mark_id",
    extraFields: ["department", "title", "is_manager", "is_renter"]
  },
  house: {
    table: "people_house",
    foreignKey: "house_id",
    extraFields: ["is_delete"]
  },
  building: {
    table: "people_building",
    foreignKey: "building_id",
    extraFields: ["room_number", "is_delete"]
  },
  jl_house: {
    table: "people_jl_house",
    foreignKey: "jl_house_id",
    extraFields: []
  },
  police_room: {
    table: "people_police_room",
    foreignKey: "police_room_id",
    extraFields: ["title"]
  },
  zhian: {
    table: "people_zhian",
    foreignKey: "zhian_id",
    extraFields: ["title"]
  }
} as const;

export async function getRelationPeople(req: Request, res: Response) {
  const table = req.params.table;
  const relationId = Number(req.params.id);
  const config = relationMap[table];
  if (!config) throw new Error("未知的关联类型：" + table);
  if (isNaN(relationId)) throw new Error("参数错误：id 必须是数字");

  const alias = "rel";

  const extra = config.extraFields.length
    ? ", " + config.extraFields.map(f => `${alias}.${f}`).join(", ")
    : "";

  const sql = `
    SELECT 
      p.*,
      ${alias}.id AS relation_id,
      '${config.table}' AS relation_table
      ${extra}
    FROM ${config.table} ${alias}
    LEFT JOIN people p ON ${alias}.people_id = p.id
    WHERE ${alias}.${config.foreignKey} = $1
      AND ${alias}.is_delete = false
  `;

  console.log(sql, relationId)

  const { rows } = await pool.query(sql, [relationId]);
  return rows;
}

export async function getHomePeoples(req: Request, res: Response) {
  const peopleId = Number(req.params.id);
  if (isNaN(peopleId)) throw new Error("参数错误：id 必须是数字");

  const sql = `SELECT p.*, ph2.relation
                FROM people_home ph
                JOIN people_home ph2 ON ph.home_number = ph2.home_number
                JOIN people p ON ph2.people_id = p.id
                WHERE ph.people_id = $1 and ph.is_delete = false;`;
  const { rows } = await pool.query(sql, [peopleId]);
  return rows;
}

/** 查询某人的父母和子女 */
export async function getPeopleRelative(req: Request, res: Response) {
  const personId = Number(req.params.id);
  if (isNaN(personId)) throw new Error("参数错误：id 必须是数字");

  const personRes = await pool.query("SELECT * FROM people WHERE id = $1", [personId]);
  const person = personRes.rows[0];
  if (!person) throw new Error("人员不存在");

  // 查询父母
  const parentPids: string[] = [];
  if (person.father_id) parentPids.push(person.father_id);
  if (person.mother_id) parentPids.push(person.mother_id);

  let parents: any[] = [];
  if (parentPids.length > 0) {
    const placeholders = parentPids.map((_, i) => `$${i + 1}`).join(",");
    const sql = `SELECT id, pid, name, sex, birthday, father_id, mother_id 
                 FROM people WHERE pid IN (${placeholders})`;
    const { rows } = await pool.query(sql, parentPids);
    parents = rows;
  }

  // 查询子女
  const { rows: children } = await pool.query(
    `SELECT id, pid, name, sex, birthday, father_id, mother_id 
     FROM people WHERE father_id = $1 OR mother_id = $1`,
    [person.pid]
  );

  return { parents, children };
}

/** 获取父母 */
export async function getParents(req: Request, res: Response) {
  const personId = Number(req.params.id);
  if (isNaN(personId)) throw new Error("参数错误：id 必须是数字");

  const personRes = await pool.query("SELECT father_id, mother_id FROM people WHERE id = $1", [personId]);
  const person = personRes.rows[0];
  if (!person) return [];

  const parentPIDs = [person.father_id, person.mother_id].filter(Boolean);
  if (parentPIDs.length === 0) return [];

  const placeholders = parentPIDs.map((_, i) => `$${i + 1}`).join(",");
  const sql = `SELECT id, pid, name, sex, birthday, father_id, mother_id FROM people WHERE pid IN (${placeholders})`;
  const { rows } = await pool.query(sql, parentPIDs);
  return rows;
}

/** 获取子女 */
export async function getChildren(req: Request, res: Response) {
  const personId = Number(req.params.id);
  if (isNaN(personId)) throw new Error("参数错误：id 必须是数字");

  const personRes = await pool.query("SELECT pid FROM people WHERE id = $1", [personId]);
  const person = personRes.rows[0];
  if (!person || !person.pid) return [];

  const sql = `
    SELECT id, pid, name, sex, birthday, father_id, mother_id
    FROM people
    WHERE father_id = $1 OR mother_id = $1
  `;
  const { rows } = await pool.query(sql, [person.pid]);
  return rows;
}

/** 搜索人员 */
export async function searchPeople(req: Request, res: Response) {
  const { inputType, input } = req.body;
  console.log('search people', input)

  let whereClause = "";
  let params: any[] = [];

  switch (inputType) {
    case 'birthday':
    case 'pid':
      whereClause = `${inputType} = $1`;
      params = [input];
      break;
    case 'tel':
      whereClause = `$1 = any(${inputType})`;
      params = [input];
      break;
    case 'name_pinyin':
      const pinyin = input.replace(/\*/g, "%");
      whereClause = "LOWER(name_pinyin) LIKE LOWER($1)";
      params = [pinyin];
      break;
    case 'name':
      const keyword = input.replace(/\*/g, "%");
      whereClause = "name ILIKE $1";
      params = [keyword];
      break;
    case 'digital':
      whereClause = "pid ILIKE $1 OR telephone ILIKE $2";
      params = [`%${input}%`, `%${input}%`];
      break;
    default:
      return res.status(400).json({ success: false, message: "无效的查询类型" });
  }

  const sql = `
    SELECT * FROM people
    WHERE ${whereClause}
  `;

  console.log(sql)

  const { rows } = await pool.query(sql, params);
  return rows;
}

/** 获取人员的附加数据（重点人员） */
export async function getPeopleFocusData(req: Request, res: Response) {
  const personId = Number(req.params.id);
  if (isNaN(personId)) throw new Error("参数错误：id 必须是数字");

  const sql = `
    select * from people_focus
    WHERE people_id = $1
  `;
  const { rows } = await pool.query(sql, [personId]);
  return rows;
}

export async function getUserFocusPeople(req: Request, res: Response) {
  const userId = Number(req.params.userId);
  if (isNaN(userId)) throw new Error("参数错误：id 必须是数字");

  const sql = `
   SELECT * FROM people where id in (SELECT people_id FROM people_focus where create_user = $1)
  `;
  const { rows } = await pool.query(sql, [userId]);
  return rows;
}



