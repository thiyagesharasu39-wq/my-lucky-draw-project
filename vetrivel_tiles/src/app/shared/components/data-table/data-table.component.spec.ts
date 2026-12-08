import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DataTableConfig } from '../../models/crud-schema.model';
import { DataTableComponent } from './data-table.component';

describe('DataTableComponent', () => {
  let component: DataTableComponent;
  let fixture: ComponentFixture<DataTableComponent>;

  const mockConfig: DataTableConfig = {
    title: 'Sample Table',
    addButtonLabel: 'Add Item',
    columns: [
      { field: 'id', headerName: 'ID', width: 90 },
      { field: 'name', headerName: 'Name' },
      { field: 'is_active', headerName: 'Status', type: 'boolean' },
    ],
    actions: { view: true, edit: true, delete: true },
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DataTableComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(DataTableComponent);
    component = fixture.componentInstance;
    component.config = mockConfig;
    component.rowData = [{ id: 1, name: 'Admin', is_active: true }];
    component.ngOnChanges({
      config: {
        currentValue: mockConfig,
        previousValue: undefined,
        firstChange: true,
        isFirstChange: () => true,
      },
    });
    fixture.detectChanges();
  });

  it('should build AG Grid columns including Actions from JSON config', () => {
    expect(component.columnDefs.length).toBe(4);
    expect(component.columnDefs[3].colId).toBe('actions');
  });

  it('should emit create when add button is clicked', () => {
    const spy = spyOn(component.create, 'emit');
    const addBtn = (
      fixture.nativeElement as HTMLElement
    ).querySelector<HTMLButtonElement>('.add-btn');
    addBtn?.click();
    expect(spy).toHaveBeenCalled();
  });
});
