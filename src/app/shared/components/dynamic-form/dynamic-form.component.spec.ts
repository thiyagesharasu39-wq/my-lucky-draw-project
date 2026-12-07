import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DynamicFormConfig } from '../../models/crud-schema.model';
import { DynamicFormComponent } from './dynamic-form.component';

describe('DynamicFormComponent', () => {
  let component: DynamicFormComponent;
  let fixture: ComponentFixture<DynamicFormComponent>;

  const mockConfig: DynamicFormConfig = {
    titles: {
      create: 'Create Role',
      edit: 'Edit Role',
      view: 'View Role',
    },
    fields: [
      { key: 'name', label: 'Role Code', type: 'text', required: true },
      { key: 'is_active', label: 'Active', type: 'checkbox', defaultValue: true },
    ],
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DynamicFormComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(DynamicFormComponent);
    component = fixture.componentInstance;
    component.config = mockConfig;
    component.open = true;
    component.mode = 'create';
    component.ngOnChanges({
      open: {
        currentValue: true,
        previousValue: false,
        firstChange: true,
        isFirstChange: () => true,
      },
    });
    fixture.detectChanges();
  });

  it('should build controls from JSON fields and emit submitted payload when valid', () => {
    const submitSpy = spyOn(component.submitted, 'emit');

    expect(component.form.invalid).toBeTrue();
    component.form.patchValue({ name: 'manager', is_active: true });
    component.onSubmit();

    expect(submitSpy).toHaveBeenCalledWith({
      name: 'manager',
      is_active: true,
    });
  });

  it('should disable fields in view mode', () => {
    component.mode = 'view';
    component.initialValue = { name: 'admin', is_active: true };
    component.ngOnChanges({
      mode: {
        currentValue: 'view',
        previousValue: 'create',
        firstChange: false,
        isFirstChange: () => false,
      },
    });
    fixture.detectChanges();

    expect(component.form.disabled).toBeTrue();
  });
});
