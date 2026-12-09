import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { UomsComponent } from './uoms.component';

describe('UomsComponent', () => {
  let component: UomsComponent;
  let fixture: ComponentFixture<UomsComponent>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UomsComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(UomsComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();

    httpMock.expectOne(`${environment.apiUrl}/uoms`).flush({
      success: true,
      data: [
        {
          id: 1,
          unit_code: 'UOM-001',
          unit_name: 'Square Feet',
          unit_symbol: 'sqft',
          description: 'Area unit',
          is_active: true,
        },
        {
          id: 2,
          unit_code: 'UOM-002',
          unit_name: 'Box',
          unit_symbol: 'box',
          description: 'Carton packing',
          is_active: false,
        },
      ],
    });
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should compute summary counts and filter by search and status', () => {
    expect(component.totalCount()).toBe(2);
    expect(component.activeCount()).toBe(1);
    expect(component.inactiveCount()).toBe(1);

    component.onSearchChange('box');
    expect(component.filteredUoms().length).toBe(1);
    expect(component.filteredUoms()[0].unit_code).toBe('UOM-002');

    component.clearFilters();
    expect(component.filteredUoms().length).toBe(2);
  });

  it('should fetch next UOM code and create a UOM record on save', () => {
    component.openCreateDrawer();
    httpMock
      .expectOne(`${environment.apiUrl}/uoms/next-code`)
      .flush({ success: true, data: { unit_code: 'UOM-003' } });

    expect(component.form.controls.unit_code.value).toBe('UOM-003');

    component.form.patchValue({
      unit_name: 'Piece',
      unit_symbol: 'pcs',
      description: 'Single tile piece',
      is_active: true,
    });
    component.onSave();

    const createReq = httpMock.expectOne(`${environment.apiUrl}/uoms`);
    expect(createReq.request.method).toBe('POST');
    createReq.flush({
      success: true,
      data: {
        id: 3,
        unit_code: 'UOM-003',
        unit_name: 'Piece',
        unit_symbol: 'pcs',
        description: 'Single tile piece',
        is_active: true,
      },
    });

    httpMock.expectOne(`${environment.apiUrl}/uoms`).flush({
      success: true,
      data: [],
    });

    expect(component.drawerOpen()).toBeFalse();
  });
});
