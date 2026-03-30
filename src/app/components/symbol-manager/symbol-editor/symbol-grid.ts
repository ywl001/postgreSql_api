import { Component, EventEmitter, Input, Output } from '@angular/core';
import { SymbolItem } from '../../../app-type';

@Component({
  selector: 'app-symbol-grid',
  imports: [],
  template: `
  <div class="grid">
    @for (it of items; track it.id) {
      <div class="cell" (click)="onClick(it)">
        <div class="img-box">
          @if (it.url) {
            <img [src]="it.url" />
          } @else {
            <div class="fake-img">IMG</div>
          }
        </div>
        <div class="name">{{ it.name }}</div>
      </div>
    }
  </div>
  `,
  styles: `
    .grid {
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 12px;
    }
    
    .cell {
      text-align: center;
      cursor: pointer;
      display:flex;
      flex-direction: column;
      align-items: center;
    
      .img-box {
        height: 40px;
        width: 40px;
        background: #efefef;
        display: flex;
        align-items: center;
        justify-content: center;
        border-radius: 4px;
    
        img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }
    
        .fake-img {
          font-size: 12px;
          color: #666;
        }
      }
    }
  `,
})
export class SymbolGrid {
  @Input() items: SymbolItem[] = [];
  @Output() edit = new EventEmitter<SymbolItem>();

  onClick(item: SymbolItem) {
    this.edit.emit(item);
  }
}
