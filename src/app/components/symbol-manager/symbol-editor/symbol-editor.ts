import { ChangeDetectorRef, Component, EventEmitter, Input, Output, SimpleChanges } from '@angular/core';
import { FormGroup, FormBuilder, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { SymbolType } from 'd3';
import { SymbolItem } from '../../../app-type';
import { ApiService } from '../../../services/api.service';

@Component({
  selector: 'app-symbol-editor',
  imports: [FormsModule],
  templateUrl: './symbol-editor.html',
  styleUrl: './symbol-editor.scss',
})
export class SymbolEditor {

  @Input() item: SymbolItem | null = null;
  @Output() save = new EventEmitter<{ name: string; url: string; file: File | null }>();
  @Output() reset = new EventEmitter();
  @Output() del = new EventEmitter();

  form = {
    name: '',
    file: null as File | null,
    url: ''
  };

  private url = ''

  constructor(private cdr: ChangeDetectorRef) {

  }

  ngOnChanges() {
    console.log('set item')
    if (this.item) {
      this.form = {
        name: this.item.name,
        file: null,
        url: this.item.url || ''
      };
    } else {
      this.form = { name: '', file: null, url: '' };
    }
  }

  onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    if (!input.files?.length) return;
    const file = input.files[0];
    this.form.file = file;

    // 预览图片
    const reader = new FileReader();
    reader.onload = () => {
      this.form.url = reader.result as string;
      this.cdr.markForCheck()
    }
    reader.readAsDataURL(file);
  }

  triggerFileInput(fileInput: HTMLInputElement) {
    fileInput.click();
  }

  onReset() {
    this.reset.emit()
  }

  onDelete() {
    this.del.emit()
  }

  async submit() {
    if (!this.form.name.trim()) { alert('请输入名称'); return; }
    if (!this.form.url.trim()) { alert('请上传图片'); return; }

    this.save.emit(this.form)
    this.form = { name: '', file: null, url: '' };
  }
}
