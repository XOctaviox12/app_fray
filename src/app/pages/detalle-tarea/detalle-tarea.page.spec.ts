import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { DetalleTareaPage } from './detalle-tarea.page';

describe('DetalleTareaPage', () => {
  let component: DetalleTareaPage;
  let fixture: ComponentFixture<DetalleTareaPage>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => null } } } }],
    });
    fixture = TestBed.createComponent(DetalleTareaPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
