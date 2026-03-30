import { ChangeDetectorRef, Component, Inject, inject, Input } from '@angular/core';
import { ScrollingModule } from '@angular/cdk/scrolling';
import { People } from '../../app-type';
import { PeopleRendererComponent } from './people-renderer/people-renderer.component';
import { AppStore } from '../../services/app.store';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-people-list',
  imports:[PeopleRendererComponent,ScrollingModule,MatCheckboxModule,FormsModule],
  templateUrl: './people-list.component.html',
  styleUrls: ['./people-list.component.scss']
})
export class PeopleListComponent {
  
  @Input()
  peoples: People[] = []; // 从后台加载的数据
  allSelected = false;
  multiSelectMode = false;
  pressTimer?: any;

  private cdr = inject(ChangeDetectorRef)

  get selectedCount(): number {
    return this.peoples.filter(p => p.selected).length;
  }

  // ⏱ 长按检测
  // onPressStart(people: People): void {
  //   // this.pressTimer = setTimeout(() => {
  //   //   this.multiSelectMode = true;
  //   //   people.selected = true;
  //   //   this.onSelectChange();
  //   //   this.cdr.detectChanges()
  //   // }, 500); // 长按 500ms 进入多选模式
  // }

  // onPressEnd(): void {
  //   clearTimeout(this.pressTimer);
  // }

  // ✅ 全选/全不选
  // toggleSelectAll(): void {
  //   this.peoples.forEach(p => (p.selected = this.allSelected));
  // }

  // ✅ 单项选中时
  // onSelectChange(): void {
  //   this.allSelected = this.peoples.every(p => p.selected);
  // }

  // ❌ 批量删除
  // deleteSelected(): void {
  //   const toDelete = this.peoples.filter(p => p.selected);
  //   if (!toDelete.length) return;

  //   if (confirm(`确定删除 ${toDelete.length} 条记录吗？`)) {
  //     this.peoples = this.peoples.filter(p => !p.selected);
  //     this.allSelected = false;
  //     this.exitMultiSelect();
  //   }
  // }

  // 🚪 退出多选模式
  // exitMultiSelect(): void {
  //   this.multiSelectMode = false;
  //   this.peoples.forEach(p => (p.selected = false));
  // }

  trackById(index: number, item: People) {
    return item.id;
  }

  // onItemSelected(id: number) {
  //   if (!this.multiSelectMode) {
  //     console.log('普通点击:', id);
  //     // 可打开详情等
  //   }
  // }
}
