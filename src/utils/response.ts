import { Request, Response } from "express";
export function handleRequest(handler: (req: Request, res: Response) => Promise<any>) {
    return async (req: Request, res: Response) => {
      try {
        const result = await handler(req, res);
        res.json({
          success: true,
          message: "操作成功",
          data: result ?? null,
        });
      } catch (error: any) {
        console.error(`❌ [${req.method}] ${req.originalUrl}`, error);
        res.status(500).json({
          success: false,
          message: error?.message || "服务器错误",
          data: null,
        });
      }
    };
  }