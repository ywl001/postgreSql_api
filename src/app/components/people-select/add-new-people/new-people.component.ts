import { Component, EventEmitter, Input, Output } from '@angular/core';
import { MatIconModule, MatIconRegistry } from '@angular/material/icon';
import { DomSanitizer } from '@angular/platform-browser';

import * as toastr from 'toastr';
import { People, TableName } from '../../../app-type';
import { FormUtils } from '../../../services/formUtils';
import { MatFormFieldModule } from '@angular/material/form-field';
import { AbstractControl, FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { MatInputModule } from '@angular/material/input';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatButtonModule } from '@angular/material/button';
import { ApiService } from '../../../services/api.service';
import { MatChipInputEvent, MatChipsModule } from '@angular/material/chips';


@Component({
  selector: 'app-add-new-people',
  templateUrl: './new-people.component.html',
  styleUrls: ['./new-people.component.scss'],
  imports: [MatFormFieldModule,
    ReactiveFormsModule,
    MatInputModule,
    MatCheckboxModule,
    MatIconModule,
    MatButtonModule,
    MatChipsModule
  ]
})
export class NewPeopleComponent {

  isShowRandomIcon: boolean = false;

  form!: FormGroup;

  @Output() cancelAddNew: EventEmitter<null> = new EventEmitter();
  @Output() newPeople: EventEmitter<People> = new EventEmitter();

  @Input() data!: People

  constructor(private api: ApiService,
    private fb: FormBuilder) {


    this.form = this.fb.group({
      name: [this.data?.name || '', Validators.required], // ✅ 必填
      pid: [this.data?.pid || '', this.pidValidator()], // ✅ 自定义身份证校验
      tel: [[], [FormUtils.phoneValidateArray]], // ✅ 非必填，但若填写则需符合格式
      is_dead: [this.data?.is_dead ? 1 : 0],
    });

    this.form.get('is_dead')?.valueChanges.subscribe(value => {
      this.isShowRandomIcon = value;
    });
  }

  ngOnChanges() {
    this.form.patchValue(this.data)
  }

  /** ✅ 身份证号验证器 */
  private pidValidator() {
    return (control: AbstractControl): ValidationErrors | null => {
      const value = control.value?.trim();
      if (!value) return null; // 允许为空
      return FormUtils.isPid(value) ? null : { invalidPid: true };
    };
  }

  addTel(event: MatChipInputEvent) {
    const input = event.input;
    const value = (event.value || '').trim();

    if (value) {
      const control = this.form.get('people.tel');
      const current = control?.value || [];

      // 简单校验手机号格式
      if (/^[1][3-9]\d{9}$/.test(value)) {
        control?.setValue([...current, value]);
      }
    }

    if (input) input.value = '';
  }

  removeTel(tel: string) {
    const control = this.form.get('people.tel');
    const current = control?.value || [];
    control?.setValue(current.filter((t: any) => t !== tel));
  }

  /** ✅ 电话号码验证器 */
  private telValidator() {
    return (control: AbstractControl): ValidationErrors | null => {
      const value = control.value?.trim();
      if (!value) return null; // 不填不验证
      const phonePattern = /^1\d{10}$/; // 简单手机号格式验证
      return phonePattern.test(value) ? null : { invalidTel: true };
    };
  }

  onSubmit() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const name_pinyin = FormUtils.getPinyin(this.form.value.name)
    const data = { ...this.form.value, sex: this.getSex(), name_pinyin }
    console.log(data)
    this.api.create(TableName.people, data).subscribe(res => {
      if (res.id) {
        data.id = res.id
        this.newPeople.emit(data)
      }
    })
  }

  onRandomPid() {
    this.data.pid = FormUtils.getRandomID('410000')
    this.form.patchValue(this.data)
  }

  onCancel() {
    this.cancelAddNew.emit();
  }

  private isRandomPid() {
    return this.data.pid?.substring(0, 8) == '41000018'
  }

  private getSex() {
    if (this.isRandomPid()) {
      return '男'
    }
    return Number(this.data?.pid?.substring(16, 17)) % 2 == 0 ? '女' : '男';
  }

}
