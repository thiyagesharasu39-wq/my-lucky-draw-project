import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { ProductCatalogueComponent } from './product-catalogue.component';

describe('ProductCatalogueComponent (Product Master)', () => {
  let component: ProductCatalogueComponent;
  let fixture: ComponentFixture<ProductCatalogueComponent>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProductCatalogueComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ProductCatalogueComponent);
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
          category_name: 'Floor Tiles',
          brand_id: 1,
          brand: 'Vetrivel',
          uom_id: 1,
          uom_symbol: 'box',
          description: '',
          purchase_price: 800,
          selling_price: 1200,
          size_count: 2,
          status: 'Active',
          created_at: '',
          updated_at: '',
        },
      ],
    });

    httpMock
      .expectOne('http://localhost:5000/api/product_categories/active')
      .flush({
        success: true,
        data: [
          {
            id: 1,
            category_code: 'CAT001',
            category_name: 'Floor Tiles',
            parent_id: null,
            description: '',
            status: 'Active',
            created_at: '',
            updated_at: '',
          },
        ],
      });

    httpMock
      .expectOne('http://localhost:5000/api/product_categories')
      .flush({ success: true, data: [] });

    httpMock
      .expectOne(`${environment.apiUrl}/brands?status=active`)
      .flush({
        success: true,
        data: [
          {
            id: 1,
            brand_code: 'BRD-001',
            brand_name: 'Vetrivel',
            description: '',
            brand_logo_path: '',
            is_active: true,
          },
        ],
      });

    httpMock
      .expectOne(`${environment.apiUrl}/uoms?status=active`)
      .flush({
        success: true,
        data: [
          {
            id: 1,
            unit_code: 'UOM-001',
            unit_name: 'Box',
            unit_symbol: 'box',
            description: '',
            is_active: true,
          },
        ],
      });

    httpMock
      .expectOne(`${environment.apiUrl}/tile-sizes?status=active`)
      .flush({
        success: true,
        data: [
          {
            id: 10,
            size_code: 'SIZE-001',
            size_name: '600 x 600 mm',
            length: 600,
            width: 600,
            measurement_unit: 'MM',
            description: '',
            is_active: true,
          },
        ],
      });

    httpMock
      .expectOne(`${environment.apiUrl}/texture-assets?status=active`)
      .flush({
        success: true,
        data: [
          {
            id: 20,
            texture_code: 'TEX-001',
            texture_name: 'Carrara Albedo',
            texture_path: '/uploads/textures/carrara.png',
            texture_type: 'Albedo',
            description: '',
            is_active: true,
          },
        ],
      });

    httpMock
      .expectOne(`${environment.apiUrl}/attributes?status=active`)
      .flush({
        success: true,
        data: [
          {
            id: 5,
            attribute_code: 'ATTR-001',
            attribute_name: 'Material',
            attribute_type: 'Material',
            description: '',
            is_active: true,
          },
        ],
      });

    httpMock.expectOne(`${environment.apiUrl}/attributes/5`).flush({
      success: true,
      data: {
        id: 5,
        attribute_code: 'ATTR-001',
        attribute_name: 'Material',
        attribute_type: 'Material',
        description: '',
        is_active: true,
        values: [
          {
            id: 51,
            attribute_id: 5,
            value_label: 'Porcelain',
            value_code: 'PORCELAIN',
            sort_order: 1,
            is_active: true,
          },
        ],
      },
    });

    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should load all master dropdowns and save Product Master payload', () => {
    expect(component.activeCategories().length).toBe(1);
    expect(component.activeBrands().length).toBe(1);
    expect(component.activeUoms().length).toBe(1);
    expect(component.attributeDefs().length).toBe(1);
    expect(component.activeSizes().length).toBe(1);
    expect(component.activeTextures().length).toBe(1);

    component.openCreateDrawer();
    httpMock
      .expectOne('http://localhost:5000/api/products/next-code')
      .flush({ success: true, data: { product_code: 'VT-1002' } });

    component.form.patchValue({
      product_name: 'Royal Onyx',
      purchase_price: 900,
      selling_price: 1350,
    });
    component.setAttributeValue(5, 51);
    component.toggleSize(10);
    component.toggleTexture(20);
    component.saveProduct();

    const createReq = httpMock.expectOne('http://localhost:5000/api/products');
    expect(createReq.request.method).toBe('POST');
    expect(createReq.request.body.brand_id).toBe(1);
    expect(createReq.request.body.uom_id).toBe(1);
    expect(createReq.request.body.selling_price).toBe(1350);
    expect(createReq.request.body.attribute_values).toEqual([
      { attribute_id: 5, attribute_value_id: 51 },
    ]);
    expect(createReq.request.body.size_ids).toEqual([10]);
    expect(createReq.request.body.texture_ids).toEqual([20]);

    createReq.flush({
      success: true,
      data: {
        id: 2,
        product_code: 'VT-1002',
        product_name: 'Royal Onyx',
        category_id: 1,
        brand: 'Vetrivel',
        description: '',
        status: 'Active',
        created_at: '',
        updated_at: '',
      },
    });

    httpMock.expectOne('http://localhost:5000/api/products').flush({
      success: true,
      data: [],
    });

    expect(component.drawerOpen()).toBeFalse();
  });

  it('should patch all Product Master fields in view and edit modes', () => {
    const prod = component.products()[0];
    component.openViewDrawer(prod);

    const req = httpMock.expectOne('http://localhost:5000/api/products/1');
    req.flush({
      success: true,
      data: {
        ...prod,
        brand_id: 1,
        uom_id: 1,
        purchase_price: 825,
        selling_price: 1290,
        attribute_values: [{ attribute_id: 5, attribute_value_id: 51 }],
        size_ids: [10],
        texture_ids: [20],
        images: [],
      },
    });

    expect(component.form.disabled).toBeTrue();
    expect(component.form.controls.purchase_price.value).toBe(825);
    expect(component.form.controls.selling_price.value).toBe(1290);
    expect(component.selectedAttrValues()[5]).toBe(51);
    expect(component.selectedSizeIds()).toEqual([10]);
    expect(component.selectedTextureIds()).toEqual([20]);
  });
});
