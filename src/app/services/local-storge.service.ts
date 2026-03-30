import { Injectable } from '@angular/core';
import { LocalStorageKey } from '../app-type';

// import * as Flatted from 'flatted';

@Injectable({
  providedIn: 'root',
})
export class LocalStorgeService {
  public localStorage: any;

  constructor() {
    if (!window.localStorage) {
      throw new Error('Current browser does not support Local Storage');
    }
    this.localStorage = window.localStorage;
  }

  public set(key: LocalStorageKey, value: string): void {
    this.localStorage[key] = value;
  }

  public get(key: LocalStorageKey): string {
    return this.localStorage[key] || null;
  }


  public getObject(key: LocalStorageKey) {
    if (this.localStorage[key])
      return JSON.parse(this.localStorage[key]);
    return null
  }

  public setObject(key: LocalStorageKey, value: any) {
    this.localStorage[key] = JSON.stringify(value)
  }


  public remove(key: LocalStorageKey): any {
    this.localStorage.removeItem(key);
  }

  /**删除包含关键字的所有键 */
  public remove2(keyword: string) {
    Object.keys(this.localStorage).forEach((item) => {
      // console.log(keyword,item)
      if (item.indexOf(keyword) != -1) this.remove(item as LocalStorageKey);
    });
  }

}
