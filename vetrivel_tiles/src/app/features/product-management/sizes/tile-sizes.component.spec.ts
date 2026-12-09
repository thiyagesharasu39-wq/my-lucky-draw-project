import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { TileSizesComponent } from './tile-sizes.component';

describe('TileSizesComponent', () => {
  let component: TileSizesComponent;
  let fixture: ComponentFixture<TileSizesComponent>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TileSizesComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(TileSizesComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();

    httpMock.expectOne(`${environment.apiUrl}/tile-sizes`).flush({
      success: true,
      data: [
        {
          id: 1,
          size_code: 'SIZE-001',
          size_name: '600 x 600 mm',
          length: 600,
          width: 600,
          measurement_unit: 'MM',
          description: 'Standard floor tile',
          is_active: true,
        },
        {
          id: 2,
          size_code: 'SIZE-002',
          size_name: '60 x 120 cm',
          length: 60,
          width: 120,
          measurement_unit: 'CM',
          description: 'Large format slab',
          is_active: false,
        },
      ],
    });
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should compute summary counts and filter by unit and status', () => {
    expect(component.totalCount()).toBe(2);
    expect(component.activeCount()).toBe(1);
    expect(component.inactiveCount()).toBe(1);

    component.unitFilter.set('CM');
    expect(component.filteredSizes().length).toBe(1);
    expect(component.filteredSizes()[0].size_code).toBe('SIZE-002');

    component.clearFilters();
    expect(component.filteredSizes().length).toBe(2);
  });

  it('should validate positive length/width and create tile size', () => {
    component.openCreateDrawer();
    httpMock
      .expectOne(`${environment.apiUrl}/tile-sizes/next-code`)
      .flush({ success: true, data: { size_code: 'SIZE-003' } });

    expect(component.form.controls.size_code.value).toBe('SIZE-003');

    component.form.patchValue({
      size_name: '300 x 450 mm',
      length: -10,
      width: 450,
    });
    expect(component.form.invalid).toBeTrue();

    component.form.patchValue({
      size_name: '300 x 450 mm',
      length: 300,
      width: 450,
      measurement_unit: 'MM',
      is_active: true,
    });
    component.onSave();

    const createReq = httpMock.expectOne(`${environment.apiUrl}/tile-sizes`);
    expect(createReq.request.method).toBe('POST');
    createReq.flush({
      success: true,
      data: {
        id: 3,
        size_code: 'SIZE-003',
        size_name: '300 x 450 mm',
        length: 300,
        width: 450,
        measurement_unit: 'MM',
        description: '',
        is_active: true,
      },
    });

    httpMock.expectOne(`${environment.apiUrl}/tile-sizes`).flush({
      success: true,
      data: [],
    });

    expect(component.drawerOpen()).toBeFalse();
  });
});
