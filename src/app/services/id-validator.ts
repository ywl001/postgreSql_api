/**
 * 中国身份证校验与生成工具 (TypeScript 完整版)
 * 只包含 isValid() 与 makeID() 两个方法
 * 支持 15/18 位身份证，支持指定前缀生成。
 * 
 * 作者：ChatGPT 改写自 id-validator
 */

export class IDValidator {
    /** 地区码（GB/T 2260 简化版，可自行扩展） */
    private static readonly regionCodes: Record<string, string> = {
      '11': '北京',
      '12': '天津',
      '13': '河北',
      '14': '山西',
      '15': '内蒙古',
      '21': '辽宁',
      '22': '吉林',
      '23': '黑龙江',
      '31': '上海',
      '32': '江苏',
      '33': '浙江',
      '34': '安徽',
      '35': '福建',
      '36': '江西',
      '37': '山东',
      '41': '河南',
      '42': '湖北',
      '43': '湖南',
      '44': '广东',
      '45': '广西',
      '46': '海南',
      '50': '重庆',
      '51': '四川',
      '52': '贵州',
      '53': '云南',
      '54': '西藏',
      '61': '陕西',
      '62': '甘肃',
      '63': '青海',
      '64': '宁夏',
      '65': '新疆'
    };
  
    /** 校验位计算所需的系数 */
    private static readonly powers = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2];
    private static readonly parityBit = ['1', '0', 'X', '9', '8', '7', '6', '5', '4', '3', '2'];
  
    /**
     * 校验身份证号是否有效（支持15或18位）
     */
    public isValid(id: string): boolean {
      if (!id) return false;
      id = id.toUpperCase();
  
      if (!/^\d{15}$|^\d{17}[\dX]$/.test(id)) return false;
  
      // 转18位
      if (id.length === 15) {
        id = this.to18(id);
        if (!id) return false;
      }
  
      // 地区码
      const region = id.substring(0, 2);
      if (!IDValidator.regionCodes[region]) return false;
  
      // 出生日期
      const birth = id.substring(6, 14);
      if (!this.isValidDate(birth)) return false;
  
      // 校验码
      const base = id.substring(0, 17);
      const expectedCheckCode = this.calculateChecksum(base);
      const actualCheckCode = id.substring(17, 18);
      return expectedCheckCode === actualCheckCode;
    }
  
    /**
     * 生成合法的身份证号
     * @param prefix 可选前缀（前6位或前8位均可）
     *  - 前6位：地区码（如 "110101"）
     *  - 前8位：地区码+出生年月（如 "1101011990"）
     * @returns 合法的18位身份证号
     */
    public makeID(prefix = ''): string {
      let id = prefix;
  
      // 补齐地区码（默认北京东城区 110101）
      if (id.length < 6) {
        const regionCodes = Object.keys(IDValidator.regionCodes);
        const randomRegion = regionCodes[Math.floor(Math.random() * regionCodes.length)];
        id = randomRegion + '0101'; // 默认县区
      }
  
      // 生成年月日
      if (id.length < 14) {
        const year = this.randomInt(1800, 1900);
        const month = this.randomInt(1, 12);
        const day = this.randomInt(1, this.daysInMonth(year, month));
        const birth = `${year}${this.pad(month)}${this.pad(day)}`;
        id = id.slice(0, 6) + birth;
      }
  
      // 顺序码（001-999）
      const order = this.pad(this.randomInt(1, 999), 3);
      const base = id.slice(0, 14) + order;
  
      // 校验位
      const checkCode = this.calculateChecksum(base);
      return base + checkCode;
    }
  
    /** 将15位身份证号转为18位 */
    private to18(id: string): string {
      if (id.length !== 15) return id;
      const base = id.slice(0, 6) + '19' + id.slice(6);
      const checkCode = this.calculateChecksum(base);
      return base + checkCode;
    }
  
    /** 计算身份证校验位 */
    private calculateChecksum(base: string): string {
      const sum = base
        .split('')
        .reduce((acc, curr, i) => acc + Number(curr) * IDValidator.powers[i], 0);
      const mod = sum % 11;
      return IDValidator.parityBit[mod];
    }
  
    /** 校验生日是否合法 */
    private isValidDate(birth: string): boolean {
      if (!/^\d{8}$/.test(birth)) return false;
      const y = +birth.substring(0, 4);
      const m = +birth.substring(4, 6);
      const d = +birth.substring(6, 8);
      const date = new Date(y, m - 1, d);
      const now = new Date();
      return (
        date.getFullYear() === y &&
        date.getMonth() + 1 === m &&
        date.getDate() === d &&
        y >= 1700 &&
        y <= now.getFullYear()
      );
    }
  
    /** 工具：随机整数 */
    private randomInt(min: number, max: number): number {
      return Math.floor(Math.random() * (max - min + 1)) + min;
    }
  
    /** 工具：补零 */
    private pad(num: number, len = 2): string {
      return num.toString().padStart(len, '0');
    }
  
    /** 工具：某年某月天数 */
    private daysInMonth(year: number, month: number): number {
      return new Date(year, month, 0).getDate();
    }
  }
  