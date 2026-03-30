import moment from 'moment';
import { IDValidator } from './id-validator';
import pinyin from 'pinyin';
import { AbstractControl, ValidationErrors } from '@angular/forms';
import { People, RelativeFlag } from '../app-type';

export class FormUtils {
  // static getChangedFields(newData: any, oldData: any) {
  //   const changed: any = {};

  //   Object.keys(newData).forEach(key => {
  //     const newVal = newData[key];
  //     const oldVal = oldData[key];

  //     // 比较数组
  //     if (Array.isArray(newVal) && Array.isArray(oldVal)) {
  //       const same =
  //         newVal.length === oldVal.length &&
  //         newVal.every((v, i) => v === oldVal[i]);
  //       if (!same) changed[key] = newVal;
  //     }
  //     // 比较普通值
  //     else if (newVal !== oldVal) {
  //       changed[key] = newVal;
  //     }
  //   });

  //   return changed;
  // }

  static getChangedFields(newData: any, oldData: any) {
    const changed: any = {};

    // 防御：必须是对象
    if (!newData || typeof newData !== 'object') {
      return changed;
    }
    if (!oldData || typeof oldData !== 'object') {
      oldData = {};
    }

    for (const key in newData) {
      if (!Object.prototype.hasOwnProperty.call(newData, key)) {
        continue;
      }

      const newVal = newData[key];
      const oldVal = oldData[key];

      // 数组比较
      if (Array.isArray(newVal) && Array.isArray(oldVal)) {
        if (newVal.length !== oldVal.length) {
          changed[key] = newVal;
        } else {
          for (let i = 0; i < newVal.length; i++) {
            if (newVal[i] !== oldVal[i]) {
              changed[key] = newVal;
              break;
            }
          }
        }
      }
      // 普通值比较
      else if (newVal !== oldVal) {
        changed[key] = newVal;
      }
    }

    return changed;
  }

  static isChinese(str: string) {
    const re = /^[\u4E00-\u9FA5\*]+$/g;
    if (!re.test(str)) return false;
    return true;
  }

  static isPid(str: string) {
    const validator = new IDValidator();
    return validator.isValid(str)
  }

  static pidValidate(control: AbstractControl): ValidationErrors | null {
    const value = control.value?.trim();
    // if (!value) return null; // 允许为空
    return FormUtils.isPid(value) ? null : { invalid: true };
  }

  static phoneValidate(control: AbstractControl): ValidationErrors | null {
    const value = control.value?.trim();
    if (!value) return null; // 允许为空
    return FormUtils.isPhone(value) ? null : { invalid: true };
  }

  static phoneValidateArray(control: AbstractControl): ValidationErrors | null {
    const vals: string[] = control.value || [];
    if (!Array.isArray(vals)) return { invalid: true };
    const invalid = vals.some(t => !/^[1][3-9]\d{9}$/.test(t));
    return invalid ? { invalid: true } : null;
  }

  static roomNumberValidate(control: AbstractControl): ValidationErrors | null {
    const value = control.value?.trim();
    if (!value) return null; // 允许为空
    return /^\d+-\d{3,}$/.test(value) ? null : { invalid: true };
  }

  static getRandomID(addr?: string) {
    const validator = new IDValidator();
    return validator.makeID(addr)
  }

  static isRandomPid(p: People) {
    if (p.pid) {
      return p.pid.substring(0, 8) == '41000018'
    }
    return true;
  }

  static isDate(str: string) {
    if (str.length == 8 || str.length == 10) {
      return moment(str).isValid()
    }
    return false;
  }

  static isDigital(str: string) {
    return /^\d+$/.test(str)
  }


  static isPhone(str: string) {
    const reg = /^1[3-9]\d{9}$/g;
    if (!reg.test(str)) return false;
    return true;
  }

  static isEnglish(str: string) {
    const reg = new RegExp("[A-Za-z]+");
    return reg.test(str)
  }

  static getPinyin(hanzi: string | undefined) {
    if (hanzi) {
      return pinyin(hanzi, { style: pinyin.STYLE_NORMAL }).join('');
    }
    return ''
  }

  static getPinyinFirst(hanzi: string) {
    if (hanzi) {
      return pinyin(hanzi, { style: pinyin.STYLE_FIRST_LETTER }).join('');
    }
    return ''
  }

  static guessPeopleRelative(basePeople: People, targetPeople: People) {
    if (!basePeople.pid || !targetPeople.pid) return null;

    const year = Number(targetPeople.pid.substring(6, 10));
    const baseYear = Number(basePeople.pid.substring(6, 10));

    if (baseYear > year && baseYear - year > 15) {
      return targetPeople.sex == '男' ? RelativeFlag.father : RelativeFlag.mother;
    } else if (baseYear < year && year - baseYear > 15) {
      return targetPeople.sex == '男' ? RelativeFlag.son : RelativeFlag.daughter
    } else {
      return RelativeFlag.unKnow;
    }
  }

  static getRelation(basePeople: People, p: People): RelativeFlag {
    if (p.sex == '男') {
      if (p.father_id == basePeople.pid || p.mother_id == basePeople.pid) {
        return RelativeFlag.son;
      } else if (p.pid == basePeople.father_id) {
        return RelativeFlag.father;
      }
    } else {
      if (p.father_id == basePeople.pid || p.mother_id == basePeople.pid) {
        return RelativeFlag.daughter;
      } else if (p.pid == basePeople.mother_id) {
        return RelativeFlag.mother;
      }
    }
    return RelativeFlag.unKnow;
  }
}




