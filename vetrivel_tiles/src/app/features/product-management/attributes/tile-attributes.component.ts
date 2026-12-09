import { CommonModule } from '@angular/common';
import {
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  FormBuilder,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import {
  AttributeService,
  TileAttribute,
  TileAttributePayload,
  TileAttributeValue,
} from '../services/attribute.service';

const CUSTOM_TYPE_OPTION = '__custom__';

@Component({
  selector: 'app-tile-attributes',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    RouterLink,
    ConfirmDialogComponent,
  ],
  templateUrl: './tile-attributes.component.html',
  styleUrl: './tile-attributes.component.scss',
})
export class TileAttributesComponent implements OnInit {
  private readonly attributeService = inject(AttributeService);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  readonly customTypeOption = CUSTOM_TYPE_OPTION;

  readonly attributes = signal<TileAttribute[]>([]);
  readonly attributeTypes = signal<string[]>([]);
  readonly loading = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly notification = signal<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Filters
  readonly searchTerm = signal('');
  readonly typeFilter = signal('');
  readonly statusFilter = signal('');

  // Drawer state
  readonly drawerOpen = signal(false);
  readonly drawerMode = signal<'create' | 'edit' | 'view'>('create');
  readonly selectedAttribute = signal<TileAttribute | null>(null);
  readonly saving = signal(false);
  readonly drawerError = signal<string | null>(null);

  // Attribute values state (Admin.attribute_values)
  readonly attributeValues = signal<TileAttributeValue[]>([]);
  readonly valuesLoading = signal(false);
  readonly newValueLabel = signal('');
  readonly valueSaving = signal(false);
  readonly valueError = signal<string | null>(null);

  // Delete confirmation
  readonly deleteDialogOpen = signal(false);
  readonly attributeToDelete = signal<TileAttribute | null>(null);
  readonly deleting = signal(false);
  readonly deleteError = signal<string | null>(null);

  // Summary metrics
  readonly totalCount = computed(() => this.attributes().length);
  readonly activeCount = computed(
    () => this.attributes().filter((a) => a.is_active).length
  );
  readonly inactiveCount = computed(
    () => this.attributes().filter((a) => !a.is_active).length
  );

  // Filtered rows
  readonly filteredAttributes = computed(() => {
    const search = this.searchTerm().trim().toLowerCase();
    const type = this.typeFilter().trim().toLowerCase();
    const status = this.statusFilter();

    return this.attributes().filter((attr) => {
      const matchesSearch =
        !search ||
        attr.attribute_name.toLowerCase().includes(search) ||
        attr.attribute_code.toLowerCase().includes(search);
      const matchesType =
        !type || attr.attribute_type.toLowerCase() === type;
      const matchesStatus =
        !status ||
        (status === 'active' && attr.is_active) ||
        (status === 'inactive' && !attr.is_active);

      return matchesSearch && matchesType && matchesStatus;
    });
  });

  readonly form = this.fb.nonNullable.group({
    attribute_code: [
      '',
      [
        Validators.required,
        Validators.maxLength(50),
        Validators.pattern(/^[A-Za-z0-9_-]+$/),
      ],
    ],
    attribute_name: ['', [Validators.required, Validators.maxLength(100)]],
    attribute_type: ['', [Validators.required, Validators.maxLength(50)]],
    custom_type: ['', [Validators.maxLength(50)]],
    description: [''],
    is_active: [true],
  });

  ngOnInit(): void {
    this.loadData();
  }

  loadData(): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    this.attributeService
      .getAll()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false))
      )
      .subscribe({
        next: (rows) => this.attributes.set(rows),
        error: (err: Error) => this.errorMessage.set(err.message),
      });

    this.loadTypes();
  }

  clearFilters(): void {
    this.searchTerm.set('');
    this.typeFilter.set('');
    this.statusFilter.set('');
  }

  openCreateDrawer(): void {
    this.drawerMode.set('create');
    this.selectedAttribute.set(null);
    this.attributeValues.set([]);
    this.drawerError.set(null);
    this.valueError.set(null);
    this.form.enable();
    this.form.reset({
      attribute_code: '',
      attribute_name: '',
      attribute_type: this.attributeTypes()[0] ?? CUSTOM_TYPE_OPTION,
      custom_type: '',
      description: '',
      is_active: true,
    });
    this.drawerOpen.set(true);

    this.attributeService
      .getNextCode()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (code) => {
          if (this.drawerMode() === 'create' && !this.form.controls.attribute_code.value) {
            this.form.patchValue({ attribute_code: code });
          }
        },
      });
  }

  openViewDrawer(attr: TileAttribute): void {
    this.openExistingDrawer(attr, 'view');
    this.form.disable();
  }

  openEditDrawer(attr: TileAttribute): void {
    this.openExistingDrawer(attr, 'edit');
    this.form.enable();
  }

  closeDrawer(): void {
    if (!this.saving()) {
      this.drawerOpen.set(false);
      this.drawerError.set(null);
      this.valueError.set(null);
    }
  }

  get isCustomTypeSelected(): boolean {
    return this.form.controls.attribute_type.value === CUSTOM_TYPE_OPTION;
  }

  onSave(): void {
    if (this.drawerMode() === 'view') {
      this.closeDrawer();
      return;
    }

    this.form.markAllAsTouched();
    const raw = this.form.getRawValue();
    const resolvedType =
      raw.attribute_type === CUSTOM_TYPE_OPTION
        ? raw.custom_type.trim()
        : raw.attribute_type.trim();

    if (this.form.invalid || !resolvedType || this.saving()) {
      if (!resolvedType) {
        this.drawerError.set('Please select or enter an attribute type.');
      }
      return;
    }

    const payload: TileAttributePayload = {
      attribute_code: raw.attribute_code.trim().toUpperCase(),
      attribute_name: raw.attribute_name.trim(),
      attribute_type: resolvedType,
      description: raw.description.trim(),
      is_active: Boolean(raw.is_active),
    };

    this.saving.set(true);
    this.drawerError.set(null);

    const mode = this.drawerMode();
    const targetId = this.selectedAttribute()?.id;

    const req$ =
      mode === 'edit' && targetId
        ? this.attributeService.update(targetId, payload)
        : this.attributeService.create(payload);

    req$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.saving.set(false))
      )
      .subscribe({
        next: () => {
          this.drawerOpen.set(false);
          this.showToast(
            'success',
            mode === 'edit'
              ? 'Attribute updated successfully.'
              : 'Attribute created successfully.'
          );
          this.loadData();
        },
        error: (err: Error) => this.drawerError.set(err.message),
      });
  }

  onAddValue(): void {
    const attr = this.selectedAttribute();
    const label = this.newValueLabel().trim();
    if (!attr || !label || this.valueSaving()) {
      return;
    }

    this.valueSaving.set(true);
    this.valueError.set(null);

    this.attributeService
      .addValue(attr.id, label)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.valueSaving.set(false))
      )
      .subscribe({
        next: (created) => {
          this.attributeValues.update((list) => [...list, created]);
          this.newValueLabel.set('');
          this.loadData();
        },
        error: (err: Error) => this.valueError.set(err.message),
      });
  }

  onToggleValue(val: TileAttributeValue): void {
    const attr = this.selectedAttribute();
    if (!attr) return;

    this.attributeService
      .toggleValueStatus(attr.id, val.id, !val.is_active)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (updated) => {
          this.attributeValues.update((list) =>
            list.map((item) => (item.id === updated.id ? updated : item))
          );
        },
        error: (err: Error) => this.valueError.set(err.message),
      });
  }

  onDeleteValue(val: TileAttributeValue): void {
    const attr = this.selectedAttribute();
    if (!attr) return;

    this.attributeService
      .removeValue(attr.id, val.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.attributeValues.update((list) =>
            list.filter((item) => item.id !== val.id)
          );
          this.loadData();
        },
        error: (err: Error) => this.valueError.set(err.message),
      });
  }

  confirmDelete(attr: TileAttribute): void {
    this.attributeToDelete.set(attr);
    this.deleteError.set(null);
    this.deleteDialogOpen.set(true);
  }

  cancelDelete(): void {
    this.deleteDialogOpen.set(false);
    this.attributeToDelete.set(null);
    this.deleteError.set(null);
  }

  executeDelete(): void {
    const target = this.attributeToDelete();
    if (!target || this.deleting()) return;

    this.deleting.set(true);
    this.deleteError.set(null);

    this.attributeService
      .remove(target.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.deleting.set(false))
      )
      .subscribe({
        next: () => {
          this.deleteDialogOpen.set(false);
          this.attributeToDelete.set(null);
          this.showToast(
            'success',
            `Attribute "${target.attribute_name}" deleted.`
          );
          this.loadData();
        },
        error: (err: Error) => this.deleteError.set(err.message),
      });
  }

  private openExistingDrawer(
    attr: TileAttribute,
    mode: 'edit' | 'view'
  ): void {
    this.drawerMode.set(mode);
    this.selectedAttribute.set(attr);
    this.drawerError.set(null);
    this.valueError.set(null);
    this.newValueLabel.set('');

    const knownTypes = this.attributeTypes();
    const isKnownType = knownTypes.includes(attr.attribute_type);

    this.form.reset({
      attribute_code: attr.attribute_code,
      attribute_name: attr.attribute_name,
      attribute_type: isKnownType ? attr.attribute_type : CUSTOM_TYPE_OPTION,
      custom_type: isKnownType ? '' : attr.attribute_type,
      description: attr.description,
      is_active: attr.is_active,
    });

    this.drawerOpen.set(true);
    this.loadAttributeValues(attr.id);
  }

  private loadAttributeValues(attributeId: number): void {
    this.valuesLoading.set(true);
    this.attributeService
      .getById(attributeId)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.valuesLoading.set(false))
      )
      .subscribe({
        next: (detail) => this.attributeValues.set(detail.values ?? []),
        error: (err: Error) => this.valueError.set(err.message),
      });
  }

  private loadTypes(): void {
    this.attributeService
      .getTypes()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (types) => this.attributeTypes.set(types),
      });
  }

  private showToast(type: 'success' | 'error', text: string): void {
    this.notification.set({ type, text });
    setTimeout(() => {
      this.notification.set(null);
    }, 4500);
  }
}
