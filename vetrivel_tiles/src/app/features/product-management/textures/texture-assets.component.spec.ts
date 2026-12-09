import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { TextureAssetsComponent } from './texture-assets.component';

describe('TextureAssetsComponent', () => {
  let component: TextureAssetsComponent;
  let fixture: ComponentFixture<TextureAssetsComponent>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TextureAssetsComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(TextureAssetsComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();

    httpMock.expectOne(`${environment.apiUrl}/texture-assets`).flush({
      success: true,
      data: [
        {
          id: 1,
          texture_code: 'TEX-001',
          texture_name: 'Carrara Albedo',
          texture_path: '/uploads/textures/carrara.png',
          texture_type: 'Albedo',
          description: 'Marble diffuse map',
          is_active: true,
        },
        {
          id: 2,
          texture_code: 'TEX-002',
          texture_name: 'Slate Normal',
          texture_path: '/uploads/textures/slate-normal.png',
          texture_type: 'Normal',
          description: 'Surface bump normal map',
          is_active: false,
        },
      ],
    });
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should compute summary counts and filter by texture type and status', () => {
    expect(component.totalCount()).toBe(2);
    expect(component.activeCount()).toBe(1);
    expect(component.inactiveCount()).toBe(1);

    component.typeFilter.set('Normal');
    expect(component.filteredTextures().length).toBe(1);
    expect(component.filteredTextures()[0].texture_code).toBe('TEX-002');

    component.clearFilters();
    expect(component.filteredTextures().length).toBe(2);
  });

  it('should require a texture file on create and resolve full texture URL', () => {
    expect(component.getTextureUrl('/uploads/textures/carrara.png')).toBe(
      'http://localhost:5000/uploads/textures/carrara.png'
    );

    component.openCreateDrawer();
    httpMock
      .expectOne(`${environment.apiUrl}/texture-assets/next-code`)
      .flush({ success: true, data: { texture_code: 'TEX-003' } });

    component.form.patchValue({ texture_name: 'Oak Roughness' });
    component.onSave();

    expect(component.drawerError()).toContain('Please select a texture image file');
  });
});
