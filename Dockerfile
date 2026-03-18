# 使用官方 node 镜像
FROM node:18

# 创建工作目录
WORKDIR /app

# 复制 package.json 和 package-lock.json（如果有）
COPY package*.json ./

# 安装依赖
RUN npm install

# 复制所有源代码
COPY . .

# 运行 TypeScript 构建
RUN npm run build

# 对外暴露端口（你项目使用多少就写多少）
EXPOSE 3000

# 启动服务
CMD ["npm", "start"]
