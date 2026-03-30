import { MatButtonModule } from '@angular/material/button';
import { MatInputModule } from '@angular/material/input';

import { Component, Inject } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatChipInputEvent, MatChipsModule } from '@angular/material/chips';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatRadioModule } from '@angular/material/radio';
import { People, TableName } from '../../app-type';
import { FormUtils } from '../../services/formUtils';

@Component({
  selector: 'app-people-info',
  imports: [MatFormFieldModule,MatChipsModule, MatDialogModule, MatInputModule, MatButtonModule, ReactiveFormsModule, MatRadioModule, MatCheckboxModule],
  templateUrl: './people-attribute.html',
  styleUrls: ['./people-attribute.scss']
})

export class PeopleAttribute {

  form!: FormGroup;
  private originalValue: any = {}; // 保存初始值

  constructor(private fb: FormBuilder,
    @Inject(MAT_DIALOG_DATA) public data: People,
    private dialogRef: MatDialogRef<PeopleAttribute>
  ) {
    console.log(this.data)

    const groupConfig: any = {};

    groupConfig.people = this.fb.group({
      name: [this.data.name || '', Validators.required],
      pid: [this.data.pid || '', [FormUtils.pidValidate]],
      tel: [this.data.tel || [], [FormUtils.phoneValidateArray]], // 改为数组
      address: [this.data.address || ''],
      nation: [this.data.nation || ''],
      is_dead: [!!this.data.is_dead || false],
    });

    if (this.data.relation_table === TableName.people_building) {
      groupConfig.people_building = this.fb.group({
        room_number: [this.data.room_number || '', [FormUtils.roomNumberValidate]],
      });
    }

    if (this.data.relation_table === TableName.people_mark) {
      groupConfig.people_mark = this.fb.group({
        department: [this.data.department || ''],
        title: [this.data.title || ''],
        is_manager: [!!this.data.is_manager],
      });
    }

    this.form = this.fb.group(groupConfig);

    // 保存初始值（深拷贝一份
    // this.originalValue = structuredClone(this.form.value);
    this.originalValue = JSON.parse(JSON.stringify(this.form.value));

  }


  /** 提交 */
  onSubmit() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const payload = this.form.getRawValue();

    const people = FormUtils.getChangedFields(payload.people, this.data)
    let result = { people }
    if (this.data.relation_table) {
      const relation_data = FormUtils.getChangedFields(payload[this.data.relation_table as string], this.data)
      result = { ...result, [this.data.relation_table]: relation_data }
    }

    // 过滤掉空对象
    for (const key in result) {
      const k = key as keyof typeof result;
      if (Object.keys(result[k]).length === 0) {
        delete result[k];
      }
    }
    this.dialogRef.close(result)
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
    control?.setValue(current.filter((t:any) => t !== tel));
  }
}
