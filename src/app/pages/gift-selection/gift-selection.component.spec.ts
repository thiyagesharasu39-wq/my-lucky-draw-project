import { ComponentFixture, TestBed } from '@angular/core/testing';

import { GiftSelectionComponent } from './gift-selection.component';

describe('GiftSelectionComponent', () => {
  let component: GiftSelectionComponent;
  let fixture: ComponentFixture<GiftSelectionComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GiftSelectionComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(GiftSelectionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
