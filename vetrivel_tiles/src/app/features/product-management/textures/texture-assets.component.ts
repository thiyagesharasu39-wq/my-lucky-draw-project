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
  TextureAsset,
  TextureAssetPayload,
  TextureAssetService,
  TextureMapType,
} from '../services/texture-asset.service';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);
const ALLOWED_EXT_REGEX = /\.(jpg|jpeg|png|webp)$/i;
const MAX_TEXTURE_BYTES = 10 * 1024 * 1024;

@Component({
  selector: 'app-texture-assets',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    RouterLink,
    ConfirmDialogComponent,
  ],
  templateUrl: './texture-assets.component.html',
  styleUrl: './texture-assets.component.scss',
})
export class TextureAssetsComponent implements OnInit {
  private readonly textureService = inject(TextureAssetService);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  readonly textureTypes: TextureMapType[] = [
    'Albedo',
    'Normal',
    'Roughness',
    'Bump',
    'Ambient Occlusion',
    'Specular',
  ];

  readonly textures = signal<TextureAsset[]>([]);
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
  readonly selectedTexture = signal<TextureAsset | null>(null);
  readonly selectedFile = signal<File | null>(null);
  readonly localPreviewUrl = signal<string | null>(null);
  readonly saving = signal(false);
  readonly drawerError = signal<string | null>(null);

  // Preview lightbox
  readonly lightboxTexture = signal<TextureAsset | null>(null);

  // Delete dialog
  readonly deleteDialogOpen = signal(false);
  readonly textureToDelete = signal<TextureAsset | null>(null);
  readonly deleting = signal(false);
  readonly deleteError = signal<string | null>(null);

  // Summary counts
  readonly totalCount = computed(() => this.textures().length);
  readonly activeCount = computed(
    () => this.textures().filter((t) => t.is_active).length
  );
  readonly inactiveCount = computed(
    () => this.textures().filter((t) => !t.is_active).length
  );

  // Filtered rows
  readonly filteredTextures = computed(() => {
    const search = this.searchTerm().trim().toLowerCase();
    const type = this.typeFilter().trim().toLowerCase();
    const status = this.statusFilter();

    return this.textures().filter((item) => {
      const matchesSearch =
        !search ||
        item.texture_name.toLowerCase().includes(search) ||
        item.texture_code.toLowerCase().includes(search);
      const matchesType =
        !type || item.texture_type.toLowerCase() === type;
      const matchesStatus =
        !status ||
        (status === 'active' && item.is_active) ||
        (status === 'inactive' && !item.is_active);

      return matchesSearch && matchesType && matchesStatus;
    });
  });

  readonly form = this.fb.nonNullable.group({
    texture_code: [
      '',
      [
        Validators.required,
        Validators.maxLength(50),
        Validators.pattern(/^[A-Za-z0-9_-]+$/),
      ],
    ],
    texture_name: ['', [Validators.required, Validators.maxLength(150)]],
    texture_type: ['Albedo', [Validators.required]],
    description: [''],
    is_active: [true],
  });

  ngOnInit(): void {
    this.loadTextures();
  }

  getTextureUrl(texturePath: string): string {
    return this.textureService.resolveTextureUrl(texturePath);
  }

  loadTextures(): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    this.textureService
      .getAll()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false))
      )
      .subscribe({
        next: (rows) => this.textures.set(rows),
        error: (err: Error) => this.errorMessage.set(err.message),
      });
  }

  clearFilters(): void {
    this.searchTerm.set('');
    this.typeFilter.set('');
    this.statusFilter.set('');
  }

  openCreateDrawer(): void {
    this.drawerMode.set('create');
    this.selectedTexture.set(null);
    this.clearFileSelection();
    this.drawerError.set(null);
    this.form.enable();
    this.form.reset({
      texture_code: '',
      texture_name: '',
      texture_type: 'Albedo',
      description: '',
      is_active: true,
    });
    this.drawerOpen.set(true);

    this.textureService
      .getNextCode()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (code) => {
          if (
            this.drawerMode() === 'create' &&
            !this.form.controls.texture_code.value
          ) {
            this.form.patchValue({ texture_code: code });
          }
        },
      });
  }

  openViewDrawer(item: TextureAsset): void {
    this.populateDrawer(item, 'view');
    this.form.disable();
  }

  openEditDrawer(item: TextureAsset): void {
    this.populateDrawer(item, 'edit');
    this.form.enable();
  }

  closeDrawer(): void {
    if (!this.saving()) {
      this.clearFileSelection();
      this.drawerOpen.set(false);
      this.drawerError.set(null);
    }
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    this.drawerError.set(null);

    if (!file) return;

    if (
      !ALLOWED_EXT_REGEX.test(file.name) ||
      (file.type && !ALLOWED_MIME_TYPES.has(file.type.toLowerCase()))
    ) {
      this.drawerError.set('Only JPG, PNG, and WEBP texture files are allowed.');
      input.value = '';
      return;
    }

    if (file.size > MAX_TEXTURE_BYTES) {
      this.drawerError.set('Texture file size must be 10 MB or smaller.');
      input.value = '';
      return;
    }

    this.clearFileSelection();
    this.selectedFile.set(file);
    this.localPreviewUrl.set(URL.createObjectURL(file));
    input.value = '';
  }

  onSave(): void {
    if (this.drawerMode() === 'view') {
      this.closeDrawer();
      return;
    }

    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving()) {
      return;
    }

    const mode = this.drawerMode();
    if (mode === 'create' && !this.selectedFile()) {
      this.drawerError.set('Please select a texture image file to upload.');
      return;
    }

    const raw = this.form.getRawValue();
    const payload: TextureAssetPayload = {
      texture_code: raw.texture_code.trim().toUpperCase(),
      texture_name: raw.texture_name.trim(),
      texture_type: raw.texture_type,
      description: raw.description.trim(),
      is_active: Boolean(raw.is_active),
      file: this.selectedFile(),
    };

    this.saving.set(true);
    this.drawerError.set(null);

    const targetId = this.selectedTexture()?.id;
    const req$ =
      mode === 'edit' && targetId
        ? this.textureService.update(targetId, payload)
        : this.textureService.create(payload);

    req$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.saving.set(false))
      )
      .subscribe({
        next: () => {
          this.clearFileSelection();
          this.drawerOpen.set(false);
          this.showToast(
            'success',
            mode === 'edit'
              ? 'Texture asset updated successfully.'
              : 'Texture asset created successfully.'
          );
          this.loadTextures();
        },
        error: (err: Error) => this.drawerError.set(err.message),
      });
  }

  openLightbox(item: TextureAsset): void {
    this.lightboxTexture.set(item);
  }

  closeLightbox(): void {
    this.lightboxTexture.set(null);
  }

  confirmDelete(item: TextureAsset): void {
    this.textureToDelete.set(item);
    this.deleteError.set(null);
    this.deleteDialogOpen.set(true);
  }

  cancelDelete(): void {
    this.deleteDialogOpen.set(false);
    this.textureToDelete.set(null);
    this.deleteError.set(null);
  }

  executeDelete(): void {
    const target = this.textureToDelete();
    if (!target || this.deleting()) return;

    this.deleting.set(true);
    this.deleteError.set(null);

    this.textureService
      .remove(target.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.deleting.set(false))
      )
      .subscribe({
        next: () => {
          this.deleteDialogOpen.set(false);
          this.textureToDelete.set(null);
          this.showToast(
            'success',
            `Texture "${target.texture_name}" deleted.`
          );
          this.loadTextures();
        },
        error: (err: Error) => this.deleteError.set(err.message),
      });
  }

  private populateDrawer(item: TextureAsset, mode: 'edit' | 'view'): void {
    this.drawerMode.set(mode);
    this.selectedTexture.set(item);
    this.clearFileSelection();
    this.drawerError.set(null);

    this.form.reset({
      texture_code: item.texture_code,
      texture_name: item.texture_name,
      texture_type: item.texture_type || 'Albedo',
      description: item.description,
      is_active: item.is_active,
    });
    this.drawerOpen.set(true);
  }

  private clearFileSelection(): void {
    const preview = this.localPreviewUrl();
    if (preview) {
      URL.revokeObjectURL(preview);
    }
    this.localPreviewUrl.set(null);
    this.selectedFile.set(null);
  }

  private showToast(type: 'success' | 'error', text: string): void {
    this.notification.set({ type, text });
    setTimeout(() => {
      this.notification.set(null);
    }, 4500);
  }
}
