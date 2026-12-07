import { CommonModule } from '@angular/common';
import {
  Component,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
  inject,
  signal,
} from '@angular/core';
import {
  FormBuilder,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import {
  DynamicFormConfig,
  FormFieldConfig,
  FormMode,
} from '../../models/crud-schema.model';

@Component({
  selector: 'app-dynamic-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './dynamic-form.component.html',
  styleUrl: './dynamic-form.component.scss',
})
export class DynamicFormComponent implements OnChanges {
  private readonly fb = inject(FormBuilder);

  @Input() open = false;
  @Input() mode: FormMode = 'create';
  @Input({ required: true }) config!: DynamicFormConfig;
  @Input() initialValue: Record<string, unknown> | null = null;
  @Input() submitting = false;
  @Input() errorMessage: string | null = null;

  @Output() closed = new EventEmitter<void>();
  @Output() submitted = new EventEmitter<Record<string, unknown>>();

  form: FormGroup = this.fb.group({});
  readonly passwordVisibility = signal<Record<string, boolean>>({});
  readonly attemptedSubmit = signal(false);

  ngOnChanges(changes: SimpleChanges): void {
    if (
      changes['config'] ||
      changes['mode'] ||
      changes['initialValue'] ||
      changes['open']
    ) {
      if (this.config && this.open) {
        this.buildForm();
        this.attemptedSubmit.set(false);
        this.passwordVisibility.set({});
      }
    }
  }

  get modalTitle(): string {
    return this.config?.titles?.[this.mode] ?? '';
  }

  get modalSubtitle(): string | undefined {
    return this.config?.subtitles?.[this.mode];
  }

  get submitLabel(): string {
    if (this.mode === 'edit') {
      return this.config?.submitLabels?.edit ?? 'Save Changes';
    }
    return this.config?.submitLabels?.create ?? 'Create';
  }

  get visibleFields(): FormFieldConfig[] {
    if (!this.config) return [];
    return this.config.fields.filter((field) => {
      if (this.mode === 'view' && field.type === 'password') {
        return false;
      }
      if (this.mode === 'edit' && field.hiddenOnEdit) {
        return false;
      }
      return true;
    });
  }

  isFieldInvalid(key: string): boolean {
    const control = this.form.get(key);
    if (!control) return false;
    return (
      control.invalid &&
      (control.dirty || control.touched || this.attemptedSubmit())
    );
  }

  getFieldError(field: FormFieldConfig): string {
    const control = this.form.get(field.key);
    if (!control || !control.errors) return '';

    if (control.hasError('required')) {
      return `${field.label} is required.`;
    }
    if (control.hasError('email')) {
      return `Please enter a valid ${field.label.toLowerCase()}.`;
    }
    if (control.hasError('minlength')) {
      const req = control.getError('minlength')?.requiredLength;
      return `${field.label} must be at least ${req} characters.`;
    }
    if (control.hasError('maxlength')) {
      const req = control.getError('maxlength')?.requiredLength;
      return `${field.label} must be at most ${req} characters.`;
    }
    if (control.hasError('pattern')) {
      return field.patternMessage || `Invalid ${field.label.toLowerCase()} format.`;
    }
    return `Invalid ${field.label.toLowerCase()}.`;
  }

  isPasswordVisible(key: string): boolean {
    return Boolean(this.passwordVisibility()[key]);
  }

  togglePassword(key: string): void {
    this.passwordVisibility.update((state) => ({
      ...state,
      [key]: !state[key],
    }));
  }

  onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget && !this.submitting) {
      this.closed.emit();
    }
  }

  onClose(): void {
    if (!this.submitting) {
      this.closed.emit();
    }
  }

  onSubmit(): void {
    if (this.mode === 'view') {
      this.closed.emit();
      return;
    }

    this.attemptedSubmit.set(true);
    this.form.markAllAsTouched();

    if (this.form.invalid || this.submitting) {
      return;
    }

    this.submitted.emit(this.form.getRawValue() as Record<string, unknown>);
  }

  private buildForm(): void {
    const controls: Record<string, FormControl> = {};

    for (const field of this.visibleFields) {
      const rawValue =
        this.mode === 'create'
          ? (field.defaultValue ?? (field.type === 'checkbox' ? false : ''))
          : field.type === 'password'
            ? ''
            : (this.initialValue?.[field.key] ??
                field.defaultValue ??
                (field.type === 'checkbox' ? false : ''));

      const validators = this.buildValidators(field);
      const isDisabled =
        this.mode === 'view' ||
        (this.mode === 'edit' && Boolean(field.disabledOnEdit));

      controls[field.key] = new FormControl(
        { value: rawValue, disabled: isDisabled },
        validators
      );
    }

    this.form = this.fb.group(controls);
  }

  private buildValidators(field: FormFieldConfig): ValidatorFn[] {
    const validators: ValidatorFn[] = [];

    if (
      field.required ||
      (this.mode === 'create' && field.requiredOnCreate)
    ) {
      validators.push(Validators.required);
    }
    if (field.email) {
      validators.push(Validators.email);
    }
    if (typeof field.minLength === 'number') {
      validators.push(Validators.minLength(field.minLength));
    }
    if (typeof field.maxLength === 'number') {
      validators.push(Validators.maxLength(field.maxLength));
    }
    if (field.pattern) {
      validators.push(Validators.pattern(field.pattern));
    }

    return validators;
  }
}
