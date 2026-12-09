import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { BrandsComponent } from './brands.component';

describe('BrandsComponent', () => {
  let component: BrandsComponent;
  let fixture: ComponentFixture<BrandsComponent>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BrandsComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(BrandsComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();

    httpMock.expectOne(`${environment.apiUrl}/brands`).flush({
      success: true,
      data: [
        {
          id: 1,
          brand_code: 'BRD-001',
          brand_name: 'Vetrivel',
          description: 'Flagship brand',
          brand_logo_path: '/uploads/brands/vetrivel.png',
          is_active: true,
        },
        {
          id: 2,
          brand_code: 'BRD-002',
          brand_name: 'Kajaria',
          description: 'Partner ceramic brand',
          brand_logo_path: '',
          is_active: false,
        },
      ],
    });
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should compute summary counts and filter brands by search and status', () => {
    expect(component.totalCount()).toBe(2);
    expect(component.activeCount()).toBe(1);
    expect(component.inactiveCount()).toBe(1);

    component.onSearchChange('Kajaria');
    expect(component.filteredBrands().length).toBe(1);
    expect(component.filteredBrands()[0].brand_code).toBe('BRD-002');

    component.clearFilters();
    expect(component.filteredBrands().length).toBe(2);
  });

  it('should fetch next brand code and create a brand on save', () => {
    component.openCreateDrawer();
    httpMock
      .expectOne(`${environment.apiUrl}/brands/next-code`)
      .flush({ success: true, data: { brand_code: 'BRD-003' } });

    expect(component.form.controls.brand_code.value).toBe('BRD-003');

    component.form.patchValue({
      brand_name: 'Somany',
      description: 'Wall & floor tiles',
      is_active: true,
    });
    component.onSave();

    const createReq = httpMock.expectOne(`${environment.apiUrl}/brands`);
    expect(createReq.request.method).toBe('POST');
    createReq.flush({
      success: true,
      data: {
        id: 3,
        brand_code: 'BRD-003',
        brand_name: 'Somany',
        description: 'Wall & floor tiles',
        brand_logo_path: '',
        is_active: true,
      },
    });

    httpMock.expectOne(`${environment.apiUrl}/brands`).flush({
      success: true,
      data: [],
    });

    expect(component.drawerOpen()).toBeFalse();
  });
});
