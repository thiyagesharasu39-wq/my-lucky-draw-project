import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { TileAttributesComponent } from './tile-attributes.component';

describe('TileAttributesComponent', () => {
  let component: TileAttributesComponent;
  let fixture: ComponentFixture<TileAttributesComponent>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TileAttributesComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(TileAttributesComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();

    httpMock.expectOne(`${environment.apiUrl}/attributes`).flush({
      success: true,
      data: [
        {
          id: 1,
          attribute_code: 'ATTR-001',
          attribute_name: 'Material',
          attribute_type: 'Material',
          description: 'Tile body composition',
          is_active: true,
          values_count: 3,
        },
        {
          id: 2,
          attribute_code: 'ATTR-002',
          attribute_name: 'Finish',
          attribute_type: 'Finish',
          description: 'Surface sheen',
          is_active: false,
          values_count: 4,
        },
      ],
    });
    httpMock.expectOne(`${environment.apiUrl}/attributes/types`).flush({
      success: true,
      data: ['Material', 'Finish'],
    });
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should compute summary counts and filter attributes dynamically', () => {
    expect(component.totalCount()).toBe(2);
    expect(component.activeCount()).toBe(1);
    expect(component.inactiveCount()).toBe(1);

    component.typeFilter.set('Finish');
    expect(component.filteredAttributes().length).toBe(1);
    expect(component.filteredAttributes()[0].attribute_code).toBe('ATTR-002');

    component.clearFilters();
    expect(component.filteredAttributes().length).toBe(2);
  });

  it('should fetch next code when opening Create drawer and create attribute on save', () => {
    component.openCreateDrawer();
    const codeReq = httpMock.expectOne(`${environment.apiUrl}/attributes/next-code`);
    codeReq.flush({ success: true, data: { attribute_code: 'ATTR-003' } });

    expect(component.form.controls.attribute_code.value).toBe('ATTR-003');

    component.form.patchValue({
      attribute_name: 'Thickness',
      attribute_type: 'Material',
      description: 'Nominal thickness',
      is_active: true,
    });
    component.onSave();

    const createReq = httpMock.expectOne(`${environment.apiUrl}/attributes`);
    expect(createReq.request.method).toBe('POST');
    createReq.flush({
      success: true,
      data: {
        id: 3,
        attribute_code: 'ATTR-003',
        attribute_name: 'Thickness',
        attribute_type: 'Material',
        description: 'Nominal thickness',
        is_active: true,
      },
    });

    httpMock.expectOne(`${environment.apiUrl}/attributes`).flush({
      success: true,
      data: [],
    });
    httpMock.expectOne(`${environment.apiUrl}/attributes/types`).flush({
      success: true,
      data: ['Material', 'Finish'],
    });

    expect(component.drawerOpen()).toBeFalse();
  });
});
