// generate-types-pg.js
// 使用 PostgreSQL 生成 TS 类型定义
// 运行：node generate-types-pg.js

const { Client } = require('pg');
const fs = require('fs');

async function main() {
  const client = new Client({
    host: 'localhost',
    port: 5432,
    user: 'postgres',
    password: '123',
    database: 'mengjin',
  });

  await client.connect();

  // 读取所有表名（仅 public schema）
  const tableRes = await client.query(`
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_type = 'BASE TABLE';
  `);

  const tableNames = tableRes.rows.map(r => r.table_name);

  fs.writeFileSync('db-types.ts', ''); // 清空文件

  for (const tableName of tableNames) {
    const colRes = await client.query(
      `
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = $1
      ORDER BY ordinal_position;
    `,
      [tableName]
    );

    const fields = colRes.rows.map(col => {
      const tsType = mapType(col.data_type);
      const optional = col.is_nullable === 'YES' ? '?' : '';
      return `  ${col.column_name}${optional}: ${tsType};`;
    });

    const content =
      `export interface ${toPascalCase(tableName)} {\n${fields.join(
        '\n'
      )}\n}\n\n`;

    fs.appendFileSync('db-types.ts', content);
  }

  await client.end();
  console.log('生成完成：db-types.ts');
}

/** PostgreSQL → TS 类型映射 */
function mapType(pgType) {
  pgType = pgType.toLowerCase();

  if (pgType.includes('int')) return 'number';
  if (pgType.includes('numeric') || pgType.includes('decimal')) return 'number';
  if (pgType.includes('double') || pgType.includes('real')) return 'number';
  if (pgType.includes('boolean')) return 'boolean';
  if (pgType.includes('char') || pgType.includes('text') || pgType.includes('varchar')) return 'string';
  if (pgType.includes('date') || pgType.includes('time')) return 'string';
  if (pgType.includes('json')) return 'any'; // 可进一步扩展为 unknown
  if (pgType.includes('uuid')) return 'string';

  return 'any';
}

/** user_profile → UserProfile */
function toPascalCase(name) {
  return name.replace(/(^|_)(\w)/g, (_, __, c) => c.toUpperCase());
}

main().catch(err => console.error(err));
