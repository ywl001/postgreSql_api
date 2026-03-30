import { AsyncPipe, CommonModule } from '@angular/common';
import { Component, Inject } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { map, Observable, startWith } from 'rxjs';
import { Mark } from '../../app-type';
import { FormUtils } from '../../services/formUtils';
import { SymbolService } from '../../services/symbol.service';
import { MatListModule } from '@angular/material/list';
import { MatSliderModule } from '@angular/material/slider';
import { ConfigService } from '../../services/config.service';

interface IconItem {
  name: string; // 中文名
  icon: string;
  fullPinyin?: string; // 全拼
  firstSpell?: string; // 首拼
}

@Component({
  selector: 'app-zhian',
  imports: [MatFormFieldModule,
    MatAutocompleteModule,
    ReactiveFormsModule,
    MatInputModule,
    MatListModule,
    MatSliderModule,
    MatButtonModule, MatDialogModule],
  templateUrl: './zhian.attribute.html'
})
export class MarkAttribute {

  form!: FormGroup;
  // scales = [512000, 256000, 128000, 64000, 32000, 16000, 8000, 4000, 2000, 1000, 500, 250];

  icons: IconItem[];

  constructor(@Inject(MAT_DIALOG_DATA) private data: any,
    private dialogRef: MatDialogRef<MarkAttribute>,
    private symbolService: SymbolService,
    private config: ConfigService,
    private fb: FormBuilder,) {
    console.log('init dialog with data', data)
    if(data.category && typeof data.category === 'string') {
      data.category = JSON.parse(data.category || '[]')
    }
    this.form = this.fb.group({
      name: [this.data?.name || '', Validators.required],
      tel: [this.data?.tel || ''],
      summary: [this.data?.summary || ''],
      category: [this.data?.category || []],
      symbol_size: [this.data?.symbol_size || 24] // 默认大小，比如 30px
    });


    const symbolData = this.config.get('symbolData')()
    this.icons = symbolData.map(s => ({ name: s.name, icon: s.url })) || []
    console.log('loaded symbol data', this.icons)

  }

  ngOnInit(): void {
    // 初始化拼音
    this.icons.forEach(icon => {
      icon.fullPinyin = FormUtils.getPinyin(icon.name)
      icon.firstSpell = FormUtils.getPinyinFirst(icon.name)
    });

  }

  hasCategorySelected(): boolean {
    const categories = this.form.get('category')?.value;
    return Array.isArray(categories) && categories.length > 0;
  }

  get selectedIcon(): string | null {
    const categories = this.form.get('category')?.value;

    // ❌ 没选
    if (!Array.isArray(categories) || categories.length === 0) {
      return null;
    }

    // ❌ icons 还没加载
    if (!this.icons || this.icons.length === 0) {
      return null;
    }

    // ✅ 多选取第一个
    const first = categories[0];

    const match = this.icons.find(i => i.name === first);

    return match?.icon || null;
  }



  onSubmit() {
    if (this.form.invalid) return;

    let newData: any = { ...this.form.value };
    const change = FormUtils.getChangedFields(newData, this.data)
    this.dialogRef.close(change); // 返回结果给调用方
  }
}
