import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ShowroomProductDetailComponent } from './showroom-product-detail.component';

describe('ShowroomProductDetailComponent', () => {
  let fixture: ComponentFixture<ShowroomProductDetailComponent>;
  let component: ShowroomProductDetailComponent;
  let httpMock: HttpTestingController;

  const mockDetailPayload = {
    success: true,
    data: {
      id: 10,
      product_code: 'VT-1001',
      product_name: 'White Marble Glossy',
      category_id: 1,
      category_name: 'Floor Tiles',
      brand: 'Vetrivel',
      brand_logo_path: '',
      uom_name: 'Box',
      uom_symbol: 'BOX',
      description: 'Premium glazed vitrified marble look tile.',
      image_url: '/uploads/products/img-1.jpg',
      size_count: 1,
      created_at: '2026-01-01T00:00:00Z',
      images: [
        {
          id: 1,
          image_name: 'Front View',
          image_path: '/uploads/products/img-1.jpg',
          is_primary: true,
          display_order: 0,
        },
        {
          id: 2,
          image_name: 'Room View',
          image_path: '/uploads/products/img-2.jpg',
          is_primary: false,
          display_order: 1,
        },
      ],
      specifications: [
        { attribute_name: 'Material', attribute_type: 'Material', value_label: 'Vitrified' },
        { attribute_name: 'Finish', attribute_type: 'Finish', value_label: 'Glossy' },
      ],
      sizes: [
        {
          id: 5,
          size_code: 'SZ-600',
          size_name: '2x2 Feet',
          length: 600,
          width: 600,
          measurement_unit: 'MM',
        },
      ],
      textures: [
        {
          id: 3,
          texture_code: 'TEX-01',
          texture_name: 'Carrara Vein',
          texture_path: '/uploads/textures/carrara.jpg',
          texture_type: 'Marble',
          description: 'Subtle grey marble veining',
        },
      ],
    },
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ShowroomProductDetailComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: of(convertToParamMap({ id: '10' })),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ShowroomProductDetailComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('displays tile specifications, sizes, textures and cycles gallery images', () => {
    fixture.detectChanges();

    const req = httpMock.expectOne((r) => r.url.endsWith('/api/showroom/products/10'));
    expect(req.request.method).toBe('GET');
    req.flush(mockDetailPayload);

    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('White Marble Glossy');
    expect(compiled.textContent).toContain('Vitrified');
    expect(compiled.textContent).toContain('2x2 Feet');
    expect(compiled.textContent).toContain('Carrara Vein');

    expect(component.activeImageIndex()).toBe(0);
    component.nextImage();
    expect(component.activeImageIndex()).toBe(1);
    component.previousImage();
    expect(component.activeImageIndex()).toBe(0);
  });
});
