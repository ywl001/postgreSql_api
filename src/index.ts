// src/index.ts
import express from "express";
import router from "./router";
import { testConnection } from "./db";
import fs from "fs";
import path from "path";
import cors from "cors";
import dotenv from "dotenv";

dotenv.config();

const app = express();

/* =======================
   基础配置
======================= */

const NODE_ENV = process.env.NODE_ENV || "development";
const PORT = process.env.PORT ? Number(process.env.PORT) : 3001;
const MAP_PORT = process.env.MAP_PORT ? Number(process.env.MAP_PORT) : 3060;
const SERVER_ROOT = process.env.SERVER_ROOT || "http://localhost";
export const IMAGE_DIR_ENV = process.env.IMAGE_DIR || "images";
/* =======================
   中间件
======================= */

app.use(cors());
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

/* =======================
   图片目录（统一）
======================= */

// 如果是相对路径，基于项目运行目录
const IMAGE_DIR = path.isAbsolute(IMAGE_DIR_ENV)
    ? IMAGE_DIR_ENV
    : path.join(process.cwd(), IMAGE_DIR_ENV);

// 确保目录存在
fs.mkdirSync(IMAGE_DIR, { recursive: true });

// 静态资源服务
app.use("/images", express.static(IMAGE_DIR));

/* =======================
   API 路由
======================= */

app.use("/api", router);

/* =======================
   测试路由
======================= */

app.get("/", (_req, res) => {
    res.json({
        message: "Hello Node.js + TypeScript!",
        env: NODE_ENV,
    });
});

/* =======================
   资源配置接口
======================= */

app.get("/assets/config", (_req, res) => {
    res.json({
        vecmapUrl: `${SERVER_ROOT}:${MAP_PORT}/vector_tiles/test/p12/`,
        imageMapUrl: `${SERVER_ROOT}:${MAP_PORT}/image_tiles/mj_19/MapServer`,
        patchImageMapUrl: `${SERVER_ROOT}:${MAP_PORT}/image_tiles/test2/MapServer`,
        imageTileExportUrl: `${SERVER_ROOT}:${MAP_PORT}/image_tiles/mj_19/MapServer/export`,
        serverRoot: SERVER_ROOT,
        imageDir: `${SERVER_ROOT}:${PORT}/images/`,
    });
});

/* =======================
   启动服务
======================= */

app.listen(PORT, async () => {
    console.log(`🚀 Server running: ${SERVER_ROOT}:${PORT}`);
    console.log(`📁 Image directory: ${IMAGE_DIR}`);
    await testConnection();
});
