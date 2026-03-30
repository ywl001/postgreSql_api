import { ChangeDetectorRef, Component, effect } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatDialogModule } from '@angular/material/dialog';
import { SymbolItem, TableName } from '../../app-type';
import { ApiService } from '../../services/api.service';
import { ConfigService } from '../../services/config.service';
import { AppEventType, EventBus } from '../../services/event.bus';
import { SymbolEditor } from './symbol-editor/symbol-editor';
import { SymbolGrid } from './symbol-editor/symbol-grid';

@Component({
  selector: 'app-symbol-manager',
  imports: [FormsModule, SymbolGrid, SymbolEditor, MatDialogModule],
  templateUrl: './symbol-manager.html',
  styleUrl: './symbol-manager.scss',
})
export class SymbolManager {

  items: any[] = []
  constructor(private config: ConfigService,
    private cdr: ChangeDetectorRef,
    private api: ApiService, private eventbus: EventBus) {
    // this.items = config.get('symbolData')()
    effect(() => {
      this.items = config.get('symbolData')()
    })
  }

  editingItem: SymbolItem | null = null;

  /** 点击图标（来自 grid） */
  onSelectSymbol(item: SymbolItem) {
    this.editingItem = item;
  }

  onReset() {
    this.editingItem = null;
  }

  onDelete() {
    if(!confirm('确定要删除吗？')) return;
    this.api.delete(TableName.symbol, this.editingItem!.id!).subscribe(res => {
      console.log(res.message, this.config.get('symbolData')())
      this.config.get('symbolData').update(symbols => symbols.filter(s => s.id !== this.editingItem!.id))
      console.log(res.message, this.config.get('symbolData')())
      this.items = this.config.get('symbolData')();
      this.eventbus.emit(AppEventType.REFRESH_LAYER, TableName.zhian)
      this.editingItem = null;
      this.cdr.markForCheck()
    })
  }

  /** 子组件（editor）提交 */
  onSave(data: { name: string; url: string; file: File | null }) {

    const isEditing = !!this.editingItem?.id;
    const id = this.editingItem?.id;

    // -----------------------------
    // 1. 如果上传了文件（不管新增还是编辑）
    // -----------------------------
    if (data.file) {

      const ext = data.file.name.split('.').pop()?.toLowerCase();
      const fileName = `${data.name}.${ext}`;

      const formData = new FormData();
      formData.append('folder', 'symbol');
      formData.append('thumb', 'false');
      formData.append('newDir', 'false');
      formData.append('filename', fileName);
      formData.append('file', data.file);

      // 先上传文件
      this.api.uploadFile(formData).subscribe(uploadRes => {

        const tableData = {
          name: data.name,
          url: uploadRes.url, // 注意：这是后端返回的相对路径
          category: '治安'
        };

        // -----------------------------
        // 编辑：修改数据库
        // -----------------------------
        if (isEditing) {
          this.api.update(TableName.symbol, id!, tableData).subscribe(updateRes => {
            console.log(updateRes.message);

            // 更新 signal
            this.config.get('symbolData').update(symbols =>
              symbols.map(s =>
                s.id === id
                  ? {
                    id: s.id,
                    name: tableData.name,
                    url: this.config.get('imageDir') + tableData.url + '?=' + Math.random()
                  }
                  : s
              )
            );

            this.afterSave();
          });
        }

        // -----------------------------
        // 新增：写入数据库
        // -----------------------------
        else {

          this.api.create(TableName.symbol, tableData).subscribe(createRes => {
            console.log(createRes.message);

            const newSymbol = {
              id: createRes.id,
              name: tableData.name,
              url: this.config.get('imageDir') + tableData.url,
              category: '治安'
            };
            this.config.get('symbolData').update(symbols => [...symbols, newSymbol]);
            this.afterSave();
          });
        }
      });

      return; // 有 file 时结束
    }

    // -----------------------------
    // 2. 未上传文件（只编辑 name）
    // -----------------------------
    if (isEditing) {
      const tableData = {
        name: data.name
      };

      this.api.update(TableName.symbol, id!, tableData).subscribe(res => {
        console.log(res.message);
        this.afterSave();
      });
    }
  }

  private afterSave() {
    this.items = this.config.get('symbolData')();
    this.eventbus.emit(AppEventType.REFRESH_LAYER, TableName.mark);
    this.editingItem = null;
    this.cdr.markForCheck();
  }

}
