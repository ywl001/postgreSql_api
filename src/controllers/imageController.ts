import { Request, Response } from "express";
import pool from "../db"; // 确认你已经使用 PostgreSQL 的连接池
import multer from "multer";
import path from "path";
import fs from "fs";
import sharp from "sharp";
import exif from 'exif-parser';
import { IMAGE_DIR_ENV } from "..";

/**
 * 根据 mark_id 查询其所有图片
 */
export async function getRelatedImages(req: Request, res: Response) {
    const { related_table, id } = req.params;
    if (!id) {
        return res.status(400).json({ success: false, message: "缺少id参数" });
    }
    const query = `SELECT * FROM image WHERE related_id = $1 and related_table = $2 and is_delete=false`;
    const { rows } = await pool.query(query, [id, related_table]);
    return rows
}

const storage = multer.diskStorage({
    destination: (req, _file, cb) => {
        const folder = req.body.folder || "";
        const newDir = req.body.newDir === 'false';

        if (newDir) {
            return cb(null, path.join(IMAGE_DIR_ENV, folder));
        }
        const now = new Date();
        const subdir = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
        const targetDir = path.join(IMAGE_DIR_ENV, folder, subdir);
        if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });

        cb(null, targetDir);
    },
    filename: (req, file, cb) => {
        const clientFilename = req.body.filename;  // ← 新增  
        if (clientFilename) {
            // 直接使用前端给的文件名（允许覆盖）
            return cb(null, clientFilename);
        }

        const ext = path.extname(file.originalname);
        cb(null, Date.now() + ext);
    },
});

export const upload = multer({ storage });

export async function uploadFiles(req: Request, res: Response) {
    console.log('Received upload request with body:', req.body);

    const file = req.file; // 单文件对象
    //是否生成缩略图
    const noThumb = req.body.thumb === "false";

    if (!file) return res.status(400).json({ error: "No file uploaded" });

    // const isPano = await isPanoImage(file.path);

    let isPano = false;
    console.log('文件类型：', file.mimetype)

    if (file.mimetype === "image/jpeg") {
        isPano = await isPanoImage(file.path);
    }


    console.log('upload images is pano', isPano)
    const ext = path.extname(file.filename);
    const baseName = path.basename(file.filename, ext);
    if (isPano) {
        // image_type = 'pano'
        const panoPath = path.join(file.destination, `${baseName}_pano.jpg`);
        const thumbPath = path.join(file.destination, `${baseName}_thumb.jpg`);
        await sharp(file.path)
            .jpeg({ quality: 85 })
            .withMetadata()
            .toFile(panoPath);
        // 正视角缩略图
        await createPanoThumb(panoPath, thumbPath);

        const relativeCompressed = path.relative(IMAGE_DIR_ENV, panoPath).replace(/\\/g, "/");
        const relativeThumb = path.relative(IMAGE_DIR_ENV, thumbPath).replace(/\\/g, "/");

        res.json(
            {
                filename: path.basename(panoPath),
                url: relativeCompressed,
                thumbUrl: relativeThumb,
                image_type: 'pano'
            }
        );

    } else {
        const compressedPath = path.join(file.destination, `${baseName}_ok${ext}`);
        const thumbPath = path.join(file.destination, `${baseName}_thumb${ext}`);

        try {
            if (noThumb) {
                const filepath = path.join(file.destination, `${baseName}${ext}`);
                return res.json({
                    filename: file.filename,
                    url: path.relative(IMAGE_DIR_ENV, filepath).replace(/\\/g, "/"),
                    thumbUrl: null,
                    image_type: 'normal'
                });
            }
            // 压缩图
            await sharp(file.path)
                .resize({ width: 1280 })
                .jpeg({ quality: 80 })
                .toFile(compressedPath);

            // 缩略图
            await sharp(file.path)
                .resize({ width: 300 })
                .jpeg({ quality: 70 })
                .toFile(thumbPath);

            fs.unlinkSync(file.path);

            const relativeCompressed = path.relative(IMAGE_DIR_ENV, compressedPath).replace(/\\/g, "/");
            const relativeThumb = path.relative(IMAGE_DIR_ENV, thumbPath).replace(/\\/g, "/");
            console.log(relativeCompressed)
            res.json(
                {
                    filename: path.basename(compressedPath),
                    url: relativeCompressed,
                    thumbUrl: relativeThumb,
                    image_type: 'normal'
                }
            );
        } catch (err) {
            console.error(err);
            res.status(500).json({ error: 'Upload failed' });
        }
    }
}


async function isPanoImage(filePath: string): Promise<boolean> {
    const buffer = fs.readFileSync(filePath);
    const parser = exif.create(buffer);
    const result = parser.parse();
    const tags = result.tags || {};
    console.log(result)

    // 1️⃣ 明确的全景标记（最可靠）
    if (
        tags.ProjectionType === 'equirectangular' ||
        tags.UsePanoramaViewer === true
    ) {
        return true;
    }

    // 2️⃣ DJI 姿态字段
    if (typeof tags.PoseHeadingDegrees === 'number') {
        return true;
    }

    // 3️⃣ 尺寸兜底
    const meta = await sharp(filePath).metadata();
    if (meta.width && meta.height) {
        const ratio = meta.width / meta.height;
        if (ratio > 1.95 && ratio < 2.05) {
            return true;
        }
    }

    return false;
}

async function createPanoThumb(
    panoPath: string,
    outPath: string
) {
    const meta = await sharp(panoPath).metadata();
    if (!meta.width || !meta.height) {
        throw new Error('Invalid image metadata');
    }

    const W = meta.width;
    const H = meta.height;

    // 1️⃣ 计算裁剪区域：下半部分中间，4:3
    const cropH = Math.round(H / 2);          // 下半部分高度
    const cropW = Math.round(cropH * 4 / 3);  // 宽度保持 4:3
    const top = Math.round(H / 2);            // 垂直从下半部分开始
    const left = Math.round((W - cropW) / 2); // 水平居中

    // 2️⃣ 裁剪 + 缩放
    await sharp(panoPath)
        .extract({
            left,
            top,
            width: cropW,
            height: cropH,
        })
        .resize(400, 300) // 输出缩略图 4:3
        .jpeg({ quality: 75 })
        .toFile(outPath);

    console.log(`Cropped thumbnail saved to ${outPath}`);
}
