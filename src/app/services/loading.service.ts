import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class LoadingService {
  private _loading = new BehaviorSubject(false);
  loading$ = this._loading.asObservable();

  private requestCount = 0;
  private timeout: any;

  show() {
    this.requestCount++;
    if (this.requestCount === 1) {
      // 500ms 延迟后再显示
      this.timeout = setTimeout(() => this._loading.next(true), 100);
    }
  }

  hide() {
    this.requestCount--;
    if (this.requestCount <= 0) {
      this.requestCount = 0;
      clearTimeout(this.timeout);
      this._loading.next(false);
    }
  }
}
