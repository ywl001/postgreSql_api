// src/controllers/familyController.ts
import { Request, Response } from 'express';
import pool from "../db";


// === 类型定义 ===
interface Person {
  id: number;
  pid: string;
  name: string;
  sex: '男' | '女';
  birthday: Date | null;
  father_id: string | null;
  mother_id: string | null;
  is_dead: boolean;
}

export interface TreeNode {
  name: string;
  pid: string;
  sex: '男' | '女';
  birthday: string | null;
  id: number;
  isStart?: boolean;
  is_dead?:boolean;
  father_id?:string;
  mother_id?:string;

  // === 关键新增 ===
  father?: TreeNode;    // 父亲（完整节点）
  mother?: TreeNode;    // 母亲（完整节点）

  children?: TreeNode[];
  spouse?: TreeNode | TreeNode[];
}

// === 缓存 ===
const cache = new Map<string, Person | null>();
let queryCount = 0;



// === 日志（可关闭）===
const log = (indent: number, msg: string) => {
  if (process.env.DEBUG === 'true') {
    console.log('  '.repeat(indent) + msg);
  }
};

// === 获取 person ===
const getPerson = async (pid: string): Promise<Person | null> => {
  pid = pid.trim();
  if (cache.has(pid)) return cache.get(pid) ?? null;

  queryCount++;
  log(0, `SQL #${queryCount}: SELECT * FROM people WHERE pid = '${pid}'`);
  const res = await pool.query<Person>('SELECT * FROM people WHERE pid = $1', [pid]);
  const person = res.rows[0] || null;

  if (person) {
    cache.set(pid, person);
    log(0, `Found: ${person.name} (${person.sex})`);
  } else {
    log(0, `Not found: pid=${pid}`);
  }

  return person;
};

// === 向上找 root（father_id 链尽头）===
const findRoot = async (startPid: string, visited = new Set<string>()): Promise<Person | null> => {
  const person = await getPerson(startPid);
  if (!person) return null;

  if (visited.has(person.pid)) {
    log(0, `Cycle detected at: ${person.name}`);
    return null;
  }
  visited.add(person.pid);

  log(0, `Tracing up: ${person.name} (${person.sex}) → ${person.pid}`);

  if (!person.father_id || !person.father_id.trim()) {
    log(0, `Root found: ${person.name} (${person.pid})`);
    return person;
  }

  return await findRoot(person.father_id.trim(), visited);
};

// === 构建完整家谱树 ===
const buildTree = async (personPid: string, depth = 0): Promise<TreeNode | null> => {
  const person = await getPerson(personPid);
  if (!person) return null;

  log(depth, `Building: ${person.name} (${person.sex}) → ${person.pid}`);

  const node: TreeNode = toTreeNode(person)

  // === 1. 先查所有子女（用于反查配偶）===
  const childrenRes = await pool.query<Person>(
    `SELECT * FROM people WHERE father_id = $1 OR mother_id = $1 ORDER BY birthday ASC`,
    [person.pid]
  );

  log(depth, `Found ${childrenRes.rows.length} children`);

  // === 2. 反查配偶 + 构建 motherMap ===
  const spousePids = new Set<string>();
  const spouseMap = new Map<string, TreeNode>();

  for (const child of childrenRes.rows) {
    if (child.father_id && child.father_id.trim() !== person.pid) {
      spousePids.add(child.father_id.trim());
    }
    if (child.mother_id && child.mother_id.trim() !== person.pid) {
      spousePids.add(child.mother_id.trim());
    }
  }

  if (spousePids.size > 0) {
    const spouses: TreeNode[] = [];
    for (const spid of spousePids) {
      const spouse = await getPerson(spid);
      if (spouse && spouse.pid !== person.pid) {
        const spouseNode: TreeNode = toTreeNode(spouse)
        spouses.push(spouseNode);
        spouseMap.set(spouse.pid, spouseNode);
      }
    }
    node.spouse = spouses.length === 1 ? spouses[0] : spouses;
  }

  // === 3. 最后构建子女（此时 motherMap 已就绪）===
  if (childrenRes.rows.length > 0) {
    node.children = [];
    for (const child of childrenRes.rows) {
      const childNode = await buildTree(child.pid, depth + 1);
      if (childNode) {

        if (child.father_id?.trim() === person.pid) childNode.father = toTreeNode(person);
        if (child.mother_id?.trim() === person.pid) childNode.mother = toTreeNode(person);

        if (child.father_id?.trim() && spouseMap.has(child.father_id.trim())) {
          childNode.father = spouseMap.get(child.father_id.trim())!;
        }
        if (child.mother_id?.trim() && spouseMap.has(child.mother_id.trim())) {
          childNode.mother = spouseMap.get(child.mother_id.trim())!;
        }

        node.children.push(childNode);
      }
    }
  }

  return node;
};

function toTreeNode(person: Person) {
  return {
    // name: `${person.name} (${person.sex}${person.is_dead ? ', 已故' : ''})`,
    name: person.name,
    pid: person.pid,
    sex: person.sex,
    birthday: person.birthday ? person.birthday.toISOString().split('T')[0] : null,
    id: person.id,
    father_id:person.father_id,
    mother_id:person.mother_id
  };
}

// === 主函数：获取家谱树 ===
export const getFamilyPeoples = async (req: Request, res: Response): Promise<TreeNode> => {
  const { pid } = req.params;
  if (!pid || pid.length !== 18) {
    throw new Error('pid 必须是 18 位身份证号');
  }

  const inputPid = pid.trim();

  console.log('\n=== NEW FAMILY REQUEST ===');
  console.log(`Input PID: ${inputPid}`);

  try {
    queryCount = 0;
    cache.clear();

    const startPerson = await getPerson(inputPid);
    if (!startPerson) {
      throw new Error('人不存在');
    }

    const rootPerson = await findRoot(inputPid);
    if (!rootPerson) {
      throw new Error('无法找到根节点');
    }

    const tree = await buildTree(rootPerson.pid);
    if (!tree) {
      throw new Error('构建家谱树失败');
    }

    // 标记起点
    const markStart = (node: TreeNode): void => {
      if (node.pid === startPerson.pid) node.isStart = true;
      if (node.spouse) {
        const spouses = Array.isArray(node.spouse) ? node.spouse : [node.spouse];
        spouses.forEach(s => { if (s.pid === startPerson.pid) s.isStart = true; });
      }
      node.children?.forEach(markStart);
    };
    markStart(tree);

    console.log(`\nTree built! SQL: ${queryCount} queries`);
    console.log(`Root: ${rootPerson.name} | Start: ${startPerson.name}\n`);

    return tree;
  } catch (err) {
    console.error('Family tree error:', (err as Error).message);
    throw err; // 交给 handleRequest 包装
  }
};