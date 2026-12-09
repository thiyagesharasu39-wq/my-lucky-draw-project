import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { ProductImagesComponent } from './product-images.component';

describe('ProductImagesComponent', () => {
  let component: ProductImagesComponent;
  let fixture: ComponentFixture<ProductImagesComponent>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProductImagesComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ProductImagesComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();

    httpMock.expectOne('http://localhost:5000/api/products').flush({
      success: true,
      data: [
        {
          id: 1,
          product_code: 'VT-1001',
          product_name: 'White Marble Glossy',
          category_id: 1,
          brand: 'Vetrivel',
          description: '',
          status: 'Active',
          created_at: '',
          updated_at: '',
        },
      ],
    });

    httpMock.expectOne(`${environment.apiUrl}/product-images`).flush({
      success: true,
      data: [
        {
          id: 1,
          product_id: 1,
          product_name: 'White Marble Glossy',
          product_code: 'VT-1001',
          image_name: 'front.png',
          image_path: '/uploads/products/front.png',
          is_primary: true,
          display_order: 0,
          is_active: true,
        },
        {
          id: 2,
          product_id: 1,
          product_name: 'White Marble Glossy',
          product_code: 'VT-1001',
          image_name: 'side.jpg',
          image_path: '/uploads/products/side.jpg',
          is_primary: false,
          display_order: 1,
          is_active: true,
        },
      ],
    });
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should compute gallery summary counts and filter by search', () => {
    expect(component.totalCount()).toBe(2);
    expect(component.primaryCount()).toBe(1);
    expect(component.activeCount()).toBe(2);

    component.searchTerm.set('side');
    expect(component.filteredImages().length).toBe(1);
    expect(component.filteredImages()[0].id).toBe(2);

    component.clearFilters();
    expect(component.filteredImages().length).toBe(2);
  });

  it('should set primary image via PATCH /api/product-images/:id/primary', () => {
    const secondImg = component.images()[1];
    component.onSetPrimary(secondImg);

    const req = httpMock.expectOne(
      `${environment.apiUrl}/product-images/2/primary`
    );
    expect(req.request.method).toBe('PATCH');
    req.flush({
      success: true,
      data: { ...secondImg, is_primary: true },
    });

    httpMock.expectOne(`${environment.apiUrl}/product-images`).flush({
      success: true,
      data: [],
    });
  });
});
