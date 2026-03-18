import { Request, Response } from "express";
import pool from "../db";

export async function login(req: Request, res: Response) {
    const { username, password } = req.body;
    const result = await pool.query(
        `SELECT * FROM "user" WHERE username = $1`,
        [username]
    );

    if (result.rowCount === 0)
        return res.status(400).json({ message: '用户不存在' });

    const user = result.rows[0];
    const match = password === user.password;

    if (!match)
        return res.status(400).json({ message: '密码错误' });

    res.json({ message: '登录成功', user });
}

export async function register(req: Request, res: Response) {
    const { username, password, real_name, unit } = req.body;

    try {
        await pool.query(
            `INSERT INTO "user" (username, password, real_name, unit)
       VALUES ($1, $2, $3, $4)`,
            [username, password, real_name, unit]
        );
        res.json({ message: '注册成功' });
    } catch (err) {
        if (err.code === '23505') return res.status(400).json({ message: '用户名已存在' });
        res.status(500).json({ message: '注册失败' });
    }
}