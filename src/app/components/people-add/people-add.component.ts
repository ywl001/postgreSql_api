import { Component, Inject } from '@angular/core';
import { AbstractControl, FormBuilder, FormGroup, ReactiveFormsModule, ValidationErrors } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { People, TableName } from '../../app-type';
import { PeopleSelect } from '../people-select/people-select';

@Component({
  selector: 'app-people-add',
  templateUrl: './people-add.component.html',
  imports: [MatFormFieldModule,
    MatButtonModule,
    MatCheckboxModule,
    ReactiveFormsModule,
    PeopleSelect,
    MatInputModule,
    MatDialogModule
  ]
})
export class PeopleAddComponent {

  // department: string = ''
  // job: string = ''
  // roomNumber: string = ''

  private _selectPeople: People | null = null;
  public get selectPeople(): People | null {
    return this._selectPeople;
  }
  public set selectPeople(value: People) {
    this._selectPeople = value;
  }

  tableName;

  isManager: boolean = false;

  form: FormGroup;

  constructor(
    private fb: FormBuilder,
    private dialog: MatDialogRef<PeopleAddComponent>,
    @Inject(MAT_DIALOG_DATA) private data: string) {

    this.tableName = this.data;
    if (this.tableName === TableName.mark) {
      this.form = this.fb.group({
        department: [''],
        title: [''],
        is_manager: [false],
      });
    } else if (this.tableName === TableName.building) {
      this.form = this.fb.group({
        room_number: ['', [this.roomNumberValidator]],
      });
    } else if (this.tableName === TableName.police_room || this.tableName === TableName.zhian) {
      this.form = this.fb.group({
        title: [''],
      })
    } else {
      this.form = this.fb.group({});
    }
  }

  onSelectPeople(p: People) {
    this.selectPeople = p
  }

  roomNumberValidator(control: AbstractControl): ValidationErrors | null {
    const value = control.value;
    if (!value) return null;
    const pattern = /^\d-\d{3,}$/;
    return pattern.test(value) ? null : { invalidRoomNumber: true };
  }

  onSubmit() {
    if (this.form.invalid) return;
    const data = { ...this.form.value, people_id: this.selectPeople?.id }
    this.dialog.close(data)
  }

}
