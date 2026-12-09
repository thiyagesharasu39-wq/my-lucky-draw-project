import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ShowroomHomeComponent } from './showroom-home.component';

describe('ShowroomHomeComponent', () => {
  let fixture: ComponentFixture<ShowroomHomeComponent>;
  let component: ShowroomHomeComponent;
  let httpMock: HttpTestingController;

  const mockHomePayload = {
    success: true,
    data: {
      categories: [
        {
          id: 1,
          category_code: 'CAT001',
          category_name: 'Floor Tiles',
          description: 'Durable vitrified floor surfaces',
          product_count: 2,
          preview_image: '/uploads/products/floor.jpg',
        },
      ],
      brands: [
        {
          id: 1,
          brand_code: 'BR001',
          brand_name: 'Vetrivel',
          brand_logo_path: '',
        },
      ],
      featured_products: [
        {
          id: 10,
          product_code: 'VT-1001',
          product_name: 'White Marble Glossy',
          category_id: 1,
          category_name: 'Floor Tiles',
          brand: 'Vetrivel',
          brand_logo_path: '',
          uom_name: 'Box',
          uom_symbol: 'BOX',
          description: 'Glossy white marble look',
          image_url: '/uploads/products/white-marble.jpg',
          size_count: 2,
          created_at: '2026-01-01T00:00:00Z',
        },
      ],
      latest_products: [],
      products: [
        {
          id: 10,
          product_code: 'VT-1001',
          product_name: 'White Marble Glossy',
          category_id: 1,
          category_name: 'Floor Tiles',
          brand: 'Vetrivel',
          brand_logo_path: '',
          uom_name: 'Box',
          uom_symbol: 'BOX',
          description: 'Glossy white marble look',
          image_url: '/uploads/products/white-marble.jpg',
          size_count: 2,
          created_at: '2026-01-01T00:00:00Z',
        },
        {
          id: 11,
          product_code: 'VT-1002',
          product_name: 'Rustic Slate Grey',
          category_id: 1,
          category_name: 'Floor Tiles',
          brand: 'Kajaria',
          brand_logo_path: '',
          uom_name: 'Box',
          uom_symbol: 'BOX',
          description: 'Matte slate surface',
          image_url: '',
          size_count: 1,
          created_at: '2026-01-02T00:00:00Z',
        },
      ],
    },
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ShowroomHomeComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(ShowroomHomeComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('loads showroom home collections and filters by search term and brand', () => {
    fixture.detectChanges();

    const req = httpMock.expectOne((r) => r.url.endsWith('/api/showroom/home'));
    expect(req.request.method).toBe('GET');
    req.flush(mockHomePayload);

    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Explore Our Tile Collections');
    expect(compiled.textContent).toContain('White Marble Glossy');
    expect(component.filteredProducts().length).toBe(2);

    component.onSearchChange('VT-1002');
    expect(component.filteredProducts().length).toBe(1);
    expect(component.filteredProducts()[0].product_name).toBe('Rustic Slate Grey');

    component.clearFilters();
    expect(component.filteredProducts().length).toBe(2);
  });
});
