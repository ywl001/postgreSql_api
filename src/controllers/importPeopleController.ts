// controllers/buildingController.ts
import { Request, Response } from 'express';
import IDValidator from 'id-validator';
import pinyin from 'pinyin';
import pool from "../db";
import { createRecord } from './curdController';

// 初始化
const idValidator = new IDValidator();


interface InputRow {
  room_number: string;
  name: string;
  tel?: string;
  building_id: number
  pid?: string;
  mark_id: number;
  department: string;
  title: string
}

interface RequestBody {
  table_name: string;     // e.g., "test_people_building"
  id: number;
  data: InputRow[];
}

interface Report {
  total: number;
  success: number;
  discarded: Array<{
    room_number: string;
    name: string;
    tel: string;
    reason: string;
    pid?: string;
    error?: string;
  }>;
  insertedPeople: Array<{
    name: string;
    pid: string;
    people_id: number;
  }>;
  insertedBuilding: Array<{
    building_id: number;
    people_id: number;
    room_number: string;
  }>;
  insertedSameHome?: Array<{
    people_id: number;
    room_number: string;
  }>;
}

// controllers/buildingController.ts
export const importPeoples = async (req: Request, res: Response) => {
  const { data, with_same_home, table_name, create_user }: any = req.body;
  console.log(table_name, create_user)
  // === 1. 基础校验 ===
  if (!Array.isArray(data) || data.length === 0) {
    return res.status(400).json({ success: false, message: '参数错误' });
  }

  console.log(data.length)

  // === 2. 设置 SSE 响应头 ===
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const send = (event: string, data: any) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  let success = 0;
  let fail = 0;

  try {
    for (const row of data) {
      if (table_name === 'people_building') {
        await importBuildingRow(row, create_user, table_name, with_same_home, send);
      } else if (table_name === 'people_mark') {
        await importMarkRow(row, create_user, table_name, send);
      }
    }

    // === 全部完成 ===
    send('done', { success, fail });
    res.write('event: close\ndata: \n\n');
    res.end();

  } catch (err: any) {
    send('error', { message: err.message });
    res.end();
  }
};

async function importBuildingRow(
  row: InputRow,
  create_user: number,
  table_name: string,
  with_same_home: boolean,
  send: (event: string, data: any) => void
): Promise<void> {

  const { room_number, name, tel, building_id } = row;
  let pid: string | null = row.pid;

  try {
    // Step 0: 基础字段验证
    const validationErr = validateBuildingFields(row);
    if (validationErr) {
      send('fail', { table_name, building_id, room_number, name, tel, reason: validationErr });
      return;
    }

    // Step 1: 获取 / 解析身份证号
    pid = await getOrResolvePid(table_name, building_id, room_number, null, pid, tel, name);

    if (!pid) return;

    // Step 2: 验证身份证是否合法
    const pidErr = validatePid(pid);
    if (pidErr) {
      await logImportFail(table_name, building_id, room_number, null, name, pid, tel, pidErr);
      return;
    }

    // Step 3: 获取或创建人员
    const people_id = await getOrCreatePeople(pid, name, tel);

    // Step 4: 插入 people_building / people_house / people_xxx
    const res = await pool.query(
      `INSERT INTO ${table_name} (building_id, people_id, room_number,create_user)
       VALUES ($1, $2, $3,$4)
       ON CONFLICT (building_id, people_id, room_number) DO NOTHING
       RETURNING people_id`,
      [building_id, people_id, room_number, create_user]
    );

    if (res.rows.length > 0) {
      send('success', { name, room_number, people_id });
    } else {
      send('success', { name, room_number, people_id, note: '已存在' });
    }

    // Step 5: 同户插入
    if (with_same_home) {
      const homeRes = await pool.query(
        `SELECT home_number FROM people_home WHERE people_id = $1 and is_delete = false LIMIT 1`,
        [people_id]
      );

      if (homeRes.rows.length === 0) return;

      const home_number = homeRes.rows[0].home_number;

      const coRes = await pool.query(
        `SELECT people_id FROM people_home WHERE home_number = $1 AND people_id != $2`,
        [home_number, people_id]
      );

      for (const co of coRes.rows) {
        const ins = await pool.query(
          `INSERT INTO ${table_name} (building_id, people_id, room_number,create_user)
           VALUES ($1, $2, $3,$4)
           ON CONFLICT DO NOTHING
           RETURNING people_id`,
          [building_id, co.people_id, room_number, create_user]
        );

        if (ins.rows.length > 0) {
          send('samehome', { people_id: co.people_id, room_number });
        }
      }
    }

  } catch (err) {
    console.error(err);
    await logImportFail(table_name, building_id, room_number, null, name, pid, tel, '未知错误');
  }
}

async function importMarkRow(
  row: InputRow,
  create_user: number,
  table_name: string,
  send: (event: string, data: any) => void
): Promise<void> {
  const { tel, pid: rawPid, mark_id, name, department, title } = row;
  let pid = rawPid;
  let people_id: number | null = null;

  try {
    // === Step 0: 基础字段验证 ===
    const err = validatePeopleMarkFields(row);
    if (err) {
      send('fail', { mark_id, tel, pid, reason: err });
      return;
    }

    // === Step 1: 获取 / 解析身份证 ===
    pid = await getOrResolvePid(table_name, null, null, mark_id, pid, tel, name)
    if (!pid) return; // 已 send fail

    // === Step 2: 验证身份证 ===
    const pidErr = validatePid(pid);
    if (pidErr) {
      send('fail', { mark_id, name, reason: pidErr });
      return;
    }

    // === Step 3: 获取 / 创建 people ===
    people_id = await getOrCreatePeople(pid, name, tel || "");

    // === Step 4: 插入 people_mark ===
    const res = await pool.query(
      `
      INSERT INTO people_mark (people_id, mark_id, department, title,create_user)
      VALUES ($1, $2, $3, $4,$5)
      ON CONFLICT (people_id, mark_id) DO NOTHING
      RETURNING people_id
      `,
      [people_id, mark_id, department ?? null, title ?? null, create_user ?? null]
    );

    if (res.rows.length > 0) {
      send('success', { people_id, mark_id, name });
    } else {
      send('success', { people_id, mark_id, name, note: '已存在' });
    }

  } catch (err) {
    console.error(err);
    send('fail', { mark_id, tel, pid, reason: '未知错误' });
  }
}

function validatePid(pid: string): string | null {
  if (!idValidator.isValid(pid)) {
    return '身份证号不合法';
  }
  return null;
}

function validateBuildingFields(row: InputRow): string | null {
  const { building_id, name, tel, pid, room_number } = row;

  if (!building_id) return '缺少 building_id';
  if (!tel && !pid) return '缺少电话或身份证';

  // 房间号校验
  const roomPattern = /^\d{1,2}-\d{3,4}$/;
  if (!room_number || !roomPattern.test(room_number))
    return '房间号格式不正确，应为例如 1-101 或 12-1001';

  return null;
}

function validatePeopleMarkFields(row: {
  tel?: string | null;
  pid?: string | null;
  mark_id: number;
  name: string;
}): string | null {
  const { mark_id, name, tel, pid } = row;

  if (!mark_id) return "缺少 mark_id";
  if (!tel && !pid) {
    return "需要电话或身份证至少一个";
  }
  return null;
}


async function getOrResolvePid(
  table_name: string,
  building_id: number,
  room_number: string,
  mark_id: number,
  pid: string | null,
  tel: string | null,
  name: string
): Promise<string | null> {
  if (pid && idValidator.isValid(pid)) {
    return pid;
  }

  if (!idValidator.isValid(pid) && !tel) {
    await logImportFail(table_name, building_id, room_number, mark_id, name, pid, tel, '身份证格式错误');
    return null;
  }

  if (!tel) return null;

  const pidRes = await pool.query(
    `SELECT pid FROM pid_tel WHERE tel = $1 LIMIT 1`,
    [tel]
  );

  if (pidRes.rows.length === 0) {
    await logImportFail(table_name, building_id, room_number, mark_id, name, pid, tel, '电话未找到身份证');
    return null;
  }

  return pidRes.rows[0].pid;
}


async function getOrCreatePeople(pid: string, name: string, tel: string): Promise<number> {
  const peopleRes = await pool.query(
    `SELECT id FROM people WHERE pid = $1 LIMIT 1`,
    [pid]
  );

  if (peopleRes.rows.length > 0) {
    return peopleRes.rows[0].id;
  }

  const info = idValidator.getInfo(pid);
  const name_pinyin = pinyin(name, { style: pinyin.STYLE_NORMAL })
    .map(a => a[0])
    .join('');

  const ins = await pool.query(
    `INSERT INTO people (name, pid, name_pinyin, birthday, sex, tel)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id`,
    [name, pid, name_pinyin, info.birthday, info.sex === 'M' ? '男' : '女', [tel]]
  );

  return ins.rows[0].id;
}


export async function logImportFail(
  table_name: string,
  building_id: number,
  room_number: string,
  mark_id: number,
  name: string,
  pid: string,
  tel: string | null,
  reason: string
) {
  try {
    await pool.query(
      `INSERT INTO import_fail_log
        (table_name, building_id, room_number, mark_id,name,pid, tel, reason)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT ON CONSTRAINT idx_fail_log_unique DO NOTHING`,
      [table_name, building_id, room_number, mark_id, name, pid, tel, reason]
    );
  } catch (err) {
    console.error("记录失败日志时发生异常:", err);
    // 不抛出，避免阻断主流程
  }
}
